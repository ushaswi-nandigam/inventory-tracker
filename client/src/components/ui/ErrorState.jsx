import { AlertCircle } from 'lucide-react';

export default function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4" role="alert">
      <AlertCircle className="mt-0.5 size-5 shrink-0 text-rose-600" aria-hidden="true" />
      <div>
        <h2 className="text-sm font-semibold text-rose-900">{title}</h2>
        {message && <p className="mt-1 text-sm text-rose-700">{message}</p>}
        {onRetry && (
          <button
            type="button"
            className="mt-3 rounded-md text-sm font-medium text-rose-800 underline underline-offset-2"
            onClick={onRetry}
          >
            Try again
          </button>
        )}
      </div>
    </div>
  );
}
