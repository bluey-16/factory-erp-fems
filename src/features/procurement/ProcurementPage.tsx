import React, { useState, useEffect } from 'react';
import {
  ShoppingBag,
  FileCheck,
  Building2,
  CheckCircle2,
  Clock,
  Plus,
  ArrowRight,
  Download,
  AlertTriangle,
  Layers,
  Search,
  X,
  Ban,
  Phone,
  Mail,
  Star,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { ExportModal } from '../../components/shared/ExportModal';

export const ProcurementPage: React.FC = () => {
  const {
    suppliers,
    purchaseOrders,
    grns,
    itemsMap,
    items,
    approvePurchaseOrder,
    cancelPurchaseOrder,
    postGrnToInventory,
    createPurchaseOrder,
    createPurchaseRequisition,
  } = useErp();

  const [activeTab, setActiveTab] = useState<'pos' | 'grns' | 'suppliers'>('pos');
  const [exportOpen, setExportOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modals
  const [newPoModalOpen, setNewPoModalOpen] = useState(false);
  const [newReqModalOpen, setNewReqModalOpen] = useState(false);

  // Single Requisition State
  const [reqItemId, setReqItemId] = useState(items[0]?.id || '');
  const [reqQty, setReqQty] = useState(2000);

  // Multi-line PO State
  const [selectedSupplierId, setSelectedSupplierId] = useState(suppliers[0]?.id || '');
  const [poDeliveryDate, setPoDeliveryDate] = useState(
    new Date(Date.now() + 86400000 * 14).toISOString().split('T')[0]
  );
  const [poNotes, setPoNotes] = useState('');
  const [poLines, setPoLines] = useState<
    { itemId: string; orderedQty: number; unitPrice: number; needByDate: string }[]
  >([
    {
      itemId: items[0]?.id || '',
      orderedQty: 1000,
      unitPrice: items[0]?.standardCost || 50,
      needByDate: new Date(Date.now() + 86400000 * 14).toISOString().split('T')[0],
    },
  ]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNewReqModalOpen(false);
        setNewPoModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleAddPoLine = () => {
    const defaultItem = items[0];
    setPoLines((prev) => [
      ...prev,
      {
        itemId: defaultItem?.id || '',
        orderedQty: 500,
        unitPrice: defaultItem?.standardCost || 50,
        needByDate: poDeliveryDate,
      },
    ]);
  };

  const handlePoLineChange = (index: number, field: string, value: any) => {
    setPoLines((prev) =>
      prev.map((line, idx) => {
        if (idx === index) {
          if (field === 'itemId') {
            const it = items.find((i) => i.id === value);
            return {
              ...line,
              itemId: value,
              unitPrice: it?.standardCost || 50,
            };
          }
          return { ...line, [field]: value };
        }
        return line;
      })
    );
  };

  const handleRemovePoLine = (index: number) => {
    if (poLines.length === 1) return;
    setPoLines((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleCreatePoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (poLines.length === 0) return;

    createPurchaseOrder({
      supplierId: selectedSupplierId,
      deliveryDate: poDeliveryDate,
      lines: poLines,
      notes: poNotes,
    });

    setNewPoModalOpen(false);
    setPoNotes('');
  };

  const handleCreateRequisitionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createPurchaseRequisition(
      reqItemId,
      reqQty,
      new Date(Date.now() + 86400000 * 10).toISOString().split('T')[0]
    );
    setNewReqModalOpen(false);
  };

  const totalCalculatedPo = poLines.reduce(
    (acc, l) => acc + (Number(l.orderedQty) || 0) * (Number(l.unitPrice) || 0),
    0
  );

  const filteredPOs = purchaseOrders.filter((po) => {
    const matchesSearch =
      po.poNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      po.supplierName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || po.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Purchasing & Supplier Management
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Purchase commitments, approval limits, goods receipt notes (GRN), and incoming lot intake
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setNewReqModalOpen(true)}
            className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded flex items-center gap-1.5 shadow-2xs"
          >
            Quick Requisition
          </button>
          <button
            onClick={() => setNewPoModalOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1.5 shadow-2xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> New Purchase Order
          </button>
          <button
            onClick={() => setExportOpen(true)}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export POs
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('pos')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'pos'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          Purchase Orders ({purchaseOrders.length})
        </button>
        <button
          onClick={() => setActiveTab('grns')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'grns'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileCheck className="w-3.5 h-3.5" />
          Goods Received Notes (GRN) ({grns.length})
        </button>
        <button
          onClick={() => setActiveTab('suppliers')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'suppliers'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          Approved Suppliers Directory ({suppliers.length})
        </button>
      </div>

      {/* TAB 1: Purchase Orders */}
      {activeTab === 'pos' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2 justify-between items-center text-xs">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search POs, suppliers..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded text-xs focus:outline-none focus:border-blue-600 bg-white"
              />
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-slate-500 text-xs">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="border border-slate-200 rounded px-2.5 py-1.5 text-xs bg-white text-slate-700 focus:outline-none focus:border-blue-600"
              >
                <option value="ALL">All Statuses</option>
                <option value="pending_approval">Pending Approval</option>
                <option value="approved">Approved</option>
                <option value="received">Received</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden text-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                  <tr>
                    <th className="py-2.5 px-3">PO Number</th>
                    <th className="py-2.5 px-3">Supplier Name</th>
                    <th className="py-2.5 px-3">Created Date</th>
                    <th className="py-2.5 px-3">Delivery Need-By</th>
                    <th className="py-2.5 px-3">Lines & Ordered Items</th>
                    <th className="py-2.5 px-3 text-right">Total Amount</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPOs.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-slate-400">
                        No purchase orders matching filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredPOs.map((po) => (
                      <tr key={po.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600">
                          {po.poNumber}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{po.supplierName}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-500">{po.createdDate}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-700">{po.deliveryDate}</td>
                        <td className="py-2.5 px-3">
                          {po.lines.map((l) => (
                            <div key={l.id} className="font-mono text-[11px] text-slate-600">
                              {l.itemCode}: {l.orderedQty} {l.unit} @ {l.unitPrice.toFixed(2)} br
                            </div>
                          ))}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                          {po.totalAmount.toFixed(2)} br
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <StatusBadge status={po.status} />
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {po.status === 'pending_approval' && (
                              <>
                                <button
                                  onClick={() => approvePurchaseOrder(po.id)}
                                  className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium text-[11px]"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => cancelPurchaseOrder(po.id)}
                                  className="px-2 py-1 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded font-medium text-[11px]"
                                  title="Cancel PO"
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                            {po.status === 'approved' && (
                              <span className="text-emerald-700 font-medium text-[11px] flex items-center justify-end gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Approved
                              </span>
                            )}
                            {po.status === 'cancelled' && (
                              <span className="text-slate-400 font-mono text-[11px]">Cancelled</span>
                            )}
                          </div>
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

      {/* TAB 2: GRNs */}
      {activeTab === 'grns' && (
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden text-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">GRN #</th>
                  <th className="py-2.5 px-3">PO Reference</th>
                  <th className="py-2.5 px-3">Supplier</th>
                  <th className="py-2.5 px-3">Received Date</th>
                  <th className="py-2.5 px-3">Delivered Lines & Lots</th>
                  <th className="py-2.5 px-3 text-center">QC Status</th>
                  <th className="py-2.5 px-3 text-center">Posting Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {grns.map((grn) => (
                  <tr key={grn.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 px-3 font-mono font-bold text-blue-600">
                      {grn.grnNumber}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">{grn.poNumber}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{grn.supplierName}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-500">{grn.receivedDate}</td>
                    <td className="py-2.5 px-3">
                      {grn.lines.map((l) => (
                        <div key={l.id} className="font-mono text-[11px] text-slate-700">
                          <strong>{l.lotNumber}</strong>: {l.deliveredQty} {l.unit} ({l.itemCode})
                        </div>
                      ))}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <StatusBadge status={grn.lines[0]?.qcStatus || 'passed'} />
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <StatusBadge status={grn.status} />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {grn.status !== 'posted_to_inventory' ? (
                        <button
                          onClick={() => postGrnToInventory(grn.id)}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-medium text-[11px]"
                        >
                          Post to Inventory
                        </button>
                      ) : (
                        <span className="text-slate-500 font-mono text-[11px]">Posted to Ledger</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Suppliers */}
      {activeTab === 'suppliers' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {suppliers.map((s) => (
            <div key={s.id} className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <span className="font-mono font-bold text-blue-600">{s.code}</span>
                  <div className="font-bold text-slate-900 text-sm">{s.name}</div>
                </div>
                <StatusBadge status={s.status} />
              </div>

              <div className="space-y-1.5 text-slate-600 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  <span>{s.email}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>{s.phone}</span>
                </div>
                <div>
                  Payment Terms: <strong>{s.paymentTerms}</strong> · Lead Time: <strong>{s.leadTimeDays} days</strong>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <span className="flex items-center gap-1 text-amber-600 font-bold">
                  <Star className="w-3.5 h-3.5 fill-amber-500" /> {s.rating} / 5.0
                </span>
                <span className="text-slate-400 font-mono text-[10px]">{s.suppliedItemIds.length} catalog items</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL 1: Multi-line PO Builder */}
      {newPoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-xl p-5 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4 text-blue-600" />
                  Create Multi-Item Purchase Order
                </h3>
                <p className="text-xs text-slate-500">Vendor purchase order contract with delivery schedule and pricing</p>
              </div>
              <button onClick={() => setNewPoModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreatePoSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Approved Vendor / Supplier</label>
                  <select
                    value={selectedSupplierId}
                    onChange={(e) => setSelectedSupplierId(e.target.value)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 bg-white"
                    required
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target Delivery Date</label>
                  <input
                    type="date"
                    value={poDeliveryDate}
                    onChange={(e) => setPoDeliveryDate(e.target.value)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
              </div>

              {/* Multi-line items */}
              <div className="border border-slate-200 rounded p-3 bg-slate-50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800">Purchased Materials & Pricing</span>
                  <button
                    type="button"
                    onClick={handleAddPoLine}
                    className="px-2 py-0.5 text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Item Line
                  </button>
                </div>

                <div className="space-y-2">
                  {poLines.map((line, idx) => (
                    <div key={idx} className="flex gap-2 items-center bg-white p-2 border border-slate-200 rounded">
                      <select
                        value={line.itemId}
                        onChange={(e) => handlePoLineChange(idx, 'itemId', e.target.value)}
                        className="flex-1 border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                        required
                      >
                        {items.map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.code} - {i.name} ({i.baseUnit})
                          </option>
                        ))}
                      </select>
                      <div className="w-20">
                        <input
                          type="number"
                          min="1"
                          placeholder="Qty"
                          value={line.orderedQty}
                          onChange={(e) => handlePoLineChange(idx, 'orderedQty', Number(e.target.value))}
                          className="w-full border border-slate-300 rounded px-2 py-1 text-xs text-right"
                          required
                        />
                      </div>
                      <div className="w-24">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="Unit Cost"
                          value={line.unitPrice}
                          onChange={(e) => handlePoLineChange(idx, 'unitPrice', Number(e.target.value))}
                          className="w-full border border-slate-300 rounded px-2 py-1 text-xs text-right"
                          required
                        />
                      </div>
                      <span className="font-mono text-slate-700 w-24 text-right">
                        {((line.orderedQty || 0) * (line.unitPrice || 0)).toFixed(2)} br
                      </span>
                      {poLines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemovePoLine(idx)}
                          className="text-rose-600 hover:text-rose-800 p-1"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-slate-200 font-semibold text-slate-800">
                  <span>Calculated PO Total:</span>
                  <span className="font-mono text-blue-700 text-sm">
                    {totalCalculatedPo.toFixed(2)} br
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Special Instructions & Terms</label>
                <textarea
                  rows={2}
                  value={poNotes}
                  onChange={(e) => setPoNotes(e.target.value)}
                  placeholder="Delivery slot, certificate of analysis required, packing standard..."
                  className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setNewPoModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold shadow-2xs"
                >
                  Submit Purchase Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Single Item Requisition */}
      {newReqModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-sm p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-bold text-slate-900">Create Quick Purchase Requisition</h3>
              <button onClick={() => setNewReqModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRequisitionSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Required Item</label>
                <select
                  value={reqItemId}
                  onChange={(e) => setReqItemId(e.target.value)}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                  required
                >
                  {items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.code} - {i.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Quantity</label>
                <input
                  type="number"
                  min="1"
                  value={reqQty}
                  onChange={(e) => setReqQty(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setNewReqModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold"
                >
                  Submit Requisition
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Purchase Orders Register"
        data={purchaseOrders}
        filename="purchase_orders"
      />
    </div>
  );
};
