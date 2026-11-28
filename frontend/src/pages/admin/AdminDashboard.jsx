import { Briefcase, ShieldCheck, UserRound } from 'lucide-react';
import RecentClaims from '../../components/RecentClaims.jsx';
import StatCards from '../../components/StatCards.jsx';
import { ErrorAlert, LoadingState, PageHeader } from '../../components/ui.jsx';
import { useApi } from '../../hooks/useApi.js';
import { adminService } from '../../services/index.js';

function UserCount({ label, value, icon: Icon }) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
      <span className="rounded-lg bg-slate-100 p-2">
        <Icon className="h-5 w-5 text-slate-600" />
      </span>
      <div>
        <p className="text-xl font-semibold text-slate-900">{value}</p>
        <p className="text-sm text-slate-500">{label}</p>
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
        <div className="space-y-6">
          <StatCards summary={data.summary} />
          <div className="grid gap-4 sm:grid-cols-3">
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
