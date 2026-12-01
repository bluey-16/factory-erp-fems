import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  ShoppingBag,
  AlertTriangle,
  CheckCircle2,
  Sliders,
  ArrowRight,
  TrendingUp,
  Clock,
  Layers,
  Sparkles,
  Boxes,
  Factory,
  Package,
  Check,
  ChevronDown,
  ChevronRight,
  Filter,
  Download,
  AlertCircle,
  Truck,
  Building2,
  FileText,
  DollarSign,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { runMaterialRequirementsPlanning, MrpReplenishmentSuggestion } from '../../services/mrpEngine';
import { formatCurrency, formatETBWithCode, CURRENCY_SYMBOL } from '../../utils/currency';
import { ExportModal } from '../../components/shared/ExportModal';
import { openGlobalExportModal } from '../../utils/exportEvents';

export const PlanningPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    items,
    inventoryBalances,
    purchaseOrders,
    productionOrders,
    formulas,
    suppliers,
    createPurchaseRequisition,
    createBulkReplenishmentOrders,
  } = useErp();

  const [activeTab, setActiveTab] = useState<'suggestions' | 'pegging' | 'netting_matrix' | 'simulation'>('suggestions');
  const [filterUrgency, setFilterUrgency] = useState<'all' | 'critical' | 'warning' | 'healthy'>('all');
  const [filterType, setFilterType] = useState<'ALL' | 'raw_material' | 'packaging'>('ALL');
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [selectedSupplierFilter, setSelectedSupplierFilter] = useState<string>('ALL');
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [bulkSuccessMessage, setBulkSuccessMessage] = useState<string | null>(null);

  // Simulation states
  const [simFormulaId, setSimFormulaId] = useState(formulas[0]?.id || '');
  const [simBatchSize, setSimBatchSize] = useState(2500);

  // Run the core MRP Engine
  const mrpResult = useMemo(() => {
    return runMaterialRequirementsPlanning(
      items,
      inventoryBalances,
      productionOrders,
      formulas,
      purchaseOrders,
      suppliers
    );
  }, [items, inventoryBalances, productionOrders, formulas, purchaseOrders, suppliers]);

  // Filtered suggestions queue
  const filteredSuggestions = useMemo(() => {
    return mrpResult.suggestions.filter((s) => {
      // Urgency filter
      if (filterUrgency === 'critical' && s.urgency !== 'critical') return false;
      if (filterUrgency === 'warning' && s.urgency !== 'warning') return false;
      if (filterUrgency === 'healthy' && s.urgency !== 'healthy') return false;

      // Type filter
      if (filterType !== 'ALL' && s.itemType !== filterType) return false;

      // Supplier filter
      if (selectedSupplierFilter !== 'ALL' && s.preferredSupplierId !== selectedSupplierFilter) return false;

      return true;
    });
  }, [mrpResult, filterUrgency, filterType, selectedSupplierFilter]);

  // Suggestions with actual replenishment orders needed
  const actionableSuggestions = useMemo(() => {
    return mrpResult.suggestions.filter((s) => s.suggestedOrderQty > 0);
  }, [mrpResult]);

  // Handle single PO generation
  const handleGenerateSinglePo = (s: MrpReplenishmentSuggestion) => {
    createPurchaseRequisition(s.itemId, s.suggestedOrderQty, s.suggestedNeedByDate);
    setBulkSuccessMessage(`Replenishment Purchase Order generated for ${s.suggestedOrderQty.toLocaleString()} ${s.baseUnit} of ${s.itemCode} (${formatCurrency(s.estimatedTotalCostETB)}).`);
    setTimeout(() => setBulkSuccessMessage(null), 5000);
  };

  // Handle bulk PO generation
  const handleGenerateBulkPos = () => {
    if (actionableSuggestions.length === 0) return;
    const reqPayload = actionableSuggestions.map((s) => ({
      itemId: s.itemId,
      quantity: s.suggestedOrderQty,
      needByDate: s.suggestedNeedByDate,
      reason: `MRP Auto-Replenishment for ${s.activeWorkOrdersCount} work orders.`,
    }));
    const count = createBulkReplenishmentOrders(reqPayload);
    setBulkSuccessMessage(`Success! Generated ${count} consolidated purchase order(s) for ${actionableSuggestions.length} shortage materials totaling ${formatCurrency(mrpResult.totalReplenishmentSpendETB)}.`);
    setTimeout(() => setBulkSuccessMessage(null), 6000);
  };

  // Export dataset
  const exportData = useMemo(() => {
    return mrpResult.suggestions.map((s) => ({
      ItemCode: s.itemCode,
      ItemName: s.itemName,
      Category: s.category,
      Unit: s.baseUnit,
      PhysicalOnHand: s.physicalOnHand,
      NetUsable: s.netUsableAvailable,
      GrossWorkOrderDemand: s.grossWorkOrderDemand,
      ActiveWorkOrders: s.activeWorkOrdersCount,
      IncomingPO: s.incomingPoQty,
      SafetyStock: s.safetyStock,
      ProjectedBalance: s.projectedAvailableBalance,
      UrgencyStatus: s.urgency.toUpperCase(),
      SuggestedOrderQty: s.suggestedOrderQty,
      NeedByDate: s.suggestedNeedByDate,
      ExpediteRequired: s.isExpediteRequired ? 'YES' : 'NO',
      PreferredSupplier: s.preferredSupplierName,
      EstimatedCost_ETB: `${s.estimatedTotalCostETB.toFixed(2)} br`,
    }));
  }, [mrpResult]);

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Material Requirements Planning (MRP Engine)
            </h1>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold">
              ETB / {CURRENCY_SYMBOL} Currency
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Analyzes current stock ledger balances against active work orders to generate automatic raw material replenishment suggestions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => openGlobalExportModal({ reportType: 'mrp' })}
            className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 flex items-center gap-1.5 shadow-2xs transition-colors whitespace-nowrap"
            title="Export MRP suggestions as PDF or Excel"
          >
            <Download className="w-3.5 h-3.5 text-blue-600" />
            <span className="hidden sm:inline">Export MRP Suggestions (PDF / Excel)</span>
            <span className="sm:hidden">Export MRP</span>
          </button>

          {actionableSuggestions.length > 0 && (
            <button
              onClick={handleGenerateBulkPos}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1.5 shadow-2xs transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Bulk Replenish All ({formatCurrency(mrpResult.totalReplenishmentSpendETB)})</span>
            </button>
          )}

          <button
            onClick={() => navigate('/formulas')}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">Formula Engine &rarr;</span>
            <span className="sm:hidden">BOM</span>
          </button>
        </div>
      </div>

      {/* Success Notification Banner */}
      {bulkSuccessMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg p-3 text-xs flex items-center justify-between shadow-2xs animate-fadeIn">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-medium">{bulkSuccessMessage}</span>
          </div>
          <button
            onClick={() => navigate('/procurement')}
            className="text-emerald-700 font-bold hover:underline shrink-0 ml-3"
          >
            View POs &rarr;
          </button>
        </div>
      )}

      {/* Top MRP Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
        {/* Active Work Orders Demand */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-slate-500">
              <span className="font-semibold uppercase tracking-wider text-[11px]">Active Work Orders</span>
              <span className="p-1 rounded bg-blue-50 text-blue-600">
                <Factory className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
              {mrpResult.totalActiveWorkOrders}
            </div>
            <p className="text-[11px] text-slate-500">
              Shop-floor orders in Draft, Released, or Execution
            </p>
          </div>
          <div className="pt-2.5 border-t border-slate-100 mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>Material Readiness:</span>
            <span className="font-mono font-bold text-emerald-700">
              {mrpResult.workOrderSummaries.filter((w) => w.isFullyMaterialReady).length} of {mrpResult.totalActiveWorkOrders} Ready
            </span>
          </div>
        </div>

        {/* Critical Shortages */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-slate-500">
              <span className="font-semibold uppercase tracking-wider text-[11px]">Critical Deficits</span>
              <span className="p-1 rounded bg-rose-50 text-rose-600">
                <AlertTriangle className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl font-bold font-mono text-rose-600 mt-1">
              {mrpResult.criticalShortagesCount}
            </div>
            <p className="text-[11px] text-rose-700">
              Available net stock is less than gross work order demand
            </p>
          </div>
          <div className="pt-2.5 border-t border-slate-100 mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>Buffer Deficits:</span>
            <span className="font-mono font-semibold text-amber-700">
              +{mrpResult.warningShortagesCount} below safety stock
            </span>
          </div>
        </div>

        {/* Actionable Replenishment Suggestions */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-slate-500">
              <span className="font-semibold uppercase tracking-wider text-[11px]">Auto Suggestions</span>
              <span className="p-1 rounded bg-indigo-50 text-indigo-600">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl font-bold font-mono text-indigo-700 mt-1">
              {mrpResult.totalSuggestionsCount} Items
            </div>
            <p className="text-[11px] text-slate-500">
              Replenishment suggestions with supplier lead-time pegging
            </p>
          </div>
          <div className="pt-2.5 border-t border-slate-100 mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>Analyzed Catalog:</span>
            <span className="font-mono text-slate-700">
              {mrpResult.totalComponentsAnalyzed} Ingredients & Pkg
            </span>
          </div>
        </div>

        {/* Estimated Replenishment Cost in ETB */}
        <div className="bg-gradient-to-br from-slate-900 to-blue-950 text-white rounded-lg p-4 shadow-sm flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-blue-200">
              <span className="font-semibold uppercase tracking-wider text-[11px]">Total Replenish Spend</span>
              <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-mono border border-white/10">
                ETB (br)
              </span>
            </div>
            <div className="text-2xl font-bold font-mono text-white mt-1">
              {formatCurrency(mrpResult.totalReplenishmentSpendETB)}
            </div>
            <p className="text-[11px] text-blue-200">
              Estimated procurement capital to satisfy all active orders
            </p>
          </div>
          <div className="pt-2.5 border-t border-white/10 mt-2 flex items-center justify-between text-[11px] text-blue-300">
            <span>Currency Standard:</span>
            <span className="font-mono font-bold text-white">Ethiopian Birr (br)</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto text-xs">
        <button
          onClick={() => setActiveTab('suggestions')}
          className={`pb-2.5 px-3 font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'suggestions'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Automatic Replenishment Suggestions ({actionableSuggestions.length})
        </button>
        <button
          onClick={() => setActiveTab('pegging')}
          className={`pb-2.5 px-3 font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'pegging'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Factory className="w-3.5 h-3.5" />
          Work Order Material Readiness & Pegging ({mrpResult.totalActiveWorkOrders})
        </button>
        <button
          onClick={() => setActiveTab('netting_matrix')}
          className={`pb-2.5 px-3 font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'netting_matrix'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Scheduled Inventory Netting Matrix ({mrpResult.suggestions.length})
        </button>
        <button
          onClick={() => setActiveTab('simulation')}
          className={`pb-2.5 px-3 font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'simulation'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          What-If Production Batch Simulator
        </button>
      </div>

      {/* TAB 1: AUTOMATIC REPLENISHMENT SUGGESTIONS QUEUE */}
      {activeTab === 'suggestions' && (
        <div className="space-y-4 text-xs">
          {/* Filter Bar */}
          <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-700 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5 text-slate-500" /> Filter:
              </span>

              {/* Urgency Filter */}
              <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded border border-slate-200 font-medium">
                <button
                  onClick={() => setFilterUrgency('all')}
                  className={`px-2 py-1 rounded transition-colors ${
                    filterUrgency === 'all' ? 'bg-white font-bold text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All ({mrpResult.suggestions.length})
                </button>
                <button
                  onClick={() => setFilterUrgency('critical')}
                  className={`px-2 py-1 rounded flex items-center gap-1 transition-colors ${
                    filterUrgency === 'critical' ? 'bg-rose-100 font-bold text-rose-900 shadow-2xs' : 'text-rose-700 hover:text-rose-900'
                  }`}
                >
                  <AlertTriangle className="w-3 h-3 text-rose-600" />
                  Critical Shortages ({mrpResult.criticalShortagesCount})
                </button>
                <button
                  onClick={() => setFilterUrgency('warning')}
                  className={`px-2 py-1 rounded flex items-center gap-1 transition-colors ${
                    filterUrgency === 'warning' ? 'bg-amber-100 font-bold text-amber-900 shadow-2xs' : 'text-amber-800 hover:text-amber-900'
                  }`}
                >
                  <Clock className="w-3 h-3 text-amber-600" />
                  Below Buffer ({mrpResult.warningShortagesCount})
                </button>
              </div>

              {/* Material Type Filter */}
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as any)}
                className="border border-slate-300 rounded px-2.5 py-1 text-xs bg-white text-slate-700 font-medium"
              >
                <option value="ALL">All Categories</option>
                <option value="raw_material">Raw Materials Only</option>
                <option value="packaging">Packaging Components Only</option>
              </select>

              {/* Preferred Supplier Filter */}
              <select
                value={selectedSupplierFilter}
                onChange={(e) => setSelectedSupplierFilter(e.target.value)}
                className="border border-slate-300 rounded px-2.5 py-1 text-xs bg-white text-slate-700 font-medium"
              >
                <option value="ALL">All Preferred Suppliers</option>
                {suppliers.map((sup) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-slate-500 font-medium">
              Showing {filteredSuggestions.length} items ({actionableSuggestions.length} require replenishment)
            </div>
          </div>

          {/* Replenishment Suggestions List */}
          <div className="space-y-3">
            {filteredSuggestions.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-slate-400">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                <div className="font-bold text-slate-700 text-sm">No Material Shortages Under Selected Filter</div>
                <p className="text-xs text-slate-500 mt-1">
                  All component stock levels and incoming purchase orders are sufficient to satisfy planned work orders.
                </p>
              </div>
            ) : (
              filteredSuggestions.map((sug) => {
                const isExpanded = expandedItemId === sug.itemId;
                const hasOrderAction = sug.suggestedOrderQty > 0;

                return (
                  <div
                    key={sug.itemId}
                    className={`bg-white border rounded-lg shadow-2xs transition-all overflow-hidden ${
                      sug.urgency === 'critical'
                        ? 'border-rose-300 bg-rose-50/10'
                        : sug.urgency === 'warning'
                        ? 'border-amber-300 bg-amber-50/10'
                        : 'border-slate-200'
                    }`}
                  >
                    {/* Main Row / Card Header */}
                    <div className="p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      {/* Left: Material Info & Urgency Badge */}
                      <div className="flex items-start gap-3 min-w-[280px]">
                        <div
                          className={`p-2 rounded-lg shrink-0 mt-0.5 ${
                            sug.urgency === 'critical'
                              ? 'bg-rose-100 text-rose-700'
                              : sug.urgency === 'warning'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {sug.itemType === 'raw_material' ? (
                            <Boxes className="w-5 h-5" />
                          ) : (
                            <Package className="w-5 h-5" />
                          )}
                        </div>

                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-blue-600 text-xs">
                              {sug.itemCode}
                            </span>
                            <span
                              className={`px-2 py-0.2 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                sug.urgency === 'critical'
                                  ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                  : sug.urgency === 'warning'
                                  ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                  : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              }`}
                            >
                              {sug.urgency === 'critical'
                                ? 'Immediate Deficit'
                                : sug.urgency === 'warning'
                                ? 'Below Safety Buffer'
                                : 'Stock Healthy'}
                            </span>
                            {sug.isExpediteRequired && (
                              <span className="px-1.5 py-0.2 rounded bg-rose-600 text-white font-bold text-[9px] animate-pulse">
                                EXPEDITE PO
                              </span>
                            )}
                          </div>

                          <h3 className="font-bold text-slate-900 text-sm mt-0.5">
                            {sug.itemName}
                          </h3>

                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 mt-1">
                            <span>Category: <strong className="text-slate-700">{sug.category}</strong></span>
                            <span>Standard Cost: <strong className="font-mono text-slate-800">{formatCurrency(sug.standardCostETB)} / {sug.baseUnit}</strong></span>
                            <span>Preferred Vendor: <strong className="text-slate-700">{sug.preferredSupplierName}</strong> ({sug.leadTimeDays}d lead)</span>
                          </div>
                        </div>
                      </div>

                      {/* Middle: Stock Netting Breakdown Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 py-2 px-3 bg-slate-50/80 rounded-md border border-slate-100 text-[11px]">
                        <div>
                          <span className="text-slate-400 block text-[10px]">Net Usable Stock</span>
                          <span className="font-mono font-bold text-slate-900">
                            {sug.netUsableAvailable.toLocaleString()} {sug.baseUnit}
                          </span>
                          {sug.quarantinedStock > 0 && (
                            <span className="text-[10px] text-rose-600 block">
                              ({sug.quarantinedStock} quarantined)
                            </span>
                          )}
                        </div>

                        <div>
                          <span className="text-slate-400 block text-[10px]">Work Order Demand</span>
                          <span className="font-mono font-bold text-amber-800">
                            {sug.grossWorkOrderDemand.toLocaleString()} {sug.baseUnit}
                          </span>
                          <span className="text-[10px] text-slate-500 block">
                            across {sug.activeWorkOrdersCount} work order{sug.activeWorkOrdersCount !== 1 ? 's' : ''}
                          </span>
                        </div>

                        <div>
                          <span className="text-slate-400 block text-[10px]">Projected Available</span>
                          <span
                            className={`font-mono font-bold ${
                              sug.projectedAvailableBalance < 0
                                ? 'text-rose-600'
                                : sug.projectedAvailableBalance < sug.safetyStock
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {sug.projectedAvailableBalance.toLocaleString()} {sug.baseUnit}
                          </span>
                          <span className="text-[10px] text-slate-400 block">
                            Safety Buffer: {sug.safetyStock}
                          </span>
                        </div>

                        <div>
                          <span className="text-slate-400 block text-[10px]">Open PO Inflow</span>
                          <span className="font-mono font-semibold text-emerald-700">
                            {sug.incomingPoQty > 0 ? `+${sug.incomingPoQty.toLocaleString()} ${sug.baseUnit}` : '0'}
                          </span>
                          <span className="text-[10px] text-slate-400 block">
                            MOQ: {sug.minOrderQty}
                          </span>
                        </div>
                      </div>

                      {/* Right: Suggested Replenishment & Action Button */}
                      <div className="flex flex-row lg:flex-col items-end justify-between lg:justify-center gap-2 shrink-0">
                        {hasOrderAction ? (
                          <div className="text-right">
                            <span className="text-[10px] uppercase font-bold text-slate-400 block">
                              Suggested Order Qty
                            </span>
                            <div className="font-mono font-extrabold text-blue-700 text-sm">
                              +{sug.suggestedOrderQty.toLocaleString()} {sug.baseUnit}
                            </div>
                            <span className="text-[11px] font-mono font-bold text-slate-800 block">
                              Est. {formatCurrency(sug.estimatedTotalCostETB)}
                            </span>
                            <span className="text-[10px] text-slate-500 block">
                              Need by: {sug.suggestedNeedByDate}
                            </span>
                          </div>
                        ) : (
                          <div className="text-right">
                            <span className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 font-semibold text-[11px] border border-emerald-200">
                              Inventory Sufficient
                            </span>
                          </div>
                        )}

                        <div className="flex items-center gap-1.5">
                          {hasOrderAction && (
                            <button
                              onClick={() => handleGenerateSinglePo(sug)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded shadow-2xs flex items-center gap-1 transition-colors"
                            >
                              <ShoppingBag className="w-3 h-3" />
                              Generate PO
                            </button>
                          )}

                          {sug.peggedOrders.length > 0 && (
                            <button
                              onClick={() => setExpandedItemId(isExpanded ? null : sug.itemId)}
                              className="p-1.5 text-slate-500 hover:text-slate-800 bg-slate-50 hover:bg-slate-100 rounded border border-slate-200 transition-colors"
                              title="Toggle Work Order Demand Pegging"
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-4 h-4" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Expandable Work Order Pegging Accordion */}
                    {isExpanded && sug.peggedOrders.length > 0 && (
                      <div className="bg-slate-50/70 border-t border-slate-200 p-3 space-y-2">
                        <div className="flex items-center justify-between text-[11px] text-slate-600 font-semibold">
                          <span className="flex items-center gap-1.5">
                            <Factory className="w-3.5 h-3.5 text-blue-600" />
                            Work Orders Requiring {sug.itemName} ({sug.peggedOrders.length} orders pegged)
                          </span>
                          <span className="font-mono text-slate-500">
                            Total Unissued Need: {sug.grossWorkOrderDemand.toLocaleString()} {sug.baseUnit}
                          </span>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-xs text-left bg-white rounded border border-slate-200">
                            <thead className="bg-slate-100 text-slate-600 font-semibold">
                              <tr>
                                <th className="py-1.5 px-2.5">Work Order #</th>
                                <th className="py-1.5 px-2.5">Finished Product</th>
                                <th className="py-1.5 px-2.5">Batch Qty</th>
                                <th className="py-1.5 px-2.5">Scheduled Start</th>
                                <th className="py-1.5 px-2.5 text-right">Required Qty</th>
                                <th className="py-1.5 px-2.5 text-right">Issued So Far</th>
                                <th className="py-1.5 px-2.5 text-right font-bold text-amber-800">Remaining Demand</th>
                                <th className="py-1.5 px-2.5 text-center">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-[11px]">
                              {sug.peggedOrders.map((peg, idx) => (
                                <tr key={idx} className="hover:bg-slate-50">
                                  <td className="py-1.5 px-2.5 font-mono font-bold text-blue-600">
                                    {peg.orderNumber}
                                  </td>
                                  <td className="py-1.5 px-2.5 font-medium text-slate-800">
                                    {peg.targetItemName}
                                  </td>
                                  <td className="py-1.5 px-2.5 font-mono text-slate-600">
                                    {peg.plannedBatchQty.toLocaleString()} {peg.batchUnit}
                                  </td>
                                  <td className="py-1.5 px-2.5 font-mono text-slate-500">
                                    {peg.scheduledStartDate.slice(0, 10)}
                                  </td>
                                  <td className="py-1.5 px-2.5 text-right font-mono text-slate-700">
                                    {peg.requiredQty.toLocaleString()} {peg.unit}
                                  </td>
                                  <td className="py-1.5 px-2.5 text-right font-mono text-slate-500">
                                    {peg.issuedQty.toLocaleString()} {peg.unit}
                                  </td>
                                  <td className="py-1.5 px-2.5 text-right font-mono font-bold text-amber-800 bg-amber-50/30">
                                    {peg.remainingNeededQty.toLocaleString()} {peg.unit}
                                  </td>
                                  <td className="py-1.5 px-2.5 text-center">
                                    <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 capitalize">
                                      {peg.orderStatus.replace(/_/g, ' ')}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: WORK ORDER MATERIAL READINESS & PEGGING */}
      {activeTab === 'pegging' && (
        <div className="space-y-4 text-xs">
          <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-2">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <Factory className="w-4 h-4 text-blue-600" />
              Active Shop-Floor Work Order Material Readiness Overview
            </h3>
            <p className="text-slate-500 text-xs">
              Every active production order evaluated against real-time physical inventory to flag critical component roadblocks before job release.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {mrpResult.workOrderSummaries.map((wo) => (
              <div
                key={wo.orderNumber}
                className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-blue-600 text-sm">{wo.orderNumber}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        wo.isFullyMaterialReady
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {wo.isFullyMaterialReady ? 'Material Ready' : `${wo.shortageComponentsCount} Shortages`}
                    </span>
                  </div>

                  <div>
                    <h4 className="font-bold text-slate-900 text-xs leading-snug">{wo.productName}</h4>
                    <span className="font-mono text-[11px] text-slate-500 block mt-0.5">
                      Batch: {wo.plannedQty.toLocaleString()} {wo.unit} | Start: {wo.startDate.slice(0, 10)}
                    </span>
                  </div>

                  {/* Readiness Progress Bar */}
                  <div className="space-y-1 pt-1">
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>BOM Components:</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {wo.totalRequiredComponents - wo.shortageComponentsCount} / {wo.totalRequiredComponents} Staged
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          wo.isFullyMaterialReady ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                        style={{
                          width: `${
                            wo.totalRequiredComponents > 0
                              ? ((wo.totalRequiredComponents - wo.shortageComponentsCount) /
                                  wo.totalRequiredComponents) *
                                100
                              : 100
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500 capitalize">Status: {wo.status.replace(/_/g, ' ')}</span>
                  <button
                    onClick={() => navigate('/production')}
                    className="text-blue-600 hover:text-blue-800 font-semibold text-[11px] flex items-center gap-0.5"
                  >
                    View Job Traveler &rarr;
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: TIME-PHASED INVENTORY NETTING MATRIX */}
      {activeTab === 'netting_matrix' && (
        <div className="space-y-4 text-xs">
          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
            <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-semibold text-slate-800">
              <span className="flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-blue-600" />
                Raw Material & Packaging Inventory Netting Matrix
              </span>
              <span className="text-slate-500 text-[11px] font-normal">
                Standard Currency: <strong className="text-slate-900">{formatETBWithCode(1).slice(4)}</strong>
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                  <tr>
                    <th className="py-2.5 px-3">Item Code</th>
                    <th className="py-2.5 px-3">Component Name</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 text-right">Physical On-Hand</th>
                    <th className="py-2.5 px-3 text-right font-bold text-slate-900">Net Usable Stock</th>
                    <th className="py-2.5 px-3 text-right text-amber-800">Gross WO Demand</th>
                    <th className="py-2.5 px-3 text-right text-emerald-700">Open PO Supply</th>
                    <th className="py-2.5 px-3 text-right">Safety Buffer</th>
                    <th className="py-2.5 px-3 text-right font-bold">Projected Balance</th>
                    <th className="py-2.5 px-3 text-right">Standard Cost ({CURRENCY_SYMBOL})</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mrpResult.suggestions.map((m) => {
                    const isDeficit = m.projectedAvailableBalance < m.safetyStock;

                    return (
                      <tr key={m.itemId} className={`hover:bg-slate-50 ${isDeficit ? 'bg-amber-50/20' : ''}`}>
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{m.itemCode}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{m.itemName}</td>
                        <td className="py-2.5 px-3 text-slate-500">{m.category}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                          {m.physicalOnHand.toLocaleString()} {m.baseUnit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 bg-slate-50/40">
                          {m.netUsableAvailable.toLocaleString()} {m.baseUnit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-800">
                          {m.grossWorkOrderDemand > 0 ? `-${m.grossWorkOrderDemand.toLocaleString()} ${m.baseUnit}` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-700">
                          {m.incomingPoQty > 0 ? `+${m.incomingPoQty.toLocaleString()} ${m.baseUnit}` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                          {m.safetyStock.toLocaleString()} {m.baseUnit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">
                          <span className={m.projectedAvailableBalance < 0 ? 'text-rose-600' : 'text-slate-900'}>
                            {m.projectedAvailableBalance.toLocaleString()} {m.baseUnit}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                          {formatCurrency(m.standardCostETB)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded font-semibold text-[10px] uppercase ${
                              m.urgency === 'critical'
                                ? 'bg-rose-100 text-rose-800'
                                : m.urgency === 'warning'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {m.urgency}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: WHAT-IF PRODUCTION BATCH SIMULATOR */}
      {activeTab === 'simulation' && (
        <div className="space-y-4 text-xs">
          <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-4">
            <div>
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-blue-600" />
                What-If Hypothetical Batch Load Simulation
              </h3>
              <p className="text-slate-500 text-xs mt-0.5">
                Simulate inserting a new production work order to predict inventory consumption and test whether it triggers replenishment shortages before committing shop-floor capacity.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Formulation</label>
                <select
                  value={simFormulaId}
                  onChange={(e) => setSimFormulaId(e.target.value)}
                  className="w-full border border-slate-300 rounded p-2 bg-white text-xs font-semibold text-slate-800"
                >
                  {formulas.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.code} — {f.name} (Base {f.referenceBatchSize} {f.batchUnit})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Simulated Batch Volume</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={simBatchSize}
                    onChange={(e) => setSimBatchSize(Number(e.target.value) || 1000)}
                    min={500}
                    step={500}
                    className="w-full border border-slate-300 rounded p-2 font-mono text-xs font-bold"
                  />
                  <div className="flex gap-1">
                    {[1000, 2500, 5000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setSimBatchSize(preset)}
                        className="px-2 py-1.5 bg-slate-100 hover:bg-slate-200 rounded border border-slate-200 font-medium text-[11px]"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Export Modal */}
      <ExportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        title="Material Requirements Planning (MRP) Replenishment Schedule"
        data={exportData}
        filename="mrp_replenishment_schedule"
      />
    </div>
  );
};
