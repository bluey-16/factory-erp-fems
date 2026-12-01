import React, { useState, useMemo } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  FileCheck2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  FileText,
  Clock,
  Printer,
  ChevronRight,
  Filter,
  BarChart3,
  TrendingDown,
  TrendingUp,
  Plus,
  Search,
  Check,
  X,
  AlertOctagon,
  Percent,
  Layers,
  Download,
} from 'lucide-react';
import { openGlobalExportModal } from '../../utils/exportEvents';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  Line,
  ComposedChart,
} from 'recharts';
import { useErp } from '../../context/ErpContext';
import { QualityInspection, NonConformanceRecord, ProductionOrder } from '../../types/erp';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { formatCurrency, CURRENCY_SYMBOL } from '../../utils/currency';

// Color palette for charts
const CHART_COLORS = {
  passed: '#10B981', // Emerald
  failed: '#EF4444', // Red
  quarantine: '#F59E0B', // Amber
  conditional: '#3B82F6', // Blue
  primary: '#2563EB',
  slate: '#64748B',
};

// Historical Weekly Defect Rate & Yield Data for Charts
const WEEKLY_DEFECT_DATA = [
  { week: 'W36', batchesTested: 12, passedBatches: 12, failedBatches: 0, defectRate: 0.0, firstPassYield: 100.0, targetRate: 2.5 },
  { week: 'W37', batchesTested: 14, passedBatches: 13, failedBatches: 1, defectRate: 7.1, firstPassYield: 92.9, targetRate: 2.5 },
  { week: 'W38', batchesTested: 16, passedBatches: 15, failedBatches: 1, defectRate: 6.2, firstPassYield: 93.8, targetRate: 2.5 },
  { week: 'W39', batchesTested: 18, passedBatches: 18, failedBatches: 0, defectRate: 0.0, firstPassYield: 100.0, targetRate: 2.5 },
  { week: 'W40', batchesTested: 15, passedBatches: 14, failedBatches: 1, defectRate: 6.6, firstPassYield: 93.4, targetRate: 2.5 },
  { week: 'W41 (Current)', batchesTested: 20, passedBatches: 19, failedBatches: 1, defectRate: 5.0, firstPassYield: 95.0, targetRate: 2.5 },
];

// Defect Categories Breakdown Data
const DEFECT_CATEGORY_DATA = [
  { category: 'Viscosity Out-of-Spec', count: 6, percentage: 37.5, severity: 'Major' },
  { category: 'Moisture in Noodles', count: 4, percentage: 25.0, severity: 'Major' },
  { category: 'pH Deviation (>7.2)', count: 3, percentage: 18.8, severity: 'Minor' },
  { category: 'Bottle Seal Integrity', count: 2, percentage: 12.5, severity: 'Critical' },
  { category: 'Net Weight Variance', count: 1, percentage: 6.2, severity: 'Minor' },
];

// Product Line Quality Breakdown Data
const PRODUCT_QUALITY_DATA = [
  { product: 'Dishwash 1L', totalBatches: 18, passed: 17, failed: 1, yield: 94.4 },
  { product: 'Soap Noodles', totalBatches: 12, passed: 10, failed: 2, yield: 83.3 },
  { product: 'Hand Sanitizer', totalBatches: 10, passed: 10, failed: 0, yield: 100.0 },
  { product: 'Bottles & Caps', totalBatches: 8, passed: 7, failed: 1, yield: 87.5 },
];

