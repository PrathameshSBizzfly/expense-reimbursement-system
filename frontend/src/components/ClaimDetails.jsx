import { categoryLabel, claimNumber, formatCurrency, formatDate, formatDateTime } from '../utils/format.js';
import ReceiptViewer from './ReceiptViewer.jsx';
import { Card, CardHeader, StatusBadge } from './ui.jsx';

function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</dt>
      <dd className="mt-1 text-sm text-slate-900">{children}</dd>
    </div>
  );
}

/** Full read-only view of a claim: details, receipt and review outcome. */
export default function ClaimDetails({ claim, sidebar }) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Card>
          <CardHeader
            title={claimNumber(claim.id)}
            description={`Submitted ${formatDateTime(claim.createdAt)}`}
            action={<StatusBadge status={claim.status} />}
          />
          <dl className="grid gap-5 p-5 sm:grid-cols-2">
            <Detail label="Employee">
              {claim.employee?.name}
              <span className="block text-xs text-slate-500">{claim.employee?.email}</span>
            </Detail>
            <Detail label="Assigned manager">{claim.manager?.name}</Detail>
            <Detail label="Amount">
              <span className="text-lg font-semibold tabular-nums">{formatCurrency(claim.amount)}</span>
            </Detail>
            <Detail label="Category">{categoryLabel(claim.category)}</Detail>
            <Detail label="Expense date">{formatDate(claim.date)}</Detail>
            <Detail label="Last updated">{formatDateTime(claim.updatedAt)}</Detail>
            <div className="sm:col-span-2">
              <Detail label="Description">
                <p className="whitespace-pre-wrap">{claim.description}</p>
              </Detail>
            </div>
          </dl>
        </Card>

        <Card>
          <CardHeader title="Receipt" />
          <div className="p-5">
            <ReceiptViewer claim={claim} />
          </div>
        </Card>
      </div>

      <div className="space-y-6">
        {sidebar}
        <Card>
          <CardHeader title="Review" />
          <div className="p-5">
            {claim.review ? (
              <dl className="space-y-4">
                <Detail label="Decision">
                  <StatusBadge status={claim.review.decision} />
                </Detail>
                <Detail label="Reviewed by">{claim.review.reviewer?.name}</Detail>
                <Detail label="Reviewed on">{formatDateTime(claim.review.timestamp)}</Detail>
                <Detail label="Note">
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
    </div>
  );
}
