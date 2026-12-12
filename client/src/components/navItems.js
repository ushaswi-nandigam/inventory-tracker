import {
  ArrowLeftRight,
  Bell,
  Boxes,
  LayoutDashboard,
  Receipt,
  Settings,
  ShoppingCart,
  Sparkles,
  Truck,
  Users,
} from 'lucide-react';

/**
 * The sidebar navigation, in its own module so the components that render it
 * export components only — which is what keeps Vite's fast refresh working.
 */
export const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/inventory', label: 'Inventory', icon: Boxes },
  { to: '/suppliers', label: 'Suppliers', icon: Truck },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/purchases', label: 'Purchases', icon: ShoppingCart },
  { to: '/sales', label: 'Sales', icon: Receipt },
  { to: '/stock-movements', label: 'Stock Movements', icon: ArrowLeftRight },
  { to: '/ai-assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default navItems;
