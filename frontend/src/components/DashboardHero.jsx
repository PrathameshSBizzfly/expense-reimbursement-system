import { CalendarDays } from 'lucide-react';

function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Gradient welcome banner at the top of each dashboard. `children` = action buttons. */
export default function DashboardHero({ name, subtitle, children, highlight }) {
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <section className="relative mb-6 overflow-hidden rounded-3xl bg-[#0b1020] p-6 text-white shadow-xl shadow-indigo-950/20 sm:p-8">
      <div className="bg-grid absolute inset-0 opacity-30" aria-hidden="true" />
      <div className="absolute -top-24 -right-16 h-72 w-72 rounded-full bg-indigo-500/40 blur-3xl" aria-hidden="true" />
      <div className="absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-fuchsia-500/25 blur-3xl" aria-hidden="true" />

      <div className="relative flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-1 text-xs font-medium text-indigo-100 backdrop-blur">
            <CalendarDays className="h-3.5 w-3.5" />
            {today}
          </p>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {greeting()}, <span className="bg-gradient-to-r from-indigo-200 to-fuchsia-200 bg-clip-text text-transparent">{name.split(' ')[0]}</span>
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-slate-300 sm:text-[15px]">{subtitle}</p>
          {highlight && <div className="mt-4">{highlight}</div>}
        </div>
        {children && <div className="flex w-full flex-wrap gap-2 sm:w-auto">{children}</div>}
      </div>
    </section>
  );
}

/** Button-style links for use on the dark hero. */
export const heroPrimaryLink =
  'inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-white px-3 py-2.5 whitespace-nowrap sm:px-4 text-sm font-semibold text-slate-900 shadow-lg shadow-black/20 transition-all hover:-translate-y-px hover:bg-indigo-50 sm:flex-none';
export const heroSecondaryLink =
  'inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 whitespace-nowrap sm:px-4 text-sm font-semibold text-white backdrop-blur transition-all hover:bg-white/20 sm:flex-none';
