import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, RefreshCw, Search, Trash2, UserPlus, Users } from 'lucide-react';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import { Card, EmptyState, ErrorAlert, Input, LoadingState, PageHeader, Pagination, RoleBadge, Select } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useApi } from '../../hooks/useApi.js';
import { getErrorMessage } from '../../services/api.js';
import { adminService } from '../../services/index.js';
import { formatDate } from '../../utils/format.js';

const PAGE_SIZE = 10;

function PendingBadge() {
  return (
    <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-amber-700 ring-1 ring-amber-600/20 ring-inset">
      Invitation pending
    </span>
  );
}

export default function UserManagement() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [role, setRole] = useState('');
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [resendingId, setResendingId] = useState(null);

  async function resend(u) {
    setResendingId(u.id);
    try {
      const result = await adminService.resendInvitation(u.id);
      if (result.email.sent) toast.success(`New invitation sent to ${u.email}`);
      else toast.error(result.message);
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not resend the invitation'));
    } finally {
      setResendingId(null);
    }
  }

  const { data, loading, error, canRetry, reload } = useApi(
    () => adminService.users({ page, pageSize: PAGE_SIZE, role: role || undefined, search: search || undefined }),
    [page, role, search],
  );

  const submitSearch = useCallback(
    (e) => {
      e.preventDefault();
      setSearch(searchText.trim());
      setPage(1);
    },
    [searchText],
  );

  async function confirmDelete() {
    setDeleting(true);
    try {
      await adminService.deleteUser(toDelete.id);
      toast.success(`${toDelete.name} was deleted`);
      setToDelete(null);
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete user'));
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="User management"
        description="Invite users, assign employees to managers and manage roles."
        action={
          <Link
            to="/admin/users/new"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow-glow)] transition-all hover:-translate-y-px hover:from-indigo-500 hover:to-violet-500"
          >
            <UserPlus className="h-4 w-4" />
            Invite user
          </Link>
        }
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-5">
          <form onSubmit={submitSearch} className="relative w-full sm:w-auto">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onBlur={submitSearch}
              placeholder="Search name or email"
              className="w-full pl-9 sm:w-56"
              aria-label="Search users"
            />
          </form>
          <Select
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
            className="w-full sm:w-40"
            aria-label="Filter by role"
          >
            <option value="">All roles</option>
            <option value="ADMIN">Admins</option>
            <option value="MANAGER">Managers</option>
            <option value="EMPLOYEE">Employees</option>
          </Select>
        </div>

        {loading && !data ? (
          <LoadingState label="Loading users…" />
        ) : error ? (
          <div className="p-5">
            <ErrorAlert message={error} onRetry={canRetry ? reload : undefined} />
          </div>
        ) : data.items.length === 0 ? (
          <EmptyState icon={Users} title="No users found" description="Try a different search or role filter." />
        ) : (
          <div className={loading ? 'opacity-60' : ''}>
            {/* Phones and tablets: cards */}
            <ul className="divide-y divide-slate-100 lg:hidden">
              {data.items.map((u) => (
                <li key={u.id} className="px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">
                        {u.name} {u.id === me.id && <span className="text-xs font-normal text-slate-500">(you)</span>}
                      </p>
                      <p className="truncate text-xs text-slate-500">{u.email}</p>
                    </div>
                    <span className="inline-flex flex-wrap items-center gap-1.5">
                          <RoleBadge role={u.role} />
                          {u.status === 'PENDING' && <PendingBadge />}
                        </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    {u.role === 'EMPLOYEE' && (
                      <>
                        Reports to <span className="font-medium text-slate-700">{u.manager?.name}</span> · {u._count.claims} claims
                      </>
                    )}
                    {u.role === 'MANAGER' && `${u._count.employees} employees · ${u._count.assignedClaims} claims`}
                    {u.role === 'ADMIN' && `Added ${formatDate(u.createdAt)}`}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <Link
                      to={`/admin/users/${u.id}/edit`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 active:bg-slate-100"
                    >
                      <Pencil className="h-4 w-4" />
                      Edit
                    </Link>
                    {u.status === 'PENDING' && (
                      <button
                        onClick={() => resend(u)}
                        disabled={resendingId === u.id}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm font-medium text-indigo-700 active:bg-indigo-50 disabled:opacity-60"
                      >
                        <RefreshCw className={`h-4 w-4 ${resendingId === u.id ? 'animate-spin' : ''}`} />
                        Resend
                      </button>
                    )}
                    {u.id !== me.id && (
                      <button
                        onClick={() => setToDelete(u)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-600 active:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            {/* Laptops and up: table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50">
                  <tr className="text-left text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    <th className="px-5 py-3">Name</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Manager</th>
                    <th className="px-5 py-3">Team / Claims</th>
                    <th className="px-5 py-3">Created</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">
                          {u.name} {u.id === me.id && <span className="text-xs font-normal text-slate-500">(you)</span>}
                        </p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-5 py-3">
                        <span className="inline-flex flex-wrap items-center gap-1.5">
                          <RoleBadge role={u.role} />
                          {u.status === 'PENDING' && <PendingBadge />}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-slate-700">{u.manager?.name ?? <span className="text-slate-400">—</span>}</td>
                      <td className="px-5 py-3 text-slate-600">
                        {u.role === 'MANAGER' && `${u._count.employees} employees · ${u._count.assignedClaims} claims`}
                        {u.role === 'EMPLOYEE' && `${u._count.claims} claims`}
                        {u.role === 'ADMIN' && <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap text-slate-600">{formatDate(u.createdAt)}</td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <Link
                          to={`/admin/users/${u.id}/edit`}
                          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-indigo-600 hover:bg-indigo-50"
                        >
                          <Pencil className="h-4 w-4" />
                          Edit
                        </Link>
                        {u.status === 'PENDING' && (
                          <button
                            onClick={() => resend(u)}
                            disabled={resendingId === u.id}
                            className="ml-1 inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-60"
                            title="Send a new invitation email"
                          >
                            <RefreshCw className={`h-4 w-4 ${resendingId === u.id ? 'animate-spin' : ''}`} />
                            Resend
                          </button>
                        )}
                        {u.id !== me.id && (
                          <button
                            onClick={() => setToDelete(u)}
                            className="ml-1 inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination pagination={data.pagination} onPageChange={setPage} />
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete user?"
        message={`${toDelete?.name} (${toDelete?.email}) will be permanently deleted. Users with claims, reviews or team members cannot be deleted.`}
        confirmLabel="Delete user"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
