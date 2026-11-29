import * as claimService from '../services/claim.service.js';
import * as dashboardService from '../services/dashboard.service.js';
import { readReceipt } from '../services/file.service.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/response.js';

export async function createClaim(req, res) {
  const claim = await claimService.createClaim(req.user, req.validated.body, req.file);
  sendSuccess(res, claim, { status: 201, message: 'Expense claim submitted successfully' });
}

export async function updateClaim(req, res) {
  const claim = await claimService.updateClaim(req.user, req.validated.params.id, req.validated.body, req.file);
  sendSuccess(res, claim, { message: 'Expense claim updated successfully' });
}

export async function myClaims(req, res) {
  const { status, ...paging } = req.validated.query;
  sendSuccess(res, await claimService.listClaims({ employeeId: req.user.id, ...(status && { status }) }, paging));
}

export async function getClaim(req, res) {
  sendSuccess(res, await claimService.getClaimForUser(req.user, req.validated.params.id));
}

/** Streams the receipt file - only to the owner, the assigned manager, or an admin. */
export async function getReceipt(req, res, next) {
  const claim = await claimService.getAccessibleClaimRecord(req.user, req.validated.params.id);
  const receipt = await readReceipt(claim.receiptPath);
  if (!receipt) throw ApiError.notFound('No receipt uploaded for this claim');

  const download = ['1', 'true'].includes(req.validated.query.download);
  const fileName = claim.receiptOriginalName || `receipt-${claim.id}`;
  res.setHeader('Content-Type', claim.receiptMimeType || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader(
    'Content-Disposition',
    `${download ? 'attachment' : 'inline'}; filename="${fileName.replace(/"/g, '')}"`,
  );
  if (receipt.buffer) return res.send(receipt.buffer); // from Supabase Storage

  // receipt.path was already confined to the uploads directory by resolveReceiptPath().
  res.sendFile(receipt.path, { dotfiles: 'allow' }, (err) => {
    if (err && !res.headersSent) next(ApiError.notFound('Receipt file could not be read'));
  });
}

export async function employeeDashboard(req, res) {
  sendSuccess(res, await dashboardService.employeeDashboard(req.user));
}
