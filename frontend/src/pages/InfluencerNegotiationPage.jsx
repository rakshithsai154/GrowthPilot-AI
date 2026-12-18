import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Calculator, Info, Sparkles } from 'lucide-react';
import { useBusiness } from '../context/BusinessContext';
import * as influencerApi from '../api/influencerApi';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { FormField, inputClassName } from '../components/common/FormField';
import { CopyButton } from '../components/common/CopyButton';
import { formatCurrency, formatNumber } from '../utils/formatters';

export default function InfluencerNegotiationPage() {
  const { activeBusiness, showToast } = useBusiness();
  const [influencers, setInfluencers] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [campaignGoal, setCampaignGoal] = useState('');
  const [deliverables, setDeliverables] = useState('1 Instagram Reel, 3 Story frames');
  const [targetBudget, setTargetBudget] = useState('');

  const [loadingList, setLoadingList] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [plan, setPlan] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoadingList(true);
      try {
        const data = await influencerApi.listInfluencers({ limit: 50 });
        if (!active) return;
        const list = data.items || [];
        setInfluencers(list);
        if (list.length > 0) {
          setSelectedId(String(list[0].id));
        }
      } catch (err) {
        if (active) setError(err);
      } finally {
        if (active) setLoadingList(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (!activeBusiness) {
    return (
      <EmptyState
        icon={Building2}
        title="Select or create a business first"
        description="Negotiation plans are scoped to your active business profile."
        action={
          <Link
            to="/profile"
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Go to Business Profile
          </Link>
        }
      />
    );
  }

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!selectedId) return;
    setError(null);
    setSubmitting(true);
    try {
      const data = await influencerApi.negotiateInfluencer(activeBusiness.id, Number(selectedId), {
        campaignGoal: campaignGoal.trim() || undefined,
        proposedDeliverables: deliverables
          .split(',')
          .map((d) => d.trim())
          .filter(Boolean),
        targetBudget: targetBudget !== '' ? Number(targetBudget) : undefined
      });
      setPlan(data);
      showToast('Price estimate & negotiation plan saved to shortlist');
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCreator = influencers.find((inf) => String(inf.id) === String(selectedId));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Influencer Negotiation Suggestions"
        description="Estimate fair collaboration pricing from CPM/engagement factors, generate negotiation talking points, and copy manual outreach drafts."
        actions={
          <Link
            to="/influencers/shortlist"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            View Shortlist
          </Link>
        }
      />

      {loadingList ? (
        <LoadingSpinner label="Loading creators..." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card
            title="Collaboration Parameters"
            subtitle="All prices are deterministic estimates, not confirmed quotes."
            className="lg:col-span-2"
          >
            <form onSubmit={handleGenerate} className="space-y-4">
              <ErrorBanner error={error} />

              <FormField label="Select Sample Creator" htmlFor="neg-page-creator" required>
                <select
                  id="neg-page-creator"
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                  className={inputClassName}
                >
                  {influencers.map((inf) => (
                    <option key={inf.id} value={inf.id}>
                      {inf.name} ({inf.handle}) — {inf.category}
                    </option>
                  ))}
                </select>
              </FormField>

              {selectedCreator && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                  <p className="font-semibold text-slate-800">
                    {selectedCreator.platform.toUpperCase()} • {selectedCreator.location}
                  </p>
                  <p className="mt-1">
                    {formatNumber(selectedCreator.followersCount)} followers •{' '}
                    {selectedCreator.engagementRate}% engagement • Benchmark{' '}
                    {formatCurrency(selectedCreator.estimatedMinRate, selectedCreator.currency)}–
                    {formatCurrency(selectedCreator.estimatedMaxRate, selectedCreator.currency)}
                  </p>
                </div>
              )}

              <FormField label="Campaign Goal" htmlFor="neg-page-goal">
                <input
                  id="neg-page-goal"
                  type="text"
                  value={campaignGoal}
                  onChange={(e) => setCampaignGoal(e.target.value)}
                  placeholder="Promote seasonal menu or gift box"
                  className={inputClassName}
                />
              </FormField>

              <FormField
                label="Proposed Deliverables (comma-separated)"
                htmlFor="neg-page-deliv"
              >
                <input
                  id="neg-page-deliv"
                  type="text"
                  value={deliverables}
                  onChange={(e) => setDeliverables(e.target.value)}
                  className={inputClassName}
                />
              </FormField>

              <FormField label={`Target Budget (${activeBusiness.currency})`} htmlFor="neg-page-budget">
                <input
                  id="neg-page-budget"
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
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                <Calculator className="h-4 w-4" />
                {submitting ? 'Generating Plan...' : 'Generate Price & Negotiation Plan'}
              </button>
            </form>
          </Card>

          <div className="space-y-6 lg:col-span-3">
            {!plan ? (
              <EmptyState
                icon={Sparkles}
                title="No negotiation plan generated yet"
                description="Choose a creator and proposed deliverables on the left to calculate an estimated fee range, pricing factors, and a manual outreach draft."
              />
            ) : (
              <>
                <Card
                  title={`Estimated Pricing — ${plan.influencer?.name}`}
                  subtitle="Non-binding deterministic estimate based on platform CPM, views, engagement, and deliverables"
                >
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-center">
                      <span className="text-xs text-slate-500">Opening Offer</span>
                      <p className="mt-1 text-xl font-bold text-slate-900">
                        {formatCurrency(plan.pricing.openingOffer, plan.pricing.currency)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-brand-200 bg-brand-50 p-3.5 text-center">
                      <span className="text-xs text-brand-700">Estimated Fair Fee</span>
                      <p className="mt-1 text-xl font-bold text-brand-900">
                        {formatCurrency(plan.pricing.estimatedFairFee, plan.pricing.currency)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-center">
                      <span className="text-xs text-slate-500">Recommended Max</span>
                      <p className="mt-1 text-xl font-bold text-slate-900">
                        {formatCurrency(plan.pricing.recommendedOfferMax, plan.pricing.currency)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Pricing Factors Explained
                    </h4>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-700">
                      {(plan.pricing.pricingFactors || []).map((f, idx) => (
                        <li key={idx}>{f}</li>
                      ))}
                    </ul>
                  </div>

                  <p className="mt-3 flex items-start gap-1.5 text-xs text-amber-800">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    {plan.pricing.estimateDisclaimer}
                  </p>
                </Card>

                <Card title="Negotiation Talking Points">
                  <ul className="list-disc space-y-2 pl-4 text-sm text-slate-700">
                    {(plan.negotiationSuggestions || []).map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </Card>

                <Card
                  title="Manual Outreach Draft (Copy-Only)"
                  subtitle={plan.manualActionNotice}
                  action={<CopyButton text={plan.outreachMessageDraft} label="Copy Outreach Draft" />}
                >
                  <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
                    {plan.outreachMessageDraft}
                  </p>
                </Card>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
