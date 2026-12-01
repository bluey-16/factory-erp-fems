import React, { useState } from 'react';
import {
  History,
  ShieldCheck,
  Search,
  Download,
  Filter,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { ExportModal } from '../../components/shared/ExportModal';

export const AuditTrailPage: React.FC = () => {
  const { auditLog } = useErp();
  const [filterModule, setFilterModule] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [exportOpen, setExportOpen] = useState(false);

  const filteredLogs = auditLog.filter((log) => {
    const matchesModule = filterModule === 'ALL' || log.module === filterModule;
    const matchesSearch =
      log.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.userName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (log.entityCode || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesModule && matchesSearch;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Immutable System Audit Trail
            </h1>
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 flex items-center gap-1">
              <Lock className="w-3 h-3" /> WORM Protected
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Tamper-evident business transaction logging, before/after changes, and actor accountability
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setExportOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 flex items-center gap-1.5 shadow-2xs"
          >
            <Download className="w-3.5 h-3.5" /> Export Audit Log
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs">
          <span className="text-slate-500 font-medium">Filter by Module:</span>
          <select
            value={filterModule}
            onChange={(e) => setFilterModule(e.target.value)}
            className="border border-slate-300 rounded px-2 py-1 bg-white text-slate-800 font-medium"
          >
            <option value="ALL">All Modules</option>
            <option value="Production Execution">Production Execution</option>
            <option value="Production Planning">Production Planning</option>
            <option value="Quality Management">Quality Management</option>
            <option value="Inventory Ledger">Inventory Ledger</option>
            <option value="Warehouse Management">Warehouse Management</option>
            <option value="Procurement">Procurement</option>
          </select>
        </div>

        <div className="relative min-w-[260px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search actor, entity code, summary..."
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-hidden"
          />
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden text-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="py-2.5 px-3">Timestamp (UTC)</th>
                <th className="py-2.5 px-3">Actor & Role</th>
                <th className="py-2.5 px-3">Module</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Entity Target</th>
                <th className="py-2.5 px-3">Summary Description</th>
                <th className="py-2.5 px-3 text-right">IP Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-mono text-slate-500 text-[11px]">
                    {log.timestamp.replace('T', ' ').slice(0, 19)}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-slate-900">{log.userName}</div>
                    <div className="text-[10px] text-slate-400 capitalize">
                      {log.role.replace(/_/g, ' ')}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 font-medium">{log.module}</td>
                  <td className="py-2.5 px-3 uppercase font-mono text-[10px] font-bold text-blue-700">
                    {log.action}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-700">
                    {log.entityCode || log.entityId}
                  </td>
                  <td className="py-2.5 px-3 text-slate-800 leading-snug max-w-md">
                    {log.summary}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-400 text-[11px]">
                    {log.ipAddress}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Immutable System Audit Trail"
        data={filteredLogs}
        filename="audit_trail_export"
      />
    </div>
  );
};
