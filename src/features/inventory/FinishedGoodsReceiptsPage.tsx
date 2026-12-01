import React, { useState } from 'react';
import {
  PackagePlus,
  Boxes,
  CheckCircle2,
  AlertTriangle,
  Search,
  Filter,
  Download,
  Warehouse,
  Layers,
  ArrowRight,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { openGlobalExportModal } from '../../utils/exportEvents';

export const FinishedGoodsReceiptsPage: React.FC = () => {
  const {
    productionOrders,
    inventoryBalances,
    stockMovements,
    itemsMap,
    warehouses,
    locations,
    recordProductionOutput,
    currentUser,
  } = useErp();

  const [searchTerm, setSearchTerm] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // FG Receipt Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string>(productionOrders[0]?.id || '');
  const [goodQty, setGoodQty] = useState(1000);
  const [rejectedQty, setRejectedQty] = useState(0);
  const [scrapQty, setScrapQty] = useState(0);

  // Active production orders eligible for receipt
  const eligibleOrders = productionOrders.filter(
    (o) => o.status !== 'draft' && o.status !== 'closed' && o.status !== 'cancelled'
  );

  // Finished goods stock balances (items in WH-FG-01 or finished_goods type)
  const fgBalances = inventoryBalances.filter((b) => {
    const it = itemsMap.get(b.itemId);
    return b.warehouseId === 'WH-FG-01' || it?.type === 'finished_good';
  });

  // Finished goods output movements
  const fgMovements = stockMovements.filter((m) => m.movementType === 'production_output');

  const filteredFgMovements = fgMovements.filter((m) => {
    return (
      m.itemCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.itemName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.referenceDocId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (m.lotNumber || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const handleReceiptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderId) return;

    const res = recordProductionOutput(selectedOrderId, goodQty, rejectedQty, scrapQty);
    if (res.success) {
      setFeedback({ type: 'success', text: res.message });
      setModalOpen(false);
    } else {
      setFeedback({ type: 'error', text: res.message });
    }
    setTimeout(() => setFeedback(null), 7000);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Finished-Goods Inventory Receipts
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Receive completed soap batches from production into Finished Goods Warehouse (WH-FG-01), assign finished batch lots, and update inventory balances.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              if (eligibleOrders.length > 0) {
                const target = eligibleOrders[0];
                setSelectedOrderId(target.id);
                setGoodQty(Math.max(1, target.plannedQuantity - target.actualGoodOutputQty));
              }
              setModalOpen(true);
            }}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md shadow-2xs flex items-center gap-1.5 transition-colors"
          >
            <PackagePlus className="w-3.5 h-3.5" />
            <span>Receive Finished Soap from Production</span>
          </button>
          <button
            onClick={() => openGlobalExportModal({ reportType: 'inventory' })}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md shadow-2xs flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export Finished Goods Log</span>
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

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-medium text-slate-500 block">Total FG Batches in Stock</span>
          <div className="text-xl font-bold text-slate-900 mt-1">{fgBalances.length} lots</div>
          <span className="text-[10px] text-emerald-600 font-medium">Located in WH-FG-01</span>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-medium text-slate-500 block">Total FG Units On Hand</span>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {fgBalances.reduce((sum, b) => sum + b.onHand, 0).toLocaleString()} pcs
          </div>
          <span className="text-[10px] text-slate-400">Bottles &amp; soap bars</span>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-medium text-slate-500 block">Reserved for Customer Orders</span>
          <div className="text-xl font-bold text-amber-700 mt-1">
            {fgBalances.reduce((sum, b) => sum + b.reserved, 0).toLocaleString()} pcs
          </div>
          <span className="text-[10px] text-amber-600">Committed to active sales dispatches</span>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-medium text-slate-500 block">Net Available Finished Soap</span>
          <div className="text-xl font-bold text-blue-700 mt-1">
            {fgBalances
              .reduce((sum, b) => sum + Math.max(0, b.onHand - b.reserved - b.quarantined - b.blocked), 0)
              .toLocaleString()} pcs
          </div>
          <span className="text-[10px] text-blue-600">Ready for dispatch</span>
        </div>
      </div>

      {/* Current FG Inventory Balances Grid */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            Current Finished Soap Warehouse Balances (WH-FG-01)
          </h3>
          <span className="text-xs text-slate-500 font-medium">
            Storage Location: Central Distribution Center
          </span>
        </div>

        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
              <tr>
                <th className="py-2.5 px-3">Finished Soap Product</th>
                <th className="py-2.5 px-3">Production Lot Assigned</th>
                <th className="py-2.5 px-3">Storage Bay</th>
                <th className="py-2.5 px-3 text-right">Physical On Hand</th>
                <th className="py-2.5 px-3 text-right">Reserved (Sales)</th>
                <th className="py-2.5 px-3 text-right">Net Available</th>
                <th className="py-2.5 px-3">Receipt Date</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {fgBalances.map((b) => {
                const it = itemsMap.get(b.itemId);
                const available = Math.max(0, b.onHand - b.reserved - b.quarantined - b.blocked);
                return (
                  <tr key={b.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{it?.name || b.itemId}</div>
                      <div className="text-[11px] font-mono text-slate-400">{it?.code || b.itemId}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-blue-700">
                      {b.lotNumber || 'N/A'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">
                      {b.locationId}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      {b.onHand.toLocaleString()} {b.unit}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-amber-700">
                      {b.reserved.toLocaleString()} {b.unit}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">
                      {available.toLocaleString()} {b.unit}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                      {b.receiptDate || '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={b.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Production Output Movements Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Finished Goods Receipt History from Manufacturing
            </h3>
            <p className="text-xs text-slate-500">
              Immutable movement log of finished soap output received into stock.
            </p>
          </div>

          <div className="relative min-w-[260px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search receipts by SKU, order, lot..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-hidden focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
              <tr>
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">Work Order</th>
                <th className="py-2.5 px-3">Finished Product</th>
                <th className="py-2.5 px-3 text-right">Received Good Output</th>
                <th className="py-2.5 px-3">Finished Lot Assigned</th>
                <th className="py-2.5 px-3">Warehouse Location</th>
                <th className="py-2.5 px-3">Receiving Supervisor</th>
                <th className="py-2.5 px-3 text-right">Batch Valuation</th>
                <th className="py-2.5 px-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredFgMovements.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-slate-400">
                    No finished goods receipts recorded.
                  </td>
                </tr>
              ) : (
                filteredFgMovements.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {new Date(m.timestamp).toLocaleDateString()} {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-blue-700 whitespace-nowrap">
                      {m.referenceDocId}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{m.itemName}</div>
                      <div className="text-[11px] font-mono text-slate-400">{m.itemCode}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                      +{m.quantity.toLocaleString()} {m.unit}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] font-bold text-slate-900 whitespace-nowrap">
                      {m.lotNumber || 'N/A'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px]">
                      {m.warehouseId} / {m.locationId}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                      {m.actor}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-800 whitespace-nowrap">
                      {m.totalCost.toLocaleString(undefined, { minimumFractionDigits: 2 })} br
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 max-w-xs truncate" title={m.notes}>
                      {m.notes || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* RECEIVE FINISHED GOODS MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg">
            <form onSubmit={handleReceiptSubmit} className="p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Receive Finished Goods from Production (Section 3.8)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Inward completed soap batches into FG warehouse with assigned lot number.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Source Work Order *
                </label>
                <select
                  value={selectedOrderId}
                  onChange={(e) => {
                    setSelectedOrderId(e.target.value);
                    const o = productionOrders.find((ord) => ord.id === e.target.value);
                    if (o) {
                      setGoodQty(Math.max(1, o.plannedQuantity - o.actualGoodOutputQty));
                    }
                  }}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                  required
                >
                  {eligibleOrders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} — {o.targetItemName} ({o.status.toUpperCase()}) [Planned: {o.plannedQuantity} {o.targetUnit}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Good Output Qty *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={goodQty}
                    onChange={(e) => setGoodQty(Number(e.target.value))}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 font-bold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Rejects (QMS Hold)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={rejectedQty}
                    onChange={(e) => setRejectedQty(Number(e.target.value))}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 text-amber-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Scrap / Purge Qty
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={scrapQty}
                    onChange={(e) => setScrapQty(Number(e.target.value))}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 text-rose-700"
                  />
                </div>
              </div>

              {/* Informational note on manufacturing integrity rule */}
              <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg text-xs text-blue-900 space-y-1">
                <span className="font-bold block">Manufacturing Integrity Protected:</span>
                <p className="text-[11px] text-blue-800 leading-relaxed">
                  The system will verify that all required raw materials (surfactants, alkalis, fragrances) and packaging items were issued to this work order prior to receiving finished goods.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 border border-slate-300 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded shadow-xs"
                >
                  Confirm Finished Goods Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
