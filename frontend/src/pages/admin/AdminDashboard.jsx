import { AlertTriangle, ArrowRight, Briefcase, FileText, MailPlus, ShieldCheck, UserPlus, UserRound, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import ClaimPipeline from '../../components/ClaimPipeline.jsx';
import DashboardHero, { heroPrimaryLink, heroSecondaryLink } from '../../components/DashboardHero.jsx';
import RecentClaims from '../../components/RecentClaims.jsx';
import StatCards from '../../components/StatCards.jsx';
import { Card, CardHeader, ErrorAlert, LoadingState } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useApi } from '../../hooks/useApi.js';
import { adminService } from '../../services/index.js';

function PeopleRow({ label, value, icon: Icon, tint }) {
  return (
    <li className="flex items-center gap-3 rounded-xl px-2 py-2.5">
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tint}`}>
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <span className="flex-1 text-sm font-medium text-slate-700">{label}</span>
      <span className="font-display text-lg font-extrabold text-slate-900 tabular-nums">{value}</span>
    </li>
  );
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const { data, loading, error, canRetry, reload } = useApi(() => adminService.dashboard(), []);

  return (
    <>
      <DashboardHero name={user.name} subtitle="Organisation-wide overview of users and expense claims.">
        <Link to="/admin/users/new" className={heroPrimaryLink}>
          <UserPlus className="h-4 w-4" />
          Invite user
        </Link>
        <Link to="/admin/claims" className={heroSecondaryLink}>
          <FileText className="h-4 w-4" />
          All claims
        </Link>
      </DashboardHero>

      {loading && !data ? (
        <LoadingState label="Loading dashboard…" />
      ) : error ? (
        <ErrorAlert message={error} onRetry={canRetry ? reload : undefined} />
      ) : (
        <div className="space-y-6">
          {data.invitations?.failed > 0 && (
            <Link
              to="/admin/invitations"
              className="flex animate-fade-up items-start gap-3 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 px-4 py-3.5 text-sm text-amber-900 shadow-sm transition-colors hover:from-amber-100"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <span className="flex-1">
                <strong>
                  {data.invitations.failed} invitation email{data.invitations.failed === 1 ? '' : 's'} could not be delivered.
                </strong>{' '}
                Check the email settings and resend from Invitations.
              </span>
              <ArrowRight className="mt-0.5 h-4 w-4 shrink-0" />
            </Link>
          )}

          <StatCards summary={data.summary} />

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="min-w-0 xl:col-span-2">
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
            <div className="space-y-6">
              <ClaimPipeline summary={data.summary} title="Company spend" description="Amount claimed across the organisation" />
              <Card>
                <CardHeader icon={Users} title="People" description="Accounts by role" />
                <ul className="p-3">
                  <PeopleRow label="Employees" value={data.users.EMPLOYEE} icon={UserRound} tint="bg-slate-100 text-slate-600" />
                  <PeopleRow label="Managers" value={data.users.MANAGER} icon={Briefcase} tint="bg-sky-50 text-sky-600" />
                  <PeopleRow label="Admins" value={data.users.ADMIN} icon={ShieldCheck} tint="bg-violet-50 text-violet-600" />
                </ul>
                {(data.invitations?.pending > 0 || data.invitations?.expired > 0) && (
                  <Link
                    to="/admin/invitations"
                    className="flex items-center gap-2 border-t border-slate-100 px-5 py-3 text-sm text-slate-600 transition-colors hover:bg-slate-50"
                  >
                    <MailPlus className="h-4 w-4 text-indigo-500" />
                    <span className="flex-1">
                      <strong className="text-slate-900">{data.invitations.pending}</strong> pending invitation{data.invitations.pending === 1 ? '' : 's'}
                      {data.invitations.expired > 0 && (
                        <>
                          {' · '}
                          <strong className="text-red-600">{data.invitations.expired}</strong> expired
                        </>
                      )}
                    </span>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                  </Link>
                )}
              </Card>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
