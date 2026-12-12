# Code0 usage log

This log records activities visible in the Inventory Tracker conversation and continuation. No credentials or connection strings are repeated here.

## 1. Repository setup and initial push

- **Task:** Continue the IntelliStock plan in the requested checkout.
- **Prompt:** The user supplied the GitHub repository and local Windows path and asked to develop and push there.
- **Output:** The remote was configured and the assistant reported pushing the initial application commit (`65129c9`) to `main`, with `.env` excluded and `.env.example` containing placeholders.
- **Files/areas:** Root `.gitignore` and `.env.example`, server bootstrap/configuration/tests, and Vite/React client scaffold.
- **User verification:** The user supplied the intended remote and checkout. The transcript records the push and secret check as assistant-reported results; it does not record a separate user-run test.
- **Outcome:** The requested repository became the working checkout. An interrupted `mongodb-memory-server` install was stopped and its lockfile inconsistency was identified for cleanup.

## 2. Atlas connection and product stock invariants

- **Task:** Verify the MongoDB connection, then build product inventory management and guarded stock changes.
- **Prompt:** The user supplied a revised Atlas password and confirmed the network allowlist change; they then confirmed moving to the next phase.
- **Output:** The assistant reported an Atlas connection and `/api/health` with database `readyState: 1`. Product creation/search/low-stock behavior and a stock service were added; the service guards deductions in the update filter and writes stock movements. The transcript reports 33 backend tests passing and commit `6566a0b`.
- **Files/areas:** `server/models/Product.js`, `server/models/StockMovement.js`, `server/services/stock.service.js`, product API files and tests; root `.env` was kept out of version control.
- **User verification:** The user confirmed proceeding after the Phase 3 report. No separate manual Postman results are recorded in the visible transcript.
- **Outcome:** Product inventory and stock guard tests were reported passing. Earlier credential failures and the superseded `server/src/` layout were corrected during this work.

## 3. Suppliers, customers and transaction lifecycles

- **Task:** Complete party management, then implement purchases, sales, stock movements, notifications and analytics.
- **Prompt:** After the user confirmed Phase 4, the prior session began the suppliers/customer modules and stopped at its session limit. In this continuation the user said “continue.”
- **Output:** Shared supplier/customer CRUD and histories were completed. Purchase receiving and sale confirmation use conditional lifecycle transitions; tests cover retries/races, stock guards and compensating sale movements. Movement/alert APIs and dashboard aggregations were added.
- **Files/areas:** Party, purchase, sale, stock-movement, notification and dashboard models/services/controllers/routes, plus `server/tests/`.
- **User verification:** The user explicitly authorized continuation. The visible record contains automated test outcomes, not a separate user-run browser or Postman check.
- **Outcome:** Backend suite reached 64 passing tests, including transaction and dashboard fixtures.

## 4. Gemini assistant, React pages and final verification

- **Task:** Finish the assistant and frontend, run the full automated checks, and document the result.
- **Prompt:** The user asked to continue the remaining approved tasks.
- **Output:** A bounded read-only Gemini context/service and chat route were added. The React client gained the shared UI kit and pages for inventory, parties, purchases, sales, stock movements, notifications, settings, dashboard and AI chat. Mongoose and React Router runtime versions were upgraded after audit findings.
- **Files/areas:** `server/services/ai/`, server AI route/controller/tests, `client/src/components/ui/`, feature pages, `client/src/App.jsx`, dependency manifests/lockfiles and this documentation.
- **User verification:** The user authorized the work through the approved plan and continuation request. Tests use seeded fixtures and a stubbed Gemini client; no live Gemini request or separate human browser verification is claimed.
- **Outcome:** Backend tests: 64 passed; client tests: 14 passed; client lint clean; production build succeeded. Dependency audit still reports development/test-tool findings, and no screenshots were captured.
