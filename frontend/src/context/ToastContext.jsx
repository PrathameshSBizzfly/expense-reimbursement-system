import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

const ToastContext = createContext(null);
let nextId = 1;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const show = useCallback(
    (message, type = 'success') => {
      const id = nextId++;
      setToasts((list) => [...list, { id, message, type }]);
      setTimeout(() => dismiss(id), 4000);
    },
    [dismiss],
  );

  const value = useMemo(
    () => ({ success: (m) => show(m, 'success'), error: (m) => show(m, 'error') }),
    [show],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 flex flex-col gap-2 sm:inset-x-auto sm:right-4 sm:w-full sm:max-w-sm"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="relative flex animate-fade-up items-start gap-3 overflow-hidden rounded-2xl border border-slate-200/70 bg-white/95 p-4 pl-5 shadow-2xl shadow-slate-900/10 backdrop-blur"
          >
            <span
              className={`absolute inset-y-0 left-0 w-1 ${t.type === 'error' ? 'bg-gradient-to-b from-rose-500 to-red-600' : 'bg-gradient-to-b from-emerald-400 to-teal-500'}`}
              aria-hidden="true"
            />
            {t.type === 'error' ? (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-50">
                <AlertCircle className="h-[18px] w-[18px] text-red-600" />
              </span>
            ) : (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50">
                <CheckCircle2 className="h-[18px] w-[18px] text-emerald-600" />
              </span>
            )}
            <p className="flex-1 pt-1 text-sm font-medium text-slate-700">{t.message}</p>
            <button onClick={() => dismiss(t.id)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Dismiss">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
