import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Briefcase,
  Check,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Mail,
  MailCheck,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import BackLink from '../../components/BackLink.jsx';
import { Button, Card, ErrorAlert, Field, Input, LoadingState, PageHeader, Select } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { getErrorMessage, getFieldErrors } from '../../services/api.js';
import { adminService } from '../../services/index.js';
import { formatDateTime } from '../../utils/format.js';

const EMPTY = { name: '', email: '', password: '', role: 'EMPLOYEE', managerId: '' };

const ROLES = [
  {
    value: 'EMPLOYEE',
    label: 'Employee',
    icon: UserRound,
    description: 'Submits expense claims. Reports to a manager.',
    accent: 'indigo',
  },
  {
    value: 'MANAGER',
    label: 'Manager',
    icon: Briefcase,
    description: 'Reviews and approves claims from their team.',
    accent: 'sky',
  },
  {
    value: 'ADMIN',
    label: 'Admin',
    icon: ShieldCheck,
    description: 'Manages users and sees every claim.',
    accent: 'purple',
  },
];

const ACCENTS = {
  indigo: { ring: 'border-indigo-600 ring-1 ring-indigo-600 bg-indigo-50/60', icon: 'bg-indigo-600 text-white' },
  sky: { ring: 'border-sky-600 ring-1 ring-sky-600 bg-sky-50/60', icon: 'bg-sky-600 text-white' },
  purple: { ring: 'border-purple-600 ring-1 ring-purple-600 bg-purple-50/60', icon: 'bg-purple-600 text-white' },
};

const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'Contains a letter', test: (p) => /[A-Za-z]/.test(p) },
  { label: 'Contains a number', test: (p) => /[0-9]/.test(p) },
];

function validate(form, { passwordAllowed }) {
  const errors = {};
  if (form.name.trim().length < 2) errors.name = 'Name must be at least 2 characters';
  if (!form.email.trim()) errors.email = 'Email is required';
  else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = 'Enter a valid email address';
  // New users choose their own password from the invitation email; admins can only reset an ACTIVE user's password.
  if (passwordAllowed && form.password) {
    if (!PASSWORD_RULES.every((r) => r.test(form.password))) errors.password = 'Password does not meet the requirements';
  }
  if (form.role === 'EMPLOYEE' && !form.managerId) errors.managerId = 'Select the manager this employee reports to';
  return errors;
}

function SectionTitle({ step, title, description }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
        {step}
      </span>
      <div>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        <p className="mt-0.5 text-sm text-slate-500">{description}</p>
      </div>
    </div>
  );
}

