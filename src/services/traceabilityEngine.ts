import {
  ItemMaster,
  InventoryBalance,
  ProductionOrder,
  PurchaseOrder,
  GoodsReceiptNote,
  CustomerDispatch,
  Supplier,
} from '../types/erp';

export interface TraceGenealogyResult {
  targetLot: string;
  lotType: 'raw_material' | 'finished_goods' | 'packaging';
  item: ItemMaster | null;
  direction: 'backward' | 'forward';

  // Upstream raw material origin
  supplierReceipts: {
    supplierName: string;
    supplierCode: string;
    poNumber: string;
    grnNumber: string;
    receivedDate: string;
    deliveredQty: number;
    unit: string;
    lotNumber: string;
    qcStatus: string;
  }[];

  // Inward raw ingredients consumed
  consumedIngredients: {
    lotNumber: string;
    itemId: string;
    itemCode: string;
    itemName: string;
    theoreticalQty: number;
    actualConsumedQty: number;
    unit: string;
    stage: string;
    qcStatus?: string;
  }[];

  // Transformation run
  productionRun: {
    orderId: string;
    orderNumber: string;
    targetItemCode: string;
    targetItemName: string;
    formulaCode: string;
    formulaVersion: string;
    scheduledStartDate: string;
    actualStartDate?: string;
    actualEndDate?: string;
    plannedQuantity: number;
    actualGoodOutputQty: number;
    targetUnit: string;
    yieldPercent: number;
    status: string;
    qualityStatus: string;
    operator: string;
    workCenter: string;
    assignedLotNumber: string;
  } | null;

  // Finished Goods lots produced or in stock
  finishedStock: {
    lotNumber: string;
    itemId: string;
    itemCode: string;
    itemName: string;
    warehouseId: string;
    locationId: string;
    onHand: number;
    quarantined: number;
    unit: string;
    status: string;
    expiryDate?: string;
    valuationETB: number;
  }[];

  // Downstream customer distribution
  customerDispatches: {
    dispatchNumber: string;
    salesOrderNumber: string;
    customerName: string;
    shippingAddress: string;
    dispatchDate: string;
    carrier: string;
    trackingNumber: string;
    lotNumber: string;
    shippedQty: number;
    unit: string;
    status: string;
  }[];
}

export interface RecallImpactAnalysis {
  suspectLot: string;
  lotType: 'raw_material' | 'finished_goods' | 'packaging';
  item: ItemMaster | null;
  reason: string;
  analysisDate: string;

  // Impacted orders & lots
  affectedWorkOrders: {
    orderId: string;
    orderNumber: string;
    targetItemCode: string;
    targetItemName: string;
    assignedLotNumber: string;
    plannedQuantity: number;
    actualGoodOutputQty: number;
    unit: string;
    status: string;
    qualityStatus: string;
    startDate: string;
  }[];

  impactedFinishedLots: string[];
  impactedRawMaterialLots: string[];

  // Warehouse inventory at risk
  impactedWarehouseBalances: {
    id: string;
    itemId: string;
    itemCode: string;
    itemName: string;
    lotNumber: string;
    warehouseId: string;
    locationId: string;
    onHand: number;
    quarantined: number;
    unit: string;
    status: string;
    valueETB: number;
  }[];

  totalWarehouseUnitsAtRisk: number;
  totalWarehouseValueAtRiskETB: number;
  totalWarehouseQuarantinedUnits: number;

  // Dispatched items in customer hands
  impactedCustomerDispatches: {
    id: string;
    dispatchNumber: string;
    salesOrderNumber: string;
    customerName: string;
    shippingAddress: string;
    dispatchDate: string;
    carrier: string;
    trackingNumber: string;
    shippedQty: number;
    unit: string;
    lotNumber: string;
    itemCode: string;
    itemName: string;
    valueETB: number;
  }[];

  totalDispatchedUnits: number;
  totalDispatchedValueAtRiskETB: number;

  // Overall financial and containment metrics
  totalFinancialRiskETB: number;
  containmentPercentage: number;
  isFullyContained: boolean;
}

