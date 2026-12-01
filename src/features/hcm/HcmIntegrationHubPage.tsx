import React, { useState } from 'react';
import {
  Network,
  Users,
  Building2,
  DollarSign,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
  Layers,
  ShoppingBag,
  Factory,
  Truck,
  FileText,
  BadgeAlert,
  Search,
  ExternalLink,
  Info,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { StatusBadge } from '../../components/shared/StatusBadge';

export const HcmIntegrationHubPage: React.FC = () => {
  const { allUsers, currentUser, stockMovements, companySettings } = useErp();
  const [activeTab, setActiveTab] = useState<'architecture' | 'roster' | 'departments' | 'principles'>('architecture');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState('ALL');

  // Filtered operators / personnel from HCM
  const filteredUsers = allUsers.filter((user) => {
    const matchesDept = selectedDeptFilter === 'ALL' || user.department === selectedDeptFilter;
    const matchesSearch =
      user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.role.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.department.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesDept && matchesSearch;
  });

  const departments = [
    { code: 'DEPT-PROD', name: 'Production & Manufacturing', head: 'Liam Chen', costCenter: 'CC-4010', activeShifts: 3, headcount: 18 },
    { code: 'DEPT-WH', name: 'Warehouse & Logistics', head: 'Marcus Vance', costCenter: 'CC-3020', activeShifts: 2, headcount: 12 },
    { code: 'DEPT-QC', name: 'Quality Assurance & QC', head: 'Dr. Elena Rostova', costCenter: 'CC-5030', activeShifts: 2, headcount: 6 },
    { code: 'DEPT-ENG', name: 'Maintenance & Engineering', head: 'Jack Higgins', costCenter: 'CC-6040', activeShifts: 1, headcount: 5 },
    { code: 'DEPT-MGMT', name: 'Executive Operations & HR', head: 'Claire Stanfield', costCenter: 'CC-1010', activeShifts: 1, headcount: 4 },
  ];

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white p-6 rounded-xl shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/30 text-blue-200 border border-blue-400/30">
                Smart Lab Solutions Context
              </span>
              <span className="text-xs text-blue-300">Enterprise Systems Architecture</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              HCM &amp; Business Systems Integration Hub
            </h1>
            <p className="text-sm text-blue-200 mt-1 max-w-3xl leading-relaxed">
              Relationship between the existing Smart Lab Solutions Human Capital Management (HCM) &amp; Payroll system, 
              the soap factory inventory operations, and wider business workflows (Purchasing, Production, Dispatch).
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 bg-white/10 p-2.5 rounded-lg border border-white/10 text-xs">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <div className="font-semibold text-white">HCM &amp; Payroll Operational</div>
              <div className="text-blue-200 text-[11px]">Operator Roster &amp; Shifts Linked</div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('architecture')}
          className={`pb-2.5 px-3.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'architecture'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Network className="w-3.5 h-3.5" />
          System Relationship Diagram (Section 5.1)
        </button>
        <button
          onClick={() => setActiveTab('roster')}
          className={`pb-2.5 px-3.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'roster'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          HCM Personnel &amp; Operator Roster ({allUsers.length})
        </button>
        <button
          onClick={() => setActiveTab('departments')}
          className={`pb-2.5 px-3.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'departments'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          Department Cost Centers ({departments.length})
        </button>
        <button
          onClick={() => setActiveTab('principles')}
          className={`pb-2.5 px-3.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'principles'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Info className="w-3.5 h-3.5" />
          Integration Principles &amp; Governance (Section 5.2)
        </button>
      </div>

      {/* TAB 1: ARCHITECTURE DIAGRAM */}
      {activeTab === 'architecture' && (
        <div className="space-y-6">
          {/* Visual Architecture Map matching Proposal Diagram */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Soap Factory ERP &amp; Inventory Architecture
                </h3>
                <p className="text-xs text-slate-500">
                  Data flow between master data, transactional inventory ledger, existing HCM/Payroll, and business execution.
                </p>
              </div>
              <span className="text-[11px] font-mono px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                Status: Active &amp; Operational
              </span>
            </div>

            {/* Architecture Blocks Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Box 1: Existing HCM */}
              <div className="bg-purple-50/70 border border-purple-200 rounded-lg p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-xs text-purple-900">
                    <Users className="w-4 h-4 text-purple-700" />
                    Existing Business System: HCM &amp; Payroll
                  </div>
                  <span className="text-[10px] bg-purple-200 text-purple-800 px-1.5 py-0.5 rounded font-semibold">
                    Pre-Implemented
                  </span>
                </div>
                <p className="text-xs text-purple-800 leading-relaxed">
                  Implemented by Smart Lab Solutions. Manages employee profiles, active shift rosters, 
                  and payroll records. Supplies operator authentication and department cost codes to inventory transactions.
                </p>
                <div className="pt-2 border-t border-purple-200/60 flex items-center justify-between text-[11px] text-purple-900">
                  <span>Integration Status:</span>
                  <span className="font-semibold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Synchronized
                  </span>
                </div>
              </div>

              {/* Box 2: Factory Inventory Core */}
              <div className="bg-blue-50/70 border-2 border-blue-400 rounded-lg p-4 space-y-2.5 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-xs text-blue-900">
                    <Layers className="w-4 h-4 text-blue-700" />
                    Factory Inventory Core
                  </div>
                  <span className="text-[10px] bg-blue-600 text-white px-1.5 py-0.5 rounded font-semibold">
                    Operational Core
                  </span>
                </div>
                <p className="text-xs text-blue-800 leading-relaxed">
                  Centralized inventory records, multi-status stock balances (7 statuses), Goods Receiving with QC quarantine hold, 
                  warehouse transfers, cycle count reconciliations, and movement ledger.
                </p>
                <div className="pt-2 border-t border-blue-200 flex items-center justify-between text-[11px] text-blue-900">
                  <span>Transactions Logged:</span>
                  <span className="font-semibold font-mono">{stockMovements.length} ledger postings</span>
                </div>
              </div>

              {/* Box 3: Related Business Operations */}
              <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-xs text-amber-900">
                    <Factory className="w-4 h-4 text-amber-700" />
                    Manufacturing &amp; Supply Chain Engine
                  </div>
                  <span className="text-[10px] bg-amber-200 text-amber-800 px-1.5 py-0.5 rounded font-semibold">
                    Verified Active
                  </span>
                </div>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Formula scaling, batch explosion, material reservation, production issuance, finished goods receipt, 
                  purchasing references, and dispatch allocation.
                </p>
                <div className="pt-2 border-t border-amber-200/60 flex items-center justify-between text-[11px] text-amber-900">
                  <span>Engine Integrity:</span>
                  <span className="font-semibold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> 8/8 Tests Passing
                  </span>
                </div>
              </div>
            </div>

            {/* Relationship Table from Section 5.1 */}
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-xs text-left border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">System Component</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Operational Responsibility</th>
                    <th className="py-2.5 px-3">Interface with Inventory</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-600">
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">Human Capital Management (HCM)</td>
                    <td className="py-2.5 px-3"><span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 font-medium">Existing 3P/1P</span></td>
                    <td className="py-2.5 px-3">Employee master, shifts, authorizations, job designations</td>
                    <td className="py-2.5 px-3 font-medium text-slate-800">Operator lookup for all stock movements &amp; sign-offs</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">Payroll System</td>
                    <td className="py-2.5 px-3"><span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 font-medium">Existing 3P/1P</span></td>
                    <td className="py-2.5 px-3">Wage processing, shift allowances, labor time allocation</td>
                    <td className="py-2.5 px-3 font-medium text-slate-800">Department cost center allocation for labor overheads</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">Inventory Item Master</td>
                    <td className="py-2.5 px-3"><span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">Active</span></td>
                    <td className="py-2.5 px-3">Classifies raw chemicals, packaging, WIP, finished soap, consumables</td>
                    <td className="py-2.5 px-3 font-medium text-slate-800">Canonical reference for all stock movements and batch attributes</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">Warehouses and Locations</td>
                    <td className="py-2.5 px-3"><span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">Active</span></td>
                    <td className="py-2.5 px-3">Silos, tanks, dry racks, packaging bays, quarantine hold areas</td>
                    <td className="py-2.5 px-3 font-medium text-slate-800">Determines physical vs restricted zones and stock availability</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">Goods Receiving</td>
                    <td className="py-2.5 px-3"><span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">Active</span></td>
                    <td className="py-2.5 px-3">Records incoming chemicals/packaging with PO, supplier, lot &amp; UOM</td>
                    <td className="py-2.5 px-3 font-medium text-slate-800">Creates immutable goods_receipt movements &amp; quarantine holds</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">Stock Movement Ledger</td>
                    <td className="py-2.5 px-3"><span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">Active</span></td>
                    <td className="py-2.5 px-3">Immutable transaction history for receipts, issues, transfers, returns</td>
                    <td className="py-2.5 px-3 font-medium text-slate-800">Single source of truth for stock quantities and valuation</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">Production Issues &amp; FG Receipts</td>
                    <td className="py-2.5 px-3"><span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">Active</span></td>
                    <td className="py-2.5 px-3">Issuing raw chemicals to work orders, returning unused, receiving FG</td>
                    <td className="py-2.5 px-3 font-medium text-slate-800">Updates net consumed quantities and finished goods stock balances</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">Purchasing &amp; Procurement</td>
                    <td className="py-2.5 px-3"><span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">Related Workflow</span></td>
                    <td className="py-2.5 px-3">Vendor management, purchase orders, delivery scheduling</td>
                    <td className="py-2.5 px-3 font-medium text-slate-800">Provides PO references and delivery quantities to Goods Receiving</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">Sales and Dispatch</td>
                    <td className="py-2.5 px-3"><span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">Related Workflow</span></td>
                    <td className="py-2.5 px-3">Customer orders, delivery notes, shipping tracking</td>
                    <td className="py-2.5 px-3 font-medium text-slate-800">Deducts finished soap balances upon verified dispatch</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: HCM PERSONNEL & OPERATOR ROSTER */}
      {activeTab === 'roster' && (
        <div className="space-y-4">
          <div className="bg-white p-3.5 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500 font-medium mr-1">Department:</span>
              {['ALL', 'Operations', 'Quality Assurance', 'Production Planning', 'Finance & Costing'].map((dept) => (
                <button
                  key={dept}
                  onClick={() => setSelectedDeptFilter(dept)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                    selectedDeptFilter === dept
                      ? 'bg-blue-600 text-white font-semibold shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {dept === 'ALL' ? 'All Personnel' : dept}
                </button>
              ))}
            </div>

            <div className="relative min-w-[240px] flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search operator, email, role..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-hidden focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Employee / Operator</th>
                  <th className="py-2.5 px-3">HCM Role</th>
                  <th className="py-2.5 px-3">Department</th>
                  <th className="py-2.5 px-3">Assigned Site</th>
                  <th className="py-2.5 px-3">Inventory Authority</th>
                  <th className="py-2.5 px-3 text-right">Approval Limit</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{user.name}</div>
                      <div className="text-[11px] font-mono text-slate-400">{user.email}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="capitalize text-slate-800 font-medium">
                        {user.role.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">{user.department}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">{user.factoryId}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                        {user.moduleAccess?.inventory || 'viewer'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-medium">
                      {(user.role === 'factory_manager' ? 1000000 : user.role === 'supervisor' ? 150000 : 50000).toLocaleString()} br
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={user.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: DEPARTMENTS & COST CENTERS */}
      {activeTab === 'departments' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {departments.map((dept) => (
            <div key={dept.code} className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                  {dept.code}
                </span>
                <span className="text-xs font-mono text-slate-500">{dept.costCenter}</span>
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">{dept.name}</h4>
                <div className="text-xs text-slate-500 mt-1">Department Head: <span className="font-semibold text-slate-700">{dept.head}</span></div>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                <div className="bg-slate-50 p-2 rounded">
                  <span className="text-slate-400 block text-[10px]">Active Shifts</span>
                  <span className="font-bold text-slate-800">{dept.activeShifts} Shifts / 24h</span>
                </div>
                <div className="bg-slate-50 p-2 rounded">
                  <span className="text-slate-400 block text-[10px]">Headcount</span>
                  <span className="font-bold text-slate-800">{dept.headcount} Employees</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: INTEGRATION PRINCIPLES */}
      {activeTab === 'principles' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-4">
          <h3 className="text-sm font-bold text-slate-900">
            Section 5.2 — Integration Principles &amp; Governance
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            The integration design is grounded on confirmed soap factory business requirements and the technical capabilities of existing systems.
          </p>

          <div className="space-y-3 pt-2">
            {[
              {
                title: 'Consistent Inventory Transaction Records',
                desc: 'The inventory module maintains an immutable, chronological movement ledger. Every stock addition or deduction retains its source document (PO, WO, GRN, TRF, ADJ) and signatory actor.',
              },
              {
                title: 'Operational Independence of Existing HCM/Payroll',
                desc: 'Smart Lab Solutions previously deployed the HCM and payroll solution. That environment remains fully operational. Inventory operations reference employee and department records without requiring modifications to payroll logic.',
              },
              {
                title: 'Direct Purchasing & Production Flow',
                desc: 'Purchasing, production, and sales/dispatch references are directly connected to inventory transactions: goods receipt notes link to purchase orders; material issues and finished goods receipts link to production work orders.',
              },
              {
                title: 'Duplicate Submission & Integrity Protection',
                desc: 'Transactions enforce strict idempotency and validation. Duplicate goods receipt or issuance submissions are rejected to prevent phantom stock movements.',
              },
              {
                title: 'Modular ERP Enhancement',
                desc: 'Wider business capabilities (advanced recipe formulation, shop floor execution kiosk, sales distribution) remain integrated with the core inventory baseline.',
              },
            ].map((principle, idx) => (
              <div key={idx} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 flex gap-3">
                <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                  {idx + 1}
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">{principle.title}</h4>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{principle.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
