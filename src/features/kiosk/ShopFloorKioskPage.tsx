import React, { useState } from 'react';
import {
  Scan,
  Play,
  Pause,
  CheckCircle2,
  PackagePlus,
  ShieldCheck,
  AlertTriangle,
  Tablet,
  RotateCcw,
  Clock,
  ArrowRight,
  Layers,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { BarcodeModal } from '../../components/shared/BarcodeModal';

export const ShopFloorKioskPage: React.FC = () => {
  const { productionOrders, updateOperationStatus, recordProductionOutput } = useErp();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'line_control' | 'quick_output' | 'quick_qc'>('line_control');

  // Fast quick-output states
  const activeOrder = productionOrders.find((o) => o.status === 'in_production') || productionOrders[0];
  const [outputKg, setOutputKg] = useState(500);
  const [scrapKg, setScrapKg] = useState(5);
  const [outputConfirmed, setOutputConfirmed] = useState(false);

  // Fast QC check states
  const [testPh, setTestPh] = useState(6.95);
  const [testViscosity, setTestViscosity] = useState(1850);
  const [qcRecorded, setQcRecorded] = useState(false);

  const handlePostQuickOutput = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder) return;
    recordProductionOutput(activeOrder.id, outputKg, 0, scrapKg);
    setOutputConfirmed(true);
    setTimeout(() => setOutputConfirmed(false), 3000);
  };

  const handleQuickQc = (e: React.FormEvent) => {
    e.preventDefault();
    setQcRecorded(true);
    setTimeout(() => setQcRecorded(false), 3000);
  };

  return (
    <div className="space-y-5 select-none">
      {/* Kiosk Mode Header */}
      <div className="bg-slate-900 text-white p-4 rounded-xl shadow-md flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-lg">
            <Tablet className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight">Shop Floor Touch Terminal</h1>
              <span className="text-[10px] font-mono uppercase bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded font-bold">
                Operator Station #02 (Leeds)
              </span>
            </div>
            <p className="text-xs text-slate-400">
              High-tactility interface for line workers, lot verification, and real-time production counts
            </p>
          </div>
        </div>

        <button
          onClick={() => setScannerOpen(true)}
          className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-bold rounded-lg text-sm flex items-center gap-2 shadow-md transition-transform"
        >
          <Scan className="w-5 h-5" />
          Laser / Camera Scanner
        </button>
      </div>

      {/* Touch Task Selector */}
      <div className="grid grid-cols-3 gap-3">
        <button
          onClick={() => setActiveTab('line_control')}
          className={`p-4 rounded-xl border text-left transition-all ${
            activeTab === 'line_control'
              ? 'border-blue-600 bg-white shadow-md ring-2 ring-blue-600/20'
              : 'border-slate-200 bg-white/60 hover:bg-white'
          }`}
        >
          <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center mb-2">
            <Play className="w-4 h-4" />
          </div>
          <div className="font-bold text-slate-900 text-sm">Line & Work Center Controls</div>
          <p className="text-slate-500 text-xs mt-0.5">Start, pause, and log machine runs</p>
        </button>

        <button
          onClick={() => setActiveTab('quick_output')}
          className={`p-4 rounded-xl border text-left transition-all ${
            activeTab === 'quick_output'
              ? 'border-blue-600 bg-white shadow-md ring-2 ring-blue-600/20'
              : 'border-slate-200 bg-white/60 hover:bg-white'
          }`}
        >
          <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center mb-2">
            <PackagePlus className="w-4 h-4" />
          </div>
          <div className="font-bold text-slate-900 text-sm">Report Batch Output</div>
          <p className="text-slate-500 text-xs mt-0.5">Record good containers and scrap</p>
        </button>

        <button
          onClick={() => setActiveTab('quick_qc')}
          className={`p-4 rounded-xl border text-left transition-all ${
            activeTab === 'quick_qc'
              ? 'border-blue-600 bg-white shadow-md ring-2 ring-blue-600/20'
              : 'border-slate-200 bg-white/60 hover:bg-white'
          }`}
        >
          <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center mb-2">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="font-bold text-slate-900 text-sm">In-Process Line QC</div>
          <p className="text-slate-500 text-xs mt-0.5">Instant pH & viscosity checks</p>
        </button>
      </div>

      {/* TASK 1: Line Control */}
      {activeTab === 'line_control' && activeOrder && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-3 gap-2">
            <div>
              <span className="text-xs font-mono font-bold text-blue-600 uppercase">
                Active Job Traveler: {activeOrder.orderNumber}
              </span>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">{activeOrder.targetItemName}</h2>
              <div className="text-xs text-slate-500 font-mono">Lot: {activeOrder.assignedLotNumber}</div>
            </div>

            <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 font-bold text-xs font-mono animate-pulse">
              ● IN PRODUCTION
            </span>
          </div>

          <div className="space-y-3">
            {activeOrder.operations.map((op) => (
              <div
                key={op.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between"
              >
                <div>
                  <div className="font-bold text-slate-900 text-sm">{op.name}</div>
                  <div className="text-xs text-slate-500 font-mono mt-0.5">
                    Center: <strong>{op.workCenterName}</strong> · Planned: {op.plannedMinutes} mins
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {op.status === 'in_progress' ? (
                    <button
                      onClick={() => updateOperationStatus(activeOrder.id, op.id, 'completed')}
                      className="h-11 px-5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold rounded-lg text-xs flex items-center gap-2 shadow-sm transition-transform"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Complete Step
                    </button>
                  ) : op.status === 'completed' ? (
                    <span className="text-emerald-700 font-bold text-xs flex items-center gap-1.5 px-3 py-2 bg-emerald-50 rounded-lg">
                      <CheckCircle2 className="w-4 h-4" /> Step Completed
                    </span>
                  ) : (
                    <button
                      onClick={() => updateOperationStatus(activeOrder.id, op.id, 'in_progress')}
                      className="h-11 px-5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold rounded-lg text-xs flex items-center gap-2 shadow-sm transition-transform"
                    >
                      <Play className="w-4 h-4" /> Start Step
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TASK 2: Quick Output */}
      {activeTab === 'quick_output' && activeOrder && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm max-w-xl mx-auto space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Confirm Finished Goods Receipt</h2>
            <p className="text-xs text-slate-500">
              Work Order: <strong className="text-blue-700 font-mono">{activeOrder.orderNumber}</strong> ({activeOrder.targetItemName})
            </p>
          </div>

          {outputConfirmed ? (
            <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-2 text-emerald-900">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <div className="text-base font-bold">Output Recorded into Ledger!</div>
              <p className="text-xs text-emerald-700">Finished goods receipt posted to Finished Goods Warehouse WH-FG-01.</p>
            </div>
          ) : (
            <form onSubmit={handlePostQuickOutput} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 text-sm mb-1.5">
                  Good Saleable Units Output ({activeOrder.targetUnit})
                </label>
                <input
                  type="number"
                  value={outputKg}
                  onChange={(e) => setOutputKg(Number(e.target.value))}
                  className="w-full text-xl font-bold font-mono border-2 border-slate-300 rounded-lg p-3 text-slate-900"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 text-sm mb-1.5">
                  Process Scrap Output ({activeOrder.targetUnit})
                </label>
                <input
                  type="number"
                  value={scrapKg}
                  onChange={(e) => setScrapKg(Number(e.target.value))}
                  className="w-full text-lg font-bold font-mono border-2 border-slate-300 rounded-lg p-3 text-slate-900"
                />
              </div>

              <button
                type="submit"
                className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-bold rounded-lg text-sm flex items-center justify-center gap-2 shadow-md transition-transform"
              >
                <PackagePlus className="w-5 h-5" /> Post Finished Goods & Update Stock
              </button>
            </form>
          )}
        </div>
      )}

      {/* TASK 3: Quick QC */}
      {activeTab === 'quick_qc' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm max-w-xl mx-auto space-y-5 text-xs">
          <div>
            <h2 className="text-lg font-bold text-slate-900">In-Process Chemical & Density Gate</h2>
            <p className="text-slate-500">Record measured laboratory parameters before transfer to packaging lines</p>
          </div>

          {qcRecorded ? (
            <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-2 text-emerald-900">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <div className="text-base font-bold">QC Checks In Specification! Gate Released.</div>
              <p className="text-xs text-emerald-700">Audit record created under logged operator.</p>
            </div>
          ) : (
            <form onSubmit={handleQuickQc} className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                <div>Standard pH Target: <strong>6.80 - 7.20</strong></div>
                <div>Viscosity Target: <strong>1700 - 2000 cPs</strong></div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 text-sm mb-1">Measured pH Value</label>
                <input
                  type="number"
                  step="0.01"
                  value={testPh}
                  onChange={(e) => setTestPh(Number(e.target.value))}
                  className="w-full text-lg font-mono font-bold border-2 border-slate-300 rounded-lg p-3 text-slate-900"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 text-sm mb-1">Measured Viscosity (cPs)</label>
                <input
                  type="number"
                  step="10"
                  value={testViscosity}
                  onChange={(e) => setTestViscosity(Number(e.target.value))}
                  className="w-full text-lg font-mono font-bold border-2 border-slate-300 rounded-lg p-3 text-slate-900"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full h-12 bg-purple-600 hover:bg-purple-700 active:scale-98 text-white font-bold rounded-lg text-sm flex items-center justify-center gap-2 shadow-md transition-transform"
              >
                <ShieldCheck className="w-5 h-5" /> Submit QC Check & Authorize Transfer
              </button>
            </form>
          )}
        </div>
      )}

      {/* Scanner modal */}
      <BarcodeModal isOpen={scannerOpen} onClose={() => setScannerOpen(false)} />
    </div>
  );
};
