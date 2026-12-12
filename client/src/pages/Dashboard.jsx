import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, XCircle } from 'lucide-react';

import { getHealth, toErrorMessage } from '../api/client.js';

function StatusRow({ label, ok, detail }) {
  const Icon = ok ? CheckCircle2 : XCircle;
  return (
    <div className="flex items-center justify-between border-b border-slate-100 py-3 last:border-0">
      <span className="text-sm text-slate-600">{label}</span>
      <span
        className={`flex items-center gap-1.5 text-sm font-medium ${
          ok ? 'text-emerald-600' : 'text-rose-600'
        }`}
      >
        <Icon className="size-4" aria-hidden="true" />
        {detail}
      </span>
    </div>
  );
}

/**
 * Phase 1 dashboard: reports the real state of the backend wiring. Business
 * statistics arrive in Phase 8, from the database — nothing here is invented.
 */
export default function Dashboard() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    getHealth()
      .then((data) => {
        if (!cancelled) setHealth(data);
      })
      .catch((err) => {
        if (!cancelled) setError(toErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Checking the API…
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4">
        <AlertCircle className="mt-0.5 size-5 shrink-0 text-rose-600" aria-hidden="true" />
        <div>
          <h2 className="text-sm font-semibold text-rose-900">Cannot reach the API</h2>
          <p className="mt-1 text-sm text-rose-700">{error}</p>
          <p className="mt-2 text-xs text-rose-600">
            Start it with <code className="font-mono">npm run dev --prefix server</code> and reload.
          </p>
        </div>
      </div>
    );
  }

  const dbConnected = health.database?.readyState === 1;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">Setup status</h2>
        <p className="mt-1 text-sm text-slate-500">
          Live values from <code className="font-mono text-xs">/api/health</code>. Business
          analytics are added in a later phase.
        </p>
      </div>

      <div className="max-w-xl rounded-xl border border-slate-200 bg-white p-5">
        <StatusRow label="API server" ok detail={`reachable (${health.environment})`} />
        <StatusRow
          label="MongoDB"
          ok={dbConnected}
          detail={health.database?.state ?? 'unknown'}
        />
        <StatusRow
          label="Gemini API key"
          ok={Boolean(health.config?.geminiKeyConfigured)}
          detail={health.config?.geminiKeyConfigured ? 'configured' : 'not set'}
        />
        <StatusRow
          label="Gemini model"
          ok={Boolean(health.config?.geminiModel)}
          detail={health.config?.geminiModel ?? 'not set'}
        />
      </div>
    </div>
  );
}
