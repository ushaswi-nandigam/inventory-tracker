import { Construction } from 'lucide-react';

/**
 * Honest empty state for a module not yet built. Deliberately shows no
 * numbers: the project forbids hardcoded demo statistics, so a page with no
 * backend yet shows nothing rather than something invented.
 */
export default function PhasePlaceholder({ title, phase, description }) {
  return (
    <div className="grid place-items-center rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
      <Construction className="size-8 text-slate-400" aria-hidden="true" />
      <h2 className="mt-4 text-base font-semibold text-slate-900">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
      <span className="mt-4 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
        Planned for {phase}
      </span>
    </div>
  );
}
