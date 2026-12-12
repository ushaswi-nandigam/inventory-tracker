import { useState } from 'react';
import { Bot, Send, UserRound } from 'lucide-react';

import api, { toErrorMessage } from '../api/client.js';
import DataTable from '../components/ui/DataTable.jsx';

function evidenceRows(context) {
  const inventory = context?.inventory ?? {};
  const rows = [
    { id: 'products', label: 'Active products', value: inventory.totalProducts ?? 0 },
    { id: 'quantity', label: 'Units in stock', value: inventory.totalInventoryQuantity ?? 0 },
    { id: 'value', label: 'Inventory value', value: inventory.totalInventoryValue ?? 0 },
    { id: 'low', label: 'Low-stock products', value: inventory.lowStockCount ?? 0 },
    { id: 'out', label: 'Out of stock', value: inventory.outOfStockCount ?? 0 },
  ];

  for (const product of context?.lowStockProducts ?? []) {
    rows.push({
      id: `low-${product._id}`,
      label: `${product.name} (${product.sku}) stock`,
      value: `${product.currentStock} / reorder at ${product.reorderLevel}`,
    });
  }
  return rows;
}

function Evidence({ context }) {
  return (
    <div className="mt-4">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        Database figures used
      </p>
      <DataTable
        columns={[
          { key: 'label', label: 'Figure' },
          { key: 'value', label: 'Value' },
        ]}
        rows={evidenceRows(context)}
        pageSize={5}
        searchPlaceholder="Search figures…"
      />
    </div>
  );
}

export default function AIAssistant() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const send = async (event) => {
    event.preventDefault();
    const message = input.trim();
    if (!message || loading) return;

    const history = messages
      .filter((item) => item.role === 'user' || item.role === 'assistant')
      .slice(-10)
      .map(({ role, content }) => ({ role, content }));
    setMessages((current) => [...current, { role: 'user', content: message }]);
    setInput('');
    setLoading(true);
    setError('');

    try {
      const { data } = await api.post('/ai/chat', { message, history });
      setMessages((current) => [
        ...current,
        { role: 'assistant', content: data.data.answer, context: data.data.context },
      ]);
    } catch (requestError) {
      setError(toErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">Ask about your inventory</h2>
        <p className="mt-1 text-sm text-slate-500">
          Answers use current database figures. The assistant cannot change your records.
        </p>
      </div>

      <section className="min-h-72 space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-6" aria-label="Chat conversation">
        {messages.length === 0 && (
          <div className="py-16 text-center text-sm text-slate-500">
            Try asking which products need reordering or how much inventory is on hand.
          </div>
        )}
        {messages.map((message, index) => {
          const assistant = message.role === 'assistant';
          const Icon = assistant ? Bot : UserRound;
          return (
            <article key={`${message.role}-${index}`} className={`flex gap-3 ${assistant ? '' : 'flex-row-reverse'}`}>
              <span className={`mt-1 flex size-8 shrink-0 items-center justify-center rounded-full ${assistant ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-600'}`}>
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <div className={`min-w-0 max-w-[88%] rounded-xl p-3 ${assistant ? 'bg-slate-50' : 'bg-brand-600 text-white'}`}>
                <p className="whitespace-pre-wrap text-sm">{message.content}</p>
                {assistant && message.context && <Evidence context={message.context} />}
              </div>
            </article>
          );
        })}
        {loading && <p className="pl-11 text-sm text-slate-500" role="status">Thinking…</p>}
        {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700" role="alert">{error}</p>}
      </section>

      <form className="flex items-end gap-2" onSubmit={send}>
        <label className="sr-only" htmlFor="ai-question">Your question</label>
        <textarea
          id="ai-question"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              event.currentTarget.form.requestSubmit();
            }
          }}
          maxLength={4000}
          rows={2}
          placeholder="Ask a question about current stock, sales or purchases…"
          className="min-h-12 flex-1 resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-medium text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="size-4" aria-hidden="true" />
          Ask
        </button>
      </form>
    </div>
  );
}
