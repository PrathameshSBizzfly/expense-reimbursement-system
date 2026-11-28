/**
 * Account invitations.
 *
 * - The raw token is 32 random bytes (crypto.randomBytes) and exists only in the email link.
 * - The database stores SHA-256(token). A random 256-bit token doesn't need a slow hash like
 *   bcrypt; SHA-256 makes a leaked database useless for activating accounts.
 * - Invitations expire (INVITATION_TTL_HOURS, default 24h) and are single-use.
 * - Only one invitation per user is active: resending revokes the previous ones.
 * - Invitation emails are sent directly (not through the outbox) so the raw token is never
 *   written to the database. If sending fails the admin can simply resend (new token).
 */
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPagination, getPaging } from '../utils/pagination.js';
import { invitationEmail } from './email/templates.js';
import { describeEmailError, isEmailConfigured, sendMail } from './email/transport.js';
import { hashPassword } from './auth.service.js';
import * as events from './events.service.js';

export const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

function generateToken() {
  return crypto.randomBytes(32).toString('base64url');
}

/**
 * Creates a new invitation for a pending user and revokes any earlier unused ones.
 * Pass a transaction client to run inside an existing transaction.
 * Returns { invitation, token } - the token must only be used to build the email link.
 */
export async function createInvitation(userId, invitedById, client = prisma) {
  const token = generateToken();
  const now = new Date();
  await client.invitation.updateMany({
    where: { userId, usedAt: null, revokedAt: null },
    data: { revokedAt: now },
  });
  const invitation = await client.invitation.create({
    data: {
      userId,
      invitedById,
      tokenHash: hashToken(token),
      expiresAt: new Date(now.getTime() + env.invitationTtlHours * 3_600_000),
    },
  });
  return { invitation, token };
}

/** Sends the invitation email and records the result on the invitation. Never throws. */
export async function sendInvitationEmail({ invitation, token }) {
  const user = await prisma.user.findUnique({
    where: { id: invitation.userId },
    include: { manager: { select: { name: true } } },
  });
  const invitedBy = invitation.invitedById
    ? await prisma.user.findUnique({ where: { id: invitation.invitedById }, select: { name: true } })
    : null;
  const acceptUrl = `${env.frontendUrl}/accept-invitation?token=${encodeURIComponent(token)}`;
  const mail = invitationEmail({
    name: user.name,
    role: user.role,
    managerName: user.manager?.name,
    acceptUrl,
    expiresAt: invitation.expiresAt,
    invitedByName: invitedBy?.name,
  });

  try {
    await sendMail({ to: user.email, ...mail });
    await prisma.invitation.update({ where: { id: invitation.id }, data: { emailStatus: 'SENT', emailError: null } });
    return { sent: true };
  } catch (error) {
    const reason = describeEmailError(error);
    await prisma.invitation.update({ where: { id: invitation.id }, data: { emailStatus: 'FAILED', emailError: reason } });
    if (!env.isTest) {
      console.error(`[invitation] email to ${user.email} failed: ${error.message}`);
      // Local development without Gmail configured: print the link so the flow can still be tested.
      if (!env.isProduction && !isEmailConfigured()) {
        console.log(`[invitation] DEV ONLY - activation link for ${user.email}: ${acceptUrl}`);
      }
    }
    await events.invitationEmailFailed({ invitationId: invitation.id, userName: user.name, userEmail: user.email, reason });
    return { sent: false, reason };
  }
}

/** Admin: issue a fresh invitation (new token, previous links stop working). */
export async function resendInvitation(userId, admin) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, status: true } });
  if (!user) throw ApiError.notFound('User not found');
  if (user.status !== 'PENDING') throw ApiError.conflict('This user has already activated their account');

  const created = await prisma.$transaction((tx) => createInvitation(userId, admin.id, tx));
  const result = await sendInvitationEmail(created);
  return { invitation: await getInvitationSummary(created.invitation.id), email: result };
}

function invitationStatus(inv, now = new Date()) {
  if (inv.usedAt) return 'ACCEPTED';
  if (inv.revokedAt) return 'REVOKED';
  if (inv.expiresAt <= now) return 'EXPIRED';
  return 'PENDING';
}

