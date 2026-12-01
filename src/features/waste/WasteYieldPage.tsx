import React, { useState } from 'react';
import {
  Trash2,
  TrendingDown,
  RotateCcw,
  AlertTriangle,
  Layers,
  PieChart as PieIcon,
  Plus,
  Search,
  CheckCircle2,
  X,
  FileText,
  BarChart2,
  Filter,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { ScrapWasteRecord, ReworkOrder } from '../../types/erp';

export const WasteYieldPage: React.FC = () => {
  const {
    productionOrders,
    scrapRecords,
    reworkOrders,
    items,
    inventoryBalances,
    logScrapWasteRecord,
    createReworkOrder,
    updateReworkOrderStatus,
  } = useErp();

  const [activeTab, setActiveTab] = useState<'scrap' | 'rework' | 'pareto'>('scrap');
  const [searchTerm, setSearchTerm] = useState('');
  const [reasonFilter, setReasonFilter] = useState('ALL');

  // Modals
  const [isLogScrapModalOpen, setIsLogScrapModalOpen] = useState(false);
  const [isReworkModalOpen, setIsReworkModalOpen] = useState(false);
  const [completingReworkOrder, setCompletingReworkOrder] = useState<ReworkOrder | null>(null);
  const [goodYieldQty, setGoodYieldQty] = useState<number>(0);
  const [residualScrapQty, setResidualScrapQty] = useState<number>(0);

  // Scrap Form State
  const [selectedWoId, setSelectedWoId] = useState('');
  const [selectedItemId, setSelectedItemId] = useState(items[0]?.id || '');
  const [scrapLotNumber, setScrapLotNumber] = useState('');
  const [scrapQty, setScrapQty] = useState<number>(10);
  const [scrapUnit, setScrapUnit] = useState('kg');
  const [scrapReason, setScrapReason] = useState<ScrapWasteRecord['scrapReason']>('start_up_loss');
  const [actionTaken, setActionTaken] = useState<ScrapWasteRecord['actionTaken']>('disposed');
  const [scrapNotes, setScrapNotes] = useState('');

  // Rework Form State
  const [reworkLotNumber, setReworkLotNumber] = useState(
    inventoryBalances.find((b) => b.status === 'quarantined')?.lotNumber || 'LOT-REWORK-01'
  );
  const [reworkTargetItemId, setReworkTargetItemId] = useState(items[0]?.id || '');
  const [reworkQty, setReworkQty] = useState<number>(50);
  const [reworkProcedure, setReworkProcedure] = useState(
    'Granulate reject billets, blend with 3% virgin binder at 65°C, re-extrude.'
  );
  const [reworkAssignedTo, setReworkAssignedTo] = useState('Jack Higgins');

  const handleWoSelect = (woId: string) => {
    setSelectedWoId(woId);
    const wo = productionOrders.find((o) => o.id === woId);
    if (wo) {
      setSelectedItemId(wo.targetItemId);
      setScrapLotNumber(wo.assignedLotNumber || '');
      setScrapUnit(wo.targetUnit);
    }
  };

  const handleItemSelect = (itemId: string) => {
    setSelectedItemId(itemId);
    const item = items.find((i) => i.id === itemId);
    if (item) {
      setScrapUnit(item.baseUnit);
    }
  };

  const handleLogScrapSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const item = items.find((i) => i.id === selectedItemId);
    const wo = productionOrders.find((o) => o.id === selectedWoId);
    const unitCost = item?.standardCost || 50;
    const costImpact = scrapQty * unitCost;

    logScrapWasteRecord({
      date: new Date().toISOString().split('T')[0],
      productionOrderId: wo?.id,
      workOrderNumber: wo?.orderNumber,
      itemId: selectedItemId,
      itemCode: item?.code || selectedItemId,
      itemName: item?.name || 'Item',
      lotNumber: scrapLotNumber || undefined,
      quantity: scrapQty,
      unit: scrapUnit,
      scrapReason,
      costImpact,
      recordedBy: 'Liam Chen',
      actionTaken,
      notes: scrapNotes,
    });

    setIsLogScrapModalOpen(false);
    setScrapNotes('');
  };

  const handleCreateReworkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetItem = items.find((i) => i.id === reworkTargetItemId);

    createReworkOrder({
      originalLotNumber: reworkLotNumber,
      targetItemId: reworkTargetItemId,
      targetItemCode: targetItem?.code || reworkTargetItemId,
      targetItemName: targetItem?.name || 'Item',
      quantityToRework: reworkQty,
      unit: targetItem?.baseUnit || 'kg',
      reworkProcedure,
      assignedTo: reworkAssignedTo,
    });

    setIsReworkModalOpen(false);
    setActiveTab('rework');
  };

  const handleCompleteReworkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingReworkOrder) return;
    updateReworkOrderStatus(completingReworkOrder.id, 'completed', goodYieldQty, residualScrapQty);
    setCompletingReworkOrder(null);
  };

  // Dynamic Metrics Calculation
  const totalGoodProduced = productionOrders.reduce((sum, o) => sum + (o.actualGoodOutputQty || 0), 0);
  const totalScrapProduced = productionOrders.reduce((sum, o) => sum + (o.scrapQty || 0), 0) +
    scrapRecords.reduce((sum, s) => sum + s.quantity, 0);
  const plantYield = totalGoodProduced + totalScrapProduced > 0
    ? ((totalGoodProduced / (totalGoodProduced + totalScrapProduced)) * 100).toFixed(1)
    : '98.8';

  const totalScrapCost = scrapRecords.reduce((sum, r) => sum + r.costImpact, 0);
  const activeReworkOrders = reworkOrders.filter((r) => r.status === 'planned' || r.status === 'in_progress').length;

  // Pareto aggregation by reason code
  const reasonPareto = scrapRecords.reduce((acc, r) => {
    acc[r.scrapReason] = (acc[r.scrapReason] || 0) + r.costImpact;
    return acc;
  }, {} as Record<string, number>);

  const sortedPareto = Object.entries(reasonPareto).sort((a, b) => b[1] - a[1]);

  const filteredScrap = scrapRecords.filter((r) => {
    const matchesSearch =
      r.recordNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.itemName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.workOrderNumber && r.workOrderNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
      r.scrapReason.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesReason = reasonFilter === 'ALL' || r.scrapReason === reasonFilter;
    return matchesSearch && matchesReason;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Waste, Scrap, Rework & Yield Analysis
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Process loss reason codes, scrap write-offs, rework routing, and material recovery
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsReworkModalOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-600" />
            Schedule Rework
          </button>
          <button
            onClick={() => setIsLogScrapModalOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded flex items-center gap-1.5 shadow-2xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Log Scrap / Loss
          </button>
        </div>
      </div>

      {/* Yield Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs">
          <span className="text-slate-500 font-medium">Plant-Wide Yield</span>
          <div className="text-2xl font-bold text-emerald-700 mt-1 font-mono">{plantYield}%</div>
          <span className="text-slate-400 text-[11px]">Benchmark: 98.5% standard</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs">
          <span className="text-slate-500 font-medium">Recorded Scrap Loss</span>
          <div className="text-2xl font-bold text-slate-900 mt-1 font-mono">
            {scrapRecords.reduce((sum, r) => sum + r.quantity, 0).toFixed(1)} units
          </div>
          <span className="text-slate-400 text-[11px]">{scrapRecords.length} recorded incidents</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs">
          <span className="text-slate-500 font-medium">Active Rework Orders</span>
          <div className="text-2xl font-bold text-amber-600 mt-1 font-mono">{activeReworkOrders}</div>
          <span className="text-slate-400 text-[11px]">In recovery pipeline</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs">
          <span className="text-slate-500 font-medium">Scrap Financial Impact</span>
          <div className="text-2xl font-bold text-rose-700 mt-1 font-mono">
            {totalScrapCost.toFixed(2)} br
          </div>
          <span className="text-slate-400 text-[11px]">Direct write-offs absorbed</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2">
        <button
          onClick={() => setActiveTab('scrap')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'scrap'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Trash2 className="w-3.5 h-3.5" />
          Scrap & Loss Log ({scrapRecords.length})
        </button>
        <button
          onClick={() => setActiveTab('rework')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'rework'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Rework & Recovery Orders ({reworkOrders.length})
        </button>
        <button
          onClick={() => setActiveTab('pareto')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'pareto'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <BarChart2 className="w-3.5 h-3.5" />
          Root Cause Pareto Analysis
        </button>
      </div>

      {/* TAB 1: Scrap Log */}
      {activeTab === 'scrap' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2 justify-between items-center text-xs">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search scrap logs, items..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded text-xs focus:outline-none focus:border-blue-600 bg-white"
              />
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-slate-500 text-xs">Reason:</span>
              <select
                value={reasonFilter}
                onChange={(e) => setReasonFilter(e.target.value)}
                className="border border-slate-200 rounded px-2.5 py-1.5 text-xs bg-white text-slate-700 focus:outline-none focus:border-blue-600"
              >
                <option value="ALL">All Reasons</option>
                <option value="start_up_loss">Start-Up Loss</option>
                <option value="equipment_jam">Equipment Jam</option>
                <option value="off_spec">Off-Spec</option>
                <option value="contamination">Contamination</option>
                <option value="packaging_defect">Packaging Defect</option>
                <option value="cleaning_purge">Cleaning Purge</option>
              </select>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden text-xs">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Log #</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Work Order / Ref</th>
                  <th className="py-2.5 px-3">Material Item</th>
                  <th className="py-2.5 px-3">Reason Code</th>
                  <th className="py-2.5 px-3 text-right">Lost Quantity</th>
                  <th className="py-2.5 px-3 text-right">Cost Impact</th>
                  <th className="py-2.5 px-3">Action Taken</th>
                  <th className="py-2.5 px-3">Recorded By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredScrap.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-6 text-center text-slate-400">
                      No scrap records found matching the filter.
                    </td>
                  </tr>
                ) : (
                  filteredScrap.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{r.recordNumber}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-500">{r.date}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">{r.workOrderNumber || 'Inventory'}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{r.itemName}</td>
                      <td className="py-2.5 px-3 font-semibold text-rose-700 capitalize">
                        {r.scrapReason.replace(/_/g, ' ')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                        {r.quantity} {r.unit}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-700">
                        {r.costImpact.toFixed(2)} br
                      </td>
                      <td className="py-2.5 px-3 capitalize">
                        <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700">
                          {r.actionTaken.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{r.recordedBy}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Rework Orders */}
      {activeTab === 'rework' && (
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden text-xs">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="py-2.5 px-3">Rework Order #</th>
                <th className="py-2.5 px-3">Target Material</th>
                <th className="py-2.5 px-3 font-mono">Source Lot</th>
                <th className="py-2.5 px-3 text-right">Rework Qty</th>
                <th className="py-2.5 px-3">Procedure Instructions</th>
                <th className="py-2.5 px-3">Technician</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reworkOrders.map((rwk) => (
                <tr key={rwk.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{rwk.orderNumber}</td>
                  <td className="py-2.5 px-3 font-medium text-slate-900">{rwk.targetItemName}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-600">{rwk.originalLotNumber}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                    {rwk.quantityToRework} {rwk.unit}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 max-w-xs truncate" title={rwk.reworkProcedure}>
                    {rwk.reworkProcedure}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">{rwk.assignedTo}</td>
                  <td className="py-2.5 px-3 text-center">
                    <StatusBadge status={rwk.status} />
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {rwk.status !== 'completed' && rwk.status !== 'scrapped' ? (
                      <button
                        onClick={() => {
                          setCompletingReworkOrder(rwk);
                          setGoodYieldQty(rwk.quantityToRework * 0.95);
                          setResidualScrapQty(rwk.quantityToRework * 0.05);
                        }}
                        className="px-2 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded shadow-2xs"
                      >
                        Complete Rework
                      </button>
                    ) : (
                      <div className="font-mono text-[11px] text-emerald-700">
                        Yield: {rwk.goodYieldQty} {rwk.unit}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: Root Cause Pareto Analysis */}
      {activeTab === 'pareto' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Waste & Scrap Cost Pareto Breakdown</h3>
            <p className="text-slate-500">Distribution of financial loss by root-cause mechanism to target operational interventions</p>
          </div>

          <div className="space-y-3 pt-2">
            {sortedPareto.map(([reason, cost]) => {
              const percent = totalScrapCost > 0 ? Math.round((cost / totalScrapCost) * 100) : 0;
              return (
                <div key={reason} className="p-3 border border-slate-200 rounded-lg bg-slate-50 space-y-1.5">
                  <div className="flex justify-between items-center font-medium">
                    <span className="capitalize text-slate-900 font-bold">{reason.replace(/_/g, ' ')}</span>
                    <span className="font-mono font-bold text-rose-700">
                      {cost.toFixed(2)} br ({percent}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 h-2 rounded overflow-hidden">
                    <div className="bg-rose-600 h-full transition-all" style={{ width: `${percent}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL 1: Log Scrap */}
      {isLogScrapModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-rose-700 flex items-center gap-1.5">
                  <Trash2 className="w-4 h-4 text-rose-600" />
                  Log Scrap & Material Loss
                </h3>
                <p className="text-xs text-slate-500">Posts write-off ledger movement and updates work order yield</p>
              </div>
              <button onClick={() => setIsLogScrapModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLogScrapSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Production Work Order (Optional)</label>
                <select
                  value={selectedWoId}
                  onChange={(e) => handleWoSelect(e.target.value)}
                  className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-rose-600 bg-white"
                >
                  <option value="">-- General Inventory Scrap --</option>
                  {productionOrders.map((wo) => (
                    <option key={wo.id} value={wo.id}>
                      {wo.orderNumber} ({wo.targetItemName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Material Item</label>
                <select
                  value={selectedItemId}
                  onChange={(e) => handleItemSelect(e.target.value)}
                  className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-rose-600 bg-white"
                  required
                >
                  {items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.code} - {i.name} ({i.baseUnit})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Lost Quantity ({scrapUnit})</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={scrapQty}
                    onChange={(e) => setScrapQty(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-rose-600"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Lot Number (Optional)</label>
                  <input
                    type="text"
                    value={scrapLotNumber}
                    onChange={(e) => setScrapLotNumber(e.target.value)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-rose-600 font-mono"
                    placeholder="e.g. LOT-SLES-26081"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Scrap Reason Code</label>
                  <select
                    value={scrapReason}
                    onChange={(e) => setScrapReason(e.target.value as any)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-rose-600 bg-white"
                  >
                    <option value="start_up_loss">Start-Up Loss</option>
                    <option value="equipment_jam">Equipment Jam</option>
                    <option value="off_spec">Off-Spec</option>
                    <option value="contamination">Contamination</option>
                    <option value="packaging_defect">Packaging Defect</option>
                    <option value="cleaning_purge">Cleaning Purge</option>
                    <option value="operator_error">Operator Error</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Action Taken</label>
                  <select
                    value={actionTaken}
                    onChange={(e) => setActionTaken(e.target.value as any)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-rose-600 bg-white"
                  >
                    <option value="disposed">Disposed</option>
                    <option value="rework">Rework</option>
                    <option value="regrind_reslurry">Regrind / Reslurry</option>
                    <option value="salvage">Salvage</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Justification & Notes</label>
                <textarea
                  rows={2}
                  value={scrapNotes}
                  onChange={(e) => setScrapNotes(e.target.value)}
                  placeholder="Root-cause observation or engineering note..."
                  className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-rose-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsLogScrapModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded font-semibold shadow-2xs"
                >
                  Confirm Scrap Write-off
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Create Rework Order */}
      {isReworkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-amber-700 flex items-center gap-1.5">
                  <RotateCcw className="w-4 h-4 text-amber-600" />
                  Schedule Material Rework Order
                </h3>
                <p className="text-xs text-slate-500">Route rejected batch or cold scrap through reprocessing</p>
              </div>
              <button onClick={() => setIsReworkModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateReworkSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Material / Product</label>
                <select
                  value={reworkTargetItemId}
                  onChange={(e) => setReworkTargetItemId(e.target.value)}
                  className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-amber-600 bg-white"
                  required
                >
                  {items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.code} - {i.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Source Defective Lot #</label>
                  <input
                    type="text"
                    value={reworkLotNumber}
                    onChange={(e) => setReworkLotNumber(e.target.value)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-amber-600 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Quantity to Rework</label>
                  <input
                    type="number"
                    min="1"
                    value={reworkQty}
                    onChange={(e) => setReworkQty(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-amber-600"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Rework Procedure & Chemistry</label>
                <textarea
                  rows={3}
                  value={reworkProcedure}
                  onChange={(e) => setReworkProcedure(e.target.value)}
                  className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-amber-600"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Assigned Technician</label>
                <input
                  type="text"
                  value={reworkAssignedTo}
                  onChange={(e) => setReworkAssignedTo(e.target.value)}
                  className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-amber-600"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsReworkModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded font-semibold shadow-2xs"
                >
                  Create Rework Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Complete Rework Order */}
      {completingReworkOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Complete Rework Order
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  {completingReworkOrder.orderNumber} · {completingReworkOrder.targetItemName}
                </p>
              </div>
              <button onClick={() => setCompletingReworkOrder(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCompleteReworkSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Recovered Good Yield ({completingReworkOrder.unit})
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={goodYieldQty}
                    onChange={(e) => setGoodYieldQty(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-emerald-600"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Residual Scrap ({completingReworkOrder.unit})
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={residualScrapQty}
                    onChange={(e) => setResidualScrapQty(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-emerald-600"
                    required
                  />
                </div>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded text-slate-600 text-[11px]">
                Recovered material will be credited to inventory stock under a re-certified lot code. Residual scrap will be formally written off.
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setCompletingReworkOrder(null)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-semibold shadow-2xs"
                >
                  Finalize Rework
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
