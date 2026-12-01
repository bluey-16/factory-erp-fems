// Formula & Batch Manufacturing Engine
// Implements canonical calculations from FEMS-PRD-001 Section 6

import { Formula, InventoryBalance, ItemMaster, ProductionOrderComponent } from '../types/erp';

export interface BatchCalculationResult {
  formulaId: string;
  formulaVersion: string;
  referenceBatchSize: number;
  targetBatchSize: number;
  batchUnit: string;
  scaleFactor: number;
  expectedYieldPercent: number;
  expectedGrossYield: number; // e.g. target * (1 - permittedLossPercent/100)
  components: {
    itemId: string;
    itemCode: string;
    itemName: string;
    additionStage: string;
    referenceQty: number;
    scaledTheoreticalQty: number;
    toleranceMin: number;
    toleranceMax: number;
    unit: string;
    currentOnHand: number;
    currentReserved: number;
    currentQuarantined: number;
    netAvailable: number;
    shortage: number;
    isShortage: boolean;
    activeConcentrationUsed?: number;
    suggestedPurchaseQty: number;
    standardUnitCost: number;
    lineTotalCost: number;
  }[];
  packaging: {
    itemId: string;
    itemCode: string;
    itemName: string;
    referenceQty: number;
    scaledQty: number;
    unit: string;
    netAvailable: number;
    shortage: number;
    isShortage: boolean;
    standardUnitCost: number;
    lineTotalCost: number;
  }[];
  totalTheoreticalMaterialWeight: number;
  totalEstimatedMaterialCost: number;
  totalEstimatedPackagingCost: number;
  estimatedLaborCost: number;
  estimatedMachineOverheadCost: number;
  totalBatchCostEstimate: number;
  estimatedUnitCost: number;
  hasShortages: boolean;
  warnings: string[];
}

export function calculateBatchRequirements(
  formula: Formula,
  targetQuantity: number,
  allBalances: InventoryBalance[],
  allItems: Map<string, ItemMaster>
): BatchCalculationResult {
  if (formula.referenceBatchSize <= 0) {
    throw new Error('Reference batch size must be greater than zero');
  }

  const scaleFactor = targetQuantity / formula.referenceBatchSize;
  const warnings: string[] = [];

  // Expected yield output calculation
  const yieldFraction = (formula.expectedYieldPercent || 100) / 100;
  const expectedGrossYield = targetQuantity * yieldFraction;

  let totalTheoreticalMaterialWeight = 0;
  let totalEstimatedMaterialCost = 0;

  // Aggregate current usable stock across balances
  const getStockSummary = (itemId: string) => {
    const itemBalances = allBalances.filter((b) => b.itemId === itemId);
    const onHand = itemBalances.reduce((sum, b) => sum + b.onHand, 0);
    const reserved = itemBalances.reduce((sum, b) => sum + b.reserved, 0);
    const quarantined = itemBalances.reduce((sum, b) => sum + b.quarantined + b.blocked, 0);
    // Usable available = on-hand minus active reservations, minus quarantined/blocked
    const netAvailable = Math.max(0, onHand - reserved - quarantined);
    return { onHand, reserved, quarantined, netAvailable };
  };

  const calculatedComponents = formula.lines.map((line) => {
    let scaledQty = line.referenceQuantity * scaleFactor;
    const itemMaster = allItems.get(line.itemId);

    // Active concentration correction if specified (PRD FBE-006)
    if (line.activeConcentrationRequired && itemMaster?.activeConcentration) {
      if (itemMaster.activeConcentration < 100) {
        const factor = (line.activeConcentrationRequired / itemMaster.activeConcentration);
        scaledQty = scaledQty * factor;
      }
    }

    totalTheoreticalMaterialWeight += scaledQty;

    const stock = getStockSummary(line.itemId);
    const shortage = Math.max(0, scaledQty - stock.netAvailable);

    // Tolerance bounds
    const tolPercent = line.permittedTolerancePercent || 1.0;
    const toleranceMin = scaledQty * (1 - tolPercent / 100);
    const toleranceMax = scaledQty * (1 + tolPercent / 100);

    // Purchase suggestion based on MOQ & pack sizes (PRD FBE-011)
    let suggestedPurchaseQty = 0;
    if (shortage > 0) {
      const moq = itemMaster?.minOrderQty || 0;
      suggestedPurchaseQty = Math.max(shortage, moq);
    }

    const unitCost = itemMaster?.standardCost || 0;
    const lineCost = scaledQty * unitCost;
    totalEstimatedMaterialCost += lineCost;

    return {
      itemId: line.itemId,
      itemCode: line.itemCode,
      itemName: line.itemName,
      additionStage: line.additionStage,
      referenceQty: line.referenceQuantity,
      scaledTheoreticalQty: Number(scaledQty.toFixed(2)),
      toleranceMin: Number(toleranceMin.toFixed(2)),
      toleranceMax: Number(toleranceMax.toFixed(2)),
      unit: line.unit,
      currentOnHand: stock.onHand,
      currentReserved: stock.reserved,
      currentQuarantined: stock.quarantined,
      netAvailable: stock.netAvailable,
      shortage: Number(shortage.toFixed(2)),
      isShortage: shortage > 0,
      activeConcentrationUsed: itemMaster?.activeConcentration,
      suggestedPurchaseQty: Number(suggestedPurchaseQty.toFixed(2)),
      standardUnitCost: unitCost,
      lineTotalCost: Number(lineCost.toFixed(2)),
    };
  });

  // Calculate packaging lines
  let totalEstimatedPackagingCost = 0;
  const calculatedPackaging = (formula.packagingLines || []).map((line) => {
    // Packaging scales with saleable units
    const scaledQty = Math.ceil(line.referenceQuantity * scaleFactor);
    const itemMaster = allItems.get(line.itemId);
    const stock = getStockSummary(line.itemId);
    const shortage = Math.max(0, scaledQty - stock.netAvailable);

    const unitCost = itemMaster?.standardCost || 0;
    const lineCost = scaledQty * unitCost;
    totalEstimatedPackagingCost += lineCost;

    return {
      itemId: line.itemId,
      itemCode: line.itemCode,
      itemName: line.itemName,
      referenceQty: line.referenceQuantity,
      scaledQty,
      unit: line.unit,
      netAvailable: stock.netAvailable,
      shortage,
      isShortage: shortage > 0,
      standardUnitCost: unitCost,
      lineTotalCost: Number(lineCost.toFixed(2)),
    };
  });

  const hasShortages =
    calculatedComponents.some((c) => c.isShortage) ||
    calculatedPackaging.some((p) => p.isShortage);

  if (hasShortages) {
    warnings.push('Stock shortages identified for one or more critical batch ingredients or packaging.');
  }

  if (formula.status !== 'approved') {
    warnings.push(`Caution: Formula is currently in status "${formula.status}". Authorised release requires status "approved".`);
  }

  // Estimated labor and overhead
  const laborRatePerHour = 28.5; // ETB / br per hour
  const machineRatePerHour = 45.0; // ETB / br per hour
  const estimatedLaborCost = Number(((formula.laborHoursPerBatch || 2) * scaleFactor * laborRatePerHour).toFixed(2));
  const estimatedMachineOverheadCost = Number(((formula.machineHoursPerBatch || 3) * scaleFactor * machineRatePerHour).toFixed(2));

  const totalBatchCostEstimate = Number(
    (totalEstimatedMaterialCost + totalEstimatedPackagingCost + estimatedLaborCost + estimatedMachineOverheadCost).toFixed(2)
  );

  const estimatedUnitCost = targetQuantity > 0 ? Number((totalBatchCostEstimate / targetQuantity).toFixed(3)) : 0;

  return {
    formulaId: formula.id,
    formulaVersion: formula.version,
    referenceBatchSize: formula.referenceBatchSize,
    targetBatchSize: targetQuantity,
    batchUnit: formula.batchUnit,
    scaleFactor: Number(scaleFactor.toFixed(3)),
    expectedYieldPercent: formula.expectedYieldPercent,
    expectedGrossYield: Number(expectedGrossYield.toFixed(2)),
    components: calculatedComponents,
    packaging: calculatedPackaging,
    totalTheoreticalMaterialWeight: Number(totalTheoreticalMaterialWeight.toFixed(2)),
    totalEstimatedMaterialCost: Number(totalEstimatedMaterialCost.toFixed(2)),
    totalEstimatedPackagingCost: Number(totalEstimatedPackagingCost.toFixed(2)),
    estimatedLaborCost,
    estimatedMachineOverheadCost,
    totalBatchCostEstimate,
    estimatedUnitCost,
    hasShortages,
    warnings,
  };
}

