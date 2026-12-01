import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  AlertTriangle,
  ShieldAlert,
  Clock,
  CheckCircle2,
  Sliders,
  Check,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';

export const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { notifications, markNotificationAsRead, markAllNotificationsAsRead } = useErp();
  const [filterSeverity, setFilterSeverity] = useState('ALL');

  const filteredNotifs = notifications.filter(
    (n) => filterSeverity === 'ALL' || n.severity === filterSeverity
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Notifications & Workflow Automation Rules
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time event alerts, low-stock notifications, quality hold warnings, and quieting policies
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={markAllNotificationsAsRead}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 shadow-2xs"
          >
            Mark All Read
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-2 text-xs">
        <span className="text-slate-500 font-semibold uppercase">Severity Filter:</span>
        {['ALL', 'critical', 'error', 'warning', 'info'].map((s) => (
          <button
            key={s}
            onClick={() => setFilterSeverity(s)}
            className={`px-2.5 py-1 rounded capitalize font-medium transition-colors ${
              filterSeverity === s
                ? 'bg-blue-600 text-white font-semibold'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Notifications List */}
      <div className="space-y-3 text-xs">
        {filteredNotifs.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-slate-400">
            No active alerts matching filter.
          </div>
        ) : (
          filteredNotifs.map((n) => {
            const isError = n.severity === 'error' || n.severity === 'critical';
            const isWarn = n.severity === 'warning';

            return (
              <div
                key={n.id}
                onClick={() => {
                  markNotificationAsRead(n.id);
                  if (n.linkUrl) navigate(n.linkUrl);
                }}
                className={`p-4 rounded-lg border shadow-2xs transition-all cursor-pointer flex items-start justify-between gap-4 ${
                  !n.read
                    ? isError
                      ? 'bg-rose-50/50 border-rose-200'
                      : isWarn
                      ? 'bg-amber-50/50 border-amber-200'
                      : 'bg-blue-50/50 border-blue-200'
                    : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`p-2 rounded-full shrink-0 ${
                      isError
                        ? 'bg-rose-100 text-rose-700'
                        : isWarn
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    {isError ? (
                      <ShieldAlert className="w-4 h-4" />
                    ) : isWarn ? (
                      <AlertTriangle className="w-4 h-4" />
                    ) : (
                      <Bell className="w-4 h-4" />
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">{n.title}</span>
                      <span className="text-[10px] uppercase font-mono px-1.5 py-0.2 rounded bg-slate-100 text-slate-600">
                        {n.module}
                      </span>
                    </div>
                    <p className="text-slate-700 mt-1 leading-relaxed">{n.message}</p>
                    <span className="text-[10px] text-slate-400 font-mono mt-1 inline-block">
                      {n.timestamp}
                    </span>
                  </div>
                </div>

                {!n.read && (
                  <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0 mt-2" title="Unread" />
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
