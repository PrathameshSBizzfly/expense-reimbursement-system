import { prisma } from '../config/prisma.js';
import { claimInclude, toClaimDTO } from '../utils/serializers.js';
import { invitationStats } from './invitation.service.js';

/**
 * Summary figures for the claims matching `where`, calculated in PostgreSQL.
 * "Total submitted" = sum of every claim submitted (any status).
 */
async function summarizeClaims(where) {
  const groups = await prisma.expenseClaim.groupBy({
    by: ['status'],
    where,
    _sum: { amount: true },
    _count: { _all: true },
  });

  const byStatus = Object.fromEntries(
    groups.map((g) => [g.status, { count: g._count._all, amount: Number(g._sum.amount ?? 0) }]),
  );
  const get = (status) => byStatus[status] ?? { count: 0, amount: 0 };
  const round = (n) => Math.round(n * 100) / 100;

  return {
    totalClaims: get('SUBMITTED').count + get('APPROVED').count + get('REJECTED').count,
    totalSubmittedAmount: round(get('SUBMITTED').amount + get('APPROVED').amount + get('REJECTED').amount),
    totalApprovedAmount: round(get('APPROVED').amount),
    pendingAmount: round(get('SUBMITTED').amount),
    pendingCount: get('SUBMITTED').count,
    approvedCount: get('APPROVED').count,
    rejectedCount: get('REJECTED').count,
  };
}

async function recentClaims(where, take = 5) {
  const claims = await prisma.expenseClaim.findMany({
    where,
    include: claimInclude,
    orderBy: { createdAt: 'desc' },
    take,
  });
  return claims.map(toClaimDTO);
}

export async function employeeDashboard(user) {
  const where = { employeeId: user.id };
  const [summary, recent] = await Promise.all([summarizeClaims(where), recentClaims(where)]);
  return { summary, recentClaims: recent, manager: user.manager };
}

export async function managerDashboard(user) {
  const where = { managerId: user.id };
  const [summary, pending, teamSize] = await Promise.all([
    summarizeClaims(where),
    recentClaims({ ...where, status: 'SUBMITTED' }),
    prisma.user.count({ where: { managerId: user.id } }),
  ]);
  return { summary, pendingClaims: pending, teamSize };
}

export async function adminDashboard() {
  const [summary, recent, roleCounts] = await Promise.all([
    summarizeClaims({}),
    recentClaims({}),
    prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
  ]);
  const users = { ADMIN: 0, MANAGER: 0, EMPLOYEE: 0 };
  for (const r of roleCounts) users[r.role] = r._count._all;
  return { summary, recentClaims: recent, users, invitations: await invitationStats() };
}

/** Employees reporting to this manager, with their claim counts. */
export function managerTeam(user) {
  return prisma.user.findMany({
    where: { managerId: user.id },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      email: true,
      status: true,
      createdAt: true,
      activatedAt: true,
      _count: { select: { claims: true } },
    },
  });
}
