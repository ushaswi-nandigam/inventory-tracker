import { Menu } from 'lucide-react';

export default function Topbar({ title, onMenuClick }) {
  return (
    <header className="flex h-16 items-center gap-3 border-b border-slate-200 bg-white px-4 lg:px-6">
      <button
        type="button"
        onClick={onMenuClick}
        className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="size-5" />
      </button>

      <h1 className="text-lg font-semibold tracking-tight text-slate-900">{title}</h1>
    </header>
  );
}
