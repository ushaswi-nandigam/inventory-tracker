import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import api, { getHealth } from '../api/client.js';
import ToastProvider from '../components/ui/ToastProvider.jsx';
import AIAssistant from './AIAssistant.jsx';
import Customers from './Customers.jsx';
import Dashboard from './Dashboard.jsx';
import Inventory from './Inventory.jsx';
import Notifications from './Notifications.jsx';
import Purchases from './Purchases.jsx';
import Sales from './Sales.jsx';
import Settings from './Settings.jsx';
import StockMovements from './StockMovements.jsx';
import Suppliers from './Suppliers.jsx';

vi.mock('../api/client.js', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
  getHealth: vi.fn(),
  toErrorMessage: (error) => error.message,
}));

function renderWithToast(page) {
  return render(<ToastProvider>{page}</ToastProvider>);
}

describe('module error states', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockRejectedValue(new Error('API unavailable'));
    getHealth.mockRejectedValue(new Error('API unavailable'));
  });

  it.each([
    ['inventory', Inventory],
    ['suppliers', Suppliers],
    ['customers', Customers],
    ['purchases', Purchases],
    ['sales', Sales],
    ['stock movements', StockMovements],
    ['notifications', Notifications],
    ['dashboard', Dashboard],
    ['settings', Settings],
  ])('shows an error when the %s request fails', async (_label, Page) => {
    renderWithToast(<Page />);
    expect(await screen.findAllByText('API unavailable')).not.toHaveLength(0);
  });

  it('shows the chat error after a failed assistant request', async () => {
    api.post.mockRejectedValue(new Error('AI endpoint unavailable'));
    renderWithToast(<AIAssistant />);

    fireEvent.change(screen.getByRole('textbox', { name: 'Your question' }), {
      target: { value: 'Which products need reordering?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }));

    expect(await screen.findByText('AI endpoint unavailable')).toBeInTheDocument();
    await waitFor(() => expect(api.post).toHaveBeenCalledWith(
      '/ai/chat',
      expect.objectContaining({ message: 'Which products need reordering?' }),
    ));
  });
});
