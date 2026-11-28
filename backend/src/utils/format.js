const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

/** 1234.5 -> "₹1,234.50" (same format as the frontend). */
export const formatAmount = (value) => inr.format(Number(value) || 0);

export const claimNumber = (id) => `EXP-${String(id).padStart(5, '0')}`;

export const roleLabel = (role) => ({ ADMIN: 'Admin', MANAGER: 'Manager', EMPLOYEE: 'Employee' })[role] ?? role;

/** Escapes user-provided text before it is placed inside an HTML email. */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
