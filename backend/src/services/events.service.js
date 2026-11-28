/**
 * Business events -> notifications. Each function is called AFTER the related database
 * change has been committed, and decides who is told what. Recipients are always derived
 * from the database record (claim.employeeId, claim.managerId, role = ADMIN), never from
 * the request, so nobody is notified about someone else's data.
 */
import { prisma } from '../config/prisma.js';
import { claimNumber, formatAmount, roleLabel } from '../utils/format.js';
import { onEmailResult } from './email/outbox.service.js';
import * as templates from './email/templates.js';
import { notify, notifyAdmins } from './notification.service.js';

const CATEGORY_LABELS = {
  TRAVEL: 'Travel',
  MEALS: 'Meals',
  ACCOMMODATION: 'Accommodation',
  TRANSPORT: 'Transport',
  OFFICE_SUPPLIES: 'Office supplies',
  SOFTWARE: 'Software',
  TRAINING: 'Training',
  OTHER: 'Other',
};

/** Claim fields needed by templates, loaded fresh from the database. */
async function loadClaim(claimId) {
  const claim = await prisma.expenseClaim.findUnique({
    where: { id: claimId },
    include: {
      employee: { select: { id: true, name: true } },
      manager: { select: { id: true, name: true } },
      review: { include: { reviewer: { select: { id: true, name: true } } } },
    },
  });
  if (!claim) return null;
  return {
    ...claim,
    categoryLabel: CATEGORY_LABELS[claim.category] ?? claim.category,
    dateLabel: claim.date.toISOString().slice(0, 10),
    managerName: claim.manager?.name,
  };
}

/** Employee submitted a claim -> confirmation to the employee, review request to THEIR CURRENT manager. */
export async function claimSubmitted(claimId) {
  const claim = await loadClaim(claimId);
  if (!claim) return;
  const amount = formatAmount(claim.amount);

  await notify({
    recipientId: claim.employeeId,
    type: 'CLAIM_SUBMITTED',
    title: 'Expense Claim Submitted',
    message: `Your expense claim ${claimNumber(claim.id)} of ${amount} has been submitted successfully.`,
    relatedEntityId: claim.id,
    link: `/employee/claims/${claim.id}`,
    eventKey: `claim-submitted:${claim.id}`,
    email: templates.claimSubmittedEmail({ name: claim.employee.name, claim }),
  });

  // claim.managerId was set from the employee's manager at submission time, so a
  // previous manager (before a reassignment) is never notified.
  await notify({
    recipientId: claim.managerId,
    type: 'NEW_CLAIM_TO_REVIEW',
    title: 'New Expense Claim to Review',
    message: `${claim.employee.name} submitted an expense claim of ${amount}.`,
    relatedEntityId: claim.id,
    link: `/manager/claims/${claim.id}`,
    eventKey: `claim-submitted:${claim.id}`,
    email: templates.newClaimForReviewEmail({ managerName: claim.manager.name, employeeName: claim.employee.name, claim }),
  });
}

/** Employee edited a pending claim -> let the reviewing manager know it changed. */
export async function claimUpdated(claimId) {
  const claim = await loadClaim(claimId);
  if (!claim) return;
  await notify({
    recipientId: claim.managerId,
    type: 'CLAIM_STATUS_UPDATED',
    title: 'Expense Claim Updated',
    message: `${claim.employee.name} updated expense claim ${claimNumber(claim.id)} (now ${formatAmount(claim.amount)}).`,
    relatedEntityId: claim.id,
    link: `/manager/claims/${claim.id}`,
    eventKey: `claim-updated:${claim.id}:${claim.updatedAt.getTime()}`,
  });
}

/** Manager approved/rejected -> tell the claim owner (only them). */
export async function claimReviewed(claimId) {
  const claim = await loadClaim(claimId);
  if (!claim?.review) return;
  const amount = formatAmount(claim.amount);
  const managerName = claim.review.reviewer.name;
  const note = claim.review.note;
  const approved = claim.review.decision === 'APPROVED';

  await notify({
    recipientId: claim.employeeId,
    type: approved ? 'CLAIM_APPROVED' : 'CLAIM_REJECTED',
    title: approved ? 'Expense Claim Approved' : 'Expense Claim Rejected',
    message: approved
      ? `Your expense claim of ${amount} has been approved by ${managerName}.`
      : `Your expense claim of ${amount} has been rejected.${note ? ` Reason: ${note}` : ''}`,
    relatedEntityId: claim.id,
    link: `/employee/claims/${claim.id}`,
    // One review per claim (Review.claimId is unique), so this key can only ever fire once.
    eventKey: `claim-reviewed:${claim.id}`,
    email: approved
      ? templates.claimApprovedEmail({ name: claim.employee.name, claim, managerName, note })
      : templates.claimRejectedEmail({ name: claim.employee.name, claim, managerName, note }),
  });
}

