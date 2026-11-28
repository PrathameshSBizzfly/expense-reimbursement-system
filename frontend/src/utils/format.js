const CURRENCY = import.meta.env.VITE_CURRENCY || 'INR';

// en-IN gives Indian grouping and the rupee sign, e.g. ₹1,23,456.50
const currencyFormatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: CURRENCY });

export const formatCurrency = (value) => currencyFormatter.format(Number(value) || 0);

/** "2026-11-20" (a calendar date, no time zone) -> "Nov 20, 2026" */
export function formatDate(value) {
  if (!value) return '—';
  const [y, m, d] = String(value).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const CATEGORIES = [
  { value: 'TRAVEL', label: 'Travel' },
  { value: 'MEALS', label: 'Meals' },
  { value: 'ACCOMMODATION', label: 'Accommodation' },
  { value: 'TRANSPORT', label: 'Transport' },
  { value: 'OFFICE_SUPPLIES', label: 'Office supplies' },
  { value: 'SOFTWARE', label: 'Software' },
  { value: 'TRAINING', label: 'Training' },
  { value: 'OTHER', label: 'Other' },
];

export const categoryLabel = (value) => CATEGORIES.find((c) => c.value === value)?.label ?? value;

export const ROLE_LABELS = { ADMIN: 'Admin', MANAGER: 'Manager', EMPLOYEE: 'Employee' };

export const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
];

export const claimNumber = (id) => `EXP-${String(id).padStart(5, '0')}`;

/** Today's date as YYYY-MM-DD in the user's local time zone. */
export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const homePathForRole = (role) =>
  ({ ADMIN: '/admin', MANAGER: '/manager', EMPLOYEE: '/employee' })[role] ?? '/login';
