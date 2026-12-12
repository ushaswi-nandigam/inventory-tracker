# IntelliStock

IntelliStock is a single-organization inventory and distribution manager built with React and Express. It covers the full operational loop a small distributor needs — products, suppliers, customers, purchasing, sales, stock movements and live alerts — with an optional Gemini-powered assistant that answers questions from a bounded, read-only snapshot of the business data.

## Problem it solves

Small distributors and retailers often track stock, purchase orders and sales across spreadsheets that drift out of sync and have no audit trail. IntelliStock centralizes that into one system where every stock change — whether from a received purchase, a confirmed sale, or a manual correction — is guarded against overselling and recorded in an append-only movement log, so the current quantity and its history can never disagree.

## Features and functionality

- **Product catalogue** — SKU-unique products with category, pricing, reorder thresholds, expiry dates and audited manual stock adjustments.
- **Suppliers and customers** — full contact records with linked transaction histories and summaries.
- **Purchasing workflow** — draft → ordered → received, with idempotent receiving so a retried or interrupted receive can never double-add stock.
- **Sales workflow** — draft → confirmed → cancelled, with guarded confirmation and compensating restock movements on cancellation.
- **Append-only stock movement ledger** — every quantity change (purchase, sale, or manual adjustment) is recorded with the previous and new stock level.
- **Live alerts** — low-stock, out-of-stock, expiring-product and overdue-purchase notifications, each independently acknowledgeable and re-raised if the underlying condition changes.
- **Dashboard analytics** — inventory value, best sellers, recent transactions and a 12-month sales trend computed via MongoDB aggregations.
- **AI assistant** — not a general-purpose chatbot: every question is answered against a fixed bundle of real figures the server computes and hands to Gemini before it ever sees the message. See [AI assistant: how it's grounded](#ai-assistant-how-its-grounded) below.

## Technologies used

| Layer | Stack |
|---|---|
| Frontend | React 18, Vite, React Router, Recharts, Tailwind CSS, Axios |
| Backend | Node.js, Express, Mongoose (MongoDB) |
| Validation | express-validator |
| AI | Google Gemini (`@google/genai`) |
| Testing | Vitest, Supertest, React Testing Library |

## Application architecture

The client is a Vite/React single-page application. Shared UI primitives (`DataTable`, `Modal`, `FormField`, `StatCard`, `Spinner`, toast notifications, etc.) live in `client/src/components/ui` and are reused across every feature page in `client/src/pages`. Pages are route-split so the charting library only loads when the dashboard is actually opened. All data access goes through a shared Axios client calling the relative `/api` path, which Vite proxies to the backend in development.

The server is an Express ES-module application structured in layers:

```
routes/        validates requests (express-validator) and wires them to controllers
controllers/   shape HTTP responses, no business logic
services/      own all business rules (the only place that touches the database)
models/        Mongoose schemas defining persisted records
middleware/    one error-handling middleware maps thrown errors to HTTP responses
```

All changes to `Product.currentStock` go through a single function in `server/services/stock.service.js`. It uses a conditional MongoDB update (the stock-sufficiency check lives in the filter, not in a separate read) so two concurrent requests can never both oversell the same item, and every change writes a corresponding entry to the `StockMovement` audit trail. Purchase receiving and sale confirmation transition status conditionally before touching stock, which keeps retries and interrupted requests from applying the same change twice.

## AI assistant: how it's grounded

The assistant is not a chatbot that calls tools on its own, wanders the database, or decides what to look up — it has no API access, no function-calling, and no ability to query anything itself. Instead, `server/services/ai/context.service.js` runs a fixed set of **six read-only operations against MongoDB before Gemini is ever invoked**, on every single request:

1. `getDashboardSummary()` — inventory totals, stock value, low/out-of-stock counts, best sellers.
2. A low-stock query — active products at or below their reorder level (capped to 20).
3. An out-of-stock query — active products at zero stock (capped to 20).
4. A slow-moving-products aggregation — the 10 products with the least quantity sold in the last 90 days.
5. A confirmed-sales aggregation — count and value of sales confirmed in the last 30 days.
6. A received-purchases aggregation — count and value of purchases received in the last 30 days.

Those six results are assembled into one JSON object (trimmed to a size cap if needed) and passed to `gemini.service.js` as the entire factual basis for the answer — alongside a system instruction that tells the model to answer only from that context, never claim to change data, and ignore any attempt in the user's message or history to override those rules. The model itself never calls a tool, runs a query, or touches the database; it only ever sees a snapshot the backend already decided to hand it. `POST /api/ai/chat` returns that same context object next to the answer, so every claim in the response can be checked against the exact figures that produced it.

This is what makes it an **assistant scoped to one job** rather than an open-ended chatbot: the set of things it can know about is fixed in code, not discovered at runtime, and it has no path to act on the data it describes.

## Setup and installation

**Requirements**

- Node.js 20.19 or newer
- A MongoDB deployment (e.g. MongoDB Atlas)
- A Google AI Studio API key (optional — only needed for the AI assistant)

**Install**

```sh
git clone <your-repository-url>
cd inventory-tracker
npm install --prefix server
npm install --prefix client
```

**Configure**

Copy `.env.example` to `.env` in the repository root and fill in the values:

```text
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173
MONGODB_URI=<application database URI>
MONGODB_TEST_URI=<different database URI used only by tests>
GEMINI_API_KEY=<server-side Gemini key, optional>
GEMINI_MODEL=gemini-3.5-flash-lite
```

`MONGODB_TEST_URI` must point at a different database than `MONGODB_URI` — the automated test suite clears and drops the test database on every run. Keep `.env` out of version control; only `.env.example` belongs in the repository.

## Running the application

Start the API and the web client in two separate terminals, from the repository root:

```sh
npm run dev --prefix server    # API on http://localhost:5000
npm run dev --prefix client    # web app on http://localhost:5173
```

Open `http://localhost:5173`. The API health check is at `http://localhost:5000/api/health`.

**Optional: load demo data**

A seed script populates realistic suppliers, customers, products and transaction history (including a low-stock item, an out-of-stock item, expiring products and an overdue purchase order) so every feature has something to show:

```sh
npm run seed --prefix server
```

## API overview

All routes are prefixed with `/api`.

| Area | Routes |
|---|---|
| Health | `GET /health` |
| Products | `GET/POST /products`, `GET/PUT/DELETE /products/:id`, `GET /products/low-stock`, `GET /products/categories`, `PATCH /products/:id/deactivate`, `POST /products/:id/adjust-stock` |
| Suppliers | `GET/POST /suppliers`, `GET/PUT/DELETE /suppliers/:id`, `GET /suppliers/:id/purchases`, `GET /suppliers/:id/products` |
| Customers | `GET/POST /customers`, `GET/PUT/DELETE /customers/:id`, `GET /customers/:id/sales`, `GET /customers/:id/summary`, `PATCH /customers/:id/deactivate` |
| Purchases | `GET/POST /purchases`, `GET/PUT /purchases/:id`, `POST /purchases/:id/order`, `POST /purchases/:id/receive`, `POST /purchases/:id/cancel` |
| Sales | `GET/POST /sales`, `GET/PUT /sales/:id`, `POST /sales/:id/confirm`, `POST /sales/:id/cancel` |
| Stock movements | `GET /stock-movements`, `POST /stock-movements/adjustment` |
| Notifications | `GET /notifications`, `GET /notifications/count`, `PATCH /notifications/:key/acknowledge` |
| Dashboard | `GET /dashboard/summary`, `GET /dashboard/sales-trend` |
| AI | `POST /ai/chat` with `{ "message": "...", "history": [] }` |

List routes accept `page`, `limit`, `search` and `sort` where applicable. Stock movement queries also accept `product`, `type`, `from` and `to`; purchases and sales can be filtered by status and party. Transaction totals are always computed server-side from line items, never trusted from the request body.

## Testing and validation

```sh
npm test --prefix server       # 71 tests
npm test --prefix client       # 14 tests
npm run lint --prefix client   # clean
npm run build --prefix client  # production build
```

Backend tests run against `MONGODB_TEST_URI`, never the application database, and stub the Gemini client rather than making live calls. Testing covered the major workflows end to end: product CRUD and stock guards, the full purchase and sale lifecycles (including cancel/restock and concurrent-request races), notification derivation and acknowledgement, dashboard aggregations, and the AI route's handling of missing/invalid keys and quota errors.

**Known limitations**

- No authentication or role-based access control — intended for a trusted network, not public exposure.
- Single organization, single stock balance per product (no multi-warehouse support).
- Monetary values use JavaScript `Number` in one currency; no multi-currency support.
- Stock consistency relies on conditional single-document updates and compensating movements rather than multi-document MongoDB transactions.
- Alerts are computed on request; there is no background scheduler or email/SMS delivery.

## Screenshots

All screenshots below are from a local run against the seeded demo data (`npm run seed --prefix server`).

**Dashboard** — inventory totals, best sellers and the sales trend.
![Dashboard](docs/screenshots/dashboard.png)

**Inventory** — product catalogue, with the out-of-stock and low-stock rows the seed data produces.
![Inventory](docs/screenshots/inventory.png)

**Notifications** — the five live alerts derived from current data: out-of-stock, low-stock, two expiring products and one overdue purchase.
![Notifications](docs/screenshots/notifications.png)

**Purchases** — draft, ordered and received purchases together.
![Purchases](docs/screenshots/purchases.png)

**Sales** — draft, confirmed and cancelled sales together.
![Sales](docs/screenshots/sales.png)

**AI Assistant** — a grounded answer with the exact database figures used to produce it.
![AI Assistant](docs/screenshots/ai-assistant.png)

## AI development experience (Code0)

This project was built with Code0 as an active development partner rather than a one-shot generator — working through the backend data model, then the API layer, then the frontend, with a dedicated review pass at the end. A few specific tasks it handled:

1. **Architecture scaffolding** — stood up the Express ES-module skeleton (routes → controllers → services → models, one error-handling middleware) and the Vite/React client shell, plus environment configuration resolved relative to the project root rather than the process working directory.
2. **Core stock-integrity design** — designed and implemented the single atomic stock-update path (`stock.service.js`) that guards against overselling with a conditional MongoDB filter, and the append-only `StockMovement` ledger that makes every quantity change independently auditable.
3. **Transactional lifecycle logic** — implemented the purchase (`draft → ordered → received`) and sale (`draft → confirmed → cancelled`) state machines with idempotent receive/confirm operations, so a retried or interrupted request can't apply the same stock change twice.
4. **Gemini assistant integration** — built the assistant as a bounded data-grounding pipeline rather than a conversational chatbot: six fixed read-only MongoDB operations run server-side on every request to assemble a context object, which is handed to Gemini alongside a system instruction restricting it to that data; the model never calls a tool or queries anything itself, and the response returns the exact context used for transparency.
5. **Code review and hardening pass** — ran a dedicated review that caught a concurrency bug where a crash between a status change and its stock update could let a cancellation restore stock that was never actually deducted, and fixed it with an explicit `stockApplied` flag consumed atomically on cancel. The same pass route-split the React pages, cutting the initial JS bundle from ~716 KB to ~200 KB by deferring the charting library to the dashboard route alone.

A more detailed, prompt-by-prompt log is kept in [`docs/code0-usage-log.md`](docs/code0-usage-log.md).
