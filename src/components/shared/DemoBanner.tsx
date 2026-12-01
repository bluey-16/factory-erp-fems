import React from 'react';
import { AlertCircle, RotateCcw, ShieldCheck, Database } from 'lucide-react';
import { useErp } from '../../context/ErpContext';

export const DemoBanner: React.FC = () => {
  const { resetAllDemoData, currentUser } = useErp();

  return (
    <div className="bg-slate-900 text-slate-300 text-xs px-4 py-2 flex flex-wrap items-center justify-between border-b border-slate-800 shrink-0">
      <div className="flex items-center gap-3">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-100">
          <Database className="w-3.5 h-3.5 text-blue-400" />
          FEMS v1.0 Demonstration Mode
        </span>
        <span className="hidden sm:inline text-slate-500">|</span>
        <span className="text-slate-400 hidden md:inline">
          Company: <strong className="text-slate-200">Aster Manufacturing Group</strong> (In-Memory Reactive Ledger Active)
        </span>
      </div>

      <div className="flex items-center gap-3 mt-1 sm:mt-0">
        <span className="text-slate-400 text-xs hidden lg:inline">
          Active Role: <strong className="text-blue-300 capitalize">{currentUser.role.replace(/_/g, ' ')}</strong>
        </span>
        <button
          onClick={resetAllDemoData}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors border border-slate-700"
          title="Restore baseline demo records"
        >
          <RotateCcw className="w-3 h-3 text-slate-400" />
          Reset Demo Data
        </button>
      </div>
    </div>
  );
};
