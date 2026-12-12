import { useCallback, useEffect, useState } from 'react';
import { Archive, Boxes, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';

import api, { toErrorMessage } from '../api/client.js';
import DataTable from '../components/ui/DataTable.jsx';
import FormField from '../components/ui/FormField.jsx';
import Modal from '../components/ui/Modal.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import useToast from '../components/ui/useToast.js';

const emptyProduct = {
  name: '',
  sku: '',
  category: '',
  unit: 'pcs',
  purchasePrice: '',
  sellingPrice: '',
  reorderLevel: '0',
  description: '',
};

function getErrorMessage(error) {
  return toErrorMessage(error);
}

export default function Inventory() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyProduct);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');
  const toast = useToast();

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/products?limit=100');
      setProducts(data.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const openCreate = () => {
    setForm(emptyProduct);
    setActionError('');
    setModal({ type: 'product' });
  };

  const openEdit = (product) => {
    setForm({
      name: product.name,
      sku: product.sku,
      category: product.category,
      unit: product.unit,
      purchasePrice: String(product.purchasePrice),
      sellingPrice: String(product.sellingPrice),
      reorderLevel: String(product.reorderLevel),
      description: product.description ?? '',
    });
    setActionError('');
    setModal({ type: 'product', product });
  };

  const openAdjustment = (product) => {
    setForm({ quantity: '', reason: '' });
    setActionError('');
    setModal({ type: 'adjustment', product });
  };

  const submitProduct = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setActionError('');
    const payload = {
      ...form,
      purchasePrice: Number(form.purchasePrice),
      sellingPrice: Number(form.sellingPrice),
      reorderLevel: Number(form.reorderLevel),
    };
    try {
      if (modal.product) await api.put(`/products/${modal.product._id}`, payload);
      else await api.post('/products', payload);
      setModal(null);
      toast.showToast(modal.product ? 'Product updated.' : 'Product created.');
      await loadProducts();
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const submitAdjustment = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setActionError('');
    try {
      await api.post('/stock-movements/adjustment', {
        product: modal.product._id,
        quantity: Number(form.quantity),
        reason: form.reason,
      });
      setModal(null);
      toast.showToast('Stock adjustment recorded.');
      await loadProducts();
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const deleteProduct = async (product) => {
    if (!window.confirm(`Delete ${product.name}?`)) return;
    try {
      await api.delete(`/products/${product._id}`);
      toast.showToast('Product deleted.');
      await loadProducts();
    } catch (requestError) {
      toast.showToast(getErrorMessage(requestError), 'error');
    }
  };

  const columns = [
    { key: 'sku', label: 'SKU', render: (product) => <span className="font-mono">{product.sku}</span> },
    { key: 'name', label: 'Product' },
    { key: 'category', label: 'Category' },
    {
      key: 'currentStock',
      label: 'In stock',
      render: (product) => (
        <span className={product.currentStock <= product.reorderLevel ? 'font-semibold text-amber-700' : ''}>
          {product.currentStock} {product.unit}
        </span>
      ),
    },
    { key: 'reorderLevel', label: 'Reorder at' },
    {
      key: 'sellingPrice',
      label: 'Price',
      render: (product) => product.sellingPrice.toLocaleString(undefined, { style: 'currency', currency: 'USD' }),
    },
    {
      key: 'actions',
      label: 'Actions',
      searchValue: () => '',
      render: (product) => (
        <div className="flex items-center gap-2">
          <button type="button" className="text-xs font-medium text-brand-700" onClick={() => openEdit(product)}>
            Edit
          </button>
          <button
            type="button"
            className="text-xs font-medium text-slate-600"
            onClick={() => openAdjustment(product)}
            aria-label={`Adjust stock for ${product.name}`}
          >
            Adjust
          </button>
          <button
            type="button"
            className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
            onClick={() => deleteProduct(product)}
            aria-label={`Delete ${product.name}`}
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">Products, stock levels and reorder points.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          <Plus className="size-4" aria-hidden="true" />
          Add product
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard label="Products" value={products.length} icon={Boxes} />
        <StatCard
          label="At or below reorder level"
          value={products.filter((product) => product.currentStock <= product.reorderLevel).length}
          icon={Archive}
          tone="amber"
        />
      </div>

      <DataTable
        columns={columns}
        rows={products}
        loading={loading}
        error={error}
        onRetry={loadProducts}
        emptyTitle="No products yet"
        emptyDescription="Add a product to begin tracking inventory."
        pageSize={10}
      />

      <Modal
        open={modal?.type === 'product'}
        title={modal?.product ? 'Edit product' : 'Add product'}
        onClose={() => setModal(null)}
      >
        <form className="space-y-4" onSubmit={submitProduct}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Name" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            <FormField label="SKU" required value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} />
            <FormField label="Category" required value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} />
            <FormField label="Unit" required value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} />
            <FormField label="Purchase price" type="number" min="0" step="0.01" required value={form.purchasePrice} onChange={(event) => setForm({ ...form, purchasePrice: event.target.value })} />
            <FormField label="Selling price" type="number" min="0" step="0.01" required value={form.sellingPrice} onChange={(event) => setForm({ ...form, sellingPrice: event.target.value })} />
            <FormField label="Reorder level" type="number" min="0" step="1" value={form.reorderLevel} onChange={(event) => setForm({ ...form, reorderLevel: event.target.value })} />
            <FormField label="Description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
          </div>
          {actionError && <p className="text-sm text-rose-700" role="alert">{actionError}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm" onClick={() => setModal(null)}>Cancel</button>
            <button type="submit" disabled={submitting} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
              {submitting ? 'Saving…' : 'Save product'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={modal?.type === 'adjustment'}
        title={`Adjust ${modal?.product?.name ?? 'stock'}`}
        onClose={() => setModal(null)}
      >
        <form className="space-y-4" onSubmit={submitAdjustment}>
          <p className="text-sm text-slate-500">
            Use a positive number to add stock or a negative number to remove it.
          </p>
          <FormField label="Quantity change" type="number" step="1" required value={form.quantity ?? ''} onChange={(event) => setForm({ ...form, quantity: event.target.value })} />
          <FormField label="Reason" value={form.reason ?? ''} onChange={(event) => setForm({ ...form, reason: event.target.value })} />
          {actionError && <p className="text-sm text-rose-700" role="alert">{actionError}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm" onClick={() => setModal(null)}>Cancel</button>
            <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
              <SlidersHorizontal className="size-4" aria-hidden="true" />
              {submitting ? 'Saving…' : 'Record adjustment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
