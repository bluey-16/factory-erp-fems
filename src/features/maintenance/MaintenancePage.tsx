import React, { useState } from 'react';
import {
  Wrench,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Activity,
  Layers,
  Settings,
  Plus,
  Zap,
  Filter,
  Search,
  Check,
  X,
  Package,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { MaintenanceWorkOrder } from '../../types/erp';

export const MaintenancePage: React.FC = () => {
  const {
    equipment,
    maintenanceOrders,
    items,
    scheduleMaintenanceOrder,
    completeMaintenanceOrder,
    logEquipmentBreakdown,
  } = useErp();

  const [activeTab, setActiveTab] = useState<'equipment' | 'work_orders' | 'oee'>('equipment');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modals
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [isBreakdownModalOpen, setIsBreakdownModalOpen] = useState(false);
  const [completingOrder, setCompletingOrder] = useState<MaintenanceWorkOrder | null>(null);
  const [downtimeHoursInput, setDowntimeHoursInput] = useState<number>(3.5);
  const [completionNotes, setCompletionNotes] = useState('');

  // Form states for scheduling
  const [selectedEquipId, setSelectedEquipId] = useState(equipment[0]?.id || '');
  const [mwoType, setMwoType] = useState<MaintenanceWorkOrder['type']>('preventive');
  const [mwoPriority, setMwoPriority] = useState<MaintenanceWorkOrder['priority']>('medium');
  const [mwoDescription, setMwoDescription] = useState('');
  const [mwoDate, setMwoDate] = useState(new Date().toISOString().split('T')[0]);
  const [mwoTech, setMwoTech] = useState('Jack Higgins');
  const [selectedSpareItemId, setSelectedSpareItemId] = useState('');
  const [sparePartQty, setSparePartQty] = useState(1);
  const [stagedParts, setStagedParts] = useState<{ itemId: string; itemName: string; quantity: number; cost: number }[]>([]);

  // Breakdown Form
  const [breakdownEquipId, setBreakdownEquipId] = useState(equipment[0]?.id || '');
  const [breakdownReason, setBreakdownReason] = useState('');

  const sparePartsList = items.filter((i) => i.type === 'spare_part' || i.category.toLowerCase().includes('spare'));

  const handleAddSparePart = () => {
    if (!selectedSpareItemId) return;
    const targetItem = items.find((i) => i.id === selectedSpareItemId);
    if (!targetItem) return;
    const cost = (targetItem.standardCost || 1200) * sparePartQty;
    setStagedParts((prev) => [
      ...prev,
      {
        itemId: targetItem.id,
        itemName: targetItem.name,
        quantity: sparePartQty,
        cost,
      },
    ]);
    setSelectedSpareItemId('');
    setSparePartQty(1);
  };

  const handleScheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mwoDescription.trim()) return;

    scheduleMaintenanceOrder({
      equipmentId: selectedEquipId,
      type: mwoType,
      priority: mwoPriority,
      description: mwoDescription,
      scheduledDate: mwoDate,
      assignedTechnician: mwoTech,
      sparePartsUsed: stagedParts,
    });

    setIsScheduleModalOpen(false);
    setMwoDescription('');
    setStagedParts([]);
    setActiveTab('work_orders');
  };

  const handleBreakdownSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!breakdownReason.trim()) return;
    logEquipmentBreakdown(breakdownEquipId, breakdownReason);
    setIsBreakdownModalOpen(false);
    setBreakdownReason('');
    setActiveTab('work_orders');
  };

  const handleCompleteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingOrder) return;
    completeMaintenanceOrder(completingOrder.id, downtimeHoursInput, completionNotes);
    setCompletingOrder(null);
    setCompletionNotes('');
  };

  // KPI metrics
  const totalAssets = equipment.length;
  const operationalCount = equipment.filter((e) => e.status === 'operational' || e.status === 'in_use').length;
  const operationalPercent = totalAssets ? Math.round((operationalCount / totalAssets) * 100) : 100;
  const activeOrdersCount = maintenanceOrders.filter((m) => m.status === 'scheduled' || m.status === 'in_progress').length;
  const avgOee = equipment.length
    ? (equipment.reduce((acc, e) => acc + e.oeePercent, 0) / equipment.length).toFixed(1)
    : '82.3';

  const filteredOrders = maintenanceOrders.filter((m) => {
    const matchesSearch =
      m.workOrderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.equipmentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.assignedTechnician.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || m.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Equipment Register & Maintenance Operations
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Asset register, preventive maintenance schedules, downtime tracking, spare parts deduction, and OEE performance
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsBreakdownModalOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded flex items-center gap-1.5 transition-colors"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
            Report Breakdown
          </button>
          <button
            onClick={() => setIsScheduleModalOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1.5 shadow-2xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Schedule Work Order
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="bg-white p-3.5 border border-slate-200 rounded-lg shadow-2xs">
          <span className="text-slate-500 font-medium">Equipment Availability</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-bold text-slate-900">{operationalPercent}%</span>
            <span className="text-[11px] text-emerald-600 font-medium">({operationalCount}/{totalAssets} Active)</span>
          </div>
        </div>

        <div className="bg-white p-3.5 border border-slate-200 rounded-lg shadow-2xs">
          <span className="text-slate-500 font-medium">Plant Average OEE</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-bold text-emerald-600">{avgOee}%</span>
            <span className="text-[11px] text-slate-400">Target &gt; 85%</span>
          </div>
        </div>

        <div className="bg-white p-3.5 border border-slate-200 rounded-lg shadow-2xs">
          <span className="text-slate-500 font-medium">Active Maintenance Orders</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-bold text-amber-600">{activeOrdersCount}</span>
            <span className="text-[11px] text-slate-400">Scheduled / Running</span>
          </div>
        </div>

        <div className="bg-white p-3.5 border border-slate-200 rounded-lg shadow-2xs">
          <span className="text-slate-500 font-medium">Mean Time to Repair (MTTR)</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-bold text-slate-900">2.8 hrs</span>
            <span className="text-[11px] text-emerald-600">MTBF: 420 hrs</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2">
        <button
          onClick={() => setActiveTab('equipment')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'equipment'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          Equipment Register ({equipment.length})
        </button>
        <button
          onClick={() => setActiveTab('work_orders')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'work_orders'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Wrench className="w-3.5 h-3.5" />
          Maintenance Work Orders ({maintenanceOrders.length})
        </button>
        <button
          onClick={() => setActiveTab('oee')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'oee'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          Overall Equipment Effectiveness (OEE)
        </button>
      </div>

      {/* TAB 1: Equipment */}
      {activeTab === 'equipment' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {equipment.map((eq) => (
            <div key={eq.id} className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <span className="font-mono font-bold text-blue-600">{eq.code}</span>
                  <div className="font-bold text-slate-900 text-sm">{eq.name}</div>
                </div>
                <StatusBadge status={eq.status} />
              </div>

              <div className="grid grid-cols-2 gap-2 text-slate-600 font-mono">
                <div>Runtime: <strong>{eq.runtimeHours} hrs</strong></div>
                <div>OEE: <strong className="text-emerald-700">{eq.oeePercent}%</strong></div>
                <div>Installed: <strong>{eq.installedYear}</strong></div>
                <div>Serial: <strong>{eq.serialNumber}</strong></div>
                <div>Category: <span className="capitalize">{eq.category.replace('_', ' ')}</span></div>
                <div>Maker: <span>{eq.manufacturer}</span></div>
              </div>

              <div className="pt-2 text-slate-500 border-t border-slate-100 flex justify-between font-mono text-[11px]">
                <span>Last Maint: {eq.lastMaintenanceDate}</span>
                <span className="text-amber-700 font-semibold">Next: {eq.nextMaintenanceDate}</span>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  onClick={() => {
                    setSelectedEquipId(eq.id);
                    setIsScheduleModalOpen(true);
                  }}
                  className="flex-1 py-1 text-center font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded text-xs transition-colors"
                >
                  Schedule Maint
                </button>
                {eq.status !== 'breakdown' && (
                  <button
                    onClick={() => {
                      setBreakdownEquipId(eq.id);
                      setIsBreakdownModalOpen(true);
                    }}
                    className="px-2.5 py-1 text-center font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded text-xs transition-colors"
                  >
                    Flag Breakdown
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: Work Orders */}
      {activeTab === 'work_orders' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2 justify-between items-center text-xs">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search orders, machines..."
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
                <option value="scheduled">Scheduled</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden text-xs">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Work Order #</th>
                  <th className="py-2.5 px-3">Equipment</th>
                  <th className="py-2.5 px-3">Type & Priority</th>
                  <th className="py-2.5 px-3">Description</th>
                  <th className="py-2.5 px-3">Technician</th>
                  <th className="py-2.5 px-3 font-mono">Date</th>
                  <th className="py-2.5 px-3 text-right">Downtime</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-6 text-center text-slate-400">
                      No maintenance work orders found matching the filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((mwo) => (
                    <tr key={mwo.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{mwo.workOrderNumber}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{mwo.equipmentName}</td>
                      <td className="py-2.5 px-3 capitalize">
                        <span className="font-semibold text-slate-800">{mwo.type}</span>
                        <span className="text-slate-400"> · </span>
                        <span className={`font-medium ${mwo.priority === 'critical' ? 'text-rose-700 font-bold' : mwo.priority === 'high' ? 'text-amber-700' : 'text-slate-600'}`}>
                          {mwo.priority}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 max-w-xs truncate" title={mwo.description}>
                        {mwo.description}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{mwo.assignedTechnician}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-500">{mwo.scheduledDate}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-900 font-semibold">
                        {mwo.downtimeHours} hrs
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <StatusBadge status={mwo.status} />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {mwo.status !== 'completed' && mwo.status !== 'cancelled' ? (
                          <button
                            onClick={() => {
                              setCompletingOrder(mwo);
                              setDowntimeHoursInput(mwo.downtimeHours || 2.0);
                            }}
                            className="px-2 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded shadow-2xs"
                          >
                            Complete & Close
                          </button>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Closed</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: OEE Breakdown */}
      {activeTab === 'oee' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Overall Equipment Effectiveness Formulation</h3>
            <p className="text-slate-500 font-mono">OEE = Availability (A) × Performance (P) × Quality Rate (Q)</p>
          </div>

          <div className="space-y-4">
            {equipment.map((eq) => (
              <div key={eq.id} className="p-4 border border-slate-200 rounded-lg bg-slate-50 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-slate-900 text-sm">
                    {eq.name} ({eq.code})
                  </div>
                  <div className="text-base font-bold font-mono text-emerald-700">
                    OEE: {eq.oeePercent}%
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 font-mono text-slate-700 pt-1">
                  <div>
                    Availability: <strong>{eq.availabilityPercent}%</strong>
                    <div className="w-full bg-slate-200 h-1.5 rounded mt-1 overflow-hidden">
                      <div className="bg-blue-600 h-full" style={{ width: `${eq.availabilityPercent}%` }} />
                    </div>
                  </div>
                  <div>
                    Performance: <strong>{eq.performancePercent}%</strong>
                    <div className="w-full bg-slate-200 h-1.5 rounded mt-1 overflow-hidden">
                      <div className="bg-sky-600 h-full" style={{ width: `${eq.performancePercent}%` }} />
                    </div>
                  </div>
                  <div>
                    Quality: <strong>{eq.qualityPercent}%</strong>
                    <div className="w-full bg-slate-200 h-1.5 rounded mt-1 overflow-hidden">
                      <div className="bg-emerald-600 h-full" style={{ width: `${eq.qualityPercent}%` }} />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL 1: Schedule Maintenance Work Order */}
      {isScheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-lg p-5 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Wrench className="w-4 h-4 text-blue-600" />
                  Schedule Maintenance Work Order
                </h3>
                <p className="text-xs text-slate-500">Create scheduled or preventive maintenance with spare parts allocation</p>
              </div>
              <button
                onClick={() => setIsScheduleModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleScheduleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Asset / Equipment</label>
                <select
                  value={selectedEquipId}
                  onChange={(e) => setSelectedEquipId(e.target.value)}
                  className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 bg-white"
                  required
                >
                  {equipment.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({e.code}) — {e.status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Maintenance Type</label>
                  <select
                    value={mwoType}
                    onChange={(e) => setMwoType(e.target.value as any)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 bg-white"
                  >
                    <option value="preventive">Preventive</option>
                    <option value="corrective">Corrective</option>
                    <option value="emergency">Emergency</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Priority Level</label>
                  <select
                    value={mwoPriority}
                    onChange={(e) => setMwoPriority(e.target.value as any)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 bg-white"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Scheduled Date</label>
                  <input
                    type="date"
                    value={mwoDate}
                    onChange={(e) => setMwoDate(e.target.value)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Assigned Technician</label>
                  <input
                    type="text"
                    value={mwoTech}
                    onChange={(e) => setMwoTech(e.target.value)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Work Description & Details</label>
                <textarea
                  rows={2}
                  value={mwoDescription}
                  onChange={(e) => setMwoDescription(e.target.value)}
                  placeholder="Detail planned maintenance steps, inspection points, lubrication..."
                  className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                  required
                />
              </div>

              {/* Spare Parts Allocation */}
              <div className="border border-slate-200 rounded p-3 bg-slate-50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800 flex items-center gap-1">
                    <Package className="w-3.5 h-3.5 text-blue-600" />
                    Spare Parts Allocation (Deducted upon completion)
                  </span>
                </div>

                <div className="flex gap-2">
                  <select
                    value={selectedSpareItemId}
                    onChange={(e) => setSelectedSpareItemId(e.target.value)}
                    className="flex-1 border border-slate-300 rounded px-2.5 py-1 text-xs bg-white"
                  >
                    <option value="">-- Select Spare Part Item --</option>
                    {sparePartsList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} - {p.name} ({p.standardCost} br)
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={sparePartQty}
                    onChange={(e) => setSparePartQty(Number(e.target.value))}
                    className="w-16 border border-slate-300 rounded px-2 py-1 text-xs text-right"
                  />
                  <button
                    type="button"
                    onClick={handleAddSparePart}
                    className="px-2.5 py-1 text-xs font-semibold bg-slate-200 hover:bg-slate-300 rounded text-slate-800"
                  >
                    Add
                  </button>
                </div>

                {stagedParts.length > 0 && (
                  <div className="divide-y divide-slate-200 mt-2 bg-white rounded border border-slate-200">
                    {stagedParts.map((p, idx) => (
                      <div key={idx} className="p-2 flex justify-between items-center text-[11px]">
                        <div>
                          <strong>{p.itemName}</strong> × {p.quantity} pcs
                        </div>
                        <div className="flex items-center gap-2 font-mono">
                          <span>{p.cost.toFixed(2)} br</span>
                          <button
                            type="button"
                            onClick={() => setStagedParts((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-rose-600 hover:text-rose-800"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsScheduleModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold shadow-2xs"
                >
                  Confirm Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Report Equipment Breakdown */}
      {isBreakdownModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-rose-700 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  Report Line / Asset Breakdown
                </h3>
                <p className="text-xs text-slate-500">Flags machine downtime and auto-generates emergency work order</p>
              </div>
              <button
                onClick={() => setIsBreakdownModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleBreakdownSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Failed Machine / Equipment</label>
                <select
                  value={breakdownEquipId}
                  onChange={(e) => setBreakdownEquipId(e.target.value)}
                  className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-rose-600 bg-white"
                  required
                >
                  {equipment.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({e.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Failure Symptoms & Root Trigger</label>
                <textarea
                  rows={3}
                  value={breakdownReason}
                  onChange={(e) => setBreakdownReason(e.target.value)}
                  placeholder="Describe failure (e.g. Motor tripping on thermal overload, seal blowout, hydraulic leak)..."
                  className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-rose-600"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsBreakdownModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded font-semibold shadow-2xs"
                >
                  Post Breakdown Alert
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Complete Maintenance Order */}
      {completingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Complete Maintenance Work Order
                </h3>
                <p className="text-xs text-slate-500 font-mono">{completingOrder.workOrderNumber} · {completingOrder.equipmentName}</p>
              </div>
              <button
                onClick={() => setCompletingOrder(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCompleteSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Actual Downtime Hours</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={downtimeHoursInput}
                  onChange={(e) => setDowntimeHoursInput(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-emerald-600"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Technician Sign-Off Notes</label>
                <textarea
                  rows={3}
                  value={completionNotes}
                  onChange={(e) => setCompletionNotes(e.target.value)}
                  placeholder="Notes on calibration, torque check, test runs, restored operational status..."
                  className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-emerald-600"
                  required
                />
              </div>

              {completingOrder.sparePartsUsed && completingOrder.sparePartsUsed.length > 0 && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-emerald-800 text-[11px] space-y-1">
                  <strong className="block">Spare Parts to be Deducted from Inventory:</strong>
                  {completingOrder.sparePartsUsed.map((p, idx) => (
                    <div key={idx}>
                      • {p.itemName} ({p.quantity} pcs) — {p.cost.toFixed(2)} br
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setCompletingOrder(null)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-semibold shadow-2xs"
                >
                  Confirm Completion & Restore Equipment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
