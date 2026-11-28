import * as claimService from '../services/claim.service.js';
import * as dashboardService from '../services/dashboard.service.js';
import * as userService from '../services/user.service.js';
import { sendSuccess } from '../utils/response.js';

export async function listUsers(req, res) {
  sendSuccess(res, await userService.listUsers(req.validated.query));
}

export async function getUser(req, res) {
  sendSuccess(res, await userService.getUser(req.validated.params.id));
}

export async function createUser(req, res) {
  const result = await userService.createUser(req.validated.body, req.user);
  // 201 either way: the account exists. The message tells the admin honestly whether the email went out.
  sendSuccess(res, result, {
    status: 201,
    message: result.email.sent
      ? `Account created and invitation sent to ${result.user.email}.`
      : `Account created, but the invitation email could not be sent: ${result.email.reason}. You can resend it from Invitations.`,
  });
}

export async function updateUser(req, res) {
  const user = await userService.updateUser(req.validated.params.id, req.validated.body, req.user);
  sendSuccess(res, user, { message: 'User updated successfully' });
}

export async function deleteUser(req, res) {
  await userService.deleteUser(req.validated.params.id, req.user);
  sendSuccess(res, null, { message: 'User deleted successfully' });
}

export async function listClaims(req, res) {
  const { status, ...paging } = req.validated.query;
  sendSuccess(res, await claimService.listClaims(status ? { status } : {}, paging));
}

export async function dashboard(_req, res) {
  sendSuccess(res, await dashboardService.adminDashboard());
}
