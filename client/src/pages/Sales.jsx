import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';

import api, { toErrorMessage } from '../api/client.js';
import DataTable from '../components/ui/DataTable.jsx';
import FormField from '../components/ui/FormField.jsx';
import Modal from '../components/ui/Modal.jsx';
import useToast from '../components/ui/useToast.js';

const initialForm = { customer: '', product: '', quantity: '1', unitPrice: '', notes: '' };

function money(value) {
  return Number(value).toLocaleString(undefined, { style: 'currency', currency: 'USD' });
}

export default function Sales() {
  const [sales, setSales] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [actionError, setActionError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const toast = useToast();

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [saleResponse, customerResponse, productResponse] = await Promise.all([
        api.get('/sales?limit=100'),
        api.get('/customers?limit=100'),
        api.get('/products?limit=100'),
      ]);
      setSales(saleResponse.data.data);
      setCustomers(customerResponse.data.data);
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
      await api.post('/sales', {
        customer: form.customer,
        items: [
          {
            product: form.product,
            quantity: Number(form.quantity),
            unitPrice: Number(form.unitPrice),
          },
        ],
        notes: form.notes,
      });
      setModalOpen(false);
      toast.showToast('Sale draft created.');
      await loadData();
    } catch (requestError) {
      setActionError(toErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const transition = async (sale, action) => {
    try {
      await api.post(`/sales/${sale._id}/${action}`);
      toast.showToast(`Sale ${action === 'confirm' ? 'confirmed' : 'cancelled'}.`);
      await loadData();
    } catch (requestError) {
      toast.showToast(toErrorMessage(requestError), 'error');
    }
  };

  const columns = [
    { key: 'saleNumber', label: 'Sale' },
    {
      key: 'customer',
      label: 'Customer',
      searchValue: (sale) => sale.customer?.name,
      render: (sale) => sale.customer?.name ?? 'Unknown customer',
    },
    { key: 'total', label: 'Total', render: (sale) => money(sale.total) },
    {
      key: 'status',
      label: 'Status',
      render: (sale) => (
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize text-slate-700">
          {sale.status}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      searchValue: () => '',
      render: (sale) => (
        <div className="flex gap-2">
          {sale.status === 'draft' && (
            <button type="button" className="text-xs font-medium text-emerald-700" onClick={() => transition(sale, 'confirm')}>
              Confirm
            </button>
          )}
          {sale.status !== 'cancelled' && (
            <button type="button" className="text-xs font-medium text-rose-700" onClick={() => transition(sale, 'cancel')}>
              Cancel
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3">
        <p className="text-sm text-slate-500">Track customer sales and confirm stock deductions.</p>
        <button type="button" onClick={() => { setForm(initialForm); setActionError(''); setModalOpen(true); }} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
          <Plus className="size-4" aria-hidden="true" />
          New sale
        </button>
      </div>

      <DataTable
        columns={columns}
        rows={sales}
        loading={loading}
        error={error}
        onRetry={loadData}
        emptyTitle="No sales yet"
        emptyDescription="Create a sale draft to begin."
      />

      <Modal open={modalOpen} title="New sale draft" onClose={() => setModalOpen(false)}>
        <form className="space-y-4" onSubmit={submit}>
          <label className="block text-sm font-medium text-slate-700">
            Customer
            <select required value={form.customer} onChange={(event) => setForm({ ...form, customer: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">Select a customer</option>
              {customers.map((customer) => <option key={customer._id} value={customer._id}>{customer.name} ({customer.code})</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Product
            <select
              required
              value={form.product}
              onChange={(event) => {
                const product = products.find((item) => item._id === event.target.value);
                setForm({ ...form, product: event.target.value, unitPrice: product ? String(product.sellingPrice) : '' });
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Select a product</option>
              {products.map((product) => <option key={product._id} value={product._id}>{product.name} ({product.sku}) — {product.currentStock} in stock</option>)}
            </select>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Quantity" type="number" min="1" step="1" required value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} />
            <FormField label="Unit price" type="number" min="0" step="0.01" required value={form.unitPrice} onChange={(event) => setForm({ ...form, unitPrice: event.target.value })} />
          </div>
          <FormField label="Notes" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
          {actionError && <p className="text-sm text-rose-700" role="alert">{actionError}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" disabled={submitting} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{submitting ? 'Saving…' : 'Create draft'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
