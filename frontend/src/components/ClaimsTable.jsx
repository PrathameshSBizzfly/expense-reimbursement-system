import { ArrowUpRight, ChevronRight, Paperclip } from 'lucide-react';
import { Link } from 'react-router-dom';
import { categoryIcon } from '../utils/categoryIcons.js';
import { categoryLabel, claimNumber, formatCurrency, formatDate } from '../utils/format.js';
import { Avatar, StatusBadge } from './ui.jsx';

function CategoryChip({ category, size = 'md' }) {
  const { icon: Icon, tint } = categoryIcon(category);
  const box = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-10 w-10 rounded-xl';
  return (
    <span className={`flex shrink-0 items-center justify-center ${box} ${tint}`} aria-hidden="true">
      <Icon className={size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />
    </span>
  );
}

/**
 * List of claims: a card list on phones, a full table from the `lg` breakpoint (1024px) up.
 * `detailPath(claim)` builds the link for the "View" action.
 * `showEmployee` / `showManager` add those columns (manager/admin views).
 * `compact` (dashboard widgets) folds the expense date under the claim and drops "Submitted".
 */
export default function ClaimsTable({ claims, detailPath, showEmployee = false, showManager = false, actionLabel = 'View', compact = false }) {
  return (
    <>
      {/* Phones and tablets: tappable cards */}
      <ul className="divide-y divide-slate-100 lg:hidden">
        {claims.map((claim) => (
          <li key={claim.id}>
            <Link
              to={detailPath(claim)}
              className="flex items-center gap-3 px-4 py-4 transition-colors active:bg-slate-100"
              aria-label={`${actionLabel} ${claimNumber(claim.id)}`}
            >
              <CategoryChip category={claim.category} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    {claimNumber(claim.id)}
                    {claim.hasReceipt && <Paperclip className="h-3.5 w-3.5 text-slate-400" aria-label="Has receipt" />}
                  </span>
                  <span className="font-display text-base font-bold text-slate-900 tabular-nums">{formatCurrency(claim.amount)}</span>
                </div>
                {(showEmployee || showManager) && (
                  <p className="mt-0.5 truncate text-sm text-slate-700">
                    {showEmployee && claim.employee?.name}
                    {showEmployee && showManager && <span className="text-slate-400"> → </span>}
                    {showManager && claim.manager?.name}
                  </p>
                )}
                <div className="mt-1.5 flex items-center justify-between gap-3">
                  <span className="truncate text-xs text-slate-500">
                    {categoryLabel(claim.category)} · {formatDate(claim.date)}
                  </span>
                  <StatusBadge status={claim.status} />
                </div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-slate-300" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>

      {/* Laptops and up: table */}
      <div className="relative hidden overflow-x-auto lg:block">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/70 text-left text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              <th className="px-5 py-3">Claim</th>
              {showEmployee && <th className="px-5 py-3">Employee</th>}
              {showManager && <th className="px-5 py-3">Manager</th>}
              <th className="px-5 py-3 text-right">Amount</th>
              {!compact && <th className="px-5 py-3">Expense date</th>}
              <th className="px-5 py-3">Status</th>
              {!compact && <th className="hidden px-5 py-3 2xl:table-cell">Submitted</th>}
              <th className="px-5 py-3 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {claims.map((claim) => (
              <tr key={claim.id} className="group transition-colors hover:bg-indigo-50/40">
                <td className="px-5 py-3.5 whitespace-nowrap">
                  <div className="flex items-center gap-3">
                    <CategoryChip category={claim.category} size="sm" />
                    <div>
                      <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                        {claimNumber(claim.id)}
                        {claim.hasReceipt && <Paperclip className="h-3.5 w-3.5 text-slate-400" aria-label="Has receipt" />}
                      </span>
                      <span className="text-xs text-slate-500">
                        {categoryLabel(claim.category)}
                        {compact && ` · ${formatDate(claim.date)}`}
                      </span>
                    </div>
                  </div>
                </td>
                {showEmployee && (
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5" title={claim.employee?.name}>
                      <Avatar name={claim.employee?.name} size="sm" />
                      <span className="block max-w-[11rem] truncate font-medium whitespace-nowrap text-slate-700">{claim.employee?.name}</span>
                    </div>
                  </td>
                )}
                {showManager && <td className="px-5 py-3.5 whitespace-nowrap text-slate-600">{claim.manager?.name}</td>}
                <td className="px-5 py-3.5 text-right font-display font-bold whitespace-nowrap text-slate-900 tabular-nums">{formatCurrency(claim.amount)}</td>
                {!compact && <td className="px-5 py-3.5 whitespace-nowrap text-slate-600">{formatDate(claim.date)}</td>}
                <td className="px-5 py-3.5 whitespace-nowrap">
                  <StatusBadge status={claim.status} />
                </td>
                {!compact && <td className="hidden px-5 py-3.5 whitespace-nowrap text-slate-500 2xl:table-cell">{formatDate(claim.createdAt)}</td>}
                <td className="px-5 py-3.5 text-right whitespace-nowrap">
                  <Link
                    to={detailPath(claim)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-indigo-600 transition-colors hover:bg-indigo-100/70"
                  >
                    {actionLabel}
                    <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
