import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

import { getHealth, toErrorMessage } from '../api/client.js';
import ErrorState from '../components/ui/ErrorState.jsx';
import Spinner from '../components/ui/Spinner.jsx';

function SettingRow({ label, value, ok }) {
  const Icon = ok ? CheckCircle2 : XCircle;
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 py-3 last:border-0">
      <span className="text-sm text-slate-600">{label}</span>
      <span className={`inline-flex items-center gap-2 text-sm font-medium ${ok ? 'text-emerald-700' : 'text-rose-700'}`}>
        <Icon className="size-4" aria-hidden="true" />
        {value}
      </span>
    </div>
  );
}

export default function Settings() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getHealth()
      .then((result) => {
        if (active) setHealth(result);
      })
      .catch((requestError) => {
        if (active) setError(toErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const retry = () => {
    setLoading(true);
    setError('');
    getHealth()
      .then(setHealth)
      .catch((requestError) => setError(toErrorMessage(requestError)))
      .finally(() => setLoading(false));
  };

  if (loading) return <Spinner label="Checking application settings…" />;
  if (error) return <ErrorState title="Settings unavailable" message={error} onRetry={retry} />;

  const connected = health.database?.readyState === 1;
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">Application status</h2>
        <p className="mt-1 text-sm text-slate-500">Read-only configuration reported by the API.</p>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white px-5">
        <SettingRow label="Environment" value={health.environment} ok />
        <SettingRow label="API" value="Reachable" ok />
        <SettingRow label="MongoDB" value={health.database?.state ?? 'Unknown'} ok={connected} />
        <SettingRow
          label="Gemini API key"
          value={health.config?.geminiKeyConfigured ? 'Configured' : 'Not configured'}
          ok={Boolean(health.config?.geminiKeyConfigured)}
        />
        <SettingRow label="Gemini model" value={health.config?.geminiModel ?? 'Not set'} ok={Boolean(health.config?.geminiModel)} />
      </div>
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
        <h3 className="text-sm font-semibold text-amber-900">Current version limitations</h3>
        <p className="mt-1 text-sm text-amber-800">
          This installation is for one organization and has no authentication or role controls.
          Keep it on a trusted network; the AI assistant is read-only.
        </p>
      </div>
    </div>
  );
}
