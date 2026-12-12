# IntelliStock

IntelliStock is a single-organization inventory manager built with React and Express. It tracks products, suppliers, customers, purchases, sales, stock movements and derived alerts; dashboard figures come from MongoDB aggregations. The optional Gemini assistant answers questions from a bounded, read-only snapshot of those figures.

## Requirements and setup

- Node.js 20.19 or newer
- MongoDB Atlas or another MongoDB deployment
- A Google AI Studio API key to use the assistant (optional for the rest of the app)

From the repository root, copy `.env.example` to `.env` and set the values:

```text
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173
MONGODB_URI=<application database URI>
MONGODB_TEST_URI=<different database URI used only by tests>
GEMINI_API_KEY=<server-side Gemini key, optional>
GEMINI_MODEL=gemini-2.5-flash
```

`MONGODB_TEST_URI` must name a different database from `MONGODB_URI`: the automated tests clear and drop the test database. Never point it at the application database. Keep `.env` private; only `.env.example` belongs in version control. Percent-encode special characters in MongoDB passwords.

Install dependencies:

```sh
npm install --prefix server
npm install --prefix client
```

Run the API and web client in separate terminals:

```sh
npm run dev --prefix server
npm run dev --prefix client
```

Open `http://localhost:5173`. Vite proxies relative `/api` requests to `http://localhost:5000`. The API health endpoint is `http://localhost:5000/api/health`.

## Features

- Product catalogue with SKU uniqueness, search, stock thresholds and audited manual adjustments.
- Supplier and customer records with transaction histories.
- Purchase drafts, ordering and idempotent receiving; sale drafts, guarded confirmation and cancellation/restocking.
- Append-only stock movement history.
- Live low-stock, out-of-stock, expiring-product and overdue-purchase alerts with acknowledgements.
- Dashboard totals, best sellers, recent transactions and a 12-month sales trend.
- Read-only Gemini assistant that returns its supporting database context with each answer.

## Architecture

The client is a Vite/React single-page application. Shared UI components live in `client/src/components/ui`; feature pages call the relative `/api` endpoints through the shared Axios client.

The server is an Express ES module application. Routes validate requests, controllers shape responses, services own business rules, Mongoose models define persisted records, and one error middleware maps errors to HTTP responses. The root `.env` is resolved relative to the server configuration file rather than the process working directory.

All changes to `Product.currentStock` go through `server/services/stock.service.js`. Its conditional MongoDB update guards against overselling; every change writes a movement with the previous and new quantities. Purchase receiving and sale confirmation first transition status conditionally, preventing duplicate stock changes. Cancelling a confirmed sale writes compensating movements instead of deleting the original audit trail.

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

List routes use `page`, `limit`, `search` and `sort` where applicable. Stock movement queries also accept `product`, `type`, `from` and `to`; purchases and sales can be filtered by status and their party reference. Transaction totals are computed from line items on the server, not trusted from request bodies.

## Gemini integration

`GEMINI_API_KEY` is read only by the server and the client never receives it. Missing configuration affects only the AI route. The context builder supplies aggregated inventory value, low/out-of-stock products, best and slow-moving products, and recent transaction summaries. User text is sent separately from the system instruction; the model has no database handle or tools and cannot write records. The response includes the structured context used to ground the answer. Quota, invalid-key and timeout failures have distinct messages.

## Verification

The current automated run completed with:

```sh
npm test --prefix server       # 64 tests passed
npm test --prefix client       # 14 tests passed
npm run lint --prefix client   # clean
npm run build --prefix client  # succeeds
```

The backend tests use `MONGODB_TEST_URI`, never the application database. Gemini calls are stubbed in tests. The production client build succeeds; Vite reports a bundle-size advisory because the charting library is included in the dashboard bundle.

Dependency audits were run after updating the vulnerable runtime versions of Mongoose and React Router. In that run, the server audit reported 8 findings (5 moderate, 1 high, 2 critical) and the client audit reported 6 (3 moderate, 1 high, 2 critical). The detailed remaining entries identify development/test tooling such as Vitest, Vite, Tinypool and nodemon/minimatch; audit totals can change as advisories are published, so rerun both commands before deployment:

```sh
npm audit --prefix server
npm audit --prefix client
```

## Limitations and security notes

- Version 1 has no authentication or role controls. Run it only on a trusted network; it is not ready to expose publicly.
- It supports one organization and one stock balance per product, not multiple warehouses.
- Money uses JavaScript `Number` in one application currency.
- Stock consistency uses conditional single-document updates and compensating movements, not multi-document MongoDB transactions.
- Alerts are derived when requested; there is no scheduler, email or SMS delivery.
- Rotate the Atlas and Gemini credentials that were shared during development before using this system beyond local assessment. No credential values are stored in this repository.
- Screenshots were not captured in this work session; add genuine local-run screenshots before publishing an assessment or project showcase.

## Code0 usage log

See [the Code0 usage log](docs/code0-usage-log.md) for the recorded prompts, outputs, affected areas and user-verification notes.
