import { useCallback, useState } from 'react';
import { CheckCircle2, X, XCircle } from 'lucide-react';

import ToastContext from './ToastContext.js';

function ToastItem({ toast, onDismiss }) {
  const isError = toast.variant === 'error';
  const Icon = isError ? XCircle : CheckCircle2;

  return (
    <div
      className={`flex min-w-72 items-start gap-3 rounded-lg border bg-white p-3 shadow-lg ${
        isError ? 'border-rose-200' : 'border-emerald-200'
      }`}
      role={isError ? 'alert' : 'status'}
    >
      <Icon
        className={`mt-0.5 size-5 shrink-0 ${isError ? 'text-rose-600' : 'text-emerald-600'}`}
        aria-hidden="true"
      />
      <p className="flex-1 text-sm text-slate-700">{toast.message}</p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);
  const showToast = useCallback((message, variant = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((current) => [...current, { id, message, variant }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 5000);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed right-4 top-4 z-[60] flex flex-col gap-2" aria-live="polite">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
