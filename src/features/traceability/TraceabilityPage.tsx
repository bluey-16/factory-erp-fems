import React, { useState, useMemo } from 'react';
import {
  GitBranch,
  Search,
  ArrowRight,
  ArrowLeft,
  AlertOctagon,
  ShieldAlert,
  ShieldCheck,
  Boxes,
  Truck,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Printer,
  FileText,
  Lock,
  Layers,
  ChevronRight,
  Info,
  X,
  ExternalLink,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import {
  buildLotGenealogy,
  analyzeRecallImpact,
  RecallImpactAnalysis,
} from '../../services/traceabilityEngine';
import { formatCurrency, formatETBWithCode } from '../../utils/currency';

export const TraceabilityPage: React.FC = () => {
  const {
    items,
    inventoryBalances,
    productionOrders,
    purchaseOrders,
    grns,
    dispatches,
    suppliers,
    executeRecallContainment,
  } = useErp();

  const [activeTab, setActiveTab] = useState<'genealogy' | 'recall_simulator' | 'fefo'>('genealogy');
  const [selectedLot, setSelectedLot] = useState<string>('LOT-FG-DISH-260901');
  const [traceDirection, setTraceDirection] = useState<'backward' | 'forward'>('backward');
  const [searchLotQuery, setSearchLotQuery] = useState<string>('');

  // Recall simulator state
  const [recallLotId, setRecallLotId] = useState<string>('LOT-SLES-2026-081');
  const [recallReason, setRecallReason] = useState<string>(
    'Supplier alert: Active substance concentration out-of-spec and trace contaminant deviation.'
  );
  const [recallActive, setRecallActive] = useState<boolean>(true);
  const [containmentResultMsg, setContainmentResultMsg] = useState<string | null>(null);
  const [recallDossierModalOpen, setRecallDossierModalOpen] = useState<boolean>(false);

  // Derive all unique lots across the ERP
  const allLots = useMemo(() => {
    const set = new Set<string>();
    inventoryBalances.forEach((b) => {
      if (b.lotNumber) set.add(b.lotNumber);
    });
    productionOrders.forEach((o) => {
      if (o.assignedLotNumber) set.add(o.assignedLotNumber);
      o.components.forEach((c) => {
        c.allocatedLotNumbers.forEach((l) => set.add(l));
      });
    });
    grns.forEach((g) => {
      g.lines.forEach((l) => {
        if (l.lotNumber) set.add(l.lotNumber);
      });
    });
    return Array.from(set).sort();
  }, [inventoryBalances, productionOrders, grns]);

  // Filtered lot choices for dropdown
  const filteredLotChoices = useMemo(() => {
    if (!searchLotQuery.trim()) return allLots;
    const q = searchLotQuery.toLowerCase();
    return allLots.filter((l) => l.toLowerCase().includes(q));
  }, [allLots, searchLotQuery]);

  // Compute genealogy dynamically for selected lot
  const genealogy = useMemo(() => {
    return buildLotGenealogy(
      selectedLot,
      items,
      inventoryBalances,
      productionOrders,
      purchaseOrders,
      grns,
      dispatches,
      suppliers
    );
  }, [selectedLot, items, inventoryBalances, productionOrders, purchaseOrders, grns, dispatches, suppliers]);

  // Compute recall impact analysis dynamically
  const recallAnalysis: RecallImpactAnalysis = useMemo(() => {
    return analyzeRecallImpact(
      recallLotId,
      items,
      inventoryBalances,
      productionOrders,
      dispatches,
      purchaseOrders,
      grns,
      suppliers
    );
  }, [recallLotId, items, inventoryBalances, productionOrders, dispatches, purchaseOrders, grns, suppliers]);

  // Handle emergency recall containment execution
  const handleExecuteContainment = () => {
    const res = executeRecallContainment(recallLotId, recallReason);
    setContainmentResultMsg(
      `Containment order successfully executed! ${res.impactedBalancesCount} warehouse balances (${res.quarantinedQtyTotal.toLocaleString()} units) locked in quarantine. Audit entry recorded.`
    );
    setTimeout(() => {
      setContainmentResultMsg(null);
    }, 8000);
  };

  // Helper to get lot type badge
  const getLotTypeBadge = (lot: string) => {
    if (lot.includes('FG')) {
      return <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">FINISHED GOOD</span>;
    }
    if (lot.includes('BTL') || lot.includes('CAP') || lot.includes('PKG')) {
      return <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">PACKAGING</span>;
    }
    return <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800">RAW MATERIAL</span>;
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-blue-600" />
            Batch Tracking, Lot Genealogy & Recall Management
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Full bidirectional traceability linking supplier raw material lots to finished goods and customer dispatches with rapid recall containment
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setActiveTab('recall_simulator');
              setRecallActive(true);
            }}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded flex items-center gap-1.5 shadow-2xs"
          >
            <AlertOctagon className="w-3.5 h-3.5" />
            Emergency Recall Simulator
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('genealogy')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'genealogy'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <GitBranch className="w-3.5 h-3.5" />
          Bidirectional Lot Genealogy Explorer
        </button>
        <button
          onClick={() => setActiveTab('recall_simulator')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'recall_simulator'
              ? 'border-rose-600 text-rose-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <AlertOctagon className="w-3.5 h-3.5" />
          Rapid Recall Simulation & Blast Radius ({recallAnalysis.affectedWorkOrders.length} Impacted WOs)
        </button>
        <button
          onClick={() => setActiveTab('fefo')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'fefo'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          FEFO Expiry & Shelf-Life Management
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: Bidirectional Lot Genealogy Explorer */}
      {/* ========================================================================= */}
      {activeTab === 'genealogy' && (
        <div className="space-y-4 text-xs">
          {/* Controls Bar */}
          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold text-slate-700">Select Production or Receipt Lot:</span>
              <div className="relative">
                <select
                  value={selectedLot}
                  onChange={(e) => setSelectedLot(e.target.value)}
                  className="font-mono font-bold text-xs border border-slate-300 rounded px-3 py-1.5 bg-white text-slate-900 pr-8 focus:ring-2 focus:ring-blue-500"
                >
                  {allLots.map((lot) => (
                    <option key={lot} value={lot}>
                      {lot} {lot.includes('FG') ? '(Finished Goods)' : lot.includes('BTL') || lot.includes('CAP') ? '(Packaging)' : '(Raw Material)'}
                    </option>
                  ))}
                </select>
              </div>

              {getLotTypeBadge(selectedLot)}

              {/* Quick Jump Buttons */}
              <div className="flex items-center gap-1.5 text-[11px]">
                <span className="text-slate-400">Quick:</span>
                <button
                  onClick={() => {
                    setSelectedLot('LOT-FG-DISH-260901');
                    setTraceDirection('backward');
                  }}
                  className={`px-2 py-0.5 rounded border ${
                    selectedLot === 'LOT-FG-DISH-260901'
                      ? 'bg-blue-50 text-blue-700 border-blue-300 font-semibold'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Dishwash 1L (FG)
                </button>
                <button
                  onClick={() => {
                    setSelectedLot('LOT-SLES-2026-081');
                    setTraceDirection('forward');
                  }}
                  className={`px-2 py-0.5 rounded border ${
                    selectedLot === 'LOT-SLES-2026-081'
                      ? 'bg-purple-50 text-purple-700 border-purple-300 font-semibold'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  SLES 70% (RM)
                </button>
                <button
                  onClick={() => {
                    setSelectedLot('LOT-NOD-QC-2026-099');
                    setTraceDirection('forward');
                  }}
                  className={`px-2 py-0.5 rounded border ${
                    selectedLot === 'LOT-NOD-QC-2026-099'
                      ? 'bg-amber-50 text-amber-700 border-amber-300 font-semibold'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Soap Noodles (Quarantine)
                </button>
              </div>
            </div>

            {/* Direction Toggle */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded">
              <button
                onClick={() => setTraceDirection('backward')}
                className={`px-3 py-1 rounded font-medium transition-colors flex items-center gap-1 ${
                  traceDirection === 'backward' ? 'bg-white text-slate-900 shadow-2xs font-semibold' : 'text-slate-600'
                }`}
                title="Trace from finished output back to consumed ingredients & suppliers"
              >
                <ArrowLeft className="w-3 h-3" /> Backward Trace (Inputs Origin)
              </button>
              <button
                onClick={() => setTraceDirection('forward')}
                className={`px-3 py-1 rounded font-medium transition-colors flex items-center gap-1 ${
                  traceDirection === 'forward' ? 'bg-white text-slate-900 shadow-2xs font-semibold' : 'text-slate-600'
                }`}
                title="Trace from raw ingredient forward to production orders & customer dispatches"
              >
                Forward Trace (Outputs & Shipments) <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Genealogy Visual Flow */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs space-y-6">
            <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="text-slate-500 font-medium">Trace Target:</span>
                <span className="text-base font-bold font-mono text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                  {genealogy.targetLot}
                </span>
                {genealogy.item && (
                  <span className="text-slate-600 font-medium">
                    {genealogy.item.name} ({genealogy.item.code})
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded bg-blue-50 text-blue-700 font-mono font-semibold">
                  {traceDirection === 'backward' ? 'Backward Pedigree (Upstream Origin)' : 'Forward Distribution (Downstream Footprint)'}
                </span>
                <button
                  onClick={() => window.print()}
                  className="px-2.5 py-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Genealogy
                </button>
              </div>
            </div>

            {/* 4-Stage Genealogy Pipeline Flow */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative">
              {/* Stage 1: Raw Material & Supplier Origin */}
              <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 space-y-3 relative group hover:border-blue-300 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-slate-600 font-semibold uppercase text-[10px]">
                    <Building2 className="w-4 h-4 text-blue-600" />
                    Stage 1: Supplier Inward
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">
                    {genealogy.supplierReceipts.length} Receipt(s)
                  </span>
                </div>

                {genealogy.supplierReceipts.length > 0 ? (
                  <div className="space-y-2">
                    {genealogy.supplierReceipts.slice(0, 3).map((sr, idx) => (
                      <div key={idx} className="bg-white p-2.5 rounded border border-slate-200 shadow-2xs space-y-1">
                        <div className="font-mono font-bold text-slate-900 flex justify-between">
                          <span>{sr.lotNumber}</span>
                          <span className={`text-[10px] font-sans font-bold ${
                            sr.qcStatus === 'PASSED' ? 'text-emerald-700' : 'text-amber-700'
                          }`}>
                            QC: {sr.qcStatus}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 font-medium truncate">{sr.supplierName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {sr.poNumber} · {sr.grnNumber} · {sr.receivedDate}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Delivered: <strong>{sr.deliveredQty.toLocaleString()} {sr.unit}</strong>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-slate-400 text-center py-4 bg-white rounded border border-dashed border-slate-200">
                    No upstream receipt record found for this lot.
                  </div>
                )}
              </div>

              {/* Stage 2: Production Transformation */}
              <div className="p-4 rounded-lg border border-blue-200 bg-blue-50/20 space-y-3 relative group hover:border-blue-400 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-blue-700 font-semibold uppercase text-[10px]">
                    <Boxes className="w-4 h-4 text-blue-600" />
                    Stage 2: Production Run
                  </div>
                  {genealogy.productionRun && (
                    <StatusBadge status={genealogy.productionRun.status} />
                  )}
                </div>

                {genealogy.productionRun ? (
                  <div className="bg-white p-2.5 rounded border border-blue-200 shadow-2xs space-y-1.5 font-mono">
                    <div className="font-bold text-blue-900 flex justify-between items-center">
                      <span>{genealogy.productionRun.orderNumber}</span>
                      <span className="text-[10px] text-slate-500 font-normal">
                        {genealogy.productionRun.scheduledStartDate}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-700 font-sans font-medium">
                      {genealogy.productionRun.targetItemName}
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono">
                      Formula: {genealogy.productionRun.formulaCode} (v{genealogy.productionRun.formulaVersion})
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Vessel: {genealogy.productionRun.workCenter}
                    </div>
                    <div className="pt-1.5 border-t border-slate-100 flex justify-between text-[11px] text-slate-800">
                      <span>Good Output:</span>
                      <strong>
                        {genealogy.productionRun.actualGoodOutputQty.toLocaleString()} {genealogy.productionRun.targetUnit} ({genealogy.productionRun.yieldPercent}%)
                      </strong>
                    </div>
                  </div>
                ) : (
                  <div className="text-slate-400 text-center py-4 bg-white rounded border border-dashed border-slate-200">
                    Direct material (not currently allocated to closed work order).
                  </div>
                )}

                {/* Consumed Ingredients Sub-list */}
                {genealogy.consumedIngredients.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <div className="text-[10px] font-semibold text-slate-500 uppercase">
                      Consumed Ingredient Lots ({genealogy.consumedIngredients.length}):
                    </div>
                    <div className="max-h-24 overflow-y-auto space-y-1 scrollbar-thin">
                      {genealogy.consumedIngredients.map((ci, idx) => (
                        <div key={idx} className="bg-white px-2 py-1 rounded border border-slate-200 text-[10px] font-mono flex justify-between items-center">
                          <span className="font-semibold text-slate-800 truncate mr-1">{ci.lotNumber}</span>
                          <span className="text-slate-500 shrink-0">{ci.actualConsumedQty} {ci.unit}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Stage 3: Finished Stock & Warehouse Storage */}
              <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 space-y-3 relative group hover:border-emerald-300 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-slate-600 font-semibold uppercase text-[10px]">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    Stage 3: Finished Stock & QC
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">
                    {genealogy.finishedStock.length} Lot(s)
                  </span>
                </div>

                {genealogy.finishedStock.length > 0 ? (
                  <div className="space-y-2">
                    {genealogy.finishedStock.map((fs, idx) => (
                      <div key={idx} className="bg-white p-2.5 rounded border border-slate-200 shadow-2xs space-y-1.5">
                        <div className="font-mono font-bold text-slate-900 flex justify-between">
                          <span>{fs.lotNumber}</span>
                          <span className={`text-[10px] font-sans font-bold ${
                            fs.status === 'quarantined' ? 'text-rose-700 bg-rose-50 px-1 rounded' : 'text-emerald-700'
                          }`}>
                            {fs.status.toUpperCase()}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-700 font-sans truncate">{fs.itemName}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          Loc: {fs.warehouseId} / {fs.locationId}
                        </div>
                        <div className="pt-1 border-t border-slate-100 flex justify-between text-[11px]">
                          <span className="text-slate-500">Stock Available:</span>
                          <span className="font-mono font-bold text-slate-900">
                            {fs.onHand.toLocaleString()} {fs.unit}
                          </span>
                        </div>
                        <div className="flex justify-between text-[10px] font-mono text-slate-500">
                          <span>Valuation:</span>
                          <span className="font-semibold text-blue-700">{formatCurrency(fs.valuationETB)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-slate-400 text-center py-4 bg-white rounded border border-dashed border-slate-200">
                    No active finished stock balance currently on hand.
                  </div>
                )}
              </div>

              {/* Stage 4: Customer Dispatches */}
              <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 space-y-3 relative group hover:border-indigo-300 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-slate-600 font-semibold uppercase text-[10px]">
                    <Truck className="w-4 h-4 text-indigo-600" />
                    Stage 4: Customer Dispatches
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">
                    {genealogy.customerDispatches.length} Shipment(s)
                  </span>
                </div>

                {genealogy.customerDispatches.length > 0 ? (
                  <div className="space-y-2">
                    {genealogy.customerDispatches.map((cd, idx) => (
                      <div key={idx} className="bg-white p-2.5 rounded border border-slate-200 shadow-2xs space-y-1">
                        <div className="font-mono font-bold text-slate-900 flex justify-between">
                          <span>{cd.dispatchNumber}</span>
                          <span className="text-[10px] text-indigo-700 font-bold bg-indigo-50 px-1 rounded">
                            {cd.status.replace(/_/g, ' ').toUpperCase()}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-800 font-semibold">{cd.customerName}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          SO: {cd.salesOrderNumber} · Date: {cd.dispatchDate}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Carrier: {cd.carrier} ({cd.trackingNumber})
                        </div>
                        <div className="pt-1 border-t border-slate-100 flex justify-between text-[11px]">
                          <span className="text-slate-500">Shipped:</span>
                          <strong className="font-mono text-indigo-900">
                            {cd.shippedQty.toLocaleString()} {cd.unit}
                          </strong>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-slate-400 text-center py-4 bg-white rounded border border-dashed border-slate-200">
                    No dispatches to external customers recorded for this lot yet.
                  </div>
                )}
              </div>
            </div>

            {/* Comprehensive Detail View */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
              <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                <Info className="w-4 h-4 text-blue-600" />
                Lineage Summary & Quality Assurance Gate
              </h4>
              <p className="text-slate-600 text-xs leading-relaxed">
                Lot <strong className="font-mono text-slate-900">{genealogy.targetLot}</strong> maintains complete electronic chain of custody under GMP Annex 11.
                All ingredient batches are validated against active Bills of Materials, and finished release gates are tied to Certificate of Analysis approvals.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: Rapid Recall Simulation & Emergency Containment */}
      {/* ========================================================================= */}
      {activeTab === 'recall_simulator' && (
        <div className="space-y-4 text-xs">
          {/* Banner */}
          <div className="bg-rose-50 border border-rose-200 rounded-lg p-4 text-rose-900 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-sm flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-700" />
                Emergency Recall Blast-Radius & Rapid Material Containment Simulator
              </h4>
              <span className="px-2.5 py-0.5 rounded text-[11px] font-mono font-bold bg-rose-200 text-rose-900">
                ACTIVE TRACEABILITY ENGINE
              </span>
            </div>
            <p className="text-rose-800">
              Instantly simulates downstream and upstream contagion for any compromised ingredient or finished goods batch.
              The engine automatically calculates impacted Work Orders, warehouse stock requiring quarantine, and external customer shipments at risk.
            </p>
          </div>

          {/* Success Banner if Containment Triggered */}
          {containmentResultMsg && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-lg p-4 text-emerald-900 flex items-center justify-between animate-in fade-in duration-200">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <div className="font-bold">Quarantine Containment Order Executed!</div>
                  <div className="text-xs text-emerald-800 mt-0.5">{containmentResultMsg}</div>
                </div>
              </div>
              <button
                onClick={() => setContainmentResultMsg(null)}
                className="text-emerald-700 hover:text-emerald-900 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Suspect Lot Selection Bar */}
          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-2xs space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Suspect Batch / Lot Code:</label>
                <select
                  value={recallLotId}
                  onChange={(e) => setRecallLotId(e.target.value)}
                  className="w-full font-mono font-bold text-xs border border-slate-300 rounded p-2 bg-white"
                >
                  <option value="LOT-SLES-2026-081">LOT-SLES-2026-081 (Surfactant Paste - Used in Batch #0088)</option>
                  <option value="LOT-NOD-QC-2026-099">LOT-NOD-QC-2026-099 (Quarantined Soap Noodles)</option>
                  <option value="LOT-FG-DISH-260901">LOT-FG-DISH-260901 (Finished Goods Dishwash 1L)</option>
                  <option value="LOT-LABSA-2026-090">LOT-LABSA-2026-090 (Acid Premix Raw Material)</option>
                  <option value="LOT-NAOH-2026-074">LOT-NAOH-2026-074 (Caustic Soda Lye Solution)</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Reason for Containment / Recall:</label>
                <input
                  type="text"
                  value={recallReason}
                  onChange={(e) => setRecallReason(e.target.value)}
                  className="w-full border border-slate-300 rounded p-2 text-xs"
                  placeholder="Enter reason for quality deviation or recall alert..."
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <span className="text-slate-500 font-medium">Suspect Type:</span>
                {getLotTypeBadge(recallLotId)}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setRecallDossierModalOpen(true)}
                  className="px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded font-semibold flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  View Regulatory Recall Notice
                </button>
                <button
                  onClick={handleExecuteContainment}
                  className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded font-semibold flex items-center gap-1.5 shadow-2xs"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Lock & Quarantine All Impacted Stock
                </button>
              </div>
            </div>
          </div>

          {/* Blast Radius Analytics Dashboard */}
          <div className="bg-white border-2 border-rose-200 rounded-lg p-5 shadow-xs space-y-5">
            <div className="border-b border-rose-100 pb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bold text-rose-900 text-sm">
                  Recall Investigation Dossier: {recallLotId}
                </span>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Blast radius evaluated across inventory balances, active production orders, and customer shipments
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded bg-rose-100 text-rose-900 font-mono font-bold">
                  FINANCIAL EXPOSURE: {formatCurrency(recallAnalysis.totalFinancialRiskETB)}
                </span>
                <span className={`px-2.5 py-1 rounded font-mono font-bold ${
                  recallAnalysis.containmentPercentage >= 100
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  CONTAINMENT: {recallAnalysis.containmentPercentage}%
                </span>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
                <span className="text-slate-500 text-[11px] font-medium">Impacted Work Orders</span>
                <div className="text-lg font-bold font-mono text-slate-900">
                  {recallAnalysis.affectedWorkOrders.length} Orders
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  {recallAnalysis.affectedWorkOrders.map((o) => o.orderNumber).join(', ') || 'None'}
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
                <span className="text-slate-500 text-[11px] font-medium">Warehouse Units at Risk</span>
                <div className="text-lg font-bold font-mono text-rose-700">
                  {recallAnalysis.totalWarehouseUnitsAtRisk.toLocaleString()} Units
                </div>
                <div className="text-[10px] font-mono text-slate-500">
                  Valuation: {formatCurrency(recallAnalysis.totalWarehouseValueAtRiskETB)}
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
                <span className="text-slate-500 text-[11px] font-medium">Dispatched to Customers</span>
                <div className="text-lg font-bold font-mono text-amber-700">
                  {recallAnalysis.totalDispatchedUnits.toLocaleString()} Units
                </div>
                <div className="text-[10px] font-mono text-slate-500">
                  Exposure: {formatCurrency(recallAnalysis.totalDispatchedValueAtRiskETB)}
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
                <span className="text-slate-500 text-[11px] font-medium">Quarantined Stock</span>
                <div className="text-lg font-bold font-mono text-emerald-700">
                  {recallAnalysis.totalWarehouseQuarantinedUnits.toLocaleString()} Units
                </div>
                <div className="text-[10px] text-emerald-600 font-medium">
                  {recallAnalysis.containmentPercentage}% of warehouse stock locked
                </div>
              </div>
            </div>

            {/* Table 1: Impacted Warehouse Balances */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h5 className="font-bold text-slate-800 text-xs">
                  1. Impacted Internal Warehouse Inventory ({recallAnalysis.impactedWarehouseBalances.length} lots)
                </h5>
                <span className="text-[11px] text-slate-500">Hold Location: WH-QC-01 (Quarantine Bay)</span>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-2xs">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                    <tr>
                      <th className="py-2 px-3">Lot #</th>
                      <th className="py-2 px-3">Item / SKU</th>
                      <th className="py-2 px-3">Warehouse & Bay</th>
                      <th className="py-2 px-3 text-right">On-Hand Qty</th>
                      <th className="py-2 px-3 text-right">Quarantined Qty</th>
                      <th className="py-2 px-3 text-right">Financial Risk (br)</th>
                      <th className="py-2 px-3 text-center">Containment Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recallAnalysis.impactedWarehouseBalances.map((bal) => (
                      <tr key={bal.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-rose-700">{bal.lotNumber}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{bal.itemName}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          {bal.warehouseId} / {bal.locationId}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800">
                          {bal.onHand.toLocaleString()} {bal.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-800">
                          {bal.quarantined.toLocaleString()} {bal.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-blue-700">
                          {formatCurrency(bal.valueETB)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {bal.quarantined >= bal.onHand && bal.onHand > 0 ? (
                            <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              LOCKED IN HOLD
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-rose-100 text-rose-800">
                              ACTION REQUIRED
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Table 2: Impacted Customer Dispatches */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h5 className="font-bold text-slate-800 text-xs">
                  2. Impacted Customer Shipments & In-Transit Exposure ({recallAnalysis.impactedCustomerDispatches.length} shipments)
                </h5>
                <span className="text-[11px] text-rose-600 font-semibold">Immediate Customer Notification Mandated</span>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-2xs">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                    <tr>
                      <th className="py-2 px-3">Dispatch #</th>
                      <th className="py-2 px-3">Sales Order</th>
                      <th className="py-2 px-3">Customer Name</th>
                      <th className="py-2 px-3 font-mono">Lot Shipped</th>
                      <th className="py-2 px-3 text-right">Shipped Qty</th>
                      <th className="py-2 px-3">Carrier / Tracking</th>
                      <th className="py-2 px-3 text-right">Value (br)</th>
                      <th className="py-2 px-3 text-center">Action Required</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recallAnalysis.impactedCustomerDispatches.map((cd) => (
                      <tr key={cd.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-indigo-700">{cd.dispatchNumber}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">{cd.salesOrderNumber}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{cd.customerName}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-rose-700">{cd.lotNumber}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                          {cd.shippedQty.toLocaleString()} {cd.unit}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-500">
                          {cd.carrier} ({cd.trackingNumber})
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-blue-700">
                          {formatCurrency(cd.valueETB)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-amber-100 text-amber-800">
                            STOP TRANSIT / RETRIEVE
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: FEFO Expiry & Shelf-Life Tracker */}
      {/* ========================================================================= */}
      {activeTab === 'fefo' && (
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden text-xs">
          <div className="p-3 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
            <span className="font-semibold text-slate-800">
              First Expired, First Out (FEFO) Stock Allocation Priority
            </span>
            <span className="text-slate-500 font-mono text-[11px]">
              Active Batches Monitored: {inventoryBalances.filter((b) => b.expiryDate).length}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Batch Lot #</th>
                  <th className="py-2.5 px-3">Item / Description</th>
                  <th className="py-2.5 px-3">Warehouse / Bay</th>
                  <th className="py-2.5 px-3 font-mono">Expiry Date</th>
                  <th className="py-2.5 px-3 text-right">Available Qty</th>
                  <th className="py-2.5 px-3 text-center">Shelf Life Status</th>
                  <th className="py-2.5 px-3 text-right">Picking Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inventoryBalances
                  .filter((b) => b.expiryDate)
                  .sort((a, b) => (a.expiryDate || '').localeCompare(b.expiryDate || ''))
                  .map((bal, idx) => {
                    const itm = items.find((i) => i.id === bal.itemId);
                    return (
                      <tr key={bal.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{bal.lotNumber}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-800">{itm?.name || bal.itemId}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-500">
                          {bal.warehouseId} / {bal.locationId}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-700 font-semibold">{bal.expiryDate}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                          {bal.onHand.toLocaleString()} {bal.unit}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium">
                            Valid & Active
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-700">
                          Priority #{idx + 1}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: Regulatory Recall Dossier */}
      {/* ========================================================================= */}
      {recallDossierModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4" onClick={(e) => { if (e.target === e.currentTarget) setRecallDossierModalOpen(false); }}>
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-2xl w-full p-6 text-xs animate-in fade-in zoom-in-95 duration-100 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  REGULATORY PRODUCT RECALL NOTIFICATION
                </h3>
                <div className="text-slate-500 text-[11px]">
                  GMP Traceability & Recall Directive · Aster Manufacturing Group
                </div>
              </div>
              <button
                onClick={() => setRecallDossierModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded font-mono text-slate-800">
              <div>Incident Ref: <strong>REC-2026-004</strong></div>
              <div>Date Issued: <strong>{recallAnalysis.analysisDate}</strong></div>
              <div>Suspect Batch: <strong>{recallAnalysis.suspectLot}</strong></div>
              <div>Classification: <strong className="text-rose-700">CLASS II HEALTH HAZARD</strong></div>
            </div>

            <div className="space-y-2">
              <h4 className="font-bold text-slate-800">1. Reason for Action</h4>
              <p className="text-slate-600 leading-relaxed">
                {recallReason}
              </p>
            </div>

            <div className="space-y-2">
              <h4 className="font-bold text-slate-800">2. Containment Range &amp; Impact</h4>
              <div className="space-y-1 font-mono text-[11px] text-slate-700 bg-slate-50 p-2.5 rounded border border-slate-200">
                <div>Total Warehouse Units Locked: <strong>{recallAnalysis.totalWarehouseUnitsAtRisk.toLocaleString()} units ({formatCurrency(recallAnalysis.totalWarehouseValueAtRiskETB)})</strong></div>
                <div>Total Customer Dispatched Units: <strong>{recallAnalysis.totalDispatchedUnits.toLocaleString()} units ({formatCurrency(recallAnalysis.totalDispatchedValueAtRiskETB)})</strong></div>
                <div>Total Financial Exposure: <strong className="text-rose-700">{formatCurrency(recallAnalysis.totalFinancialRiskETB)}</strong></div>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-bold text-slate-800">3. Customer Notification Schedule</h4>
              <ul className="list-disc pl-5 space-y-1 text-slate-600">
                {recallAnalysis.impactedCustomerDispatches.map((cd) => (
                  <li key={cd.id}>
                    <strong>{cd.customerName}</strong> ({cd.shippedQty.toLocaleString()} units) · Tracking: {cd.trackingNumber} · Action: Stop & Quarantine
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                onClick={() => setRecallDossierModalOpen(false)}
                className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                onClick={() => {
                  window.print();
                }}
                className="px-3 py-1.5 bg-slate-900 text-white rounded font-medium flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Official Dossier
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
