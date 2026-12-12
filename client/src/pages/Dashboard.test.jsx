import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

import Dashboard from './Dashboard.jsx';
import { getHealth } from '../api/client.js';

vi.mock('../api/client.js', () => ({
  getHealth: vi.fn(),
  toErrorMessage: (err) => err.message,
}));

describe('Dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the real backend status returned by /api/health', async () => {
    getHealth.mockResolvedValue({
      environment: 'development',
      database: { readyState: 1, state: 'connected' },
      config: { geminiKeyConfigured: true, geminiModel: 'gemini-2.5-flash' },
    });

    render(<Dashboard />);

    expect(await screen.findByText('connected')).toBeInTheDocument();
    expect(screen.getByText('gemini-2.5-flash')).toBeInTheDocument();
    expect(screen.getByText('configured')).toBeInTheDocument();
  });

  it('reports a disconnected database rather than implying success', async () => {
    getHealth.mockResolvedValue({
      environment: 'development',
      database: { readyState: 0, state: 'disconnected' },
      config: { geminiKeyConfigured: false, geminiModel: 'gemini-2.5-flash' },
    });

    render(<Dashboard />);

    expect(await screen.findByText('disconnected')).toBeInTheDocument();
    expect(screen.getByText('not set')).toBeInTheDocument();
  });

  it('surfaces an unreachable API as an error, not an empty dashboard', async () => {
    getHealth.mockRejectedValue(new Error('Cannot reach the API.'));

    render(<Dashboard />);

    expect(await screen.findByText('Cannot reach the API')).toBeInTheDocument();
    expect(screen.getByText('Cannot reach the API.')).toBeInTheDocument();
  });
});
