import React, { useState } from 'react';
import {
  Settings,
  Building2,
  Hash,
  Scale,
  Server,
  Database,
  Code2,
  CheckCircle2,
  ShieldCheck,
  FileCode,
  Download,
  Edit2,
  Save,
  X,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { INITIAL_FACTORIES } from '../../data/initialData';
import { DocumentNumberingSequence } from '../../types/erp';

export const SettingsPage: React.FC = () => {
  const {
    companySettings,
    numberingSequences,
    updateCompanySettings,
    updateNumberingSequence,
  } = useErp();

  const [activeTab, setActiveTab] = useState<'company' | 'numbering' | 'backend_contract'>('company');

  // Edit Company State
  const [isEditingCompany, setIsEditingCompany] = useState(false);
  const [compName, setCompName] = useState(companySettings.companyName);
  const [compPlant, setCompPlant] = useState(companySettings.plantName);
  const [compAddress, setCompAddress] = useState(companySettings.address);
  const [compCurrency, setCompCurrency] = useState(companySettings.currency);
  const [compTax, setCompTax] = useState(companySettings.taxNumber);
  const [compCosting, setCompCosting] = useState(companySettings.costingMethod);
  const [autoQC, setAutoQC] = useState(companySettings.autoQuarantineOnQCFail);
  const [strictRes, setStrictRes] = useState(companySettings.strictReservationBeforeIssue);

  // Edit Sequence Modal State
  const [editingSeq, setEditingSeq] = useState<DocumentNumberingSequence | null>(null);
  const [seqPrefix, setSeqPrefix] = useState('');
  const [seqNextNumber, setSeqNextNumber] = useState(1);

  const handleSaveCompany = (e: React.FormEvent) => {
    e.preventDefault();
    updateCompanySettings({
      companyName: compName,
      plantName: compPlant,
      address: compAddress,
      currency: compCurrency,
      taxNumber: compTax,
      costingMethod: compCosting as any,
      autoQuarantineOnQCFail: autoQC,
      strictReservationBeforeIssue: strictRes,
    });
    setIsEditingCompany(false);
  };

  const handleOpenEditSeq = (seq: DocumentNumberingSequence) => {
    setEditingSeq(seq);
    setSeqPrefix(seq.prefix);
    setSeqNextNumber(seq.nextNumber);
  };

  const handleSaveSeq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSeq) return;
    updateNumberingSequence(editingSeq.module, seqPrefix, seqNextNumber);
    setEditingSeq(null);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Administration & System Configuration
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Enterprise company profile, numbering series, units of measure, and backend API integration readiness
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'company' && !isEditingCompany && (
            <button
              onClick={() => setIsEditingCompany(true)}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1.5 shadow-2xs"
            >
              <Edit2 className="w-3.5 h-3.5" /> Edit Profile & Policies
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2">
        <button
          onClick={() => setActiveTab('company')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'company'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          Company & Plant Profile
        </button>
        <button
          onClick={() => setActiveTab('numbering')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'numbering'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Hash className="w-3.5 h-3.5" />
          Document Numbering Rules ({numberingSequences.length})
        </button>
        <button
          onClick={() => setActiveTab('backend_contract')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'backend_contract'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Server className="w-3.5 h-3.5" />
          PostgreSQL Architecture & Contracts
        </button>
      </div>

      {/* TAB 1: Company Profile */}
      {activeTab === 'company' && (
        <div className="space-y-4 text-xs">
          {!isEditingCompany ? (
            <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-slate-900 text-sm">Enterprise Profile & Operating Rules</h3>
                <span className="text-[11px] px-2 py-0.5 rounded font-mono font-bold bg-blue-50 text-blue-700">
                  {companySettings.plantCode} ACTIVE
                </span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 p-3 rounded border border-slate-200">
                <div>
                  <span className="text-slate-500">Legal Company Name:</span>
                  <div className="font-bold text-slate-900">{companySettings.companyName}</div>
                </div>
                <div>
                  <span className="text-slate-500">Primary Plant:</span>
                  <div className="font-semibold text-slate-900">{companySettings.plantName}</div>
                </div>
                <div>
                  <span className="text-slate-500">Operating Currency:</span>
                  <div className="font-mono font-bold text-blue-700">{companySettings.currency} (br)</div>
                </div>
                <div>
                  <span className="text-slate-500">Costing Method:</span>
                  <div className="font-semibold text-slate-900 capitalize">
                    {companySettings.costingMethod} Standard Absorption
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Tax Registration:</span>
                  <div className="font-mono text-slate-800">{companySettings.taxNumber}</div>
                </div>
                <div>
                  <span className="text-slate-500">Barcode Format:</span>
                  <div className="font-mono text-slate-800">{companySettings.barcodeFormat}</div>
                </div>
                <div>
                  <span className="text-slate-500">Auto-Quarantine on QC Fail:</span>
                  <div className="font-semibold text-emerald-700">
                    {companySettings.autoQuarantineOnQCFail ? 'Enforced (Immediate Hold)' : 'Disabled'}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Material Reservation:</span>
                  <div className="font-semibold text-blue-700">
                    {companySettings.strictReservationBeforeIssue ? 'Strict Allocation Required' : 'Open Issuance'}
                  </div>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded border border-slate-200 text-slate-700">
                <span className="text-slate-500 block">Registered Physical Address:</span>
                <span className="font-medium text-slate-900">{companySettings.address}</span>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs space-y-4">
              <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                <h3 className="font-bold text-slate-900 text-sm">Edit Enterprise Settings & Policies</h3>
                <button
                  type="button"
                  onClick={() => setIsEditingCompany(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveCompany} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Company Name</label>
                    <input
                      type="text"
                      value={compName}
                      onChange={(e) => setCompName(e.target.value)}
                      className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Primary Plant Name</label>
                    <input
                      type="text"
                      value={compPlant}
                      onChange={(e) => setCompPlant(e.target.value)}
                      className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Plant Address</label>
                  <input
                    type="text"
                    value={compAddress}
                    onChange={(e) => setCompAddress(e.target.value)}
                    className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Currency</label>
                    <input
                      type="text"
                      value={compCurrency}
                      onChange={(e) => setCompCurrency(e.target.value)}
                      className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Tax / VAT ID</label>
                    <input
                      type="text"
                      value={compTax}
                      onChange={(e) => setCompTax(e.target.value)}
                      className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Costing Methodology</label>
                    <select
                      value={compCosting}
                      onChange={(e) => setCompCosting(e.target.value as any)}
                      className="w-full border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:border-blue-600 bg-white"
                    >
                      <option value="standard">Standard Absorption</option>
                      <option value="fifo">FIFO Layering</option>
                      <option value="weighted_average">Weighted Average</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={autoQC}
                      onChange={(e) => setAutoQC(e.target.checked)}
                      className="rounded text-blue-600"
                    />
                    Automatic Quarantine Lock on QC Test Failures
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={strictRes}
                      onChange={(e) => setStrictRes(e.target.checked)}
                      className="rounded text-blue-600"
                    />
                    Enforce Material Reservation before Shop-Floor Issuance
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setIsEditingCompany(false)}
                    className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded hover:bg-slate-100 font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold flex items-center gap-1.5 shadow-2xs"
                  >
                    <Save className="w-3.5 h-3.5" /> Save Configuration
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Factories Directory */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs space-y-3">
            <h3 className="font-bold text-slate-900 text-sm">Operating Plants & Sites Directory</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {INITIAL_FACTORIES.map((fac) => (
                <div key={fac.id} className="p-3 border border-slate-200 rounded-lg bg-slate-50 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-900">{fac.name}</span>
                    <span className="font-mono text-[10px] text-blue-600 font-bold">{fac.code}</span>
                  </div>
                  <div className="text-slate-600 text-[11px]">{fac.address}</div>
                  <div className="text-slate-500 font-mono text-[11px] pt-1">
                    Active Lines: <strong>{fac.activeLines}</strong> · Shifts: <strong>{fac.shiftCount}</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Numbering Rules */}
      {activeTab === 'numbering' && (
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden text-xs">
          <div className="p-3 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
            <span className="font-semibold text-slate-800">
              Active Document Series & Auto-Numbering Sequences
            </span>
          </div>

          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="py-2.5 px-3">Module Domain</th>
                <th className="py-2.5 px-3">Series Prefix</th>
                <th className="py-2.5 px-3 font-mono text-center">Next Sequence #</th>
                <th className="py-2.5 px-3">Example Document ID</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {numberingSequences.map((seq, idx) => (
                <tr key={idx} className="hover:bg-slate-50 transition-colors">
                  <td className="py-2.5 px-3 font-medium text-slate-900">{seq.module}</td>
                  <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{seq.prefix}</td>
                  <td className="py-2.5 px-3 font-mono text-center font-semibold text-slate-800">
                    {seq.nextNumber}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-600">{seq.example}</td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={() => handleOpenEditSeq(seq)}
                      className="px-2 py-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded flex items-center gap-1 ml-auto"
                    >
                      <Edit2 className="w-3 h-3" /> Edit Series
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: Architecture Contract */}
      {activeTab === 'backend_contract' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
            <Database className="w-4 h-4 text-blue-600" />
            Backend Architectural Contracts & Security Constraints
          </div>

          <div className="space-y-3 text-slate-700 leading-relaxed">
            <div className="p-3 bg-slate-50 rounded border border-slate-200">
              <strong className="text-slate-900 block mb-1">Authoritative Double-Entry Ledger</strong>
              Physical balances are mathematically derived views. All inventory mutations must post corresponding
              <code>StockMovement</code> records specifying movementType, quantity, unit, actor, and reference document.
            </div>

            <div className="p-3 bg-slate-50 rounded border border-slate-200">
              <strong className="text-slate-900 block mb-1">Locking & Version Isolation</strong>
              Work orders freeze the formula version at creation. Modifications to formula revisions never retroactively
              affect existing production runs or closed batch travelers.
            </div>

            <div className="p-3 bg-slate-50 rounded border border-slate-200">
              <strong className="text-slate-900 block mb-1">Audit Trail & Immutability</strong>
              All create, update, delete, approve, and status_change operations are logged into the audit ledger with user ID,
              timestamp, and operation summary.
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Edit Numbering Sequence */}
      {editingSeq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-sm p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Configure Series: {editingSeq.module}
              </h3>
              <button onClick={() => setEditingSeq(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSeq} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Prefix Pattern</label>
                <input
                  type="text"
                  value={seqPrefix}
                  onChange={(e) => setSeqPrefix(e.target.value)}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 font-mono"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Next Number</label>
                <input
                  type="number"
                  min="1"
                  value={seqNextNumber}
                  onChange={(e) => setSeqNextNumber(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 font-mono"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingSeq(null)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold"
                >
                  Save Series
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
