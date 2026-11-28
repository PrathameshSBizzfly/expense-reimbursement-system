import { FilePlus2, FileText, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import ClaimPipeline from '../../components/ClaimPipeline.jsx';
import DashboardHero, { heroPrimaryLink, heroSecondaryLink } from '../../components/DashboardHero.jsx';
import RecentClaims from '../../components/RecentClaims.jsx';
import StatCards from '../../components/StatCards.jsx';
import { ErrorAlert, LoadingState } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useApi } from '../../hooks/useApi.js';
import { employeeService } from '../../services/index.js';

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const { data, loading, error, canRetry, reload } = useApi(() => employeeService.dashboard(), []);

  return (
    <>
      <DashboardHero
        name={user.name}
        subtitle="Here is an overview of your expense claims."
        highlight={
          data?.manager ? (
            <p className="inline-flex items-center gap-2 text-sm text-slate-300">
              <UserRound className="h-4 w-4 text-indigo-300" />
              Your claims are reviewed by <strong className="text-white">{data.manager.name}</strong>
            </p>
          ) : (
            data && <p className="text-sm text-amber-300">You are not assigned to a manager yet. Please contact an administrator.</p>
          )
        }
      >
        <Link to="/employee/claims/new" className={heroPrimaryLink}>
          <FilePlus2 className="h-4 w-4" />
          Submit expense
        </Link>
        <Link to="/employee/claims" className={heroSecondaryLink}>
          <FileText className="h-4 w-4" />
          My claims
        </Link>
      </DashboardHero>

      {loading && !data ? (
        <LoadingState label="Loading dashboard…" />
      ) : error ? (
        <ErrorAlert message={error} onRetry={canRetry ? reload : undefined} />
      ) : (
        <div className="space-y-6">
          <StatCards summary={data.summary} />
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="min-w-0 xl:col-span-2">
              <RecentClaims
                title="Recent claims"
                description="Your five most recent expense claims"
                claims={data.recentClaims}
                detailPath={(c) => `/employee/claims/${c.id}`}
                viewAllTo="/employee/claims"
                emptyTitle="No claims yet"
                emptyDescription="Submit your first expense claim to get reimbursed."
              />
            </div>
            <ClaimPipeline summary={data.summary} title="Your claims at a glance" />
          </div>
        </div>
      )}
    </>
  );
}
