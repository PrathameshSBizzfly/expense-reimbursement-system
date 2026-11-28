import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, CheckCircle2, Eye, EyeOff, KeyRound, Receipt, ShieldCheck, XCircle } from 'lucide-react';
import { Button, ErrorAlert, Field, Input, LoadingState } from '../components/ui.jsx';
import { getErrorMessage, getFieldErrors } from '../services/api.js';
import { invitationService } from '../services/index.js';
import { ROLE_LABELS, formatDateTime } from '../utils/format.js';

const RULES = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'Contains a letter', test: (p) => /[A-Za-z]/.test(p) },
  { label: 'Contains a number', test: (p) => /[0-9]/.test(p) },
];
const REDIRECT_SECONDS = 5;

function Shell({ children }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span className="rounded-lg bg-indigo-600 p-1.5">
            <Receipt className="h-5 w-5 text-white" />
          </span>
          <span className="text-lg font-semibold tracking-tight text-slate-900">ExpenseFlow</span>
        </div>
        {children}
      </div>
    </div>
  );
}

/**
 * Public page opened from the invitation email (/accept-invitation?token=...).
 * The user chooses a password; the account is activated and they are sent to the login page.
 */
export default function AcceptInvitationPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();

  const [invite, setInvite] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null); // activated email
  const [countdown, setCountdown] = useState(REDIRECT_SECONDS);

  useEffect(() => {
    if (!token) {
      setLoadError('This invitation link is incomplete. Please open the link from your invitation email again.');
      setLoading(false);
      return;
    }
    let active = true;
    invitationService
      .validate(token)
      .then((data) => active && setInvite(data))
      .catch((err) => active && setLoadError(getErrorMessage(err, 'This invitation link is invalid.')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [token]);

  // After activation: count down, then go to the login page with the email pre-filled.
  useEffect(() => {
    if (!done) return undefined;
    if (countdown <= 0) {
      navigate('/login', { replace: true, state: { activatedEmail: done } });
      return undefined;
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [done, countdown, navigate]);

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setErrors((errs) => ({ ...errs, [field]: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const found = {};
    if (!RULES.every((r) => r.test(form.password))) found.password = 'Password does not meet the requirements';
    if (!form.confirmPassword) found.confirmPassword = 'Please confirm your password';
    else if (form.password !== form.confirmPassword) found.confirmPassword = 'Passwords do not match';
    setErrors(found);
    setSubmitError('');
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      const result = await invitationService.accept({ token, ...form });
      setDone(result.email);
    } catch (err) {
      setErrors(getFieldErrors(err));
      setSubmitError(getErrorMessage(err, 'Could not activate your account'));
      setSubmitting(false);
    }
  }

  if (loading) return <LoadingState label="Checking your invitation…" />;

  if (done) {
    return (
      <Shell>
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm" role="status">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
          </span>
          <h1 className="mt-4 text-xl font-semibold text-slate-900">Your account is active</h1>
          <p className="mt-2 text-sm text-slate-600">
            You can now sign in with <strong className="break-all">{done}</strong> and your new password.
          </p>
          <Link
            to="/login"
            state={{ activatedEmail: done }}
            replace
            className="mt-6 inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Go to sign in
          </Link>
          <p className="mt-3 text-xs text-slate-500">Redirecting in {countdown} s…</p>
        </div>
      </Shell>
    );
  }

  if (loadError) {
    return (
      <Shell>
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
            <XCircle className="h-6 w-6 text-red-600" />
          </span>
          <h1 className="mt-4 text-xl font-semibold text-slate-900">Invitation unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">{loadError}</p>
          <Link to="/login" className="mt-6 inline-block text-sm font-medium text-indigo-600 hover:underline">
            Go to sign in
          </Link>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-6 sm:p-8">
          <h1 className="text-xl font-semibold text-slate-900">Welcome, {invite.name.split(' ')[0]}!</h1>
          <p className="mt-1 text-sm text-slate-600">Create a password to activate your account.</p>
          <dl className="mt-4 grid grid-cols-1 gap-2 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-6">
            <div className="min-w-0">
              <dt className="text-xs text-slate-500">Email</dt>
              <dd className="font-medium text-slate-900 [overflow-wrap:anywhere]">{invite.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Role</dt>
              <dd className="font-medium text-slate-900">{ROLE_LABELS[invite.role]}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-slate-500">This invitation expires on {formatDateTime(invite.expiresAt)}.</p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5 p-6 sm:p-8">
          <ErrorAlert message={submitError} />
          <Field label="New password" htmlFor="password" error={errors.password} required>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="password"
                type={show ? 'text' : 'password'}
                value={form.password}
                onChange={update('password')}
                error={errors.password}
                autoComplete="new-password"
                className="pr-10 pl-9"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                aria-label={show ? 'Hide password' : 'Show password'}
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>
          <ul className="-mt-2 flex flex-wrap gap-x-4 gap-y-1" aria-label="Password requirements">
            {RULES.map((rule) => {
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
          <Field label="Confirm password" htmlFor="confirmPassword" error={errors.confirmPassword} required>
            <Input
              id="confirmPassword"
              type={show ? 'text' : 'password'}
              value={form.confirmPassword}
              onChange={update('confirmPassword')}
              error={errors.confirmPassword}
              autoComplete="new-password"
            />
          </Field>
          <Button type="submit" className="w-full" loading={submitting} icon={ShieldCheck}>
            Activate account
          </Button>
        </form>
      </div>
      <p className="mt-4 text-center text-sm text-slate-500">
        Already activated?{' '}
        <Link to="/login" className="font-medium text-indigo-600 hover:underline">
          Sign in
        </Link>
      </p>
    </Shell>
  );
}
