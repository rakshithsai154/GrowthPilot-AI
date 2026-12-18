import React from 'react';
import { AlertCircle } from 'lucide-react';

export function ErrorBanner({ error, onRetry }) {
  if (!error) return null;

  const message = typeof error === 'string' ? error : error.message;
  const details = typeof error === 'object' && Array.isArray(error.details) ? error.details : [];

  return (
    <div
      role="alert"
      className="flex flex-col gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div>
            <p className="font-medium">{message}</p>
            {details.length > 0 && (
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-rose-700">
                {details.map((item, idx) => (
                  <li key={`${item.field || 'detail'}-${idx}`}>
                    {item.field ? <span className="font-semibold">{item.field}: </span> : null}
                    {item.issue}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="shrink-0 rounded-md border border-rose-300 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
          >
            Retry
          </button>
        )}
      </div>
    </div>
  );
}
