import { IndianRupee } from 'lucide-react';

/** ExpenseFlow logo mark + wordmark. `tone="light"` for dark backgrounds. */
export default function BrandLogo({ tone = 'dark', size = 'md' }) {
  const box = size === 'lg' ? 'h-11 w-11 rounded-2xl' : 'h-9 w-9 rounded-xl';
  const icon = size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';
  const text = size === 'lg' ? 'text-2xl' : 'text-lg';
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className={`relative flex ${box} items-center justify-center bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 shadow-lg shadow-indigo-500/30`}>
        <span className="absolute inset-px rounded-[inherit] bg-gradient-to-br from-white/25 to-transparent" aria-hidden="true" />
        <IndianRupee className={`relative ${icon} text-white`} strokeWidth={2.5} />
      </span>
      <span className={`font-display ${text} font-extrabold tracking-tight ${tone === 'light' ? 'text-white' : 'text-slate-900'}`}>
        Expense<span className={tone === 'light' ? 'text-indigo-300' : 'text-gradient'}>Flow</span>
      </span>
    </span>
  );
}
