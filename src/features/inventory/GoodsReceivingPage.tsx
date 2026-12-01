import React, { useState } from 'react';
import {
  ShoppingBag,
  PlusCircle,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Search,
  Filter,
  Download,
  AlertTriangle,
  Building2,
  Layers,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { openGlobalExportModal } from '../../utils/exportEvents';

export const GoodsReceivingPage: React.FC = () => {
  const {
    items,
    itemsMap,
    warehouses,
    locations,
    suppliers,
    purchaseOrders,
    stockMovements,
    recordGoodsReceipt,
    currentUser,
  } = useErp();

  // Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSupplierFilter, setSelectedSupplierFilter] = useState('ALL');

  // Modal state
  const [receiveModalOpen, setReceiveModalOpen] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form State
  const [selectedItemId, setSelectedItemId] = useState(items[0]?.id || '');
  const [receivedQty, setReceivedQty] = useState(1000);
  const [receivingWarehouseId, setReceivingWarehouseId] = useState('WH-RM-01');
  const [receivingLocationId, setReceivingLocationId] = useState(locations[0]?.id || '');
  const [selectedPoNumber, setSelectedPoNumber] = useState('');
  const [selectedSupplierId, setSelectedSupplierId] = useState(suppliers[0]?.id || '');
  const [customLotNumber, setCustomLotNumber] = useState(`LOT-INW-${Date.now().toString().slice(-6)}`);
  const [supplierLotNumber, setSupplierLotNumber] = useState('SUP-LOT-2026-X1');
  const [expiryDate, setExpiryDate] = useState(new Date(Date.now() + 86400000 * 365).toISOString().split('T')[0]);
  const [requiresQcInspection, setRequiresQcInspection] = useState(false);
  const [notes, setNotes] = useState('Incoming truck delivery verified at weighbridge.');

  // Auto-set warehouse when item changes
  const handleItemSelect = (itemId: string) => {
    setSelectedItemId(itemId);
    const item = itemsMap.get(itemId);
    if (item?.type === 'packaging') {
      setReceivingWarehouseId('WH-PKG-01');
      const pkgLoc = locations.find((l) => l.warehouseId === 'WH-PKG-01');
      if (pkgLoc) setReceivingLocationId(pkgLoc.id);
    } else if (item?.type === 'raw_material') {
      setReceivingWarehouseId('WH-RM-01');
      const rmLoc = locations.find((l) => l.warehouseId === 'WH-RM-01');
      if (rmLoc) setReceivingLocationId(rmLoc.id);
    }
  };

  // Available locations in chosen warehouse
  const availableLocations = locations.filter((l) => l.warehouseId === receivingWarehouseId);

  // Goods receipt movements from ledger
  const receiptMovements = stockMovements.filter((m) => m.movementType === 'goods_receipt');

  const filteredReceipts = receiptMovements.filter((m) => {
    const matchesSearch =
      m.itemCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.itemName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (m.lotNumber || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.referenceDocId.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  const handleReceiveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const selectedItem = itemsMap.get(selectedItemId);
      if (!selectedItem) throw new Error('Item not found.');

      const supplier = suppliers.find((s) => s.id === selectedSupplierId);

      const res = recordGoodsReceipt({
        itemId: selectedItemId,
        quantity: Number(receivedQty),
        unit: selectedItem.baseUnit,
        warehouseId: receivingWarehouseId,
        locationId: receivingLocationId,
        supplierId: selectedSupplierId,
        supplierName: supplier?.name,
        poNumber: selectedPoNumber || undefined,
        lotNumber: customLotNumber,
        supplierLotNumber,
        expiryDate,
        requiresQcInspection,
        notes,
      });

      setFeedbackMsg({ type: 'success', text: res.message });
      setReceiveModalOpen(false);
      // Reset form lot
      setCustomLotNumber(`LOT-INW-${Date.now().toString().slice(-6)}`);
      setTimeout(() => setFeedbackMsg(null), 6000);
    } catch (err: any) {
      setFeedbackMsg({ type: 'error', text: err.message || 'Failed to record receipt.' });
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Goods Receiving &amp; Inwarding
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Record incoming chemicals, packaging materials, and consumables with supplier reference, batch/lot tracking, and optional QC quarantine hold.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setReceiveModalOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md shadow-2xs flex items-center gap-1.5 transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Record Goods Receipt (GRN)</span>
          </button>
          <button
            onClick={() => openGlobalExportModal({ reportType: 'inventory' })}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md shadow-2xs flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export Receiving Log</span>
          </button>
        </div>
      </div>

      {feedbackMsg && (
        <div
          className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 border ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {feedbackMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{feedbackMsg.text}</span>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-medium text-slate-500 block">Total Receipts Recorded</span>
          <div className="text-xl font-bold text-slate-900 mt-1">{receiptMovements.length}</div>
          <span className="text-[10px] text-emerald-600 font-medium">All posted to stock movement ledger</span>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-medium text-slate-500 block">Total Quantity Inwarded</span>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {receiptMovements.reduce((sum, m) => sum + m.quantity, 0).toLocaleString()} units
          </div>
          <span className="text-[10px] text-slate-400">Chemicals, packaging &amp; consumables</span>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-medium text-slate-500 block">Total Inward Valuation</span>
          <div className="text-xl font-bold text-blue-700 mt-1">
            {receiptMovements.reduce((sum, m) => sum + m.totalCost, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} br
          </div>
          <span className="text-[10px] text-slate-400">Standard inventory valuation</span>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-medium text-slate-500 block">Active Suppliers Linked</span>
          <div className="text-xl font-bold text-slate-900 mt-1">{suppliers.length}</div>
          <span className="text-[10px] text-slate-500">Apex, PackTech, Nordic Oleo, etc.</span>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="relative min-w-[280px] flex-1 sm:flex-initial">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search receipts by SKU, item, lot number, PO/GRN..."
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-hidden focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div className="text-xs text-slate-500">
          Showing <span className="font-semibold text-slate-900">{filteredReceipts.length}</span> goods receipt movements
        </div>
      </div>

      {/* Receipts Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
              <tr>
                <th className="py-2.5 px-3">Date &amp; Time</th>
                <th className="py-2.5 px-3">Reference (PO / GRN)</th>
                <th className="py-2.5 px-3">Item Received</th>
                <th className="py-2.5 px-3 text-right">Delivered Quantity</th>
                <th className="py-2.5 px-3">Batch / Lot</th>
                <th className="py-2.5 px-3">Receiving Location</th>
                <th className="py-2.5 px-3">Receiving Officer</th>
                <th className="py-2.5 px-3 text-right">Total Cost</th>
                <th className="py-2.5 px-3">Transaction Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredReceipts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    No goods receipt records found matching search.
                  </td>
                </tr>
              ) : (
                filteredReceipts.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px] text-slate-500">
                      {new Date(m.timestamp).toLocaleDateString()} {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-blue-700 whitespace-nowrap">
                      {m.referenceDocId}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{m.itemName}</div>
                      <div className="text-[11px] font-mono text-slate-400">{m.itemCode}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                      +{m.quantity.toLocaleString()} {m.unit}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-800 whitespace-nowrap">
                      {m.lotNumber || 'N/A'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="font-mono text-slate-700">{m.warehouseId}</span>
                      <span className="text-slate-400 text-[11px] ml-1">/ {m.locationId}</span>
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

      {/* RECORD GOODS RECEIPT MODAL */}
      {receiveModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <form onSubmit={handleReceiveSubmit} className="p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Record Incoming Goods Receipt (Section 3.3)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Capture incoming shipments, record lot details, and post directly to the stock ledger.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiveModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 p-1 rounded"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Item Selection */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Received Item *
                  </label>
                  <select
                    value={selectedItemId}
                    onChange={(e) => handleItemSelect(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white focus:ring-1 focus:ring-blue-500"
                    required
                  >
                    {items.map((it) => (
                      <option key={it.id} value={it.id}>
                        [{it.code}] {it.name} ({it.type.replace(/_/g, ' ')}) — Standard: {it.standardCost} br/{it.baseUnit}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Received Quantity */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Delivered Quantity ({itemsMap.get(selectedItemId)?.baseUnit || 'kg'}) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={receivedQty}
                    onChange={(e) => setReceivedQty(Number(e.target.value))}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 focus:ring-1 focus:ring-blue-500"
                    required
                  />
                </div>

                {/* Purchasing Reference / PO */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Purchase Order Reference (Optional)
                  </label>
                  <select
                    value={selectedPoNumber}
                    onChange={(e) => setSelectedPoNumber(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                  >
                    <option value="">Direct Receipt / No PO</option>
                    {purchaseOrders.map((po) => (
                      <option key={po.id} value={po.poNumber}>
                        {po.poNumber} — {po.supplierName} ({po.status})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Supplier */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Supplier / Consignor *
                  </label>
                  <select
                    value={selectedSupplierId}
                    onChange={(e) => setSelectedSupplierId(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                    required
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Supplier Lot Number */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Supplier Batch / Lot Reference
                  </label>
                  <input
                    type="text"
                    value={supplierLotNumber}
                    onChange={(e) => setSupplierLotNumber(e.target.value)}
                    placeholder="e.g. NOR-PLM-411"
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5"
                  />
                </div>

                {/* Internal Lot Assigned */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Internal Stock Lot Assigned *
                  </label>
                  <input
                    type="text"
                    value={customLotNumber}
                    onChange={(e) => setCustomLotNumber(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 font-mono"
                    required
                  />
                </div>

                {/* Expiry Date */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Material Expiry Date
                  </label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5"
                  />
                </div>

                {/* Warehouse */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Receiving Warehouse *
                  </label>
                  <select
                    value={receivingWarehouseId}
                    onChange={(e) => {
                      setReceivingWarehouseId(e.target.value);
                      const locs = locations.filter((l) => l.warehouseId === e.target.value);
                      if (locs[0]) setReceivingLocationId(locs[0].id);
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

                {/* Storage Location / Bin */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Storage Bay / Bin Location *
                  </label>
                  <select
                    value={receivingLocationId}
                    onChange={(e) => setReceivingLocationId(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                    required
                  >
                    {availableLocations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.code} ({loc.zone}) {loc.isQuarantineArea ? '[QC Lock Area]' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* QC Hold Option (Section 3.3 Item 6) */}
              <div className="bg-amber-50 border border-amber-200 p-3 rounded-lg flex items-start gap-2.5">
                <input
                  type="checkbox"
                  id="qcQuarantineCheck"
                  checked={requiresQcInspection}
                  onChange={(e) => setRequiresQcInspection(e.target.checked)}
                  className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="qcQuarantineCheck" className="text-xs text-amber-900 leading-tight">
                  <span className="font-bold block">Route to Quarantine / Quality Hold (WH-QC-01)</span>
                  Stock will be received under Quarantine status and excluded from usable availability until released by QC inspection.
                </label>
              </div>

              {/* Delivery Notes */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Delivery Notes &amp; Inspection Remarks
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5"
                  placeholder="e.g. Passed sensory check, certificate of analysis attached"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setReceiveModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 border border-slate-300 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded shadow-xs"
                >
                  Post Goods Receipt to Ledger
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
