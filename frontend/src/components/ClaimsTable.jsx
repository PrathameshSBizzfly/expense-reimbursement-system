import { Eye, Paperclip } from 'lucide-react';
import { Link } from 'react-router-dom';
import { categoryLabel, claimNumber, formatCurrency, formatDate } from '../utils/format.js';
import { StatusBadge } from './ui.jsx';

/**
 * Table of claims. `detailPath(claim)` builds the link for the "View" action.
 * `showEmployee` adds an employee column (manager/admin views).
 */
export default function ClaimsTable({ claims, detailPath, showEmployee = false, showManager = false, actionLabel = 'View' }) {
  return (
    <div className="overflow-x-auto">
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
            <th className="px-5 py-3">Submitted</th>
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
              {showEmployee && <td className="px-5 py-3 whitespace-nowrap text-slate-700">{claim.employee?.name}</td>}
              {showManager && <td className="px-5 py-3 whitespace-nowrap text-slate-700">{claim.manager?.name}</td>}
              <td className="px-5 py-3 whitespace-nowrap text-slate-700">{categoryLabel(claim.category)}</td>
              <td className="px-5 py-3 text-right font-medium whitespace-nowrap text-slate-900 tabular-nums">
                {formatCurrency(claim.amount)}
              </td>
              <td className="px-5 py-3 whitespace-nowrap text-slate-600">{formatDate(claim.date)}</td>
              <td className="px-5 py-3 whitespace-nowrap">
                <StatusBadge status={claim.status} />
              </td>
              <td className="px-5 py-3 whitespace-nowrap text-slate-600">{formatDate(claim.createdAt)}</td>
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
  );
}
