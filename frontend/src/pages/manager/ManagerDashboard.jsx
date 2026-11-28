import { Users } from 'lucide-react';
import RecentClaims from '../../components/RecentClaims.jsx';
import StatCards from '../../components/StatCards.jsx';
import { ErrorAlert, LoadingState, PageHeader } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useApi } from '../../hooks/useApi.js';
import { managerService } from '../../services/index.js';

export default function ManagerDashboard() {
  const { user } = useAuth();
  const { data, loading, error, canRetry, reload } = useApi(() => managerService.dashboard(), []);

  return (
    <>
      <PageHeader title={`Welcome back, ${user.name.split(' ')[0]}`} description="Summary of expense claims assigned to you." />
      {loading && !data ? (
        <LoadingState label="Loading dashboard…" />
      ) : error ? (
        <ErrorAlert message={error} onRetry={canRetry ? reload : undefined} />
      ) : (
        <div className="space-y-6">
          <StatCards summary={data.summary} />
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600 shadow-sm">
            <Users className="h-5 w-5 text-slate-400" />
            You manage <strong className="text-slate-900">{data.teamSize}</strong> employee{data.teamSize === 1 ? '' : 's'}.
          </div>
          <RecentClaims
            title="Awaiting your review"
            description="The most recent claims pending a decision"
            claims={data.pendingClaims}
            detailPath={(c) => `/manager/claims/${c.id}`}
            viewAllTo="/manager/queue"
            showEmployee
            actionLabel="Review"
            emptyTitle="You're all caught up"
            emptyDescription="There are no claims waiting for your review."
          />
        </div>
      )}
    </>
  );
}
