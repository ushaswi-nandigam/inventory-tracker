import { BrowserRouter, Route, Routes } from 'react-router-dom';

import Layout from './components/Layout.jsx';
import PhasePlaceholder from './components/PhasePlaceholder.jsx';
import Dashboard from './pages/Dashboard.jsx';

/** Modules that arrive in later phases, each with the phase that delivers it. */
const upcoming = [
  ['inventory', 'Inventory', 'Phase 3', 'Products, SKUs, stock levels and reorder points.'],
  ['suppliers', 'Suppliers', 'Phase 4', 'Supplier records, contacts and purchase history.'],
  ['customers', 'Customers', 'Phase 4', 'Customer records and transaction history.'],
  ['purchases', 'Purchases', 'Phase 5', 'Purchase orders, receiving and stock increases.'],
  ['sales', 'Sales', 'Phase 6', 'Sales orders, stock deduction and cancellations.'],
  ['stock-movements', 'Stock Movements', 'Phase 7', 'The audit trail of every stock change.'],
  ['notifications', 'Notifications', 'Phase 7', 'Low-stock, out-of-stock and expiry alerts.'],
  ['ai-assistant', 'AI Assistant', 'Phase 9', 'Ask questions about your real inventory data.'],
  ['settings', 'Settings', 'Phase 10', 'Organisation and application preferences.'],
];

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          {upcoming.map(([path, title, phase, description]) => (
            <Route
              key={path}
              path={path}
              element={
                <PhasePlaceholder title={title} phase={phase} description={description} />
              }
            />
          ))}
          <Route
            path="*"
            element={
              <PhasePlaceholder
                title="Page not found"
                phase="—"
                description="That route does not exist. Use the sidebar to navigate."
              />
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
