/* Small, reusable building blocks that give every page the same look. */
import { AlertCircle, ChevronLeft, ChevronRight, Inbox, Loader2 } from 'lucide-react';

export const cx = (...classes) => classes.filter(Boolean).join(' ');

const BUTTON_VARIANTS = {
  primary:
    'text-white bg-gradient-to-r from-indigo-600 to-violet-600 shadow-[var(--shadow-glow)] hover:from-indigo-500 hover:to-violet-500 hover:-translate-y-px focus-visible:outline-indigo-600',
  secondary:
    'bg-white text-slate-700 ring-1 ring-inset ring-slate-200 shadow-sm hover:bg-slate-50 hover:ring-slate-300 focus-visible:outline-slate-400',
  danger: 'bg-red-600 text-white shadow-sm shadow-red-600/30 hover:bg-red-500 hover:-translate-y-px focus-visible:outline-red-600',
  success: 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30 hover:bg-emerald-500 hover:-translate-y-px focus-visible:outline-emerald-600',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-slate-400',
};

export function Button({ variant = 'primary', size = 'md', loading = false, icon: Icon, className, children, disabled, ...props }) {
  const sizes = { sm: 'px-3 py-1.5 text-sm', md: 'px-4 py-2.5 text-sm' };
  return (
    <button
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-60',
        BUTTON_VARIANTS[variant],
        sizes[size],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon && <Icon className="h-4 w-4" />}
      {children}
    </button>
  );
}

/** Classes for <Link>s that should look like the primary button. */
export const primaryLinkClass =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow-glow)] transition-all duration-200 hover:-translate-y-px hover:from-indigo-500 hover:to-violet-500';

