import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

import api from '../api/client.js';
import Dashboard from './Dashboard.jsx';

vi.mock('../api/client.js', () => ({
  default: { get: vi.fn() },
  toErrorMessage: (error) => error.message,
}));

vi.mock('recharts', () => ({
  Bar: () => null,
  BarChart: () => null,
  CartesianGrid: () => null,
  Line: () => null,
  LineChart: () => null,
  ResponsiveContainer: ({ children }) => children,
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));

const summary = {
  totalProducts: 3,
  totalInventoryQuantity: 18,
  totalInventoryValue: 120,
  lowStockCount: 1,
  outOfStockCount: 1,
  totalSales: 2,
  totalSalesValue: 75,
  totalPurchases: 1,
  totalPurchasesValue: 40,
  bestSellingProducts: [],
  recentTransactions: [],
};

describe('Dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders live dashboard totals returned by the API', async () => {
    api.get.mockImplementation((path) =>
      Promise.resolve({
        data: {
          data: path.endsWith('summary')
            ? summary
            : [{ year: 2026, month: 12, sales: 2, revenue: 75 }],
        },
      }),
    );

    render(<Dashboard />);

    expect(await screen.findByText('18')).toBeInTheDocument();
    expect(screen.getByText('$120.00')).toBeInTheDocument();
    expect(screen.getByText('Confirmed sales')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/dashboard/summary');
    expect(api.get).toHaveBeenCalledWith('/dashboard/sales-trend');
  });

  it('surfaces API errors instead of showing empty totals', async () => {
    api.get.mockRejectedValue(new Error('Cannot reach the API.'));

    render(<Dashboard />);

    expect(await screen.findByText('Dashboard unavailable')).toBeInTheDocument();
    expect(screen.getByText('Cannot reach the API.')).toBeInTheDocument();
  });
});
