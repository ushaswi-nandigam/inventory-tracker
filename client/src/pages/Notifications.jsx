import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Bell, CalendarClock, PackageX } from 'lucide-react';

import api, { toErrorMessage } from '../api/client.js';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import useToast from '../components/ui/useToast.js';

const icons = {
  low_stock: AlertTriangle,
  out_of_stock: PackageX,
  expiring: CalendarClock,
  overdue_purchase: Bell,
};

export default function Notifications() {
  const [alerts, setAlerts] = useState([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const toast = useToast();

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [listResponse, countResponse] = await Promise.all([
        api.get('/notifications'),
        api.get('/notifications/count'),
      ]);
      setAlerts(listResponse.data.data);
      setCount(countResponse.data.data.count);
    } catch (requestError) {
      setError(toErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const acknowledge = async (alert) => {
    try {
      await api.patch(`/notifications/${alert.alertKey}/acknowledge`);
      toast.showToast('Alert acknowledged.');
      await loadAlerts();
    } catch (requestError) {
      toast.showToast(toErrorMessage(requestError), 'error');
    }
  };

  if (loading) return <Spinner label="Loading notifications…" />;
  if (error) {
    return <ErrorState title="Alerts unavailable" message={error} onRetry={loadAlerts} />;
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">Active alerts</h2>
        <p className="mt-1 text-sm text-slate-500">{count} unacknowledged notification{count === 1 ? '' : 's'}.</p>
      </div>
      {alerts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          <EmptyState title="You're all caught up" description="No active inventory or purchase alerts." icon={Bell} />
        </div>
      ) : (
        <ul className="space-y-3">
          {alerts.map((alert) => {
            const Icon = icons[alert.type] ?? Bell;
            return (
              <li key={alert.alertKey} className="flex items-start gap-4 rounded-xl border border-slate-200 bg-white p-4">
                <span className="rounded-lg bg-amber-50 p-2 text-amber-700">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-slate-900">{alert.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{alert.message}</p>
                </div>
                <button type="button" onClick={() => acknowledge(alert)} className="shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  Acknowledge
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
