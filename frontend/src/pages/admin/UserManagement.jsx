import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Search, Trash2, UserPlus, Users } from 'lucide-react';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import { Card, EmptyState, ErrorAlert, Input, LoadingState, PageHeader, Pagination, RoleBadge, Select } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useApi } from '../../hooks/useApi.js';
import { getErrorMessage } from '../../services/api.js';
import { adminService } from '../../services/index.js';
import { formatDate } from '../../utils/format.js';

const PAGE_SIZE = 10;

export default function UserManagement() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [role, setRole] = useState('');
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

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
        description="Create users, assign employees to managers and manage roles."
        action={
          <Link
            to="/admin/users/new"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <UserPlus className="h-4 w-4" />
            Create user
          </Link>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center justify-end gap-3 border-b border-slate-200 px-5 py-3">
          <form onSubmit={submitSearch} className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onBlur={submitSearch}
              placeholder="Search name or email"
              className="w-56 pl-9"
              aria-label="Search users"
            />
          </form>
          <Select
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
            className="w-40"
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
            <div className="overflow-x-auto">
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
                        <RoleBadge role={u.role} />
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
