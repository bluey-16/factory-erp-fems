import React from 'react';

interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
}

const STATUS_CONFIG: Record<string, { label: string; bg: string; text: string; dot: string }> = {
  // Production & Workflow
  draft: { label: 'Draft', bg: 'bg-slate-100', text: 'text-slate-700', dot: 'bg-slate-400' },
  planned: { label: 'Planned', bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  under_review: { label: 'Under Review', bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  pending_approval: { label: 'Pending Approval', bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  approved: { label: 'Approved', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  released: { label: 'Released', bg: 'bg-indigo-50', text: 'text-indigo-700', dot: 'bg-indigo-500' },
  in_production: { label: 'In Production', bg: 'bg-sky-50', text: 'text-sky-700', dot: 'bg-sky-500 animate-pulse' },
  in_progress: { label: 'In Progress', bg: 'bg-sky-50', text: 'text-sky-700', dot: 'bg-sky-500 animate-pulse' },
  paused: { label: 'Paused', bg: 'bg-amber-50', text: 'text-amber-800', dot: 'bg-amber-600' },
  completed: { label: 'Completed', bg: 'bg-emerald-50', text: 'text-emerald-800', dot: 'bg-emerald-600' },
  closed: { label: 'Closed', bg: 'bg-slate-100', text: 'text-slate-600', dot: 'bg-slate-400' },
  cancelled: { label: 'Cancelled', bg: 'bg-rose-50', text: 'text-rose-700', dot: 'bg-rose-500' },

  // Stock & Inventory
  usable: { label: 'Usable', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  quarantined: { label: 'Quarantined', bg: 'bg-amber-100', text: 'text-amber-900', dot: 'bg-amber-600' },
  quarantine: { label: 'Quarantined', bg: 'bg-amber-100', text: 'text-amber-900', dot: 'bg-amber-600' },
  quality_hold: { label: 'Quality Hold', bg: 'bg-amber-100', text: 'text-amber-900', dot: 'bg-amber-600' },
  reserved: { label: 'Reserved', bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  blocked: { label: 'Blocked', bg: 'bg-rose-50', text: 'text-rose-700', dot: 'bg-rose-500' },
  damaged: { label: 'Damaged', bg: 'bg-rose-100', text: 'text-rose-800', dot: 'bg-rose-600' },
  expired: { label: 'Expired', bg: 'bg-rose-100', text: 'text-rose-900', dot: 'bg-rose-700' },
  in_transit: { label: 'In Transit', bg: 'bg-cyan-50', text: 'text-cyan-800', dot: 'bg-cyan-500' },

  // Quality & Inspection
  passed: { label: 'Passed', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  failed: { label: 'Failed', bg: 'bg-rose-50', text: 'text-rose-700', dot: 'bg-rose-600' },
  conditional_release: { label: 'Conditional', bg: 'bg-amber-50', text: 'text-amber-800', dot: 'bg-amber-500' },

  // Procurement & Orders
  sent_to_supplier: { label: 'Sent to Vendor', bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  partially_received: { label: 'Partially Received', bg: 'bg-indigo-50', text: 'text-indigo-700', dot: 'bg-indigo-500' },
  received: { label: 'Received', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  inspected: { label: 'Inspected', bg: 'bg-sky-50', text: 'text-sky-700', dot: 'bg-sky-500' },
  posted_to_inventory: { label: 'Posted to Stock', bg: 'bg-emerald-50', text: 'text-emerald-800', dot: 'bg-emerald-600' },

  // Equipment
  operational: { label: 'Operational', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  in_use: { label: 'In Use', bg: 'bg-sky-50', text: 'text-sky-700', dot: 'bg-sky-500' },
  maintenance_scheduled: { label: 'Maint. Due', bg: 'bg-amber-50', text: 'text-amber-800', dot: 'bg-amber-500' },
  breakdown: { label: 'Breakdown', bg: 'bg-rose-100', text: 'text-rose-800', dot: 'bg-rose-600' },
  offline: { label: 'Offline', bg: 'bg-slate-100', text: 'text-slate-700', dot: 'bg-slate-400' },

  // Active / Lifecycle
  active: { label: 'Active', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  retired: { label: 'Retired', bg: 'bg-slate-100', text: 'text-slate-600', dot: 'bg-slate-400' },
  open: { label: 'Open', bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  investigating: { label: 'Investigating', bg: 'bg-sky-50', text: 'text-sky-700', dot: 'bg-sky-500' },
  resolved: { label: 'Resolved', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'sm' }) => {
  const normKey = (status || '').toLowerCase().replace(/[\s-]+/g, '_');
  const conf = STATUS_CONFIG[normKey] || {
    label: status.replace(/_/g, ' '),
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    dot: 'bg-slate-400',
  };

  const pad = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium rounded border border-transparent ${conf.bg} ${conf.text} ${pad}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${conf.dot}`} />
      <span className="capitalize">{conf.label}</span>
    </span>
  );
};
