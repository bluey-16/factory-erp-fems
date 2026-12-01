import React, { useState } from 'react';
import {
  ArrowRightLeft,
  Truck,
  CheckCircle2,
  AlertTriangle,
  Search,
  Filter,
  Download,
  Warehouse,
  Layers,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { openGlobalExportModal } from '../../utils/exportEvents';

export const TransfersPage: React.FC = () => {
  const {
    items,
    itemsMap,
    warehouses,
    locations,
    inventoryBalances,
    stockMovements,
    createStockTransfer,
    completeInTransitTransfer,
    currentUser,
  } = useErp();

  const [searchTerm, setSearchTerm] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Transfer Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [transferItemId, setTransferItemId] = useState(items[0]?.id || '');
  const [fromWhId, setFromWhId] = useState(warehouses[0]?.id || '');
  const [fromLocId, setFromLocId] = useState(locations[0]?.id || '');
  const [toWhId, setToWhId] = useState(warehouses[1]?.id || '');
  const [toLocId, setToLocId] = useState(locations[1]?.id || '');
  const [transferQty, setTransferQty] = useState(50);
  const [transferLot, setTransferLot] = useState('');
  const [inTransitMode, setInTransitMode] = useState(false);

  // Active in-transit inventory balances
  const inTransitBalances = inventoryBalances.filter((b) => b.inTransit > 0);

  // Transfer movements from ledger
  const transferMovements = stockMovements.filter(
    (m) => m.movementType === 'warehouse_transfer_out' || m.movementType === 'warehouse_transfer_in'
  );

  const filteredMovements = transferMovements.filter((m) => {
    return (
      m.itemCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.itemName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.referenceDocId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (m.lotNumber || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  // Source locations and usable stock for selected item in fromWhId
  const sourceLocations = locations.filter((l) => l.warehouseId === fromWhId);
  const destLocations = locations.filter((l) => l.warehouseId === toWhId);

  const availableSourceLots = inventoryBalances.filter(
    (b) => b.itemId === transferItemId && b.warehouseId === fromWhId && b.status === 'usable' && b.onHand > 0
  );

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const item = itemsMap.get(transferItemId);
      if (!item) throw new Error('Item not found.');

      if (fromWhId === toWhId && fromLocId === toLocId) {
        throw new Error('Source and destination location cannot be identical.');
      }

      createStockTransfer({
        itemId: transferItemId,
        fromWarehouseId: fromWhId,
        fromLocationId: fromLocId,
        toWarehouseId: toWhId,
        toLocationId: toLocId,
        quantity: Number(transferQty),
        lotNumber: transferLot || undefined,
        inTransit: inTransitMode,
      });

      setFeedback({
        type: 'success',
        text: `Successfully initiated transfer of ${transferQty} ${item.baseUnit} of ${item.name} ${inTransitMode ? '(Marked In-Transit)' : '(Direct Arrival)'}.`,
      });
      setModalOpen(false);
      setTimeout(() => setFeedback(null), 6000);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Transfer failed.' });
    }
  };

  const handleReceiveInTransit = (balId: string) => {
    const res = completeInTransitTransfer(balId);
    if (res.success) {
      setFeedback({ type: 'success', text: res.message });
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
            Warehouse &amp; Location Transfers
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Record inventory movements between storage locations and warehouses with in-transit tracking, balance validation, and duplicate-prevention controls.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setModalOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md shadow-2xs flex items-center gap-1.5 transition-colors"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>Initiate Location Transfer</span>
          </button>
          <button
            onClick={() => openGlobalExportModal({ reportType: 'inventory' })}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md shadow-2xs flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export Transfers</span>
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

      {/* In-Transit Deliveries Alert Card (Section 3.5) */}
      {inTransitBalances.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
            <Truck className="w-4 h-4 text-amber-700" />
            <span>Active Shipments In-Transit (Awaiting Destination Receipt Confirmation)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {inTransitBalances.map((b) => {
              const it = itemsMap.get(b.itemId);
              return (
                <div key={b.id} className="bg-white p-3 rounded-lg border border-amber-200 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs">{it?.name || b.itemId}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded font-semibold">
                      In-Transit
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 flex justify-between">
                    <span>Transfer Qty:</span>
                    <span className="font-mono font-bold text-slate-900">{b.inTransit} {b.unit}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Destination Warehouse: <span className="font-semibold text-slate-700">{b.warehouseId}</span>
                  </div>
                  <button
                    onClick={() => handleReceiveInTransit(b.id)}
                    className="w-full mt-2 px-2.5 py-1 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded shadow-2xs transition-colors flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Confirm Receipt at Destination</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Transfer Movement Ledger History */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Warehouse Transfer Transaction History (Section 3.5)
            </h3>
            <p className="text-xs text-slate-500">
              Verified records of dispatch (transfer-out) and destination inwarding (transfer-in).
            </p>
          </div>

          <div className="relative min-w-[260px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by SKU, transfer reference, lot..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-hidden focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
              <tr>
                <th className="py-2.5 px-3">Date &amp; Time</th>
                <th className="py-2.5 px-3">Transfer Ref</th>
                <th className="py-2.5 px-3">Movement Type</th>
                <th className="py-2.5 px-3">Item Transferred</th>
                <th className="py-2.5 px-3 text-right">Quantity</th>
                <th className="py-2.5 px-3">Lot Assigned</th>
                <th className="py-2.5 px-3">Location Involved</th>
                <th className="py-2.5 px-3">Authorizing User</th>
                <th className="py-2.5 px-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredMovements.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-slate-400">
                    No warehouse transfer transactions recorded.
                  </td>
                </tr>
              ) : (
                filteredMovements.map((m) => (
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
                          m.movementType === 'warehouse_transfer_out'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-blue-50 text-blue-800 border-blue-200'
                        }`}
                      >
                        {m.movementType === 'warehouse_transfer_out' ? 'Transfer Out' : 'Transfer In'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{m.itemName}</div>
                      <div className="text-[11px] font-mono text-slate-400">{m.itemCode}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap">
                      <span className={m.movementType === 'warehouse_transfer_out' ? 'text-amber-800' : 'text-blue-800'}>
                        {m.movementType === 'warehouse_transfer_out' ? '-' : '+'}{m.quantity.toLocaleString()} {m.unit}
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

      {/* INITIATE TRANSFER MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg">
            <form onSubmit={handleTransferSubmit} className="p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Record Inventory Transfer (Section 3.5)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Transfer materials between storage locations or warehouses with verified balance updates.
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

              {/* Item Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Item to Transfer *
                </label>
                <select
                  value={transferItemId}
                  onChange={(e) => setTransferItemId(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                  required
                >
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      [{it.code}] {it.name} ({it.type.replace(/_/g, ' ')})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                {/* Source Warehouse */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Source Warehouse *
                  </label>
                  <select
                    value={fromWhId}
                    onChange={(e) => {
                      setFromWhId(e.target.value);
                      const locs = locations.filter((l) => l.warehouseId === e.target.value);
                      if (locs[0]) setFromLocId(locs[0].id);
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

                {/* Source Location */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Source Bay / Location *
                  </label>
                  <select
                    value={fromLocId}
                    onChange={(e) => setFromLocId(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                    required
                  >
                    {sourceLocations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.code} ({loc.zone})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Destination Warehouse */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Destination Warehouse *
                  </label>
                  <select
                    value={toWhId}
                    onChange={(e) => {
                      setToWhId(e.target.value);
                      const locs = locations.filter((l) => l.warehouseId === e.target.value);
                      if (locs[0]) setToLocId(locs[0].id);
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

                {/* Destination Location */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Destination Bay / Location *
                  </label>
                  <select
                    value={toLocId}
                    onChange={(e) => setToLocId(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                    required
                  >
                    {destLocations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.code} ({loc.zone})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quantity */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Transfer Quantity ({itemsMap.get(transferItemId)?.baseUnit || 'kg'}) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={transferQty}
                    onChange={(e) => setTransferQty(Number(e.target.value))}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 font-bold"
                    required
                  />
                </div>

                {/* Lot Selection */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Specific Lot (Optional)
                  </label>
                  <select
                    value={transferLot}
                    onChange={(e) => setTransferLot(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white font-mono"
                  >
                    <option value="">Any Available Lot</option>
                    {availableSourceLots.map((b) => (
                      <option key={b.id} value={b.lotNumber}>
                        {b.lotNumber} ({b.onHand} {b.unit})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* In-Transit Workflow Toggle (Section 3.5) */}
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg flex items-start gap-2.5">
                <input
                  type="checkbox"
                  id="inTransitToggle"
                  checked={inTransitMode}
                  onChange={(e) => setInTransitMode(e.target.checked)}
                  className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="inTransitToggle" className="text-xs text-slate-700 leading-tight">
                  <span className="font-bold block text-slate-900">Enable In-Transit Tracking</span>
                  Stock will be deducted from source and marked as "In-Transit" at destination until destination warehouse staff confirm physical arrival.
                </label>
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
                  Execute Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
