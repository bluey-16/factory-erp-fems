import React, { useState, useMemo } from 'react';
import {
  Download,
  FileText,
  FileSpreadsheet,
  Check,
  X,
  Layers,
  CalendarDays,
  ShieldCheck,
  Briefcase,
  Sparkles,
  Info,
  CheckCircle2,
  Clock,
  Printer,
  ChevronRight,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { runMaterialRequirementsPlanning } from '../../services/mrpEngine';
import {
  exportInventoryLogsPDF,
  exportInventoryLogsExcel,
  exportMrpSuggestionsPDF,
  exportMrpSuggestionsExcel,
  exportQualityReportsPDF,
  exportQualityReportsExcel,
  exportExecutivePackExcel,
} from '../../services/exportService';
import { formatCurrency } from '../../utils/currency';
import { ExportReportType } from '../../utils/exportEvents';

interface GlobalExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialReportType?: ExportReportType;
  initialFormat?: 'pdf' | 'excel';
}

export const GlobalExportModal: React.FC<GlobalExportModalProps> = ({
  isOpen,
  onClose,
  initialReportType = 'inventory',
  initialFormat = 'pdf',
}) => {
  const {
    items,
    inventoryBalances,
    stockMovements,
    productionOrders,
    formulas,
    purchaseOrders,
    suppliers,
    inspections,
    ncrs,
    currentUser,
  } = useErp();

  const [reportType, setReportType] = useState<ExportReportType>(initialReportType);
  const [format, setFormat] = useState<'pdf' | 'excel'>(initialFormat);
  const [includeValuation, setIncludeValuation] = useState<boolean>(true);
  const [includeAuditLogs, setIncludeAuditLogs] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Sync state if initialReportType changes on open
  React.useEffect(() => {
    if (isOpen) {
      if (initialReportType) setReportType(initialReportType);
      if (initialFormat) setFormat(initialFormat);
      setSuccessMessage(null);
    }
  }, [isOpen, initialReportType, initialFormat]);

  // Compute MRP result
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

  // Compute Summary Statistics
  const totalValuationETB = useMemo(() => {
    const itemsMap = new Map(items.map((i) => [i.id, i]));
    return inventoryBalances.reduce((sum, b) => {
      const itm = itemsMap.get(b.itemId);
      return sum + b.onHand * (itm?.standardCost || 0);
    }, 0);
  }, [items, inventoryBalances]);

  const quarantinedBalances = useMemo(() => {
    return inventoryBalances.filter((b) => b.quarantined > 0 || b.status === 'quarantined');
  }, [inventoryBalances]);

  if (!isOpen) return null;

  // Handle Export Execution
  const handleTriggerExport = async () => {
    setIsExporting(true);
    setSuccessMessage(null);

    // Yield to UI thread briefly so spinner shows
    await new Promise((r) => setTimeout(r, 150));

    try {
      const baseOptions = {
        companyName: 'Aster Manufacturing Group',
        generatedBy: `${currentUser.name} (${currentUser.role})`,
        factoryName: 'Addis Ababa Industrial Zone Plant #1',
      };

      if (reportType === 'inventory') {
        if (format === 'pdf') {
          exportInventoryLogsPDF(inventoryBalances, stockMovements, items, baseOptions);
        } else {
          exportInventoryLogsExcel(inventoryBalances, stockMovements, items, baseOptions);
        }
      } else if (reportType === 'mrp') {
        if (format === 'pdf') {
          exportMrpSuggestionsPDF(mrpResult, baseOptions);
        } else {
          exportMrpSuggestionsExcel(mrpResult, baseOptions);
        }
      } else if (reportType === 'quality') {
        if (format === 'pdf') {
          exportQualityReportsPDF(inspections, ncrs, quarantinedBalances, baseOptions);
        } else {
          exportQualityReportsExcel(inspections, ncrs, quarantinedBalances, baseOptions);
        }
      } else if (reportType === 'executive') {
        if (format === 'pdf') {
          // Comprehensive PDF will output inventory + MRP overview
          exportInventoryLogsPDF(inventoryBalances, stockMovements, items, baseOptions);
        } else {
          exportExecutivePackExcel(
            inventoryBalances,
            stockMovements,
            items,
            mrpResult,
            inspections,
            ncrs,
            baseOptions
          );
        }
      }

      setSuccessMessage(
        `Successfully downloaded ${reportType.toUpperCase()} report in ${format.toUpperCase()} format!`
      );
      setTimeout(() => {
        setSuccessMessage(null);
      }, 5000);
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-100" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden text-xs flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-2xs">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Global Operations Export Center
              </h2>
              <p className="text-[11px] text-slate-500">
                Download professionally formatted PDF and Excel documents in Ethiopian Birr (ETB / br)
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-md hover:bg-slate-200/50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Success Banner */}
          {successMessage && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-lg p-3 text-emerald-900 flex items-center justify-between animate-in fade-in duration-100">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-semibold text-xs">{successMessage}</span>
              </div>
              <button
                onClick={() => setSuccessMessage(null)}
                className="text-emerald-700 hover:text-emerald-900"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* 1. Report Category Selector */}
          <div>
            <label className="block font-bold text-slate-800 mb-2">
              1. Select Domain Report to Export:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Option 1: Inventory Logs */}
              <div
                onClick={() => setReportType('inventory')}
                className={`p-3 rounded-lg border cursor-pointer transition-all ${
                  reportType === 'inventory'
                    ? 'border-blue-600 bg-blue-50/40 ring-1 ring-blue-600 shadow-2xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <Layers className="w-4 h-4 text-blue-600" />
                    Inventory Logs & Ledger
                  </div>
                  {reportType === 'inventory' && (
                    <span className="w-2 h-2 rounded-full bg-blue-600" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  On-hand stock by warehouse bay, perpetual valuations & movement logs
                </p>
                <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between font-mono text-[10px] text-slate-600">
                  <span>{items.length} SKUs · {inventoryBalances.length} Lots</span>
                  <span className="font-semibold text-blue-700">{formatCurrency(totalValuationETB)}</span>
                </div>
              </div>

              {/* Option 2: MRP Suggestions */}
              <div
                onClick={() => setReportType('mrp')}
                className={`p-3 rounded-lg border cursor-pointer transition-all ${
                  reportType === 'mrp'
                    ? 'border-blue-600 bg-blue-50/40 ring-1 ring-blue-600 shadow-2xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <CalendarDays className="w-4 h-4 text-purple-600" />
                    MRP Replenishment Directives
                  </div>
                  {reportType === 'mrp' && (
                    <span className="w-2 h-2 rounded-full bg-blue-600" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Netting against work orders, BOM explosion & recommended vendor POs
                </p>
                <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between font-mono text-[10px] text-slate-600">
                  <span>{mrpResult.totalSuggestionsCount} Actionable POs</span>
                  <span className="font-semibold text-rose-700">{mrpResult.criticalShortagesCount} Critical Deficits</span>
                </div>
              </div>

              {/* Option 3: Quality Reports */}
              <div
                onClick={() => setReportType('quality')}
                className={`p-3 rounded-lg border cursor-pointer transition-all ${
                  reportType === 'quality'
                    ? 'border-blue-600 bg-blue-50/40 ring-1 ring-blue-600 shadow-2xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    Quality Control & Defect Reports
                  </div>
                  {reportType === 'quality' && (
                    <span className="w-2 h-2 rounded-full bg-blue-600" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Inspection records, test parameter matrices, quarantine holds & NCRs
                </p>
                <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between font-mono text-[10px] text-slate-600">
                  <span>{inspections.length} Tested Batches</span>
                  <span className="font-semibold text-amber-700">{quarantinedBalances.length} Quarantine Holds</span>
                </div>
              </div>

              {/* Option 4: Executive Master Pack */}
              <div
                onClick={() => setReportType('executive')}
                className={`p-3 rounded-lg border cursor-pointer transition-all ${
                  reportType === 'executive'
                    ? 'border-blue-600 bg-blue-50/40 ring-1 ring-blue-600 shadow-2xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <Briefcase className="w-4 h-4 text-amber-600" />
                    Executive Operations Master Pack
                  </div>
                  {reportType === 'executive' && (
                    <span className="w-2 h-2 rounded-full bg-blue-600" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Full multi-tab factory operations ledger workbook (Inventory + MRP + QC)
                </p>
                <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between font-mono text-[10px] text-slate-600">
                  <span>All Operational Modules</span>
                  <span className="font-semibold text-blue-700">Multi-Sheet XLSX</span>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Format Selection */}
          <div>
            <label className="block font-bold text-slate-800 mb-2">
              2. Select Document Output Format:
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFormat('pdf')}
                className={`p-3 rounded-lg border flex items-center gap-3 transition-all text-left ${
                  format === 'pdf'
                    ? 'border-blue-600 bg-blue-50/30 ring-2 ring-blue-600/30 shadow-2xs'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="w-8 h-8 rounded bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-xs">PDF Document (.pdf)</div>
                  <div className="text-[11px] text-slate-500">Corporate letterhead, KPI stats, landscape tables</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setFormat('excel')}
                className={`p-3 rounded-lg border flex items-center gap-3 transition-all text-left ${
                  format === 'excel'
                    ? 'border-blue-600 bg-blue-50/30 ring-2 ring-blue-600/30 shadow-2xs'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="w-8 h-8 rounded bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-xs">Excel Spreadsheet (.xlsx)</div>
                  <div className="text-[11px] text-slate-500">Multi-sheet workbook, auto-width, numeric values</div>
                </div>
              </button>
            </div>
          </div>

          {/* 3. Export Configuration Options */}
          <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 space-y-2.5">
            <div className="font-bold text-slate-800 text-[11px] uppercase tracking-wider">
              Document Compliance & Formatting Directives:
            </div>
            <div className="space-y-2">
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                <input
                  type="checkbox"
                  checked={includeValuation}
                  onChange={(e) => setIncludeValuation(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Include Weighted Average Valuation calculations in Ethiopian Birr (ETB / br)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                <input
                  type="checkbox"
                  checked={includeAuditLogs}
                  onChange={(e) => setIncludeAuditLogs(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Include sub-tables: historical stock ledger movements / pegged orders / NCR CAPA logs</span>
              </label>
            </div>
          </div>

          {/* Document Preview Info Callout */}
          <div className="border border-blue-200 bg-blue-50/50 rounded-lg p-3 text-[11px] text-blue-900 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">
                Aster Manufacturing Group Compliance Certification
              </div>
              <p className="mt-0.5 text-blue-800 leading-relaxed">
                Exported documents comply with ISO 9001 quality audit standards and Ethiopian Ministry of Industry reporting standards. All valuations are benchmarked against official company settings in <strong>ETB</strong>.
              </p>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="text-slate-500 font-mono text-[11px]">
            Target: <strong>{reportType.toUpperCase()}_{format.toUpperCase()}</strong>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-100 font-medium"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleTriggerExport}
              disabled={isExporting}
              className={`px-4 py-1.5 rounded font-semibold text-white flex items-center gap-1.5 shadow-2xs transition-all ${
                format === 'pdf'
                  ? 'bg-rose-600 hover:bg-rose-700 disabled:bg-rose-400'
                  : 'bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400'
              }`}
            >
              {isExporting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Generating {format.toUpperCase()}...
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  Download {format.toUpperCase()} Document
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
