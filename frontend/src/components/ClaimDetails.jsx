import { categoryIcon } from '../utils/categoryIcons.js';
import { categoryLabel, claimNumber, formatCurrency, formatDate, formatDateTime } from '../utils/format.js';
import ReceiptViewer from './ReceiptViewer.jsx';
import { Card, CardHeader, StatusBadge } from './ui.jsx';

function Detail({ label, children, className = '' }) {
  return (
    <div className={className}>
      <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{label}</dt>
      <dd className="mt-1 text-sm font-medium break-words text-slate-900">{children}</dd>
    </div>
  );
}

function CategoryIcon({ category }) {
  const { icon: Icon, tint } = categoryIcon(category);
  return (
    <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm ring-1 ring-white ${tint}`} aria-hidden="true">
      <Icon className="h-6 w-6" />
    </span>
  );
}

/**
 * Full read-only view of a claim: details, receipt and review outcome.
 * DOM order is details → sidebar (e.g. Approve/Reject) → review → receipt, so on phones
 * the decision panel sits right under the claim summary. On large screens the
 * sidebar and review move into a right-hand column.
 */
export default function ClaimDetails({ claim, sidebar }) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader
          title={claimNumber(claim.id)}
          description={`Submitted ${formatDateTime(claim.createdAt)}`}
          action={<StatusBadge status={claim.status} />}
        />
        {/* Amount highlight */}
        <div className="relative m-4 mb-0 overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-violet-50 p-4 ring-1 ring-indigo-100 sm:m-5 sm:mb-0 sm:p-5">
          <div className="pointer-events-none absolute -top-10 -right-6 h-32 w-32 rounded-full bg-violet-200/40 blur-2xl" aria-hidden="true" />
          <div className="relative flex items-center gap-4">
            <CategoryIcon category={claim.category} />
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Amount</p>
              <p className="font-display text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">{formatCurrency(claim.amount)}</p>
            </div>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-5 p-4 sm:p-5">
          <Detail label="Category">{categoryLabel(claim.category)}</Detail>
          <Detail label="Expense date">{formatDate(claim.date)}</Detail>
          <Detail label="Employee">
            {claim.employee?.name}
            <span className="block text-xs break-all text-slate-500">{claim.employee?.email}</span>
          </Detail>
          <Detail label="Assigned manager">{claim.manager?.name}</Detail>
          <Detail label="Description" className="col-span-2">
            <p className="whitespace-pre-wrap">{claim.description}</p>
          </Detail>
          <Detail label="Last updated" className="col-span-2 sm:col-span-1">
            {formatDateTime(claim.updatedAt)}
          </Detail>
        </dl>
      </Card>

      <div className="space-y-4 sm:space-y-6 lg:col-start-3 lg:row-span-2 lg:row-start-1">
        {sidebar}
        <Card>
          <CardHeader title="Review" />
          <div className="p-4 sm:p-5">
            {claim.review ? (
              <dl className="grid grid-cols-2 gap-4 lg:grid-cols-1">
                <Detail label="Decision">
                  <StatusBadge status={claim.review.decision} />
                </Detail>
                <Detail label="Reviewed by">{claim.review.reviewer?.name}</Detail>
                <Detail label="Reviewed on" className="col-span-2 lg:col-span-1">
                  {formatDateTime(claim.review.timestamp)}
                </Detail>
                <Detail label="Note" className="col-span-2 lg:col-span-1">
                  {claim.review.note ? (
                    <p className="whitespace-pre-wrap">{claim.review.note}</p>
                  ) : (
                    <span className="text-slate-500">No note added</span>
                  )}
                </Detail>
              </dl>
            ) : (
              <p className="text-sm text-slate-500">This claim is awaiting review by {claim.manager?.name}.</p>
            )}
          </div>
        </Card>
      </div>

      <Card className="lg:col-span-2">
        <CardHeader title="Receipt" />
        <div className="p-4 sm:p-5">
          <ReceiptViewer claim={claim} />
        </div>
      </Card>
    </div>
  );
}
