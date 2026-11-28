import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, MailCheck, MailWarning, RefreshCw, Send, UserPlus } from 'lucide-react';
import { Button, Card, EmptyState, ErrorAlert, LoadingState, PageHeader, Pagination, RoleBadge } from '../../components/ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useApi } from '../../hooks/useApi.js';
import { getErrorMessage } from '../../services/api.js';
import { adminService } from '../../services/index.js';
import { formatDateTime } from '../../utils/format.js';

const TABS = [
  { value: 'pending', label: 'Pending' },
  { value: 'expired', label: 'Expired' },
  { value: 'failed', label: 'Email failed' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'all', label: 'All' },
];

const STATUS = {
  PENDING: { label: 'Pending', cls: 'bg-amber-50 text-amber-700 ring-amber-600/20' },
  EXPIRED: { label: 'Expired', cls: 'bg-slate-100 text-slate-600 ring-slate-500/20' },
  ACCEPTED: { label: 'Accepted', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' },
  REVOKED: { label: 'Replaced', cls: 'bg-slate-100 text-slate-500 ring-slate-500/20' },
};

function StatusPill({ status }) {
  const s = STATUS[status] ?? STATUS.PENDING;
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${s.cls}`}>{s.label}</span>;
}

function EmailPill({ invitation }) {
  if (invitation.emailStatus === 'SENT') {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
        <MailCheck className="h-3.5 w-3.5" /> Email sent
      </span>
    );
  }
  if (invitation.emailStatus === 'FAILED') {
    return (
      <span className="inline-flex items-start gap-1 text-xs text-red-700" title={invitation.emailError || undefined}>
        <MailWarning className="mt-px h-3.5 w-3.5 shrink-0" />
        <span>Email failed{invitation.emailError ? `: ${invitation.emailError}` : ''}</span>
      </span>
    );
  }
  return <span className="text-xs text-slate-500">Sending…</span>;
}

function EmailServiceStatus() {
  const { data, loading, reload } = useApi(() => adminService.emailStatus(), []);
  if (loading && !data) return null;
  const ok = data?.ok;
  return (
    <div
      className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
        ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-800'
      }`}
    >
      <span className="flex items-start gap-2">
        {ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
        <span>
          <strong>Email service:</strong> {data?.message}
          {!ok && ' – invitation emails cannot be delivered until this is fixed (see README → Email setup).'}
        </span>
      </span>
      <button type="button" onClick={reload} className="inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline">
        <RefreshCw className="h-3.5 w-3.5" /> Check again
      </button>
    </div>
  );
}

/** Admin: track invitations, see delivery problems and resend links. */
export default function InvitationsPage() {
  const toast = useToast();
  const [tab, setTab] = useState('pending');
  const [page, setPage] = useState(1);
  const [resending, setResending] = useState(null);
  const { data, loading, error, canRetry, reload } = useApi(() => adminService.invitations({ status: tab, page, pageSize: 10 }), [tab, page]);

  async function resend(inv) {
    setResending(inv.user.id);
    try {
      const result = await adminService.resendInvitation(inv.user.id);
      if (result.email.sent) toast.success(`New invitation sent to ${inv.user.email}`);
      else toast.error(result.message);
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not resend the invitation'));
    } finally {
      setResending(null);
    }
  }

  const canResend = (inv) => inv.user.status === 'PENDING' && inv.status !== 'ACCEPTED';

  return (
    <>
      <PageHeader
        title="Invitations"
        description="Track account invitations, delivery problems and expiry. Resending creates a new link and disables the old one."
        action={
          <Link to="/admin/users/new" className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow-glow)] transition-all hover:-translate-y-px hover:from-indigo-500 hover:to-violet-500">
            <UserPlus className="h-4 w-4" />
            Invite user
          </Link>
        }
      />
      <EmailServiceStatus />

      <Card>
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-3 pt-2 sm:px-4" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.value}
              role="tab"
              aria-selected={tab === t.value}
              onClick={() => {
                setTab(t.value);
                setPage(1);
              }}
              className={`relative px-3 py-2.5 text-sm font-medium whitespace-nowrap ${tab === t.value ? 'text-indigo-700' : 'text-slate-500 hover:text-slate-800'}`}
            >
              {t.label}
              {tab === t.value && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-indigo-600" />}
            </button>
          ))}
        </div>

        {loading && !data ? (
          <LoadingState label="Loading invitations…" />
        ) : error ? (
          <div className="p-5">
            <ErrorAlert message={error} onRetry={canRetry ? reload : undefined} />
          </div>
        ) : data.items.length === 0 ? (
          <EmptyState icon={Send} title="No invitations here" description="Invitations appear here when you add a new user." />
        ) : (
          <div className={loading ? 'opacity-60' : ''}>
            <ul className="divide-y divide-slate-100">
              {data.items.map((inv) => {
                const expiredOrFailed = inv.status === 'EXPIRED' || inv.emailStatus === 'FAILED';
                return (
                  <li key={inv.id} className="flex flex-col gap-3 px-4 py-4 sm:px-5 lg:flex-row lg:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-slate-900">{inv.user.name}</p>
                        <RoleBadge role={inv.user.role} />
                        <StatusPill status={inv.status} />
                      </div>
                      <p className="mt-0.5 text-sm break-all text-slate-500">{inv.user.email}</p>
                      <div className="mt-1.5">
                        <EmailPill invitation={inv} />
                      </div>
                    </div>
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs text-slate-500 sm:text-sm lg:w-80">
                      <div>
                        <dt>Sent</dt>
                        <dd className="font-medium text-slate-700">{formatDateTime(inv.sentAt)}</dd>
                      </div>
                      <div>
                        <dt>{inv.status === 'ACCEPTED' ? 'Accepted' : 'Expires'}</dt>
                        <dd className={`font-medium ${inv.status === 'EXPIRED' ? 'text-red-600' : 'text-slate-700'}`}>
                          {formatDateTime(inv.status === 'ACCEPTED' ? inv.usedAt : inv.expiresAt)}
                        </dd>
                      </div>
                    </dl>
                    <div className="lg:w-32 lg:text-right">
                      {canResend(inv) && (
                        <Button
                          variant={expiredOrFailed ? 'primary' : 'secondary'}
                          size="sm"
                          icon={RefreshCw}
                          loading={resending === inv.user.id}
                          onClick={() => resend(inv)}
                          className="w-full lg:w-auto"
                        >
                          Resend
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <Pagination pagination={data.pagination} onPageChange={setPage} />
          </div>
        )}
      </Card>
    </>
  );
}
