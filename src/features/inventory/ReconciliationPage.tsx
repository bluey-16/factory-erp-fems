import React, { useState } from 'react';
import {
  RotateCcw,
  PlusCircle,
  MinusCircle,
  FileCheck,
  CheckCircle2,
  AlertTriangle,
  Search,
  Filter,
  Download,
  ShieldCheck,
  History,
  Building2,
  Calculator,
  RefreshCw,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { openGlobalExportModal } from '../../utils/exportEvents';

export const ReconciliationPage: React.FC = () => {
  const {
    items,
    itemsMap,
    warehouses,
    locations,
    inventoryBalances,
    stockMovements,
    cycleCounts,
    createStockAdjustment,
    reverseStockMovement,
    postCycleCountVariance,
    currentUser,
  } = useErp();

  const [activeTab, setActiveTab] = useState<'adjustments' | 'cycle_count' | 'reversals'>('adjustments');
  const [searchTerm, setSearchTerm] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Adjustment Modal
  const [adjustmentModalOpen, setAdjustmentModalOpen] = useState(false);
  const [adjItemId, setAdjItemId] = useState(items[0]?.id || '');
  const [adjWhId, setAdjWhId] = useState(warehouses[0]?.id || '');
  const [adjLocId, setAdjLocId] = useState(locations[0]?.id || '');
  const [adjLot, setAdjLot] = useState('ADJ-COUNT-2026');
  const [adjQty, setAdjQty] = useState(50);
  const [adjIsNegative, setAdjIsNegative] = useState(false);
  const [adjReason, setAdjReason] = useState('Routine cycle count physical variance reconciliation');

  // Cycle Count Form
  const [ccWhId, setCcWhId] = useState(warehouses[0]?.id || '');
  const [ccLocId, setCcLocId] = useState(locations[0]?.id || '');
  const [ccItemId, setCcItemId] = useState(items[0]?.id || '');
  const [ccCountedQty, setCcCountedQty] = useState(100);
  const [ccReasonCode, setCcReasonCode] = useState('physical_count_discrepancy');

  // Reversal Modal
  const [reversalModalOpen, setReversalModalOpen] = useState(false);
  const [reversalTargetMovId, setReversalTargetMovId] = useState('');
  const [reversalReason, setReversalReason] = useState('Clerical entry error on previous adjustment');

  // Movements related to adjustments & reversals
  const adjustmentMovements = stockMovements.filter(
    (m) =>
      m.movementType === 'inventory_adjustment_pos' ||
      m.movementType === 'inventory_adjustment_neg' ||
      m.movementType === 'reversal'
  );

  const filteredMovements = adjustmentMovements.filter((m) => {
    return (
      m.itemCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.itemName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.referenceDocId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (m.notes || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const handleAdjustmentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const it = itemsMap.get(adjItemId);
      if (!it) throw new Error('Item not found');

      const finalQty = adjIsNegative ? -Math.abs(Number(adjQty)) : Math.abs(Number(adjQty));

      createStockAdjustment({
        itemId: adjItemId,
        warehouseId: adjWhId,
        locationId: adjLocId,
        quantity: finalQty,
        unit: it.baseUnit,
        reason: adjReason,
        lotNumber: adjLot || undefined,
      });

      setFeedback({
        type: 'success',
        text: `Successfully posted ${finalQty > 0 ? '+' : ''}${finalQty} ${it.baseUnit} adjustment for ${it.name}.`,
      });
      setAdjustmentModalOpen(false);
      setTimeout(() => setFeedback(null), 6000);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to post adjustment.' });
    }
  };

  const handleCycleCountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const it = itemsMap.get(ccItemId);
      if (!it) throw new Error('Item not found');

      const res = postCycleCountVariance({
        warehouseId: ccWhId,
        locationId: ccLocId,
        items: [
          {
            itemId: ccItemId,
            countedQty: Number(ccCountedQty),
            reasonCode: ccReasonCode,
          },
        ],
      });

      setFeedback({
        type: 'success',
        text: `Cycle count ${res.countNumber} reconciled and posted to stock ledger.`,
      });
      setTimeout(() => setFeedback(null), 6000);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Cycle count failed.' });
    }
  };

  const handleReversalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = reverseStockMovement(reversalTargetMovId, reversalReason);
    if (res.success) {
      setFeedback({ type: 'success', text: res.message });
      setReversalModalOpen(false);
    } else {
      setFeedback({ type: 'error', text: res.message });
    }
    setTimeout(() => setFeedback(null), 6000);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Inventory Adjustments &amp; Stocktake Reconciliation
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Controlled balance corrections, physical cycle count comparison, reason codes, authorized sign-offs, and traceable transaction reversals.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setAdjustmentModalOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md shadow-2xs flex items-center gap-1.5 transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Post Stock Adjustment</span>
          </button>
          <button
            onClick={() => openGlobalExportModal({ reportType: 'inventory' })}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md shadow-2xs flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export Reconciliation Log</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('adjustments')}
          className={`pb-2.5 px-3.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'adjustments'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Adjustment &amp; Reversal History ({adjustmentMovements.length})
        </button>
        <button
          onClick={() => setActiveTab('cycle_count')}
          className={`pb-2.5 px-3.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'cycle_count'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Calculator className="w-3.5 h-3.5" />
          Stocktake Count Reconciliation ({cycleCounts.length})
        </button>
      </div>

      {/* TAB 1: ADJUSTMENT & REVERSAL MOVEMENTS */}
      {activeTab === 'adjustments' && (
        <div className="space-y-4">
          <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="relative min-w-[280px] flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search adjustments by SKU, item, ref, reason..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-hidden focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div className="text-xs text-slate-500">
              Traceable adjustments: <span className="font-bold text-slate-900">{filteredMovements.length}</span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                <tr>
                  <th className="py-2.5 px-3">Date &amp; Time</th>
                  <th className="py-2.5 px-3">Ref ID</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Item Name</th>
                  <th className="py-2.5 px-3 text-right">Adjustment Qty</th>
                  <th className="py-2.5 px-3">Warehouse / Loc</th>
                  <th className="py-2.5 px-3">Authorized By</th>
                  <th className="py-2.5 px-3">Reason &amp; Audit Trail</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredMovements.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-6 text-center text-slate-400">
                      No stock adjustments or reversals recorded.
                    </td>
                  </tr>
                ) : (
                  filteredMovements.map((m) => {
                    const isReversed = stockMovements.some((other) => other.reversalOfMovementId === m.id);
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {new Date(m.timestamp).toLocaleDateString()} {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-700 whitespace-nowrap">
                          {m.referenceDocId}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                              m.movementType === 'inventory_adjustment_pos'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : m.movementType === 'inventory_adjustment_neg'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-purple-50 text-purple-800 border-purple-200'
                            }`}
                          >
                            {m.movementType === 'inventory_adjustment_pos'
                              ? '+ Positive Adjustment'
                              : m.movementType === 'inventory_adjustment_neg'
                              ? '- Negative Adjustment'
                              : 'Traceable Reversal'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{m.itemName}</div>
                          <div className="text-[11px] font-mono text-slate-400">{m.itemCode}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap">
                          <span
                            className={
                              m.quantity > 0
                                ? 'text-emerald-700'
                                : m.quantity < 0
                                ? 'text-rose-700'
                                : 'text-slate-700'
                            }
                          >
                            {m.quantity > 0 ? '+' : ''}{m.quantity.toLocaleString()} {m.unit}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">
                          {m.warehouseId} / {m.locationId}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                          {m.actor}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 max-w-xs truncate" title={m.notes}>
                          {m.notes || '—'}
                          {isReversed && (
                            <span className="ml-2 px-1.5 py-0.2 bg-purple-100 text-purple-800 font-mono text-[10px] rounded">
                              REVERSED
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {m.movementType !== 'reversal' && !isReversed && (
                            <button
                              onClick={() => {
                                setReversalTargetMovId(m.id);
                                setReversalReason(`Correction for transaction ${m.referenceDocId}`);
                                setReversalModalOpen(true);
                              }}
                              className="px-2 py-0.5 text-[11px] font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded"
                              title="Post offsetting correction without deleting history"
                            >
                              Traceable Reversal
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: STOCKTAKE COUNT RECONCILIATION */}
      {activeTab === 'cycle_count' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Form */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                Perform Physical Count Reconciliation
              </h3>
              <p className="text-xs text-slate-500">
                Compare physical stock count against system on-hand balances. Any variance is automatically calculated and posted with audit trail.
              </p>
            </div>

            <form onSubmit={handleCycleCountSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Item to Count *
                </label>
                <select
                  value={ccItemId}
                  onChange={(e) => {
                    setCcItemId(e.target.value);
                    const bal = inventoryBalances.find(
                      (b) => b.itemId === e.target.value && b.warehouseId === ccWhId
                    );
                    if (bal) setCcCountedQty(bal.onHand);
                  }}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                  required
                >
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      [{it.code}] {it.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Warehouse *
                  </label>
                  <select
                    value={ccWhId}
                    onChange={(e) => setCcWhId(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                    required
                  >
                    {warehouses.map((wh) => (
                      <option key={wh.id} value={wh.id}>
                        {wh.name} ({wh.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Location Bay *
                  </label>
                  <select
                    value={ccLocId}
                    onChange={(e) => setCcLocId(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                    required
                  >
                    {locations
                      .filter((l) => l.warehouseId === ccWhId)
                      .map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.code} ({loc.zone})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* System on hand vs counted */}
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-2">
                {(() => {
                  const bal = inventoryBalances.find(
                    (b) => b.itemId === ccItemId && b.warehouseId === ccWhId
                  );
                  const systemQty = bal ? bal.onHand : 0;
                  const variance = ccCountedQty - systemQty;
                  const it = itemsMap.get(ccItemId);
                  const varianceCost = variance * (it?.standardCost || 1);

                  return (
                    <>
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-500">System Recorded On-Hand:</span>
                        <span className="font-mono font-bold text-slate-900">
                          {systemQty.toLocaleString()} {it?.baseUnit || 'kg'}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-500">Calculated Variance:</span>
                        <span
                          className={`font-mono font-bold ${
                            variance > 0
                              ? 'text-emerald-700'
                              : variance < 0
                              ? 'text-rose-700'
                              : 'text-slate-600'
                          }`}
                        >
                          {variance > 0 ? '+' : ''}{variance.toLocaleString()} {it?.baseUnit || 'kg'} ({varianceCost.toFixed(2)} br)
                        </span>
                      </div>
                    </>
                  );
                })()}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Physical Count Quantity *
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={ccCountedQty}
                  onChange={(e) => setCcCountedQty(Number(e.target.value))}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 font-bold text-slate-900"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Variance Reason Code *
                </label>
                <select
                  value={ccReasonCode}
                  onChange={(e) => setCcReasonCode(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                >
                  <option value="routine_cycle_count">Routine Cycle Count Verification</option>
                  <option value="spillage_leakage">Chemical Spillage / Tank Leakage</option>
                  <option value="packaging_damage">Crushed Cartons / Broken Closures</option>
                  <option value="shelf_life_expiry">Expired Active Ingredient Disposal</option>
                  <option value="qa_sample_draw">QA Laboratory Sampling Retention</option>
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded shadow-xs transition-colors"
              >
                Submit &amp; Reconcile Count
              </button>
            </form>
          </div>

          {/* Cycle count records history */}
          <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Completed Cycle Count Records ({cycleCounts.length})
            </h3>
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                  <tr>
                    <th className="py-2.5 px-3">Count Ref</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Warehouse</th>
                    <th className="py-2.5 px-3">Item Counted</th>
                    <th className="py-2.5 px-3 text-right">System Qty</th>
                    <th className="py-2.5 px-3 text-right">Counted Qty</th>
                    <th className="py-2.5 px-3 text-right">Variance</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {cycleCounts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-slate-400">
                        No cycle count reconciliation records yet.
                      </td>
                    </tr>
                  ) : (
                    cycleCounts.map((cc) => (
                      <tr key={cc.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-700 whitespace-nowrap">
                          {cc.countNumber}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {cc.countDate}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">
                          {cc.warehouseId}
                        </td>
                        <td className="py-2.5 px-3">
                          {cc.items.map((it) => (
                            <div key={it.itemId} className="font-semibold text-slate-900">
                              {it.itemName}
                            </div>
                          ))}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {cc.items[0]?.systemOnHand.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                          {cc.items[0]?.countedOnHand.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">
                          <span
                            className={
                              (cc.items[0]?.varianceQty || 0) > 0
                                ? 'text-emerald-700'
                                : (cc.items[0]?.varianceQty || 0) < 0
                                ? 'text-rose-700'
                                : 'text-slate-600'
                            }
                          >
                            {(cc.items[0]?.varianceQty || 0) > 0 ? '+' : ''}
                            {cc.items[0]?.varianceQty.toLocaleString()} {cc.items[0]?.unit}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <StatusBadge status={cc.status} />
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

      {/* POST ADJUSTMENT MODAL */}
      {adjustmentModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg">
            <form onSubmit={handleAdjustmentSubmit} className="p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Post Inventory Adjustment (Section 3.6)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Direct positive or negative stock adjustment with documented reason and audit trail.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAdjustmentModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Item to Adjust *
                </label>
                <select
                  value={adjItemId}
                  onChange={(e) => setAdjItemId(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                  required
                >
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      [{it.code}] {it.name} ({it.type})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Warehouse *
                  </label>
                  <select
                    value={adjWhId}
                    onChange={(e) => {
                      setAdjWhId(e.target.value);
                      const loc = locations.find((l) => l.warehouseId === e.target.value);
                      if (loc) setAdjLocId(loc.id);
                    }}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                    required
                  >
                    {warehouses.map((wh) => (
                      <option key={wh.id} value={wh.id}>
                        {wh.name} ({wh.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Location Bay *
                  </label>
                  <select
                    value={adjLocId}
                    onChange={(e) => setAdjLocId(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                    required
                  >
                    {locations
                      .filter((l) => l.warehouseId === adjWhId)
                      .map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.code} ({loc.zone})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* Adjustment Direction Toggle */}
              <div className="flex items-center gap-4 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                <span className="text-xs font-bold text-slate-700">Direction:</span>
                <label className="flex items-center gap-1.5 text-xs text-emerald-800 font-semibold cursor-pointer">
                  <input
                    type="radio"
                    name="adjDir"
                    checked={!adjIsNegative}
                    onChange={() => setAdjIsNegative(false)}
                    className="text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>+ Positive (Add Stock)</span>
                </label>
                <label className="flex items-center gap-1.5 text-xs text-rose-800 font-semibold cursor-pointer">
                  <input
                    type="radio"
                    name="adjDir"
                    checked={adjIsNegative}
                    onChange={() => setAdjIsNegative(true)}
                    className="text-rose-600 focus:ring-rose-500"
                  />
                  <span>- Negative (Deduct Stock)</span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Adjustment Quantity ({itemsMap.get(adjItemId)?.baseUnit || 'kg'}) *
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    step="any"
                    value={adjQty}
                    onChange={(e) => setAdjQty(Number(e.target.value))}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Lot / Batch Number
                  </label>
                  <input
                    type="text"
                    value={adjLot}
                    onChange={(e) => setAdjLot(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason for Adjustment *
                </label>
                <input
                  type="text"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setAdjustmentModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 border border-slate-300 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded shadow-xs"
                >
                  Post Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TRACEABLE REVERSAL MODAL (Section 3.6 & 4.2) */}
      {reversalModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md">
            <form onSubmit={handleReversalSubmit} className="p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Traceable Transaction Reversal (Section 3.6)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Offsetting correction without silently deleting history.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReversalModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>

              <div>
                <span className="text-xs text-slate-500 block">Target Movement ID:</span>
                <span className="font-mono font-bold text-slate-900 text-xs">{reversalTargetMovId}</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason for Reversal *
                </label>
                <input
                  type="text"
                  value={reversalReason}
                  onChange={(e) => setReversalReason(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setReversalModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 border border-slate-300 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded shadow-xs"
                >
                  Execute Reversal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
