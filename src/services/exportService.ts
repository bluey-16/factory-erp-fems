import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  InventoryBalance,
  StockMovement,
  ItemMaster,
  QualityInspection,
  NonConformanceRecord,
  UserAccount,
} from '../types/erp';
import { MrpEngineResult } from './mrpEngine';
import { formatCurrency } from '../utils/currency';

interface BaseExportOptions {
  companyName?: string;
  generatedBy?: string;
  factoryName?: string;
  notes?: string;
}

// ---------------------------------------------------------------------------
// Helper: Draw Professional Corporate Header & Footer on jsPDF
// ---------------------------------------------------------------------------
function drawPdfHeaderAndFooter(
  doc: jsPDF,
  title: string,
  subtitle: string,
  options: BaseExportOptions
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const today = new Date().toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  // Top Accent Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 48, 'F');

  // Company Name & System Brand
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text(options.companyName || 'ASTER MANUFACTURING GROUP', 24, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184); // slate-400
  doc.text('Factory ERP & Manufacturing Execution System (v1.0)', 24, 36);

  // Top-Right Metadata
  doc.setFontSize(8);
  doc.setTextColor(226, 232, 240); // slate-200
  doc.text(`Generated: ${today}`, pageWidth - 24, 20, { align: 'right' });
  doc.text(`Operator: ${options.generatedBy || 'System Auditor'}`, pageWidth - 24, 32, { align: 'right' });
  doc.text('Currency: ETB (br)', pageWidth - 24, 44, { align: 'right' });

  // Document Title & Subtitle
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text(title, 24, 70);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139); // slate-500
  doc.text(subtitle, 24, 84);

  // Line separator
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.setLineWidth(0.75);
  doc.line(24, 92, pageWidth - 24, 92);
}

function attachPdfFooter(doc: jsPDF, classification: string = 'OFFICIAL / RESTRICTED') {
  const pageCount = (doc as any).internal.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);

    // Footer divider line
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(24, pageHeight - 24, pageWidth - 24, pageHeight - 24);

    // Left footnote
    doc.text(
      `Aster Manufacturing Group · ISO 9001 / GMP Traceability Certified · ${classification}`,
      24,
      pageHeight - 12
    );

    // Right page number
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - 24, pageHeight - 12, { align: 'right' });
  }
}

// ---------------------------------------------------------------------------
// 1. INVENTORY LOGS & VALUATION EXPORTS
// ---------------------------------------------------------------------------

