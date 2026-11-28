/**
 * HTML email templates. Every template returns { subject, html, text }.
 * Built with tables + inline styles because many email clients (Gmail, Outlook)
 * ignore <style> blocks and modern CSS. All user-provided values are escaped.
 *
 * Never put passwords, token hashes, receipt contents or other secrets in these emails.
 */
import { env } from '../../config/env.js';
import { claimNumber, escapeHtml as e, formatAmount, roleLabel } from '../../utils/format.js';

const COLORS = {
  brand: '#4f46e5',
  text: '#0f172a',
  muted: '#64748b',
  border: '#e2e8f0',
  bg: '#f1f5f9',
  green: '#059669',
  red: '#dc2626',
  blue: '#2563eb',
  amber: '#d97706',
};

const url = (path) => `${env.frontendUrl}${path}`;

function detailRows(rows) {
  const cells = rows
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(
      ([label, value]) => `
      <tr>
        <td style="padding:8px 0;color:${COLORS.muted};font-size:14px;width:40%;vertical-align:top;">${e(label)}</td>
        <td style="padding:8px 0;color:${COLORS.text};font-size:14px;font-weight:600;vertical-align:top;">${e(value)}</td>
      </tr>`,
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${COLORS.border};border-bottom:1px solid ${COLORS.border};margin:20px 0;">${cells}</table>`;
}

/** Shared responsive layout used by every email. `bodyHtml` must already be escaped. */
function layout({ preheader, heading, accent = COLORS.brand, bodyHtml, cta, footnote }) {
  const button = cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 8px;">
        <tr><td style="border-radius:8px;background:${accent};">
          <a href="${e(cta.url)}" target="_blank" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">${e(cta.label)}</a>
        </td></tr>
      </table>
      <p style="margin:12px 0 0;font-size:12px;color:${COLORS.muted};line-height:1.5;">If the button doesn't work, copy this link into your browser:<br>
        <a href="${e(cta.url)}" style="color:${COLORS.brand};word-break:break-all;">${e(cta.url)}</a></p>`
    : '';
  const support = env.supportEmail
    ? `Need help? Contact <a href="mailto:${e(env.supportEmail)}" style="color:${COLORS.muted};">${e(env.supportEmail)}</a>.<br>`
    : '';

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(heading)}</title></head>
<body style="margin:0;padding:0;background:${COLORS.bg};font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;">${e(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLORS.bg};padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
        <tr><td style="padding:0 4px 16px;">
          <span style="display:inline-block;background:${COLORS.brand};color:#ffffff;font-weight:700;font-size:14px;padding:6px 10px;border-radius:8px;">₹</span>
          <span style="font-size:18px;font-weight:700;color:${COLORS.text};vertical-align:middle;margin-left:6px;">${e(env.appName)}</span>
        </td></tr>
        <tr><td style="background:#ffffff;border:1px solid ${COLORS.border};border-top:4px solid ${accent};border-radius:12px;padding:28px 24px;">
          <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:${COLORS.text};">${e(heading)}</h1>
          <div style="font-size:15px;line-height:1.6;color:${COLORS.text};">${bodyHtml}</div>
          ${button}
          ${footnote ? `<p style="margin:20px 0 0;font-size:13px;color:${COLORS.muted};line-height:1.5;">${footnote}</p>` : ''}
        </td></tr>
        <tr><td style="padding:16px 4px;font-size:12px;color:${COLORS.muted};line-height:1.6;text-align:center;">
          ${support}This is an automated message from ${e(env.appName)}. Please do not reply to this email.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

const p = (html) => `<p style="margin:0 0 12px;">${html}</p>`;
const textBlock = (...lines) => lines.filter(Boolean).join('\n\n') + `\n\n— ${env.appName}`;

/* ---------------- Account ---------------- */

/** e.g. "29 Nov 2026, 12:30 pm IST" in APP_TIMEZONE. */
function formatEmailDate(date) {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: env.timezone,
    timeZoneName: 'short',
  }).format(date);
}

export function invitationEmail({ name, role, managerName, acceptUrl, expiresAt, invitedByName }) {
  const expiry = formatEmailDate(expiresAt);
  return {
    subject: 'Invitation to Expense Reimbursement System',
    html: layout({
      preheader: `You've been invited to ${env.appName} as ${roleLabel(role)}.`,
      heading: `Welcome to ${env.appName}, ${name}!`,
      bodyHtml:
        p(`${invitedByName ? `${e(invitedByName)} has` : 'You have been'} invited you to join <strong>${e(env.appName)}</strong>, our expense reimbursement system, where you can submit and track expense claims.`) +
        detailRows([
          ['Your role', roleLabel(role)],
          ['Reports to', managerName],
        ]) +
        p('Click the button below to set your password and activate your account.'),
      cta: { label: 'Accept Invitation', url: acceptUrl },
      footnote: `This invitation expires on <strong>${e(expiry)}</strong> and can only be used once. If you weren't expecting it, you can ignore this email.`,
    }),
    text: textBlock(
      `Hi ${name},`,
      `You have been invited to ${env.appName} as ${roleLabel(role)}${managerName ? ` (reporting to ${managerName})` : ''}.`,
      `Set your password and activate your account: ${acceptUrl}`,
      `This invitation expires on ${expiry} and can only be used once.`,
    ),
  };
}

