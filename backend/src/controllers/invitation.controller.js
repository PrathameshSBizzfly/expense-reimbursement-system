import { verifyEmailConnection } from '../services/email/transport.js';
import * as invitations from '../services/invitation.service.js';
import { sendSuccess } from '../utils/response.js';

/* ---------- Public: the invited user ---------- */

export async function validate(req, res) {
  sendSuccess(res, await invitations.validateInvitation(req.validated.body.token));
}

export async function accept(req, res) {
  const { token, password } = req.validated.body;
  const result = await invitations.acceptInvitation(token, password);
  sendSuccess(res, result, { message: 'Your account has been activated. You can now sign in.' });
}

/* ---------- Admin ---------- */

export async function list(req, res) {
  const { status, ...paging } = req.validated.query;
  sendSuccess(res, await invitations.listInvitations({ ...paging, status: status ?? 'pending' }));
}

export async function resend(req, res) {
  const result = await invitations.resendInvitation(req.validated.params.id, req.user);
  sendSuccess(res, result, {
    message: result.email.sent
      ? 'A new invitation email has been sent.'
      : `A new invitation was created, but the email could not be sent: ${result.email.reason}.`,
  });
}

export async function emailStatus(_req, res) {
  sendSuccess(res, await verifyEmailConnection());
}