export function exportInventoryLogsPDF(
  balances: InventoryBalance[],
  movements: StockMovement[],
  items: ItemMaster[],
  options: BaseExportOptions = {}
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const itemsMap = new Map(items.map((i) => [i.id, i]));

  const totalValuationETB = balances.reduce((sum, b) => {
    const item = itemsMap.get(b.itemId);
    return sum + b.onHand * (item?.standardCost || 0);
  }, 0);

  const totalOnHandUnits = balances.reduce((sum, b) => sum + b.onHand, 0);
  const totalQuarantinedUnits = balances.reduce((sum, b) => sum + b.quarantined, 0);

  drawPdfHeaderAndFooter(
    doc,
    'INVENTORY LEDGER, BALANCES & STOCK VALUATION REPORT',
    'Certified perpetual inventory positions, warehouse storage locations, and recent material movements',
    {
      companyName: options.companyName || 'Aster Manufacturing Group',
      generatedBy: options.generatedBy || 'Claire Stanfield (Operations Director)',
      factoryName: options.factoryName || 'Addis Industrial Plant #1',
    }
  );

  // KPI Summary Card Block
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(248, 250, 252); // slate-50
  doc.setDrawColor(203, 213, 225); // slate-300
  doc.roundedRect(24, 100, pageWidth - 48, 38, 4, 4, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Total Tracked SKUs:', 34, 115);
  doc.text('Total On-Hand Units:', 170, 115);
  doc.text('Quarantined Holding:', 320, 115);
  doc.text('Total Ledger Valuation (ETB):', 470, 115);
  doc.text('Movement Records:', 660, 115);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`${items.length} SKUs`, 34, 130);
  doc.text(`${totalOnHandUnits.toLocaleString()} Units`, 170, 130);
  doc.text(`${totalQuarantinedUnits.toLocaleString()} Units`, 320, 130);
  doc.setTextColor(29, 78, 216); // blue-700
  doc.text(`${formatCurrency(totalValuationETB)}`, 470, 130);
  doc.setTextColor(15, 23, 42);
  doc.text(`${movements.length} logged`, 660, 130);

  // Table 1: Current Inventory Balances
  const balanceRows = balances.map((b) => {
    const itm = itemsMap.get(b.itemId);
    const unitCost = itm?.standardCost || 0;
    const lineVal = b.onHand * unitCost;
    return [
      itm?.code || b.itemId,
      itm?.name || 'Item Master SKU',
      itm?.type?.replace(/_/g, ' ').toUpperCase() || 'RAW MATERIAL',
      b.lotNumber || 'N/A',
      `${b.warehouseId} / ${b.locationId}`,
      `${b.onHand.toLocaleString()} ${b.unit}`,
      `${b.quarantined.toLocaleString()} ${b.unit}`,
      `${Math.max(0, b.onHand - b.quarantined).toLocaleString()} ${b.unit}`,
      `${unitCost.toFixed(2)} br`,
      `${lineVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} br`,
      b.status.toUpperCase(),
    ];
  });

  autoTable(doc, {
    startY: 148,
    head: [[
      'Item Code',
      'Item Description',
      'Category',
      'Lot / Batch #',
      'Warehouse & Bay',
      'On Hand',
      'Quarantined',
      'Net Usable',
      'Std Cost',
      'Total Value (br)',
      'Status',
    ]],
    body: balanceRows,
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 3.5, font: 'helvetica' },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 70 },
      1: { cellWidth: 140 },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
      8: { halign: 'right' },
      9: { halign: 'right', fontStyle: 'bold', textColor: [29, 78, 216] },
      10: { halign: 'center', fontStyle: 'bold' },
    },
    didDrawPage: () => {
      // Keep margins clean
    },
  });

  // Table 2: Recent Movement Transactions
  const finalY = (doc as any).lastAutoTable.finalY || 350;
  if (finalY + 120 > doc.internal.pageSize.getHeight()) {
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Stock Movement Ledger Audit Trail (Recent Transactions)', 24, 40);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Stock Movement Ledger Audit Trail (Recent Transactions)', 24, finalY + 24);
  }

  const movementRows = movements.slice(0, 25).map((m) => {
    const itm = itemsMap.get(m.itemId);
    return [
      m.id,
      m.timestamp?.replace('T', ' ').slice(0, 16) || '',
      m.movementType.replace(/_/g, ' ').toUpperCase(),
      itm?.code || m.itemId,
      m.lotNumber || 'N/A',
      `${m.quantity > 0 ? '+' : ''}${m.quantity.toLocaleString()} ${m.unit}`,
      `${m.warehouseId} / ${m.locationId}`,
      `${m.referenceDocType}: ${m.referenceDocId}`,
      m.actor || 'Warehouse Operator',
      `${m.totalCost ? m.totalCost.toFixed(2) + ' br' : '0.00 br'}`,
    ];
  });

  autoTable(doc, {
    startY: finalY + 120 > doc.internal.pageSize.getHeight() ? 50 : finalY + 32,
    head: [[
      'Tx ID',
      'Date & Time',
      'Movement Type',
      'Item Code',
      'Lot #',
      'Quantity',
      'Warehouse / Bay',
      'Reference Ref',
      'Operator',
      'Total Cost (br)',
    ]],
    body: movementRows,
    theme: 'grid',
    styles: { fontSize: 7, cellPadding: 3, font: 'helvetica' },
    headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 70 },
      5: { halign: 'right', fontStyle: 'bold' },
      9: { halign: 'right' },
    },
  });

  attachPdfFooter(doc, 'INVENTORY / INTERNAL CONTROL');
  doc.save(`Inventory_Ledger_Report_${new Date().toISOString().split('T')[0]}.pdf`);
}

