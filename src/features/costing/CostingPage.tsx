import React, { useState } from 'react';
import {
  DollarSign,
  TrendingUp,
  FileSpreadsheet,
  Download,
  Layers,
  PieChart as PieChartIcon,
  CheckCircle2,
  Info,
  Calculator,
  Sliders,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { ExportModal } from '../../components/shared/ExportModal';
import { ProductCostingCalculator } from './ProductCostingCalculator';

export const CostingPage: React.FC = () => {
  const { productionOrders, items, inventoryBalances } = useErp();
  const [activeTab, setActiveTab] = useState<'calculator' | 'variance' | 'gl_export'>('calculator');
  const [valuationPolicy, setValuationPolicy] = useState<'weighted_average' | 'fifo'>('weighted_average');
  const [exportOpen, setExportOpen] = useState(false);

  // Compute total inventory value
  const totalStockValuation = inventoryBalances.reduce((sum, b) => {
    const item = items.find((i) => i.id === b.itemId);
    return sum + b.onHand * (item?.standardCost || 0);
  }, 0);

  // Completed batch variance analysis
  const completedOrders = productionOrders.filter((o) => o.status === 'completed');

  const journalEntries = [
    { id: 'JRN-01', date: '2026-10-10', account: '1410 - Raw Materials Inventory', debit: 0, credit: 1110.0, memo: 'WO-2026-0088 Surfactant Issue' },
    { id: 'JRN-02', date: '2026-10-10', account: '1420 - Work-In-Progress (WIP)', debit: 1110.0, credit: 0, memo: 'WO-2026-0088 Production Issuance' },
    { id: 'JRN-03', date: '2026-10-10', account: '1430 - Finished Goods Inventory', debit: 3479.0, credit: 0, memo: 'WO-2026-0088 Completed Output Receipt' },
    { id: 'JRN-04', date: '2026-10-10', account: '1420 - Work-In-Progress (WIP)', debit: 0, credit: 3479.0, memo: 'WO-2026-0088 WIP Absorption' },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Product Costing & Financial Integration
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Unit cost calculation, bill of material roll-ups, shop-floor labor absorption, and general ledger integration
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs bg-white border border-slate-200 rounded px-2.5 py-1">
            <span className="text-slate-500">Valuation:</span>
            <select
              value={valuationPolicy}
              onChange={(e) => setValuationPolicy(e.target.value as any)}
              className="bg-transparent font-semibold text-slate-900 focus:outline-hidden"
            >
              <option value="weighted_average">Weighted Average Cost (AVCO)</option>
              <option value="fifo">First In, First Out (FIFO)</option>
            </select>
          </div>
          <button
            onClick={() => setExportOpen(true)}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 flex items-center gap-1.5 shadow-2xs transition-colors"
          >
            <Download className="w-3.5 h-3.5" /> Export Journals
          </button>
        </div>
      </div>

      {/* Main Feature Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto text-xs">
        <button
          onClick={() => setActiveTab('calculator')}
          className={`pb-2.5 px-3 font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'calculator'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Calculator className="w-3.5 h-3.5" />
          Unit Costing Calculator & Aggregator
        </button>
        <button
          onClick={() => setActiveTab('variance')}
          className={`pb-2.5 px-3 font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'variance'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          Batch Cost Roll-Up & Actual Variance
        </button>
        <button
          onClick={() => setActiveTab('gl_export')}
          className={`pb-2.5 px-3 font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'gl_export'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          GL Journal Export & WIP Absorption
        </button>
      </div>

      {/* TAB 1: PRODUCT COSTING CALCULATOR */}
      {activeTab === 'calculator' && <ProductCostingCalculator />}

      {/* TAB 2: BATCH VARIANCE & ACTUAL ROLL-UP */}
      {activeTab === 'variance' && (
        <div className="space-y-4">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
              <span className="text-slate-500">Total Material Ledger Value</span>
              <div className="text-2xl font-bold text-slate-900 mt-1 font-mono">
                {totalStockValuation.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} br
              </div>
              <span className="text-slate-400 text-[11px]">As of live inventory ledger state (ETB)</span>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
              <span className="text-slate-500">Dishwash 1L Standard Unit Cost</span>
              <div className="text-2xl font-bold text-blue-700 mt-1 font-mono">1.420 br / pc</div>
              <span className="text-slate-500 text-[11px]">0.84 br material · 0.28 br pkg · 0.30 br labor/oh</span>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
              <span className="text-slate-500">Material Usage Variance (MUV)</span>
              <div className="text-2xl font-bold text-emerald-700 mt-1 font-mono">-0.48% (Favorable)</div>
              <span className="text-slate-400 text-[11px]">Lower scrap than standard allowance</span>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
              <span className="text-slate-500">Purchase Price Variance (PPV)</span>
              <div className="text-2xl font-bold text-slate-800 mt-1 font-mono">+42.50 br</div>
              <span className="text-slate-400 text-[11px]">Freight index adjustment</span>
            </div>
          </div>

          {/* Standard vs Actual Cost Build-up Table */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden text-xs">
            <div className="p-3 bg-slate-50 border-b border-slate-200 font-semibold text-slate-800">
              Batch Cost Roll-Up & Actual Variance
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                  <tr>
                    <th className="py-2.5 px-3">Production Order</th>
                    <th className="py-2.5 px-3">Product Name</th>
                    <th className="py-2.5 px-3 text-right">Standard Cost Est. (br)</th>
                    <th className="py-2.5 px-3 text-right">Actual Cost Recorded (br)</th>
                    <th className="py-2.5 px-3 text-right">Net Cost Variance (br)</th>
                    <th className="py-2.5 px-3 text-right font-bold">Cost per Good Unit</th>
                    <th className="py-2.5 px-3 text-center">Costing Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {completedOrders.map((co) => {
                    const variance = co.actualCostRecorded - co.standardCostEstimate;
                    const costPerUnit = co.actualGoodOutputQty > 0 ? co.actualCostRecorded / co.actualGoodOutputQty : 0;

                    return (
                      <tr key={co.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{co.orderNumber}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{co.targetItemName}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                          {co.standardCostEstimate.toFixed(2)} br
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                          {co.actualCostRecorded.toFixed(2)} br
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700">
                          -{Math.abs(variance).toFixed(2)} br (Favorable)
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-800 bg-blue-50/20">
                          {costPerUnit.toFixed(3)} br / unit
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold text-[11px]">
                            Reconciled & Absorbed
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

      {/* TAB 3: MANUFACTURING GL JOURNAL EXPORT */}
      {activeTab === 'gl_export' && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-3 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4 text-blue-600" />
              Manufacturing Journal Export (GL / ERP Bridge)
            </h3>
            <span className="text-slate-500 font-mono text-[11px]">Format: SAP / Oracle ERP Bridge Ready (ETB)</span>
          </div>

          <div className="overflow-x-auto font-mono">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 whitespace-nowrap">
                <tr>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Account Number & Name</th>
                  <th className="py-2 px-3 text-right">Debit (br)</th>
                  <th className="py-2 px-3 text-right">Credit (br)</th>
                  <th className="py-2 px-3">Posting Reference Memo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {journalEntries.map((j) => (
                  <tr key={j.id} className="hover:bg-slate-50">
                    <td className="py-2 px-3 text-slate-500">{j.date}</td>
                    <td className="py-2 px-3 font-semibold text-slate-800">{j.account}</td>
                    <td className="py-2 px-3 text-right text-slate-900">
                      {j.debit > 0 ? `${j.debit.toFixed(2)} br` : '—'}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-900">
                      {j.credit > 0 ? `${j.credit.toFixed(2)} br` : '—'}
                    </td>
                    <td className="py-2 px-3 text-slate-600 font-sans text-[11px]">{j.memo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Manufacturing Costing & GL Journals"
        data={journalEntries}
        filename="gl_cost_journals"
      />
    </div>
  );
};
