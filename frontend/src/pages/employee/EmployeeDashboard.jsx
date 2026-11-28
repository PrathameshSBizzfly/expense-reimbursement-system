import { FilePlus2, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import RecentClaims from '../../components/RecentClaims.jsx';
import StatCards from '../../components/StatCards.jsx';
import { ErrorAlert, LoadingState, PageHeader } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useApi } from '../../hooks/useApi.js';
import { employeeService } from '../../services/index.js';

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const { data, loading, error, canRetry, reload } = useApi(() => employeeService.dashboard(), []);

  return (
    <>
      <PageHeader
        title={`Welcome back, ${user.name.split(' ')[0]}`}
        description="Here is an overview of your expense claims."
        action={
          <Link
            to="/employee/claims/new"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <FilePlus2 className="h-4 w-4" />
            Submit expense
          </Link>
        }
      />
      {loading && !data ? (
        <LoadingState label="Loading dashboard…" />
      ) : error ? (
        <ErrorAlert message={error} onRetry={canRetry ? reload : undefined} />
      ) : (
        <div className="space-y-6">
          <StatCards summary={data.summary} />
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm shadow-sm">
            <UserRound className="h-5 w-5 text-slate-400" />
            {data.manager ? (
              <span className="text-slate-600">
                Your claims are reviewed by <strong className="text-slate-900">{data.manager.name}</strong> ({data.manager.email})
              </span>
            ) : (
              <span className="text-amber-700">You are not assigned to a manager yet. Please contact an administrator.</span>
            )}
          </div>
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
      )}
    </>
  );
}