/**
 * An employee was assigned to a manager (new account or reassignment).
 * `assignmentKey` must be unique per assignment (e.g. the user's updatedAt timestamp).
 */
export async function employeeAssigned({ employeeId, managerId, pendingClaimsMoved = 0, assignmentKey }) {
  const [employee, manager] = await Promise.all([
    prisma.user.findUnique({ where: { id: employeeId }, select: { id: true, name: true, email: true } }),
    prisma.user.findUnique({ where: { id: managerId }, select: { id: true, name: true, role: true } }),
  ]);
  if (!employee || manager?.role !== 'MANAGER') return;

  await notify({
    recipientId: manager.id,
    type: 'EMPLOYEE_ASSIGNED',
    title: 'New Employee Assigned',
    message: `${employee.name} has been assigned to you.${pendingClaimsMoved ? ` ${pendingClaimsMoved} pending claim(s) were moved to you.` : ''}`,
    relatedEntityId: employee.id,
    link: '/manager/team',
    eventKey: `employee-assigned:${employee.id}:${manager.id}:${assignmentKey}`,
    email: templates.employeeAssignedEmail({
      managerName: manager.name,
      employeeName: employee.name,
      employeeEmail: employee.email,
      pendingClaims: pendingClaimsMoved,
    }),
  });
}

/** An invited user activated their account -> confirmation to them + one notice per admin. */
export async function userActivated(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, role: true } });
  if (!user) return;

  await notify({
    recipientId: user.id,
    type: 'ACCOUNT_ACTIVATED',
    title: 'Account Activated',
    message: `Welcome to the team! Your ${roleLabel(user.role).toLowerCase()} account is now active.`,
    relatedEntityId: user.id,
    link: null,
    eventKey: `user-activated:${user.id}`,
    email: templates.activationConfirmationEmail({ name: user.name, role: user.role }),
  });

  const label = user.role === 'MANAGER' ? 'Manager' : user.role === 'ADMIN' ? 'Admin' : 'Employee';
  await notifyAdmins((admin) =>
    admin.id === user.id
      ? null // a newly activated admin is not told about themselves
      : {
          type: 'USER_ACTIVATED',
          title: `New ${label} Activated`,
          message: `${user.name} has activated their account.`,
          relatedEntityId: user.id,
          link: `/admin/users/${user.id}/edit`,
          eventKey: `user-activated:${user.id}`, // unique per admin -> no duplicates
          email: templates.userActivatedAdminEmail({ name: user.name, email: user.email, role: user.role, userId: user.id }),
        },
  );
}

/**
 * A queued notification email failed every retry -> in-app warning for admins.
 * (In-app only: email is the thing that is broken.)
 */
onEmailResult('failed', async (row, { final, reason }) => {
  if (!final) return;
  await notifyAdmins(() => ({
    type: 'SYSTEM_WARNING',
    title: 'Email Delivery Failed',
    message: `An email ("${row.subject}") to ${row.toEmail} could not be delivered after ${row.attempts} attempts: ${reason}. Check the email settings.`,
    relatedEntityId: row.id,
    link: '/admin/invitations',
    eventKey: `email-failed:${row.id}`,
  }));
});

/** An invitation email could not be delivered -> in-app warning for admins (email is broken, so no email). */
export async function invitationEmailFailed({ invitationId, userName, userEmail, reason }) {
  await notifyAdmins(() => ({
    type: 'SYSTEM_WARNING',
    title: 'Invitation Email Failed',
    message: `The invitation email to ${userName} (${userEmail}) could not be delivered: ${reason}. You can resend it from Invitations.`,
    relatedEntityId: invitationId,
    link: '/admin/invitations',
    eventKey: `invitation-failed:${invitationId}`,
  }));
}
