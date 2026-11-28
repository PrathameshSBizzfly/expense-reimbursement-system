import { useState } from 'react';
import { PieChart } from 'lucide-react';
import { formatCurrency } from '../utils/format.js';
import { Card, CardHeader } from './ui.jsx';

/*
 * "Where the money is": one stacked bar of claimed amount by status.
 * Status colours are the reserved good / warning / critical hues, validated for
 * colour-blind separation. They are below 3:1 contrast on white, so every segment is
 * also named in the legend with its amount and share (colour is never the only cue).
 */
const SEGMENTS = [
  { key: 'approved', label: 'Approved', color: '#10b981' },
  { key: 'pending', label: 'Awaiting review', color: '#f59e0b' },
  { key: 'rejected', label: 'Rejected', color: '#ef4444' },
];

export default function ClaimPipeline({ summary, title = 'Claim pipeline', description = 'Claimed amount by status' }) {
  const [hovered, setHovered] = useState(null);
  const total = Number(summary.totalSubmittedAmount) || 0;
  const values = {
    approved: Number(summary.totalApprovedAmount) || 0,
    pending: Number(summary.pendingAmount) || 0,
  };
  values.rejected = Math.max(0, Math.round((total - values.approved - values.pending) * 100) / 100);
  const counts = { approved: summary.approvedCount, pending: summary.pendingCount, rejected: summary.rejectedCount };
  const pct = (v) => (total > 0 ? (v / total) * 100 : 0);
  const visible = SEGMENTS.filter((s) => values[s.key] > 0);
  const active = SEGMENTS.find((s) => s.key === hovered);

  return (
    <Card className="flex flex-col">
      <CardHeader icon={PieChart} title={title} description={description} />
      <div className="flex flex-1 flex-col gap-6 p-4 sm:p-5">
        <div>
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Total claimed</p>
          <p className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">{formatCurrency(total)}</p>
        </div>

        {total === 0 ? (
          <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">No claims yet – the breakdown appears once claims are submitted.</p>
        ) : (
          <>
            {/* Stacked bar: 2px surface gaps between segments, rounded outer ends, hover tooltip per segment. */}
            <div className="relative">
              <div className="flex h-4 w-full gap-[2px] overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`Approved ${formatCurrency(values.approved)}, awaiting review ${formatCurrency(values.pending)}, rejected ${formatCurrency(values.rejected)}`}>
                {visible.map((s) => (
                  <div
                    key={s.key}
                    className="h-full cursor-default transition-opacity duration-200 first:rounded-l-full last:rounded-r-full"
                    style={{ width: `${pct(values[s.key])}%`, background: s.color, opacity: hovered && hovered !== s.key ? 0.35 : 1, minWidth: 6 }}
                    onMouseEnter={() => setHovered(s.key)}
                    onMouseLeave={() => setHovered(null)}
                  />
                ))}
              </div>
              {active && (
                <div className="pointer-events-none absolute -top-12 left-1/2 z-10 -translate-x-1/2 animate-fade-in rounded-lg bg-slate-900 px-3 py-1.5 text-xs whitespace-nowrap text-white shadow-lg">
                  <span className="font-semibold">{active.label}</span> · {formatCurrency(values[active.key])} ({pct(values[active.key]).toFixed(0)}%)
                </div>
              )}
            </div>

            {/* Legend = labels + values (text in text colours, swatch carries identity). */}
            <ul className="space-y-1">
              {SEGMENTS.map((s) => (
                <li
                  key={s.key}
                  className={`flex items-center gap-3 rounded-xl px-2 py-2 transition-colors ${hovered === s.key ? 'bg-slate-50' : ''}`}
                  onMouseEnter={() => setHovered(s.key)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden="true" />
                  <span className="flex-1 text-sm font-medium text-slate-700">
                    {s.label}
                    <span className="ml-1.5 text-xs font-normal text-slate-400">
                      {counts[s.key]} claim{counts[s.key] === 1 ? '' : 's'}
                    </span>
                  </span>
                  <span className="text-sm font-semibold text-slate-900 tabular-nums">{formatCurrency(values[s.key])}</span>
                  <span className="w-10 text-right text-xs text-slate-500 tabular-nums">{pct(values[s.key]).toFixed(0)}%</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Card>
  );
}
