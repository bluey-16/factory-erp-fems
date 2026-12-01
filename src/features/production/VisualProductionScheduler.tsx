import React, { useState, useMemo, useEffect } from 'react';
import {
  CalendarDays,
  Kanban,
  Clock,
  Layers,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Filter,
  ArrowRight,
  Factory,
  Search,
  MoveRight,
  GripVertical,
  Sliders,
  Calendar,
  X,
  ShieldAlert,
  Play,
  RotateCcw,
  Sparkles,
  Info,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { ProductionOrder, ProductionOrderStatus } from '../../types/erp';
import { StatusBadge } from '../../components/shared/StatusBadge';

const WORK_CENTERS = [
  { id: 'ALL', name: 'All Production Lines & Work Centers', maxHours: 120 },
  { id: 'WC-REACTOR-01', name: 'Primary Mixing Vessel R-101', code: 'R-101', maxHours: 40, color: 'border-l-blue-500' },
  { id: 'WC-LINE-FILL-01', name: 'Automatic Bottling Line L-01', code: 'LINE-01', maxHours: 40, color: 'border-l-indigo-500' },
  { id: 'WC-EXTRUDER-01', name: 'Duplex Vacuum Plodder Extruder', code: 'EXT-01', maxHours: 40, color: 'border-l-amber-500' },
];

const STAGES: { id: ProductionOrderStatus; label: string; bg: string; dot: string }[] = [
  { id: 'draft', label: 'Draft & Planning', bg: 'bg-slate-50', dot: 'bg-slate-400' },
  { id: 'approved', label: 'Approved & Staged', bg: 'bg-blue-50/50', dot: 'bg-blue-500' },
  { id: 'released', label: 'Released to Line', bg: 'bg-indigo-50/50', dot: 'bg-indigo-500' },
  { id: 'in_production', label: 'In Execution', bg: 'bg-amber-50/50', dot: 'bg-amber-500' },
  { id: 'quality_hold', label: 'Quality Hold / QC Gate', bg: 'bg-rose-50/50', dot: 'bg-rose-500' },
  { id: 'completed', label: 'Completed & Released', bg: 'bg-emerald-50/50', dot: 'bg-emerald-500' },
];

export const VisualProductionScheduler: React.FC<{
  onSelectOrder?: (order: ProductionOrder) => void;
}> = ({ onSelectOrder }) => {
  const {
    productionOrders,
    updateProductionOrderStatus,
    rescheduleProductionOrder,
    equipment,
  } = useErp();

  const [viewMode, setViewMode] = useState<'timeline' | 'kanban'>('timeline');
  const [selectedWorkCenter, setSelectedWorkCenter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterUrgency, setFilterUrgency] = useState<'all' | 'due_soon' | 'holds'>('all');

  // Drag and drop state
  const [draggingOrderId, setDraggingOrderId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<ProductionOrderStatus | null>(null);

  // Reschedule Modal
  const [editingOrder, setEditingOrder] = useState<ProductionOrder | null>(null);
  const [rescheduleStartDate, setRescheduleStartDate] = useState('');
  const [rescheduleEndDate, setRescheduleEndDate] = useState('');
  const [rescheduleLine, setRescheduleLine] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && editingOrder) {
        setEditingOrder(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingOrder]);

  // Fixed reference base timeline date: 2026-10-09 to 2026-10-16 (8 days lookahead)
  const timelineDates = useMemo(() => {
    const dates = [];
    const base = new Date('2026-10-09T00:00:00Z');
    for (let i = 0; i < 8; i++) {
      const d = new Date(base.getTime() + i * 86400000);
      dates.push({
        iso: d.toISOString().split('T')[0],
        dayName: d.toLocaleDateString('en-US', { weekday: 'short' }),
        formatted: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        isToday: d.toISOString().split('T')[0] === '2026-10-11',
      });
    }
    return dates;
  }, []);

  // Filter orders
  const filteredOrders = useMemo(() => {
    return productionOrders.filter((order) => {
      // Work center filter
      const matchesCenter =
        selectedWorkCenter === 'ALL' ||
        order.operations.some((op) => op.workCenterId === selectedWorkCenter);

      // Search
      const matchesSearch =
        order.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        order.targetItemName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (order.assignedLotNumber || '').toLowerCase().includes(searchQuery.toLowerCase());

      // Urgency filter
      let matchesUrgency = true;
      if (filterUrgency === 'holds') {
        matchesUrgency = order.status === 'quality_hold';
      } else if (filterUrgency === 'due_soon') {
        const end = new Date(order.scheduledEndDate).getTime();
        const now = new Date('2026-10-11T12:00:00Z').getTime();
        const hoursLeft = (end - now) / (1000 * 60 * 60);
        matchesUrgency = hoursLeft <= 48 && order.status !== 'completed';
      }

      return matchesCenter && matchesSearch && matchesUrgency;
    });
  }, [productionOrders, selectedWorkCenter, searchQuery, filterUrgency]);

  // Calculate Capacity Utilization per Work Center
  const capacityMetrics = useMemo(() => {
    return WORK_CENTERS.filter((wc) => wc.id !== 'ALL').map((wc) => {
      const allocatedMinutes = productionOrders
        .filter((o) => o.status !== 'completed' && o.status !== 'cancelled')
        .flatMap((o) => o.operations)
        .filter((op) => op.workCenterId === wc.id)
        .reduce((sum, op) => sum + (op.plannedMinutes || 180), 0);

      const allocatedHours = Math.round((allocatedMinutes / 60) * 10) / 10;
      const utilizationPct = Math.min(100, Math.round((allocatedHours / wc.maxHours) * 100));

      return {
        ...wc,
        allocatedHours,
        utilizationPct,
        isOverloaded: utilizationPct >= 90,
      };
    });
  }, [productionOrders]);

  // Handle Drag Start
  const handleDragStart = (e: React.DragEvent, orderId: string) => {
    e.dataTransfer.setData('text/plain', orderId);
    setDraggingOrderId(orderId);
  };

  // Handle Drag Over
  const handleDragOver = (e: React.DragEvent, stage: ProductionOrderStatus) => {
    e.preventDefault();
    if (dragOverStage !== stage) {
      setDragOverStage(stage);
    }
  };

  // Handle Drop
  const handleDrop = (e: React.DragEvent, targetStage: ProductionOrderStatus) => {
    e.preventDefault();
    const orderId = e.dataTransfer.getData('text/plain') || draggingOrderId;
    if (orderId) {
      updateProductionOrderStatus(orderId, targetStage);
    }
    setDraggingOrderId(null);
    setDragOverStage(null);
  };

  // Open Reschedule Modal
  const handleOpenReschedule = (order: ProductionOrder, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingOrder(order);
    setRescheduleStartDate(order.scheduledStartDate.slice(0, 10));
    setRescheduleEndDate(order.scheduledEndDate.slice(0, 10));
    const firstWc = order.operations[0]?.workCenterId || 'WC-LINE-FILL-01';
    setRescheduleLine(firstWc);
  };

  // Save Reschedule
  const handleSaveReschedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    rescheduleProductionOrder(
      editingOrder.id,
      `${rescheduleStartDate}T08:00:00Z`,
      `${rescheduleEndDate}T17:00:00Z`,
      rescheduleLine
    );
    setEditingOrder(null);
  };

  // Quick stage advance helper
  const handleAdvanceStage = (order: ProductionOrder, e: React.MouseEvent) => {
    e.stopPropagation();
    const stageFlow: Record<ProductionOrderStatus, ProductionOrderStatus> = {
      draft: 'approved',
      planned: 'approved',
      approved: 'released',
      released: 'in_production',
      in_production: 'completed',
      paused: 'in_production',
      quality_hold: 'in_production',
      completed: 'closed',
      closed: 'closed',
      cancelled: 'draft',
    };
    const next = stageFlow[order.status];
    if (next) {
      updateProductionOrderStatus(order.id, next);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Header Toolbar & Capacity Overview */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-blue-600" />
                Visual Production Scheduler & Finite Capacity Board
              </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live shop-floor timeline, line load balancing, deadline tracker, and drag-and-drop job card routing
            </p>
          </div>

          {/* Mode Switcher */}
          <div className="flex items-center gap-2">
            <div className="bg-slate-100 p-0.5 rounded-lg flex items-center border border-slate-200 text-xs font-semibold">
              <button
                onClick={() => setViewMode('timeline')}
                className={`px-3 py-1 rounded-md flex items-center gap-1.5 transition-all ${
                  viewMode === 'timeline'
                    ? 'bg-white text-blue-700 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                Timeline Gantt
              </button>
              <button
                onClick={() => setViewMode('kanban')}
                className={`px-3 py-1 rounded-md flex items-center gap-1.5 transition-all ${
                  viewMode === 'kanban'
                    ? 'bg-white text-blue-700 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Kanban className="w-3.5 h-3.5" />
                Workflow Board
              </button>
            </div>
          </div>
        </div>

        {/* Filters and Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded px-2.5 py-1">
              <Factory className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={selectedWorkCenter}
                onChange={(e) => setSelectedWorkCenter(e.target.value)}
                className="bg-transparent text-slate-800 font-semibold focus:outline-hidden cursor-pointer"
              >
                {WORK_CENTERS.map((wc) => (
                  <option key={wc.id} value={wc.id}>
                    {wc.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded border border-slate-200 font-medium">
              <button
                onClick={() => setFilterUrgency('all')}
                className={`px-2 py-1 rounded ${filterUrgency === 'all' ? 'bg-white font-bold text-slate-900 shadow-2xs' : 'text-slate-600'}`}
              >
                All Orders ({productionOrders.length})
              </button>
              <button
                onClick={() => setFilterUrgency('due_soon')}
                className={`px-2 py-1 rounded flex items-center gap-1 ${filterUrgency === 'due_soon' ? 'bg-amber-100 font-bold text-amber-900 shadow-2xs' : 'text-amber-800'}`}
              >
                <Clock className="w-3 h-3 text-amber-600" />
                Due in &le; 48h
              </button>
              <button
                onClick={() => setFilterUrgency('holds')}
                className={`px-2 py-1 rounded flex items-center gap-1 ${filterUrgency === 'holds' ? 'bg-rose-100 font-bold text-rose-900 shadow-2xs' : 'text-rose-700'}`}
              >
                <ShieldAlert className="w-3 h-3 text-rose-600" />
                QC Holds
              </button>
            </div>
          </div>

          <div className="relative min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search WO#, item, lot..."
              className="w-full pl-8 pr-3 py-1 text-xs border border-slate-300 rounded focus:outline-hidden focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* 2. Work Center Line Capacity Meters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          {capacityMetrics.map((line) => (
            <div
              key={line.id}
              className={`p-2.5 rounded-lg border bg-slate-50/70 border-l-4 ${line.color} text-xs`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-slate-900 truncate">{line.name}</span>
                <span
                  className={`font-mono font-bold text-[11px] px-1.5 py-0.2 rounded ${
                    line.utilizationPct > 85
                      ? 'bg-rose-100 text-rose-800'
                      : line.utilizationPct > 65
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {line.utilizationPct}% Load
                </span>
              </div>
              <div className="flex justify-between text-[11px] font-mono text-slate-500 mb-1">
                <span>Allocated: {line.allocatedHours}h</span>
                <span>Capacity: {line.maxHours}h / week</span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    line.utilizationPct > 85
                      ? 'bg-rose-500'
                      : line.utilizationPct > 65
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${line.utilizationPct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. VIEW MODE A: TIMELINE GANTT CAPACITY VIEW */}
      {viewMode === 'timeline' && (
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
          <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-800">Shop Floor Schedule Grid:</span>
              <span className="text-slate-500">October 2026 (7-Day Shift Lookahead)</span>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-blue-500 inline-block" /> In Production
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500 inline-block" /> Released / Staged
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" /> Due &lt; 24h
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" /> Quality Hold
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Completed
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[850px]">
              {/* Timeline Column Headers */}
              <div className="grid grid-cols-12 bg-slate-100/80 border-b border-slate-200 text-xs font-semibold text-slate-700">
                <div className="col-span-4 p-2.5 border-r border-slate-200">
                  Production Line / Job Order
                </div>
                {timelineDates.map((date) => (
                  <div
                    key={date.iso}
                    className={`col-span-1 p-2 text-center border-r border-slate-200 last:border-r-0 ${
                      date.isToday ? 'bg-blue-100 text-blue-900 font-bold ring-1 ring-blue-400 inset-0' : ''
                    }`}
                  >
                    <div className="text-[10px] uppercase text-slate-500">{date.dayName}</div>
                    <div className="text-[11px] font-mono">{date.formatted}</div>
                    {date.isToday && (
                      <span className="text-[9px] px-1 bg-blue-600 text-white rounded font-sans">
                        TODAY
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {/* Rows grouped by work center */}
              {WORK_CENTERS.filter((wc) => wc.id !== 'ALL').map((wc) => {
                const lineOrders = filteredOrders.filter((o) =>
                  o.operations.some((op) => op.workCenterId === wc.id)
                );

                return (
                  <div key={wc.id} className="border-b border-slate-200 last:border-b-0">
                    {/* Line Header */}
                    <div className="bg-slate-50/60 px-3 py-1.5 font-bold text-xs text-slate-800 flex items-center justify-between border-b border-slate-100">
                      <span className="flex items-center gap-2">
                        <Factory className="w-3.5 h-3.5 text-slate-500" />
                        {wc.name} ({wc.code})
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        {lineOrders.length} Orders Scheduled
                      </span>
                    </div>

                    {/* Order Rows on this line */}
                    {lineOrders.length === 0 ? (
                      <div className="grid grid-cols-12 py-3 px-3 text-xs text-slate-400 italic">
                        <div className="col-span-4">No work orders currently loaded on this work center.</div>
                        <div className="col-span-8 flex items-center justify-center text-[11px] text-slate-300">
                          Capacity Available
                        </div>
                      </div>
                    ) : (
                      lineOrders.map((order) => {
                        // Calculate start and end offset in 8-day grid
                        const startIso = order.scheduledStartDate.slice(0, 10);
                        const endIso = order.scheduledEndDate.slice(0, 10);

                        let startColIdx = timelineDates.findIndex((d) => d.iso === startIso);
                        let endColIdx = timelineDates.findIndex((d) => d.iso === endIso);

                        if (startColIdx === -1) startColIdx = 0;
                        if (endColIdx === -1) endColIdx = timelineDates.length - 1;
                        if (endColIdx < startColIdx) endColIdx = startColIdx;

                        const colSpan = Math.max(1, endColIdx - startColIdx + 1);

                        const progressPct =
                          order.plannedQuantity > 0
                            ? Math.min(100, Math.round((order.actualGoodOutputQty / order.plannedQuantity) * 100))
                            : 0;

                        const isHold = order.status === 'quality_hold';
                        const isDone = order.status === 'completed';

                        return (
                          <div
                            key={order.id}
                            className="grid grid-cols-12 border-b border-slate-100 hover:bg-slate-50/50 transition-colors py-2 items-center text-xs"
                          >
                            {/* Left col: Order Info */}
                            <div className="col-span-4 px-3 flex flex-col justify-center">
                              <div className="flex items-center justify-between">
                                <span
                                  onClick={() => onSelectOrder?.(order)}
                                  className="font-mono font-bold text-blue-700 hover:underline cursor-pointer flex items-center gap-1"
                                >
                                  {order.orderNumber}
                                </span>
                                <StatusBadge status={order.status} size="sm" />
                              </div>
                              <div className="font-semibold text-slate-900 truncate mt-0.5">
                                {order.targetItemName}
                              </div>
                              <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 mt-0.5">
                                <span>{order.plannedQuantity} {order.targetUnit}</span>
                                <span>Output: {order.actualGoodOutputQty}</span>
                              </div>
                            </div>

                            {/* Right 8 cols: Horizontal Gantt Bar */}
                            <div className="col-span-8 px-2 relative h-9 flex items-center">
                              {/* Background grid day dividers */}
                              <div className="absolute inset-0 grid grid-cols-8 pointer-events-none">
                                {timelineDates.map((_, i) => (
                                  <div key={i} className="border-r border-slate-100 last:border-r-0 h-full" />
                                ))}
                              </div>

                              {/* Gantt Bar positioned relative to start and end dates */}
                              <div
                                style={{
                                  left: `${(startColIdx / 8) * 100}%`,
                                  width: `${(colSpan / 8) * 100}%`,
                                }}
                                onClick={() => handleOpenReschedule(order)}
                                className={`absolute h-8 rounded-md px-2 py-1 shadow-2xs border cursor-pointer hover:shadow-md transition-all flex flex-col justify-between overflow-hidden ${
                                  isHold
                                    ? 'bg-rose-100 border-rose-300 text-rose-950 ring-1 ring-rose-400'
                                    : isDone
                                    ? 'bg-emerald-100 border-emerald-300 text-emerald-950'
                                    : order.status === 'in_production'
                                    ? 'bg-blue-100 border-blue-300 text-blue-950'
                                    : 'bg-indigo-50 border-indigo-200 text-indigo-950'
                                }`}
                                title="Click to reschedule dates or change line"
                              >
                                <div className="flex items-center justify-between text-[11px] font-bold leading-none truncate">
                                  <span className="truncate">{order.orderNumber}</span>
                                  <span className="font-mono text-[10px] shrink-0 ml-1">
                                    {progressPct}%
                                  </span>
                                </div>

                                {/* Progress bar inside Gantt pill */}
                                <div className="w-full bg-black/10 rounded-full h-1 overflow-hidden mt-0.5">
                                  <div
                                    className={`h-full rounded-full ${
                                      isHold ? 'bg-rose-600' : isDone ? 'bg-emerald-600' : 'bg-blue-600'
                                    }`}
                                    style={{ width: `${progressPct}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 4. VIEW MODE B: DRAG-AND-DROP KANBAN STAGE BOARD */}
      {viewMode === 'kanban' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <span className="flex items-center gap-1.5 font-medium">
              <GripVertical className="w-3.5 h-3.5 text-slate-400" />
              Drag and drop job cards between stage columns to advance work order status:
            </span>
            <span className="text-slate-400 font-mono text-[11px]">
              {filteredOrders.length} Total Filtered Orders
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            {STAGES.map((stage) => {
              const stageOrders = filteredOrders.filter((o) => {
                if (stage.id === 'draft') return o.status === 'draft' || o.status === 'planned';
                return o.status === stage.id;
              });

              const isDropTarget = dragOverStage === stage.id;

              return (
                <div
                  key={stage.id}
                  onDragOver={(e) => handleDragOver(e, stage.id)}
                  onDrop={(e) => handleDrop(e, stage.id)}
                  className={`rounded-lg border transition-all flex flex-col min-h-[420px] ${
                    isDropTarget
                      ? 'border-blue-500 bg-blue-50/70 ring-2 ring-blue-400'
                      : 'border-slate-200 bg-slate-50/50'
                  }`}
                >
                  {/* Column Header */}
                  <div className="p-2.5 border-b border-slate-200 bg-white rounded-t-lg flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${stage.dot}`} />
                      <span className="font-bold text-xs text-slate-800 leading-tight">
                        {stage.label}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-semibold px-1.5 py-0.2 bg-slate-100 rounded text-slate-700">
                      {stageOrders.length}
                    </span>
                  </div>

                  {/* Cards container */}
                  <div className="p-2 space-y-2.5 flex-1 overflow-y-auto max-h-[580px]">
                    {stageOrders.length === 0 ? (
                      <div className="h-32 flex items-center justify-center border-2 border-dashed border-slate-200 rounded text-[11px] text-slate-400 text-center px-2">
                        Drop orders here to set as {stage.label}
                      </div>
                    ) : (
                      stageOrders.map((order) => {
                        const progressPct =
                          order.plannedQuantity > 0
                            ? Math.min(100, Math.round((order.actualGoodOutputQty / order.plannedQuantity) * 100))
                            : 0;

                        const primaryWc = order.operations[0]?.workCenterName || 'Primary Mixing Vessel R-101';

                        return (
                          <div
                            key={order.id}
                            draggable
                            onDragStart={(e) => handleDragStart(e, order.id)}
                            onClick={() => onSelectOrder?.(order)}
                            className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs hover:shadow-md cursor-grab active:cursor-grabbing transition-all space-y-2 group"
                          >
                            {/* Card Top */}
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-bold text-blue-700 text-xs">
                                {order.orderNumber}
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => handleOpenReschedule(order, e)}
                                  className="text-slate-400 hover:text-slate-700 p-0.5 rounded"
                                  title="Reschedule / Edit Dates"
                                >
                                  <Sliders className="w-3 h-3" />
                                </button>
                                <StatusBadge status={order.status} size="sm" />
                              </div>
                            </div>

                            {/* Item Title */}
                            <div>
                              <div className="font-semibold text-xs text-slate-900 leading-snug line-clamp-2">
                                {order.targetItemName}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono mt-0.5 flex items-center gap-1">
                                <Factory className="w-3 h-3 text-slate-400 shrink-0" />
                                <span className="truncate">{primaryWc}</span>
                              </div>
                            </div>

                            {/* Batch & Progress */}
                            <div className="space-y-1 pt-1 border-t border-slate-100 text-[11px]">
                              <div className="flex justify-between font-mono text-slate-600">
                                <span>Batch: {order.plannedQuantity} {order.targetUnit}</span>
                                <span>{progressPct}%</span>
                              </div>
                              <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                                <div
                                  className="bg-blue-600 h-full rounded-full transition-all"
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>
                            </div>

                            {/* Deadline Countdown & Advance Action */}
                            <div className="flex items-center justify-between pt-1 text-[11px]">
                              <span className="flex items-center gap-1 text-slate-500 font-mono">
                                <Clock className="w-3 h-3 text-slate-400" />
                                Due {order.scheduledEndDate.slice(5, 10)}
                              </span>

                              {stage.id !== 'completed' && (
                                <button
                                  onClick={(e) => handleAdvanceStage(order, e)}
                                  className="px-2 py-0.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded text-[10px] font-bold flex items-center gap-0.5 transition-colors"
                                  title="Advance to next stage"
                                >
                                  Next <ArrowRight className="w-2.5 h-2.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. RESCHEDULE & WORK CENTER MODAL */}
      {editingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingOrder(null);
          }}
        >
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-md w-full p-5 text-xs animate-in fade-in zoom-in-95 duration-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-blue-600" />
                Reschedule Work Order: {editingOrder.orderNumber}
              </h3>
              <button
                onClick={() => setEditingOrder(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveReschedule} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Product</label>
                <div className="p-2 bg-slate-50 border border-slate-200 rounded font-medium text-slate-800">
                  {editingOrder.targetItemName} ({editingOrder.plannedQuantity} {editingOrder.targetUnit})
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Scheduled Start Date</label>
                  <input
                    type="date"
                    value={rescheduleStartDate}
                    onChange={(e) => setRescheduleStartDate(e.target.value)}
                    className="w-full border border-slate-300 rounded p-1.5 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target Deadline</label>
                  <input
                    type="date"
                    value={rescheduleEndDate}
                    onChange={(e) => setRescheduleEndDate(e.target.value)}
                    className="w-full border border-slate-300 rounded p-1.5 font-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Assigned Work Center / Line</label>
                <select
                  value={rescheduleLine}
                  onChange={(e) => setRescheduleLine(e.target.value)}
                  className="w-full border border-slate-300 rounded p-1.5 font-semibold text-slate-900"
                >
                  <option value="WC-REACTOR-01">Primary Mixing Vessel R-101 (Mixing/Reacting)</option>
                  <option value="WC-LINE-FILL-01">Automatic Bottling Line L-01 (Bottles & Liquid)</option>
                  <option value="WC-EXTRUDER-01">Duplex Vacuum Plodder Extruder (Soap & Stamping)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Current Order Status</label>
                <select
                  value={editingOrder.status}
                  onChange={(e) => updateProductionOrderStatus(editingOrder.id, e.target.value as any)}
                  className="w-full border border-slate-300 rounded p-1.5"
                >
                  <option value="draft">Draft / Planning</option>
                  <option value="approved">Approved & Staged</option>
                  <option value="released">Released to Floor</option>
                  <option value="in_production">In Production</option>
                  <option value="quality_hold">Quality Hold</option>
                  <option value="completed">Completed & Released</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium shadow-2xs"
                >
                  Save Schedule Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
