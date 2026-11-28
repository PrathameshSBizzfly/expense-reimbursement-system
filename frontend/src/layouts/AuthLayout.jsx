import { BellRing, CheckCircle2, FileCheck2, ShieldCheck, Zap } from 'lucide-react';
import BrandLogo from '../components/BrandLogo.jsx';

const POINTS = [
  { icon: Zap, title: 'Submit in seconds', text: 'Amount, category, receipt – done.' },
  { icon: FileCheck2, title: 'One-click approvals', text: 'Managers review with full context.' },
  { icon: BellRing, title: 'Always in the loop', text: 'Instant in-app and email updates.' },
];

/** Decorative product preview (illustration only - not live data). */
function PreviewCards() {
  return (
    <div className="relative mx-auto mt-12 h-56 w-full max-w-sm" aria-hidden="true">
      <div className="absolute top-0 left-0 w-72 animate-[float_7s_ease-in-out_infinite] rounded-2xl border border-white/10 bg-white/10 p-4 shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-400/20 text-emerald-300">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-white">Expense claim approved</p>
            <p className="text-xs text-slate-300">Travel · reimbursed this week</p>
          </div>
        </div>
      </div>
      <div className="absolute top-24 right-0 w-64 animate-[float_8s_ease-in-out_infinite_1s] rounded-2xl border border-white/10 bg-white/10 p-4 shadow-2xl backdrop-blur-md">
        <p className="text-xs font-medium tracking-wider text-indigo-200 uppercase">This month</p>
        <div className="mt-3 flex items-end gap-1.5">
          {[38, 62, 45, 80, 56, 92, 70].map((h, i) => (
            <span key={i} className="w-full rounded-t-md bg-gradient-to-t from-indigo-400/60 to-violet-300/90" style={{ height: `${h * 0.6}px` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Split-screen layout for the public pages (sign in, accept invitation). */
export default function AuthLayout({ children }) {
  return (
    <div className="flex min-h-screen bg-white">
      {/* Brand panel (large screens) */}
      <aside className="relative hidden w-[46%] max-w-2xl overflow-hidden bg-[#0b1020] lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div className="bg-grid absolute inset-0 opacity-40" aria-hidden="true" />
        <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-indigo-600/40 blur-3xl" aria-hidden="true" />
        <div className="absolute -right-24 -bottom-40 h-[28rem] w-[28rem] rounded-full bg-fuchsia-600/25 blur-3xl" aria-hidden="true" />
        <div className="absolute top-1/2 left-1/3 h-72 w-72 rounded-full bg-violet-600/20 blur-3xl" aria-hidden="true" />

        <div className="relative">
          <BrandLogo tone="light" size="lg" />
        </div>

        <div className="relative">
          <h2 className="text-4xl leading-[1.1] font-extrabold text-white xl:text-5xl">
            Expense claims,
            <br />
            <span className="bg-gradient-to-r from-indigo-300 via-violet-300 to-fuchsia-300 bg-clip-text text-transparent">without the paperwork.</span>
          </h2>
          <p className="mt-4 max-w-md text-base text-slate-300">
            Submit, review and reimburse company expenses in one place – with receipts, approvals and a clear audit trail.
          </p>
          <ul className="mt-8 space-y-4">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/10 text-indigo-200">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-white">{title}</span>
                  <span className="block text-sm text-slate-400">{text}</span>
                </span>
              </li>
            ))}
          </ul>
          <PreviewCards />
        </div>

        <p className="relative flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          Encrypted sessions · role-based access · audit-ready
        </p>
      </aside>

      {/* Form side */}
      <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-10 sm:px-8">
        <div className="pointer-events-none absolute -top-40 -right-40 h-96 w-96 rounded-full bg-indigo-100 blur-3xl lg:opacity-60" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-40 -left-40 h-96 w-96 rounded-full bg-violet-100 blur-3xl lg:hidden" aria-hidden="true" />
        <div className="relative w-full max-w-md animate-fade-up">
          <div className="mb-8 flex justify-center lg:hidden">
            <BrandLogo size="lg" />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