export function exportInventoryLogsExcel(
  balances: InventoryBalance[],
  movements: StockMovement[],
  items: ItemMaster[],
  options: BaseExportOptions = {}
) {
  const itemsMap = new Map(items.map((i) => [i.id, i]));
  const wb = XLSX.utils.book_new();

  // 1. Current Balances Sheet
  const balanceData = balances.map((b) => {
    const itm = itemsMap.get(b.itemId);
    const unitCost = itm?.standardCost || 0;
    const valuation = b.onHand * unitCost;
    return {
      'Item Code': itm?.code || b.itemId,
      'Item Description': itm?.name || 'Item SKU',
      'Category': itm?.category || 'General',
      'Item Type': itm?.type || 'raw_material',
      'Lot / Batch Number': b.lotNumber || 'N/A',
      'Warehouse ID': b.warehouseId,
      'Location / Bay': b.locationId,
      'Physical On Hand': b.onHand,
      'Quarantined Qty': b.quarantined,
      'Reserved Qty': b.reserved || 0,
      'Net Usable Qty': Math.max(0, b.onHand - b.quarantined),
      'Unit of Measure': b.unit,
      'Standard Cost (ETB)': unitCost,
      'Total Valuation (ETB)': valuation,
      'Expiry Date': b.expiryDate || '',
      'Status': b.status.toUpperCase(),
    };
  });

  const wsBalances = XLSX.utils.json_to_sheet(balanceData);
  wsBalances['!cols'] = [
    { wch: 16 }, { wch: 32 }, { wch: 16 }, { wch: 16 }, { wch: 20 },
    { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 14 },
    { wch: 16 }, { wch: 10 }, { wch: 18 }, { wch: 20 }, { wch: 14 }, { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsBalances, 'Inventory Balances');

  // 2. Movements Sheet
  const movementData = movements.map((m) => {
    const itm = itemsMap.get(m.itemId);
    return {
      'Tx ID': m.id,
      'Timestamp': m.timestamp || '',
      'Movement Type': m.movementType,
      'Reference Type': m.referenceDocType,
      'Reference ID': m.referenceDocId,
      'Item Code': itm?.code || m.itemId,
      'Item Name': itm?.name || '',
      'Lot Number': m.lotNumber || '',
      'Quantity': m.quantity,
      'Unit': m.unit,
      'Warehouse': m.warehouseId,
      'Location': m.locationId,
      'Operator': m.actor || '',
      'Cost Per Unit (ETB)': m.costPerUnit || 0,
      'Total Cost (ETB)': m.totalCost || 0,
      'Notes': m.notes || '',
    };
  });

  const wsMovements = XLSX.utils.json_to_sheet(movementData);
  wsMovements['!cols'] = [
    { wch: 16 }, { wch: 20 }, { wch: 18 }, { wch: 16 }, { wch: 16 },
    { wch: 16 }, { wch: 30 }, { wch: 20 }, { wch: 12 }, { wch: 8 },
    { wch: 16 }, { wch: 16 }, { wch: 22 }, { wch: 16 }, { wch: 16 }, { wch: 32 },
  ];
  XLSX.utils.book_append_sheet(wb, wsMovements, 'Stock Movement Ledger');

  // 3. Valuation by Category Sheet
  const categoryMap = new Map<string, { count: number; totalQty: number; totalValETB: number }>();
  balances.forEach((b) => {
    const itm = itemsMap.get(b.itemId);
    const cat = itm?.category || 'General';
    const cost = itm?.standardCost || 0;
    const existing = categoryMap.get(cat) || { count: 0, totalQty: 0, totalValETB: 0 };
    categoryMap.set(cat, {
      count: existing.count + 1,
      totalQty: existing.totalQty + b.onHand,
      totalValETB: existing.totalValETB + b.onHand * cost,
    });
  });

  const summaryData = Array.from(categoryMap.entries()).map(([cat, val]) => ({
    'Category': cat,
    'SKU Lot Batches': val.count,
    'Total Physical Units': val.totalQty,
    'Total Valuation (ETB)': Math.round(val.totalValETB * 100) / 100,
  }));

  const wsSummary = XLSX.utils.json_to_sheet(summaryData);
  wsSummary['!cols'] = [{ wch: 24 }, { wch: 18 }, { wch: 20 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Valuation Summary');

  XLSX.writeFile(wb, `Inventory_Ledger_Log_${new Date().toISOString().split('T')[0]}.xlsx`);
}

// ---------------------------------------------------------------------------
// 2. MRP REPLENISHMENT SUGGESTIONS EXPORTS
// ---------------------------------------------------------------------------

export function exportMrpSuggestionsPDF(
  mrpResult: MrpEngineResult,
  options: BaseExportOptions = {}
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  drawPdfHeaderAndFooter(
    doc,
    'MATERIAL REQUIREMENTS PLANNING (MRP) REPLENISHMENT DIRECTIVE',
    'Netting analysis of active work orders, usable stock, safety thresholds, and automated vendor purchase requisitions',
    {
      companyName: options.companyName || 'Aster Manufacturing Group',
      generatedBy: options.generatedBy || 'Liam Chen (Senior Production Planner)',
      factoryName: options.factoryName || 'Addis Industrial Complex #1',
    }
  );

  const pageWidth = doc.internal.pageSize.getWidth();

  // Top KPI Summary
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(24, 100, pageWidth - 48, 38, 4, 4, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Active Work Orders:', 34, 115);
  doc.text('Components Exploded:', 170, 115);
  doc.text('Critical Shortages:', 320, 115);
  doc.text('Recommended Orders:', 470, 115);
  doc.text('Total Replenishment Spend (ETB):', 630, 115);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`${mrpResult.totalActiveWorkOrders} Orders`, 34, 130);
  doc.text(`${mrpResult.totalComponentsAnalyzed} Components`, 170, 130);
  doc.setTextColor(220, 38, 38); // rose-600
  doc.text(`${mrpResult.criticalShortagesCount} Immediate Critical`, 320, 130);
  doc.setTextColor(15, 23, 42);
  doc.text(`${mrpResult.totalSuggestionsCount} Actionable POs`, 470, 130);
  doc.setTextColor(29, 78, 216);
  doc.text(`${formatCurrency(mrpResult.totalReplenishmentSpendETB)}`, 630, 130);

  // Table 1: Replenishment Suggestions
  const suggestionRows = mrpResult.suggestions.map((s) => [
    s.itemCode,
    s.itemName,
    s.category,
    `${s.netUsableAvailable.toLocaleString()} ${s.baseUnit}`,
    `${s.incomingPoQty.toLocaleString()} ${s.baseUnit}`,
    `${s.grossWorkOrderDemand.toLocaleString()} ${s.baseUnit}`,
    `${s.netDeficit > 0 ? s.netDeficit.toLocaleString() : '0'} ${s.baseUnit}`,
    `${s.suggestedOrderQty.toLocaleString()} ${s.baseUnit}`,
    s.suggestedNeedByDate,
    `${s.leadTimeDays}d`,
    s.preferredSupplierName,
    `${formatCurrency(s.estimatedTotalCostETB)}`,
    s.urgency.toUpperCase(),
  ]);

  autoTable(doc, {
    startY: 148,
    head: [[
      'SKU Code',
      'Raw Material / Packaging',
      'Category',
      'Usable Stock',
      'Incoming PO',
      'WO Demand',
      'Net Deficit',
      'Order Suggestion',
      'Need By Date',
      'Lead Time',
      'Preferred Supplier',
      'Spend (br)',
      'Urgency',
    ]],
    body: suggestionRows,
    theme: 'grid',
    styles: { fontSize: 7, cellPadding: 3, font: 'helvetica' },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 65 },
      1: { cellWidth: 120 },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right', fontStyle: 'bold' },
      7: { halign: 'right', fontStyle: 'bold', textColor: [185, 28, 28] },
      11: { halign: 'right', fontStyle: 'bold', textColor: [29, 78, 216] },
      12: { halign: 'center', fontStyle: 'bold' },
    },
  });

  // Table 2: Active Work Order Material Readiness Summary
  const finalY = (doc as any).lastAutoTable.finalY || 350;
  if (finalY + 120 > doc.internal.pageSize.getHeight()) {
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Work Order Pegging & Material Readiness Matrix', 24, 40);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Work Order Pegging & Material Readiness Matrix', 24, finalY + 24);
  }

  const woRows = mrpResult.workOrderSummaries.map((w) => [
    w.orderNumber,
    w.productName,
    `${w.plannedQty.toLocaleString()} ${w.unit}`,
    w.startDate,
    w.status.replace(/_/g, ' ').toUpperCase(),
    `${w.totalRequiredComponents} items`,
    `${w.shortageComponentsCount} shortages`,
    w.isFullyMaterialReady ? '100% READY' : 'HOLD / MATERIAL SHORTAGE',
  ]);

  autoTable(doc, {
    startY: finalY + 120 > doc.internal.pageSize.getHeight() ? 50 : finalY + 32,
    head: [[
      'Work Order #',
      'Target Product',
      'Planned Batch Size',
      'Scheduled Start',
      'WO Status',
      'BOM Components',
      'Deficit Count',
      'Material Staging Readiness',
    ]],
    body: woRows,
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 3.5, font: 'helvetica' },
    headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 80 },
      2: { halign: 'right' },
      6: { halign: 'center' },
      7: { halign: 'center', fontStyle: 'bold' },
    },
  });

  attachPdfFooter(doc, 'SUPPLY CHAIN / PROCUREMENT DIRECTIVE');
  doc.save(`MRP_Replenishment_Suggestions_${new Date().toISOString().split('T')[0]}.pdf`);
}