export function Card({ className, children, ...props }) {
  return (
    <div className={cx('rounded-2xl border border-slate-200/70 bg-white shadow-[var(--shadow-card)]', className)} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ title, description, action, icon: Icon }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        {Icon && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Icon className="h-[18px] w-[18px]" />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-slate-900">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, description, action, back, eyebrow }) {
  return (
    <div className="mb-6 flex animate-fade-up flex-wrap items-end justify-between gap-4 sm:mb-8">
      <div className="min-w-0">
        {back}
        {eyebrow && <p className="mb-1 text-xs font-semibold tracking-wider text-indigo-600 uppercase">{eyebrow}</p>}
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-slate-500 sm:text-[15px]">{description}</p>}
      </div>
      {action}
    </div>
  );
}

// Fields are full width unless the caller passes its own width class (e.g. "w-40").
const withWidth = (className) => (/(^|\s)w-/.test(className ?? '') ? className : cx('w-full', className));

const fieldBase =
  // text-base on phones prevents iOS Safari from zooming in when a field is focused.
  'block rounded-xl border bg-white px-3.5 py-2.5 text-base text-slate-900 shadow-sm transition-colors placeholder:text-slate-400 focus:outline-none focus:ring-4 disabled:bg-slate-50 disabled:text-slate-500 sm:text-sm';
const fieldState = (error) =>
  error ? 'border-red-300 focus:border-red-500 focus:ring-red-100' : 'border-slate-200 hover:border-slate-300 focus:border-indigo-500 focus:ring-indigo-100';

export function Field({ label, htmlFor, error, hint, required, children }) {
  return (
    <div>
      {label && (
        <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-slate-700">
          {label}
          {required && <span className="ml-0.5 text-red-500">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1.5 flex items-center gap-1 text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>
      )}
    </div>
  );
}

export function Input({ error, className, ...props }) {
  return <input className={cx(fieldBase, fieldState(error), withWidth(className))} aria-invalid={Boolean(error)} {...props} />;
}

export function Select({ error, className, children, ...props }) {
  return (
    <select className={cx(fieldBase, fieldState(error), withWidth(className))} aria-invalid={Boolean(error)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({ error, className, ...props }) {
  return <textarea className={cx(fieldBase, fieldState(error), withWidth(className))} aria-invalid={Boolean(error)} {...props} />;
}

export function Spinner({ className }) {
  return <Loader2 className={cx('h-5 w-5 animate-spin text-indigo-600', className)} />;
}

export function LoadingState({ label = 'Loading…' }) {
  return (
    <div className="flex animate-fade-in flex-col items-center justify-center gap-3 py-20 text-sm text-slate-500" role="status">
      <span className="relative flex h-11 w-11 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-indigo-200/60" />
        <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-[var(--shadow-card)]">
          <Spinner />
        </span>
      </span>
      {label}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="flex animate-fade-in flex-col items-center justify-center px-6 py-16 text-center">
      <div className="relative mb-4">
        <div className="absolute -inset-3 rounded-full bg-gradient-to-br from-indigo-100 to-violet-100 opacity-70 blur-md" />
        <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-[var(--shadow-card)] ring-1 ring-slate-200/70">
          <Icon className="h-6 w-6 text-indigo-500" />
        </div>
      </div>
      <h3 className="text-base font-bold text-slate-900">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorAlert({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="flex animate-fade-in items-start gap-3 rounded-xl border border-red-200 bg-red-50/80 p-4 text-sm text-red-700" role="alert">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
      <p className="flex-1">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="font-semibold underline underline-offset-2 hover:no-underline">
          Retry
        </button>
      )}
    </div>
  );
}

const STATUS_STYLES = {
  SUBMITTED: { cls: 'bg-amber-50 text-amber-700 ring-amber-600/15', dot: 'bg-amber-500' },
  APPROVED: { cls: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15', dot: 'bg-emerald-500' },
  REJECTED: { cls: 'bg-red-50 text-red-700 ring-red-600/15', dot: 'bg-red-500' },
};
const STATUS_LABELS = { SUBMITTED: 'Submitted', APPROVED: 'Approved', REJECTED: 'Rejected' };

export function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] ?? { cls: 'bg-slate-50 text-slate-700 ring-slate-600/15', dot: 'bg-slate-400' };
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs leading-none font-semibold ring-1 ring-inset', style.cls)}>
      <span className={cx('h-1.5 w-1.5 rounded-full', style.dot)} aria-hidden="true" />
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

const ROLE_STYLES = {
  ADMIN: 'bg-violet-50 text-violet-700 ring-violet-600/15',
  MANAGER: 'bg-sky-50 text-sky-700 ring-sky-600/15',
  EMPLOYEE: 'bg-slate-100 text-slate-700 ring-slate-600/10',
};

export function RoleBadge({ role }) {
  return (
    <span className={cx('inline-flex items-center rounded-full px-2.5 py-1 text-xs leading-none font-semibold ring-1 ring-inset', ROLE_STYLES[role])}>
      {role.charAt(0) + role.slice(1).toLowerCase()}
    </span>
  );
}

const AVATAR_TONES = [
  'from-indigo-500 to-violet-500',
  'from-sky-500 to-indigo-500',
  'from-emerald-500 to-teal-500',
  'from-amber-500 to-orange-500',
  'from-rose-500 to-pink-500',
  'from-violet-500 to-fuchsia-500',
];

export function initials(name = '') {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || '?'
  );
}

/** Gradient initials avatar; the colour is stable per name. */
export function Avatar({ name, size = 'md', className }) {
  const sizes = { sm: 'h-7 w-7 text-[11px]', md: 'h-9 w-9 text-xs', lg: 'h-11 w-11 text-sm' };
  const tone = AVATAR_TONES[[...(name || '')].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % AVATAR_TONES.length];
  return (
    <span
      className={cx('inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-bold text-white shadow-sm ring-2 ring-white', tone, sizes[size], className)}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

export function Pagination({ pagination, onPageChange }) {
  if (!pagination || pagination.totalPages <= 1) return null;
  const { page, totalPages, total, pageSize } = pagination;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="flex flex-col-reverse items-center gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-600 sm:flex-row sm:justify-between sm:px-5">
      <span>
        Showing <strong className="text-slate-900">{from}</strong>–<strong className="text-slate-900">{to}</strong> of{' '}
        <strong className="text-slate-900">{total}</strong>
      </span>
      <div className="flex w-full gap-2 sm:w-auto">
        <Button variant="secondary" size="sm" icon={ChevronLeft} disabled={page <= 1} onClick={() => onPageChange(page - 1)} className="flex-1 sm:flex-none">
          Previous
        </Button>
        <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} className="flex-1 sm:flex-none">
          Next
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
