import React, { useState } from 'react';
import { Calculator, Info, Sparkles, X } from 'lucide-react';
import { FormField, inputClassName } from '../common/FormField';
import { ErrorBanner } from '../common/ErrorBanner';
import { CopyButton } from '../common/CopyButton';
import { formatCurrency } from '../../utils/formatters';

export function NegotiationDrawer({
  influencer,
  businessCurrency = 'USD',
  onGenerate,
  onClose
}) {
  const [campaignGoal, setCampaignGoal] = useState('');
  const [deliverablesText, setDeliverablesText] = useState('1 Instagram Reel, 3 Story frames');
  const [targetBudget, setTargetBudget] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [plan, setPlan] = useState(null);

  if (!influencer) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const deliverables = deliverablesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const data = await onGenerate(influencer.id, {
        campaignGoal: campaignGoal.trim() || undefined,
        proposedDeliverables: deliverables,
        targetBudget: targetBudget !== '' ? Number(targetBudget) : undefined
      });
      setPlan(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50">
      <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900">{influencer.name}</h2>
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-700">
                Sample Creator
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {influencer.handle} • {influencer.category} • {influencer.location}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <ErrorBanner error={error} />

            <FormField label="Campaign Goal" htmlFor="neg-goal">
              <input
                id="neg-goal"
                type="text"
                value={campaignGoal}
                onChange={(e) => setCampaignGoal(e.target.value)}
                placeholder="e.g. Holiday pastry gift box launch"
                className={inputClassName}
              />
            </FormField>

            <FormField
              label="Proposed Deliverables (comma-separated)"
              htmlFor="neg-deliverables"
            >
              <input
                id="neg-deliverables"
                type="text"
                value={deliverablesText}
                onChange={(e) => setDeliverablesText(e.target.value)}
                className={inputClassName}
              />
            </FormField>

            <FormField label={`Target Budget (${businessCurrency})`} htmlFor="neg-budget">
              <input
                id="neg-budget"
                type="number"
                min="0"
                value={targetBudget}
                onChange={(e) => setTargetBudget(e.target.value)}
                placeholder="e.g. 350"
                className={inputClassName}
              />
            </FormField>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Calculator className="h-4 w-4" />
              {loading ? 'Calculating & Saving...' : 'Estimate Price, Plan & Save to Shortlist'}
            </button>
          </form>

          {plan && (
            <div className="space-y-4">
              <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-brand-700">
                    Estimated Pricing (Non-Binding)
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    Saved to Shortlist
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-lg bg-white p-2.5 shadow-sm">
                    <span className="text-[11px] text-slate-500">Opening Offer</span>
                    <p className="text-base font-bold text-slate-900">
                      {formatCurrency(plan.pricing.openingOffer, plan.pricing.currency)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white p-2.5 shadow-sm">
                    <span className="text-[11px] text-slate-500">Est. Fair Fee</span>
                    <p className="text-base font-bold text-brand-700">
                      {formatCurrency(plan.pricing.estimatedFairFee, plan.pricing.currency)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white p-2.5 shadow-sm">
                    <span className="text-[11px] text-slate-500">Max Offer</span>
                    <p className="text-base font-bold text-slate-900">
                      {formatCurrency(plan.pricing.recommendedOfferMax, plan.pricing.currency)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 space-y-1 text-xs text-slate-600">
                  <p className="font-semibold text-slate-800">Pricing Factors Used:</p>
                  <ul className="list-disc space-y-0.5 pl-4">
                    {(plan.pricing.pricingFactors || []).map((factor, i) => (
                      <li key={i}>{factor}</li>
                    ))}
                  </ul>
                </div>

                <p className="mt-2.5 flex items-start gap-1.5 text-[11px] text-slate-500">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  {plan.pricing.estimateDisclaimer}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Sparkles className="h-4 w-4 text-brand-600" />
                  Negotiation Suggestions
                </div>
                <ul className="list-disc space-y-1.5 pl-4 text-sm text-slate-700">
                  {(plan.negotiationSuggestions || []).map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Manual Outreach Draft (Copy-Only)
                  </h3>
                  <CopyButton text={plan.outreachMessageDraft} label="Copy Draft" />
                </div>
                <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                  {plan.outreachMessageDraft}
                </p>
                <p className="mt-2 text-xs text-slate-500">{plan.manualActionNotice}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