export function exportMrpSuggestionsExcel(
  mrpResult: MrpEngineResult,
  options: BaseExportOptions = {}
) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Replenishment Suggestions
  const suggestionsData = mrpResult.suggestions.map((s) => ({
    'Item Code': s.itemCode,
    'Item Description': s.itemName,
    'Category': s.category,
    'Item Type': s.itemType,
    'Unit': s.baseUnit,
    'Physical On Hand': s.physicalOnHand,
    'Quarantined Stock': s.quarantinedStock,
    'Usable Available Stock': s.netUsableAvailable,
    'Incoming PO Orders': s.incomingPoQty,
    'Gross Work Order Demand': s.grossWorkOrderDemand,
    'Safety Stock Target': s.safetyStock,
    'Reorder Point': s.reorderPoint,
    'Projected Available Balance': s.projectedAvailableBalance,
    'Net Component Deficit': s.netDeficit,
    'Suggested Replenishment Qty': s.suggestedOrderQty,
    'Need By Date': s.suggestedNeedByDate,
    'Order By Date': s.latestOrderByDate,
    'Lead Time Days': s.leadTimeDays,
    'Expedite Required': s.isExpediteRequired ? 'YES' : 'NO',
    'Preferred Supplier': s.preferredSupplierName,
    'Standard Cost (ETB)': s.standardCostETB,
    'Estimated Spend (ETB)': s.estimatedTotalCostETB,
    'Urgency Level': s.urgency.toUpperCase(),
  }));

  const wsSuggestions = XLSX.utils.json_to_sheet(suggestionsData);
  wsSuggestions['!cols'] = [
    { wch: 16 }, { wch: 32 }, { wch: 16 }, { wch: 14 }, { wch: 8 },
    { wch: 16 }, { wch: 16 }, { wch: 18 }, { wch: 16 }, { wch: 22 },
    { wch: 16 }, { wch: 14 }, { wch: 22 }, { wch: 18 }, { wch: 22 },
    { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 28 },
    { wch: 18 }, { wch: 20 }, { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSuggestions, 'MRP Suggestions');

  // Sheet 2: Work Order Material Readiness
  const woData = mrpResult.workOrderSummaries.map((w) => ({
    'Work Order #': w.orderNumber,
    'Target Finished Product': w.productName,
    'Planned Batch Qty': w.plannedQty,
    'Unit': w.unit,
    'Scheduled Start Date': w.startDate,
    'Work Order Status': w.status,
    'Total BOM Components': w.totalRequiredComponents,
    'Components in Shortage': w.shortageComponentsCount,
    'Staging Readiness': w.isFullyMaterialReady ? '100% READY' : 'MATERIAL SHORTAGE',
  }));

  const wsWo = XLSX.utils.json_to_sheet(woData);
  wsWo['!cols'] = [
    { wch: 16 }, { wch: 32 }, { wch: 16 }, { wch: 8 }, { wch: 18 },
    { wch: 16 }, { wch: 20 }, { wch: 20 }, { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, wsWo, 'Work Order Readiness');

  // Sheet 3: Pegged Order Exploded Demand
  const peggedRows: any[] = [];
  mrpResult.suggestions.forEach((s) => {
    s.peggedOrders.forEach((p) => {
      peggedRows.push({
        'Component Code': s.itemCode,
        'Component Name': s.itemName,
        'Work Order #': p.orderNumber,
        'Target Finished Product': p.targetItemName,
        'Order Status': p.orderStatus,
        'Scheduled Start Date': p.scheduledStartDate,
        'Batch Planned Qty': p.plannedBatchQty,
        'Batch Unit': p.batchUnit,
        'Required Component Qty': p.requiredQty,
        'Already Issued Qty': p.issuedQty,
        'Remaining Needed Qty': p.remainingNeededQty,
        'Production Addition Stage': p.stageName,
      });
    });
  });

  const wsPegged = XLSX.utils.json_to_sheet(peggedRows);
  wsPegged['!cols'] = [
    { wch: 16 }, { wch: 28 }, { wch: 16 }, { wch: 28 }, { wch: 14 },
    { wch: 18 }, { wch: 16 }, { wch: 10 }, { wch: 20 }, { wch: 16 },
    { wch: 20 }, { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, wsPegged, 'Pegged Demand');

  XLSX.writeFile(wb, `MRP_Replenishment_Suggestions_${new Date().toISOString().split('T')[0]}.xlsx`);
}

// ---------------------------------------------------------------------------
// 3. QUALITY CONTROL & NCR REPORTS EXPORTS
// ---------------------------------------------------------------------------

export function exportQualityReportsPDF(
  inspections: QualityInspection[],
  ncrs: NonConformanceRecord[],
  quarantinedBalances: InventoryBalance[],
  options: BaseExportOptions = {}
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  drawPdfHeaderAndFooter(
    doc,
    'QUALITY CONTROL, RELEASE GATES & DEFECT ANALYSIS REPORT (QMS)',
    'Lot inspection results, non-conformance records (NCR), active quarantine holding bays, and CAPA resolution status',
    {
      companyName: options.companyName || 'Aster Manufacturing Group',
      generatedBy: options.generatedBy || 'Dr. Elena Rostova (Lead Quality Auditor)',
      factoryName: options.factoryName || 'Quality Testing Laboratory #1',
    }
  );

  const pageWidth = doc.internal.pageSize.getWidth();

  const totalInspections = inspections.length;
  const passedInspections = inspections.filter((i) => i.status === 'passed').length;
  const failedInspections = inspections.filter((i) => i.status === 'failed' || i.status === 'quarantine').length;
  const defectRate = totalInspections > 0 ? ((failedInspections / totalInspections) * 100).toFixed(1) : '0.0';
  const fpy = totalInspections > 0 ? ((passedInspections / totalInspections) * 100).toFixed(1) : '100.0';

  // KPI Summary Card Block
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(24, 100, pageWidth - 48, 38, 4, 4, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Batches Tested:', 34, 115);
  doc.text('Overall Defect Rate:', 170, 115);
  doc.text('First-Pass Yield (FPY):', 320, 115);
  doc.text('Active Quarantine Holds:', 470, 115);
  doc.text('Open NCR CAPA Cases:', 640, 115);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`${totalInspections} Inspections`, 34, 130);
  doc.setTextColor(220, 38, 38);
  doc.text(`${defectRate}% Defect Rate`, 170, 130);
  doc.setTextColor(16, 185, 129); // emerald-600
  doc.text(`${fpy}% First-Pass`, 320, 130);
  doc.setTextColor(217, 119, 6); // amber-600
  doc.text(`${quarantinedBalances.length} Locked Bays`, 470, 130);
  doc.setTextColor(15, 23, 42);
  doc.text(`${ncrs.filter((n) => n.status !== 'resolved').length} Open Cases`, 640, 130);

  // Table 1: Inspection Records
  const inspectionRows = inspections.map((insp) => {
    const checksPassed = insp.checks ? insp.checks.filter((c) => c.passed).length : 0;
    const checksTotal = insp.checks ? insp.checks.length : 0;
    return [
      insp.inspectionNumber,
      insp.type.replace(/_/g, ' ').toUpperCase(),
      insp.itemName,
      insp.lotNumber,
      insp.inspector,
      insp.inspectionDate,
      insp.status.toUpperCase(),
      checksTotal > 0 ? `${checksPassed}/${checksTotal} Pass` : 'Spec Verified',
      insp.dispositionNotes || 'N/A',
    ];
  });

  autoTable(doc, {
    startY: 148,
    head: [[
      'Insp Number',
      'Stage / Type',
      'Item Description',
      'Batch / Lot Tested',
      'Inspector',
      'Date',
      'Verdict',
      'Checks',
      'Laboratory Disposition Summary',
    ]],
    body: inspectionRows,
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 3.5, font: 'helvetica' },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 70 },
      2: { cellWidth: 120 },
      6: { halign: 'center', fontStyle: 'bold' },
      7: { halign: 'center' },
      8: { cellWidth: 160 },
    },
  });

  // Table 2: Non-Conformance Records (NCR)
  const finalY = (doc as any).lastAutoTable.finalY || 350;
  if (finalY + 120 > doc.internal.pageSize.getHeight()) {
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Non-Conformance Records (NCR) & Corrective Actions (CAPA)', 24, 40);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Non-Conformance Records (NCR) & Corrective Actions (CAPA)', 24, finalY + 24);
  }

  const ncrRows = ncrs.map((n) => [
    n.ncrNumber,
    n.severity.toUpperCase(),
    n.defectCategory.replace(/_/g, ' ').toUpperCase(),
    n.lotNumber,
    n.description,
    n.rootCauseAnalysis,
    n.correctiveAction,
    n.assignedTo,
    n.status.toUpperCase(),
  ]);

  autoTable(doc, {
    startY: finalY + 120 > doc.internal.pageSize.getHeight() ? 50 : finalY + 32,
    head: [[
      'NCR Number',
      'Severity',
      'Defect Category',
      'Lot Number',
      'Defect Description',
      'Root Cause Analysis',
      'CAPA Directive',
      'Assigned Auditor',
      'NCR Status',
    ]],
    body: ncrRows,
    theme: 'grid',
    styles: { fontSize: 7, cellPadding: 3, font: 'helvetica' },
    headStyles: { fillColor: [159, 18, 57], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [255, 241, 242] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 75 },
      1: { halign: 'center', fontStyle: 'bold' },
      4: { cellWidth: 110 },
      5: { cellWidth: 120 },
      6: { cellWidth: 130 },
      8: { halign: 'center', fontStyle: 'bold' },
    },
  });

  attachPdfFooter(doc, 'QUALITY ASSURANCE / AUDIT RECORD');
  doc.save(`Quality_Control_Report_${new Date().toISOString().split('T')[0]}.pdf`);
}

