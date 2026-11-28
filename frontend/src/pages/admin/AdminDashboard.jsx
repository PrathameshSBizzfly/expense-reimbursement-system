import { AlertTriangle, Briefcase, MailPlus, ShieldCheck, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import RecentClaims from '../../components/RecentClaims.jsx';
import StatCards from '../../components/StatCards.jsx';
import { ErrorAlert, LoadingState, PageHeader } from '../../components/ui.jsx';
import { useApi } from '../../hooks/useApi.js';
import { adminService } from '../../services/index.js';

function UserCount({ label, value, icon: Icon }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-4 text-center shadow-sm sm:flex-row sm:gap-4 sm:px-5 sm:text-left">
      <span className="rounded-lg bg-slate-100 p-2">
        <Icon className="h-5 w-5 text-slate-600" />
      </span>
      <div>
        <p className="text-xl font-semibold text-slate-900">{value}</p>
        <p className="text-xs text-slate-500 sm:text-sm">{label}</p>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const { data, loading, error, canRetry, reload } = useApi(() => adminService.dashboard(), []);

  return (
    <>
      <PageHeader title="Admin dashboard" description="Organisation-wide overview of users and expense claims." />
      {loading && !data ? (
        <LoadingState label="Loading dashboard…" />
      ) : error ? (
        <ErrorAlert message={error} onRetry={canRetry ? reload : undefined} />
      ) : (
        <div className="space-y-4 sm:space-y-6">
          {data.invitations?.failed > 0 && (
            <Link
              to="/admin/invitations"
              className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 hover:bg-amber-100"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <span>
                <strong>
                  {data.invitations.failed} invitation email{data.invitations.failed === 1 ? '' : 's'} could not be delivered.
                </strong>{' '}
                Check the email settings and resend from Invitations.
              </span>
            </Link>
          )}
          {(data.invitations?.pending > 0 || data.invitations?.expired > 0) && (
            <Link
              to="/admin/invitations"
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm hover:bg-slate-50"
            >
              <MailPlus className="h-5 w-5 shrink-0 text-indigo-500" />
              <span>
                <strong className="text-slate-900">{data.invitations.pending}</strong> pending invitation{data.invitations.pending === 1 ? '' : 's'}
                {data.invitations.expired > 0 && (
                  <>
                    {' · '}
                    <strong className="text-red-600">{data.invitations.expired}</strong> expired
                  </>
                )}
              </span>
            </Link>
          )}
          <StatCards summary={data.summary} />
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <UserCount label="Employees" value={data.users.EMPLOYEE} icon={UserRound} />
            <UserCount label="Managers" value={data.users.MANAGER} icon={Briefcase} />
            <UserCount label="Admins" value={data.users.ADMIN} icon={ShieldCheck} />
          </div>
          <RecentClaims
            title="Latest claims"
            description="The five most recently submitted claims"
            claims={data.recentClaims}
            detailPath={(c) => `/admin/claims/${c.id}`}
            viewAllTo="/admin/claims"
            showEmployee
            emptyTitle="No claims yet"
            emptyDescription="Claims submitted by employees will appear here."
          />
        </div>
      )}
    </>
  );
}
