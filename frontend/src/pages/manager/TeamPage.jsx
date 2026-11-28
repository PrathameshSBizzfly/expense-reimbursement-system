import { Users } from 'lucide-react';
import { Card, EmptyState, ErrorAlert, LoadingState, PageHeader } from '../../components/ui.jsx';
import { useApi } from '../../hooks/useApi.js';
import { managerService } from '../../services/index.js';
import { formatDate } from '../../utils/format.js';

const initials = (name) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

/** Employees who report to the logged-in manager (from the API - only their own team). */
export default function TeamPage() {
  const { data, loading, error, canRetry, reload } = useApi(() => managerService.team(), []);

  return (
    <>
      <PageHeader title="My team" description="Employees who report to you. You review their expense claims." />
      {loading && !data ? (
        <LoadingState label="Loading your team…" />
      ) : error ? (
        <ErrorAlert message={error} onRetry={canRetry ? reload : undefined} />
      ) : data.length === 0 ? (
        <Card>
          <EmptyState icon={Users} title="No employees yet" description="When an admin assigns employees to you, they’ll appear here." />
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((member) => (
            <li key={member.id}>
              <Card className="flex h-full items-start gap-3 p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
                  {initials(member.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-slate-900">{member.name}</p>
                    {member.status === 'PENDING' && (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-600/20 ring-inset">
                        Invitation pending
                      </span>
                    )}
                  </div>
                  <p className="text-sm break-all text-slate-500">{member.email}</p>
                  <p className="mt-2 text-xs text-slate-500">
                    {member._count.claims} claim{member._count.claims === 1 ? '' : 's'} ·{' '}
                    {member.activatedAt ? `Active since ${formatDate(member.activatedAt)}` : `Added ${formatDate(member.createdAt)}`}
                  </p>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
