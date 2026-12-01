import {
  ItemMaster,
  InventoryBalance,
  ProductionOrder,
  Formula,
  PurchaseOrder,
  Supplier,
} from '../types/erp';

export interface MrpPeggedOrder {
  orderId: string;
  orderNumber: string;
  targetItemCode: string;
  targetItemName: string;
  orderStatus: string;
  scheduledStartDate: string;
  plannedBatchQty: number;
  batchUnit: string;
  requiredQty: number;
  issuedQty: number;
  remainingNeededQty: number;
  unit: string;
  stageName: string;
}

export interface MrpReplenishmentSuggestion {
  itemId: string;
  itemCode: string;
  itemName: string;
  itemType: 'raw_material' | 'packaging';
  category: string;
  baseUnit: string;
  standardCostETB: number;

  // Inventory Ledger Netting
  physicalOnHand: number;
  quarantinedStock: number;
  reservedStock: number;
  netUsableAvailable: number;
  incomingPoQty: number;
  safetyStock: number;
  reorderPoint: number;
  minOrderQty: number;

  // Work Order Demand
  grossWorkOrderDemand: number;
  activeWorkOrdersCount: number;
  peggedOrders: MrpPeggedOrder[];

  // Projected Balance & Shortage
  projectedAvailableBalance: number;
  netDeficit: number;
  hasShortage: boolean;
  urgency: 'critical' | 'warning' | 'healthy';

  // Replenishment Suggestion Details
  suggestedOrderQty: number;
  earliestWorkOrderDate: string;
  suggestedNeedByDate: string;
  latestOrderByDate: string;
  isExpediteRequired: boolean;
  leadTimeDays: number;
  preferredSupplierId: string;
  preferredSupplierName: string;
  preferredSupplierContact?: string;
  estimatedTotalCostETB: number; // in Ethiopian Birr (br)
}

export interface MrpEngineResult {
  generatedAt: string;
  totalActiveWorkOrders: number;
  totalComponentsAnalyzed: number;
  totalSuggestionsCount: number;
  criticalShortagesCount: number;
  warningShortagesCount: number;
  totalReplenishmentSpendETB: number; // in Ethiopian Birr (br)
  suggestions: MrpReplenishmentSuggestion[];
  workOrderSummaries: {
    orderNumber: string;
    productName: string;
    plannedQty: number;
    unit: string;
    status: string;
    startDate: string;
    totalRequiredComponents: number;
    shortageComponentsCount: number;
    isFullyMaterialReady: boolean;
  }[];
}