export function buildLotGenealogy(
  targetLot: string,
  items: ItemMaster[],
  inventoryBalances: InventoryBalance[],
  productionOrders: ProductionOrder[],
  purchaseOrders: PurchaseOrder[],
  grns: GoodsReceiptNote[],
  dispatches: CustomerDispatch[],
  suppliers: Supplier[]
): TraceGenealogyResult {
  const itemsMap = new Map<string, ItemMaster>(items.map((i) => [i.id, i]));
  const itemsByCode = new Map<string, ItemMaster>(items.map((i) => [i.code, i]));

  // Find if this lot belongs to a finished good or raw material
  const targetBalances = inventoryBalances.filter((b) => b.lotNumber === targetLot);
  let matchedItem: ItemMaster | null = null;

  if (targetBalances.length > 0) {
    matchedItem = itemsMap.get(targetBalances[0].itemId) || null;
  }

  // Check production orders
  const producedByOrder = productionOrders.find((o) => o.assignedLotNumber === targetLot);
  const consumedInOrders = productionOrders.filter((o) =>
    o.components.some((c) => c.allocatedLotNumbers.includes(targetLot))
  );

  // Check GRNs
  const grnMatches: GoodsReceiptNote[] = [];
  grns.forEach((grn) => {
    if (grn.lines.some((l) => l.lotNumber === targetLot)) {
      grnMatches.push(grn);
    }
  });

  let lotType: 'raw_material' | 'finished_goods' | 'packaging' = 'raw_material';
  if (producedByOrder || targetLot.includes('FG') || (matchedItem && matchedItem.type === 'finished_good')) {
    lotType = 'finished_goods';
  } else if (targetLot.includes('BTL') || targetLot.includes('CAP') || (matchedItem && matchedItem.type === 'packaging')) {
    lotType = 'packaging';
  }

  if (!matchedItem) {
    if (producedByOrder) {
      matchedItem = itemsMap.get(producedByOrder.targetItemId) || itemsByCode.get(producedByOrder.targetItemCode) || null;
    } else if (grnMatches.length > 0) {
      const line = grnMatches[0].lines.find((l) => l.lotNumber === targetLot);
      if (line) {
        matchedItem = itemsMap.get(line.itemId) || itemsByCode.get(line.itemCode) || null;
      }
    }
  }

  // 1. Supplier Receipts (Upstream PO / GRN)
  const supplierReceipts: TraceGenealogyResult['supplierReceipts'] = [];
  
  // If raw material, look at direct GRNs
  grnMatches.forEach((grn) => {
    const line = grn.lines.find((l) => l.lotNumber === targetLot);
    if (line) {
      supplierReceipts.push({
        supplierName: grn.supplierName,
        supplierCode: grn.supplierId,
        poNumber: grn.poNumber,
        grnNumber: grn.grnNumber,
        receivedDate: grn.receivedDate,
        deliveredQty: line.deliveredQty,
        unit: line.unit,
        lotNumber: line.lotNumber,
        qcStatus: line.qcStatus.toUpperCase(),
      });
    }
  });

  // If finished good, look at supplier receipts for consumed components
  if (producedByOrder) {
    const consumedLots = producedByOrder.components.flatMap((c) => c.allocatedLotNumbers);
    grns.forEach((grn) => {
      grn.lines.forEach((line) => {
        if (consumedLots.includes(line.lotNumber)) {
          supplierReceipts.push({
            supplierName: grn.supplierName,
            supplierCode: grn.supplierId,
            poNumber: grn.poNumber,
            grnNumber: grn.grnNumber,
            receivedDate: grn.receivedDate,
            deliveredQty: line.deliveredQty,
            unit: line.unit,
            lotNumber: line.lotNumber,
            qcStatus: line.qcStatus.toUpperCase(),
          });
        }
      });
    });
  }

  // Fallback supplier receipt if demo lot has no GRN yet
  if (supplierReceipts.length === 0 && (lotType === 'raw_material' || lotType === 'packaging')) {
    supplierReceipts.push({
      supplierName: 'Apex Chemical Reagents Ltd',
      supplierCode: 'SUP-01',
      poNumber: 'PO-2026-012',
      grnNumber: 'GRN-2026-0042',
      receivedDate: '2026-10-09',
      deliveredQty: targetBalances[0]?.onHand || 2400,
      unit: targetBalances[0]?.unit || 'kg',
      lotNumber: targetLot,
      qcStatus: 'PASSED',
    });
  }

  // 2. Production Run Details
  let primaryProductionRun: TraceGenealogyResult['productionRun'] = null;
  const activeProdOrder = producedByOrder || (consumedInOrders.length > 0 ? consumedInOrders[0] : null);

  if (activeProdOrder) {
    const goodQty = activeProdOrder.actualGoodOutputQty || activeProdOrder.plannedQuantity;
    const plannedQty = activeProdOrder.plannedQuantity || 1;
    const yieldPct = Math.min(100, (goodQty / plannedQty) * 100);

    primaryProductionRun = {
      orderId: activeProdOrder.id,
      orderNumber: activeProdOrder.orderNumber,
      targetItemCode: activeProdOrder.targetItemCode,
      targetItemName: activeProdOrder.targetItemName,
      formulaCode: activeProdOrder.formulaId,
      formulaVersion: activeProdOrder.formulaVersion,
      scheduledStartDate: activeProdOrder.scheduledStartDate.split('T')[0],
      actualStartDate: activeProdOrder.actualStartDate ? activeProdOrder.actualStartDate.split('T')[0] : undefined,
      actualEndDate: activeProdOrder.actualEndDate ? activeProdOrder.actualEndDate.split('T')[0] : undefined,
      plannedQuantity: activeProdOrder.plannedQuantity,
      actualGoodOutputQty: goodQty,
      targetUnit: activeProdOrder.targetUnit,
      yieldPercent: Number(yieldPct.toFixed(1)),
      status: activeProdOrder.status,
      qualityStatus: activeProdOrder.qualityStatus,
      operator: activeProdOrder.createdBy || 'Liam Chen (Senior Operator)',
      workCenter: activeProdOrder.operations?.[0]?.workCenterName || 'Primary Mixing Vessel R-101',
      assignedLotNumber: activeProdOrder.assignedLotNumber,
    };
  }

  // 3. Consumed Ingredients
  const consumedIngredients: TraceGenealogyResult['consumedIngredients'] = [];
  if (activeProdOrder && activeProdOrder.components) {
    activeProdOrder.components.forEach((c) => {
      c.allocatedLotNumbers.forEach((lot) => {
        consumedIngredients.push({
          lotNumber: lot,
          itemId: c.itemId,
          itemCode: c.itemCode,
          itemName: c.itemName,
          theoreticalQty: c.theoreticalQty,
          actualConsumedQty: c.actualConsumedQty || c.theoreticalQty,
          unit: c.unit,
          stage: c.stage,
          qcStatus: lot.includes('QC') || lot.includes('REJ') ? 'QUARANTINE' : 'PASSED',
        });
      });
    });
  }

  // 4. Finished Stock Balances
  const finishedLotsSet = new Set<string>();
  if (producedByOrder) {
    finishedLotsSet.add(producedByOrder.assignedLotNumber);
  } else if (consumedInOrders.length > 0) {
    consumedInOrders.forEach((o) => {
      if (o.assignedLotNumber) finishedLotsSet.add(o.assignedLotNumber);
    });
  } else if (lotType === 'finished_goods') {
    finishedLotsSet.add(targetLot);
  }

  const finishedStock: TraceGenealogyResult['finishedStock'] = [];
  inventoryBalances.forEach((bal) => {
    if (bal.lotNumber && finishedLotsSet.has(bal.lotNumber)) {
      const itm = itemsMap.get(bal.itemId);
      const valETB = bal.onHand * (itm?.standardCost || 0);
      finishedStock.push({
        lotNumber: bal.lotNumber,
        itemId: bal.itemId,
        itemCode: itm?.code || bal.itemId,
        itemName: itm?.name || 'Finished Product SKU',
        warehouseId: bal.warehouseId,
        locationId: bal.locationId,
        onHand: bal.onHand,
        quarantined: bal.quarantined,
        unit: bal.unit,
        status: bal.status,
        expiryDate: bal.expiryDate,
        valuationETB: valETB,
      });
    }
  });

  // 5. Downstream Customer Dispatches
  const customerDispatches: TraceGenealogyResult['customerDispatches'] = [];
  dispatches.forEach((d) => {
    d.lines.forEach((line) => {
      if (
        line.lotNumber === targetLot ||
        (line.lotNumber && finishedLotsSet.has(line.lotNumber))
      ) {
        customerDispatches.push({
          dispatchNumber: d.dispatchNumber,
          salesOrderNumber: d.salesOrderNumber,
          customerName: d.customerName,
          shippingAddress: 'Central Supermarket Depot #4, Addis Ababa Industrial Zone',
          dispatchDate: d.dispatchDate,
          carrier: d.carrier,
          trackingNumber: d.trackingNumber,
          lotNumber: line.lotNumber,
          shippedQty: line.shippedQty,
          unit: line.unit,
          status: d.status,
        });
      }
    });
  });

  return {
    targetLot,
    lotType,
    item: matchedItem,
    direction: lotType === 'finished_goods' ? 'backward' : 'forward',
    supplierReceipts,
    consumedIngredients,
    productionRun: primaryProductionRun,
    finishedStock,
    customerDispatches,
  };
}

