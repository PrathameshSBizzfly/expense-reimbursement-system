import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPagination, getPaging } from '../utils/pagination.js';
import { claimInclude, toClaimDTO } from '../utils/serializers.js';
import * as events from './events.service.js';
import { deleteReceiptFile } from './file.service.js';

function receiptData(file) {
  if (!file) return {};
  return {
    receiptPath: file.filename,
    receiptOriginalName: file.originalname.replace(/[^\w.\- ()]/g, '_').slice(0, 255),
    receiptMimeType: file.mimetype,
  };
}

/** Who may see a claim: admins (all), the owner, and the assigned manager. */
export function canViewClaim(user, claim) {
  if (user.role === 'ADMIN') return true;
  if (user.role === 'EMPLOYEE') return claim.employeeId === user.id;
  if (user.role === 'MANAGER') return claim.managerId === user.id;
  return false;
}

export async function createClaim(employee, data, file) {
  // Re-read the manager assignment from the database; never trust the client.
  const owner = await prisma.user.findUnique({
    where: { id: employee.id },
    select: { managerId: true, manager: { select: { role: true } } },
  });
  if (!owner?.managerId || owner.manager?.role !== 'MANAGER') {
    throw ApiError.badRequest('You are not assigned to a manager yet. Please contact an administrator.');
  }

  const claim = await prisma.expenseClaim.create({
    data: {
      employeeId: employee.id,
      managerId: owner.managerId,
      amount: data.amount,
      category: data.category,
      date: data.date,
      description: data.description,
      status: 'SUBMITTED',
      ...receiptData(file),
    },
    include: claimInclude,
  });

  // After the claim is saved: confirm to the employee + ask their current manager to review.
  await events.claimSubmitted(claim.id);
  return toClaimDTO(claim);
}

export async function listClaims(where, { page, pageSize, search }) {
  const fullWhere = {
    ...where,
    ...(search && {
      OR: [
        { description: { contains: search, mode: 'insensitive' } },
        { employee: { name: { contains: search, mode: 'insensitive' } } },
      ],
    }),
  };
  const [items, total] = await prisma.$transaction([
    prisma.expenseClaim.findMany({
      where: fullWhere,
      include: claimInclude,
      orderBy: { createdAt: 'desc' },
      ...getPaging({ page, pageSize }),
    }),
    prisma.expenseClaim.count({ where: fullWhere }),
  ]);
  return { items: items.map(toClaimDTO), pagination: buildPagination({ page, pageSize, total }) };
}

/** Loads a claim and checks the user may view it (raw Prisma record). */
export async function getAccessibleClaimRecord(user, id) {
  const claim = await prisma.expenseClaim.findUnique({ where: { id }, include: claimInclude });
  if (!claim) throw ApiError.notFound('Claim not found');
  if (!canViewClaim(user, claim)) throw ApiError.forbidden('You do not have access to this claim');
  return claim;
}

export async function getClaimForUser(user, id) {
  return toClaimDTO(await getAccessibleClaimRecord(user, id));
}

/** Employees may edit their own claim only while it is still SUBMITTED (not yet reviewed). */
export async function updateClaim(employee, id, data, file) {
  const claim = await prisma.expenseClaim.findUnique({ where: { id } });
  if (!claim) throw ApiError.notFound('Claim not found');
  if (claim.employeeId !== employee.id) throw ApiError.forbidden('You can only edit your own claims');
  if (claim.status !== 'SUBMITTED') {
    throw ApiError.conflict('This claim has already been reviewed and can no longer be edited');
  }

  // The status condition is repeated in the UPDATE itself, so a manager decision
  // that lands between the check above and this write cannot be overwritten.
  const { count } = await prisma.expenseClaim.updateMany({
    where: { id, employeeId: employee.id, status: 'SUBMITTED' },
    data: {
      amount: data.amount,
      category: data.category,
      date: data.date,
      description: data.description,
      ...receiptData(file),
    },
  });
  if (count === 0) throw ApiError.conflict('This claim has already been reviewed and can no longer be edited');

  if (file && claim.receiptPath) await deleteReceiptFile(claim.receiptPath);

  const updated = await prisma.expenseClaim.findUnique({ where: { id }, include: claimInclude });
  await events.claimUpdated(id);
  return toClaimDTO(updated);
}
