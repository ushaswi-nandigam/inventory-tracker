import { lazy, Suspense } from 'react';
import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom';

import Layout from './components/Layout.jsx';
import PhasePlaceholder from './components/PhasePlaceholder.jsx';
import Spinner from './components/ui/Spinner.jsx';
import ToastProvider from './components/ui/ToastProvider.jsx';

/**
 * Pages are route-split. Recharts alone is most of the bundle, and only the
 * dashboard needs it — loading it eagerly made every first paint pay for a
 * chart library the visitor may never see.
 */
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Inventory = lazy(() => import('./pages/Inventory.jsx'));
const Suppliers = lazy(() => import('./pages/Suppliers.jsx'));
const Customers = lazy(() => import('./pages/Customers.jsx'));
const Purchases = lazy(() => import('./pages/Purchases.jsx'));
const Sales = lazy(() => import('./pages/Sales.jsx'));
const StockMovements = lazy(() => import('./pages/StockMovements.jsx'));
const Notifications = lazy(() => import('./pages/Notifications.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const AIAssistant = lazy(() => import('./pages/AIAssistant.jsx'));

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route
              element={
                <Suspense fallback={<Spinner label="Loading…" />}>
                  <Outlet />
                </Suspense>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="inventory" element={<Inventory />} />
              <Route path="suppliers" element={<Suppliers />} />
              <Route path="customers" element={<Customers />} />
              <Route path="purchases" element={<Purchases />} />
              <Route path="sales" element={<Sales />} />
              <Route path="stock-movements" element={<StockMovements />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="settings" element={<Settings />} />
              <Route path="ai-assistant" element={<AIAssistant />} />
            </Route>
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
      </ToastProvider>
    </BrowserRouter>
  );
}
