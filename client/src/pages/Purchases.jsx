import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';

import api, { toErrorMessage } from '../api/client.js';
import DataTable from '../components/ui/DataTable.jsx';
import FormField from '../components/ui/FormField.jsx';
import Modal from '../components/ui/Modal.jsx';
import useToast from '../components/ui/useToast.js';

const initialForm = { supplier: '', product: '', quantity: '1', unitPrice: '', notes: '' };

function money(value) {
  return Number(value).toLocaleString(undefined, { style: 'currency', currency: 'USD' });
}

export default function Purchases() {
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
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
      const [purchaseResponse, supplierResponse, productResponse] = await Promise.all([
        api.get('/purchases?limit=100'),
        api.get('/suppliers?limit=100'),
        api.get('/products?limit=100'),
      ]);
      setPurchases(purchaseResponse.data.data);
      setSuppliers(supplierResponse.data.data);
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

  const openCreate = () => {
    setForm(initialForm);
    setActionError('');
    setModalOpen(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setActionError('');
    try {
      await api.post('/purchases', {
        supplier: form.supplier,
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
      toast.showToast('Purchase draft created.');
      await loadData();
    } catch (requestError) {
      setActionError(toErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const transition = async (purchase, action) => {
    try {
      await api.post(`/purchases/${purchase._id}/${action}`);
      toast.showToast(`Purchase ${action === 'receive' ? 'received' : `${action}ed`}.`);
      await loadData();
    } catch (requestError) {
      toast.showToast(toErrorMessage(requestError), 'error');
    }
  };

  const columns = [
    { key: 'purchaseNumber', label: 'Purchase' },
    {
      key: 'supplier',
      label: 'Supplier',
      searchValue: (purchase) => purchase.supplier?.name,
      render: (purchase) => purchase.supplier?.name ?? 'Unknown supplier',
    },
    {
      key: 'total',
      label: 'Total',
      render: (purchase) => money(purchase.total),
    },
    {
      key: 'status',
      label: 'Status',
      render: (purchase) => (
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize text-slate-700">
          {purchase.status}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      searchValue: () => '',
      render: (purchase) => (
        <div className="flex flex-wrap gap-2">
          {purchase.status === 'draft' && (
            <button type="button" className="text-xs font-medium text-brand-700" onClick={() => transition(purchase, 'order')}>
              Order
            </button>
          )}
          {purchase.status === 'ordered' && (
            <button type="button" className="text-xs font-medium text-emerald-700" onClick={() => transition(purchase, 'receive')}>
              Receive
            </button>
          )}
          {['draft', 'ordered'].includes(purchase.status) && (
            <button type="button" className="text-xs font-medium text-rose-700" onClick={() => transition(purchase, 'cancel')}>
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
        <p className="text-sm text-slate-500">Create orders, record receiving and track supplier purchases.</p>
        <button type="button" onClick={openCreate} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
          <Plus className="size-4" aria-hidden="true" />
          New purchase
        </button>
      </div>

      <DataTable
        columns={columns}
        rows={purchases}
        loading={loading}
        error={error}
        onRetry={loadData}
        emptyTitle="No purchases yet"
        emptyDescription="Create a purchase draft to begin."
      />

      <Modal open={modalOpen} title="New purchase draft" onClose={() => setModalOpen(false)}>
        <form className="space-y-4" onSubmit={submit}>
          <label className="block text-sm font-medium text-slate-700">
            Supplier
            <select required value={form.supplier} onChange={(event) => setForm({ ...form, supplier: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">Select a supplier</option>
              {suppliers.map((supplier) => <option key={supplier._id} value={supplier._id}>{supplier.name} ({supplier.code})</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Product
            <select
              required
              value={form.product}
              onChange={(event) => {
                const product = products.find((item) => item._id === event.target.value);
                setForm({ ...form, product: event.target.value, unitPrice: product ? String(product.purchasePrice) : '' });
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Select a product</option>
              {products.map((product) => <option key={product._id} value={product._id}>{product.name} ({product.sku})</option>)}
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
