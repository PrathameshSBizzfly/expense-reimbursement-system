import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPagination, getPaging } from '../utils/pagination.js';
import { publicUserSelect } from '../utils/serializers.js';
import { hashPassword } from './auth.service.js';
import * as events from './events.service.js';
import * as invitations from './invitation.service.js';

const userListSelect = {
  ...publicUserSelect,
  _count: { select: { employees: true, claims: true, assignedClaims: true } },
  // The current (non-superseded) invitation, shown for pending users.
  invitations: {
    where: { revokedAt: null },
    orderBy: { createdAt: 'desc' },
    take: 1,
    select: { id: true, createdAt: true, expiresAt: true, usedAt: true, emailStatus: true, emailError: true },
  },
};

async function assertValidManager(managerId, client = prisma) {
  const manager = await client.user.findUnique({ where: { id: managerId }, select: { role: true } });
  if (!manager || manager.role !== 'MANAGER') {
    throw ApiError.badRequest('Selected manager does not exist or is not a manager');
  }
}

export async function listUsers({ page, pageSize, role, status, search }) {
  const where = {
    ...(role && { role }),
    ...(status && { status }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ],
    }),
  };
  const [items, total] = await prisma.$transaction([
    prisma.user.findMany({ where, select: userListSelect, orderBy: [{ role: 'asc' }, { name: 'asc' }], ...getPaging({ page, pageSize }) }),
    prisma.user.count({ where }),
  ]);
  return { items, pagination: buildPagination({ page, pageSize, total }) };
}

export async function getUser(id) {
  const user = await prisma.user.findUnique({ where: { id }, select: userListSelect });
  if (!user) throw ApiError.notFound('User not found');
  return user;
}

/**
 * Creates a PENDING account (no password) and sends an invitation email.
 * The account is created even if the email fails, so the admin can resend it.
 * Returns { user, invitation, email: { sent, reason? } }.
 */
export async function createUser({ name, email, role, managerId }, actingAdmin) {
  if (role === 'EMPLOYEE') await assertValidManager(managerId);

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) throw ApiError.conflict('A user with this email already exists');

  const { user, created } = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        name,
        email,
        password: null, // set by the user when they accept the invitation
        status: 'PENDING',
        role,
        managerId: role === 'EMPLOYEE' ? managerId : null,
      },
      select: { id: true },
    });
    return { user: newUser, created: await invitations.createInvitation(newUser.id, actingAdmin.id, tx) };
  });

  // Everything below happens after the account + invitation are safely committed.
  const emailResult = await invitations.sendInvitationEmail(created);
  if (role === 'EMPLOYEE') {
    await events.employeeAssigned({ employeeId: user.id, managerId, assignmentKey: 'created' });
  }

  return {
    user: await getUser(user.id),
    invitation: await invitations.getInvitationSummary(created.invitation.id),
    email: emailResult,
  };
}

export async function updateUser(id, data, actingAdmin) {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw ApiError.notFound('User not found');

  const newRole = data.role ?? user.role;
  if (id === actingAdmin.id && newRole !== user.role) {
    throw ApiError.badRequest('You cannot change your own role');
  }

  // Managers and admins do not report to anyone.
  if (newRole !== 'EMPLOYEE' && data.managerId) {
    throw ApiError.badRequest('Only employees can be assigned to a manager');
  }

  let newManagerId = null;
  if (newRole === 'EMPLOYEE') {
    newManagerId = data.managerId !== undefined ? data.managerId : user.managerId;
    if (!newManagerId) throw ApiError.badRequest('Employees must be assigned to a manager');
    if (newManagerId === id) throw ApiError.badRequest('A user cannot be their own manager');
    await assertValidManager(newManagerId);
  }

  if (user.role !== newRole) {
    if (user.role === 'MANAGER') {
      const [employees, pending] = await Promise.all([
        prisma.user.count({ where: { managerId: id } }),
        prisma.expenseClaim.count({ where: { managerId: id, status: 'SUBMITTED' } }),
      ]);
      if (employees > 0 || pending > 0) {
        throw ApiError.conflict('Reassign this manager’s employees and pending claims before changing their role');
      }
    }
    if (user.role === 'EMPLOYEE') {
      const pending = await prisma.expenseClaim.count({ where: { employeeId: id, status: 'SUBMITTED' } });
      if (pending > 0) throw ApiError.conflict('This employee has pending claims; their role cannot be changed yet');
    }
  }

  if (data.email && data.email !== user.email) {
    const existing = await prisma.user.findUnique({ where: { email: data.email }, select: { id: true } });
    if (existing) throw ApiError.conflict('A user with this email already exists');
  }

  if (data.password && user.status === 'PENDING') {
    throw ApiError.badRequest('This user has not activated their account yet. They set their own password from the invitation email.');
  }

  const updateData = {
    ...(data.name !== undefined && { name: data.name }),
    ...(data.email !== undefined && { email: data.email }),
    ...(data.password && { password: await hashPassword(data.password) }),
    role: newRole,
    managerId: newManagerId,
  };

  // When an employee moves to a new manager, their still-pending claims move too,
  // so the new manager can review them. Both updates happen atomically.
  const managerChanged = newRole === 'EMPLOYEE' && newManagerId !== user.managerId;
  const { updated, moved } = await prisma.$transaction(async (tx) => {
    const result = await tx.user.update({ where: { id }, data: updateData, select: userListSelect });
    let movedCount = 0;
    if (managerChanged) {
      ({ count: movedCount } = await tx.expenseClaim.updateMany({
        where: { employeeId: id, status: 'SUBMITTED' },
        data: { managerId: newManagerId },
      }));
    }
    return { updated: result, moved: movedCount };
  });

  // Notify the NEW manager only after the reassignment is committed. The previous manager
  // gets nothing further: future claims use the employee's current managerId.
  if (managerChanged) {
    await events.employeeAssigned({
      employeeId: id,
      managerId: newManagerId,
      pendingClaimsMoved: moved,
      assignmentKey: updated.updatedAt.getTime(),
    });
  }
  return updated;
}

export async function deleteUser(id, actingAdmin) {
  if (id === actingAdmin.id) throw ApiError.badRequest('You cannot delete your own account');

  const user = await prisma.user.findUnique({ where: { id }, select: userListSelect });
  if (!user) throw ApiError.notFound('User not found');

  const reviews = await prisma.review.count({ where: { reviewerId: id } });
  const { employees, claims, assignedClaims } = user._count;
  if (employees > 0 || claims > 0 || assignedClaims > 0 || reviews > 0) {
    throw ApiError.conflict(
      'This user has related employees, claims or reviews and cannot be deleted. Reassign or keep the user instead.',
    );
  }

  await prisma.user.delete({ where: { id } });
}
