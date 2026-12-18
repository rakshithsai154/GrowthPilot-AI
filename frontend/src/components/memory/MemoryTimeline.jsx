import React from 'react';
import { CheckCircle2, AlertTriangle, CloudOff, Clock } from 'lucide-react';

const STATUS_BADGE = {
  success: {
    label: 'Synced',
    cls: 'bg-emerald-50 text-emerald-700',
    icon: CheckCircle2
  },
  skipped_offline: {
    label: 'Offline / Fallback',
    cls: 'bg-amber-50 text-amber-700',
    icon: CloudOff
  },
  failed: {
    label: 'Failed',
    cls: 'bg-rose-50 text-rose-700',
    icon: AlertTriangle
  }
};

export function MemoryTimeline({ logs = [] }) {
  if (logs.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        No Hindsight operations logged yet for this business bank.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {logs.map((log) => {
        const badge = STATUS_BADGE[log.status] || STATUS_BADGE.skipped_offline;
        const Icon = badge.icon;
        return (
          <div
            key={log.id}
            className="rounded-xl border border-slate-200 bg-white p-4 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-brand-50 px-2 py-0.5 font-mono text-xs font-semibold uppercase text-brand-700">
                  {log.operation}
                </span>
                <span className="text-xs text-slate-500">{log.sourceType}</span>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.cls}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {badge.label}
                </span>
                <span className="flex items-center gap-1 text-xs text-slate-400">
                  <Clock className="h-3 w-3" />
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-slate-700">{log.payloadSummary}</p>

            {log.errorMessage && (
              <p className="mt-1.5 text-[11px] text-amber-700">Detail: {log.errorMessage}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
