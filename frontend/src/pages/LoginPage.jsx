import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, LogIn, Receipt } from 'lucide-react';
import { Button, ErrorAlert, Field, Input, LoadingState } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage } from '../services/api.js';
import { homePathForRole } from '../utils/format.js';

function validate({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = 'Email is required';
  else if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = 'Enter a valid email address';
  if (!password) errors.password = 'Password is required';
  return errors;
}

export default function LoginPage() {
  const { user, initializing, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Arriving from the Accept Invitation page: pre-fill the email and confirm activation.
  const activatedEmail = location.state?.activatedEmail;
  const [form, setForm] = useState({ email: activatedEmail || '', password: '' });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (initializing) return <LoadingState />;
  if (user) return <Navigate to={homePathForRole(user.role)} replace />;

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    setSubmitError('');
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      const loggedIn = await login(form.email.trim(), form.password);
      const from = location.state?.from;
      const home = homePathForRole(loggedIn.role);
      navigate(from && from.startsWith(home) ? from : home, { replace: true });
    } catch (error) {
      setSubmitError(getErrorMessage(error, 'Login failed. Please try again.'));
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="mb-4 rounded-xl bg-indigo-600 p-3 shadow-sm">
            <Receipt className="h-7 w-7 text-white" />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Sign in to ExpenseFlow</h1>
          <p className="mt-1 text-sm text-slate-500">Submit, review and track expense reimbursements.</p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5 rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
          {activatedEmail && !submitError && (
            <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800" role="status">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <p>Your account has been activated. Sign in with your new password.</p>
            </div>
          )}
          <ErrorAlert message={submitError} />
          <Field label="Email address" htmlFor="email" error={errors.email}>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={update('email')}
              error={errors.email}
              placeholder="you@company.com"
              autoFocus
            />
          </Field>
          <Field label="Password" htmlFor="password" error={errors.password}>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={update('password')}
              error={errors.password}
              placeholder="••••••••"
            />
          </Field>
          <Button type="submit" className="w-full" loading={submitting} icon={LogIn}>
            Sign in
          </Button>
        </form>
      </div>
    </div>
  );
}