/** Accessible radio "cards" for choosing the role. */
function RolePicker({ value, onChange, disabledRoles }) {
  return (
    <fieldset>
      <legend className="sr-only">Role</legend>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {ROLES.map((role) => {
          const selected = value === role.value;
          const disabledReason = disabledRoles[role.value];
          const Icon = role.icon;
          return (
            <label
              key={role.value}
              title={disabledReason}
              className={`relative flex cursor-pointer flex-col rounded-xl border p-4 transition-colors focus-within:ring-2 focus-within:ring-indigo-200 ${
                selected ? ACCENTS[role.accent].ring : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
              } ${disabledReason ? 'cursor-not-allowed opacity-50 hover:bg-white' : ''}`}
            >
              <input
                type="radio"
                name="role"
                value={role.value}
                checked={selected}
                disabled={Boolean(disabledReason)}
                onChange={() => onChange(role.value)}
                className="sr-only"
              />
              <div className="flex items-center justify-between">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                    selected ? ACCENTS[role.accent].icon : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                    selected ? 'border-transparent bg-slate-900 text-white' : 'border-slate-300'
                  }`}
                  aria-hidden="true"
                >
                  {selected && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
              </div>
              <span className="mt-3 text-sm font-semibold text-slate-900">{role.label}</span>
              <span className="mt-1 text-xs leading-relaxed text-slate-500">{role.description}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Notice({ tone = 'info', children }) {
  const styles =
    tone === 'warning'
      ? 'border-amber-200 bg-amber-50 text-amber-800'
      : 'border-slate-200 bg-slate-50 text-slate-600';
  const Icon = tone === 'warning' ? AlertTriangle : Info;
  return (
    <div className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${styles}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

/** Invitation status for a user who hasn't activated their account yet. */
function InvitationPanel({ invitation, onResend, resending }) {
  const expired = invitation && new Date(invitation.expiresAt) <= new Date();
  const failed = invitation?.emailStatus === 'FAILED';
  const tone = expired || failed ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-slate-50';
  return (
    <div className={`rounded-xl border p-4 ${tone}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <MailCheck className="h-4 w-4 text-slate-500" />
            Waiting for the user to accept their invitation
          </p>
          {invitation ? (
            <ul className="mt-2 space-y-1 text-xs text-slate-600">
              <li>Sent {formatDateTime(invitation.createdAt)}</li>
              <li className={expired ? 'font-medium text-red-600' : ''}>
                {expired ? 'Expired' : 'Expires'} {formatDateTime(invitation.expiresAt)}
              </li>
              {failed && <li className="font-medium text-red-600">Email could not be delivered{invitation.emailError ? `: ${invitation.emailError}` : ''}</li>}
            </ul>
          ) : (
            <p className="mt-1 text-xs text-slate-600">No active invitation.</p>
          )}
        </div>
        <Button type="button" variant={expired || failed ? 'primary' : 'secondary'} size="sm" icon={RefreshCw} loading={resending} onClick={onResend}>
          Resend invitation
        </Button>
      </div>
      <p className="mt-3 text-xs text-slate-500">Resending emails a new link and disables the previous one. Passwords are set by the user, not by admins.</p>
    </div>
  );
}

/**
 * Create a new user, or edit an existing one.
 * Manager assignment rules (also enforced by the API):
 *  - Employee -> a manager is required (only users with the Manager role are listed)
 *  - Manager / Admin -> no manager; the field is hidden
 */
export default function UserFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { user: me } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState(EMPTY);
  const [original, setOriginal] = useState(null);
  const [managers, setManagers] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    let active = true;
    const requests = [adminService.users({ role: 'MANAGER', pageSize: 100 })];
    if (isEdit) requests.push(adminService.user(id));
    Promise.all(requests)
      .then(([managerList, existing]) => {
        if (!active) return;
        setManagers(managerList.items.filter((m) => String(m.id) !== String(id)));
        if (existing) {
          setOriginal(existing);
          setForm({
            name: existing.name,
            email: existing.email,
            password: '',
            role: existing.role,
            managerId: existing.managerId ? String(existing.managerId) : '',
          });
        }
      })
      .catch((err) => active && setLoadError(getErrorMessage(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  const editingSelf = isEdit && Number(id) === me.id;
  const isPendingUser = isEdit && original?.status === 'PENDING';
  const passwordAllowed = isEdit && !isPendingUser;
  const currentInvitation = original?.invitations?.[0];
  const [resending, setResending] = useState(false);

  async function resendInvitation() {
    setResending(true);
    try {
      const result = await adminService.resendInvitation(original.id);
      if (result.email.sent) toast.success(`New invitation sent to ${original.email}`);
      else toast.error(result.message);
      setOriginal((o) => ({ ...o, invitations: [result.invitation] }));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not resend the invitation'));
    } finally {
      setResending(false);
    }
  }
  const teamSize = original?.role === 'MANAGER' ? original._count?.employees ?? 0 : 0;

  // Roles that cannot be selected, with the reason shown on hover.
  const disabledRoles = useMemo(() => {
    const disabled = {};
    if (editingSelf) {
      for (const r of ROLES) if (r.value !== original?.role) disabled[r.value] = 'You cannot change your own role';
    } else if (teamSize > 0) {
      for (const r of ROLES) if (r.value !== 'MANAGER') disabled[r.value] = 'Reassign this manager’s employees first';
    }
    if (managers.length === 0 && form.role !== 'EMPLOYEE') disabled.EMPLOYEE = 'Create a manager first';
    return disabled;
  }, [editingSelf, original, teamSize, managers.length, form.role]);

  const update = (field) => (e) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [field]: value }));
    if (errors[field]) setErrors((errs) => ({ ...errs, [field]: undefined }));
  };

  function changeRole(role) {
    // Managers and admins never keep a manager assignment.
    setForm((f) => ({ ...f, role, managerId: role === 'EMPLOYEE' ? f.managerId : '' }));
    setErrors((errs) => ({ ...errs, role: undefined, managerId: undefined }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validate(form, { passwordAllowed });
    setErrors(found);
    setSubmitError('');
    if (Object.keys(found).length) return;

    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      role: form.role,
      managerId: form.role === 'EMPLOYEE' ? Number(form.managerId) : null,
      ...(passwordAllowed && form.password && { password: form.password }),
    };

    setSaving(true);
    try {
      if (isEdit) {
        await adminService.updateUser(id, payload);
        toast.success(`${payload.name} was updated`);
      } else {
        const result = await adminService.createUser(payload);
        // Be honest: the account exists either way, but say whether the email really went out.
        if (result.email.sent) toast.success(`Invitation sent to ${payload.email}`);
        else toast.error(result.message);
      }
      navigate(isEdit ? '/admin/users' : '/admin/invitations');
    } catch (err) {
      setErrors(getFieldErrors(err));
      setSubmitError(getErrorMessage(err, 'Could not save the user'));
      setSaving(false);
    }
  }

  const selectedManager = managers.find((m) => String(m.id) === form.managerId);
  const roleLabel = ROLES.find((r) => r.value === form.role)?.label;

  return (
    <>
      <PageHeader
        back={<BackLink to="/admin/users" label="Back to users" />}
        title={isEdit ? 'Edit user' : 'Invite a new user'}
        description={
          isEdit ? 'Update account details, role or reporting line.' : 'Create the account and email an invitation so they can set their own password.'
        }
      />

      {loading ? (
        <LoadingState />
      ) : loadError ? (
        <ErrorAlert message={loadError} />
      ) : (
        <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <ErrorAlert message={submitError} />

            {/* 1. Account details */}
            <Card className="p-6">
              <SectionTitle step="1" title="Account details" description="Used to sign in and shown across the app." />
              <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Field label="Full name" htmlFor="name" error={errors.name} required>
                    <Input id="name" value={form.name} onChange={update('name')} error={errors.name} placeholder="e.g. Ananya Singh" autoComplete="off" />
                  </Field>
                </div>
                <div className="sm:col-span-2">
                  <Field label="Work email" htmlFor="email" error={errors.email} required>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <Input
                        id="email"
                        type="email"
                        value={form.email}
                        onChange={update('email')}
                        error={errors.email}
                        placeholder="name@company.com"
                        className="pl-9"
                        autoComplete="off"
                      />
                    </div>
                  </Field>
                </div>
                {passwordAllowed ? (
                  <div className="sm:col-span-2">
                    <Field label="New password" htmlFor="password" error={errors.password} hint="Leave blank to keep the current password.">
                      <div className="relative">
                        <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <Input
                          id="password"
                          type={showPassword ? 'text' : 'password'}
                          value={form.password}
                          onChange={update('password')}
                          error={errors.password}
                          className="pr-10 pl-9"
                          autoComplete="new-password"
                          placeholder="••••••••"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </Field>
                    {form.password && (
                      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1" aria-label="Password requirements">
                        {PASSWORD_RULES.map((rule) => {
                          const ok = rule.test(form.password);
                          return (
                            <li key={rule.label} className={`flex items-center gap-1.5 text-xs ${ok ? 'text-emerald-600' : 'text-slate-500'}`}>
                              <span className={`flex h-3.5 w-3.5 items-center justify-center rounded-full ${ok ? 'bg-emerald-100' : 'bg-slate-100'}`}>
                                {ok && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                              </span>
                              {rule.label}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                ) : isPendingUser ? (
                  <div className="sm:col-span-2">
                    <InvitationPanel invitation={currentInvitation} onResend={resendInvitation} resending={resending} />
                  </div>
                ) : (
                  <div className="sm:col-span-2">
                    <Notice>
                      <span className="flex items-start gap-2">
                        <span>
                          An <strong>invitation email</strong> will be sent to this address. The person sets their own password from the
                          link, which is valid for 24 hours. You never need to share a password.
                        </span>
                      </span>
                    </Notice>
                  </div>
                )}
              </div>
            </Card>

            {/* 2. Role & reporting */}
            <Card className="p-6">
              <SectionTitle step="2" title="Role & reporting" description="The role decides what this person can do in ExpenseFlow." />
              <div className="mt-6 space-y-5">
                <RolePicker value={form.role} onChange={changeRole} disabledRoles={disabledRoles} />

                {editingSelf && <Notice>You cannot change your own role.</Notice>}
                {!editingSelf && teamSize > 0 && (
                  <Notice tone="warning">
                    This manager has {teamSize} employee{teamSize === 1 ? '' : 's'} reporting to them. Reassign them before changing this role.
                  </Notice>
                )}

                {form.role === 'EMPLOYEE' ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    {managers.length === 0 ? (
                      <Notice tone="warning">
                        There are no managers yet. An employee must report to a manager.{' '}
                        <button type="button" className="font-medium underline" onClick={() => changeRole('MANAGER')}>
                          Create a manager instead
                        </button>
                      </Notice>
                    ) : (
                      <Field
                        label="Reports to"
                        htmlFor="managerId"
                        error={errors.managerId}
                        hint="Their expense claims will be sent to this manager for approval."
                        required
                      >
                        <Select id="managerId" value={form.managerId} onChange={update('managerId')} error={errors.managerId}>
                          <option value="">Select a manager…</option>
                          {managers.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} · {m._count?.employees ?? 0} in team{m.status === 'PENDING' ? ' · invitation pending' : ''}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    )}
                    {isEdit && original?.role === 'EMPLOYEE' && form.managerId && form.managerId !== String(original.managerId) && (
                      <p className="mt-3 text-xs text-slate-500">Any pending claims will move to the new manager.</p>
                    )}
                  </div>
                ) : (
                  <Notice>
                    {form.role === 'MANAGER'
                      ? 'Managers do not report to another manager, so no manager assignment is needed.'
                      : 'Admins are not part of the approval chain, so no manager assignment is needed.'}
                  </Notice>
                )}
              </div>
            </Card>
          </div>

          {/* Summary + actions */}
          <div className="lg:col-span-1">
            <Card className="p-6 lg:sticky lg:top-24">
              <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Summary</h2>
              <div className="mt-4 flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
                  {(form.name.trim() || '?')
                    .split(/\s+/)
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">{form.name.trim() || 'New user'}</p>
                  <p className="truncate text-sm text-slate-500">{form.email.trim() || 'No email yet'}</p>
                </div>
              </div>
              <dl className="mt-5 space-y-3 border-t border-slate-200 pt-5 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Role</dt>
                  <dd className="font-medium text-slate-900">{roleLabel}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Reports to</dt>
                  <dd className="text-right font-medium text-slate-900">
                    {form.role !== 'EMPLOYEE' ? (
                      <span className="font-normal text-slate-400">Not applicable</span>
                    ) : selectedManager ? (
                      selectedManager.name
                    ) : (
                      <span className="font-normal text-amber-600">Not selected</span>
                    )}
                  </dd>
                </div>
                {form.role === 'MANAGER' && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Team</dt>
                    <dd className="flex items-center gap-1.5 font-medium text-slate-900">
                      <Users className="h-4 w-4 text-slate-400" />
                      {teamSize} employee{teamSize === 1 ? '' : 's'}
                    </dd>
                  </div>
                )}
              </dl>
              <div className="mt-6 flex flex-col gap-2">
                <Button type="submit" loading={saving} icon={isEdit ? Save : Send} className="w-full">
                  {isEdit ? 'Save changes' : 'Create Account & Send Invitation'}
                </Button>
                <Link
                  to="/admin/users"
                  className="rounded-lg px-4 py-2 text-center text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </Link>
              </div>
            </Card>
          </div>
        </form>
      )}
    </>
  );
}