/**
 * Explodes an approved formula into populated, typed ProductionOrderComponent requirements
 * based on the target production quantity.
 */
export function explodeFormulaToOrderComponents(
  formula: Formula,
  targetQuantity: number,
  allBalances: InventoryBalance[] = [],
  allItems: Map<string, ItemMaster> = new Map()
): ProductionOrderComponent[] {
  if (formula.referenceBatchSize <= 0) {
    throw new Error('Reference batch size must be greater than zero');
  }
  if (targetQuantity <= 0) {
    throw new Error('Target production quantity must be greater than zero');
  }

  const calcResult = calculateBatchRequirements(formula, targetQuantity, allBalances, allItems);

  const components: ProductionOrderComponent[] = [];

  calcResult.components.forEach((comp, idx) => {
    components.push({
      id: `POC-RM-${comp.itemId}-${idx + 1}`,
      itemId: comp.itemId,
      itemCode: comp.itemCode,
      itemName: comp.itemName,
      theoreticalQty: comp.scaledTheoreticalQty,
      reservedQty: 0,
      issuedQty: 0,
      returnedQty: 0,
      actualConsumedQty: 0,
      unit: comp.unit,
      allocatedLotNumbers: [],
      stage: comp.additionStage || 'Stage 1 Premix',
    });
  });

  calcResult.packaging.forEach((pkg, idx) => {
    components.push({
      id: `POC-PKG-${pkg.itemId}-${idx + 1}`,
      itemId: pkg.itemId,
      itemCode: pkg.itemCode,
      itemName: pkg.itemName,
      theoreticalQty: pkg.scaledQty,
      reservedQty: 0,
      issuedQty: 0,
      returnedQty: 0,
      actualConsumedQty: 0,
      unit: pkg.unit,
      allocatedLotNumbers: [],
      stage: 'Packaging Line',
    });
  });

  const formulaHasLines =
    (formula.lines && formula.lines.length > 0) ||
    (formula.packagingLines && formula.packagingLines.length > 0);

  if (formulaHasLines && components.length === 0) {
    throw new Error(`Formula ${formula.code} defines components, but exploded component list is empty.`);
  }

  return components;
}
