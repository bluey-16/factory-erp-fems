import React, { useState, useMemo } from 'react';
import {
  Calculator,
  TrendingUp,
  Layers,
  Clock,
  Zap,
  Package,
  Boxes,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Save,
  Download,
  Percent,
  Factory,
  ShieldCheck,
  Building2,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { ExportModal } from '../../components/shared/ExportModal';
import { formatCurrency, formatETBWithCode, CURRENCY_SYMBOL } from '../../utils/currency';

interface OperationLaborConfig {
  id: string;
  name: string;
  workCenter: string;
  defaultSetupHours: number;
  runHoursPer1000Units: number;
  crewSize: number;
  hourlyRate: number; // in ETB (br/hr)
}

const DEFAULT_OPERATIONS: OperationLaborConfig[] = [
  {
    id: 'OP-01',
    name: 'Raw Material Premix & Heating',
    workCenter: 'Primary Mixing Vessel R-101',
    defaultSetupHours: 0.5,
    runHoursPer1000Units: 0.6,
    crewSize: 1,
    hourlyRate: 1523.75,
  },
  {
    id: 'OP-02',
    name: 'Chemical Reaction, Neutralization & Cooling',
    workCenter: 'Primary Mixing Vessel R-101',
    defaultSetupHours: 0.75,
    runHoursPer1000Units: 0.9,
    crewSize: 1,
    hourlyRate: 1610.00,
  },
  {
    id: 'OP-03',
    name: 'Inline Quality Testing & Viscosity Polish',
    workCenter: 'QA Technical Analytical Lab',
    defaultSetupHours: 0.25,
    runHoursPer1000Units: 0.3,
    crewSize: 1,
    hourlyRate: 1811.25,
  },
  {
    id: 'OP-04',
    name: 'Automated High-Speed Filling & Capping',
    workCenter: 'Automatic Bottling Line L-01',
    defaultSetupHours: 0.5,
    runHoursPer1000Units: 0.75,
    crewSize: 2,
    hourlyRate: 1265.00,
  },
  {
    id: 'OP-05',
    name: 'Carton Packing, Checkweigh & Palletizing',
    workCenter: 'Secondary Packaging Cell PK-01',
    defaultSetupHours: 0.25,
    runHoursPer1000Units: 0.5,
    crewSize: 1,
    hourlyRate: 1150.00,
  },
];

export const ProductCostingCalculator: React.FC = () => {
  const {
    items,
    formulas,
    inventoryBalances,
    stockMovements,
    productionOrders,
    updateItemStandardCost,
  } = useErp();

  // Filter finished goods items that have formulations
  const finishedGoods = useMemo(() => {
    return items.filter((i) => i.type === 'finished_good');
  }, [items]);

  const [selectedItemId, setSelectedItemId] = useState<string>(
    finishedGoods[0]?.id || 'ITEM-FG-DISHWASH-1L'
  );

  const selectedItem = useMemo(() => {
    return items.find((i) => i.id === selectedItemId) || finishedGoods[0];
  }, [items, selectedItemId, finishedGoods]);

  // Find corresponding formula
  const associatedFormula = useMemo(() => {
    if (!selectedItem) return formulas[0];
    return (
      formulas.find((f) => f.targetItemId === selectedItem.id) ||
      formulas.find((f) => f.code.includes(selectedItem.code)) ||
      formulas[0]
    );
  }, [formulas, selectedItem]);

  // Production batch size target
  const [targetBatchUnits, setTargetBatchUnits] = useState<number>(2500);
  const [valuationMethod, setValuationMethod] = useState<'standard' | 'moving_average' | 'latest_receipt'>('standard');
  const [scrapAllowancePct, setScrapAllowancePct] = useState<number>(1.5); // 1.5% material loss allowance

  // Labor rates & shop floor config
  const [operations, setOperations] = useState<OperationLaborConfig[]>(DEFAULT_OPERATIONS);
  const [laborEfficiencyFactor, setLaborEfficiencyFactor] = useState<number>(100); // 100% normal, 110% = 10% faster

  // Overhead allocation parameters (in ETB / br)
  const [overheadMethod, setOverheadMethod] = useState<'abc' | 'pct_labor' | 'unit_flat'>('abc');
  const [electricityKwhRate, setElectricityKwhRate] = useState<number>(9.20); // 9.20 br / kWh
  const [machineKwhPer1000, setMachineKwhPer1000] = useState<number>(140); // 140 kWh per 1000 units
  const [maintenancePerHour, setMaintenancePerHour] = useState<number>(488.75); // 488.75 br/hr equipment wear & maintenance
  const [steamUtilityPerBatch, setSteamUtilityPerBatch] = useState<number>(2587.50); // 2587.50 br boiler/steam per batch
  const [qaLabTestingPerBatch, setQaLabTestingPerBatch] = useState<number>(2012.50); // 2012.50 br lab release testing
  const [facilityFixedAbsorptionPerUnit, setFacilityFixedAbsorptionPerUnit] = useState<number>(4.60); // 4.60 br fixed overhead
  const [overheadPctOfLabor, setOverheadPctOfLabor] = useState<number>(125); // 125% of labor cost

  // What-if sensitivity parameters
  const [materialInflationPct, setMaterialInflationPct] = useState<number>(0); // e.g. +10% or -5%
  const [targetMarginPct, setTargetMarginPct] = useState<number>(35); // 35% target gross margin

  // UI state
  const [activeSubTab, setActiveSubTab] = useState<'breakdown' | 'labor_details' | 'overhead_details' | 'what_if'>('breakdown');
  const [costSavedFeedback, setCostSavedFeedback] = useState<boolean>(false);
  const [exportModalOpen, setExportModalOpen] = useState<boolean>(false);

  // Helper to determine cost per unit for raw materials from inventory ledger
  const getItemLedgerCost = (itemId: string, defaultStdCost: number = 0): number => {
    if (valuationMethod === 'standard') {
      const it = items.find((i) => i.id === itemId);
      return it?.standardCost ?? defaultStdCost;
    }

    if (valuationMethod === 'latest_receipt') {
      const latestReceipt = stockMovements
        .filter((m) => m.itemId === itemId && (m.movementType === 'goods_receipt' || m.referenceDocType === 'GRN'))
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0];
      if (latestReceipt && latestReceipt.costPerUnit > 0) {
        return latestReceipt.costPerUnit;
      }
      const it = items.find((i) => i.id === itemId);
      return it?.standardCost ?? defaultStdCost;
    }

    // Moving average / weighted average
    const receipts = stockMovements.filter(
      (m) => m.itemId === itemId && (m.movementType === 'goods_receipt' || m.movementType === 'production_output')
    );
    if (receipts.length > 0) {
      const totalCostSum = receipts.reduce((sum, r) => sum + r.totalCost, 0);
      const totalQtySum = receipts.reduce((sum, r) => sum + r.quantity, 0);
      if (totalQtySum > 0) {
        return totalCostSum / totalQtySum;
      }
    }
    const it = items.find((i) => i.id === itemId);
    return it?.standardCost ?? defaultStdCost;
  };

  // Raw Materials Cost Calculation
  const materialCalculations = useMemo(() => {
    if (!associatedFormula) return { rawMaterials: [], packaging: [], rawTotal: 0, pkgTotal: 0, grandTotal: 0 };

    const unitsPerRefBatch = associatedFormula.code.includes('SOAP') ? 4000 : 980;
    const scale = targetBatchUnits / unitsPerRefBatch;
    const inflationMultiplier = 1 + materialInflationPct / 100;
    const scrapMultiplier = 1 + scrapAllowancePct / 100;

    const rawMaterials = associatedFormula.lines.map((line) => {
      const itemMaster = items.find((it) => it.id === line.itemId);
      const baseLedgerCost = getItemLedgerCost(line.itemId, itemMaster?.standardCost || 0);
      const adjustedCostPerUnit = baseLedgerCost * inflationMultiplier;
      
      const netQtyRequired = line.referenceQuantity * scale;
      const grossQtyRequired = netQtyRequired * scrapMultiplier;
      const lineTotalCost = grossQtyRequired * adjustedCostPerUnit;
      const costPerFinishedUnit = lineTotalCost / targetBatchUnits;

      const onHandBalance = inventoryBalances
        .filter((b) => b.itemId === line.itemId && b.status === 'usable')
        .reduce((sum, b) => sum + b.onHand, 0);

      return {
        id: line.id,
        itemId: line.itemId,
        itemCode: line.itemCode,
        itemName: line.itemName,
        unit: line.unit,
        netQtyRequired,
        grossQtyRequired,
        ledgerUnitCost: baseLedgerCost,
        effectiveUnitCost: adjustedCostPerUnit,
        lineTotalCost,
        costPerFinishedUnit,
        onHandBalance,
        stage: line.additionStage,
      };
    });

    const packaging = associatedFormula.packagingLines.map((pkg) => {
      const itemMaster = items.find((it) => it.id === pkg.itemId);
      const baseLedgerCost = getItemLedgerCost(pkg.itemId, itemMaster?.standardCost || 0);
      const adjustedCostPerUnit = baseLedgerCost * inflationMultiplier;

      const netQtyRequired = pkg.referenceQuantity * scale;
      const grossQtyRequired = netQtyRequired * (1 + (scrapAllowancePct * 0.5) / 100);
      const lineTotalCost = grossQtyRequired * adjustedCostPerUnit;
      const costPerFinishedUnit = lineTotalCost / targetBatchUnits;

      const onHandBalance = inventoryBalances
        .filter((b) => b.itemId === pkg.itemId && b.status === 'usable')
        .reduce((sum, b) => sum + b.onHand, 0);

      return {
        id: pkg.id,
        itemId: pkg.itemId,
        itemCode: pkg.itemCode,
        itemName: pkg.itemName,
        unit: pkg.unit,
        netQtyRequired,
        grossQtyRequired,
        ledgerUnitCost: baseLedgerCost,
        effectiveUnitCost: adjustedCostPerUnit,
        lineTotalCost,
        costPerFinishedUnit,
        onHandBalance,
        stage: pkg.additionStage,
      };
    });

    const rawTotal = rawMaterials.reduce((acc, r) => acc + r.lineTotalCost, 0);
    const pkgTotal = packaging.reduce((acc, p) => acc + p.lineTotalCost, 0);
    const grandTotal = rawTotal + pkgTotal;

    return {
      rawMaterials,
      packaging,
      rawTotal,
      pkgTotal,
      grandTotal,
    };
  }, [
    associatedFormula,
    targetBatchUnits,
    materialInflationPct,
    scrapAllowancePct,
    valuationMethod,
    items,
    inventoryBalances,
    stockMovements,
  ]);

  // Direct Labor Calculations
  const laborCalculations = useMemo(() => {
    const efficiency = laborEfficiencyFactor / 100;

    const opResults = operations.map((op) => {
      const setupTime = op.defaultSetupHours;
      const runTime = (op.runHoursPer1000Units * (targetBatchUnits / 1000)) / efficiency;
      const totalElapsedHours = setupTime + runTime;
      const totalLaborHours = totalElapsedHours * op.crewSize;
      const totalLaborCost = totalLaborHours * op.hourlyRate;
      const costPerUnit = totalLaborCost / targetBatchUnits;

      return {
        ...op,
        setupTime,
        runTime,
        totalElapsedHours,
        totalLaborHours,
        totalLaborCost,
        costPerUnit,
      };
    });

    const totalLaborHours = opResults.reduce((acc, o) => acc + o.totalLaborHours, 0);
    const totalLaborCost = opResults.reduce((acc, o) => acc + o.totalLaborCost, 0);
    const costPerUnit = totalLaborCost / targetBatchUnits;
    const avgBlendedLaborRate = totalLaborHours > 0 ? totalLaborCost / totalLaborHours : 0;

    return {
      operations: opResults,
      totalLaborHours,
      totalLaborCost,
      costPerUnit,
      avgBlendedLaborRate,
    };
  }, [operations, targetBatchUnits, laborEfficiencyFactor]);

  // Overhead Allocations Calculations
  const overheadCalculations = useMemo(() => {
    let variableOverhead = 0;
    let fixedOverhead = 0;

    if (overheadMethod === 'abc') {
      const machineHours = laborCalculations.operations.reduce(
        (sum, o) => sum + o.totalElapsedHours,
        0
      );
      const totalKwh = (machineKwhPer1000 * (targetBatchUnits / 1000));
      const electricityCost = totalKwh * electricityKwhRate;
      const maintenanceCost = machineHours * maintenancePerHour;
      const steamUtility = steamUtilityPerBatch;
      const qaLabTesting = qaLabTestingPerBatch;
      
      variableOverhead = electricityCost + maintenanceCost + steamUtility;
      fixedOverhead = qaLabTesting + facilityFixedAbsorptionPerUnit * targetBatchUnits;

      return {
        method: 'abc',
        electricityCost,
        totalKwh,
        maintenanceCost,
        machineHours,
        steamUtility,
        qaLabTesting,
        facilityFixedAbsorption: facilityFixedAbsorptionPerUnit * targetBatchUnits,
        variableOverhead,
        fixedOverhead,
        totalOverhead: variableOverhead + fixedOverhead,
        costPerUnit: (variableOverhead + fixedOverhead) / targetBatchUnits,
      };
    } else if (overheadMethod === 'pct_labor') {
      const totalOverhead = laborCalculations.totalLaborCost * (overheadPctOfLabor / 100);
      variableOverhead = totalOverhead * 0.45;
      fixedOverhead = totalOverhead * 0.55;

      return {
        method: 'pct_labor',
        variableOverhead,
        fixedOverhead,
        totalOverhead,
        costPerUnit: totalOverhead / targetBatchUnits,
      };
    } else {
      const flatPerUnit = 0.25;
      const totalOverhead = flatPerUnit * targetBatchUnits;
      variableOverhead = totalOverhead * 0.4;
      fixedOverhead = totalOverhead * 0.6;

      return {
        method: 'unit_flat',
        variableOverhead,
        fixedOverhead,
        totalOverhead,
        costPerUnit: flatPerUnit,
      };
    }
  }, [
    overheadMethod,
    laborCalculations,
    targetBatchUnits,
    electricityKwhRate,
    machineKwhPer1000,
    maintenancePerHour,
    steamUtilityPerBatch,
    qaLabTestingPerBatch,
    facilityFixedAbsorptionPerUnit,
    overheadPctOfLabor,
  ]);

  // Total Unit Production Cost Build-Up
  const totalCostBuildUp = useMemo(() => {
    const rawMaterialPerUnit = materialCalculations.rawTotal / targetBatchUnits;
    const packagingPerUnit = materialCalculations.pkgTotal / targetBatchUnits;
    const directMaterialPerUnit = rawMaterialPerUnit + packagingPerUnit;
    const laborPerUnit = laborCalculations.costPerUnit;
    const overheadPerUnit = overheadCalculations.costPerUnit;

    const totalUnitCost = directMaterialPerUnit + laborPerUnit + overheadPerUnit;
    const totalBatchCost = totalUnitCost * targetBatchUnits;

    // Percentages
    const materialPct = totalUnitCost > 0 ? (directMaterialPerUnit / totalUnitCost) * 100 : 0;
    const laborPct = totalUnitCost > 0 ? (laborPerUnit / totalUnitCost) * 100 : 0;
    const overheadPct = totalUnitCost > 0 ? (overheadPerUnit / totalUnitCost) * 100 : 0;

    // Pricing & Margins
    const targetPrice = targetMarginPct < 100 ? totalUnitCost / (1 - targetMarginPct / 100) : totalUnitCost;
    const grossMarginPerUnit = targetPrice - totalUnitCost;
    const totalBatchGrossProfit = grossMarginPerUnit * targetBatchUnits;

    // Variance vs stored item master standard cost
    const storedStdCost = selectedItem?.standardCost || 0;
    const unitVariance = totalUnitCost - storedStdCost;
    const variancePct = storedStdCost > 0 ? (unitVariance / storedStdCost) * 100 : 0;

    return {
      rawMaterialPerUnit,
      packagingPerUnit,
      directMaterialPerUnit,
      laborPerUnit,
      overheadPerUnit,
      totalUnitCost,
      totalBatchCost,
      materialPct,
      laborPct,
      overheadPct,
      targetPrice,
      grossMarginPerUnit,
      totalBatchGrossProfit,
      storedStdCost,
      unitVariance,
      variancePct,
    };
  }, [
    materialCalculations,
    laborCalculations,
    overheadCalculations,
    targetBatchUnits,
    targetMarginPct,
    selectedItem,
  ]);

  // Apply & Save Updated Standard Cost
  const handleApplyStandardCost = () => {
    if (!selectedItem) return;
    updateItemStandardCost(selectedItem.id, Number(totalCostBuildUp.totalUnitCost.toFixed(3)));
    setCostSavedFeedback(true);
    setTimeout(() => setCostSavedFeedback(false), 3000);
  };

  // Historical production orders benchmark
  const historicalBenchmarks = useMemo(() => {
    return productionOrders
      .filter((o) => o.targetItemId === selectedItem?.id && o.status === 'completed')
      .slice(0, 3);
  }, [productionOrders, selectedItem]);

  // Export dataset
  const exportData = useMemo(() => {
    const rows = [
      ...materialCalculations.rawMaterials.map((r) => ({
        Category: 'Direct Raw Material',
        Component: r.itemName,
        Code: r.itemCode,
        Stage: r.stage,
        GrossQuantity: `${r.grossQtyRequired.toFixed(2)} ${r.unit}`,
        LedgerUnitCost: `${r.effectiveUnitCost.toFixed(3)} br`,
        TotalBatchCost: `${r.lineTotalCost.toFixed(2)} br`,
        CostPerFinishedUnit: `${r.costPerFinishedUnit.toFixed(4)} br`,
      })),
      ...materialCalculations.packaging.map((p) => ({
        Category: 'Packaging Material',
        Component: p.itemName,
        Code: p.itemCode,
        Stage: p.stage,
        GrossQuantity: `${p.grossQtyRequired.toFixed(2)} ${p.unit}`,
        LedgerUnitCost: `${p.effectiveUnitCost.toFixed(3)} br`,
        TotalBatchCost: `${p.lineTotalCost.toFixed(2)} br`,
        CostPerFinishedUnit: `${p.costPerFinishedUnit.toFixed(4)} br`,
      })),
      ...laborCalculations.operations.map((o) => ({
        Category: 'Direct Labor',
        Component: o.name,
        Code: o.workCenter,
        Stage: `Crew: ${o.crewSize} @ ${o.hourlyRate} br/hr`,
        GrossQuantity: `${o.totalLaborHours.toFixed(2)} hrs`,
        LedgerUnitCost: `${o.hourlyRate.toFixed(2)} br/hr`,
        TotalBatchCost: `${o.totalLaborCost.toFixed(2)} br`,
        CostPerFinishedUnit: `${o.costPerUnit.toFixed(4)} br`,
      })),
      {
        Category: 'Manufacturing Overhead',
        Component: 'Allocated Variable & Fixed Overhead',
        Code: overheadMethod.toUpperCase(),
        Stage: 'Facility, Utilities & QC Testing',
        GrossQuantity: `${targetBatchUnits} units`,
        LedgerUnitCost: `${overheadCalculations.costPerUnit.toFixed(4)} br`,
        TotalBatchCost: `${overheadCalculations.totalOverhead.toFixed(2)} br`,
        CostPerFinishedUnit: `${overheadCalculations.costPerUnit.toFixed(4)} br`,
      },
    ];
    return rows;
  }, [materialCalculations, laborCalculations, overheadCalculations, overheadMethod, targetBatchUnits]);

  return (
    <div className="space-y-6">
      {/* Top Banner / Hero Configuration Card */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100">
                <Calculator className="w-4 h-4" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Product Costing Calculator & Cost Roll-Up Engine
              </h2>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold">
                ETB / {CURRENCY_SYMBOL}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-3xl leading-relaxed">
              Dynamically aggregate raw material inventory costs from the live stock ledger, shop-floor labor hours and crew rates from production routings, and variable/fixed manufacturing overhead allocations in Ethiopian Birr (br).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setExportModalOpen(true)}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 flex items-center gap-1.5 shadow-2xs transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              Export Cost Sheet
            </button>
            <button
              onClick={handleApplyStandardCost}
              className={`px-3 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 shadow-2xs transition-all ${
                costSavedFeedback
                  ? 'bg-emerald-600 text-white'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              {costSavedFeedback ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Updated in Item Master!
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  Apply & Update Standard Cost ({CURRENCY_SYMBOL})
                </>
              )}
            </button>
          </div>
        </div>

        {/* Product Selection & Batch Parameters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
          {/* Target Product */}
          <div className="space-y-1">
            <label className="block font-semibold text-slate-700 flex items-center gap-1">
              <Package className="w-3.5 h-3.5 text-blue-600" /> Target Finished Product
            </label>
            <select
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white text-slate-800 font-semibold focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
            >
              {finishedGoods.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.code} — {item.name}
                </option>
              ))}
            </select>
            <span className="text-[11px] text-slate-500 block truncate">
              Active Spec: {selectedItem?.specVersion || 'Locked'} | Base: {selectedItem?.baseUnit}
            </span>
          </div>

          {/* Target Production Batch Quantity */}
          <div className="space-y-1">
            <label className="block font-semibold text-slate-700 flex items-center gap-1">
              <Boxes className="w-3.5 h-3.5 text-indigo-600" /> Target Batch Size (Finished Units)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={targetBatchUnits}
                onChange={(e) => setTargetBatchUnits(Math.max(100, Number(e.target.value) || 100))}
                step={250}
                min={100}
                className="w-full border border-slate-300 rounded px-2.5 py-1.5 font-mono font-semibold text-slate-900 focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
              />
              <div className="flex gap-1">
                {[1000, 2500, 5000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTargetBatchUnits(preset)}
                    className={`px-1.5 py-1 text-[10px] rounded font-medium border transition-colors ${
                      targetBatchUnits === preset
                        ? 'bg-blue-50 border-blue-300 text-blue-700 font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {preset / 1000}k
                  </button>
                ))}
              </div>
            </div>
            <span className="text-[11px] text-slate-500 block">
              Formula: {associatedFormula?.name || 'Standard BOM'}
            </span>
          </div>

          {/* Inventory Ledger Valuation Policy */}
          <div className="space-y-1">
            <label className="block font-semibold text-slate-700 flex items-center gap-1">
              <span className="font-mono font-bold text-emerald-600">{CURRENCY_SYMBOL}</span> Material Valuation Source
            </label>
            <select
              value={valuationMethod}
              onChange={(e) => setValuationMethod(e.target.value as any)}
              className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white text-slate-800 font-semibold focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
            >
              <option value="standard">Item Master Standard Cost ({CURRENCY_SYMBOL})</option>
              <option value="moving_average">Inventory Ledger Moving Average (AVCO)</option>
              <option value="latest_receipt">Latest GRN / Inward Purchase Price</option>
            </select>
            <span className="text-[11px] text-slate-500 block truncate">
              Scrap & Loss Allowance: {scrapAllowancePct}%
            </span>
          </div>

          {/* Overhead Allocation Method */}
          <div className="space-y-1">
            <label className="block font-semibold text-slate-700 flex items-center gap-1">
              <Factory className="w-3.5 h-3.5 text-amber-600" /> Overhead Absorption Model
            </label>
            <select
              value={overheadMethod}
              onChange={(e) => setOverheadMethod(e.target.value as any)}
              className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white text-slate-800 font-semibold focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
            >
              <option value="abc">Activity-Based Costing (ABC Utilities + Wear)</option>
              <option value="pct_labor">Percentage of Direct Labor ({overheadPctOfLabor}%)</option>
              <option value="unit_flat">Standard Flat Unit Absorption Rate</option>
            </select>
            <span className="text-[11px] text-slate-500 block truncate">
              Labor Efficiency: {laborEfficiencyFactor}%
            </span>
          </div>
        </div>
      </div>

      {/* KPI Summary Cards: Total Unit Production Cost & Components */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
        {/* TOTAL UNIT PRODUCTION COST */}
        <div className="bg-gradient-to-br from-blue-900 to-indigo-900 text-white rounded-lg p-4 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-blue-200">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Total Unit Cost</span>
              <span className="px-2 py-0.5 rounded-full bg-blue-500/30 text-[10px] font-mono border border-blue-400/30">
                Per {selectedItem?.baseUnit || 'pc'}
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-white mt-1">
              {formatCurrency(totalCostBuildUp.totalUnitCost, 3)}
            </div>
            <p className="text-[11px] text-blue-200">
              Total Batch Cost: {formatCurrency(totalCostBuildUp.totalBatchCost)}
            </p>
          </div>

          <div className="pt-3 border-t border-white/10 mt-3 flex items-center justify-between text-[11px]">
            <span className="text-blue-300">Stored Standard:</span>
            <span className="font-mono font-bold text-white">
              {formatCurrency(totalCostBuildUp.storedStdCost, 3)}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded font-mono font-bold text-[10px] ${
                totalCostBuildUp.unitVariance <= 0
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-rose-500/20 text-rose-300'
              }`}
            >
              {totalCostBuildUp.unitVariance <= 0 ? 'Favorable' : 'Unfavorable'} ({totalCostBuildUp.variancePct >= 0 ? '+' : ''}
              {totalCostBuildUp.variancePct.toFixed(1)}%)
            </span>
          </div>
        </div>

        {/* 1. DIRECT MATERIALS (RAW + PACKAGING) */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1">
                <Boxes className="w-3.5 h-3.5 text-blue-600" /> Direct Materials
              </span>
              <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded font-mono">
                {totalCostBuildUp.materialPct.toFixed(1)}%
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 mt-1">
              {formatCurrency(totalCostBuildUp.directMaterialPerUnit, 3)}
              <span className="text-xs text-slate-500 font-normal ml-1">/ unit</span>
            </div>
            <div className="text-[11px] text-slate-500 flex justify-between pt-1">
              <span>Raw Ingredients:</span>
              <span className="font-mono text-slate-800 font-semibold">{formatCurrency(totalCostBuildUp.rawMaterialPerUnit, 3)}</span>
            </div>
            <div className="text-[11px] text-slate-500 flex justify-between">
              <span>Packaging Components:</span>
              <span className="font-mono text-slate-800 font-semibold">{formatCurrency(totalCostBuildUp.packagingPerUnit, 3)}</span>
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-100 mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>Material Batch Subtotal:</span>
            <span className="font-mono font-bold text-slate-900">
              {formatCurrency(materialCalculations.grandTotal)}
            </span>
          </div>
        </div>

        {/* 2. DIRECT SHOP-FLOOR LABOR */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-600" /> Direct Labor
              </span>
              <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded font-mono">
                {totalCostBuildUp.laborPct.toFixed(1)}%
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 mt-1">
              {formatCurrency(totalCostBuildUp.laborPerUnit, 3)}
              <span className="text-xs text-slate-500 font-normal ml-1">/ unit</span>
            </div>
            <div className="text-[11px] text-slate-500 flex justify-between pt-1">
              <span>Total Labor Hours:</span>
              <span className="font-mono text-slate-800 font-semibold">{laborCalculations.totalLaborHours.toFixed(2)} hrs</span>
            </div>
            <div className="text-[11px] text-slate-500 flex justify-between">
              <span>Blended Wage Rate:</span>
              <span className="font-mono text-slate-800 font-semibold">{formatCurrency(laborCalculations.avgBlendedLaborRate)} / hr</span>
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-100 mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>Labor Batch Subtotal:</span>
            <span className="font-mono font-bold text-slate-900">
              {formatCurrency(laborCalculations.totalLaborCost)}
            </span>
          </div>
        </div>

        {/* 3. MANUFACTURING OVERHEAD */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-purple-600" /> Factory Overhead
              </span>
              <span className="text-[11px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded font-mono">
                {totalCostBuildUp.overheadPct.toFixed(1)}%
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 mt-1">
              {formatCurrency(totalCostBuildUp.overheadPerUnit, 3)}
              <span className="text-xs text-slate-500 font-normal ml-1">/ unit</span>
            </div>
            <div className="text-[11px] text-slate-500 flex justify-between pt-1">
              <span>Variable Overhead:</span>
              <span className="font-mono text-slate-800 font-semibold">
                {formatCurrency(overheadCalculations.variableOverhead / targetBatchUnits, 3)} / pc
              </span>
            </div>
            <div className="text-[11px] text-slate-500 flex justify-between">
              <span>Fixed Overhead:</span>
              <span className="font-mono text-slate-800 font-semibold">
                {formatCurrency(overheadCalculations.fixedOverhead / targetBatchUnits, 3)} / pc
              </span>
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-100 mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>Overhead Batch Subtotal:</span>
            <span className="font-mono font-bold text-slate-900">
              {formatCurrency(overheadCalculations.totalOverhead)}
            </span>
          </div>
        </div>
      </div>

      {/* Visual Cost Build-Up Proportion Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 sm:p-4 shadow-2xs space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-bold text-slate-800 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-blue-600" />
            Unit Cost Absorption Breakdown ({formatCurrency(totalCostBuildUp.totalUnitCost, 3)})
          </span>
          <span className="text-[11px] text-slate-500">
            Target Batch: {targetBatchUnits.toLocaleString()} units
          </span>
        </div>

        {/* Stacked Progress Bar */}
        <div className="h-4 w-full bg-slate-100 rounded-md overflow-hidden flex shadow-inner">
          <div
            style={{ width: `${(totalCostBuildUp.rawMaterialPerUnit / totalCostBuildUp.totalUnitCost) * 100}%` }}
            className="bg-blue-600 h-full transition-all duration-300"
            title={`Raw Materials: ${formatCurrency(totalCostBuildUp.rawMaterialPerUnit, 3)}`}
          />
          <div
            style={{ width: `${(totalCostBuildUp.packagingPerUnit / totalCostBuildUp.totalUnitCost) * 100}%` }}
            className="bg-sky-400 h-full transition-all duration-300"
            title={`Packaging: ${formatCurrency(totalCostBuildUp.packagingPerUnit, 3)}`}
          />
          <div
            style={{ width: `${(totalCostBuildUp.laborPerUnit / totalCostBuildUp.totalUnitCost) * 100}%` }}
            className="bg-amber-500 h-full transition-all duration-300"
            title={`Direct Labor: ${formatCurrency(totalCostBuildUp.laborPerUnit, 3)}`}
          />
          <div
            style={{ width: `${(totalCostBuildUp.overheadPerUnit / totalCostBuildUp.totalUnitCost) * 100}%` }}
            className="bg-purple-600 h-full transition-all duration-300"
            title={`Manufacturing Overhead: ${formatCurrency(totalCostBuildUp.overheadPerUnit, 3)}`}
          />
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-slate-600">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-blue-600 shrink-0" />
            <span>Raw Ingredients ({formatCurrency(totalCostBuildUp.rawMaterialPerUnit, 3)} · {((totalCostBuildUp.rawMaterialPerUnit / totalCostBuildUp.totalUnitCost) * 100).toFixed(1)}%)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-sky-400 shrink-0" />
            <span>Packaging ({formatCurrency(totalCostBuildUp.packagingPerUnit, 3)} · {((totalCostBuildUp.packagingPerUnit / totalCostBuildUp.totalUnitCost) * 100).toFixed(1)}%)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-amber-500 shrink-0" />
            <span>Direct Labor ({formatCurrency(totalCostBuildUp.laborPerUnit, 3)} · {totalCostBuildUp.laborPct.toFixed(1)}%)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-purple-600 shrink-0" />
            <span>Factory Overhead ({formatCurrency(totalCostBuildUp.overheadPerUnit, 3)} · {totalCostBuildUp.overheadPct.toFixed(1)}%)</span>
          </div>
        </div>
      </div>

      {/* Calculator Navigation Sub-Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto text-xs">
        <button
          onClick={() => setActiveSubTab('breakdown')}
          className={`pb-2.5 px-3 font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeSubTab === 'breakdown'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Boxes className="w-3.5 h-3.5" />
          Raw Materials & Packaging Ledger ({materialCalculations.rawMaterials.length + materialCalculations.packaging.length} items)
        </button>
        <button
          onClick={() => setActiveSubTab('labor_details')}
          className={`pb-2.5 px-3 font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeSubTab === 'labor_details'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          Shop-Floor Labor Routings ({operations.length} operations)
        </button>
        <button
          onClick={() => setActiveSubTab('overhead_details')}
          className={`pb-2.5 px-3 font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeSubTab === 'overhead_details'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          Overhead Allocation Engine
        </button>
        <button
          onClick={() => setActiveSubTab('what_if')}
          className={`pb-2.5 px-3 font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeSubTab === 'what_if'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Percent className="w-3.5 h-3.5" />
          Target Pricing, Margins & What-If Simulator
        </button>
      </div>

      {/* SUB-TAB 1: RAW MATERIALS & PACKAGING LEDGER BREAKDOWN */}
      {activeSubTab === 'breakdown' && (
        <div className="space-y-5 text-xs">
          {/* Active Raw Materials Table */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
            <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-semibold text-slate-800">
              <span className="flex items-center gap-1.5">
                <Boxes className="w-4 h-4 text-blue-600" />
                Raw Ingredient Requirements (Formulation Bill of Materials)
              </span>
              <span className="text-slate-500 text-[11px] font-normal">
                Subtotal: <strong className="text-slate-900">{formatCurrency(materialCalculations.rawTotal)}</strong> ({formatCurrency(materialCalculations.rawTotal / targetBatchUnits, 3)}/unit)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                  <tr>
                    <th className="py-2.5 px-3">Item Code</th>
                    <th className="py-2.5 px-3">Ingredient Name</th>
                    <th className="py-2.5 px-3">Dosing Stage</th>
                    <th className="py-2.5 px-3 text-right">Required (Gross)</th>
                    <th className="py-2.5 px-3 text-right">Ledger Unit Cost</th>
                    <th className="py-2.5 px-3 text-right">Total Batch Cost</th>
                    <th className="py-2.5 px-3 text-right font-bold text-blue-700">Cost / Unit</th>
                    <th className="py-2.5 px-3 text-center">Stock On-Hand</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {materialCalculations.rawMaterials.map((rm) => (
                    <tr key={rm.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono font-semibold text-blue-600">{rm.itemCode}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{rm.itemName}</td>
                      <td className="py-2.5 px-3 text-slate-500 text-[11px]">{rm.stage}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-800">
                        {rm.grossQtyRequired.toFixed(2)} {rm.unit}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                        {formatCurrency(rm.effectiveUnitCost)} / {rm.unit}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                        {formatCurrency(rm.lineTotalCost)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-700 bg-blue-50/20">
                        {formatCurrency(rm.costPerFinishedUnit, 4)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-medium ${
                            rm.onHandBalance >= rm.grossQtyRequired
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {rm.onHandBalance.toFixed(0)} {rm.unit}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Active Packaging Table */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
            <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-semibold text-slate-800">
              <span className="flex items-center gap-1.5">
                <Package className="w-4 h-4 text-sky-600" />
                Packaging Component Requirements
              </span>
              <span className="text-slate-500 text-[11px] font-normal">
                Subtotal: <strong className="text-slate-900">{formatCurrency(materialCalculations.pkgTotal)}</strong> ({formatCurrency(materialCalculations.pkgTotal / targetBatchUnits, 3)}/unit)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                  <tr>
                    <th className="py-2.5 px-3">Item Code</th>
                    <th className="py-2.5 px-3">Packaging Component</th>
                    <th className="py-2.5 px-3">Packaging Line Stage</th>
                    <th className="py-2.5 px-3 text-right">Required (Gross)</th>
                    <th className="py-2.5 px-3 text-right">Ledger Unit Cost</th>
                    <th className="py-2.5 px-3 text-right">Total Batch Cost</th>
                    <th className="py-2.5 px-3 text-right font-bold text-sky-700">Cost / Unit</th>
                    <th className="py-2.5 px-3 text-center">Stock On-Hand</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {materialCalculations.packaging.map((pkg) => (
                    <tr key={pkg.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono font-semibold text-sky-700">{pkg.itemCode}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{pkg.itemName}</td>
                      <td className="py-2.5 px-3 text-slate-500 text-[11px]">{pkg.stage}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-800">
                        {pkg.grossQtyRequired.toFixed(0)} {pkg.unit}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                        {formatCurrency(pkg.effectiveUnitCost)} / {pkg.unit}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                        {formatCurrency(pkg.lineTotalCost)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-sky-700 bg-sky-50/20">
                        {formatCurrency(pkg.costPerFinishedUnit, 4)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-medium ${
                            pkg.onHandBalance >= pkg.grossQtyRequired
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {pkg.onHandBalance.toFixed(0)} {pkg.unit}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: SHOP-FLOOR LABOR ROUTINGS */}
      {activeSubTab === 'labor_details' && (
        <div className="space-y-4 text-xs">
          <div className="bg-white border border-slate-200 rounded-lg p-3 sm:p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-600" />
                Shop-Floor Labor Routings & Wage Rate Parameters ({CURRENCY_SYMBOL})
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Calculated from work order operations, assigned work centers, crew sizes, setup buffers, and runtime hours.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded px-2.5 py-1">
                <span className="text-slate-500">Efficiency Pace:</span>
                <input
                  type="number"
                  value={laborEfficiencyFactor}
                  onChange={(e) => setLaborEfficiencyFactor(Math.max(50, Math.min(200, Number(e.target.value) || 100)))}
                  className="w-14 font-bold text-slate-900 bg-white border border-slate-300 rounded px-1.5 py-0.5 text-center text-xs"
                />
                <span className="text-slate-500 font-bold">%</span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                  <tr>
                    <th className="py-2.5 px-3">Operation Stage</th>
                    <th className="py-2.5 px-3">Assigned Work Center</th>
                    <th className="py-2.5 px-3 text-right">Setup (Hrs)</th>
                    <th className="py-2.5 px-3 text-right">Run (Hrs)</th>
                    <th className="py-2.5 px-3 text-center">Crew Size</th>
                    <th className="py-2.5 px-3 text-right">Labor Rate ({CURRENCY_SYMBOL}/hr)</th>
                    <th className="py-2.5 px-3 text-right">Total Labor Hrs</th>
                    <th className="py-2.5 px-3 text-right font-bold text-slate-900">Total Labor Cost</th>
                    <th className="py-2.5 px-3 text-right font-bold text-amber-700">Cost / Unit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {laborCalculations.operations.map((op) => (
                    <tr key={op.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{op.name}</td>
                      <td className="py-2.5 px-3 text-slate-600">{op.workCenter}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700">{op.setupTime.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700">{op.runTime.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-800 font-semibold">
                          {op.crewSize} Operator{op.crewSize > 1 ? 's' : ''}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700">{formatCurrency(op.hourlyRate)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-800">
                        {op.totalLaborHours.toFixed(2)} hrs
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                        {formatCurrency(op.totalLaborCost)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-700 bg-amber-50/20">
                        {formatCurrency(op.costPerUnit, 4)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50 font-semibold border-t border-slate-200">
                  <tr>
                    <td colSpan={6} className="py-2.5 px-3 text-right text-slate-700">
                      Total Direct Shop-Floor Labor:
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      {laborCalculations.totalLaborHours.toFixed(2)} hrs
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      {formatCurrency(laborCalculations.totalLaborCost)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-800 bg-amber-100/40">
                      {formatCurrency(laborCalculations.costPerUnit, 4)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: OVERHEAD ALLOCATION ENGINE */}
      {activeSubTab === 'overhead_details' && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Variable Overhead Settings */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-3">
              <h3 className="font-bold text-slate-900 flex items-center gap-1.5 border-b border-slate-100 pb-2">
                <Zap className="w-4 h-4 text-purple-600" />
                Variable Manufacturing Overhead Allocations ({CURRENCY_SYMBOL})
              </h3>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Electricity & Power Consumption Rate:</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      step={0.01}
                      value={electricityKwhRate}
                      onChange={(e) => setElectricityKwhRate(Number(e.target.value) || 0)}
                      className="w-20 border border-slate-300 rounded px-2 py-1 font-mono text-right"
                    />
                    <span className="text-slate-500">{CURRENCY_SYMBOL} / kWh</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Power Rating (kWh per 1,000 units):</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      value={machineKwhPer1000}
                      onChange={(e) => setMachineKwhPer1000(Number(e.target.value) || 0)}
                      className="w-20 border border-slate-300 rounded px-2 py-1 font-mono text-right"
                    />
                    <span className="text-slate-500">kWh</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Equipment Wear & Maintenance Allowance:</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      step={0.5}
                      value={maintenancePerHour}
                      onChange={(e) => setMaintenancePerHour(Number(e.target.value) || 0)}
                      className="w-20 border border-slate-300 rounded px-2 py-1 font-mono text-right"
                    />
                    <span className="text-slate-500">{CURRENCY_SYMBOL} / machine hr</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Process Steam & Water Treatment Surcharge:</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      step={5}
                      value={steamUtilityPerBatch}
                      onChange={(e) => setSteamUtilityPerBatch(Number(e.target.value) || 0)}
                      className="w-20 border border-slate-300 rounded px-2 py-1 font-mono text-right"
                    />
                    <span className="text-slate-500">{CURRENCY_SYMBOL} / batch</span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between font-semibold">
                <span className="text-slate-800">Total Variable Overhead Subtotal:</span>
                <span className="font-mono text-purple-700">
                  {formatCurrency(overheadCalculations.variableOverhead)} ({formatCurrency(overheadCalculations.variableOverhead / targetBatchUnits, 4)}/pc)
                </span>
              </div>
            </div>

            {/* Fixed Factory Overhead Settings */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-3">
              <h3 className="font-bold text-slate-900 flex items-center gap-1.5 border-b border-slate-100 pb-2">
                <Building2 className="w-4 h-4 text-indigo-600" />
                Fixed Manufacturing Overhead & Facility Absorption ({CURRENCY_SYMBOL})
              </h3>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">QA Lab Analytical Release Testing:</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      step={5}
                      value={qaLabTestingPerBatch}
                      onChange={(e) => setQaLabTestingPerBatch(Number(e.target.value) || 0)}
                      className="w-20 border border-slate-300 rounded px-2 py-1 font-mono text-right"
                    />
                    <span className="text-slate-500">{CURRENCY_SYMBOL} / batch</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Facility Lease & Environmental Compliance:</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      step={0.01}
                      value={facilityFixedAbsorptionPerUnit}
                      onChange={(e) => setFacilityFixedAbsorptionPerUnit(Number(e.target.value) || 0)}
                      className="w-20 border border-slate-300 rounded px-2 py-1 font-mono text-right"
                    />
                    <span className="text-slate-500">{CURRENCY_SYMBOL} / unit</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-600">% Markup of Direct Labor (Alternative Rule):</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      value={overheadPctOfLabor}
                      onChange={(e) => setOverheadPctOfLabor(Number(e.target.value) || 0)}
                      className="w-20 border border-slate-300 rounded px-2 py-1 font-mono text-right"
                    />
                    <span className="text-slate-500">%</span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between font-semibold">
                <span className="text-slate-800">Total Fixed Overhead Subtotal:</span>
                <span className="font-mono text-indigo-700">
                  {formatCurrency(overheadCalculations.fixedOverhead)} ({formatCurrency(overheadCalculations.fixedOverhead / targetBatchUnits, 4)}/pc)
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: TARGET PRICING, MARGINS & WHAT-IF SIMULATOR */}
      {activeSubTab === 'what_if' && (
        <div className="space-y-5 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Commercial Pricing & Margin Builder */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-4">
              <h3 className="font-bold text-slate-900 flex items-center gap-1.5 border-b border-slate-100 pb-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                Target Selling Price & Gross Margin Modeling ({CURRENCY_SYMBOL})
              </h3>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-semibold text-slate-700">Target Gross Margin:</span>
                    <span className="font-mono font-bold text-emerald-700 text-sm">{targetMarginPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={65}
                    step={1}
                    value={targetMarginPct}
                    onChange={(e) => setTargetMarginPct(Number(e.target.value))}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>15% Wholesale minimum</span>
                    <span>35% Standard target</span>
                    <span>65% Premium retail</span>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-lg p-3 border border-slate-100 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">Calculated Unit Cost:</span>
                    <span className="font-mono font-bold text-slate-900">{formatCurrency(totalCostBuildUp.totalUnitCost, 3)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">Required Selling Price:</span>
                    <span className="font-mono font-bold text-emerald-700 text-base">
                      {formatCurrency(totalCostBuildUp.targetPrice, 3)} / unit
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-[11px] pt-1 border-t border-slate-200">
                    <span className="text-slate-500">Gross Margin Dollar Contribution:</span>
                    <span className="font-mono font-bold text-emerald-600">
                      +{formatCurrency(totalCostBuildUp.grossMarginPerUnit, 3)} / unit
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-slate-500">Total Batch Gross Profit:</span>
                    <span className="font-mono font-bold text-emerald-800">
                      +{formatCurrency(totalCostBuildUp.totalBatchGrossProfit)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* What-If Sensitivity Sliders */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-4">
              <h3 className="font-bold text-slate-900 flex items-center gap-1.5 border-b border-slate-100 pb-2">
                <Sliders className="w-4 h-4 text-purple-600" />
                Cost Shock & Inflation Sensitivity Analysis
              </h3>

              <div className="space-y-3.5">
                {/* Raw Material Price Shock */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-slate-700">Raw Material Market Inflation Shock:</span>
                    <span
                      className={`font-mono font-bold ${
                        materialInflationPct > 0
                          ? 'text-rose-600'
                          : materialInflationPct < 0
                          ? 'text-emerald-600'
                          : 'text-slate-700'
                      }`}
                    >
                      {materialInflationPct > 0 ? `+${materialInflationPct}%` : `${materialInflationPct}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-20}
                    max={30}
                    step={1}
                    value={materialInflationPct}
                    onChange={(e) => setMaterialInflationPct(Number(e.target.value))}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>-20% Deflation</span>
                    <span>0% Baseline</span>
                    <span>+30% Commodity Spike</span>
                  </div>
                </div>

                {/* Scrap & Loss Rate */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-slate-700">Scrap & Process Loss Allowance:</span>
                    <span className="font-mono font-bold text-amber-700">{scrapAllowancePct.toFixed(1)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={5.0}
                    step={0.1}
                    value={scrapAllowancePct}
                    onChange={(e) => setScrapAllowancePct(Number(e.target.value))}
                    className="w-full accent-amber-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>0.5% High Efficiency</span>
                    <span>1.5% Standard</span>
                    <span>5.0% Trial Batch</span>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    onClick={() => {
                      setMaterialInflationPct(0);
                      setScrapAllowancePct(1.5);
                      setLaborEfficiencyFactor(100);
                      setTargetMarginPct(35);
                    }}
                    className="px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 border border-slate-200 rounded hover:bg-slate-50 flex items-center gap-1 transition-colors"
                  >
                    <RefreshCw className="w-3 h-3" /> Reset Sensitivity to Baseline
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Historical Work Order Cost Performance Benchmarks */}
      {historicalBenchmarks.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              Actual Shop-Floor Production Order Cost Runs vs Theoretical Model ({CURRENCY_SYMBOL})
            </h3>
            <span className="text-slate-500 text-[11px]">Historical batches executed on the factory floor</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                <tr>
                  <th className="py-2 px-3">Work Order</th>
                  <th className="py-2 px-3">Lot Number</th>
                  <th className="py-2 px-3 text-right">Good Output</th>
                  <th className="py-2 px-3 text-right">Standard Est.</th>
                  <th className="py-2 px-3 text-right">Actual Cost Logged</th>
                  <th className="py-2 px-3 text-right font-bold text-slate-900">Actual Cost / Unit</th>
                  <th className="py-2 px-3 text-right font-bold text-blue-700">Model Variance</th>
                  <th className="py-2 px-3 text-center">Quality Release</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historicalBenchmarks.map((wo) => {
                  const actualUnitCost = wo.actualGoodOutputQty > 0 ? wo.actualCostRecorded / wo.actualGoodOutputQty : 0;
                  const diffVsModel = actualUnitCost - totalCostBuildUp.totalUnitCost;

                  return (
                    <tr key={wo.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-bold text-blue-600">{wo.orderNumber}</td>
                      <td className="py-2 px-3 font-mono text-slate-600">{wo.assignedLotNumber || '—'}</td>
                      <td className="py-2 px-3 text-right font-mono text-slate-800">
                        {wo.actualGoodOutputQty.toLocaleString()} {wo.targetUnit}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-600">
                        {formatCurrency(wo.standardCostEstimate)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                        {formatCurrency(wo.actualCostRecorded)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 bg-slate-50/50">
                        {formatCurrency(actualUnitCost, 3)} / unit
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-semibold">
                        <span className={diffVsModel <= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                          {diffVsModel <= 0 ? '-' : '+'}{formatCurrency(Math.abs(diffVsModel), 3)}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-center">
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold text-[10px]">
                          Released by QC
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Export Modal */}
      <ExportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        title={`Product Cost Breakdown - ${selectedItem?.name || 'Item'} (${CURRENCY_SYMBOL})`}
        data={exportData}
        filename={`product_costing_${selectedItem?.code || 'fg'}`}
      />
    </div>
  );
};
