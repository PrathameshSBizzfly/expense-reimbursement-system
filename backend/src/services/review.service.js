import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { claimInclude, toClaimDTO } from '../utils/serializers.js';
import * as events from './events.service.js';

/**
 * Approves or rejects a claim. The status change and the Review record are
 * written in ONE transaction, so they can never get out of sync.
 */
export async function reviewClaim(manager, claimId, decision, note) {
  const claim = await prisma.$transaction(async (tx) => {
    const existing = await tx.expenseClaim.findUnique({ where: { id: claimId } });
    if (!existing) throw ApiError.notFound('Claim not found');
    if (existing.employeeId === manager.id) throw ApiError.forbidden('You cannot review your own claim');
    if (existing.managerId !== manager.id) throw ApiError.forbidden('You are not assigned to review this claim');
    if (existing.status !== 'SUBMITTED') throw ApiError.conflict('This claim has already been reviewed');

    // Conditional update: only succeeds if the claim is still SUBMITTED. If two
    // requests race, only one of them changes a row; the other gets a 409.
    const { count } = await tx.expenseClaim.updateMany({
      where: { id: claimId, managerId: manager.id, status: 'SUBMITTED' },
      data: { status: decision },
    });
    if (count === 0) throw ApiError.conflict('This claim has already been reviewed');

    // Review.claimId is UNIQUE, a second safety net against duplicate decisions.
    await tx.review.create({ data: { claimId, reviewerId: manager.id, decision, note } });

    return tx.expenseClaim.findUnique({ where: { id: claimId }, include: claimInclude });
  });

  // Only reached if the transaction committed. An email problem can't undo the decision:
  // notify() never throws and emails are delivered later by the outbox worker.
  await events.claimReviewed(claimId);
  return toClaimDTO(claim);
}
