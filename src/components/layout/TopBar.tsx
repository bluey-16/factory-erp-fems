import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  Scan,
  Plus,
  Bell,
  Building2,
  Warehouse as WarehouseIcon,
  UserCheck,
  ChevronDown,
  Menu,
  CheckCircle,
  Download,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { INITIAL_FACTORIES } from '../../data/initialData';
import { openGlobalExportModal } from '../../utils/exportEvents';

interface TopBarProps {
  onOpenSearch: () => void;
  onOpenBarcode: () => void;
  onToggleMobileMenu: () => void;
  onOpenQuickCreate: () => void;
  onOpenExport?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  onOpenSearch,
  onOpenBarcode,
  onToggleMobileMenu,
  onOpenQuickCreate,
  onOpenExport,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    currentFactoryId,
    setCurrentFactoryId,
    currentWarehouseId,
    setCurrentWarehouseId,
    warehouses,
    currentUser,
    setCurrentUser,
    allUsers,
    notifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
  } = useErp();

  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  // Derive human-readable breadcrumb
  const pathParts = location.pathname.split('/').filter(Boolean);
  const breadcrumbText = pathParts.length === 0
    ? 'Factory Dashboard'
    : pathParts
        .map((p) => p.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()))
        .join(' / ');

  const currentFactory = INITIAL_FACTORIES.find((f) => f.id === currentFactoryId) || INITIAL_FACTORIES[0];

  return (
    <header className="h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between shrink-0 z-20">
      {/* Left: Mobile Toggle & Breadcrumbs */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleMobileMenu}
          className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 sm:hidden"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-blue-700 font-bold tracking-tight">Smart Lab Solutions</span>
          <span className="text-slate-300">/</span>
          <span className="text-slate-500 font-medium hidden sm:inline">Soap Factory Inventory</span>
          <span className="text-slate-300 hidden sm:inline">/</span>
          <span className="font-semibold text-slate-900">{breadcrumbText}</span>
        </div>
      </div>

      {/* Center: Search & Barcode Buttons */}
      <div className="hidden md:flex items-center gap-2">
        <button
          onClick={onOpenSearch}
          className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 hover:bg-slate-200/80 text-slate-500 hover:text-slate-700 rounded-md text-xs border border-slate-200 transition-colors w-64"
        >
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <span className="truncate">Search items, lots, orders...</span>
          <kbd className="ml-auto font-mono text-[10px] bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-400">
            ⌘K
          </kbd>
        </button>

        <button
          onClick={onOpenBarcode}
          className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-md border border-slate-200 shadow-2xs transition-colors"
          title="Open Barcode / QR Scanner Terminal"
        >
          <Scan className="w-3.5 h-3.5 text-blue-600" />
          <span>Scan Code</span>
        </button>
      </div>

      {/* Right: Selectors, Quick-Create, Notifications, User */}
      <div className="flex items-center gap-1.5 sm:gap-2.5">
        {/* Mobile Search & Scan Buttons */}
        <div className="flex md:hidden items-center gap-1">
          <button
            onClick={onOpenSearch}
            className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            title="Search"
          >
            <Search className="w-4 h-4 text-slate-500" />
          </button>
          <button
            onClick={onOpenBarcode}
            className="p-1.5 rounded-md text-slate-600 hover:text-blue-600 hover:bg-slate-100"
            title="Scan Barcode / QR"
          >
            <Scan className="w-4 h-4 text-blue-600" />
          </button>
          <button
            onClick={() => {
              if (onOpenExport) onOpenExport();
              else openGlobalExportModal();
            }}
            className="p-1.5 rounded-md text-slate-600 hover:text-blue-600 hover:bg-slate-100"
            title="Export Reports (PDF / Excel)"
          >
            <Download className="w-4 h-4 text-blue-600" />
          </button>
          <button
            onClick={onOpenQuickCreate}
            className="p-1.5 rounded-md bg-blue-600 text-white hover:bg-blue-700 shadow-2xs"
            title="Quick Create"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Desktop Export Action */}
        <button
          onClick={() => {
            if (onOpenExport) onOpenExport();
            else openGlobalExportModal();
          }}
          className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-200 rounded-md text-xs font-semibold shadow-2xs transition-colors"
          title="Export Reports to PDF & Excel"
        >
          <Download className="w-3.5 h-3.5 text-blue-600" />
          <span className="hidden sm:inline">Export Reports</span>
        </button>

        {/* Desktop Quick Create Action */}
        <button
          onClick={onOpenQuickCreate}
          className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-medium shadow-2xs transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Quick Create</span>
        </button>

        {/* Factory / Site Selector */}
        <div className="hidden xl:flex items-center gap-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md px-2 py-1">
          <Building2 className="w-3.5 h-3.5 text-slate-500" />
          <select
            value={currentFactoryId}
            onChange={(e) => setCurrentFactoryId(e.target.value)}
            className="bg-transparent text-slate-700 font-medium text-xs focus:outline-hidden cursor-pointer"
          >
            {INITIAL_FACTORIES.map((fac) => (
              <option key={fac.id} value={fac.id}>
                {fac.name}
              </option>
            ))}
          </select>
        </div>

        {/* Warehouse Filter */}
        <div className="hidden 2xl:flex items-center gap-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md px-2 py-1">
          <WarehouseIcon className="w-3.5 h-3.5 text-slate-500" />
          <select
            value={currentWarehouseId}
            onChange={(e) => setCurrentWarehouseId(e.target.value)}
            className="bg-transparent text-slate-700 font-medium text-xs focus:outline-hidden cursor-pointer"
          >
            <option value="ALL">All Storage Locations</option>
            {warehouses.map((wh) => (
              <option key={wh.id} value={wh.id}>
                {wh.code} - {wh.name}
              </option>
            ))}
          </select>
        </div>

        {/* Notification Bell */}
        <div className="relative">
          <button
            onClick={() => setShowNotifDropdown(!showNotifDropdown)}
            className="p-2 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 relative"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
            )}
          </button>

          {showNotifDropdown && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowNotifDropdown(false)} />
              <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-lg shadow-lg z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
              <div className="p-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <span className="text-xs font-semibold text-slate-900">
                  Notifications ({unreadCount} unread)
                </span>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllNotificationsAsRead}
                    className="text-[11px] text-blue-600 hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {notifications.length === 0 ? (
                  <div className="p-4 text-xs text-slate-500 text-center">No alerts</div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        markNotificationAsRead(n.id);
                        if (n.linkUrl) {
                          navigate(n.linkUrl);
                          setShowNotifDropdown(false);
                        }
                      }}
                      className={`p-3 text-xs hover:bg-slate-50 cursor-pointer transition-colors ${
                        !n.read ? 'bg-blue-50/40' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-slate-800">{n.title}</span>
                        <span className="text-[10px] text-slate-400">{n.timestamp}</span>
                      </div>
                      <p className="text-slate-600 leading-snug">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
          )}
        </div>

        {/* User Profile / Role Switcher */}
        <div className="relative">
          <button
            onClick={() => setShowUserDropdown(!showUserDropdown)}
            className="flex items-center gap-2 pl-2 pr-1.5 py-1 rounded-md hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-colors"
          >
            <div className="w-7 h-7 rounded-full bg-slate-800 text-white flex items-center justify-center font-bold text-xs uppercase">
              {currentUser.name.slice(0, 2)}
            </div>
            <div className="hidden md:block text-left">
              <div className="text-xs font-semibold text-slate-800 leading-tight">
                {currentUser.name}
              </div>
              <div className="text-[10px] text-slate-500 capitalize leading-tight">
                {currentUser.role.replace(/_/g, ' ')}
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {showUserDropdown && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowUserDropdown(false)} />
              <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-lg shadow-lg z-50 p-2 animate-in fade-in zoom-in-95 duration-100">
              <div className="px-2 py-1.5 border-b border-slate-100 text-xs">
                <span className="text-slate-400">Signed in as:</span>
                <div className="font-semibold text-slate-900">{currentUser.name}</div>
                <div className="text-[11px] text-slate-500">{currentUser.email}</div>
              </div>

              <div className="py-1">
                <div className="px-2 py-1 text-[10px] font-semibold uppercase text-slate-400">
                  Switch Role / User (Testing):
                </div>
                {allUsers.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => {
                      setCurrentUser(u);
                      setShowUserDropdown(false);
                    }}
                    className={`w-full text-left px-2 py-1.5 rounded text-xs flex items-center justify-between hover:bg-slate-100 ${
                      u.id === currentUser.id ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-700'
                    }`}
                  >
                    <div>
                      <div>{u.name}</div>
                      <div className="text-[10px] text-slate-400 capitalize">
                        {u.role.replace(/_/g, ' ')}
                      </div>
                    </div>
                    {u.id === currentUser.id && (
                      <CheckCircle className="w-3.5 h-3.5 text-blue-600" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </>
          )}
        </div>
      </div>
    </header>
  );
};
