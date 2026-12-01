import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FlaskConical,
  Scale,
  Calculator,
  AlertTriangle,
  CheckCircle2,
  GitCompare,
  Plus,
  Layers,
  FileCheck,
  ChevronRight,
  ShieldAlert,
  Clock,
  DollarSign,
  PackageCheck,
  Download,
  Printer,
  Sparkles,
  Sliders,
  TrendingUp,
  Package,
  ArrowRight,
  ShoppingCart,
  Check,
  Percent,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { Formula } from '../../types/erp';
import { calculateBatchRequirements } from '../../services/formulaEngine';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { ExportModal } from '../../components/shared/ExportModal';
import { CreateFormulaModal } from './CreateFormulaModal';

export const FormulasPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    formulas,
    inventoryBalances,
    itemsMap,
    createDraftProductionOrder,
    createPurchaseRequisition,
    approveFormula,
  } = useErp();

  const [selectedFormulaId, setSelectedFormulaId] = useState<string>(formulas[0]?.id || '');
  const [scaleMode, setScaleMode] = useState<'mass' | 'units'>('mass');
  const [targetBatchSize, setTargetBatchSize] = useState<number>(2500); // 2,500 kg as illustrated in PRD 6.4
  const [targetFinishedUnits, setTargetFinishedUnits] = useState<number>(2500); // 2,500 bottles/units
  const [simulatedYieldPct, setSimulatedYieldPct] = useState<number>(98.5); // Yield sensitivity
  const [activeTab, setActiveTab] = useState<'scaling_engine' | 'formula_specs' | 'comparison'>('scaling_engine');
  const [compareFormulaId, setCompareFormulaId] = useState<string>(formulas[2]?.id || '');
  const [reqSuccessMessage, setReqSuccessMessage] = useState<string | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [formulaToEdit, setFormulaToEdit] = useState<Formula | null>(null);

  const currentFormula = formulas.find((f) => f.id === selectedFormulaId) || formulas[0];

  // Derive target kg from units if scaleMode === 'units'
  const effectiveBatchKg = useMemo(() => {
    if (scaleMode === 'mass') return targetBatchSize;
    // Derive based on fill volume / unit (e.g. 1.0 kg for 1L dishwash, 0.125 kg for soap bar)
    const unitFillKg = currentFormula.code.includes('SOAP') ? 0.125 : 1.0;
    const grossNeeded = (targetFinishedUnits * unitFillKg) / (simulatedYieldPct / 100);
    return Math.round(grossNeeded);
  }, [scaleMode, targetBatchSize, targetFinishedUnits, currentFormula, simulatedYieldPct]);

  // Run the canonical calculation engine
  const calcResult = useMemo(() => {
    if (!currentFormula) return null;
    return calculateBatchRequirements(
      currentFormula,
      effectiveBatchKg,
      inventoryBalances,
      itemsMap
    );
  }, [currentFormula, effectiveBatchKg, inventoryBalances, itemsMap]);

  // Detect shortages
  const rawMaterialShortages = useMemo(() => {
    if (!calcResult) return [];
    return calcResult.components.filter((c) => c.isShortage);
  }, [calcResult]);

  const packagingShortages = useMemo(() => {
    if (!calcResult) return [];
    return calcResult.packaging.filter((p) => p.isShortage);
  }, [calcResult]);

  const allShortages = [...rawMaterialShortages, ...packagingShortages];

  // Bulk generate purchase requisitions for all detected deficits
  const handleGenerateAllRequisitions = () => {
    if (allShortages.length === 0) return;
    const needBy = new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0];
    allShortages.forEach((item) => {
      const suggested = 'suggestedPurchaseQty' in item ? (item as any).suggestedPurchaseQty : 0;
      const purchaseQty = suggested > 0 ? suggested : item.shortage;
      createPurchaseRequisition(item.itemId, purchaseQty, needBy);
    });
    setReqSuccessMessage(
      `Successfully created ${allShortages.length} purchase requisitions for short components.`
    );
    setTimeout(() => setReqSuccessMessage(null), 4000);
  };

  // Handle Create Draft Order
  const handleCreateDraftOrder = () => {
    if (!calcResult || !currentFormula) return;
    if (currentFormula.status !== 'approved') {
      alert('Manufacturing Policy: Production orders can only be released from APPROVED formula versions.');
      return;
    }

    try {
      createDraftProductionOrder({
        targetItemId: currentFormula.targetItemId,
        targetItemCode: currentFormula.targetItemCode,
        targetItemName: currentFormula.targetItemName,
        formulaId: currentFormula.id,
        formulaVersion: currentFormula.version,
        plannedQuantity: effectiveBatchKg,
        targetUnit: currentFormula.batchUnit,
        scaleFactor: calcResult.scaleFactor,
        standardCostEstimate: calcResult.totalBatchCostEstimate,
        notes: `Generated from Formula ${currentFormula.code} v${currentFormula.version} via Batch Scaling Tool.`,
      });

      navigate('/production');
    } catch (err: any) {
      alert(err.message || 'Failed to create draft production order');
    }
  };

  // Prepare export CSV data
  const exportData = useMemo(() => {
    if (!calcResult) return [];
    const rows = [
      ...calcResult.components.map((c) => ({
        Type: 'Raw Material',
        Stage: c.additionStage,
        ItemCode: c.itemCode,
        ItemName: c.itemName,
        ReferenceQty: `${c.referenceQty} ${c.unit}`,
        ScaledTheoreticalQty: `${c.scaledTheoreticalQty} ${c.unit}`,
        ToleranceRange: `[${c.toleranceMin} - ${c.toleranceMax}]`,
        CurrentOnHand: `${c.currentOnHand} ${c.unit}`,
        NetAvailable: `${c.netAvailable} ${c.unit}`,
        Shortage: c.isShortage ? `${c.shortage} ${c.unit}` : 'None',
        SuggestedPO: c.suggestedPurchaseQty > 0 ? `${c.suggestedPurchaseQty} ${c.unit}` : 'None',
      })),
      ...calcResult.packaging.map((p) => ({
        Type: 'Packaging',
        Stage: 'Filling / Packing',
        ItemCode: p.itemCode,
        ItemName: p.itemName,
        ReferenceQty: `${p.referenceQty} ${p.unit}`,
        ScaledTheoreticalQty: `${p.scaledQty} ${p.unit}`,
        ToleranceRange: 'Exact Count',
        CurrentOnHand: 'Recorded in Store',
        NetAvailable: `${p.netAvailable} ${p.unit}`,
        Shortage: p.isShortage ? `${p.shortage} ${p.unit}` : 'None',
        SuggestedPO: 'None',
      })),
    ];
    return rows;
  }, [calcResult]);

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Formula & Bill of Materials (BOM) Scaling Tool
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Dynamic batch scaling, multi-tier BOM exploding, active concentration corrections, and shortage netting
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setFormulaToEdit(null);
              setCreateModalOpen(true);
            }}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1.5 shadow-2xs transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ New Master Formula</span>
          </button>

          {currentFormula?.status !== 'approved' && (
            <button
              onClick={() => approveFormula(currentFormula.id)}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded flex items-center gap-1.5 shadow-2xs transition-colors whitespace-nowrap"
              title="Authorize and lock formula for manufacturing release"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Approve Recipe</span>
            </button>
          )}

          <button
            onClick={() => setExportModalOpen(true)}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 flex items-center gap-1.5 shadow-2xs transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">Export Scaled BOM</span>
            <span className="sm:hidden">Export</span>
          </button>

          {currentFormula?.status === 'approved' && (
            <button
              onClick={handleCreateDraftOrder}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded flex items-center gap-1.5 shadow-2xs transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Generate Production Work Order</span>
              <span className="sm:hidden">Create Order</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('scaling_engine')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'scaling_engine'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Scale className="w-3.5 h-3.5" />
          Interactive BOM Scaling Calculator
        </button>
        <button
          onClick={() => setActiveTab('formula_specs')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'formula_specs'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FlaskConical className="w-3.5 h-3.5" />
          Formula Specifications & Process Stages ({currentFormula.lines.length})
        </button>
        <button
          onClick={() => setActiveTab('comparison')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'comparison'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <GitCompare className="w-3.5 h-3.5" />
          Recipe Revision Comparison
        </button>
      </div>

      {/* INTERACTIVE SCALING INPUT CONTROL CARD */}
      <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-2xs space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* Col 1: Formula Selection */}
          <div className="md:col-span-4 space-y-1">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Select Active Master Formula:
              </label>
              <button
                type="button"
                onClick={() => {
                  setFormulaToEdit(null);
                  setCreateModalOpen(true);
                }}
                className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 hover:underline"
              >
                <Plus className="w-3 h-3" /> New Formula
              </button>
            </div>
            <select
              value={selectedFormulaId}
              onChange={(e) => setSelectedFormulaId(e.target.value)}
              className="w-full text-xs font-semibold border border-slate-300 rounded p-2 bg-white text-slate-900 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
            >
              {formulas.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} (v{f.version}) — [{f.status.toUpperCase()}]
                </option>
              ))}
            </select>
            <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5 mt-1">
              <span>Target SKU:</span>
              <span className="font-mono font-semibold text-blue-600">{currentFormula.targetItemCode}</span>
              <span>· Status:</span>
              <StatusBadge status={currentFormula.status} size="sm" />

              {currentFormula.status !== 'approved' && (
                <button
                  type="button"
                  onClick={() => approveFormula(currentFormula.id)}
                  className="ml-auto px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] flex items-center gap-1 shadow-2xs transition-colors"
                  title="Approve this recipe for production work orders"
                >
                  <CheckCircle2 className="w-3 h-3" /> Approve
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setFormulaToEdit(currentFormula);
                  setCreateModalOpen(true);
                }}
                className={`${currentFormula.status === 'approved' ? 'ml-auto' : ''} px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-[10px] flex items-center gap-1 border border-slate-200 transition-colors`}
                title="Clone this formula to create a new revision"
              >
                <GitCompare className="w-3 h-3" /> Duplicate
              </button>
            </div>
          </div>

          {/* Col 2: Target Quantity Input with Presets */}
          <div className="md:col-span-5 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Target Production Quantity:
              </label>
              <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setScaleMode('mass')}
                  className={`px-2 py-0.5 rounded ${scaleMode === 'mass' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-600'}`}
                >
                  By Bulk Weight ({currentFormula.batchUnit})
                </button>
                <button
                  type="button"
                  onClick={() => setScaleMode('units')}
                  className={`px-2 py-0.5 rounded ${scaleMode === 'units' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-600'}`}
                >
                  By Finished Units (Pcs)
                </button>
              </div>
            </div>

            {scaleMode === 'mass' ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="number"
                      min="100"
                      max="20000"
                      step="50"
                      value={targetBatchSize}
                      onChange={(e) => setTargetBatchSize(Math.max(1, Number(e.target.value)))}
                      className="w-full text-sm font-mono font-bold border border-slate-300 rounded p-1.5 pr-10 text-slate-900 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                    />
                    <span className="absolute right-2.5 top-2 text-xs font-mono font-semibold text-slate-400">
                      {currentFormula.batchUnit}
                    </span>
                  </div>

                  {/* Steppers */}
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setTargetBatchSize((prev) => Math.max(100, prev - 500))}
                      className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-mono text-xs rounded"
                      title="-500 kg"
                    >
                      -500
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetBatchSize((prev) => prev + 500)}
                      className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-mono text-xs rounded"
                      title="+500 kg"
                    >
                      +500
                    </button>
                  </div>
                </div>

                {/* Range Slider for Live Dragging */}
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="200"
                    max="15000"
                    step="100"
                    value={targetBatchSize}
                    onChange={(e) => setTargetBatchSize(Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />
                  <span className="font-mono text-[11px] text-slate-500 shrink-0">
                    {targetBatchSize.toLocaleString()} {currentFormula.batchUnit}
                  </span>
                </div>

                {/* Preset Chips */}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {[
                    { label: '500 kg (Pilot)', val: 500 },
                    { label: '1,000 kg (1x Ref)', val: 1000 },
                    { label: '2,500 kg (Commercial)', val: 2500 },
                    { label: '5,000 kg (Full Vessel)', val: 5000 },
                    { label: '10,000 kg (Campaign)', val: 10000 },
                  ].map((preset) => (
                    <button
                      key={preset.val}
                      type="button"
                      onClick={() => setTargetBatchSize(preset.val)}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors ${
                        targetBatchSize === preset.val
                          ? 'bg-blue-600 text-white font-bold shadow-2xs'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="number"
                      min="100"
                      max="20000"
                      step="100"
                      value={targetFinishedUnits}
                      onChange={(e) => setTargetFinishedUnits(Math.max(1, Number(e.target.value)))}
                      className="w-full text-sm font-mono font-bold border border-slate-300 rounded p-1.5 pr-12 text-slate-900 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                    />
                    <span className="absolute right-2.5 top-2 text-xs font-mono font-semibold text-slate-400">
                      bottles
                    </span>
                  </div>

                  <div className="text-right text-[11px] font-mono text-slate-600 shrink-0">
                    <div>Gross Required:</div>
                    <div className="font-bold text-blue-700">{effectiveBatchKg.toLocaleString()} kg</div>
                  </div>
                </div>

                {/* Units Presets */}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {[1000, 2500, 5000, 10000].map((units) => (
                    <button
                      key={units}
                      type="button"
                      onClick={() => setTargetFinishedUnits(units)}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors ${
                        targetFinishedUnits === units
                          ? 'bg-blue-600 text-white font-bold shadow-2xs'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      {units.toLocaleString()} units
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Col 3: Calculated Scale Factors Summary */}
          <div className="md:col-span-3 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1.5">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Ref. Pilot Batch:</span>
              <span className="font-mono font-semibold text-slate-800">
                {currentFormula.referenceBatchSize} {currentFormula.batchUnit}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Scaling Multiplier:</span>
              <span className="font-mono font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                {calcResult?.scaleFactor}x
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Expected Good Output:</span>
              <span className="font-mono font-semibold text-emerald-700">
                {calcResult?.expectedGrossYield} {currentFormula.batchUnit} ({currentFormula.expectedYieldPercent}%)
              </span>
            </div>
            <div className="flex justify-between items-center pt-1 border-t border-slate-200 text-[11px]">
              <span className="text-slate-500">Estimated Unit Cost:</span>
              <span className="font-mono font-bold text-slate-900">
                {calcResult?.estimatedUnitCost.toFixed(3)} br / unit
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Requisition Success Toast */}
      {reqSuccessMessage && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-lg p-3 text-xs text-emerald-900 flex items-center justify-between shadow-2xs animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{reqSuccessMessage}</span>
          </div>
          <button
            onClick={() => navigate('/procurement')}
            className="text-[11px] font-bold text-emerald-700 hover:underline flex items-center gap-0.5"
          >
            View Requisitions &rarr;
          </button>
        </div>
      )}

      {/* SHORTAGE ALERT & ONE-CLICK REQUISITION BANNER */}
      {allShortages.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-lg p-3.5 text-xs text-rose-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-rose-900">
                Inventory Deficits Detected ({allShortages.length} Shortage Lines):
              </span>
              <p className="text-rose-700 text-[11px] mt-0.5">
                Current usable stock is insufficient to satisfy the scaled batch of {effectiveBatchKg.toLocaleString()} {currentFormula.batchUnit}.
                Deficit items: {allShortages.map((s) => `${s.itemCode} (-${s.shortage} ${s.unit})`).join(', ')}.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerateAllRequisitions}
            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded font-bold flex items-center gap-1.5 shadow-2xs shrink-0 transition-colors"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            Create Purchase Requisitions for Deficits
          </button>
        </div>
      )}

      {/* TAB 1: SCALING ENGINE RESULTS & MULTI-TIER BOM TABLE */}
      {activeTab === 'scaling_engine' && calcResult && (
        <div className="space-y-5">
          {/* Key Metric Summaries */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-xs text-slate-500">Theoretical Material Weight</span>
              <div className="text-lg font-bold font-mono text-slate-900 mt-1">
                {calcResult.totalTheoreticalMaterialWeight.toLocaleString()} {currentFormula.batchUnit}
              </div>
              <span className="text-[11px] text-slate-400">Sum of chemical additions</span>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-xs text-slate-500">Materials & Packaging Cost</span>
              <div className="text-lg font-bold font-mono text-slate-900 mt-1">
                {(calcResult.totalEstimatedMaterialCost + calcResult.totalEstimatedPackagingCost).toFixed(2)} br
              </div>
              <span className="text-[11px] text-slate-400">
                Raw: {calcResult.totalEstimatedMaterialCost.toFixed(2)} br · Pkg: {calcResult.totalEstimatedPackagingCost.toFixed(2)} br
              </span>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-xs text-slate-500">Labor & Machine Overhead</span>
              <div className="text-lg font-bold font-mono text-slate-900 mt-1">
                {(calcResult.estimatedLaborCost + calcResult.estimatedMachineOverheadCost).toFixed(2)} br
              </div>
              <span className="text-[11px] text-slate-400">
                Routing: {(currentFormula.laborHoursPerBatch * calcResult.scaleFactor).toFixed(1)} labor hours
              </span>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-xs text-slate-500">Total Batch Cost Estimate</span>
              <div className="text-lg font-bold font-mono text-blue-700 mt-1">
                {calcResult.totalBatchCostEstimate.toFixed(2)} br
              </div>
              <span className="text-[11px] font-mono font-semibold text-slate-700">
                Unit: {calcResult.estimatedUnitCost.toFixed(3)} br / unit
              </span>
            </div>
          </div>

          {/* Component Requirements Table */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
            <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-semibold text-slate-800 flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-blue-600" />
                Raw Material & Chemical Ingredient Line Exploding
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                Formula: {currentFormula.code} v{currentFormula.version} · Scale: {calcResult.scaleFactor}x
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/60 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                  <tr>
                    <th className="py-2.5 px-3">Addition Stage</th>
                    <th className="py-2.5 px-3">Chemical Name / SKU</th>
                    <th className="py-2.5 px-3 text-right">Reference Qty (1k)</th>
                    <th className="py-2.5 px-3 text-right font-bold text-blue-700 bg-blue-50/40">
                      Scaled Theoretical ({calcResult.scaleFactor}x)
                    </th>
                    <th className="py-2.5 px-3 text-right">Permitted Tolerance</th>
                    <th className="py-2.5 px-3 text-right">Usable Available Stock</th>
                    <th className="py-2.5 px-3 text-right">Stock Status</th>
                    <th className="py-2.5 px-3 text-right">Suggested Purchase</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {calcResult.components.map((comp) => {
                    return (
                      <tr
                        key={comp.itemId}
                        className={`hover:bg-slate-50 transition-colors ${
                          comp.isShortage ? 'bg-rose-50/20' : ''
                        }`}
                      >
                        <td className="py-2.5 px-3 text-slate-500 font-medium">
                          {comp.additionStage}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-mono font-semibold text-blue-600">{comp.itemCode}</span>
                          <div className="text-slate-900 font-medium">{comp.itemName}</div>
                          {comp.activeConcentrationUsed && (
                            <span className="text-[10px] text-slate-500">
                              Active Content: {comp.activeConcentrationUsed}% w/w (compensated)
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                          {comp.referenceQty} {comp.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-700 bg-blue-50/30">
                          {comp.scaledTheoreticalQty.toLocaleString()} {comp.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-500 text-[11px]">
                          [{comp.toleranceMin} - {comp.toleranceMax}] {comp.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900">
                          {comp.netAvailable.toLocaleString()} {comp.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {comp.isShortage ? (
                            <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[11px]">
                              Deficit: -{comp.shortage} {comp.unit}
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-semibold flex items-center justify-end gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> In Stock
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-700">
                          {comp.suggestedPurchaseQty > 0 ? (
                            <span className="text-amber-700">
                              +{comp.suggestedPurchaseQty} {comp.unit} (MOQ)
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Packaging Lines */}
          {calcResult.packaging.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
              <div className="p-3 bg-slate-50 border-b border-slate-200 font-semibold text-xs text-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PackageCheck className="w-3.5 h-3.5 text-blue-600" />
                  Packaging Materials & Shipper Requirements
                </div>
                <span className="text-[11px] text-slate-500">
                  Calculated based on {calcResult.expectedGrossYield} {currentFormula.batchUnit} output
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50/60 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                    <tr>
                      <th className="py-2.5 px-3">Packaging Component</th>
                      <th className="py-2.5 px-3 text-right">Reference Qty</th>
                      <th className="py-2.5 px-3 text-right font-bold text-blue-700 bg-blue-50/30">
                        Scaled Target ({calcResult.scaleFactor}x)
                      </th>
                      <th className="py-2.5 px-3 text-right">Usable Available</th>
                      <th className="py-2.5 px-3 text-right">Stock Status</th>
                      <th className="py-2.5 px-3 text-right">Est. Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {calcResult.packaging.map((pkg) => (
                      <tr key={pkg.itemId} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3">
                          <span className="font-mono font-semibold text-blue-600">{pkg.itemCode}</span>
                          <div className="text-slate-900 font-medium">{pkg.itemName}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                          {pkg.referenceQty} {pkg.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-700 bg-blue-50/30">
                          {pkg.scaledQty.toLocaleString()} {pkg.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-800">
                          {pkg.netAvailable.toLocaleString()} {pkg.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {pkg.isShortage ? (
                            <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">
                              Deficit: -{pkg.shortage} {pkg.unit}
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-semibold flex items-center justify-end gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Ready
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900">
                          {pkg.lineTotalCost.toFixed(2)} br
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Interactive Yield Sensitivity Simulator */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Percent className="w-4 h-4 text-indigo-600" />
                <h3 className="font-bold text-xs text-slate-900">
                  Interactive Yield Sensitivity & Scrap Simulation
                </h3>
              </div>
              <span className="font-mono text-xs text-indigo-700 font-bold">
                {simulatedYieldPct}% Simulated Yield
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
              <div className="flex-1 space-y-1">
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>94.0% (Poor Run)</span>
                  <span>98.5% (Standard)</span>
                  <span>99.8% (Optimal)</span>
                </div>
                <input
                  type="range"
                  min="94"
                  max="99.8"
                  step="0.1"
                  value={simulatedYieldPct}
                  onChange={(e) => setSimulatedYieldPct(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
              </div>

              <div className="bg-slate-50 p-2.5 rounded border border-slate-200 font-mono text-xs flex gap-6 shrink-0">
                <div>
                  <span className="text-slate-400 block text-[10px]">Net Output:</span>
                  <span className="font-bold text-slate-800">
                    {Math.round(effectiveBatchKg * (simulatedYieldPct / 100))} {currentFormula.batchUnit}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Scrap/Loss:</span>
                  <span className="font-bold text-rose-700">
                    {Math.round(effectiveBatchKg * (1 - simulatedYieldPct / 100))} {currentFormula.batchUnit}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Simulated Unit Cost:</span>
                  <span className="font-bold text-indigo-700">
                    {(calcResult.totalBatchCostEstimate / (effectiveBatchKg * (simulatedYieldPct / 100))).toFixed(3)} br
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SPECIFICATIONS */}
      {activeTab === 'formula_specs' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs">
          <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">{currentFormula.name}</h3>
              <p className="text-slate-500 mt-1">{currentFormula.description}</p>
            </div>
            <StatusBadge status={currentFormula.status} />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50 p-3 rounded border border-slate-200">
            <div>
              <span className="text-slate-500">Version:</span>
              <div className="font-bold font-mono text-slate-800">v{currentFormula.version}</div>
            </div>
            <div>
              <span className="text-slate-500">Reference Pilot Batch:</span>
              <div className="font-mono font-semibold text-slate-800">
                {currentFormula.referenceBatchSize} {currentFormula.batchUnit}
              </div>
            </div>
            <div>
              <span className="text-slate-500">Author Chemist:</span>
              <div className="font-semibold text-slate-800">{currentFormula.author}</div>
            </div>
            <div>
              <span className="text-slate-500">Standard Batch Cost:</span>
              <div className="font-semibold font-mono text-slate-800">{currentFormula.standardBatchCost.toFixed(2)} br</div>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-slate-900 mb-2">Process Instructions & Stage Sequences</h4>
            <div className="space-y-2">
              {currentFormula.lines.map((l) => (
                <div key={l.id} className="p-2.5 rounded border border-slate-200 flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center shrink-0 font-mono text-xs">
                    {l.sequence}
                  </div>
                  <div className="flex-1">
                    <div className="font-semibold text-slate-900">
                      {l.additionStage}: {l.itemName} ({l.referenceQuantity} {l.unit})
                    </div>
                    {l.notes && <p className="text-slate-600 mt-0.5">{l.notes}</p>}
                  </div>
                  <div className="text-slate-500 font-mono text-[11px]">
                    ±{l.permittedTolerancePercent}% Tol
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: REVISION COMPARISON */}
      {activeTab === 'comparison' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Formula Revision Impact Analysis</h3>
              <p className="text-slate-500">Compare approved production version against experimental/draft recipes</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-medium">Compare with:</span>
              <select
                value={compareFormulaId}
                onChange={(e) => setCompareFormulaId(e.target.value)}
                className="border border-slate-300 rounded px-2 py-1 text-slate-800 font-medium"
              >
                {formulas.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} (v{f.version})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 border border-slate-200 rounded-lg bg-slate-50">
              <div className="font-bold text-slate-800 mb-2">Base: {currentFormula.name} (v{currentFormula.version})</div>
              <div className="space-y-1">
                <div>Standard Batch Cost: <strong>{currentFormula.standardBatchCost.toFixed(2)} br</strong></div>
                <div>Expected Yield: <strong>{currentFormula.expectedYieldPercent}%</strong></div>
                <div>Active Lines: <strong>{currentFormula.lines.length}</strong></div>
              </div>
            </div>

            {formulas.find((f) => f.id === compareFormulaId) && (
              <div className="p-3 border border-slate-200 rounded-lg bg-slate-50">
                <div className="font-bold text-slate-800 mb-2">
                  Target: {formulas.find((f) => f.id === compareFormulaId)?.name} (v{formulas.find((f) => f.id === compareFormulaId)?.version})
                </div>
                <div className="space-y-1">
                  <div>Standard Batch Cost: <strong>{formulas.find((f) => f.id === compareFormulaId)?.standardBatchCost.toFixed(2)} br</strong></div>
                  <div>Expected Yield: <strong>{formulas.find((f) => f.id === compareFormulaId)?.expectedYieldPercent}%</strong></div>
                  <div>Active Lines: <strong>{formulas.find((f) => f.id === compareFormulaId)?.lines.length}</strong></div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Export Modal */}
      <ExportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        title={`Scaled BOM - ${currentFormula.name} (${effectiveBatchKg} kg)`}
        data={exportData}
        filename={`Scaled_BOM_${currentFormula.code}_${effectiveBatchKg}kg`}
      />

      {/* Create / Edit Master Formula Modal */}
      <CreateFormulaModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreated={(newFormula) => {
          setSelectedFormulaId(newFormula.id);
        }}
        initialTemplate={formulaToEdit}
      />
    </div>
  );
};
