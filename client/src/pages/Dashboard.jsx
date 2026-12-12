import { useCallback, useEffect, useState } from 'react';
import { Activity, Boxes, CircleDollarSign, PackageCheck, ShoppingCart, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import api, { toErrorMessage } from '../api/client.js';
import DataTable from '../components/ui/DataTable.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import StatCard from '../components/ui/StatCard.jsx';

const currency = (value) =>
  Number(value ?? 0).toLocaleString(undefined, { style: 'currency', currency: 'USD' });

const transactionColumns = [
  { key: 'transactionNumber', label: 'Reference' },
  { key: 'type', label: 'Type', render: (item) => <span className="capitalize">{item.type}</span> },
  { key: 'status', label: 'Status', render: (item) => <span className="capitalize">{item.status}</span> },
  { key: 'total', label: 'Total', render: (item) => currency(item.total) },
  { key: 'createdAt', label: 'Date', render: (item) => new Date(item.createdAt).toLocaleDateString() },
];

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [trend, setTrend] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [summaryResponse, trendResponse] = await Promise.all([
        api.get('/dashboard/summary'),
        api.get('/dashboard/sales-trend'),
      ]);
      setSummary(summaryResponse.data.data);
      setTrend(trendResponse.data.data);
    } catch (requestError) {
      setError(toErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) return <Spinner label="Loading dashboard…" />;
  if (error) return <ErrorState title="Dashboard unavailable" message={error} onRetry={loadDashboard} />;

  const trendData = trend.map((row) => ({
    ...row,
    monthLabel: new Date(Date.UTC(row.year, row.month - 1, 1)).toLocaleDateString(undefined, {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    }),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">Inventory overview</h2>
        <p className="mt-1 text-sm text-slate-500">Live figures aggregated from your products and transactions.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active products" value={summary.totalProducts} icon={Boxes} />
        <StatCard label="Units in stock" value={summary.totalInventoryQuantity} icon={PackageCheck} tone="green" />
        <StatCard label="Inventory value" value={currency(summary.totalInventoryValue)} icon={CircleDollarSign} />
        <StatCard label="Confirmed sales" value={summary.totalSales} detail={currency(summary.totalSalesValue)} icon={ShoppingCart} />
        <StatCard label="Received purchases" value={summary.totalPurchases} detail={currency(summary.totalPurchasesValue)} icon={Activity} />
        <StatCard label="Low stock" value={summary.lowStockCount} icon={TrendingUp} tone="amber" />
        <StatCard label="Out of stock" value={summary.outOfStockCount} icon={Boxes} tone="rose" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">Sales trend</h3>
          <div className="mt-4 h-64" aria-label="Sales revenue over the last 12 months">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="monthLabel" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value) => currency(value)} />
                <Line type="monotone" dataKey="revenue" name="Revenue" stroke="#4f6ef7" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">Best-selling products</h3>
          {summary.bestSellingProducts.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-500">Confirmed sales will appear here.</p>
          ) : (
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.bestSellingProducts} layout="vertical" margin={{ left: 12, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="product.name" width={110} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="quantitySold" name="Units sold" fill="#4f6ef7" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      <section>
        <h3 className="mb-3 text-sm font-semibold text-slate-900">Recent transactions</h3>
        <DataTable
          columns={transactionColumns}
          rows={summary.recentTransactions}
          emptyTitle="No transactions yet"
          emptyDescription="Purchases and sales will appear here as they are recorded."
        />
      </section>
    </div>
  );
}
