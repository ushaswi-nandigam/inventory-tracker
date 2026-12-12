import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';

import api, { toErrorMessage } from '../api/client.js';
import DataTable from '../components/ui/DataTable.jsx';
import FormField from '../components/ui/FormField.jsx';
import Modal from '../components/ui/Modal.jsx';
import useToast from '../components/ui/useToast.js';

export default function StockMovements() {
  const [movements, setMovements] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ product: '', quantity: '', reason: '' });
  const [actionError, setActionError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const toast = useToast();

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [movementResponse, productResponse] = await Promise.all([
        api.get('/stock-movements?limit=100'),
        api.get('/products?limit=100'),
      ]);
      setMovements(movementResponse.data.data);
      setProducts(productResponse.data.data);
    } catch (requestError) {
      setError(toErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setActionError('');
    try {
      await api.post('/stock-movements/adjustment', {
        product: form.product,
        quantity: Number(form.quantity),
        reason: form.reason,
      });
      setModalOpen(false);
      toast.showToast('Stock adjustment recorded.');
      await loadData();
    } catch (requestError) {
      setActionError(toErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    { key: 'createdAt', label: 'Date', render: (movement) => new Date(movement.createdAt).toLocaleString() },
    {
      key: 'product',
      label: 'Product',
      searchValue: (movement) => `${movement.product?.name ?? ''} ${movement.product?.sku ?? ''}`,
      render: (movement) => movement.product ? `${movement.product.name} (${movement.product.sku})` : 'Product unavailable',
    },
    { key: 'type', label: 'Type', render: (movement) => <span className="capitalize">{movement.type}</span> },
    { key: 'quantity', label: 'Change', render: (movement) => (movement.quantity > 0 ? `+${movement.quantity}` : movement.quantity) },
    { key: 'previousStock', label: 'Before' },
    { key: 'newStock', label: 'After' },
    { key: 'reason', label: 'Reason' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3">
        <p className="text-sm text-slate-500">Append-only audit history of every inventory change.</p>
        <button
          type="button"
          onClick={() => { setForm({ product: '', quantity: '', reason: '' }); setActionError(''); setModalOpen(true); }}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          <Plus className="size-4" aria-hidden="true" />
          Adjust stock
        </button>
      </div>
      <DataTable
        columns={columns}
        rows={movements}
        loading={loading}
        error={error}
        onRetry={loadData}
        emptyTitle="No stock movements yet"
        emptyDescription="Stock changes will appear here with their before and after quantities."
      />

      <Modal open={modalOpen} title="Manual stock adjustment" onClose={() => setModalOpen(false)}>
        <form className="space-y-4" onSubmit={submit}>
          <label className="block text-sm font-medium text-slate-700">
            Product
            <select required value={form.product} onChange={(event) => setForm({ ...form, product: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">Select a product</option>
              {products.map((product) => <option key={product._id} value={product._id}>{product.name} ({product.sku})</option>)}
            </select>
          </label>
          <p className="text-xs text-slate-500">Use a positive number to add stock or a negative number to remove it.</p>
          <FormField label="Quantity change" type="number" step="1" required value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} />
          <FormField label="Reason" value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} />
          {actionError && <p className="text-sm text-rose-700" role="alert">{actionError}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" disabled={submitting} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{submitting ? 'Saving…' : 'Record adjustment'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
