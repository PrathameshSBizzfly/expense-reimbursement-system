import { CheckCircle2, Clock, Wallet, XCircle } from 'lucide-react';
import { formatCurrency } from '../utils/format.js';

const TONES = {
  indigo: { chip: 'from-indigo-500 to-violet-500 shadow-indigo-500/30', glow: 'bg-indigo-400' },
  emerald: { chip: 'from-emerald-500 to-teal-500 shadow-emerald-500/30', glow: 'bg-emerald-400' },
  amber: { chip: 'from-amber-400 to-orange-500 shadow-amber-500/30', glow: 'bg-amber-400' },
  red: { chip: 'from-rose-500 to-red-500 shadow-red-500/30', glow: 'bg-rose-400' },
};

function StatCard({ label, value, icon: Icon, tone, sub }) {
  const t = TONES[tone];
  return (
    <div className="group relative min-w-0 overflow-hidden rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)] sm:p-5">
      {/* Soft accent glow */}
      <div className={`pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full opacity-[0.12] blur-2xl transition-opacity duration-300 group-hover:opacity-25 ${t.glow}`} aria-hidden="true" />
      <div className="relative flex items-start justify-between gap-2">
        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{label}</p>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-lg sm:h-10 sm:w-10 ${t.chip}`}>
          <Icon className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
        </span>
      </div>
      <p className="relative mt-3 font-display text-xl font-extrabold tracking-tight break-words text-slate-900 tabular-nums sm:text-[28px] sm:leading-9">
        {value}
      </p>
      {sub && <p className="relative mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

/** The four summary cards shown on every dashboard (values come from the API). 2×2 on phones. */
export default function StatCards({ summary }) {
  return (
    <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <StatCard
        label="Total submitted"
        value={formatCurrency(summary.totalSubmittedAmount)}
        icon={Wallet}
        tone="indigo"
        sub={`${summary.totalClaims} claim${summary.totalClaims === 1 ? '' : 's'} in total`}
      />
      <StatCard
        label="Total approved"
        value={formatCurrency(summary.totalApprovedAmount)}
        icon={CheckCircle2}
        tone="emerald"
        sub={`${summary.approvedCount} approved claim${summary.approvedCount === 1 ? '' : 's'}`}
      />
      <StatCard
        label="Pending claims"
        value={summary.pendingCount}
        icon={Clock}
        tone="amber"
        sub={`${formatCurrency(summary.pendingAmount)} awaiting review`}
      />
      <StatCard label="Rejected claims" value={summary.rejectedCount} icon={XCircle} tone="red" />
    </div>
  );
}