export function activationConfirmationEmail({ name, role }) {
  const loginUrl = url('/login');
  return {
    subject: `Your ${env.appName} account is active`,
    html: layout({
      preheader: 'Your account has been activated.',
      heading: 'Your account is ready',
      accent: COLORS.green,
      bodyHtml: p(`Hi ${e(name)}, your <strong>${e(roleLabel(role))}</strong> account has been activated successfully. You can now sign in with your email address and the password you created.`),
      cta: { label: 'Sign in', url: loginUrl },
      footnote: "If you didn't activate this account, please contact your administrator immediately.",
    }),
    text: textBlock(`Hi ${name},`, `Your ${roleLabel(role)} account has been activated. Sign in: ${loginUrl}`),
  };
}

export function userActivatedAdminEmail({ name, email, role, userId }) {
  const label = role === 'MANAGER' ? 'manager' : role === 'ADMIN' ? 'admin' : 'employee';
  const link = url(`/admin/users/${userId}/edit`);
  return {
    subject: `New ${label} activated: ${name}`,
    html: layout({
      preheader: `${name} has activated their account.`,
      heading: `New ${label} activated`,
      accent: COLORS.green,
      bodyHtml: p(`<strong>${e(name)}</strong> has accepted their invitation and activated their account.`) + detailRows([['Email', email], ['Role', roleLabel(role)]]),
      cta: { label: 'View user', url: link },
    }),
    text: textBlock(`${name} (${email}) has activated their ${roleLabel(role)} account.`, `View: ${link}`),
  };
}

/* ---------------- Claims ---------------- */

function claimRows(claim, extra = []) {
  return detailRows([
    ['Claim', claimNumber(claim.id)],
    ['Amount', formatAmount(claim.amount)],
    ['Category', claim.categoryLabel],
    ['Expense date', claim.dateLabel],
    ...extra,
  ]);
}

export function claimSubmittedEmail({ name, claim }) {
  const link = url(`/employee/claims/${claim.id}`);
  return {
    subject: `Expense claim submitted – ${claimNumber(claim.id)}`,
    html: layout({
      preheader: 'Your expense claim has been submitted successfully.',
      heading: 'Expense claim submitted',
      accent: COLORS.blue,
      bodyHtml: p(`Hi ${e(name)}, your expense claim has been submitted successfully and sent to <strong>${e(claim.managerName)}</strong> for review.`) + claimRows(claim),
      cta: { label: 'View claim', url: link },
    }),
    text: textBlock(`Hi ${name},`, `Your expense claim ${claimNumber(claim.id)} of ${formatAmount(claim.amount)} has been submitted and sent to ${claim.managerName} for review.`, `View: ${link}`),
  };
}