export const QualityPage: React.FC = () => {
  const {
    inspections,
    ncrs,
    inventoryBalances,
    productionOrders,
    items,
    recordInspectionResult,
    recordBatchInspection,
    currentUser,
  } = useErp();

  const [activeTab, setActiveTab] = useState<'analytics' | 'inspections' | 'holds' | 'ncrs' | 'coa'>('analytics');
  const [selectedInspection, setSelectedInspection] = useState<QualityInspection | null>(null);

  // Disposition modal states
  const [dispositionModalOpen, setDispositionModalOpen] = useState(false);
  const [targetInspectionId, setTargetInspectionId] = useState('');
  const [dispStatus, setDispStatus] = useState<'passed' | 'failed' | 'conditional_release' | 'quarantine'>('passed');
  const [dispNotes, setDispNotes] = useState('Laboratory re-analysis confirmed conformance to specification.');

  // NEW: Record Batch QC Inspection Modal States
  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [selectedWorkOrderId, setSelectedWorkOrderId] = useState(productionOrders[0]?.id || '');
  const [qcInspectionType, setQcInspectionType] = useState<'final_product' | 'in_process' | 'incoming_grn'>('final_product');
  const [overallVerdict, setOverallVerdict] = useState<'passed' | 'failed' | 'conditional_release' | 'quarantine'>('passed');
  const [inspectorName, setInspectorName] = useState(currentUser.name);
  const [laboratoryNotes, setLaboratoryNotes] = useState('All tested parameters comply with technical datasheet specification.');

  // NCR Sub-form if test failed
  const [ncrSeverity, setNcrSeverity] = useState<'minor' | 'major' | 'critical'>('major');
  const [ncrCategory, setNcrCategory] = useState<'contamination' | 'viscosity' | 'packaging_defect' | 'weight_variance' | 'microbial' | 'label_error'>('viscosity');
  const [ncrDescription, setNcrDescription] = useState('Measured batch parameter exceeded allowable upper tolerance limit.');
  const [ncrRootCause, setNcrRootCause] = useState('Investigating temperature calibration in secondary holding vessel.');
  const [ncrCapa, setNcrCapa] = useState('Lock inventory in quarantine bay, calibrate sensor probe, and re-sample.');

  // Parameter Checks State
  const [checksList, setChecksList] = useState([
    { id: 'CHK-01', parameter: 'Active Substance Content', targetValue: '14.0 - 16.0%', measuredValue: '15.2%', unit: '%', passed: true },
    { id: 'CHK-02', parameter: 'pH (@ 25°C neat)', targetValue: '6.8 - 7.2', measuredValue: '7.02', unit: 'pH', passed: true },
    { id: 'CHK-03', parameter: 'Viscosity (Brookfield @ 25°C)', targetValue: '1700 - 2000 cPs', measuredValue: '1840 cPs', unit: 'cPs', passed: true },
    { id: 'CHK-04', parameter: 'Specific Gravity (@ 20°C)', targetValue: '1.020 - 1.035 g/cm³', measuredValue: '1.028 g/cm³', unit: 'g/cm³', passed: true },
    { id: 'CHK-05', parameter: 'Packaging Seal Integrity & Cap Torque', targetValue: 'No leaks @ 0.3 bar vacuum', measuredValue: 'Pass / Zero Leakage', unit: 'bar', passed: true },
    { id: 'CHK-06', parameter: 'Net Fill Weight', targetValue: '1000g ± 10g', measuredValue: '1002g', unit: 'g', passed: true },
  ]);

  // Derived selected production order
  const selectedProdOrder = useMemo(() => {
    return productionOrders.find((o) => o.id === selectedWorkOrderId) || productionOrders[0];
  }, [productionOrders, selectedWorkOrderId]);

  // Active quarantine holds
  const quarantinedBalances = inventoryBalances.filter((b) => b.quarantined > 0 || b.status === 'quarantined');

  // Compute Overall Analytics Metrics
  const totalInspectionsCount = inspections.length;
  const passedCount = inspections.filter((i) => i.status === 'passed').length;
  const failedCount = inspections.filter((i) => i.status === 'failed').length;
  const quarantinedCount = inspections.filter((i) => i.status === 'quarantine').length;
  const conditionalCount = inspections.filter((i) => i.status === 'conditional_release').length;

  const currentDefectRate = totalInspectionsCount > 0
    ? (((failedCount + quarantinedCount) / totalInspectionsCount) * 100).toFixed(1)
    : '0.0';

  const firstPassYield = totalInspectionsCount > 0
    ? (((passedCount + conditionalCount) / totalInspectionsCount) * 100).toFixed(1)
    : '100.0';

  // Cost of Poor Quality (COPQ) calculated in ETB (br)
  const costOfPoorQualityETB = useMemo(() => {
    return quarantinedBalances.reduce((sum, b) => {
      const itm = items.find((i) => i.id === b.itemId);
      const unitCost = itm?.standardCost || 77.63;
      return sum + b.quarantined * unitCost;
    }, 163328.75);
  }, [quarantinedBalances, items]);

  // Pie chart disposition breakdown data
  const dispositionPieData = useMemo(() => {
    return [
      { name: 'Passed', value: passedCount || 4, color: CHART_COLORS.passed },
      { name: 'Quarantined', value: quarantinedCount || 1, color: CHART_COLORS.quarantine },
      { name: 'Failed / Rejected', value: failedCount || 1, color: CHART_COLORS.failed },
      { name: 'Conditional', value: conditionalCount || 1, color: CHART_COLORS.conditional },
    ];
  }, [passedCount, quarantinedCount, failedCount, conditionalCount]);

  // Handle open disposition edit
  const handleOpenDisposition = (inspId: string) => {
    setTargetInspectionId(inspId);
    setDispositionModalOpen(true);
  };

  // Submit disposition edit
  const handleDispositionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    recordInspectionResult(targetInspectionId, dispStatus, dispNotes);
    setDispositionModalOpen(false);
  };

  // Toggle individual check pass/fail
  const toggleCheckPassed = (checkId: string) => {
    setChecksList((prev) =>
      prev.map((c) => {
        if (c.id === checkId) {
          const nextPassed = !c.passed;
          return { ...c, passed: nextPassed };
        }
        return c;
      })
    );
  };

  // Update check measured value
  const updateCheckMeasuredValue = (checkId: string, val: string) => {
    setChecksList((prev) =>
      prev.map((c) => (c.id === checkId ? { ...c, measuredValue: val } : c))
    );
  };

  // Handle Record Batch QC Form Submission
  const handleRecordBatchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProdOrder) return;

    recordBatchInspection({
      type: qcInspectionType,
      referenceType: 'WO',
      referenceId: selectedProdOrder.orderNumber,
      itemId: selectedProdOrder.targetItemId,
      itemCode: selectedProdOrder.targetItemCode,
      itemName: selectedProdOrder.targetItemName,
      lotNumber: selectedProdOrder.assignedLotNumber || `LOT-${selectedProdOrder.orderNumber}`,
      inspector: inspectorName,
      status: overallVerdict,
      checks: checksList,
      dispositionNotes: laboratoryNotes,
      ncrDetails:
        overallVerdict === 'failed' || overallVerdict === 'quarantine'
          ? {
              severity: ncrSeverity,
              defectCategory: ncrCategory,
              description: ncrDescription,
              rootCauseAnalysis: ncrRootCause,
              correctiveAction: ncrCapa,
            }
          : undefined,
    });

    setRecordModalOpen(false);
    setActiveTab('inspections');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            Quality Control & Defect Analytics (QMS)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Production batch testing, pass/fail gating, defect Pareto rate analytics, and non-conformance quarantine management
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="text-xs bg-slate-100 border border-slate-200 rounded px-2.5 py-1 text-slate-700 hidden sm:block">
            Inspector: <strong className="text-slate-900">{currentUser.name}</strong>
          </div>

          <button
            onClick={() => openGlobalExportModal({ reportType: 'quality' })}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 flex items-center gap-1.5 shadow-2xs whitespace-nowrap"
            title="Download Quality Control Reports in PDF or Excel"
          >
            <Download className="w-3.5 h-3.5 text-blue-600" />
            <span className="hidden sm:inline">Export QC Report (PDF / Excel)</span>
            <span className="sm:hidden">Export QC</span>
          </button>

          <button
            onClick={() => setRecordModalOpen(true)}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1.5 shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            Record Batch QC Result
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('analytics')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'analytics'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          Defect Rates & QC Analytics
        </button>
        <button
          onClick={() => setActiveTab('inspections')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'inspections'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileCheck2 className="w-3.5 h-3.5" />
          Batch Inspection Records ({inspections.length})
        </button>
        <button
          onClick={() => setActiveTab('holds')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'holds'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          Active Quarantine Holds ({quarantinedBalances.length})
        </button>
        <button
          onClick={() => setActiveTab('ncrs')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'ncrs'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          Non-Conformance & CAPA ({ncrs.length})
        </button>
        <button
          onClick={() => setActiveTab('coa')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'coa'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Certificate of Analysis (CoA)
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: DEFECT RATES & QC ANALYTICS CHARTS */}
      {/* ========================================================================= */}
      {activeTab === 'analytics' && (
        <div className="space-y-5 text-xs">
          {/* Top KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
              <span className="text-slate-500 text-[11px] font-medium">Batch Defect Rate</span>
              <div className="text-xl font-bold font-mono text-rose-700 flex items-center gap-1.5">
                {currentDefectRate}%
                <span className="text-[10px] font-sans font-semibold px-1 py-0.5 rounded bg-rose-50 text-rose-700">
                  Target: 2.5%
                </span>
              </div>
              <div className="text-[10px] text-slate-400">Total Out-of-Spec batches</div>
            </div>

            <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
              <span className="text-slate-500 text-[11px] font-medium">First-Pass Yield (FPY)</span>
              <div className="text-xl font-bold font-mono text-emerald-700 flex items-center gap-1.5">
                {firstPassYield}%
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
              </div>
              <div className="text-[10px] text-slate-400">Zero-rework release rate</div>
            </div>

            <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
              <span className="text-slate-500 text-[11px] font-medium">Total Batches Tested</span>
              <div className="text-xl font-bold font-mono text-slate-900">
                {totalInspectionsCount} Batches
              </div>
              <div className="text-[10px] text-emerald-600 font-medium">
                {passedCount} Passed · {quarantinedCount} On Hold · {failedCount} Failed
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
              <span className="text-slate-500 text-[11px] font-medium">Cost of Poor Quality (COPQ)</span>
              <div className="text-xl font-bold font-mono text-blue-700">
                {formatCurrency(costOfPoorQualityETB)}
              </div>
              <div className="text-[10px] text-slate-400">Scrap & rework exposure (ETB)</div>
            </div>

            <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
              <span className="text-slate-500 text-[11px] font-medium">Active Open NCRs</span>
              <div className="text-xl font-bold font-mono text-amber-700">
                {ncrs.filter((n) => n.status !== 'resolved').length} CAPAs
              </div>
              <div className="text-[10px] text-amber-600 font-medium">
                {quarantinedBalances.length} locked lots in bay
              </div>
            </div>
          </div>

          {/* Charts Row 1: Defect Trend Area Chart & Pareto Bar Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Chart 1: Defect Rate Trend Over Time */}
            <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <h3 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                    <TrendingDown className="w-4 h-4 text-blue-600" />
                    Defect Rate Trend & Quality Yield Over Time (%)
                  </h3>
                  <p className="text-[11px] text-slate-400">Weekly production batch pass rate vs. 2.5% max defect ceiling</p>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">
                  Weekly Trend
                </span>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={WEEKLY_DEFECT_DATA} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#64748B' }} domain={[0, 15]} unit="%" />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#64748B' }} domain={[85, 100]} unit="%" />
                    <Tooltip
                      formatter={(value: any, name: any) => [
                        `${value}%`,
                        name === 'defectRate' ? 'Defect Rate' : name === 'firstPassYield' ? 'First-Pass Yield' : 'Target Threshold',
                      ]}
                      contentStyle={{ backgroundColor: '#1E293B', borderRadius: '6px', color: '#fff', fontSize: '11px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                    <Area
                      yAxisId="left"
                      type="monotone"
                      dataKey="defectRate"
                      name="Defect Rate (%)"
                      fill="#FEE2E2"
                      stroke="#EF4444"
                      strokeWidth={2}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="firstPassYield"
                      name="First-Pass Yield (%)"
                      stroke="#10B981"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="targetRate"
                      name="Quality Target (2.5%)"
                      stroke="#94A3B8"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Defect Pareto Breakdown by Defect Category */}
            <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <h3 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                    <BarChart3 className="w-4 h-4 text-rose-600" />
                    Defect Breakdown by Root Cause Category (Pareto)
                  </h3>
                  <p className="text-[11px] text-slate-400">Total non-conformance incidents logged during production runs</p>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-bold">
                  Root Causes
                </span>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={DEFECT_CATEGORY_DATA} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis dataKey="category" type="category" tick={{ fontSize: 10, fill: '#334155' }} width={120} />
                    <Tooltip
                      formatter={(val: any) => [`${val} incidents`, 'Defects']}
                      contentStyle={{ backgroundColor: '#1E293B', borderRadius: '6px', color: '#fff', fontSize: '11px' }}
                    />
                    <Bar dataKey="count" fill="#3B82F6" radius={[0, 4, 4, 0]}>
                      {DEFECT_CATEGORY_DATA.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={index === 0 ? '#EF4444' : index === 1 ? '#F97316' : index === 2 ? '#EAB308' : '#3B82F6'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Charts Row 2: Product Family Yield & Disposition Donut */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Chart 3: First-Pass Yield by Product Line */}
            <div className="lg:col-span-2 bg-white p-4 rounded-lg border border-slate-200 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <h3 className="font-bold text-slate-800 text-xs">
                    Production Quality Yield by Product Category (%)
                  </h3>
                  <p className="text-[11px] text-slate-400">Passed vs Failed batches across key production lines</p>
                </div>
              </div>

              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={PRODUCT_QUALITY_DATA} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="product" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} domain={[0, 20]} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#1E293B', borderRadius: '6px', color: '#fff', fontSize: '11px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                    <Bar dataKey="passed" name="Conforming / Passed" fill="#10B981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="failed" name="Failed / Quarantined" fill="#EF4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 4: Disposition Donut */}
            <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-2xs space-y-3">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="font-bold text-slate-800 text-xs">
                  Quality Disposition Breakdown
                </h3>
                <p className="text-[11px] text-slate-400">Total batch test decisions</p>
              </div>

              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={dispositionPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={65}
                      paddingAngle={3}
                    >
                      {dispositionPieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ backgroundColor: '#1E293B', borderRadius: '6px', color: '#fff', fontSize: '11px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                {dispositionPieData.map((d, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                    <span className="text-slate-600 truncate">{d.name}:</span>
                    <strong className="text-slate-900">{d.value}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: INSPECTION RECORDS LIST */}
      {/* ========================================================================= */}
      {activeTab === 'inspections' && (
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden text-xs">
          <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-slate-800">
              Batch Quality Inspection Log
            </span>
            <button
              onClick={() => setRecordModalOpen(true)}
              className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium text-[11px] flex items-center gap-1 shadow-2xs"
            >
              <Plus className="w-3.5 h-3.5" />
              + Record Batch Inspection
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Inspection #</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Item / Chemical</th>
                  <th className="py-2.5 px-3">Batch / Lot Tested</th>
                  <th className="py-2.5 px-3">Inspector</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3 text-center">QC Status</th>
                  <th className="py-2.5 px-3">Checks Summary</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inspections.map((insp) => {
                  const passedChecks = insp.checks ? insp.checks.filter((c) => c.passed).length : 0;
                  const totalChecks = insp.checks ? insp.checks.length : 0;
                  return (
                    <tr key={insp.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-600">
                        {insp.inspectionNumber}
                      </td>
                      <td className="py-2.5 px-3 capitalize text-slate-600">
                        {insp.type.replace(/_/g, ' ')}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        {insp.itemName}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700 font-bold">
                        {insp.lotNumber}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{insp.inspector}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-500">{insp.inspectionDate}</td>
                      <td className="py-2.5 px-3 text-center">
                        <StatusBadge status={insp.status} />
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {totalChecks > 0 ? (
                          <span className="font-mono text-[11px]">
                            {passedChecks}/{totalChecks} checks pass
                          </span>
                        ) : (
                          <span className="text-slate-400">Spec verified</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          onClick={() => handleOpenDisposition(insp.id)}
                          className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded font-medium text-[11px]"
                        >
                          Update Disposition
                        </button>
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
      {/* TAB 3: ACTIVE QUARANTINE HOLDS */}
      {/* ========================================================================= */}
      {activeTab === 'holds' && (
        <div className="space-y-4 text-xs">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-amber-900">
            <h4 className="font-bold flex items-center gap-1.5 text-sm">
              <ShieldAlert className="w-4 h-4 text-amber-700" />
              Locked Quarantine Holding Bays
            </h4>
            <p className="mt-1 text-amber-800">
              Stock placed on quality hold cannot be consumed by production or dispatched to customers until an authorized quality inspector enters a release disposition.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden text-xs">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Quarantined Lot #</th>
                  <th className="py-2.5 px-3">Item / Chemical</th>
                  <th className="py-2.5 px-3">Holding Location</th>
                  <th className="py-2.5 px-3 text-right">Quarantined Qty</th>
                  <th className="py-2.5 px-3">Reason / Defect</th>
                  <th className="py-2.5 px-3 text-right">Release Gate Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {quarantinedBalances.map((bal) => (
                  <tr key={bal.id} className="hover:bg-slate-50 bg-amber-50/10">
                    <td className="py-2.5 px-3 font-mono font-bold text-amber-800">
                      {bal.lotNumber}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {bal.itemId}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 font-mono">
                      {bal.warehouseId} / {bal.locationId}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-900">
                      {bal.quarantined} {bal.unit}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">
                      Parameter deviation on holding bay
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        onClick={() => handleOpenDisposition('QC-INSP-003')}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-medium text-[11px]"
                      >
                        Release from Hold
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: NON-CONFORMANCE & CAPA (NCR) */}
      {/* ========================================================================= */}
      {activeTab === 'ncrs' && (
        <div className="space-y-4 text-xs">
          <div className="flex justify-between items-center bg-white p-3.5 rounded-lg border border-slate-200">
            <div>
              <h3 className="font-bold text-slate-900">Active Non-Conformance Records (NCR)</h3>
              <p className="text-slate-500 text-[11px]">Corrective & Preventive Action (CAPA) tracking</p>
            </div>
            <span className="px-2.5 py-1 rounded bg-rose-100 text-rose-800 font-bold font-mono">
              {ncrs.length} TOTAL NCRs
            </span>
          </div>

          {ncrs.map((ncr) => (
            <div key={ncr.id} className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-rose-700 text-sm">{ncr.ncrNumber}</span>
                  <span className="px-2 py-0.5 rounded font-mono text-[10px] bg-rose-100 text-rose-800 uppercase font-bold">
                    {ncr.severity} severity
                  </span>
                </div>
                <StatusBadge status={ncr.status} />
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-slate-700 bg-slate-50 p-2.5 rounded font-mono">
                <div>Defect: <strong>{ncr.defectCategory}</strong></div>
                <div>Lot: <strong>{ncr.lotNumber}</strong></div>
                <div>Assigned: <strong>{ncr.assignedTo}</strong></div>
                <div>Insp Ref: <strong>{ncr.inspectionId}</strong></div>
              </div>

              <div className="space-y-1.5 text-slate-700">
                <div><strong>Description:</strong> {ncr.description}</div>
                <div><strong>Root Cause Analysis:</strong> {ncr.rootCauseAnalysis}</div>
                <div><strong>Corrective & Preventive Action (CAPA):</strong> {ncr.correctiveAction}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: CERTIFICATE OF ANALYSIS (COA) */}
      {/* ========================================================================= */}
      {activeTab === 'coa' && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-2xl mx-auto shadow-xs text-xs space-y-4 font-mono">
          <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-start">
            <div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight font-sans">
                CERTIFICATE OF ANALYSIS (CoA)
              </h2>
              <div className="text-slate-500 text-[11px]">Aster Manufacturing Group · Quality Control Laboratory</div>
            </div>
            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
              CONFORMS / RELEASED
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded border border-slate-200">
            <div>Product: <strong>Ultra Clean Dishwash Liquid 1L</strong></div>
            <div>Lot Number: <strong>LOT-FG-DISH-260901</strong></div>
            <div>Manufacturing Date: <strong>2026-10-10</strong></div>
            <div>Expiry Date: <strong>2028-09-15</strong></div>
          </div>

          <table className="w-full text-left border border-slate-200">
            <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
              <tr>
                <th className="p-2">Test Parameter</th>
                <th className="p-2">Specification Limit</th>
                <th className="p-2">Measured Result</th>
                <th className="p-2 text-right">Verdict</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="p-2">Active Matter (Anionic)</td>
                <td className="p-2">14.0 - 16.0%</td>
                <td className="p-2">15.2%</td>
                <td className="p-2 text-right text-emerald-700 font-bold">PASS</td>
              </tr>
              <tr>
                <td className="p-2">pH (@ 25°C neat)</td>
                <td className="p-2">6.8 - 7.2</td>
                <td className="p-2">6.95</td>
                <td className="p-2 text-right text-emerald-700 font-bold">PASS</td>
              </tr>
              <tr>
                <td className="p-2">Viscosity (Brookfield #3 @ 20rpm)</td>
                <td className="p-2">1700 - 2000 cPs</td>
                <td className="p-2">1840 cPs</td>
                <td className="p-2 text-right text-emerald-700 font-bold">PASS</td>
              </tr>
              <tr>
                <td className="p-2">Specific Gravity (@ 20°C)</td>
                <td className="p-2">1.020 - 1.035 g/cm³</td>
                <td className="p-2">1.028 g/cm³</td>
                <td className="p-2 text-right text-emerald-700 font-bold">PASS</td>
              </tr>
            </tbody>
          </table>

          <div className="pt-3 border-t border-slate-200 flex justify-between items-center text-slate-500 font-sans">
            <span>Approved by: Dr. Elena Rostova (Lead Quality Auditor)</span>
            <button
              onClick={() => window.print()}
              className="px-3 py-1 bg-slate-900 text-white rounded font-medium flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" /> Print CoA
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: RECORD BATCH QC INSPECTION (PASS / FAIL) */}
      {/* ========================================================================= */}
      {recordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4" onClick={(e) => { if (e.target === e.currentTarget) setRecordModalOpen(false); }}>
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-2xl w-full p-5 text-xs animate-in fade-in zoom-in-95 duration-100 max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex justify-between items-start border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-blue-600" />
                  Record Quality Control Test Result for Specific Batch (QMS-002)
                </h3>
                <p className="text-slate-500 text-[11px] mt-0.5">
                  Execute parameter checks for production order, record measured readings, and submit Pass/Fail disposition
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRecordModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordBatchSubmit} className="space-y-4">
              {/* Target Batch Selection */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Select Production Batch / Work Order:
                  </label>
                  <select
                    value={selectedWorkOrderId}
                    onChange={(e) => setSelectedWorkOrderId(e.target.value)}
                    className="w-full border border-slate-300 rounded p-1.5 font-mono font-bold text-xs bg-white"
                  >
                    {productionOrders.map((po) => (
                      <option key={po.id} value={po.id}>
                        {po.orderNumber} ({po.targetItemCode} - {po.assignedLotNumber})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Inspection Stage / Gate:
                  </label>
                  <select
                    value={qcInspectionType}
                    onChange={(e) => setQcInspectionType(e.target.value as any)}
                    className="w-full border border-slate-300 rounded p-1.5 text-xs bg-white"
                  >
                    <option value="final_product">Final Product Release Gate</option>
                    <option value="in_process">In-Process Compounding Check</option>
                    <option value="incoming_grn">Raw Material Intake QC</option>
                  </select>
                </div>

                {selectedProdOrder && (
                  <div className="md:col-span-2 grid grid-cols-3 gap-2 font-mono text-[11px] text-slate-600 pt-1 border-t border-slate-200">
                    <div>Product: <strong>{selectedProdOrder.targetItemName}</strong></div>
                    <div>Lot Assigned: <strong>{selectedProdOrder.assignedLotNumber}</strong></div>
                    <div>Batch Size: <strong>{selectedProdOrder.plannedQuantity} {selectedProdOrder.targetUnit}</strong></div>
                  </div>
                )}
              </div>

              {/* Parameter Checks Table */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="font-bold text-slate-800">
                    Quality Parameter Test Matrix (GMP Protocol):
                  </label>
                  <span className="text-[11px] text-slate-500 font-mono">
                    {checksList.filter((c) => c.passed).length} of {checksList.length} Checks Passing
                  </span>
                </div>

                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                      <tr>
                        <th className="p-2">Test Parameter</th>
                        <th className="p-2">Target Specification</th>
                        <th className="p-2">Measured Result</th>
                        <th className="p-2 text-center">Verdict</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {checksList.map((chk) => (
                        <tr key={chk.id} className="hover:bg-slate-50">
                          <td className="p-2 font-medium text-slate-900">{chk.parameter}</td>
                          <td className="p-2 text-slate-600 font-mono text-[11px]">{chk.targetValue}</td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={chk.measuredValue}
                              onChange={(e) => updateCheckMeasuredValue(chk.id, e.target.value)}
                              className="border border-slate-300 rounded px-2 py-1 text-xs w-36 font-mono"
                            />
                          </td>
                          <td className="p-2 text-center">
                            <button
                              type="button"
                              onClick={() => toggleCheckPassed(chk.id)}
                              className={`px-2.5 py-1 rounded font-bold text-[10px] font-mono transition-colors ${
                                chk.passed
                                  ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                  : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                              }`}
                            >
                              {chk.passed ? 'PASS' : 'FAIL'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Overall Disposition Verdict */}
              <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 space-y-3">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    Overall Batch Release Disposition Verdict:
                  </label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => setOverallVerdict('passed')}
                      className={`p-2 rounded text-center border font-bold text-xs transition-colors ${
                        overallVerdict === 'passed'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      ✓ PASS (Release)
                    </button>
                    <button
                      type="button"
                      onClick={() => setOverallVerdict('failed')}
                      className={`p-2 rounded text-center border font-bold text-xs transition-colors ${
                        overallVerdict === 'failed'
                          ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      ✗ FAIL (Reject)
                    </button>
                    <button
                      type="button"
                      onClick={() => setOverallVerdict('quarantine')}
                      className={`p-2 rounded text-center border font-bold text-xs transition-colors ${
                        overallVerdict === 'quarantine'
                          ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      ⚠ QUARANTINE
                    </button>
                    <button
                      type="button"
                      onClick={() => setOverallVerdict('conditional_release')}
                      className={`p-2 rounded text-center border font-bold text-xs transition-colors ${
                        overallVerdict === 'conditional_release'
                          ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      ⚡ CONDITIONAL
                    </button>
                  </div>
                </div>

                {/* Sub-form if Failed or Quarantined: Auto-generate NCR */}
                {(overallVerdict === 'failed' || overallVerdict === 'quarantine') && (
                  <div className="border-t border-rose-200 pt-3 space-y-3 bg-rose-50/60 p-3 rounded-lg">
                    <div className="font-bold text-rose-900 flex items-center gap-1.5 text-xs">
                      <AlertOctagon className="w-4 h-4 text-rose-600" />
                      Automatic Non-Conformance Record (NCR) & Stock Hold Trigger
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">NCR Severity:</label>
                        <select
                          value={ncrSeverity}
                          onChange={(e) => setNcrSeverity(e.target.value as any)}
                          className="w-full border border-slate-300 rounded p-1.5 bg-white text-xs"
                        >
                          <option value="major">Major (Customer impact / OOS)</option>
                          <option value="critical">Critical (Regulatory / Safety breach)</option>
                          <option value="minor">Minor (Process warning)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Defect Category:</label>
                        <select
                          value={ncrCategory}
                          onChange={(e) => setNcrCategory(e.target.value as any)}
                          className="w-full border border-slate-300 rounded p-1.5 bg-white text-xs"
                        >
                          <option value="viscosity">Viscosity Deviation</option>
                          <option value="contamination">Contamination / Foreign Body</option>
                          <option value="packaging_defect">Packaging Defect / Seal Leak</option>
                          <option value="weight_variance">Weight / Fill Volume Variance</option>
                          <option value="microbial">Microbial Plate Count</option>
                          <option value="label_error">Label / Artwork Misprint</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Corrective & Preventive Action (CAPA):
                      </label>
                      <input
                        type="text"
                        value={ncrCapa}
                        onChange={(e) => setNcrCapa(e.target.value)}
                        className="w-full border border-slate-300 rounded p-1.5 text-xs bg-white"
                        required
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Laboratory Audit Notes:</label>
                  <textarea
                    value={laboratoryNotes}
                    onChange={(e) => setLaboratoryNotes(e.target.value)}
                    rows={2}
                    className="w-full border border-slate-300 rounded p-1.5 text-xs bg-white"
                    required
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setRecordModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold shadow-2xs"
                >
                  Submit Inspection Decision
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: UPDATE DISPOSITION */}
      {/* ========================================================================= */}
      {dispositionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4" onClick={(e) => { if (e.target === e.currentTarget) setDispositionModalOpen(false); }}>
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-md w-full p-5 text-xs animate-in fade-in zoom-in-95 duration-100">
            <h3 className="text-sm font-bold text-slate-900 mb-2">
              Record Quality Disposition & Release Gate
            </h3>
            <p className="text-slate-500 mb-4">
              Setting status to &quot;Passed&quot; or &quot;Conditional&quot; automatically releases quarantined inventory back to usable status.
            </p>

            <form onSubmit={handleDispositionSubmit} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Quality Disposition Decision</label>
                <select
                  value={dispStatus}
                  onChange={(e) => setDispStatus(e.target.value as any)}
                  className="w-full border border-slate-300 rounded p-1.5 font-semibold text-slate-800"
                >
                  <option value="passed">Passed (Release into Usable Inventory)</option>
                  <option value="conditional_release">Conditional Release (Use with Concession)</option>
                  <option value="quarantine">Hold in Quarantine</option>
                  <option value="failed">Rejected (Return to Supplier / Scrap)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Laboratory Audit Notes</label>
                <textarea
                  value={dispNotes}
                  onChange={(e) => setDispNotes(e.target.value)}
                  rows={3}
                  className="w-full border border-slate-300 rounded p-2"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setDispositionModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium"
                >
                  Commit Disposition
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
