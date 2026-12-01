import React, { useState } from 'react';
import {
  Truck,
  Users,
  CheckCircle2,
  Clock,
  Download,
  Package,
  Layers,
  ArrowRight,
  Plus,
  Search,
  Check,
  X,
  Printer,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { ExportModal } from '../../components/shared/ExportModal';
import { SalesOrder, CustomerDispatch } from '../../types/erp';

export const SalesOrdersPage: React.FC = () => {
  const {
    salesOrders,
    customers,
    dispatches,
    items,
    inventoryBalances,
    createSalesOrder,
    allocateSalesOrderStock,
    dispatchSalesOrder,
  } = useErp();

  const [activeTab, setActiveTab] = useState<'orders' | 'dispatches' | 'customers'>('orders');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [exportOpen, setExportOpen] = useState(false);

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [dispatchingOrder, setDispatchingOrder] = useState<SalesOrder | null>(null);
  const [deliveryNoteModal, setDeliveryNoteModal] = useState<CustomerDispatch | null>(null);

  // New Sales Order Form State
  const [selectedCustomerId, setSelectedCustomerId] = useState(customers[0]?.id || '');
  const [deliveryDate, setDeliveryDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]
  );
  const [shippingAddress, setShippingAddress] = useState(customers[0]?.shippingAddress || '');
  const [orderLines, setOrderLines] = useState<
    { itemId: string; orderedQty: number; unitPrice: number }[]
  >([
    {
      itemId: items.find((i) => i.type === 'finished_good')?.id || items[0]?.id || '',
      orderedQty: 1000,
      unitPrice: items.find((i) => i.type === 'finished_good')?.standardCost
        ? (items.find((i) => i.type === 'finished_good')?.standardCost || 50) * 1.3
        : 120,
    },
  ]);

  // Dispatch Form State
  const [carrier, setCarrier] = useState('DHL Freight Global Logistics');
  const [trackingNumber, setTrackingNumber] = useState(
    `DHL-UK-${Math.floor(100000000 + Math.random() * 900000000)}`
  );
  const [lineLots, setLineLots] = useState<Record<string, string>>({});

  const finishedGoodsItems = items.filter((i) => i.type === 'finished_good' || i.type === 'semi_finished');

  const handleCustomerChange = (custId: string) => {
    setSelectedCustomerId(custId);
    const cust = customers.find((c) => c.id === custId);
    if (cust) {
      setShippingAddress(cust.shippingAddress);
    }
  };

  const handleAddLine = () => {
    const defaultItem = finishedGoodsItems[0] || items[0];
    setOrderLines((prev) => [
      ...prev,
      {
        itemId: defaultItem?.id || '',
        orderedQty: 500,
        unitPrice: (defaultItem?.standardCost || 50) * 1.3,
      },
    ]);
  };

  const handleLineChange = (index: number, field: string, value: any) => {
    setOrderLines((prev) =>
      prev.map((line, idx) => {
        if (idx === index) {
          if (field === 'itemId') {
            const item = items.find((i) => i.id === value);
            return {
              ...line,
              itemId: value,
              unitPrice: (item?.standardCost || 50) * 1.3,
            };
          }
          return { ...line, [field]: value };
        }
        return line;
      })
    );
  };

  const handleRemoveLine = (index: number) => {
    if (orderLines.length === 1) return;
    setOrderLines((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleCreateOrderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (orderLines.length === 0) return;

    createSalesOrder({
      customerId: selectedCustomerId,
      deliveryDate,
      shippingAddress,
      lines: orderLines,
    });

    setIsCreateModalOpen(false);
    setActiveTab('orders');
  };

  const handleAllocate = (orderId: string) => {
    allocateSalesOrderStock(orderId);
  };

  const handleOpenDispatch = (so: SalesOrder) => {
    setDispatchingOrder(so);
    setCarrier('DHL Freight Global Logistics');
    setTrackingNumber(`DHL-UK-${Math.floor(100000000 + Math.random() * 900000000)}`);

    // Assign initial lot for each line if available
    const initialLots: Record<string, string> = {};
    so.lines.forEach((line) => {
      const matchBal = inventoryBalances.find((b) => b.itemId === line.itemId && b.onHand > 0);
      initialLots[line.id] = matchBal?.lotNumber || `LOT-${line.itemCode.slice(0, 4)}-${Date.now().toString().slice(-4)}`;
    });
    setLineLots(initialLots);
  };

  const handleDispatchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchingOrder) return;

    const dispatchLines = dispatchingOrder.lines.map((line) => ({
      itemId: line.itemId,
      lotNumber: lineLots[line.id] || 'LOT-FG-STOCK',
      shippedQty: line.orderedQty,
    }));

    const newDsp = dispatchSalesOrder({
      salesOrderId: dispatchingOrder.id,
      carrier,
      trackingNumber,
      lines: dispatchLines,
    });

    setDispatchingOrder(null);
    setDeliveryNoteModal(newDsp);
  };

  const totalCalculatedOrderValue = orderLines.reduce(
    (acc, l) => acc + (Number(l.orderedQty) || 0) * (Number(l.unitPrice) || 0),
    0
  );

  const filteredOrders = salesOrders.filter((so) => {
    const matchesSearch =
      so.orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      so.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      so.shippingAddress.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || so.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Sales, Customer Demand & Dispatch
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Customer order commitments, finished goods stock reservation, and dispatch delivery tracking
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setExportOpen(true)}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export Data
          </button>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1.5 shadow-2xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Sales Order
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="bg-white p-3.5 border border-slate-200 rounded-lg shadow-2xs">
          <span className="text-slate-500 font-medium">Total Orders</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-bold text-slate-900">{salesOrders.length}</span>
            <span className="text-[11px] text-slate-400">Demand Pipeline</span>
          </div>
        </div>

        <div className="bg-white p-3.5 border border-slate-200 rounded-lg shadow-2xs">
          <span className="text-slate-500 font-medium">Pipeline Order Value</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-bold text-blue-600">
              {salesOrders.reduce((sum, o) => sum + o.totalAmount, 0).toLocaleString()} br
            </span>
          </div>
        </div>

        <div className="bg-white p-3.5 border border-slate-200 rounded-lg shadow-2xs">
          <span className="text-slate-500 font-medium">Dispatches In-Transit</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-bold text-amber-600">
              {dispatches.filter((d) => d.status === 'in_transit').length}
            </span>
            <span className="text-[11px] text-slate-400">Carrier En-route</span>
          </div>
        </div>

        <div className="bg-white p-3.5 border border-slate-200 rounded-lg shadow-2xs">
          <span className="text-slate-500 font-medium">Active Customers</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-bold text-emerald-600">{customers.length}</span>
            <span className="text-[11px] text-slate-400">Wholesale Accounts</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2">
        <button
          onClick={() => setActiveTab('orders')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'orders'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          Sales Orders ({salesOrders.length})
        </button>
        <button
          onClick={() => setActiveTab('dispatches')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'dispatches'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Truck className="w-3.5 h-3.5" />
          Customer Dispatches & Delivery Notes ({dispatches.length})
        </button>
        <button
          onClick={() => setActiveTab('customers')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'customers'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Customer Directory ({customers.length})
        </button>
      </div>

      {/* TAB 1: Sales Orders */}
      {activeTab === 'orders' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2 justify-between items-center text-xs">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search orders, customers..."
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
                <option value="confirmed">Confirmed</option>
                <option value="reserved">Reserved</option>
                <option value="picking">Picking</option>
                <option value="dispatched">Dispatched</option>
                <option value="delivered">Delivered</option>
              </select>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden text-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Order Number</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Order Date</th>
                    <th className="py-2.5 px-3">Delivery Need-By</th>
                    <th className="py-2.5 px-3">Ordered Items</th>
                    <th className="py-2.5 px-3 text-right">Order Value</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-slate-400">
                        No sales orders found matching filter.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((so) => (
                      <tr key={so.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{so.orderNumber}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{so.customerName}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-500">{so.orderDate}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-700">{so.deliveryDate}</td>
                        <td className="py-2.5 px-3">
                          {so.lines.map((l) => (
                            <div key={l.id} className="font-mono text-[11px] text-slate-700">
                              {l.itemCode}: {l.orderedQty} {l.unit} (Allocated: {l.allocatedQty})
                            </div>
                          ))}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                          {so.totalAmount.toFixed(2)} br
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <StatusBadge status={so.status} />
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {so.status === 'confirmed' && (
                              <button
                                onClick={() => handleAllocate(so.id)}
                                className="px-2 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded shadow-2xs"
                              >
                                Allocate Stock
                              </button>
                            )}
                            {(so.status === 'reserved' || so.status === 'picking') && (
                              <button
                                onClick={() => handleOpenDispatch(so)}
                                className="px-2 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded shadow-2xs flex items-center gap-1"
                              >
                                <Truck className="w-3 h-3" />
                                Dispatch
                              </button>
                            )}
                            {so.status === 'dispatched' && (
                              <span className="text-[11px] text-slate-400 font-mono">Dispatched</span>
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

      {/* TAB 2: Dispatches */}
      {activeTab === 'dispatches' && (
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden text-xs">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="py-2.5 px-3">Dispatch #</th>
                <th className="py-2.5 px-3">Sales Order Ref</th>
                <th className="py-2.5 px-3">Customer Destination</th>
                <th className="py-2.5 px-3">Dispatch Date</th>
                <th className="py-2.5 px-3">Carrier & Tracking #</th>
                <th className="py-2.5 px-3">Shipped Goods & Lots</th>
                <th className="py-2.5 px-3 text-center">Transit Status</th>
                <th className="py-2.5 px-3 text-right">Delivery Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dispatches.map((dsp) => (
                <tr key={dsp.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{dsp.dispatchNumber}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-700">{dsp.salesOrderNumber}</td>
                  <td className="py-2.5 px-3 font-medium text-slate-900">{dsp.customerName}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-500">{dsp.dispatchDate}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-600">
                    <div>{dsp.carrier}</div>
                    <div className="text-[10px] text-slate-400">{dsp.trackingNumber}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    {dsp.lines.map((l, idx) => (
                      <div key={idx} className="font-mono text-[11px] text-slate-700">
                        Lot {l.lotNumber}: {l.shippedQty} {l.unit} ({l.itemCode})
                      </div>
                    ))}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <StatusBadge status={dsp.status} />
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={() => setDeliveryNoteModal(dsp)}
                      className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded flex items-center gap-1 ml-auto"
                    >
                      <Printer className="w-3 h-3" />
                      View Note
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: Customers */}
      {activeTab === 'customers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {customers.map((c) => (
            <div key={c.id} className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-2">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <span className="font-mono font-bold text-blue-600">{c.code}</span>
                  <div className="font-bold text-slate-900 text-sm">{c.name}</div>
                </div>
                <StatusBadge status={c.status} />
              </div>

              <div className="grid grid-cols-2 gap-2 text-slate-600 font-mono">
                <div>Credit Limit: <strong>{c.creditLimit.toLocaleString()} br</strong></div>
                <div>Terms: <strong>{c.paymentTerms}</strong></div>
                <div>Contact: <span>{c.contactPerson}</span></div>
                <div>Phone: <span>{c.phone}</span></div>
              </div>

              <div className="text-slate-500 pt-2 border-t border-slate-100">
                Ship to: {c.shippingAddress}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL 1: Create Sales Order */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-xl p-5 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-blue-600" />
                  Create Customer Sales Order
                </h3>
                <p className="text-xs text-slate-500">Book customer order requirements with line items and credit verification</p>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateOrderSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Customer Account</label>
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => handleCustomerChange(e.target.value)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 bg-white"
                    required
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Requested Delivery Date</label>
                  <input
                    type="date"
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Delivery Destination Address</label>
                <input
                  type="text"
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                  required
                />
              </div>

              {/* Order Lines */}
              <div className="border border-slate-200 rounded p-3 bg-slate-50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800">Finished Goods Line Items</span>
                  <button
                    type="button"
                    onClick={handleAddLine}
                    className="px-2 py-0.5 text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Item
                  </button>
                </div>

                <div className="space-y-2">
                  {orderLines.map((line, idx) => (
                    <div key={idx} className="flex gap-2 items-center bg-white p-2 border border-slate-200 rounded">
                      <select
                        value={line.itemId}
                        onChange={(e) => handleLineChange(idx, 'itemId', e.target.value)}
                        className="flex-1 border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                        required
                      >
                        {finishedGoodsItems.map((fg) => (
                          <option key={fg.id} value={fg.id}>
                            {fg.code} - {fg.name}
                          </option>
                        ))}
                      </select>
                      <div className="w-24">
                        <input
                          type="number"
                          min="1"
                          placeholder="Qty"
                          value={line.orderedQty}
                          onChange={(e) => handleLineChange(idx, 'orderedQty', Number(e.target.value))}
                          className="w-full border border-slate-300 rounded px-2 py-1 text-xs text-right"
                          required
                        />
                      </div>
                      <div className="w-24">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="Unit Price"
                          value={line.unitPrice}
                          onChange={(e) => handleLineChange(idx, 'unitPrice', Number(e.target.value))}
                          className="w-full border border-slate-300 rounded px-2 py-1 text-xs text-right"
                          required
                        />
                      </div>
                      <span className="font-mono text-slate-700 w-24 text-right">
                        {((line.orderedQty || 0) * (line.unitPrice || 0)).toFixed(2)} br
                      </span>
                      {orderLines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveLine(idx)}
                          className="text-rose-600 hover:text-rose-800 p-1"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-slate-200 font-semibold text-slate-800">
                  <span>Total Order Value:</span>
                  <span className="font-mono text-blue-700 text-sm">
                    {totalCalculatedOrderValue.toFixed(2)} br
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold shadow-2xs"
                >
                  Submit Sales Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Pick-Pack-Ship Dispatch */}
      {dispatchingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-lg p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-emerald-600" />
                  Dispatch Customer Delivery Note
                </h3>
                <p className="text-xs text-slate-500">Pick-Pack-Ship execution for {dispatchingOrder.orderNumber} ({dispatchingOrder.customerName})</p>
              </div>
              <button
                onClick={() => setDispatchingOrder(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDispatchSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Carrier / Logistics Provider</label>
                  <select
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-emerald-600 bg-white"
                  >
                    <option value="DHL Freight Global Logistics">DHL Freight Global Logistics</option>
                    <option value="FedEx Supply Chain Logistics">FedEx Supply Chain Logistics</option>
                    <option value="Aster Fleet Dedicated Haulage">Aster Fleet Dedicated Haulage</option>
                    <option value="Direct Customer Pickup (EXW)">Direct Customer Pickup (EXW)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Waybill / Tracking Number</label>
                  <input
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-emerald-600 font-mono"
                    required
                  />
                </div>
              </div>

              {/* Lot verification */}
              <div className="border border-slate-200 rounded p-3 bg-slate-50 space-y-2">
                <span className="font-semibold text-slate-800 block">Inventory Lot Assignment & Stock Deduction</span>
                {dispatchingOrder.lines.map((line) => (
                  <div key={line.id} className="bg-white p-2.5 rounded border border-slate-200 flex justify-between items-center">
                    <div>
                      <div className="font-medium text-slate-900">{line.itemName}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {line.orderedQty} {line.unit}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-500 font-mono">Lot:</span>
                      <input
                        type="text"
                        value={lineLots[line.id] || ''}
                        onChange={(e) => setLineLots({ ...lineLots, [line.id]: e.target.value })}
                        className="border border-slate-300 rounded px-2 py-1 text-xs font-mono w-40"
                        placeholder="e.g. LOT-FG-260901"
                        required
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-emerald-800 text-[11px]">
                Upon confirming, a <code>sales_dispatch</code> stock movement is posted to the ledger, physical finished goods balance is deducted, and a delivery note is printed.
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setDispatchingOrder(null)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-semibold shadow-2xs"
                >
                  Post Dispatch & Deduct Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Delivery Note / Packing Slip Preview */}
      {deliveryNoteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-lg p-6 space-y-4 font-sans">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-slate-900">Goods Delivery Note (Packing Slip)</h3>
              </div>
              <button
                onClick={() => setDeliveryNoteModal(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs border border-slate-200 p-4 rounded bg-slate-50">
              <div className="flex justify-between border-b border-slate-200 pb-2">
                <div>
                  <div className="font-bold text-slate-900">Aster Manufacturing Group</div>
                  <div className="text-slate-500">Site A - Leeds Chemical & Detergent Works</div>
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-blue-600 text-sm">{deliveryNoteModal.dispatchNumber}</div>
                  <div className="text-slate-500 font-mono">Date: {deliveryNoteModal.dispatchDate}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
                <div>
                  <span className="text-slate-500">Ship To:</span>
                  <div className="font-bold text-slate-900">{deliveryNoteModal.customerName}</div>
                </div>
                <div>
                  <span className="text-slate-500">Carrier / Tracking:</span>
                  <div className="font-bold text-slate-900">{deliveryNoteModal.carrier}</div>
                  <div className="text-slate-600">{deliveryNoteModal.trackingNumber}</div>
                </div>
              </div>

              <table className="w-full text-left border-t border-slate-200 pt-2 text-[11px]">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600">
                    <th className="py-1">Item Code</th>
                    <th className="py-1">Lot Number</th>
                    <th className="py-1 text-right">Shipped Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {deliveryNoteModal.lines.map((l, idx) => (
                    <tr key={idx}>
                      <td className="py-1.5 font-bold">{l.itemCode}</td>
                      <td className="py-1.5 text-blue-600">{l.lotNumber}</td>
                      <td className="py-1.5 text-right font-bold">{l.shippedQty} {l.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="pt-3 border-t border-slate-200 flex justify-between items-center text-[10px] text-slate-500">
                <span>Ref Order: {deliveryNoteModal.salesOrderNumber}</span>
                <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" /> Warehouse Verified & Released
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                onClick={() => setDeliveryNoteModal(null)}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold shadow-2xs"
              >
                Close Delivery Note
              </button>
            </div>
          </div>
        </div>
      )}

      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Sales Orders & Shipments"
        data={salesOrders}
        filename="sales_orders"
      />
    </div>
  );
};
