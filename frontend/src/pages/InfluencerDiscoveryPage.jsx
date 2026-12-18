import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookmarkCheck, Info, Sparkles, Users } from 'lucide-react';
import { useBusiness } from '../context/BusinessContext';
import * as influencerApi from '../api/influencerApi';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { InfluencerFilterBar } from '../components/influencers/InfluencerFilterBar';
import { InfluencerCard } from '../components/influencers/InfluencerCard';
import { NegotiationDrawer } from '../components/influencers/NegotiationDrawer';
import { inputClassName } from '../components/common/FormField';

const DEFAULT_FILTERS = {
  search: '',
  location: '',
  category: '',
  platform: '',
  minFollowers: '',
  minEngagement: '',
  maxBudget: '',
  audienceRelevance: '',
  page: 1
};

export default function InfluencerDiscoveryPage() {
  const { activeBusiness, showToast } = useBusiness();

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [directory, setDirectory] = useState({ items: [], pagination: { totalItems: 0 } });
  const [recommendations, setRecommendations] = useState(null);
  const [matchGoal, setMatchGoal] = useState('');
  const [matchBudget, setMatchBudget] = useState('');

  const [loading, setLoading] = useState(false);
  const [matching, setMatching] = useState(false);
  const [error, setError] = useState(null);
  const [drawerCreator, setDrawerCreator] = useState(null);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page: filters.page, limit: 18 };
      Object.entries(filters).forEach(([k, v]) => {
        if (k !== 'page' && v !== '') params[k] = v;
      });
      const data = await influencerApi.listInfluencers(params);
      setDirectory(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const handleRecommend = async (e) => {
    e.preventDefault();
    if (!activeBusiness) {
      showToast('Select or create a business profile first to get personalized recommendations', 'error');
      return;
    }
    setMatching(true);
    setError(null);
    try {
      const data = await influencerApi.recommendInfluencers(activeBusiness.id, {
        goal: matchGoal.trim() || undefined,
        maxBudget: matchBudget !== '' ? Number(matchBudget) : undefined,
        limit: 6
      });
      setRecommendations(data.recommendations || []);
    } catch (err) {
      setError(err);
    } finally {
      setMatching(false);
    }
  };

  const handleNegotiate = async (influencerId, payload) => {
    if (!activeBusiness) {
      throw new Error('Select or create a business profile first.');
    }
    const res = await influencerApi.negotiateInfluencer(activeBusiness.id, influencerId, payload);
    showToast('Negotiation plan generated & creator added to shortlist');
    return res;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Influencer Discovery"
        description="Browse curated sample creators, match best fits for your business, and estimate non-binding collaboration budgets."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/influencers/negotiation"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Negotiation Workspace
            </Link>
            <Link
              to="/influencers/shortlist"
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              <BookmarkCheck className="h-4 w-4" />
              View Shortlist
            </Link>
          </div>
        }
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p>
          <strong>Sample Dataset &amp; Manual Outreach Only:</strong> All creator profiles shown
          here are sample/demo records for discovery and budget planning. Price estimates are not
          confirmed quotes, and GrowthPilot AI never sends automated DMs or emails.
        </p>
      </div>

      {activeBusiness && (
        <Card
          title={`Match Creators for ${activeBusiness.name}`}
          subtitle={`Ranks creators using ${activeBusiness.category}, ${activeBusiness.location || 'any location'}, engagement, and budget fit.`}
        >
          <form onSubmit={handleRecommend} className="grid gap-3 sm:grid-cols-4">
            <input
              type="text"
              value={matchGoal}
              onChange={(e) => setMatchGoal(e.target.value)}
              placeholder="Campaign goal (e.g. Holiday gift boxes)"
              className={`${inputClassName} sm:col-span-2`}
            />
            <input
              type="number"
              min="0"
              value={matchBudget}
              onChange={(e) => setMatchBudget(e.target.value)}
              placeholder={`Max budget (${activeBusiness.currency})`}
              className={inputClassName}
            />
            <button
              type="submit"
              disabled={matching}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {matching ? 'Matching...' : 'Recommend Best Fits'}
            </button>
          </form>

          {recommendations && (
            <div className="mt-5 space-y-3 border-t border-slate-100 pt-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Top Recommended Matches ({recommendations.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setRecommendations(null)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-700"
                >
                  Hide Recommendations
                </button>
              </div>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {recommendations.map((rec) => (
                  <InfluencerCard
                    key={rec.influencer.id}
                    influencer={rec.influencer}
                    matchScore={rec.matchScore}
                    fitReason={rec.fitReason}
                    estimatedFee={rec.estimatedFee}
                    onNegotiate={(inf) => setDrawerCreator(inf)}
                  />
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      <Card
        title="Sample Creator Directory"
        subtitle={`${directory.pagination?.totalItems || 0} matching sample creator(s)`}
      >
        <div className="mb-5">
          <InfluencerFilterBar
            filters={filters}
            onChange={setFilters}
            onReset={() => setFilters(DEFAULT_FILTERS)}
          />
        </div>

        <ErrorBanner error={error} onRetry={loadDirectory} />

        {loading ? (
          <LoadingSpinner label="Searching creator directory..." />
        ) : directory.items.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No matching creators found"
            description="Try loosening your location, budget, or follower filters."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {directory.items.map((inf) => (
              <InfluencerCard
                key={inf.id}
                influencer={inf}
                onNegotiate={(creator) => setDrawerCreator(creator)}
              />
            ))}
          </div>
        )}
      </Card>

      {drawerCreator && (
        <NegotiationDrawer
          influencer={drawerCreator}
          businessCurrency={activeBusiness?.currency || 'USD'}
          onGenerate={handleNegotiate}
          onClose={() => setDrawerCreator(null)}
        />
      )}
    </div>
  );
}
