import React, { useState, useEffect } from 'react';
import {
  Factory,
  Play,
  Pause,
  CheckCircle2,
  Clock,
  Layers,
  FileText,
  AlertTriangle,
  Plus,
  ShieldCheck,
  PackagePlus,
  Check,
  X,
  CalendarDays,
  Boxes,
  PackageCheck,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { ProductionOrder, ProductionOrderComponent } from '../../types/erp';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { VisualProductionScheduler } from './VisualProductionScheduler';

export const ProductionPage: React.FC = () => {
  const {
    productionOrders,
    approveProductionOrder,
    releaseProductionOrder,
    updateOperationStatus,
    reserveOrderComponents,
    issueComponentMaterial,
    issueAllEligibleComponents,
    recordProductionOutput,
    inventoryBalances,
    locations,
    warehouses,
  } = useErp();

  const [activeTab, setActiveTab] = useState<'scheduler' | 'traveler'>('scheduler');
  const [selectedOrderId, setSelectedOrderId] = useState<string>(productionOrders[0]?.id || '');
  const [outputModalOpen, setOutputModalOpen] = useState(false);
  const [goodOutputQty, setGoodOutputQty] = useState(2470);
  const [rejectedQty, setRejectedQty] = useState(15);
  const [scrapQty, setScrapQty] = useState(10);

  // Material Issue Modal State
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [selectedComponent, setSelectedComponent] = useState<ProductionOrderComponent | null>(null);
  const [selectedBalanceId, setSelectedBalanceId] = useState<string>('');
  const [quantityToIssue, setQuantityToIssue] = useState<number>(0);
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && outputModalOpen) {
        setOutputModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [outputModalOpen]);

  const currentOrder = productionOrders.find((o) => o.id === selectedOrderId) || productionOrders[0];

  const handleRecordOutputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrder) return;
    const res = recordProductionOutput(currentOrder.id, goodOutputQty, rejectedQty, scrapQty);
    if (!res.success) {
      setFeedbackMessage({ type: 'error', text: res.message });
      return;
    }
    setOutputModalOpen(false);
    setFeedbackMessage({
      type: 'success',
      text: `Successfully recorded ${goodOutputQty} ${currentOrder.targetUnit} output for work order ${currentOrder.orderNumber}. Finished goods lot ${currentOrder.assignedLotNumber} posted to inventory.`,
    });
  };

  const handleReserveMaterials = () => {
    if (!currentOrder) return;
    const res = reserveOrderComponents(currentOrder.id);
    setFeedbackMessage({
      type: res.success ? 'success' : 'error',
      text: res.message,
    });
  };

  const handleBatchIssue = () => {
    if (!currentOrder) return;
    const res = issueAllEligibleComponents(currentOrder.id);
    setFeedbackMessage({
      type: res.success ? 'success' : 'error',
      text: res.message,
    });
  };

  const handleOpenIssueModal = (comp: ProductionOrderComponent) => {
    setSelectedComponent(comp);
    const needed = Math.max(0, Number((comp.theoreticalQty - comp.issuedQty).toFixed(2)));
    const eligibleBalances = inventoryBalances.filter((b) => {
      if (b.itemId !== comp.itemId) return false;
      if (b.status === 'quarantined' || b.quarantined > 0 || b.status === 'blocked' || b.status === 'damaged' || b.status === 'expired') return false;
      const usable = Math.max(0, b.onHand - b.quarantined - b.blocked);
      return usable > 0;
    });
    const defaultBal = eligibleBalances[0];
    if (defaultBal) {
      setSelectedBalanceId(defaultBal.id);
      const usable = Math.max(0, defaultBal.onHand - defaultBal.quarantined - defaultBal.blocked);
      setQuantityToIssue(Math.min(needed, usable));
    } else {
      setSelectedBalanceId('');
      setQuantityToIssue(needed);
    }
    setIssueModalOpen(true);
  };

  const handleSingleIssueSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrder || !selectedComponent || !selectedBalanceId) return;
    const res = issueComponentMaterial({
      orderId: currentOrder.id,
      componentId: selectedComponent.id,
      inventoryBalanceId: selectedBalanceId,
      quantityToIssue,
    });
    if (res.success) {
      setIssueModalOpen(false);
      setSelectedComponent(null);
      setFeedbackMessage({ type: 'success', text: res.message });
    } else {
      setFeedbackMessage({ type: 'error', text: res.message });
    }
  };

  const handleSelectOrderFromScheduler = (order: ProductionOrder) => {
    setSelectedOrderId(order.id);
    setActiveTab('traveler');
  };

  const hasUnissuedComponents = Boolean(
    currentOrder &&
    currentOrder.components.some((c) => c.theoreticalQty > 0 && c.issuedQty < c.theoreticalQty)
  );

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Shop Floor Execution & Work Orders
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Job cards, machine operations routing, lot-based material consumption, and yield reconciliation
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {currentOrder && currentOrder.status === 'draft' && (
            <button
              onClick={() => approveProductionOrder(currentOrder.id)}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded shadow-2xs whitespace-nowrap"
            >
              Approve Order
            </button>
          )}

          {currentOrder && currentOrder.status === 'approved' && (
            <button
              onClick={() => releaseProductionOrder(currentOrder.id)}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded shadow-2xs whitespace-nowrap"
            >
              Release to Shop Floor
            </button>
          )}

          {currentOrder && (currentOrder.status === 'approved' || currentOrder.status === 'released' || currentOrder.status === 'in_production') && (
            <button
              onClick={handleReserveMaterials}
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded flex items-center gap-1.5 shadow-2xs whitespace-nowrap"
              title="Allocate and reserve available warehouse lots for this order"
            >
              <PackageCheck className="w-3.5 h-3.5 text-blue-600" />
              <span>Reserve Materials</span>
            </button>
          )}

          {currentOrder && (currentOrder.status === 'released' || currentOrder.status === 'in_production') && (
            <button
              onClick={handleBatchIssue}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1.5 shadow-2xs whitespace-nowrap"
              title="Issue all available components from inventory to shop floor"
            >
              <Boxes className="w-3.5 h-3.5" />
              <span>Batch Issue Materials</span>
            </button>
          )}

          {currentOrder && (currentOrder.status === 'in_production' || currentOrder.status === 'released') && (
            <button
              onClick={() => {
                setGoodOutputQty(currentOrder.plannedQuantity);
                setOutputModalOpen(true);
              }}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded flex items-center gap-1.5 shadow-2xs whitespace-nowrap"
            >
              <PackagePlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Record Actual Output & Complete</span>
              <span className="sm:hidden">Record Output</span>
            </button>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackMessage && (
        <div
          className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
            feedbackMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedbackMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{feedbackMessage.text}</span>
          </div>
          <button
            onClick={() => setFeedbackMessage(null)}
            className="text-slate-400 hover:text-slate-600 p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('scheduler')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'scheduler'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <CalendarDays className="w-3.5 h-3.5" />
          Visual Production Scheduler (Timeline & Kanban)
        </button>
        <button
          onClick={() => setActiveTab('traveler')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'traveler'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Shop Floor Job Traveler & Machine Routing ({productionOrders.length})
        </button>
      </div>

      {activeTab === 'scheduler' && (
        <VisualProductionScheduler onSelectOrder={handleSelectOrderFromScheduler} />
      )}

      {activeTab === 'traveler' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Orders List */}
          <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs space-y-2">
            <div className="flex items-center justify-between px-1 mb-2">
            <span className="text-xs font-bold text-slate-800 uppercase">
              Production Orders ({productionOrders.length})
            </span>
          </div>

          <div className="space-y-2">
            {productionOrders.map((order) => {
              const isSelected = order.id === currentOrder?.id;

              return (
                <div
                  key={order.id}
                  onClick={() => setSelectedOrderId(order.id)}
                  className={`p-3 rounded-lg border text-xs cursor-pointer transition-all ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/40 shadow-xs ring-1 ring-blue-600/20'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono font-bold text-blue-700">{order.orderNumber}</span>
                    <StatusBadge status={order.status} />
                  </div>

                  <div className="font-semibold text-slate-900 truncate">
                    {order.targetItemName}
                  </div>

                  <div className="mt-1 flex items-center justify-between text-slate-500 font-mono text-[11px]">
                    <span>Batch: {order.plannedQuantity} {order.targetUnit}</span>
                    <span className="text-slate-400">Lot: {order.assignedLotNumber.slice(-8)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right 2 Columns: Selected Order Traveler & Routing Sheet */}
        {currentOrder && (
          <div className="lg:col-span-2 space-y-5">
            {/* Header info card */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs text-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-3 gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-slate-900 font-mono">
                      {currentOrder.orderNumber}
                    </span>
                    <StatusBadge status={currentOrder.status} size="md" />
                  </div>
                  <div className="text-slate-600 font-medium mt-0.5">
                    Target: {currentOrder.targetItemName} ({currentOrder.targetItemCode})
                  </div>
                </div>

                <div className="text-right font-mono text-slate-600">
                  <div>Assigned Production Lot: <strong className="text-slate-900">{currentOrder.assignedLotNumber}</strong></div>
                  <div className="text-[11px] text-slate-500">Locked Recipe: v{currentOrder.formulaVersion}</div>
                </div>
              </div>

              {/* Progress & metrics */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 p-3 rounded border border-slate-200">
                <div>
                  <span className="text-slate-500">Planned Batch Output:</span>
                  <div className="font-mono font-bold text-slate-900">
                    {currentOrder.plannedQuantity} {currentOrder.targetUnit}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Actual Good Output:</span>
                  <div className="font-mono font-bold text-emerald-700">
                    {currentOrder.actualGoodOutputQty} {currentOrder.targetUnit}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Reject & Scrap Recorded:</span>
                  <div className="font-mono font-bold text-rose-700">
                    {currentOrder.rejectedQty + currentOrder.scrapQty} {currentOrder.targetUnit}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Actual Cost Recorded:</span>
                  <div className="font-mono font-bold text-slate-900">
                    ${currentOrder.actualCostRecorded > 0 ? currentOrder.actualCostRecorded.toFixed(2) : currentOrder.standardCostEstimate.toFixed(2)}
                  </div>
                </div>
              </div>
            </div>

            {/* Shop Floor Work Center Operations (Routing) */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Factory className="w-4 h-4 text-blue-600" />
                  Work Center Operations Routing
                </h3>
                <span className="text-slate-500">Sequential Operation Stages</span>
              </div>

              <div className="space-y-3">
                {currentOrder.operations.map((op) => {
                  return (
                    <div
                      key={op.id}
                      className="p-3 rounded-lg border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-700 font-bold flex items-center justify-center shrink-0 font-mono text-xs">
                          {op.sequence}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">{op.name}</div>
                          <div className="text-slate-500 text-[11px]">
                            Work Center: <strong className="text-slate-700">{op.workCenterName}</strong>
                            {op.assignedOperator && ` · Operator: ${op.assignedOperator}`}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <StatusBadge status={op.status} />

                        {/* Interactive operation state triggers */}
                        {op.status === 'ready' && (
                          <button
                            onClick={() => updateOperationStatus(currentOrder.id, op.id, 'in_progress')}
                            className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded text-[11px] flex items-center gap-1"
                          >
                            <Play className="w-3 h-3" /> Start Op
                          </button>
                        )}

                        {op.status === 'in_progress' && (
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => updateOperationStatus(currentOrder.id, op.id, 'paused')}
                              className="px-2 py-1 bg-amber-500 hover:bg-amber-600 text-white font-medium rounded text-[11px] flex items-center gap-1"
                            >
                              <Pause className="w-3 h-3" /> Pause
                            </button>
                            <button
                              onClick={() => updateOperationStatus(currentOrder.id, op.id, 'completed')}
                              className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded text-[11px] flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Complete
                            </button>
                          </div>
                        )}

                        {op.status === 'completed' && (
                          <span className="text-emerald-700 font-medium text-[11px] flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" /> Op Finished
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Material Consumption & Batch Issue Reconciliation */}
            {currentOrder.components.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden text-xs">
                <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-slate-800">
                      Material Issue & Lot Consumption Reconciliation
                    </span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Explicit material issuance deducts inventory balances and posts authoritative stock movements.
                    </p>
                  </div>
                  {(currentOrder.status === 'released' || currentOrder.status === 'in_production') && (
                    <button
                      onClick={handleBatchIssue}
                      className="px-2.5 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1 shadow-2xs self-start sm:self-auto"
                    >
                      <Boxes className="w-3.5 h-3.5" />
                      Issue All Available Lots
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="py-2 px-3">Item / Chemical</th>
                        <th className="py-2 px-3">Addition Stage</th>
                        <th className="py-2 px-3">Allocated Lots</th>
                        <th className="py-2 px-3 text-right">Theoretical Qty</th>
                        <th className="py-2 px-3 text-right">Reserved</th>
                        <th className="py-2 px-3 text-right">Physically Issued</th>
                        <th className="py-2 px-3 text-right">Actual Consumed</th>
                        <th className="py-2 px-3 text-center">Status</th>
                        <th className="py-2 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {currentOrder.components.map((c) => {
                        const isFullyIssued = c.issuedQty >= c.theoreticalQty;
                        const isPartiallyIssued = c.issuedQty > 0 && c.issuedQty < c.theoreticalQty;
                        const isReserved = (c.reservedQty || 0) > 0;

                        return (
                          <tr key={c.id} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-medium text-slate-900">
                              <span className="font-mono text-blue-600">{c.itemCode}</span>
                              <div>{c.itemName}</div>
                            </td>
                            <td className="py-2 px-3 text-slate-600 font-mono text-[11px]">
                              {c.stage}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-600 text-[11px]">
                              {c.allocatedLotNumbers.length > 0
                                ? c.allocatedLotNumbers.join(', ')
                                : <span className="text-slate-400 italic">None allocated</span>}
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-slate-600">
                              {c.theoreticalQty} {c.unit}
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-indigo-700 font-medium">
                              {(c.reservedQty || 0) > 0 ? `${c.reservedQty} ${c.unit}` : '—'}
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-slate-900 font-semibold">
                              {c.issuedQty} {c.unit}
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-slate-900 font-bold">
                              {c.actualConsumedQty} {c.unit}
                            </td>
                            <td className="py-2 px-3 text-center">
                              {isFullyIssued ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-100 text-emerald-800">
                                  Fully Issued
                                </span>
                              ) : isPartiallyIssued ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-amber-100 text-amber-800">
                                  Partial ({c.issuedQty}/{c.theoreticalQty})
                                </span>
                              ) : isReserved ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-blue-100 text-blue-800">
                                  Reserved
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-rose-100 text-rose-800">
                                  Pending Issue
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-right">
                              {(currentOrder.status === 'released' || currentOrder.status === 'in_production') && !isFullyIssued ? (
                                <button
                                  onClick={() => handleOpenIssueModal(c)}
                                  className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-medium text-[11px] inline-flex items-center gap-1 shadow-2xs"
                                >
                                  <Boxes className="w-3 h-3" />
                                  Issue Lot
                                </button>
                              ) : isFullyIssued ? (
                                <span className="text-emerald-700 font-medium text-[11px] inline-flex items-center gap-1">
                                  <Check className="w-3 h-3" /> Ready
                                </span>
                              ) : (
                                <span className="text-slate-400 text-[11px]">
                                  Order {currentOrder.status}
                                </span>
                              )}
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
        )}
      </div>
      )}

      {/* MODAL: Issue Material Lot to Work Order */}
      {issueModalOpen && selectedComponent && currentOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIssueModalOpen(false);
          }}
        >
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-lg w-full p-5 text-xs animate-in fade-in zoom-in-95 duration-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Issue Component Lot to Work Order
                </h3>
                <p className="text-slate-500 mt-0.5">
                  Deducts raw material inventory balance and records authoritative stock movement.
                </p>
              </div>
              <button onClick={() => setIssueModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="my-3 p-3 bg-slate-50 rounded border border-slate-200 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Component:</span>
                <span className="font-semibold text-slate-900">{selectedComponent.itemName} ({selectedComponent.itemCode})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Target Stage:</span>
                <span className="font-mono text-slate-700">{selectedComponent.stage}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Theoretical Planned:</span>
                <span className="font-mono text-slate-900">{selectedComponent.theoreticalQty} {selectedComponent.unit}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Already Issued:</span>
                <span className="font-mono text-emerald-700 font-semibold">{selectedComponent.issuedQty} {selectedComponent.unit}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1 font-semibold">
                <span className="text-slate-700">Remaining Required:</span>
                <span className="font-mono text-blue-600">
                  {Math.max(0, Number((selectedComponent.theoreticalQty - selectedComponent.issuedQty).toFixed(2)))} {selectedComponent.unit}
                </span>
              </div>
            </div>

            {(() => {
              const todayIso = new Date().toISOString().split('T')[0];
              const eligibleBalances = inventoryBalances.filter((b) => {
                if (b.itemId !== selectedComponent.itemId) return false;
                if (b.status === 'quarantined' || b.quarantined > 0 || b.status === 'blocked' || b.status === 'damaged' || b.status === 'expired') return false;
                if (b.expiryDate && b.expiryDate < todayIso) return false;
                const usable = Math.max(0, b.onHand - b.quarantined - b.blocked);
                return usable > 0;
              });

              if (eligibleBalances.length === 0) {
                return (
                  <div className="p-4 bg-rose-50 border border-rose-200 rounded text-rose-900 space-y-2">
                    <div className="flex items-center gap-2 font-semibold">
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                      No Usable Inventory Lots Available
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      All lots for {selectedComponent.itemCode} are currently depleted, expired, or locked under Quarantine QC hold. Under ERP integrity rules, raw material cannot be issued until released from QC or replenished via Procurement.
                    </p>
                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setIssueModalOpen(false)}
                        className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <form onSubmit={handleSingleIssueSubmit} className="space-y-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Select Available Warehouse Lot (Usable Stock Only)
                    </label>
                    <select
                      value={selectedBalanceId}
                      onChange={(e) => {
                        setSelectedBalanceId(e.target.value);
                        const bal = eligibleBalances.find((b) => b.id === e.target.value);
                        if (bal) {
                          const usable = Math.max(0, bal.onHand - bal.quarantined - bal.blocked);
                          const needed = Math.max(0, Number((selectedComponent.theoreticalQty - selectedComponent.issuedQty).toFixed(2)));
                          setQuantityToIssue(Math.min(needed, usable));
                        }
                      }}
                      className="w-full border border-slate-300 rounded p-2 text-slate-800 text-xs"
                      required
                    >
                      {eligibleBalances.map((b) => {
                        const usable = Math.max(0, b.onHand - b.quarantined - b.blocked);
                        return (
                          <option key={b.id} value={b.id}>
                            Lot: {b.lotNumber || 'N/A'} — Warehouse: {b.warehouseId} ({b.locationId}) — Usable: {usable} {b.unit}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Quantity to Issue ({selectedComponent.unit})
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      max={Math.max(0, Number((selectedComponent.theoreticalQty - selectedComponent.issuedQty).toFixed(2)))}
                      value={quantityToIssue}
                      onChange={(e) => setQuantityToIssue(Number(e.target.value))}
                      className="w-full border border-slate-300 rounded p-2 font-mono font-bold text-slate-900"
                      required
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Authoritative ledger movement type: <code className="font-mono text-indigo-700">production_issue</code>.
                    </p>
                  </div>

                  <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setIssueModalOpen(false)}
                      className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium flex items-center gap-1.5"
                    >
                      <Boxes className="w-3.5 h-3.5" />
                      Post Material Issue
                    </button>
                  </div>
                </form>
              );
            })()}
          </div>
        </div>
      )}

      {/* MODAL: Record Actual Production Output */}
      {outputModalOpen && currentOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOutputModalOpen(false);
          }}
        >
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-md w-full p-5 text-xs animate-in fade-in zoom-in-95 duration-100">
            <h3 className="text-sm font-bold text-slate-900 mb-1">
              Record Finished Goods Output & Complete Batch
            </h3>
            <p className="text-slate-500 mb-3">
              Posting output creates an immutable stock receipt in finished goods storage with lot {currentOrder.assignedLotNumber}.
            </p>

            {(() => {
              const unissuedComps = currentOrder.components.filter(
                (c) => c.theoreticalQty > 0 && c.issuedQty <= 0
              );

              if (unissuedComps.length > 0) {
                return (
                  <div className="p-3 mb-3 bg-amber-50 border border-amber-200 rounded text-amber-900 space-y-2">
                    <div className="flex items-start gap-1.5 font-semibold">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>Unissued Raw Materials Detected</span>
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      {unissuedComps.length} component(s) have not been issued to the shop floor yet ({unissuedComps.map((c) => c.itemCode).join(', ')}). Under manufacturing integrity rules, materials must be issued before completing the batch.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        const res = issueAllEligibleComponents(currentOrder.id);
                        setFeedbackMessage({ type: res.success ? 'success' : 'error', text: res.message });
                      }}
                      className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded font-medium text-[11px] flex items-center gap-1"
                    >
                      <Boxes className="w-3.5 h-3.5" />
                      Auto-Issue Eligible Materials Now
                    </button>
                  </div>
                );
              }
              return null;
            })()}

            <form onSubmit={handleRecordOutputSubmit} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Good Saleable Output ({currentOrder.targetUnit})
                </label>
                <input
                  type="number"
                  value={goodOutputQty}
                  onChange={(e) => setGoodOutputQty(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded p-2 font-mono font-bold text-slate-900"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Rejected Quantity ({currentOrder.targetUnit})
                  </label>
                  <input
                    type="number"
                    value={rejectedQty}
                    onChange={(e) => setRejectedQty(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded p-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Process Scrap ({currentOrder.targetUnit})
                  </label>
                  <input
                    type="number"
                    value={scrapQty}
                    onChange={(e) => setScrapQty(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded p-1.5 font-mono"
                  />
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded border border-slate-200 text-slate-700 font-mono text-[11px]">
                <div>Target Warehouse: <strong>WH-FG-01 (Finished Goods)</strong></div>
                <div>Lot Reference: <strong>{currentOrder.assignedLotNumber}</strong></div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setOutputModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-medium"
                >
                  Post Output & Close Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
