import { CheckCircle2, Clock, Wallet, XCircle } from 'lucide-react';
import { formatCurrency } from '../utils/format.js';

function StatCard({ label, value, icon: Icon, tone, sub }) {
  const tones = {
    indigo: 'bg-indigo-50 text-indigo-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
  };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`rounded-lg p-2 ${tones[tone]}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

/** The four summary cards shown on every dashboard (values come from the API). */
export default function StatCards({ summary }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
