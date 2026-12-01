import React, { useState } from 'react';
import {
  Factory,
  ArrowDownLeft,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Search,
  Filter,
  Download,
  Layers,
  Boxes,
  Plus,
  Info,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { openGlobalExportModal } from '../../utils/exportEvents';

export const ProductionIssuesReturnsPage: React.FC = () => {
  const {
    productionOrders,
    inventoryBalances,
    stockMovements,
    itemsMap,
    warehouses,
    locations,
    issueComponentMaterial,
    issueAllEligibleComponents,
    recordMaterialReturn,
    currentUser,
  } = useErp();

  const [selectedOrderId, setSelectedOrderId] = useState<string>(productionOrders[0]?.id || '');
  const [searchTerm, setSearchTerm] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Return Modal State
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [returnCompId, setReturnCompId] = useState('');
  const [returnQty, setReturnQty] = useState(10);
  const [returnWhId, setReturnWhId] = useState('WH-RM-01');
  const [returnLocId, setReturnLocId] = useState(locations[0]?.id || '');
  const [returnReason, setReturnReason] = useState('Excess unused raw material returned from mixing kettle.');

  // Single Issue Modal State
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueCompId, setIssueCompId] = useState('');
  const [issueBalanceId, setIssueBalanceId] = useState('');
  const [issueQty, setIssueQty] = useState(100);

  const selectedOrder = productionOrders.find((o) => o.id === selectedOrderId) || productionOrders[0];

  // Production movements from ledger
  const productionMovements = stockMovements.filter(
    (m) => m.movementType === 'production_issue' || m.movementType === 'production_return'
  );

  const filteredMovements = productionMovements.filter((m) => {
    return (
      m.itemCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.itemName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.referenceDocId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (m.lotNumber || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  // Handle single component issue
  const handleSingleIssueSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    const res = issueComponentMaterial({
      orderId: selectedOrder.id,
      componentId: issueCompId,
      inventoryBalanceId: issueBalanceId,
      quantityToIssue: Number(issueQty),
    });

    if (res.success) {
      setFeedback({ type: 'success', text: res.message });
      setIssueModalOpen(false);
    } else {
      setFeedback({ type: 'error', text: res.message });
    }
    setTimeout(() => setFeedback(null), 6000);
  };

  // Handle return submit
  const handleReturnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    const res = recordMaterialReturn({
      orderId: selectedOrder.id,
      componentId: returnCompId,
      quantityToReturn: Number(returnQty),
      warehouseId: returnWhId,
      locationId: returnLocId,
      reason: returnReason,
    });

    if (res.success) {
      setFeedback({ type: 'success', text: res.message });
      setReturnModalOpen(false);
    } else {
      setFeedback({ type: 'error', text: res.message });
    }
    setTimeout(() => setFeedback(null), 6000);
  };

  // Handle batch issue
  const handleBatchIssue = () => {
    if (!selectedOrder) return;
    const res = issueAllEligibleComponents(selectedOrder.id);
    if (res.success) {
      setFeedback({ type: 'success', text: res.message });
    } else {
      setFeedback({ type: 'error', text: res.message + (res.errors.length ? `: ${res.errors.join(', ')}` : '') });
    }
    setTimeout(() => setFeedback(null), 6000);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Production Material Issues &amp; Unused Returns
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Issue chemicals and packaging to soap manufacturing work orders, record unused material returns, and maintain net consumption integrity.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => openGlobalExportModal({ reportType: 'inventory' })}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md shadow-2xs flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export Material Movements</span>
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

      {/* Select Production Work Order */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-xs">
              WO
            </div>
            <div>
              <span className="text-[11px] font-medium text-slate-400 block">Select Work Order Reference:</span>
              <select
                value={selectedOrderId}
                onChange={(e) => setSelectedOrderId(e.target.value)}
                className="text-xs font-bold text-slate-900 border border-slate-300 rounded px-2.5 py-1 bg-white focus:ring-1 focus:ring-blue-500"
              >
                {productionOrders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber} — {o.targetItemName} ({o.status.toUpperCase()}) [{o.plannedQuantity} {o.targetUnit}]
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedOrder && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 mr-2">
                Order Status: <StatusBadge status={selectedOrder.status} />
              </span>
              {selectedOrder.status !== 'completed' && selectedOrder.status !== 'closed' && (
                <button
                  onClick={handleBatchIssue}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded shadow-2xs transition-colors flex items-center gap-1.5"
                >
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                  <span>Batch Issue All Components</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Selected Order Component Requirements Table */}
        {selectedOrder && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800">
                Component BOM Requirements &amp; Net Consumption for {selectedOrder.orderNumber}
              </h3>
              <span className="text-[11px] text-slate-500 font-mono">
                Formula: {selectedOrder.formulaId} (v{selectedOrder.formulaVersion})
              </span>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                  <tr>
                    <th className="py-2.5 px-3">Stage &amp; Component</th>
                    <th className="py-2.5 px-3 text-right">Planned (Theoretical)</th>
                    <th className="py-2.5 px-3 text-right">Reserved</th>
                    <th className="py-2.5 px-3 text-right">Issued Quantity</th>
                    <th className="py-2.5 px-3 text-right">Returned Unused</th>
                    <th className="py-2.5 px-3 text-right">Net Consumed</th>
                    <th className="py-2.5 px-3">Allocated Lots</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {selectedOrder.components.map((comp) => {
                    const netConsumed = Math.max(0, comp.issuedQty - (comp.returnedQty || 0));
                    const isFullyIssued = comp.issuedQty >= comp.theoreticalQty;

                    return (
                      <tr key={comp.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{comp.itemName}</div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {comp.itemCode} • {comp.stage}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-medium">
                          {comp.theoreticalQty.toLocaleString()} {comp.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-amber-700">
                          {(comp.reservedQty || 0).toLocaleString()} {comp.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                          {comp.issuedQty.toLocaleString()} {comp.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-700">
                          {(comp.returnedQty || 0).toLocaleString()} {comp.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-700">
                          {netConsumed.toLocaleString()} {comp.unit}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                          {comp.allocatedLotNumbers.length > 0
                            ? comp.allocatedLotNumbers.join(', ')
                            : 'None allocated'}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {!isFullyIssued && selectedOrder.status !== 'completed' && (
                              <button
                                onClick={() => {
                                  setIssueCompId(comp.id);
                                  const bal = inventoryBalances.find(
                                    (b) => b.itemId === comp.itemId && b.status === 'usable' && b.onHand > 0
                                  );
                                  if (bal) setIssueBalanceId(bal.id);
                                  setIssueQty(Math.max(1, comp.theoreticalQty - comp.issuedQty));
                                  setIssueModalOpen(true);
                                }}
                                className="px-2 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded border border-blue-200"
                              >
                                Issue Stock
                              </button>
                            )}

                            {comp.issuedQty > (comp.returnedQty || 0) && (
                              <button
                                onClick={() => {
                                  setReturnCompId(comp.id);
                                  setReturnQty(Math.max(1, comp.issuedQty - (comp.returnedQty || 0)));
                                  const item = itemsMap.get(comp.itemId);
                                  if (item?.type === 'packaging') {
                                    setReturnWhId('WH-PKG-01');
                                    const l = locations.find((loc) => loc.warehouseId === 'WH-PKG-01');
                                    if (l) setReturnLocId(l.id);
                                  } else {
                                    setReturnWhId('WH-RM-01');
                                    const l = locations.find((loc) => loc.warehouseId === 'WH-RM-01');
                                    if (l) setReturnLocId(l.id);
                                  }
                                  setReturnModalOpen(true);
                                }}
                                className="px-2 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded border border-emerald-200"
                              >
                                Return Unused
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Production Issue / Return Movements History */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs space-y-3 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Manufacturing Inventory Movement History
            </h3>
            <p className="text-xs text-slate-500">
              Complete audit ledger of raw-material issues, packaging issues, and unused material returns.
            </p>
          </div>

          <div className="relative min-w-[260px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by SKU, item, lot, or order..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-hidden focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
              <tr>
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Work Order</th>
                <th className="py-2.5 px-3">Item Name</th>
                <th className="py-2.5 px-3 text-right">Quantity</th>
                <th className="py-2.5 px-3">Lot Number</th>
                <th className="py-2.5 px-3">Warehouse / Location</th>
                <th className="py-2.5 px-3">Signatory Operator</th>
                <th className="py-2.5 px-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredMovements.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-slate-400">
                    No production issue or return movements recorded.
                  </td>
                </tr>
              ) : (
                filteredMovements.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {new Date(m.timestamp).toLocaleDateString()} {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                          m.movementType === 'production_issue'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {m.movementType === 'production_issue' ? 'Issue to Line' : 'Return to Warehouse'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-blue-700 whitespace-nowrap">
                      {m.referenceDocId}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{m.itemName}</div>
                      <div className="text-[11px] font-mono text-slate-400">{m.itemCode}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap">
                      <span className={m.movementType === 'production_issue' ? 'text-amber-800' : 'text-emerald-800'}>
                        {m.movementType === 'production_issue' ? '-' : '+'}{m.quantity.toLocaleString()} {m.unit}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-800 whitespace-nowrap">
                      {m.lotNumber || 'N/A'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px]">
                      {m.warehouseId} / {m.locationId}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                      {m.actor}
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

      {/* SINGLE COMPONENT ISSUE MODAL */}
      {issueModalOpen && selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md">
            <form onSubmit={handleSingleIssueSubmit} className="p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900">
                  Issue Material Lot to {selectedOrder.orderNumber}
                </h3>
                <button
                  type="button"
                  onClick={() => setIssueModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Usable Inventory Lot *
                </label>
                <select
                  value={issueBalanceId}
                  onChange={(e) => setIssueBalanceId(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                  required
                >
                  {inventoryBalances
                    .filter(
                      (b) =>
                        b.itemId === (selectedOrder.components.find((c) => c.id === issueCompId)?.itemId || '') &&
                        b.status === 'usable' &&
                        b.onHand > 0
                    )
                    .map((bal) => (
                      <option key={bal.id} value={bal.id}>
                        Lot: {bal.lotNumber || bal.id} — On Hand: {bal.onHand} {bal.unit} ({bal.warehouseId})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Quantity to Issue *
                </label>
                <input
                  type="number"
                  min="0.1"
                  step="any"
                  value={issueQty}
                  onChange={(e) => setIssueQty(Number(e.target.value))}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIssueModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 border border-slate-300 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded shadow-xs"
                >
                  Confirm Material Issue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UNUSED MATERIAL RETURN MODAL */}
      {returnModalOpen && selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md">
            <form onSubmit={handleReturnSubmit} className="p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Record Unused Material Return (Section 3.7)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Return surplus raw chemicals or packaging from {selectedOrder.orderNumber} back to warehouse.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReturnModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Quantity to Return to Warehouse *
                </label>
                <input
                  type="number"
                  min="0.1"
                  step="any"
                  value={returnQty}
                  onChange={(e) => setReturnQty(Number(e.target.value))}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 font-bold"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Destination Warehouse *
                  </label>
                  <select
                    value={returnWhId}
                    onChange={(e) => {
                      setReturnWhId(e.target.value);
                      const loc = locations.find((l) => l.warehouseId === e.target.value);
                      if (loc) setReturnLocId(loc.id);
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
                    Storage Location / Bay *
                  </label>
                  <select
                    value={returnLocId}
                    onChange={(e) => setReturnLocId(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                    required
                  >
                    {locations
                      .filter((l) => l.warehouseId === returnWhId)
                      .map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.code} ({loc.zone})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Return Reason *
                </label>
                <input
                  type="text"
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setReturnModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 border border-slate-300 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded shadow-xs"
                >
                  Post Return to Warehouse
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
