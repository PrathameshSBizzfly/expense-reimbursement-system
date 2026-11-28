import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, Lock, LogIn, Mail } from 'lucide-react';
import { Button, ErrorAlert, Field, Input, LoadingState } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import AuthLayout from '../layouts/AuthLayout.jsx';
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
  const [showPassword, setShowPassword] = useState(false);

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
    <AuthLayout>
      <div className="mb-8">
        <p className="text-sm font-semibold text-indigo-600">Welcome back 👋</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">Sign in to your account</h1>
        <p className="mt-2 text-sm text-slate-500">Submit, review and track expense reimbursements.</p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {activatedEmail && !submitError && (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800" role="status">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <p>Your account has been activated. Sign in with your new password.</p>
          </div>
        )}
        <ErrorAlert message={submitError} />
        <Field label="Email address" htmlFor="email" error={errors.email}>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={update('email')}
              error={errors.email}
              placeholder="you@company.com"
              className="pl-10"
              autoFocus
            />
          </div>
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password}>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={form.password}
              onChange={update('password')}
              error={errors.password}
              placeholder="••••••••"
              className="pr-11 pl-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-controls="password"
              aria-label={showPassword ? 'Hide characters' : 'Show characters'}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <Button type="submit" className="w-full py-3 text-[15px]" loading={submitting} icon={LogIn}>
          Sign in
        </Button>
      </form>

      <p className="mt-8 rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-center text-xs leading-relaxed text-slate-500">
        New here? Accounts are created by your administrator — you’ll receive an email invitation to set your password.
      </p>
    </AuthLayout>
  );
}
