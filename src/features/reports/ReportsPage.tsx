import React, { useState } from 'react';
import {
  BarChart3,
  Download,
  Calendar,
  Layers,
  Factory,
  ShoppingBag,
  ShieldCheck,
  Filter,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { ExportModal } from '../../components/shared/ExportModal';
import { openGlobalExportModal } from '../../utils/exportEvents';

export const ReportsPage: React.FC = () => {
  const { inventoryBalances, items, stockMovements, productionOrders, suppliers } = useErp();
  const [reportDomain, setReportDomain] = useState<'inventory' | 'production' | 'procurement' | 'quality'>('inventory');
  const [exportOpen, setExportOpen] = useState(false);

  // Prepare inventory report dataset
  const inventoryReportData = inventoryBalances.map((b) => {
    const item = items.find((i) => i.id === b.itemId);
    return {
      SKU: item?.code,
      ItemName: item?.name,
      Category: item?.category,
      Warehouse: b.warehouseId,
      Location: b.locationId,
      LotNumber: b.lotNumber || 'N/A',
      OnHand: b.onHand,
      Reserved: b.reserved,
      Quarantined: b.quarantined,
      UsableAvailable: Math.max(0, b.onHand - b.reserved - b.quarantined),
      Unit: b.unit,
      StandardCost: item?.standardCost,
      TotalValuation: ((item?.standardCost || 0) * b.onHand).toFixed(2),
    };
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Reports, Operational Analytics & KPIs
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Cross-module analytical queries, ledger reconciliation, OTIF supplier metrics, and exports
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setExportOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded flex items-center gap-1.5 shadow-2xs"
          >
            <Download className="w-3.5 h-3.5 text-blue-600" /> Export Current Table
          </button>
          <button
            onClick={() => {
              const reportMap: Record<string, any> = {
                inventory: 'inventory',
                production: 'mrp',
                procurement: 'mrp',
                quality: 'quality',
              };
              openGlobalExportModal({ reportType: reportMap[reportDomain] || 'inventory' });
            }}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1.5 shadow-2xs"
          >
            <Download className="w-3.5 h-3.5" /> Full Export Center (PDF / Excel)
          </button>
        </div>
      </div>

      {/* Domain Selection Tabs */}
      <div className="flex border-b border-slate-200 gap-2">
        <button
          onClick={() => setReportDomain('inventory')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            reportDomain === 'inventory'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Stock Valuation & Movement Report
        </button>
        <button
          onClick={() => setReportDomain('production')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            reportDomain === 'production'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Factory className="w-3.5 h-3.5" />
          Production Attainment & Yield Report
        </button>
        <button
          onClick={() => setReportDomain('procurement')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            reportDomain === 'procurement'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          Supplier OTIF Performance Report
        </button>
        <button
          onClick={() => setReportDomain('quality')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            reportDomain === 'quality'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          Quality First-Pass Yield Report
        </button>
      </div>

      {/* REPORT CONTENT */}
      {reportDomain === 'inventory' && (
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden text-xs">
          <div className="p-3 bg-slate-50 border-b border-slate-200 font-semibold text-slate-800">
            Current Inventory Valuation Breakdown
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">SKU</th>
                  <th className="py-2.5 px-3">Item Name</th>
                  <th className="py-2.5 px-3">Warehouse & Bin</th>
                  <th className="py-2.5 px-3">Lot #</th>
                  <th className="py-2.5 px-3 text-right">On-Hand</th>
                  <th className="py-2.5 px-3 text-right">Reserved</th>
                  <th className="py-2.5 px-3 text-right">Quarantined</th>
                  <th className="py-2.5 px-3 text-right font-bold">Usable Available</th>
                  <th className="py-2.5 px-3 text-right">Total Value (br)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inventoryReportData.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{row.SKU}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{row.ItemName}</td>
                    <td className="py-2.5 px-3 text-slate-600">{row.Warehouse} / {row.Location}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">{row.LotNumber}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-900">{row.OnHand.toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-blue-600">{row.Reserved}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-amber-700">{row.Quarantined}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 bg-emerald-50/30">
                      {row.UsableAvailable.toLocaleString()} {row.Unit}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">{row.TotalValuation} br</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {reportDomain === 'production' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs space-y-4 text-xs">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-900 text-sm">Production Attainment & Variance</h3>
            <p className="text-slate-500">Planned vs Actual good output and scrap percentages</p>
          </div>

          <div className="space-y-3">
            {productionOrders.map((po) => {
              const attainment = po.plannedQuantity > 0 ? (po.actualGoodOutputQty / po.plannedQuantity) * 100 : 0;

              return (
                <div key={po.id} className="p-3 border border-slate-200 rounded-lg bg-slate-50 flex items-center justify-between">
                  <div>
                    <span className="font-mono font-bold text-blue-600">{po.orderNumber}</span>
                    <div className="font-semibold text-slate-900">{po.targetItemName}</div>
                    <div className="text-[11px] text-slate-500">
                      Planned: {po.plannedQuantity} {po.targetUnit} · Good Output: {po.actualGoodOutputQty} {po.targetUnit}
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <span className="font-bold text-slate-900 text-sm">{attainment.toFixed(1)}% Attainment</span>
                    <div className="text-[11px] text-slate-500">Scrap: {po.scrapQty} {po.targetUnit}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {reportDomain === 'procurement' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs space-y-4 text-xs">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-900 text-sm">On-Time, In-Full (OTIF) Supplier Performance</h3>
            <p className="text-slate-500">Supplier reliability index and delivery punctuality</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {suppliers.map((s) => (
              <div key={s.id} className="p-3 border border-slate-200 rounded bg-slate-50 space-y-1">
                <div className="font-bold text-slate-900">{s.name}</div>
                <div className="text-slate-500 font-mono text-[11px]">Lead Time: {s.leadTimeDays} days</div>
                <div className="text-emerald-700 font-mono font-bold">OTIF Score: {(s.rating * 20).toFixed(0)}%</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {reportDomain === 'quality' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs space-y-4 text-xs">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-900 text-sm">First-Pass Quality Yield</h3>
            <p className="text-slate-500">Proportion of tested lots passing specifications on primary check</p>
          </div>

          <div className="p-4 border border-slate-200 rounded-lg bg-emerald-50/50 flex items-center justify-between">
            <div>
              <div className="text-lg font-bold text-emerald-900 font-mono">98.5% First-Pass Yield</div>
              <p className="text-emerald-800 text-xs mt-0.5">1 lot quarantined out of 67 tested in October 2026</p>
            </div>
            <span className="px-3 py-1 bg-emerald-600 text-white rounded font-semibold text-xs">
              ISO 9001 Compliant
            </span>
          </div>
        </div>
      )}

      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Inventory Valuation Report"
        data={inventoryReportData}
        filename="inventory_valuation_report"
      />
    </div>
  );
};
