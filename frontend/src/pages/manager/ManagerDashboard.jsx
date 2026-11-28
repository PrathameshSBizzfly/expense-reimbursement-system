import { ClipboardCheck, History, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import ClaimPipeline from '../../components/ClaimPipeline.jsx';
import DashboardHero, { heroPrimaryLink, heroSecondaryLink } from '../../components/DashboardHero.jsx';
import RecentClaims from '../../components/RecentClaims.jsx';
import StatCards from '../../components/StatCards.jsx';
import { ErrorAlert, LoadingState } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useApi } from '../../hooks/useApi.js';
import { managerService } from '../../services/index.js';

export default function ManagerDashboard() {
  const { user } = useAuth();
  const { data, loading, error, canRetry, reload } = useApi(() => managerService.dashboard(), []);
  const pending = data?.summary.pendingCount ?? 0;

  return (
    <>
      <DashboardHero
        name={user.name}
        subtitle="Summary of expense claims assigned to you."
        highlight={
          data && (
            <div className="flex flex-wrap gap-2 text-sm">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1 text-slate-200">
                <span className={`h-2 w-2 rounded-full ${pending ? 'bg-amber-400' : 'bg-emerald-400'}`} aria-hidden="true" />
                {pending ? `${pending} claim${pending === 1 ? '' : 's'} waiting for you` : 'You’re all caught up'}
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1 text-slate-200">
                <Users className="h-3.5 w-3.5" />
                You manage {data.teamSize} employee{data.teamSize === 1 ? '' : 's'}.
              </span>
            </div>
          )
        }
      >
        <Link to="/manager/queue" className={heroPrimaryLink}>
          <ClipboardCheck className="h-4 w-4" />
          Review queue
        </Link>
        <Link to="/manager/history" className={heroSecondaryLink}>
          <History className="h-4 w-4" />
          History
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
            <ClaimPipeline summary={data.summary} title="Team claims at a glance" description="Amount claimed by your team, by status" />
          </div>
        </div>
      )}
    </>
  );
}
