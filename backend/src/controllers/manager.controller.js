import * as claimService from '../services/claim.service.js';
import * as dashboardService from '../services/dashboard.service.js';
import * as reviewService from '../services/review.service.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/response.js';
import { toClaimDTO } from '../utils/serializers.js';

/** Claims assigned to the logged-in manager (filter ?status=SUBMITTED for the pending queue). */
export async function listAssignedClaims(req, res) {
  const { status, ...paging } = req.validated.query;
  sendSuccess(res, await claimService.listClaims({ managerId: req.user.id, ...(status && { status }) }, paging));
}

export async function getAssignedClaim(req, res) {
  const claim = await claimService.getAccessibleClaimRecord(req.user, req.validated.params.id);
  if (claim.managerId !== req.user.id) throw ApiError.forbidden('You are not assigned to review this claim');
  sendSuccess(res, toClaimDTO(claim));
}

export async function approveClaim(req, res) {
  const claim = await reviewService.reviewClaim(req.user, req.validated.params.id, 'APPROVED', req.validated.body.note);
  sendSuccess(res, claim, { message: 'Claim approved' });
}

export async function rejectClaim(req, res) {
  const claim = await reviewService.reviewClaim(req.user, req.validated.params.id, 'REJECTED', req.validated.body.note);
  sendSuccess(res, claim, { message: 'Claim rejected' });
}

/** Claims this manager has already decided on. */
export async function history(req, res) {
  const { status, ...paging } = req.validated.query;
  const where = { review: { is: { reviewerId: req.user.id } }, ...(status && { status }) };
  sendSuccess(res, await claimService.listClaims(where, paging));
}

export async function team(req, res) {
  sendSuccess(res, await dashboardService.managerTeam(req.user));
}

export async function dashboard(req, res) {
  sendSuccess(res, await dashboardService.managerDashboard(req.user));
}
