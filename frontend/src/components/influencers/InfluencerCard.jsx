import React from 'react';
import { MapPin, Users, TrendingUp, DollarSign, MessageSquarePlus } from 'lucide-react';
import { formatCurrency, formatNumber } from '../../utils/formatters';

export function InfluencerCard({
  influencer,
  matchScore,
  fitReason,
  estimatedFee,
  onNegotiate
}) {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-slate-900">{influencer.name}</h3>
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                Sample Profile
              </span>
            </div>
            <p className="text-xs font-medium text-brand-600">
              {influencer.handle} • <span className="capitalize">{influencer.platform}</span>
            </p>
          </div>
          {typeof matchScore === 'number' && (
            <span className="shrink-0 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
              {matchScore}% Match
            </span>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600">
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium">
            {influencer.category}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5">
            <MapPin className="h-3 w-3 text-slate-400" />
            {influencer.location}
          </span>
          {influencer.audienceAgeGroup && (
            <span className="rounded-md bg-slate-100 px-2 py-0.5">
              Ages {influencer.audienceAgeGroup}
            </span>
          )}
        </div>

        {influencer.bioSummary && (
          <p className="mt-3 text-xs leading-relaxed text-slate-600">{influencer.bioSummary}</p>
        )}

        {fitReason && (
          <p className="mt-2.5 rounded-lg bg-brand-50/60 px-3 py-2 text-xs text-brand-900">
            {fitReason}
          </p>
        )}

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3 text-center">
          <div>
            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-500">
              <Users className="h-3 w-3" />
              Followers
            </div>
            <p className="mt-0.5 text-sm font-bold text-slate-900">
              {formatNumber(influencer.followersCount)}
            </p>
          </div>
          <div>
            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-500">
              <TrendingUp className="h-3 w-3" />
              Engage
            </div>
            <p className="mt-0.5 text-sm font-bold text-slate-900">
              {influencer.engagementRate}%
            </p>
          </div>
          <div>
            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-500">
              <DollarSign className="h-3 w-3" />
              Est. Range
            </div>
            <p className="mt-0.5 text-xs font-bold text-slate-900">
              {estimatedFee
                ? `~${formatCurrency(estimatedFee, influencer.currency)}`
                : `${formatCurrency(influencer.estimatedMinRate, influencer.currency)}–${formatCurrency(
                    influencer.estimatedMaxRate,
                    influencer.currency
                  )}`}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 border-t border-slate-100 pt-3">
        <p className="mb-2 text-[11px] text-slate-400">
          Estimated pricing only — not a confirmed creator quote.
        </p>
        <button
          type="button"
          onClick={() => onNegotiate(influencer)}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
        >
          <MessageSquarePlus className="h-4 w-4" />
          Estimate Price &amp; Negotiation Plan
        </button>
      </div>
    </div>
  );
}
