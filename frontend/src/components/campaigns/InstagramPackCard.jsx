import React from 'react';
import { Instagram } from 'lucide-react';
import { CopyButton } from '../common/CopyButton';

export function InstagramPackCard({ item }) {
  const captionText = item.caption || item.bodyText || '';
  const hashtags = Array.isArray(item.hashtags) ? item.hashtags : [];
  const fullText = [
    item.headline ? `${item.headline}\n\n` : '',
    captionText,
    item.callToAction ? `\n\n${item.callToAction}` : '',
    hashtags.length > 0 ? `\n\n${hashtags.join(' ')}` : ''
  ].join('');

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-pink-50 text-pink-600">
            <Instagram className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">{item.variantName}</h4>
            {item.tone && <span className="text-[11px] text-slate-500">Tone: {item.tone}</span>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hashtags.length > 0 && (
            <CopyButton text={hashtags.join(' ')} label="Copy Hashtags" />
          )}
          <CopyButton text={fullText} label="Copy Full Post" />
        </div>
      </div>

      {item.headline && (
        <p className="mt-3 text-sm font-semibold text-slate-900">{item.headline}</p>
      )}
      <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
        {captionText}
      </p>

      {item.callToAction && (
        <p className="mt-2.5 text-xs font-medium text-brand-700">CTA: {item.callToAction}</p>
      )}

      {hashtags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {hashtags.map((tag, idx) => (
            <span
              key={idx}
              className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