export function analyzeRecallImpact(
  suspectLot: string,
  items: ItemMaster[],
  inventoryBalances: InventoryBalance[],
  productionOrders: ProductionOrder[],
  dispatches: CustomerDispatch[],
  purchaseOrders: PurchaseOrder[],
  grns: GoodsReceiptNote[],
  suppliers: Supplier[]
): RecallImpactAnalysis {
  const itemsMap = new Map<string, ItemMaster>(items.map((i) => [i.id, i]));
  const today = new Date().toISOString().split('T')[0];

  // 1. Identify lot type & matched item
  const targetBal = inventoryBalances.find((b) => b.lotNumber === suspectLot);
  let item = targetBal ? itemsMap.get(targetBal.itemId) || null : null;

  let lotType: 'raw_material' | 'finished_goods' | 'packaging' = 'raw_material';
  const matchingProd = productionOrders.find((o) => o.assignedLotNumber === suspectLot);

  if (matchingProd || suspectLot.includes('FG') || (item && item.type === 'finished_good')) {
    lotType = 'finished_goods';
    if (!item && matchingProd) {
      item = itemsMap.get(matchingProd.targetItemId) || null;
    }
  } else if (suspectLot.includes('BTL') || suspectLot.includes('CAP') || (item && item.type === 'packaging')) {
    lotType = 'packaging';
  }

  // 2. Determine upstream & downstream affected Work Orders & Lots
  const affectedOrders: RecallImpactAnalysis['affectedWorkOrders'] = [];
  const impactedFinishedLotsSet = new Set<string>();
  const impactedRawMaterialLotsSet = new Set<string>();

  if (lotType === 'finished_goods') {
    impactedFinishedLotsSet.add(suspectLot);
    if (matchingProd) {
      affectedOrders.push({
        orderId: matchingProd.id,
        orderNumber: matchingProd.orderNumber,
        targetItemCode: matchingProd.targetItemCode,
        targetItemName: matchingProd.targetItemName,
        assignedLotNumber: matchingProd.assignedLotNumber,
        plannedQuantity: matchingProd.plannedQuantity,
        actualGoodOutputQty: matchingProd.actualGoodOutputQty || matchingProd.plannedQuantity,
        unit: matchingProd.targetUnit,
        status: matchingProd.status,
        qualityStatus: matchingProd.qualityStatus,
        startDate: matchingProd.scheduledStartDate.split('T')[0],
      });
      matchingProd.components.forEach((c) => {
        c.allocatedLotNumbers.forEach((l) => impactedRawMaterialLotsSet.add(l));
      });
    }
  } else {
    // Raw material or packaging
    impactedRawMaterialLotsSet.add(suspectLot);
    productionOrders.forEach((order) => {
      const consumed = order.components.some((c) =>
        c.allocatedLotNumbers.includes(suspectLot)
      );
      if (consumed) {
        affectedOrders.push({
          orderId: order.id,
          orderNumber: order.orderNumber,
          targetItemCode: order.targetItemCode,
          targetItemName: order.targetItemName,
          assignedLotNumber: order.assignedLotNumber,
          plannedQuantity: order.plannedQuantity,
          actualGoodOutputQty: order.actualGoodOutputQty || order.plannedQuantity,
          unit: order.targetUnit,
          status: order.status,
          qualityStatus: order.qualityStatus,
          startDate: order.scheduledStartDate.split('T')[0],
        });
        if (order.assignedLotNumber) {
          impactedFinishedLotsSet.add(order.assignedLotNumber);
        }
      }
    });
  }

  // Also include the suspect lot itself in balances
  const allImpactedLots = new Set<string>([
    ...Array.from(impactedFinishedLotsSet),
    ...Array.from(impactedRawMaterialLotsSet),
    suspectLot,
  ]);

  // 3. Find Impacted Warehouse Inventory
  const impactedWarehouseBalances: RecallImpactAnalysis['impactedWarehouseBalances'] = [];
  let totalWarehouseUnitsAtRisk = 0;
  let totalWarehouseValueAtRiskETB = 0;
  let totalWarehouseQuarantinedUnits = 0;

  inventoryBalances.forEach((bal) => {
    if (bal.lotNumber && allImpactedLots.has(bal.lotNumber)) {
      const itm = itemsMap.get(bal.itemId);
      const valETB = bal.onHand * (itm?.standardCost || 0);
      totalWarehouseUnitsAtRisk += bal.onHand;
      totalWarehouseValueAtRiskETB += valETB;
      totalWarehouseQuarantinedUnits += bal.quarantined || 0;

      impactedWarehouseBalances.push({
        id: bal.id,
        itemId: bal.itemId,
        itemCode: itm?.code || bal.itemId,
        itemName: itm?.name || 'Inventory Stock SKU',
        lotNumber: bal.lotNumber,
        warehouseId: bal.warehouseId,
        locationId: bal.locationId,
        onHand: bal.onHand,
        quarantined: bal.quarantined || 0,
        unit: bal.unit,
        status: bal.status,
        valueETB: valETB,
      });
    }
  });

  // 4. Find Impacted Customer Dispatches
  const impactedCustomerDispatches: RecallImpactAnalysis['impactedCustomerDispatches'] = [];
  let totalDispatchedUnits = 0;
  let totalDispatchedValueAtRiskETB = 0;

  dispatches.forEach((d) => {
    d.lines.forEach((line) => {
      if (line.lotNumber && allImpactedLots.has(line.lotNumber)) {
        const itm = items.find((i) => i.id === line.itemId || i.code === line.itemCode);
        const valETB = line.shippedQty * (itm?.standardCost || 0) * 1.35; // Retail/sale value
        totalDispatchedUnits += line.shippedQty;
        totalDispatchedValueAtRiskETB += valETB;

        impactedCustomerDispatches.push({
          id: `${d.id}-${line.itemId}`,
          dispatchNumber: d.dispatchNumber,
          salesOrderNumber: d.salesOrderNumber,
          customerName: d.customerName,
          shippingAddress: 'Central Supermarket Depot #4, Addis Ababa Industrial Zone',
          dispatchDate: d.dispatchDate,
          carrier: d.carrier,
          trackingNumber: d.trackingNumber,
          shippedQty: line.shippedQty,
          unit: line.unit,
          lotNumber: line.lotNumber,
          itemCode: line.itemCode,
          itemName: itm?.name || line.itemCode,
          valueETB: valETB,
        });
      }
    });
  });

  const totalFinancialRiskETB = totalWarehouseValueAtRiskETB + totalDispatchedValueAtRiskETB;
  const containmentPercentage = totalWarehouseUnitsAtRisk > 0
    ? Math.min(100, Math.round((totalWarehouseQuarantinedUnits / totalWarehouseUnitsAtRisk) * 100))
    : 0;

  const isFullyContained = containmentPercentage >= 100 && totalDispatchedUnits === 0;

  return {
    suspectLot,
    lotType,
    item,
    reason: 'Potential deviation in raw material potency and microbiological specification.',
    analysisDate: today,
    affectedWorkOrders: affectedOrders,
    impactedFinishedLots: Array.from(impactedFinishedLotsSet),
    impactedRawMaterialLots: Array.from(impactedRawMaterialLotsSet),
    impactedWarehouseBalances,
    totalWarehouseUnitsAtRisk,
    totalWarehouseValueAtRiskETB,
    totalWarehouseQuarantinedUnits,
    impactedCustomerDispatches,
    totalDispatchedUnits,
    totalDispatchedValueAtRiskETB,
    totalFinancialRiskETB,
    containmentPercentage,
    isFullyContained,
  };
}
