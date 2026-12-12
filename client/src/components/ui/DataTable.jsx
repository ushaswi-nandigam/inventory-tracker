import { useId, useMemo, useState } from 'react';

import EmptyState from './EmptyState.jsx';
import ErrorState from './ErrorState.jsx';
import Spinner from './Spinner.jsx';

export default function DataTable({
  columns,
  rows,
  loading = false,
  error,
  onRetry,
  emptyTitle = 'No results found',
  emptyDescription,
  pageSize = 10,
  pagination,
  onPageChange,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search…',
}) {
  const searchId = useId();
  const [localSearch, setLocalSearch] = useState('');
  const [localPage, setLocalPage] = useState(1);
  const isControlledSearch = typeof onSearchChange === 'function';
  const isServerPaginated = Boolean(pagination && typeof onPageChange === 'function');
  const search = isControlledSearch ? searchValue ?? '' : localSearch;

  const filteredRows = useMemo(() => {
    if (isControlledSearch || !search.trim()) return rows;
    const term = search.trim().toLocaleLowerCase();
    return rows.filter((row) =>
      columns.some((column) => {
        const value = column.searchValue ? column.searchValue(row) : row[column.key];
        return value != null && String(value).toLocaleLowerCase().includes(term);
      }),
    );
  }, [columns, isControlledSearch, rows, search]);

  const pages = isServerPaginated
    ? Math.max(1, pagination.pages)
    : Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const page = isServerPaginated ? pagination.page : localPage;
  const visibleRows = isServerPaginated
    ? filteredRows
    : filteredRows.slice((page - 1) * pageSize, page * pageSize);

  const updateSearch = (value) => {
    if (isControlledSearch) {
      onSearchChange(value);
      onPageChange?.(1);
    } else {
      setLocalSearch(value);
      setLocalPage(1);
    }
  };

  const changePage = (nextPage) => {
    if (isServerPaginated) onPageChange(nextPage);
    else setLocalPage(nextPage);
  };

  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 p-3">
        <label className="sr-only" htmlFor={searchId}>
          Search table
        </label>
        <input
          id={searchId}
          type="search"
          value={search}
          onChange={(event) => updateSearch(event.target.value)}
          placeholder={searchPlaceholder}
          className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />
      </div>

      {visibleRows.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                {columns.map((column) => (
                  <th key={column.key} scope="col" className="px-4 py-3 font-semibold">
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRows.map((row, rowIndex) => (
                <tr key={row.id ?? row._id ?? rowIndex} className="text-slate-700">
                  {columns.map((column) => (
                    <td key={column.key} className="px-4 py-3">
                      {column.render ? column.render(row) : row[column.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <footer className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
        <span className="text-xs text-slate-500">
          {isServerPaginated ? pagination.total : filteredRows.length} items
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => changePage(page - 1)}
            disabled={page <= 1}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Previous
          </button>
          <span className="min-w-16 text-center text-xs text-slate-500">
            Page {page} of {pages}
          </span>
          <button
            type="button"
            onClick={() => changePage(page + 1)}
            disabled={page >= pages}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </footer>
    </section>
  );
}
