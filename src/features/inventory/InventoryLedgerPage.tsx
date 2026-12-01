import React, { useState, useEffect } from 'react';
import {
  Layers,
  ArrowRightLeft,
  PlusCircle,
  History,
  Search,
  Filter,
  Download,
  ShieldCheck,
  AlertOctagon,
  FileText,
  RotateCcw,
  Boxes,
  Package,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { ExportModal } from '../../components/shared/ExportModal';
import { openGlobalExportModal } from '../../utils/exportEvents';

export const InventoryLedgerPage: React.FC = () => {
  const {
    inventoryBalances,
    stockMovements,
    items,
    itemsMap,
    warehouses,
    locations,
    createStockAdjustment,
    createStockTransfer,
  } = useErp();

  // Tab: 'items_summary' as the first default tab!
  const [activeTab, setActiveTab] = useState<'items_summary' | 'balances' | 'movements' | 'stock_card'>('items_summary');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('ALL');
  const [selectedWarehouseFilter, setSelectedWarehouseFilter] = useState('ALL');
  const [stockCardItemId, setStockCardItemId] = useState<string>(items[0]?.id || '');

  // Modals
  const [adjustmentModalOpen, setAdjustmentModalOpen] = useState(false);
  const [transferModalOpen, setTransferModalOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (adjustmentModalOpen) setAdjustmentModalOpen(false);
        if (transferModalOpen) setTransferModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [adjustmentModalOpen, transferModalOpen]);
  const [exportOpen, setExportOpen] = useState(false);

  // Form states for Adjustment
  const [adjItemId, setAdjItemId] = useState(items[0]?.id || '');
  const [adjWarehouseId, setAdjWarehouseId] = useState(warehouses[0]?.id || '');
  const [adjLocationId, setAdjLocationId] = useState(locations[0]?.id || '');
  const [adjQty, setAdjQty] = useState(100);
  const [adjReason, setAdjReason] = useState('Quarterly cycle count reconciliation');

  // Form states for Transfer
  const [trfItemId, setTrfItemId] = useState(items[0]?.id || '');
  const [trfFromWh, setTrfFromWh] = useState(warehouses[0]?.id || '');
  const [trfToWh, setTrfToWh] = useState(warehouses[1]?.id || '');
  const [trfQty, setTrfQty] = useState(50);

  // Compute aggregated items list for the Items Summary View
  const aggregatedItems = items.map((item) => {
    const itemBalances = inventoryBalances.filter((b) => b.itemId === item.id);
    const quantityOnHand = itemBalances.reduce((sum, b) => sum + b.onHand, 0);
    const quantityReserved = itemBalances.reduce((sum, b) => sum + b.reserved, 0);
    const quantityQuarantined = itemBalances.reduce((sum, b) => sum + b.quarantined + b.blocked, 0);
    const usableAvailable = Math.max(0, quantityOnHand - quantityReserved - quantityQuarantined);
    const totalValuation = quantityOnHand * item.standardCost;

    return {
      item,
      sku: item.code,
      name: item.name,
      category: item.category,
      type: item.type,
      quantityOnHand,
      unit: item.baseUnit,
      quantityReserved,
      quantityQuarantined,
      usableAvailable,
      reorderPoint: item.reorderPoint,
      standardCost: item.standardCost,
      totalValuation,
      isLowStock: usableAvailable <= item.reorderPoint,
    };
  });

  // Filtered aggregated items for Items Summary
  const filteredAggregatedItems = aggregatedItems.filter((entry) => {
    const matchesCategory =
      selectedCategoryFilter === 'ALL' ||
      entry.type === selectedCategoryFilter;
    const matchesSearch =
      entry.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // Filter location/lot balances
  const filteredBalances = inventoryBalances.filter((bal) => {
    const item = itemsMap.get(bal.itemId);
    const matchesWh = selectedWarehouseFilter === 'ALL' || bal.warehouseId === selectedWarehouseFilter;
    const matchesSearch =
      (item?.code || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item?.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (bal.lotNumber || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesWh && matchesSearch;
  });

  // Filter movements
  const filteredMovements = stockMovements.filter((mov) => {
    return (
      mov.itemCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      mov.itemName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (mov.lotNumber || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      mov.referenceDocId.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  // Handle Adjustment Submit
  const handleAdjustmentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const item = itemsMap.get(adjItemId);
    if (!item) return;
    createStockAdjustment({
      itemId: adjItemId,
      warehouseId: adjWarehouseId,
      locationId: adjLocationId,
      quantity: adjQty,
      unit: item.baseUnit,
      reason: adjReason,
    });
    setAdjustmentModalOpen(false);
  };

  // Handle Transfer Submit
  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const fromLoc = locations.find((l) => l.warehouseId === trfFromWh) || locations[0];
    const toLoc = locations.find((l) => l.warehouseId === trfToWh) || locations[0];
    createStockTransfer({
      itemId: trfItemId,
      fromWarehouseId: trfFromWh,
      fromLocationId: fromLoc.id,
      toWarehouseId: trfToWh,
      toLocationId: toLoc.id,
      quantity: trfQty,
    });
    setTransferModalOpen(false);
  };

  // Stock card calculations
  const stockCardMovements = stockMovements.filter((m) => m.itemId === stockCardItemId);
  const stockCardItem = itemsMap.get(stockCardItemId);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Soap Factory Stock Balances &amp; Availability
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time visibility into physical, usable, reserved, quarantined, blocked, in-transit, and expired stock balances.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setTransferModalOpen(true)}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 flex items-center gap-1.5 shadow-2xs whitespace-nowrap"
          >
            <ArrowRightLeft className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">Location Transfer</span>
            <span className="sm:hidden">Transfer</span>
          </button>
          <button
            onClick={() => setAdjustmentModalOpen(true)}
            className="px-2.5 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1.5 shadow-2xs whitespace-nowrap"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Stock Adjustment</span>
            <span className="sm:hidden">Adjustment</span>
          </button>
          <button
            onClick={() => openGlobalExportModal({ reportType: 'inventory' })}
            className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 flex items-center gap-1.5 shadow-2xs whitespace-nowrap"
            title="Export inventory logs as PDF or Excel"
          >
            <Download className="w-3.5 h-3.5 text-blue-600" />
            <span>Export Stock Balances</span>
          </button>
        </div>
      </div>

      {/* 7-STATUS INVENTORY AVAILABILITY DASHBOARD BAR */}
      <div className="bg-gradient-to-r from-slate-900 to-blue-950 text-white rounded-xl p-4 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-white/10">
          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>Multi-Status Stock Availability Engine</span>
          </div>
          <div className="text-[11px] font-mono text-blue-200">
            Rule: Available = Physical On-Hand - Reserved - Quarantined - Blocked - Expired
          </div>
        </div>

        {(() => {
          const today = new Date().toISOString().split('T')[0];
          const totalOnHand = inventoryBalances.reduce((s, b) => s + b.onHand, 0);
          const totalReserved = inventoryBalances.reduce((s, b) => s + b.reserved, 0);
          const totalQuarantined = inventoryBalances.reduce((s, b) => s + b.quarantined, 0);
          const totalBlocked = inventoryBalances.reduce((s, b) => s + b.blocked, 0);
          const totalInTransit = inventoryBalances.reduce((s, b) => s + b.inTransit, 0);
          const totalExpired = inventoryBalances
            .filter((b) => b.expiryDate && b.expiryDate < today)
            .reduce((s, b) => s + b.onHand, 0);
          const totalAvailable = Math.max(
            0,
            totalOnHand - totalReserved - totalQuarantined - totalBlocked - totalExpired
          );

          return (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-center text-xs">
              <div className="bg-white/10 p-2.5 rounded-lg border border-white/10">
                <span className="text-[10px] text-slate-300 block">1. Physical On Hand</span>
                <span className="text-base font-bold text-white font-mono">{totalOnHand.toLocaleString()}</span>
              </div>
              <div className="bg-emerald-500/20 p-2.5 rounded-lg border border-emerald-400/40">
                <span className="text-[10px] text-emerald-300 block font-semibold">2. Usable Available</span>
                <span className="text-base font-bold text-emerald-300 font-mono">{totalAvailable.toLocaleString()}</span>
              </div>
              <div className="bg-white/10 p-2.5 rounded-lg border border-white/10">
                <span className="text-[10px] text-blue-300 block">3. Reserved (Orders)</span>
                <span className="text-base font-bold text-blue-300 font-mono">{totalReserved.toLocaleString()}</span>
              </div>
              <div className="bg-amber-500/20 p-2.5 rounded-lg border border-amber-400/30">
                <span className="text-[10px] text-amber-300 block">4. Quarantined (QC)</span>
                <span className="text-base font-bold text-amber-300 font-mono">{totalQuarantined.toLocaleString()}</span>
              </div>
              <div className="bg-white/10 p-2.5 rounded-lg border border-white/10">
                <span className="text-[10px] text-slate-300 block">5. Damaged / Blocked</span>
                <span className="text-base font-bold text-slate-300 font-mono">{totalBlocked.toLocaleString()}</span>
              </div>
              <div className="bg-white/10 p-2.5 rounded-lg border border-white/10">
                <span className="text-[10px] text-purple-300 block">6. In-Transit</span>
                <span className="text-base font-bold text-purple-300 font-mono">{totalInTransit.toLocaleString()}</span>
              </div>
              <div className="bg-rose-500/20 p-2.5 rounded-lg border border-rose-400/30">
                <span className="text-[10px] text-rose-300 block">7. Expired Stock</span>
                <span className="text-base font-bold text-rose-300 font-mono">{totalExpired.toLocaleString()}</span>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('items_summary')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'items_summary'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Boxes className="w-3.5 h-3.5" />
          All Items Stock Overview ({items.length})
        </button>
        <button
          onClick={() => setActiveTab('balances')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'balances'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Location & Lot Balances ({inventoryBalances.length})
        </button>
        <button
          onClick={() => setActiveTab('movements')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'movements'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Movement Ledger ({stockMovements.length})
        </button>
        <button
          onClick={() => setActiveTab('stock_card')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'stock_card'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Item Stock Card
        </button>
      </div>

      {/* TAB 1: ALL ITEMS STOCK OVERVIEW (Requested item 2) */}
      {activeTab === 'items_summary' && (
        <div className="space-y-4">
          {/* Search & Filter Bar */}
          <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500 font-medium mr-1">Category:</span>
              {[
                { id: 'ALL', label: 'All Items' },
                { id: 'raw_material', label: 'Raw Materials' },
                { id: 'packaging', label: 'Packaging' },
                { id: 'finished_good', label: 'Finished Goods' },
                { id: 'spare_part', label: 'Spare Parts' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategoryFilter(cat.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                    selectedCategoryFilter === cat.id
                      ? 'bg-blue-600 text-white font-semibold shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Search Filter */}
            <div className="relative min-w-[260px] flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by SKU, item name, category..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-hidden focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Items Inventory Table */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                  <tr>
                    <th className="py-2.5 px-3">SKU</th>
                    <th className="py-2.5 px-3">Name</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 text-right">Quantity on Hand</th>
                    <th className="py-2.5 px-3 text-center">Unit</th>
                    <th className="py-2.5 px-3 text-right">Reserved</th>
                    <th className="py-2.5 px-3 text-right">Quarantined</th>
                    <th className="py-2.5 px-3 text-right font-bold text-slate-900">Usable Available</th>
                    <th className="py-2.5 px-3 text-right">Std Cost (br)</th>
                    <th className="py-2.5 px-3 text-right">Total Valuation (br)</th>
                    <th className="py-2.5 px-3 text-center">Stock Health</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAggregatedItems.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="py-8 text-center text-slate-400">
                        No inventory items matching query "{searchQuery}".
                      </td>
                    </tr>
                  ) : (
                    filteredAggregatedItems.map((entry) => (
                      <tr key={entry.item.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600">
                          {entry.sku}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-slate-900">{entry.name}</div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{entry.category}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                          {entry.quantityOnHand.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-medium text-slate-700 bg-slate-50/50">
                          {entry.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-blue-600">
                          {entry.quantityReserved > 0 ? entry.quantityReserved.toLocaleString() : '0'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-amber-700">
                          {entry.quantityQuarantined > 0 ? entry.quantityQuarantined.toLocaleString() : '0'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 bg-emerald-50/30">
                          {entry.usableAvailable.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                          {entry.standardCost.toFixed(2)} br
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                          {entry.totalValuation.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} br
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {entry.isLowStock ? (
                            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              Low Stock
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700">
                              Adequate
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            onClick={() => {
                              setAdjItemId(entry.item.id);
                              setAdjustmentModalOpen(true);
                            }}
                            className="text-blue-600 hover:text-blue-800 font-medium"
                          >
                            Adjust &rarr;
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Balances by Lot & Location */}
      {activeTab === 'balances' && (
        <div className="space-y-4">
          <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500 font-medium">Warehouse:</span>
              <select
                value={selectedWarehouseFilter}
                onChange={(e) => setSelectedWarehouseFilter(e.target.value)}
                className="text-xs border border-slate-300 rounded px-2 py-1 bg-white text-slate-800 font-medium"
              >
                <option value="ALL">All Warehouses</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} - {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative min-w-[260px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search SKU, lot number, chemical name..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-hidden"
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                  <tr>
                    <th className="py-2.5 px-3">Item / SKU</th>
                    <th className="py-2.5 px-3">Warehouse &amp; Bin</th>
                    <th className="py-2.5 px-3">Batch / Lot #</th>
                    <th className="py-2.5 px-3 text-right">Physical On-Hand</th>
                    <th className="py-2.5 px-3 text-right">Committed Reserved</th>
                    <th className="py-2.5 px-3 text-right">QC Quarantine</th>
                    <th className="py-2.5 px-3 text-right">Blocked</th>
                    <th className="py-2.5 px-3 text-right">In-Transit</th>
                    <th className="py-2.5 px-3 text-right font-bold text-slate-900">Usable Available</th>
                    <th className="py-2.5 px-3">Expiry Date</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBalances.map((bal) => {
                    const item = itemsMap.get(bal.itemId);
                    const usableAvailable = Math.max(
                      0,
                      bal.onHand - bal.reserved - bal.quarantined - bal.blocked
                    );

                    return (
                      <tr key={bal.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3">
                          <div className="font-mono font-bold text-blue-600">{item?.code}</div>
                          <div className="text-slate-900 font-medium">{item?.name}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-slate-700">{bal.warehouseId}</span>
                          <span className="text-slate-400"> / </span>
                          <span className="font-mono text-slate-600">{bal.locationId}</span>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-700">
                          {bal.lotNumber || '—'}
                          {bal.supplierLotNumber && (
                            <div className="text-[10px] text-slate-400">
                              Sup: {bal.supplierLotNumber}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900">
                          {bal.onHand.toLocaleString()} {bal.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-blue-600">
                          {bal.reserved > 0 ? `${bal.reserved.toLocaleString()} ${bal.unit}` : '0'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-amber-700">
                          {bal.quarantined > 0 ? `${bal.quarantined.toLocaleString()} ${bal.unit}` : '0'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                          {bal.blocked > 0 ? `${bal.blocked.toLocaleString()} ${bal.unit}` : '0'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-purple-700">
                          {bal.inTransit > 0 ? `${bal.inTransit.toLocaleString()} ${bal.unit}` : '0'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 bg-emerald-50/30">
                          {usableAvailable.toLocaleString()} {bal.unit}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-500">
                          {bal.expiryDate || 'N/A'}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <StatusBadge status={bal.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Movement Ledger */}
      {activeTab === 'movements' && (
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                <tr>
                  <th className="py-2.5 px-3">Timestamp (UTC)</th>
                  <th className="py-2.5 px-3">Movement Type</th>
                  <th className="py-2.5 px-3">Item / SKU</th>
                  <th className="py-2.5 px-3">Warehouse & Bin</th>
                  <th className="py-2.5 px-3">Batch Lot</th>
                  <th className="py-2.5 px-3 text-right">Quantity</th>
                  <th className="py-2.5 px-3">Ref Document</th>
                  <th className="py-2.5 px-3">Operator / Actor</th>
                  <th className="py-2.5 px-3 text-right">Cost Impact (br)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMovements.map((mov) => {
                  const isPositive =
                    mov.movementType === 'goods_receipt' ||
                    mov.movementType === 'production_output' ||
                    mov.movementType === 'inventory_adjustment_pos';

                  return (
                    <tr key={mov.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-slate-500 text-[11px]">
                        {mov.timestamp.replace('T', ' ').slice(0, 16)}
                      </td>
                      <td className="py-2.5 px-3 capitalize font-medium text-slate-700">
                        {mov.movementType.replace(/_/g, ' ')}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-mono font-semibold text-blue-600">{mov.itemCode}</span>
                        <div className="text-slate-800">{mov.itemName}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {mov.warehouseId} / {mov.locationId}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">
                        {mov.lotNumber || '—'}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono font-bold ${
                          isPositive ? 'text-emerald-600' : 'text-slate-900'
                        }`}
                      >
                        {isPositive ? '+' : '-'}{mov.quantity.toLocaleString()} {mov.unit}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-blue-600">
                        {mov.referenceDocType}-{mov.referenceDocId}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{mov.actor}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-800">
                        {mov.totalCost.toFixed(2)} br
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Item Stock Card (PRD INV-013) */}
      {activeTab === 'stock_card' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs text-slate-500 font-semibold uppercase">Select Item for Auditable Stock Card:</span>
              <select
                value={stockCardItemId}
                onChange={(e) => setStockCardItemId(e.target.value)}
                className="mt-1 block text-sm border border-slate-300 rounded px-3 py-1.5 font-medium text-slate-800 bg-white"
              >
                {items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.code} — {i.name} ({i.category})
                  </option>
                ))}
              </select>
            </div>

            {stockCardItem && (
              <div className="text-xs space-y-1 font-mono text-slate-700 bg-slate-50 p-2.5 rounded border border-slate-200">
                <div>Standard Valuation Cost: <strong>{stockCardItem.standardCost.toFixed(2)} br / {stockCardItem.baseUnit}</strong></div>
                <div>Batch Tracking: <strong>{stockCardItem.batchTracking.toUpperCase()}</strong></div>
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
            <div className="p-3 bg-slate-50 border-b border-slate-200 font-semibold text-xs text-slate-800">
              Transaction Chronology & Running Physical Quantity
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Movement Type</th>
                    <th className="py-2 px-3">Document Reference</th>
                    <th className="py-2 px-3 text-right">Inflow (+)</th>
                    <th className="py-2 px-3 text-right">Outflow (-)</th>
                    <th className="py-2 px-3 text-right font-bold">Running Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stockCardMovements.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        No recorded movements in current session for this item.
                      </td>
                    </tr>
                  ) : (
                    stockCardMovements.map((m) => {
                      const isPositive =
                        m.movementType === 'goods_receipt' ||
                        m.movementType === 'production_output' ||
                        m.movementType === 'inventory_adjustment_pos';

                      return (
                        <tr key={m.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-mono text-slate-500">{m.timestamp.slice(0, 10)}</td>
                          <td className="py-2.5 px-3 capitalize text-slate-700">{m.movementType.replace(/_/g, ' ')}</td>
                          <td className="py-2.5 px-3 font-mono text-blue-600">{m.referenceDocId}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-emerald-600">
                            {isPositive ? `+${m.quantity} ${m.unit}` : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-rose-600">
                            {!isPositive ? `-${m.quantity} ${m.unit}` : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                            Reconciled & Recorded
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Post Stock Adjustment */}
      {adjustmentModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAdjustmentModalOpen(false);
          }}
        >
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-md w-full p-5 text-xs animate-in fade-in zoom-in-95 duration-100">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              Post Controlled Inventory Adjustment
            </h3>
            <form onSubmit={handleAdjustmentSubmit} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Item SKU</label>
                <select
                  value={adjItemId}
                  onChange={(e) => setAdjItemId(e.target.value)}
                  className="w-full border border-slate-300 rounded p-1.5"
                >
                  {items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.code} - {i.name} ({i.baseUnit})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Warehouse</label>
                <select
                  value={adjWarehouseId}
                  onChange={(e) => setAdjWarehouseId(e.target.value)}
                  className="w-full border border-slate-300 rounded p-1.5"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.code} - {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Adjustment Quantity (+ or -)</label>
                <input
                  type="number"
                  value={adjQty}
                  onChange={(e) => setAdjQty(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded p-1.5 font-mono"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mandatory Reason Code / Justification</label>
                <input
                  type="text"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  className="w-full border border-slate-300 rounded p-1.5"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAdjustmentModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium"
                >
                  Commit Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Transfer */}
      {transferModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTransferModalOpen(false);
          }}
        >
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-md w-full p-5 text-xs animate-in fade-in zoom-in-95 duration-100">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              Inter-Warehouse Stock Transfer
            </h3>
            <form onSubmit={handleTransferSubmit} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Item</label>
                <select
                  value={trfItemId}
                  onChange={(e) => setTrfItemId(e.target.value)}
                  className="w-full border border-slate-300 rounded p-1.5"
                >
                  {items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.code} - {i.name} ({i.baseUnit})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">From Warehouse</label>
                  <select
                    value={trfFromWh}
                    onChange={(e) => setTrfFromWh(e.target.value)}
                    className="w-full border border-slate-300 rounded p-1.5"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.code}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">To Warehouse</label>
                  <select
                    value={trfToWh}
                    onChange={(e) => setTrfToWh(e.target.value)}
                    className="w-full border border-slate-300 rounded p-1.5"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Transfer Quantity</label>
                <input
                  type="number"
                  min="1"
                  value={trfQty}
                  onChange={(e) => setTrfQty(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded p-1.5 font-mono"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setTransferModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium"
                >
                  Execute Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Stock Balances & Movements Ledger"
        data={filteredAggregatedItems}
        filename="inventory_stock_summary"
      />
    </div>
  );
};
