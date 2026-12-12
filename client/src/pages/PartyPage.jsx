import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

import api, { toErrorMessage } from '../api/client.js';
import DataTable from '../components/ui/DataTable.jsx';
import FormField from '../components/ui/FormField.jsx';
import Modal from '../components/ui/Modal.jsx';
import useToast from '../components/ui/useToast.js';

const baseFields = [
  ['name', 'Name', true],
  ['code', 'Code', true],
  ['contactName', 'Contact name', false],
  ['email', 'Email', false],
  ['phone', 'Phone', false],
  ['address', 'Address', false],
];

export default function PartyPage({ title, endpoint, entity, extraFields = [] }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [actionError, setActionError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const toast = useToast();
  const fields = [...baseFields, ...extraFields];

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`${endpoint}?limit=100`);
      setRecords(data.data);
    } catch (requestError) {
      setError(toErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const openCreate = () => {
    setEditing(null);
    setForm({});
    setActionError('');
    setModalOpen(true);
  };

  const openEdit = (record) => {
    setEditing(record);
    setForm(Object.fromEntries(fields.map(([key]) => [key, record[key] ?? ''])));
    setActionError('');
    setModalOpen(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setActionError('');
    try {
      if (editing) await api.put(`${endpoint}/${editing._id}`, form);
      else await api.post(endpoint, form);
      setModalOpen(false);
      toast.showToast(`${entity} ${editing ? 'updated' : 'created'}.`);
      await loadRecords();
    } catch (requestError) {
      setActionError(toErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (record) => {
    if (!window.confirm(`Delete ${record.name}?`)) return;
    try {
      await api.delete(`${endpoint}/${record._id}`);
      toast.showToast(`${entity} deleted.`);
      await loadRecords();
    } catch (requestError) {
      toast.showToast(toErrorMessage(requestError), 'error');
    }
  };

  const columns = [
    { key: 'code', label: 'Code', render: (record) => <span className="font-mono">{record.code}</span> },
    { key: 'name', label: 'Name' },
    { key: 'contactName', label: 'Contact' },
    { key: 'email', label: 'Email' },
    { key: 'phone', label: 'Phone' },
    {
      key: 'actions',
      label: 'Actions',
      searchValue: () => '',
      render: (record) => (
        <div className="flex items-center gap-3">
          <button type="button" className="text-xs font-medium text-brand-700" onClick={() => openEdit(record)}>
            Edit
          </button>
          <button
            type="button"
            className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
            aria-label={`Delete ${record.name}`}
            onClick={() => remove(record)}
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {records.length} {entity.toLowerCase()} records
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          <Plus className="size-4" aria-hidden="true" />
          Add {entity.toLowerCase()}
        </button>
      </div>

      <DataTable
        columns={columns}
        rows={records}
        loading={loading}
        error={error}
        onRetry={loadRecords}
        emptyTitle={`No ${entity.toLowerCase()} yet`}
        emptyDescription={`Add a ${entity.toLowerCase()} to keep transaction records organized.`}
      />

      <Modal
        open={modalOpen}
        title={`${editing ? 'Edit' : 'Add'} ${entity.toLowerCase()}`}
        onClose={() => setModalOpen(false)}
      >
        <form className="space-y-4" onSubmit={submit}>
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map(([key, label, required]) => (
              <FormField
                key={key}
                label={label}
                required={required}
                type={key === 'email' ? 'email' : 'text'}
                value={form[key] ?? ''}
                onChange={(event) => setForm({ ...form, [key]: event.target.value })}
              />
            ))}
          </div>
          {actionError && <p className="text-sm text-rose-700" role="alert">{actionError}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" disabled={submitting} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
              {submitting ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