export function claimApprovedEmail({ name, claim, managerName, note }) {
  const link = url(`/employee/claims/${claim.id}`);
  return {
    subject: `Expense claim approved – ${claimNumber(claim.id)}`,
    html: layout({
      preheader: `Your claim of ${formatAmount(claim.amount)} has been approved.`,
      heading: 'Expense claim approved',
      accent: COLORS.green,
      bodyHtml:
        p(`Hi ${e(name)}, your expense claim of <strong>${e(formatAmount(claim.amount))}</strong> has been approved by <strong>${e(managerName)}</strong>.`) +
        claimRows(claim, [['Manager note', note]]),
      cta: { label: 'View claim', url: link },
    }),
    text: textBlock(`Hi ${name},`, `Your expense claim ${claimNumber(claim.id)} of ${formatAmount(claim.amount)} has been approved by ${managerName}.`, note && `Note: ${note}`, `View: ${link}`),
  };
}

export function claimRejectedEmail({ name, claim, managerName, note }) {
  const link = url(`/employee/claims/${claim.id}`);
  return {
    subject: `Expense claim rejected – ${claimNumber(claim.id)}`,
    html: layout({
      preheader: `Your claim of ${formatAmount(claim.amount)} has been rejected.`,
      heading: 'Expense claim rejected',
      accent: COLORS.red,
      bodyHtml:
        p(`Hi ${e(name)}, your expense claim of <strong>${e(formatAmount(claim.amount))}</strong> has been rejected by <strong>${e(managerName)}</strong>.`) +
        claimRows(claim, [['Reason', note || 'No reason was provided']]),
      cta: { label: 'View claim', url: link },
      footnote: 'If you have questions about this decision, please contact your manager.',
    }),
    text: textBlock(`Hi ${name},`, `Your expense claim ${claimNumber(claim.id)} of ${formatAmount(claim.amount)} has been rejected by ${managerName}.`, `Reason: ${note || 'No reason was provided'}`, `View: ${link}`),
  };
}

export function newClaimForReviewEmail({ managerName, employeeName, claim }) {
  const link = url(`/manager/claims/${claim.id}`);
  return {
    subject: `New expense claim to review from ${employeeName}`,
    html: layout({
      preheader: `${employeeName} submitted an expense claim of ${formatAmount(claim.amount)}.`,
      heading: 'New expense claim to review',
      accent: COLORS.blue,
      bodyHtml: p(`Hi ${e(managerName)}, <strong>${e(employeeName)}</strong> submitted an expense claim of <strong>${e(formatAmount(claim.amount))}</strong> that needs your review.`) + claimRows(claim, [['Description', claim.description]]),
      cta: { label: 'Review claim', url: link },
    }),
    text: textBlock(`Hi ${managerName},`, `${employeeName} submitted an expense claim of ${formatAmount(claim.amount)} (${claimNumber(claim.id)}).`, `Review: ${link}`),
  };
}

/* ---------------- Team ---------------- */

export function employeeAssignedEmail({ managerName, employeeName, employeeEmail, pendingClaims }) {
  const link = url('/manager/team');
  return {
    subject: `New employee assigned: ${employeeName}`,
    html: layout({
      preheader: `${employeeName} has been assigned to you.`,
      heading: 'New employee assigned',
      accent: '#4f46e5',
      bodyHtml:
        p(`Hi ${e(managerName)}, <strong>${e(employeeName)}</strong> has been assigned to you. You will now review their expense claims.`) +
        detailRows([['Employee', employeeName], ['Email', employeeEmail], ['Pending claims moved to you', pendingClaims ? String(pendingClaims) : '']]),
      cta: { label: 'View my team', url: link },
    }),
    text: textBlock(`Hi ${managerName},`, `${employeeName} (${employeeEmail}) has been assigned to you.`, pendingClaims ? `${pendingClaims} pending claim(s) were moved to you.` : '', `View: ${link}`),
  };
}
