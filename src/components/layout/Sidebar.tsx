import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Boxes,
  Layers,
  Warehouse as WarehouseIcon,
  ShoppingBag,
  FlaskConical,
  CalendarDays,
  Factory,
  ShieldCheck,
  Trash2,
  GitBranch,
  Truck,
  DollarSign,
  Wrench,
  BarChart3,
  Users,
  History,
  Bell,
  Settings,
  Tablet,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowRightLeft,
  RotateCcw,
} from 'lucide-react';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onNavigate?: () => void;
}

interface NavItem {
  name: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    title: 'SOAP FACTORY INVENTORY',
    items: [
      { name: 'Factory Dashboard', path: '/', icon: LayoutDashboard },
      { name: 'Stock Availability & Balances', path: '/inventory', icon: Layers },
      { name: 'Goods Receiving (GRN)', path: '/receiving', icon: ShoppingBag },
      { name: 'Warehouse & Storage Locations', path: '/warehouses', icon: WarehouseIcon },
      { name: 'Warehouse Transfers', path: '/transfers', icon: ArrowRightLeft },
      { name: 'Adjustments & Stocktake', path: '/reconciliation', icon: RotateCcw },
      { name: 'Production Issues & Returns', path: '/material-issues', icon: Layers },
      { name: 'Finished-Goods Receipts', path: '/fg-receipts', icon: Boxes },
      { name: 'Batch, Lot & Expiry (FEFO)', path: '/batch-tracking', icon: GitBranch },
      { name: 'Inventory Item Master', path: '/master-data', icon: Boxes },
      { name: 'Operational Reports', path: '/reports', icon: BarChart3 },
      { name: 'HCM & Systems Integration', path: '/hcm-integration', icon: Users },
    ],
  },
  {
    title: 'MANUFACTURING & SUPPLY CHAIN',
    items: [
      { name: 'Shop Floor Terminal', path: '/kiosk', icon: Tablet, badge: 'Touch' },
      { name: 'Production Execution', path: '/production', icon: Factory },
      { name: 'Planning & MRP', path: '/planning', icon: CalendarDays },
      { name: 'BOM & Formulas', path: '/formulas', icon: FlaskConical },
      { name: 'Quality Management', path: '/quality', icon: ShieldCheck },
      { name: 'Procurement & POs', path: '/procurement', icon: ShoppingBag },
      { name: 'Sales & Dispatch', path: '/sales', icon: Truck },
      { name: 'Waste, Scrap & Yield', path: '/waste', icon: Trash2 },
      { name: 'Equipment & Maint.', path: '/maintenance', icon: Wrench },
      { name: 'Costing & Valuation', path: '/costing', icon: DollarSign },
    ],
  },
  {
    title: 'GOVERNANCE & SYSTEM',
    items: [
      { name: 'Users & Approvals', path: '/users', icon: Users },
      { name: 'Immutable Audit Trail', path: '/audit', icon: History },
      { name: 'Notifications', path: '/notifications', icon: Bell },
      { name: 'Administration', path: '/settings', icon: Settings },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggleCollapse, onNavigate }) => {
  const location = useLocation();

  const handleLinkClick = () => {
    if (onNavigate) {
      onNavigate();
    }
  };

  return (
    <aside
      className={`bg-slate-900 text-slate-300 flex flex-col shrink-0 transition-all duration-200 border-r border-slate-800 z-30 select-none ${
        collapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div className="h-14 flex items-center justify-between px-3.5 border-b border-slate-800">
        <NavLink to="/" onClick={handleLinkClick} className="flex items-center gap-2.5 overflow-hidden">
          <div className="w-8 h-8 rounded bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-extrabold text-xs tracking-wider shrink-0 shadow-xs">
            SLS
          </div>
          {!collapsed && (
            <div className="truncate">
              <div className="text-sm font-bold text-white tracking-tight">
                Smart Lab Solutions
              </div>
              <div className="text-[11px] text-slate-400 truncate">Soap Factory Inventory System</div>
            </div>
          )}
        </NavLink>

        <button
          onClick={onToggleCollapse}
          className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation Groups */}
      <div className="flex-1 overflow-y-auto py-3 px-2 space-y-5 scrollbar-thin">
        {NAV_SECTIONS.map((section, idx) => (
          <div key={idx} className="space-y-1">
            {!collapsed && (
              <div className="px-2.5 text-[10px] font-semibold text-slate-400 tracking-wider">
                {section.title}
              </div>
            )}
            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.path === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.path);

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={handleLinkClick}
                  className={`flex items-center gap-3 px-2.5 py-2 rounded text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white font-semibold shadow-xs'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  }`}
                  title={collapsed ? item.name : undefined}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && (
                    <span className="truncate flex-1">{item.name}</span>
                  )}
                  {!collapsed && item.badge && (
                    <span className="text-[10px] px-1.5 py-0.2 bg-blue-500/20 text-blue-300 rounded font-mono">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </div>

      {/* Footer System Status */}
      {!collapsed ? (
        <div className="p-3 border-t border-slate-800 text-[11px] text-slate-400 bg-slate-950/40">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              System Online
            </span>
            <span className="font-mono text-slate-400">Inventory ERP</span>
          </div>
          <div className="mt-1 text-[10px] text-slate-400">
            Smart Lab Solutions
          </div>
        </div>
      ) : (
        <div className="p-3 border-t border-slate-800 flex justify-center">
          <span className="w-2 h-2 rounded-full bg-emerald-500" title="Engine Online" />
        </div>
      )}
    </aside>
  );
};