const summarySelect = {
  id: true,
  createdAt: true,
  expiresAt: true,
  usedAt: true,
  revokedAt: true,
  emailStatus: true,
  emailError: true,
  user: { select: { id: true, name: true, email: true, role: true, status: true } },
  invitedBy: { select: { id: true, name: true } },
};

const toSummary = (inv) => ({ ...inv, status: invitationStatus(inv), sentAt: inv.createdAt });

export async function getInvitationSummary(id) {
  const inv = await prisma.invitation.findUnique({ where: { id }, select: summarySelect });
  return inv ? toSummary(inv) : null;
}

/** Admin list. Superseded (revoked) invitations are hidden; each user shows their current one. */
export async function listInvitations({ page, pageSize, status }) {
  const now = new Date();
  const where = {
    revokedAt: null,
    ...(status === 'pending' && { usedAt: null, expiresAt: { gt: now } }),
    ...(status === 'expired' && { usedAt: null, expiresAt: { lte: now } }),
    ...(status === 'accepted' && { usedAt: { not: null } }),
    ...(status === 'failed' && { usedAt: null, emailStatus: 'FAILED' }),
  };
  const [items, total] = await prisma.$transaction([
    prisma.invitation.findMany({ where, select: summarySelect, orderBy: { createdAt: 'desc' }, ...getPaging({ page, pageSize }) }),
    prisma.invitation.count({ where }),
  ]);
  return { items: items.map(toSummary), pagination: buildPagination({ page, pageSize, total }) };
}

export async function invitationStats() {
  const now = new Date();
  const open = { revokedAt: null, usedAt: null };
  const [pending, expired, failed] = await Promise.all([
    prisma.invitation.count({ where: { ...open, expiresAt: { gt: now } } }),
    prisma.invitation.count({ where: { ...open, expiresAt: { lte: now } } }),
    prisma.invitation.count({ where: { ...open, emailStatus: 'FAILED' } }),
  ]);
  return { pending, expired, failed };
}

/* ---------------- Public (invited user) ---------------- */

const INVALID = 'This invitation link is invalid. Please ask your administrator for a new invitation.';

async function findUsableInvitation(token, client = prisma) {
  const inv = await client.invitation.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, name: true, email: true, role: true, status: true } } },
  });
  if (!inv) throw ApiError.badRequest(INVALID);
  if (inv.usedAt || inv.user.status === 'ACTIVE') {
    throw ApiError.conflict('This invitation has already been used. Please sign in instead.');
  }
  if (inv.revokedAt) throw ApiError.badRequest('This invitation link has been replaced by a newer one. Please use the latest email.');
  if (inv.expiresAt <= new Date()) {
    throw ApiError.badRequest('This invitation has expired. Please ask your administrator to resend it.');
  }
  return inv;
}

/** Lets the Accept Invitation page show who is being activated before they choose a password. */
export async function validateInvitation(token) {
  const inv = await findUsableInvitation(token);
  return { name: inv.user.name, email: inv.user.email, role: inv.user.role, expiresAt: inv.expiresAt };
}

/** Sets the password, activates the account and consumes the token - all in one transaction. */
export async function acceptInvitation(token, password) {
  const passwordHash = await hashPassword(password);

  const user = await prisma.$transaction(async (tx) => {
    const inv = await findUsableInvitation(token, tx);
    const now = new Date();

    // Conditional update = single use, even if two requests arrive at the same time.
    const consumed = await tx.invitation.updateMany({
      where: { id: inv.id, usedAt: null, revokedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (consumed.count === 0) throw ApiError.conflict('This invitation has already been used. Please sign in instead.');

    const activated = await tx.user.updateMany({
      where: { id: inv.userId, status: 'PENDING' },
      data: { password: passwordHash, status: 'ACTIVE', activatedAt: now },
    });
    if (activated.count === 0) throw ApiError.conflict('This account is already active. Please sign in instead.');

    // Any other outstanding links for this user stop working.
    await tx.invitation.updateMany({ where: { userId: inv.userId, usedAt: null, revokedAt: null }, data: { revokedAt: now } });
    return inv.user;
  });

  // Notifications only after the activation is committed.
  await events.userActivated(user.id);
  return { email: user.email };
}