export function runMaterialRequirementsPlanning(
  items: ItemMaster[],
  inventoryBalances: InventoryBalance[],
  productionOrders: ProductionOrder[],
  formulas: Formula[],
  purchaseOrders: PurchaseOrder[],
  suppliers: Supplier[]
): MrpEngineResult {
  const now = new Date();
  const todayIso = now.toISOString().split('T')[0];

  // 1. Identify all active work orders (not completed, not cancelled)
  const activeOrders = productionOrders.filter(
    (o) => o.status !== 'completed' && o.status !== 'cancelled' && o.status !== 'closed'
  );

  // 2. Map items by ID for O(1) lookup
  const itemsMap = new Map<string, ItemMaster>(items.map((i) => [i.id, i]));
  const formulasMap = new Map<string, Formula>(formulas.map((f) => [f.id, f]));
  const suppliersMap = new Map<string, Supplier>(suppliers.map((s) => [s.id, s]));

  // 3. Explode demand from each active work order
  const itemPeggedDemandMap = new Map<string, MrpPeggedOrder[]>();

  activeOrders.forEach((order) => {
    // Determine formula
    let formula = formulasMap.get(order.formulaId || '');
    if (!formula) {
      formula =
        formulas.find((f) => f.targetItemId === order.targetItemId) ||
        formulas.find((f) => f.code.includes(order.targetItemCode)) ||
        formulas[0];
    }

    const scaleFactor =
      order.scaleFactor ||
      (formula && formula.referenceBatchSize > 0
        ? order.plannedQuantity / formula.referenceBatchSize
        : 1.0);

    // If order has explicitly recorded components in order.components
    if (order.components && order.components.length > 0) {
      order.components.forEach((comp) => {
        const remainingNeeded = Math.max(0, comp.theoreticalQty - (comp.issuedQty || 0));
        if (remainingNeeded > 0) {
          const pegged: MrpPeggedOrder = {
            orderId: order.id,
            orderNumber: order.orderNumber,
            targetItemCode: order.targetItemCode,
            targetItemName: order.targetItemName,
            orderStatus: order.status,
            scheduledStartDate: order.scheduledStartDate,
            plannedBatchQty: order.plannedQuantity,
            batchUnit: order.targetUnit,
            requiredQty: comp.theoreticalQty,
            issuedQty: comp.issuedQty || 0,
            remainingNeededQty: remainingNeeded,
            unit: comp.unit,
            stageName: comp.stage || 'Production Line',
          };

          const existing = itemPeggedDemandMap.get(comp.itemId) || [];
          existing.push(pegged);
          itemPeggedDemandMap.set(comp.itemId, existing);
        }
      });
    } else if (formula) {
      // Explode from formula definition
      formula.lines.forEach((line) => {
        const grossQty = line.referenceQuantity * scaleFactor;
        const pegged: MrpPeggedOrder = {
          orderId: order.id,
          orderNumber: order.orderNumber,
          targetItemCode: order.targetItemCode,
          targetItemName: order.targetItemName,
          orderStatus: order.status,
          scheduledStartDate: order.scheduledStartDate,
          plannedBatchQty: order.plannedQuantity,
          batchUnit: order.targetUnit,
          requiredQty: grossQty,
          issuedQty: 0,
          remainingNeededQty: grossQty,
          unit: line.unit,
          stageName: line.additionStage || 'Compounding',
        };

        const existing = itemPeggedDemandMap.get(line.itemId) || [];
        existing.push(pegged);
        itemPeggedDemandMap.set(line.itemId, existing);
      });

      formula.packagingLines.forEach((pkg) => {
        const grossQty = pkg.referenceQuantity * scaleFactor;
        const pegged: MrpPeggedOrder = {
          orderId: order.id,
          orderNumber: order.orderNumber,
          targetItemCode: order.targetItemCode,
          targetItemName: order.targetItemName,
          orderStatus: order.status,
          scheduledStartDate: order.scheduledStartDate,
          plannedBatchQty: order.plannedQuantity,
          batchUnit: order.targetUnit,
          requiredQty: grossQty,
          issuedQty: 0,
          remainingNeededQty: grossQty,
          unit: pkg.unit,
          stageName: pkg.additionStage || 'Bottling Line',
        };

        const existing = itemPeggedDemandMap.get(pkg.itemId) || [];
        existing.push(pegged);
        itemPeggedDemandMap.set(pkg.itemId, existing);
      });
    }
  });

  // 4. Analyze inventory balances & incoming purchase orders for each relevant item
  // Filter items to raw materials and packaging
  const rawAndPackagingItems = items.filter(
    (i) => i.type === 'raw_material' || i.type === 'packaging'
  );

  const suggestions: MrpReplenishmentSuggestion[] = [];
  let totalReplenishmentSpendETB = 0;
  let criticalCount = 0;
  let warningCount = 0;

  rawAndPackagingItems.forEach((item) => {
    const balances = inventoryBalances.filter((b) => b.itemId === item.id);
    const physicalOnHand = balances.reduce((sum, b) => sum + b.onHand, 0);
    const quarantinedStock = balances
      .filter((b) => b.status === 'quarantined' || b.quarantined > 0)
      .reduce((sum, b) => sum + (b.quarantined || b.onHand), 0);
    const reservedStock = balances.reduce((sum, b) => sum + (b.reserved || 0), 0);
    const netUsableAvailable = Math.max(0, physicalOnHand - quarantinedStock);

    // Incoming PO quantities (approved or sent to supplier, not fully received)
    const incomingPoQty = purchaseOrders
      .filter(
        (po) =>
          po.status === 'approved' ||
          po.status === 'sent_to_supplier' ||
          po.status === 'partially_received'
      )
      .flatMap((po) => po.lines)
      .filter((line) => line.itemId === item.id)
      .reduce((sum, line) => sum + Math.max(0, line.orderedQty - line.receivedQty), 0);

    const peggedOrders = itemPeggedDemandMap.get(item.id) || [];
    const grossWorkOrderDemand = peggedOrders.reduce(
      (sum, p) => sum + p.remainingNeededQty,
      0
    );

    const safetyStock = item.safetyStock || 0;
    const reorderPoint = item.reorderPoint || 0;
    const minOrderQty = item.minOrderQty || 100;

    // Projected Available Balance
    const projectedAvailableBalance = netUsableAvailable + incomingPoQty - grossWorkOrderDemand;

    // Net deficit
    const hasImmediateDeficit = netUsableAvailable < grossWorkOrderDemand;
    const hasBufferDeficit = projectedAvailableBalance < safetyStock;
    const hasShortage = hasImmediateDeficit || hasBufferDeficit;

    // Calculate replenishment quantity
    let netDeficit = 0;
    if (hasImmediateDeficit) {
      netDeficit = grossWorkOrderDemand + safetyStock - (netUsableAvailable + incomingPoQty);
    } else if (hasBufferDeficit) {
      netDeficit = safetyStock - projectedAvailableBalance;
    }
    netDeficit = Math.max(0, netDeficit);

    // Suggest quantity (round up to MOQ)
    const suggestedOrderQty = netDeficit > 0 ? Math.max(netDeficit, minOrderQty) : 0;

    // Supplier & Lead time calculations
    const preferredSupplier =
      suppliersMap.get(item.preferredSupplierId || '') ||
      suppliers[0] || {
        id: 'SUP-01',
        name: 'Apex Chemical Reagents Ltd',
        leadTimeDays: 7,
      };

    const leadTimeDays = item.leadTimeDays || preferredSupplier.leadTimeDays || 7;

    // Determine earliest work order date
    let earliestWorkOrderDate = todayIso;
    if (peggedOrders.length > 0) {
      earliestWorkOrderDate = peggedOrders
        .map((p) => p.scheduledStartDate.slice(0, 10))
        .sort()[0];
    } else {
      // If no active work orders, suggest 7 days out
      const d = new Date(now.getTime() + 7 * 86400000);
      earliestWorkOrderDate = d.toISOString().split('T')[0];
    }

    // Need by date: 1 day before earliest start date
    const earliestDateObj = new Date(earliestWorkOrderDate);
    const needByDateObj = new Date(earliestDateObj.getTime() - 1 * 86400000);
    // If need-by is in the past, set to tomorrow
    const suggestedNeedByDate =
      needByDateObj.toISOString().split('T')[0] < todayIso
        ? new Date(now.getTime() + 1 * 86400000).toISOString().split('T')[0]
        : needByDateObj.toISOString().split('T')[0];

    // Latest order by date: needByDate - leadTimeDays
    const finalNeedByObj = new Date(suggestedNeedByDate);
    const orderByDateObj = new Date(finalNeedByObj.getTime() - leadTimeDays * 86400000);
    const latestOrderByDate = orderByDateObj.toISOString().split('T')[0];
    const isExpediteRequired = latestOrderByDate <= todayIso;

    // Urgency determination
    let urgency: 'critical' | 'warning' | 'healthy' = 'healthy';
    if (hasImmediateDeficit) {
      urgency = 'critical';
      criticalCount++;
    } else if (hasBufferDeficit) {
      urgency = 'warning';
      warningCount++;
    }

    const estimatedTotalCostETB = suggestedOrderQty * (item.standardCost || 0);
    if (suggestedOrderQty > 0) {
      totalReplenishmentSpendETB += estimatedTotalCostETB;
    }

    suggestions.push({
      itemId: item.id,
      itemCode: item.code,
      itemName: item.name,
      itemType: item.type as 'raw_material' | 'packaging',
      category: item.category,
      baseUnit: item.baseUnit,
      standardCostETB: item.standardCost || 0,
      physicalOnHand,
      quarantinedStock,
      reservedStock,
      netUsableAvailable,
      incomingPoQty,
      safetyStock,
      reorderPoint,
      minOrderQty,
      grossWorkOrderDemand,
      activeWorkOrdersCount: peggedOrders.length,
      peggedOrders,
      projectedAvailableBalance,
      netDeficit,
      hasShortage,
      urgency,
      suggestedOrderQty,
      earliestWorkOrderDate,
      suggestedNeedByDate,
      latestOrderByDate,
      isExpediteRequired,
      leadTimeDays,
      preferredSupplierId: preferredSupplier.id,
      preferredSupplierName: preferredSupplier.name,
      preferredSupplierContact: preferredSupplier.email || preferredSupplier.phone,
      estimatedTotalCostETB,
    });
  });

  // Sort suggestions: Critical first, then Warning, then Healthy
  suggestions.sort((a, b) => {
    const score = { critical: 3, warning: 2, healthy: 1 };
    if (score[b.urgency] !== score[a.urgency]) {
      return score[b.urgency] - score[a.urgency];
    }
    return b.grossWorkOrderDemand - a.grossWorkOrderDemand;
  });

  // 5. Work Order Material Readiness Summaries
  const workOrderSummaries = activeOrders.map((order) => {
    const requiredItems = suggestions.filter((s) =>
      s.peggedOrders.some((p) => p.orderId === order.id)
    );

    const shortageItems = requiredItems.filter((s) => s.urgency === 'critical');

    return {
      orderNumber: order.orderNumber,
      productName: order.targetItemName,
      plannedQty: order.plannedQuantity,
      unit: order.targetUnit,
      status: order.status,
      startDate: order.scheduledStartDate,
      totalRequiredComponents: requiredItems.length,
      shortageComponentsCount: shortageItems.length,
      isFullyMaterialReady: shortageItems.length === 0,
    };
  });

  return {
    generatedAt: now.toISOString(),
    totalActiveWorkOrders: activeOrders.length,
    totalComponentsAnalyzed: rawAndPackagingItems.length,
    totalSuggestionsCount: suggestions.filter((s) => s.suggestedOrderQty > 0).length,
    criticalShortagesCount: criticalCount,
    warningShortagesCount: warningCount,
    totalReplenishmentSpendETB,
    suggestions,
    workOrderSummaries,
  };
}