export function exportQualityReportsExcel(
  inspections: QualityInspection[],
  ncrs: NonConformanceRecord[],
  quarantinedBalances: InventoryBalance[],
  options: BaseExportOptions = {}
) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Inspections
  const inspData = inspections.map((i) => {
    const checksPassed = i.checks ? i.checks.filter((c) => c.passed).length : 0;
    const checksTotal = i.checks ? i.checks.length : 0;
    return {
      'Inspection #': i.inspectionNumber,
      'Type': i.type,
      'Reference Type': i.referenceType,
      'Reference ID': i.referenceId,
      'Item Code': i.itemCode,
      'Item Description': i.itemName,
      'Lot / Batch #': i.lotNumber,
      'Inspector': i.inspector,
      'Inspection Date': i.inspectionDate,
      'QC Status': i.status.toUpperCase(),
      'Total Checks Tested': checksTotal,
      'Checks Passed': checksPassed,
      'Disposition Notes': i.dispositionNotes,
      'Authorized By': i.authorizedBy || '',
    };
  });

  const wsInsp = XLSX.utils.json_to_sheet(inspData);
  wsInsp['!cols'] = [
    { wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 16 }, { wch: 16 },
    { wch: 30 }, { wch: 20 }, { wch: 20 }, { wch: 14 }, { wch: 14 },
    { wch: 18 }, { wch: 14 }, { wch: 36 }, { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, wsInsp, 'Inspection Records');

  // Sheet 2: Non-Conformance Records (NCR)
  const ncrData = ncrs.map((n) => ({
    'NCR Number': n.ncrNumber,
    'Severity Level': n.severity.toUpperCase(),
    'Defect Category': n.defectCategory,
    'Lot / Batch #': n.lotNumber,
    'Item Code': n.itemCode,
    'Defect Description': n.description,
    'Root Cause Analysis': n.rootCauseAnalysis,
    'Corrective Action (CAPA)': n.correctiveAction,
    'Assigned Investigator': n.assignedTo,
    'NCR Status': n.status.toUpperCase(),
    'Inspection Reference': n.inspectionId,
  }));

  const wsNcr = XLSX.utils.json_to_sheet(ncrData);
  wsNcr['!cols'] = [
    { wch: 16 }, { wch: 16 }, { wch: 20 }, { wch: 20 }, { wch: 16 },
    { wch: 36 }, { wch: 36 }, { wch: 40 }, { wch: 22 }, { wch: 16 }, { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsNcr, 'NCR & CAPA');

  // Sheet 3: Active Quarantine Holds
  const quarantineData = quarantinedBalances.map((q) => ({
    'Quarantined Lot #': q.lotNumber,
    'Item ID': q.itemId,
    'Warehouse ID': q.warehouseId,
    'Location Bay': q.locationId,
    'Quarantined Quantity': q.quarantined,
    'Unit of Measure': q.unit,
    'Hold Status': q.status.toUpperCase(),
    'Expiry Date': q.expiryDate || '',
  }));

  const wsQuarantine = XLSX.utils.json_to_sheet(quarantineData);
  wsQuarantine['!cols'] = [
    { wch: 20 }, { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 22 },
    { wch: 14 }, { wch: 14 }, { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsQuarantine, 'Quarantine Holds');

  XLSX.writeFile(wb, `Quality_Control_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
}

// ---------------------------------------------------------------------------
// 4. EXECUTIVE OPERATIONS PACK (ALL-IN-ONE)
// ---------------------------------------------------------------------------

export function exportExecutivePackExcel(
  balances: InventoryBalance[],
  movements: StockMovement[],
  items: ItemMaster[],
  mrpResult: MrpEngineResult,
  inspections: QualityInspection[],
  ncrs: NonConformanceRecord[],
  options: BaseExportOptions = {}
) {
  const wb = XLSX.utils.book_new();
  const itemsMap = new Map(items.map((i) => [i.id, i]));

  // Sheet 1: Executive KPI Dashboard
  const totalValuationETB = balances.reduce((sum, b) => {
    const item = itemsMap.get(b.itemId);
    return sum + b.onHand * (item?.standardCost || 0);
  }, 0);

  const kpiData = [
    { 'Metric Category': 'Operating Currency', 'Value': 'Ethiopian Birr (ETB / br)', 'Unit': 'ISO Currency' },
    { 'Metric Category': 'Total Inventory Stock Valuation', 'Value': Math.round(totalValuationETB * 100) / 100, 'Unit': 'ETB (br)' },
    { 'Metric Category': 'Total Inventory SKUs Tracked', 'Value': items.length, 'Unit': 'SKUs' },
    { 'Metric Category': 'Active Production Work Orders', 'Value': mrpResult.totalActiveWorkOrders, 'Unit': 'Orders' },
    { 'Metric Category': 'MRP Critical Raw Material Shortages', 'Value': mrpResult.criticalShortagesCount, 'Unit': 'Critical SKUs' },
    { 'Metric Category': 'Total Recommended Replenishment Spend', 'Value': Math.round(mrpResult.totalReplenishmentSpendETB * 100) / 100, 'Unit': 'ETB (br)' },
    { 'Metric Category': 'Total Quality Inspections Logged', 'Value': inspections.length, 'Unit': 'Batches' },
    { 'Metric Category': 'Active Non-Conformance Incidents', 'Value': ncrs.length, 'Unit': 'NCRs' },
  ];

  const wsKpi = XLSX.utils.json_to_sheet(kpiData);
  wsKpi['!cols'] = [{ wch: 38 }, { wch: 28 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsKpi, 'Executive KPI Summary');

  // Sheet 2: Inventory Balances
  const balanceData = balances.map((b) => {
    const itm = itemsMap.get(b.itemId);
    return {
      'Item Code': itm?.code || b.itemId,
      'Description': itm?.name || 'Item SKU',
      'Lot #': b.lotNumber || 'N/A',
      'Location': `${b.warehouseId} / ${b.locationId}`,
      'On Hand': b.onHand,
      'Quarantined': b.quarantined,
      'Unit': b.unit,
      'Std Cost ETB': itm?.standardCost || 0,
      'Valuation ETB': b.onHand * (itm?.standardCost || 0),
    };
  });
  const wsBal = XLSX.utils.json_to_sheet(balanceData);
  wsBal['!cols'] = [{ wch: 16 }, { wch: 28 }, { wch: 18 }, { wch: 20 }, { wch: 12 }, { wch: 12 }, { wch: 8 }, { wch: 14 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsBal, 'Inventory');

  // Sheet 3: MRP Replenishment
  const mrpData = mrpResult.suggestions.map((s) => ({
    'SKU Code': s.itemCode,
    'Raw Material / Packaging': s.itemName,
    'Usable Stock': s.netUsableAvailable,
    'Incoming PO': s.incomingPoQty,
    'WO Demand': s.grossWorkOrderDemand,
    'Net Deficit': s.netDeficit,
    'Suggested Order': s.suggestedOrderQty,
    'Unit': s.baseUnit,
    'Need By Date': s.suggestedNeedByDate,
    'Estimated Spend ETB': s.estimatedTotalCostETB,
    'Urgency': s.urgency.toUpperCase(),
  }));
  const wsMrp = XLSX.utils.json_to_sheet(mrpData);
  wsMrp['!cols'] = [{ wch: 16 }, { wch: 28 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 8 }, { wch: 14 }, { wch: 18 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, wsMrp, 'MRP Directives');

  // Sheet 4: Quality & NCRs
  const qcData = inspections.map((i) => ({
    'Inspection #': i.inspectionNumber,
    'Item Tested': i.itemName,
    'Lot #': i.lotNumber,
    'Inspector': i.inspector,
    'Verdict': i.status.toUpperCase(),
    'Disposition Notes': i.dispositionNotes,
  }));
  const wsQc = XLSX.utils.json_to_sheet(qcData);
  wsQc['!cols'] = [{ wch: 16 }, { wch: 28 }, { wch: 18 }, { wch: 20 }, { wch: 14 }, { wch: 36 }];
  XLSX.utils.book_append_sheet(wb, wsQc, 'Quality Inspections');

  XLSX.writeFile(wb, `Aster_Executive_Factory_Operations_Pack_${new Date().toISOString().split('T')[0]}.xlsx`);
}
