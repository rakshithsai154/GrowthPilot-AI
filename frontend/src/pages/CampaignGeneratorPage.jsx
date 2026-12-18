import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Info, Megaphone } from 'lucide-react';
import { useBusiness } from '../context/BusinessContext';
import * as campaignApi from '../api/campaignApi';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { CampaignBriefForm } from '../components/campaigns/CampaignBriefForm';
import { inputClassName } from '../components/common/FormField';
import { formatCurrency } from '../utils/formatters';

const STATUS_BADGE = {
  draft: 'bg-slate-100 text-slate-700',
  assets_ready: 'bg-brand-50 text-brand-700',
  manually_published: 'bg-amber-50 text-amber-700',
  completed: 'bg-emerald-50 text-emerald-700',
  archived: 'bg-slate-200 text-slate-600'
};

export default function CampaignGeneratorPage() {
  const { activeBusiness, showToast } = useBusiness();
  const navigate = useNavigate();

  const [campaigns, setCampaigns] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadCampaigns = useCallback(async () => {
    if (!activeBusiness) return;
    setLoading(true);
    setError(null);
    try {
      const params = { limit: 30 };
      if (statusFilter) params.status = statusFilter;
      const data = await campaignApi.listCampaigns(activeBusiness.id, params);
      setCampaigns(data.items || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [activeBusiness, statusFilter]);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  if (!activeBusiness) {
    return (
      <EmptyState
        icon={Building2}
        title="Select or create a business first"
        description="Campaigns and marketing copy are scoped to your active business profile."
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

  const handleGenerate = async (payload) => {
    const result = await campaignApi.generateCampaign(activeBusiness.id, payload);
    showToast(`Campaign "${result.campaign.title}" generated!`);
    navigate(`/campaigns/${result.campaign.id}`);
  };

  const handleCreateDraft = async (payload) => {
    const created = await campaignApi.createCampaign(activeBusiness.id, payload);
    showToast(`Draft campaign "${created.title}" saved`);
    navigate(`/campaigns/${created.id}`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campaign Generator"
        description={`Plan AI-assisted marketing campaigns and copy packs for ${activeBusiness.name}.`}
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs text-brand-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
        <p>
          <strong>Manual Publishing Only:</strong> GrowthPilot AI generates campaign strategy,
          Instagram captions/hashtags, WhatsApp promo messages, and downloadable posters. Auto-posting
          and scheduling are disabled.
        </p>
      </div>

      <Card
        title="New Campaign Brief"
        subtitle="Generate full AI strategy + copy assets, or save a manual draft first."
      >
        <CampaignBriefForm
          currency={activeBusiness.currency}
          defaultAudience={activeBusiness.targetAudience || ''}
          onGenerate={handleGenerate}
          onCreateDraft={handleCreateDraft}
        />
      </Card>

      <Card
        title="Your Campaigns"
        subtitle="Click any campaign to view copy packs, update manual status, or log results"
        action={
          <select
            aria-label="Filter campaign status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`${inputClassName} w-48`}
          >
            <option value="">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="assets_ready">Assets Ready</option>
            <option value="manually_published">Manually Published</option>
            <option value="completed">Completed</option>
            <option value="archived">Archived</option>
          </select>
        }
      >
        <ErrorBanner error={error} onRetry={loadCampaigns} />

        {loading ? (
          <LoadingSpinner label="Loading campaigns..." />
        ) : campaigns.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="No campaigns yet"
            description="Fill out the brief above to create your first campaign."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {campaigns.map((c) => (
              <Link
                key={c.id}
                to={`/campaigns/${c.id}`}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-all hover:border-brand-300 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-900 group-hover:text-brand-700">
                      {c.title}
                    </h3>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        STATUS_BADGE[c.status] || 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {c.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Goal: {c.goal} • Budget: {formatCurrency(c.budget, activeBusiness.currency)}
                    {c.targetProduct ? ` • Product: ${c.targetProduct}` : ''}
                  </p>
                  {c.strategySummary && (
                    <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {c.strategySummary}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>
                    {c.contentsCount} copy asset(s) • {c.postersCount} poster(s)
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-brand-600">
                    Open Details <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
