import { ChevronRight, Eye, Paperclip } from 'lucide-react';
import { Link } from 'react-router-dom';
import { categoryLabel, claimNumber, formatCurrency, formatDate } from '../utils/format.js';
import { StatusBadge } from './ui.jsx';

/**
 * List of claims: a card list on phones, a full table from the `lg` breakpoint (1024px) up.
 * `detailPath(claim)` builds the link for the "View" action.
 * `showEmployee` / `showManager` add those columns (manager/admin views).
 */
export default function ClaimsTable({ claims, detailPath, showEmployee = false, showManager = false, actionLabel = 'View' }) {
  return (
    <>
      {/* Phones and tablets: tappable cards */}
      <ul className="divide-y divide-slate-100 lg:hidden">
        {claims.map((claim) => (
          <li key={claim.id}>
            <Link
              to={detailPath(claim)}
              className="flex items-center gap-3 px-4 py-4 active:bg-slate-100"
              aria-label={`${actionLabel} ${claimNumber(claim.id)}`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    {claimNumber(claim.id)}
                    {claim.hasReceipt && <Paperclip className="h-3.5 w-3.5 text-slate-400" aria-label="Has receipt" />}
                  </span>
                  <span className="text-base font-semibold text-slate-900 tabular-nums">{formatCurrency(claim.amount)}</span>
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
      <div className="hidden overflow-x-auto lg:block">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr className="text-left text-xs font-semibold tracking-wide text-slate-500 uppercase">
              <th className="px-5 py-3">Claim ID</th>
              {showEmployee && <th className="px-5 py-3">Employee</th>}
              {showManager && <th className="px-5 py-3">Manager</th>}
              <th className="px-5 py-3">Category</th>
              <th className="px-5 py-3 text-right">Amount</th>
              <th className="px-5 py-3">Expense date</th>
              <th className="px-5 py-3">Status</th>
              <th className="hidden px-5 py-3 xl:table-cell">Submitted</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {claims.map((claim) => (
              <tr key={claim.id} className="hover:bg-slate-50">
                <td className="px-5 py-3 font-medium whitespace-nowrap text-slate-900">
                  <span className="inline-flex items-center gap-1.5">
                    {claimNumber(claim.id)}
                    {claim.hasReceipt && <Paperclip className="h-3.5 w-3.5 text-slate-400" aria-label="Has receipt" />}
                  </span>
                </td>
                {showEmployee && <td className="min-w-[8rem] px-5 py-3 text-slate-700">{claim.employee?.name}</td>}
                {showManager && <td className="min-w-[8rem] px-5 py-3 text-slate-700">{claim.manager?.name}</td>}
                <td className="px-5 py-3 whitespace-nowrap text-slate-700">{categoryLabel(claim.category)}</td>
                <td className="px-5 py-3 text-right font-medium whitespace-nowrap text-slate-900 tabular-nums">
                  {formatCurrency(claim.amount)}
                </td>
                <td className="px-5 py-3 whitespace-nowrap text-slate-600">{formatDate(claim.date)}</td>
                <td className="px-5 py-3 whitespace-nowrap">
                  <StatusBadge status={claim.status} />
                </td>
                <td className="hidden px-5 py-3 whitespace-nowrap text-slate-600 xl:table-cell">{formatDate(claim.createdAt)}</td>
                <td className="px-5 py-3 text-right whitespace-nowrap">
                  <Link
                    to={detailPath(claim)}
                    className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-indigo-600 hover:bg-indigo-50"
                  >
                    <Eye className="h-4 w-4" />
                    {actionLabel}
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
