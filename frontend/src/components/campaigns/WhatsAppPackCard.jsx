import React from 'react';
import { MessageCircle } from 'lucide-react';
import { CopyButton } from '../common/CopyButton';

export function WhatsAppPackCard({ item }) {
  const messageText = item.messageText || item.bodyText || '';
  const fullText = item.headline ? `*${item.headline}*\n${messageText}` : messageText;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <MessageCircle className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">{item.variantName}</h4>
            {item.tone && <span className="text-[11px] text-slate-500">Tone: {item.tone}</span>}
          </div>
        </div>
        <CopyButton text={fullText} label="Copy Message" />
      </div>

      {item.headline && (
        <p className="mt-3 text-sm font-semibold text-slate-900">{item.headline}</p>
      )}
      <p className="mt-1.5 whitespace-pre-wrap rounded-lg bg-emerald-50/40 p-3 text-sm leading-relaxed text-slate-800">
        {messageText}
      </p>
      {item.callToAction && (
        <p className="mt-2 text-xs font-medium text-emerald-700">Suggested CTA: {item.callToAction}</p>
      )}
    </div>
  );
}
