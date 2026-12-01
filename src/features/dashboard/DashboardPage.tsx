import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Boxes,
  Factory,
  ShieldAlert,
  AlertTriangle,
  TrendingUp,
  DollarSign,
  ArrowUpRight,
  Clock,
  Layers,
  Wrench,
  CheckCircle2,
  AlertOctagon,
  ArrowRight,
  PackageCheck,
  ShieldCheck,
  Play,
  Gauge,
  Activity,
  Check,
  Zap,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { KpiCard } from '../../components/shared/KpiCard';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { formatCurrency } from '../../utils/currency';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    inventoryBalances,
    productionOrders,
    purchaseOrders,
    inspections,
    ncrs,
    equipment,
    items,
    stockMovements,
  } = useErp();

  const [dateRange, setDateRange] = useState('Current Shift / Week');

  // Compute Total Inventory Valuation
  const totalValuation = inventoryBalances.reduce((sum, b) => {
    const item = items.find((i) => i.id === b.itemId);
    return sum + b.onHand * (item?.standardCost || 0);
  }, 0);

  // Compute Quantities by Status (PRD DASH-002)
  const totalOnHand = inventoryBalances.reduce((sum, b) => sum + b.onHand, 0);
  const totalReserved = inventoryBalances.reduce((sum, b) => sum + b.reserved, 0);
  const totalQuarantined = inventoryBalances.reduce((sum, b) => sum + b.quarantined, 0);
  const totalBlocked = inventoryBalances.reduce((sum, b) => sum + b.blocked, 0);
  const totalUsableAvailable = Math.max(0, totalOnHand - totalReserved - totalQuarantined - totalBlocked);

  // Group inventory levels by item category / type
  const inventoryByType = [
    {
      type: 'Raw Materials',
      category: 'Surfactants, Acids, Alkalis, Salts',
      itemCount: items.filter((i) => i.type === 'raw_material').length,
      onHand: inventoryBalances
        .filter((b) => {
          const item = items.find((i) => i.id === b.itemId);
          return item?.type === 'raw_material';
        })
        .reduce((sum, b) => sum + b.onHand, 0),
      unit: 'kg',
      valuation: inventoryBalances
        .filter((b) => {
          const item = items.find((i) => i.id === b.itemId);
          return item?.type === 'raw_material';
        })
        .reduce((sum, b) => {
          const item = items.find((i) => i.id === b.itemId);
          return sum + b.onHand * (item?.standardCost || 0);
        }, 0),
    },
    {
      type: 'Packaging Materials',
      category: 'HDPE Bottles, Caps, Cartons',
      itemCount: items.filter((i) => i.type === 'packaging').length,
      onHand: inventoryBalances
        .filter((b) => {
          const item = items.find((i) => i.id === b.itemId);
          return item?.type === 'packaging';
        })
        .reduce((sum, b) => sum + b.onHand, 0),
      unit: 'pcs',
      valuation: inventoryBalances
        .filter((b) => {
          const item = items.find((i) => i.id === b.itemId);
          return item?.type === 'packaging';
        })
        .reduce((sum, b) => {
          const item = items.find((i) => i.id === b.itemId);
          return sum + b.onHand * (item?.standardCost || 0);
        }, 0),
    },
    {
      type: 'Finished Goods',
      category: 'Ultra Clean Dishwash, Beauty Bar Soaps',
      itemCount: items.filter((i) => i.type === 'finished_good').length,
      onHand: inventoryBalances
        .filter((b) => {
          const item = items.find((i) => i.id === b.itemId);
          return item?.type === 'finished_good';
        })
        .reduce((sum, b) => sum + b.onHand, 0),
      unit: 'pcs',
      valuation: inventoryBalances
        .filter((b) => {
          const item = items.find((i) => i.id === b.itemId);
          return item?.type === 'finished_good';
        })
        .reduce((sum, b) => {
          const item = items.find((i) => i.id === b.itemId);
          return sum + b.onHand * (item?.standardCost || 0);
        }, 0),
    },
    {
      type: 'Engineering Spares',
      category: 'Mechanical Seals, Valves, Gaskets',
      itemCount: items.filter((i) => i.type === 'spare_part').length,
      onHand: inventoryBalances
        .filter((b) => {
          const item = items.find((i) => i.id === b.itemId);
          return item?.type === 'spare_part';
        })
        .reduce((sum, b) => sum + b.onHand, 0),
      unit: 'pcs',
      valuation: inventoryBalances
        .filter((b) => {
          const item = items.find((i) => i.id === b.itemId);
          return item?.type === 'spare_part';
        })
        .reduce((sum, b) => {
          const item = items.find((i) => i.id === b.itemId);
          return sum + b.onHand * (item?.standardCost || 0);
        }, 0),
    },
  ];

  // Active / at risk orders
  const activeWorkOrders = productionOrders.filter(
    (o) => o.status === 'in_production' || o.status === 'released' || o.status === 'draft' || o.status === 'approved'
  );

  // Compute Real-Time OEE Metrics from Equipment & Work Orders
  const operationalEquipment = equipment.length > 0 ? equipment : [
    { id: 'EQ-01', name: 'Primary Mixing Vessel R-101', oeePercent: 88.4, availabilityPercent: 92.0, performancePercent: 96.5, qualityPercent: 99.5, status: 'operational' },
    { id: 'EQ-02', name: 'Duplex Vacuum Plodder Extruder', oeePercent: 82.1, availabilityPercent: 85.0, performancePercent: 94.0, qualityPercent: 97.2, status: 'operational' },
    { id: 'EQ-03', name: 'Automated Bottling Line L-01', oeePercent: 90.5, availabilityPercent: 94.2, performancePercent: 97.0, qualityPercent: 99.0, status: 'operational' },
    { id: 'EQ-04', name: 'High-Speed Shrink Wrapper W-12', oeePercent: 78.6, availabilityPercent: 82.0, performancePercent: 92.0, qualityPercent: 96.5, status: 'in_use' },
  ];

  const averageOee = Math.round(
    operationalEquipment.reduce((sum, eq) => sum + (eq.oeePercent || 85.0), 0) / operationalEquipment.length
  );
  const averageAvailability = Math.round(
    operationalEquipment.reduce((sum, eq) => sum + (eq.availabilityPercent || 90.0), 0) / operationalEquipment.length
  );
  const averagePerformance = Math.round(
    operationalEquipment.reduce((sum, eq) => sum + (eq.performancePercent || 95.0), 0) / operationalEquipment.length
  );
  const averageQuality = Math.round(
    operationalEquipment.reduce((sum, eq) => sum + (eq.qualityPercent || 98.0), 0) / operationalEquipment.length
  );

  // Quality alerts: quarantined lots, open NCRs, failed inspections
  const qualityAlerts = [
    ...inventoryBalances
      .filter((b) => b.quarantined > 0 || b.status === 'quarantined')
      .map((b) => ({
        id: b.id,
        title: `Quarantine Hold: ${b.lotNumber}`,
        severity: 'critical' as const,
        description: `${b.quarantined} ${b.unit} placed on QC hold at ${b.warehouseId} / ${b.locationId}`,
        link: '/quality',
        tag: 'HOLD',
      })),
    ...ncrs
      .filter((n) => n.status !== 'resolved')
      .map((n) => ({
        id: n.id,
        title: `Open NCR: ${n.ncrNumber}`,
        severity: 'major' as const,
        description: `${n.defectCategory.toUpperCase()} - ${n.description}`,
        link: '/quality',
        tag: 'NCR',
      })),
  ];

  // Production attainment chart data
  const productionComparisonData = [
    { name: 'Dishwash 1L (WO-0088)', planned: 2500, actual: 2470, scrap: 30 },
    { name: 'Dishwash 1L (WO-0092)', planned: 2000, actual: 850, scrap: 10 },
    { name: 'Bar Soap 125g (WO-0095)', planned: 1500, actual: 0, scrap: 0 },
  ];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Activity className="w-5 h-5 text-blue-600 animate-pulse" />
            Real-Time Production & Shop-Floor Cockpit
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live OEE telemetry, active work orders, shop-floor status, and material inventory ledger reconciliation
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="text-xs font-medium border border-slate-300 rounded px-2.5 py-1.5 bg-white text-slate-700 focus:outline-hidden"
          >
            <option>Current Shift / Week</option>
            <option>Current Month (October 2026)</option>
            <option>Last 30 Days</option>
          </select>
          <button
            onClick={() => navigate('/kiosk')}
            className="text-xs font-semibold px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded flex items-center gap-1.5 shadow-2xs whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5" />
            Shop Floor Terminal Kiosk
          </button>
        </div>
      </div>

      {/* 1. REAL-TIME OEE & TELEMETRY BANNER */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 rounded-xl p-5 text-white shadow-lg space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-700/60 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-blue-400 font-bold">
              <Gauge className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight flex items-center gap-2">
                Overall Equipment Effectiveness (OEE) Telemetry
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              </h2>
              <p className="text-[11px] text-slate-400">Live plant floor aggregate across all active mixing vessels and packaging lines</p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono font-bold">
              Plant Status: ONLINE (4 Active Lines)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-800/80 border border-slate-700/60 rounded-lg p-3.5 space-y-1">
            <span className="text-slate-400 text-[11px] font-medium">Aggregate OEE %</span>
            <div className="text-2xl font-bold font-mono text-emerald-400 flex items-baseline gap-1">
              {averageOee}%
              <span className="text-[10px] text-slate-400 font-sans font-normal">(World Class &gt;85%)</span>
            </div>
            <div className="w-full bg-slate-700 rounded-full h-1.5 overflow-hidden mt-2">
              <div className="bg-emerald-400 h-full rounded-full" style={{ width: `${averageOee}%` }} />
            </div>
          </div>

          <div className="bg-slate-800/80 border border-slate-700/60 rounded-lg p-3.5 space-y-1">
            <span className="text-slate-400 text-[11px] font-medium">Availability %</span>
            <div className="text-2xl font-bold font-mono text-blue-400">
              {averageAvailability}%
            </div>
            <div className="w-full bg-slate-700 rounded-full h-1.5 overflow-hidden mt-2">
              <div className="bg-blue-400 h-full rounded-full" style={{ width: `${averageAvailability}%` }} />
            </div>
          </div>

          <div className="bg-slate-800/80 border border-slate-700/60 rounded-lg p-3.5 space-y-1">
            <span className="text-slate-400 text-[11px] font-medium">Performance %</span>
            <div className="text-2xl font-bold font-mono text-purple-400">
              {averagePerformance}%
            </div>
            <div className="w-full bg-slate-700 rounded-full h-1.5 overflow-hidden mt-2">
              <div className="bg-purple-400 h-full rounded-full" style={{ width: `${averagePerformance}%` }} />
            </div>
          </div>

          <div className="bg-slate-800/80 border border-slate-700/60 rounded-lg p-3.5 space-y-1">
            <span className="text-slate-400 text-[11px] font-medium">Quality Yield %</span>
            <div className="text-2xl font-bold font-mono text-emerald-400">
              {averageQuality}%
            </div>
            <div className="w-full bg-slate-700 rounded-full h-1.5 overflow-hidden mt-2">
              <div className="bg-emerald-400 h-full rounded-full" style={{ width: `${averageQuality}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* 2. TOP METRICS GRID (4 Columns) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          title="Total Stock Valuation"
          value={`${totalValuation.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} br`}
          subtitle="Weighted Average Cost (ETB)"
          icon={DollarSign}
          onClick={() => navigate('/costing')}
        />
        <KpiCard
          title="Usable Available Stock"
          value={`${totalUsableAvailable.toLocaleString()} units`}
          subtitle="Ready for consumption"
          icon={Layers}
          badge={{ text: 'Usable', variant: 'success' }}
          onClick={() => navigate('/inventory')}
        />
        <KpiCard
          title="Active Stock Reserved"
          value={`${totalReserved.toLocaleString()} units`}
          subtitle="Committed to WOs & SOs"
          icon={Boxes}
          badge={{ text: 'Committed', variant: 'neutral' }}
          onClick={() => navigate('/inventory')}
        />
        <KpiCard
          title="Quarantine & QC Holds"
          value={`${totalQuarantined.toLocaleString()} units`}
          subtitle="Held from issue/dispatch"
          icon={ShieldAlert}
          badge={{ text: 'Gate Locked', variant: 'warning' }}
          onClick={() => navigate('/quality')}
        />
      </div>

      {/* 3. CORE TRI-PANEL GRID: INVENTORY LEVELS, ACTIVE ORDERS, QUALITY ALERTS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* PANEL 1: CURRENT INVENTORY LEVELS OVERVIEW */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Boxes className="w-4 h-4 text-blue-600" />
                Current Inventory Levels
              </h2>
              <p className="text-[11px] text-slate-500">Physical on-hand balances by material type</p>
            </div>
            <button
              onClick={() => navigate('/inventory')}
              className="text-xs text-blue-600 hover:text-blue-800 font-medium flex items-center gap-0.5"
            >
              Ledger <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 mt-2 flex-1">
            {inventoryByType.map((item, idx) => (
              <div key={idx} className="py-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs text-slate-900">{item.type}</span>
                  <span className="font-mono font-bold text-xs text-slate-800">
                    {item.onHand.toLocaleString()} {item.unit}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 truncate">{item.category}</div>
                <div className="flex items-center justify-between text-[11px] mt-1 font-mono">
                  <span className="text-slate-500">{item.itemCount} SKUs</span>
                  <span className="text-slate-700 font-medium">
                    {item.valuation.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} br
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 mt-2">
            <button
              onClick={() => navigate('/inventory')}
              className="w-full py-1.5 text-xs text-center font-medium bg-slate-50 hover:bg-slate-100 text-slate-700 rounded border border-slate-200 transition-colors"
            >
              View Full Stock Ledger & Balances &rarr;
            </button>
          </div>
        </div>

        {/* PANEL 2: ACTIVE PRODUCTION ORDERS */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Factory className="w-4 h-4 text-indigo-600" />
                Active Production Orders
              </h2>
              <p className="text-[11px] text-slate-500">Live work order progress on shop floor</p>
            </div>
            <button
              onClick={() => navigate('/production')}
              className="text-xs text-blue-600 hover:text-blue-800 font-medium flex items-center gap-0.5"
            >
              Shop Floor <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-3 mt-3 flex-1 overflow-y-auto max-h-[300px]">
            {activeWorkOrders.map((order) => {
              const progressPct =
                order.plannedQuantity > 0
                  ? Math.min(100, Math.round((order.actualGoodOutputQty / order.plannedQuantity) * 100))
                  : 0;

              return (
                <div
                  key={order.id}
                  onClick={() => navigate('/production')}
                  className="p-2.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-slate-50/50 hover:bg-slate-50 cursor-pointer transition-all text-xs"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono font-bold text-blue-700">{order.orderNumber}</span>
                    <StatusBadge status={order.status} />
                  </div>
                  <div className="font-semibold text-slate-800 truncate">{order.targetItemName}</div>

                  <div className="mt-2 space-y-1">
                    <div className="flex justify-between text-[11px] font-mono text-slate-500">
                      <span>Batch: {order.plannedQuantity} {order.targetUnit}</span>
                      <span>Output: {order.actualGoodOutputQty} {order.targetUnit}</span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-blue-600 h-full rounded-full transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-slate-100 mt-2 grid grid-cols-2 gap-2">
            <button
              onClick={() => navigate('/production')}
              className="py-1.5 text-xs text-center font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded border border-slate-200 transition-colors"
            >
              Visual Scheduler &rarr;
            </button>
            <button
              onClick={() => navigate('/formulas')}
              className="py-1.5 text-xs text-center font-medium bg-blue-50 hover:bg-blue-100 text-blue-700 rounded border border-blue-200 transition-colors"
            >
              Scale BOM &rarr;
            </button>
          </div>
        </div>

        {/* PANEL 3: QUALITY ALERTS & GATES */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                Quality Alerts & Release Gates
              </h2>
              <p className="text-[11px] text-slate-500">Active quarantine holds and NCR notices</p>
            </div>
            <button
              onClick={() => navigate('/quality')}
              className="text-xs text-amber-700 hover:text-amber-900 font-medium flex items-center gap-0.5"
            >
              QMS <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-2.5 mt-3 flex-1 overflow-y-auto max-h-[300px]">
            {qualityAlerts.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-1.5" />
                No active quarantine holds or defect alerts.
              </div>
            ) : (
              qualityAlerts.map((alert) => (
                <div
                  key={alert.id}
                  onClick={() => navigate('/quality')}
                  className="p-2.5 rounded-lg border border-amber-200 bg-amber-50/40 hover:bg-amber-50 text-xs cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-slate-900 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      {alert.title}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.2 bg-amber-100 text-amber-800 rounded font-bold">
                      {alert.tag}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-snug">{alert.description}</p>
                </div>
              ))
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 mt-2">
            <button
              onClick={() => navigate('/quality')}
              className="w-full py-1.5 text-xs text-center font-medium bg-amber-50 hover:bg-amber-100 text-amber-800 rounded border border-amber-200 transition-colors"
            >
              Inspect Quality Holds & Disposition &rarr;
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
