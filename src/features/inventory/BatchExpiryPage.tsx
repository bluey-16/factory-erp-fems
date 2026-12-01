import React, { useState } from 'react';
import {
  CalendarDays,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Search,
  Filter,
  Download,
  ShieldAlert,
  GitBranch,
  ArrowRight,
  Layers,
  Sparkles,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { openGlobalExportModal } from '../../utils/exportEvents';

export const BatchExpiryPage: React.FC = () => {
  const { inventoryBalances, itemsMap, stockMovements } = useErp();

  const [searchTerm, setSearchTerm] = useState('');
  const [expiryFilter, setExpiryFilter] = useState<'ALL' | 'EXPIRED' | 'CRITICAL' | 'GOOD'>('ALL');

  const today = new Date();
  const todayIso = today.toISOString().split('T')[0];

  // Enrich lot balances with shelf life & FEFO metrics
  const enrichedLots = inventoryBalances
    .filter((b) => b.onHand > 0)
    .map((b) => {
      const it = itemsMap.get(b.itemId);
      let daysRemaining: number | null = null;
      let expiryStatus: 'expired' | 'critical_30d' | 'warning_90d' | 'healthy' = 'healthy';

      if (b.expiryDate) {
        const exp = new Date(b.expiryDate);
        const diffMs = exp.getTime() - today.getTime();
        daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

        if (daysRemaining <= 0) {
          expiryStatus = 'expired';
        } else if (daysRemaining <= 30) {
          expiryStatus = 'critical_30d';
        } else if (daysRemaining <= 90) {
          expiryStatus = 'warning_90d';
        }
      }

      const usable = Math.max(0, b.onHand - b.reserved - b.quarantined - b.blocked);

      return {
        ...b,
        itemName: it?.name || b.itemId,
        itemCode: it?.code || b.itemId,
        category: it?.category || 'General',
        type: it?.type || 'raw_material',
        daysRemaining,
        expiryStatus,
        usable,
      };
    })
    .sort((a, b) => {
      // FEFO Sort: earliest expiry first!
      if (!a.expiryDate && !b.expiryDate) return 0;
      if (!a.expiryDate) return 1;
      if (!b.expiryDate) return -1;
      return a.expiryDate.localeCompare(b.expiryDate);
    });

  // Filter
  const filteredLots = enrichedLots.filter((lot) => {
    const matchesSearch =
      lot.itemCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lot.itemName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (lot.lotNumber || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (lot.supplierLotNumber || '').toLowerCase().includes(searchTerm.toLowerCase());

    let matchesExp = true;
    if (expiryFilter === 'EXPIRED') matchesExp = lot.expiryStatus === 'expired';
    if (expiryFilter === 'CRITICAL') matchesExp = lot.expiryStatus === 'critical_30d' || lot.expiryStatus === 'warning_90d';
    if (expiryFilter === 'GOOD') matchesExp = lot.expiryStatus === 'healthy';

    return matchesSearch && matchesExp;
  });

  const expiredCount = enrichedLots.filter((l) => l.expiryStatus === 'expired').length;
  const criticalCount = enrichedLots.filter((l) => l.expiryStatus === 'critical_30d').length;
  const warningCount = enrichedLots.filter((l) => l.expiryStatus === 'warning_90d').length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Batch, Lot &amp; Expiry Tracking (FEFO)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitor supplier lots, manufacturing batch genealogies, First-Expired First-Out (FEFO) picking orders, and shelf-life expiration alerts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => openGlobalExportModal({ reportType: 'inventory' })}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md shadow-2xs flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export Expiry Audit</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-medium text-slate-500 block">Total Active Lots Tracked</span>
          <div className="text-xl font-bold text-slate-900 mt-1">{enrichedLots.length}</div>
          <span className="text-[10px] text-slate-500">Chemicals, packaging &amp; finished soap</span>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-medium text-slate-500 block">Expired Stock Lots</span>
          <div className={`text-xl font-bold mt-1 ${expiredCount > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
            {expiredCount}
          </div>
          <span className="text-[10px] text-rose-600 font-medium">Excluded from usable availability</span>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-medium text-slate-500 block">Expiring Within 30 Days</span>
          <div className={`text-xl font-bold mt-1 ${criticalCount > 0 ? 'text-amber-600' : 'text-slate-900'}`}>
            {criticalCount}
          </div>
          <span className="text-[10px] text-amber-600 font-medium">Priority FEFO consumption required</span>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-medium text-slate-500 block">Expiring in 31 - 90 Days</span>
          <div className="text-xl font-bold text-blue-700 mt-1">{warningCount}</div>
          <span className="text-[10px] text-slate-400">Scheduled for upcoming production runs</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-500 font-medium mr-1">Filter Shelf-Life:</span>
          {[
            { id: 'ALL', label: 'All Lots' },
            { id: 'CRITICAL', label: 'Approaching Expiry (≤90d)' },
            { id: 'EXPIRED', label: 'Expired' },
            { id: 'GOOD', label: 'Healthy (>90d)' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setExpiryFilter(f.id as any)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                expiryFilter === f.id
                  ? 'bg-blue-600 text-white font-semibold shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[280px] flex-1 sm:flex-initial">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by SKU, item name, lot number..."
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-hidden focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* FEFO Lot Register Table */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
              <tr>
                <th className="py-2.5 px-3">FEFO Pick Rank</th>
                <th className="py-2.5 px-3">Item Name</th>
                <th className="py-2.5 px-3">Internal Lot</th>
                <th className="py-2.5 px-3">Supplier Lot</th>
                <th className="py-2.5 px-3">Warehouse / Bay</th>
                <th className="py-2.5 px-3 text-right">Physical On Hand</th>
                <th className="py-2.5 px-3 text-right">Usable Available</th>
                <th className="py-2.5 px-3">Expiry Date</th>
                <th className="py-2.5 px-3">Shelf Life Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredLots.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-slate-400">
                    No lot records matching current filter.
                  </td>
                </tr>
              ) : (
                filteredLots.map((lot, idx) => (
                  <tr key={lot.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="font-mono text-xs font-bold text-slate-400">
                        #{idx + 1}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{lot.itemName}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {lot.itemCode} • {lot.category}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-blue-700 whitespace-nowrap">
                      {lot.lotNumber || 'N/A'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {lot.supplierLotNumber || '—'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px]">
                      {lot.warehouseId} / {lot.locationId}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                      {lot.onHand.toLocaleString()} {lot.unit}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                      {lot.usable.toLocaleString()} {lot.unit}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">
                      {lot.expiryDate || 'No Expiry Set'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {lot.expiryStatus === 'expired' ? (
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                          EXPIRED ({Math.abs(lot.daysRemaining || 0)}d ago)
                        </span>
                      ) : lot.expiryStatus === 'critical_30d' ? (
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          Critical: {lot.daysRemaining} days left
                        </span>
                      ) : lot.expiryStatus === 'warning_90d' ? (
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          Warning: {lot.daysRemaining} days left
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Healthy ({lot.daysRemaining ? `${lot.daysRemaining}d` : 'Stable'})
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
