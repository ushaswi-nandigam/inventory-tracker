import { LoaderCircle } from 'lucide-react';

export default function Spinner({ label = 'Loading…', className = '' }) {
  return (
    <div
      className={`flex items-center justify-center gap-2 py-10 text-sm text-slate-500 ${className}`}
      role="status"
    >
      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
