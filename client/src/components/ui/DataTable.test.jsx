import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';

import DataTable from './DataTable.jsx';

const columns = [
  { key: 'name', label: 'Name' },
  { key: 'sku', label: 'SKU' },
];

const rows = [
  { id: '1', name: 'Blue Widget', sku: 'WID-1' },
  { id: '2', name: 'Red Widget', sku: 'WID-2' },
  { id: '3', name: 'Green Gadget', sku: 'GAD-1' },
];

describe('DataTable', () => {
  it('searches rows and paginates the filtered results', () => {
    render(<DataTable columns={columns} rows={rows} pageSize={2} />);

    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(within(screen.getByRole('table')).getByText('Green Gadget')).toBeInTheDocument();

    const search = screen.getByRole('searchbox', { name: 'Search table' });
    fireEvent.change(search, { target: { value: 'red' } });
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2);
    expect(screen.getByText('Red Widget')).toBeInTheDocument();
    expect(screen.queryByText('Green Gadget')).not.toBeInTheDocument();
  });

  it('shows an explicit empty state when search returns no rows', () => {
    render(<DataTable columns={columns} rows={rows} />);

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search table' }), {
      target: { value: 'missing' },
    });

    expect(screen.getByText('No results found')).toBeInTheDocument();
    expect(screen.getByText('0 items')).toBeInTheDocument();
  });
});
