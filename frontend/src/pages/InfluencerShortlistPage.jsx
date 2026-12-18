import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookmarkCheck, Building2, Compass, Users } from 'lucide-react';
import { useBusiness } from '../context/BusinessContext';
import * as influencerApi from '../api/influencerApi';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { CopyButton } from '../components/common/CopyButton';
import { inputClassName } from '../components/common/FormField';
import { formatCurrency, formatNumber } from '../utils/formatters';

const STATUS_BADGES = {
  shortlisted: 'bg-brand-50 text-brand-700',
  contacted_manually: 'bg-amber-50 text-amber-700',
  agreed: 'bg-emerald-50 text-emerald-700',
  declined: 'bg-slate-100 text-slate-600'
};

export default function InfluencerShortlistPage() {
  const { activeBusiness, showToast } = useBusiness();
  const [shortlist, setShortlist] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  const loadShortlist = useCallback(async () => {
    if (!activeBusiness) return;
    setLoading(true);
    setError(null);
    try {
      const params = statusFilter ? { status: statusFilter } : {};
      const data = await influencerApi.getShortlist(activeBusiness.id, params);
      setShortlist(data.shortlist || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [activeBusiness, statusFilter]);

  useEffect(() => {
    loadShortlist();
  }, [loadShortlist]);

  if (!activeBusiness) {
    return (
      <EmptyState
        icon={Building2}
        title="Select or create a business first"
        description="Influencer shortlists are saved per business profile."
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

  const handleStatusChange = async (recId, nextStatus) => {
    setUpdatingId(recId);
    try {
      await influencerApi.updateShortlistStatus(activeBusiness.id, recId, nextStatus);
      setShortlist((prev) =>
        prev.map((item) =>
          item.recommendationId === recId ? { ...item, status: nextStatus } : item
        )
      );
      showToast('Shortlist status updated');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Influencer Shortlist"
        description={`Track shortlisted sample creators, estimated fees, and manual outreach status for ${activeBusiness.name}.`}
        actions={
          <Link
            to="/influencers"
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <Compass className="h-4 w-4" />
            Discover More Creators
          </Link>
        }
      />

      <Card
        title="Saved Creator Shortlist"
        subtitle="Update status manually after reaching out via Instagram DM or email."
        action={
          <select
            aria-label="Filter shortlist status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`${inputClassName} w-48`}
          >
            <option value="">All Statuses</option>
            <option value="shortlisted">Shortlisted</option>
            <option value="contacted_manually">Contacted Manually</option>
            <option value="agreed">Agreed</option>
            <option value="declined">Declined</option>
          </select>
        }
      >
        <ErrorBanner error={error} onRetry={loadShortlist} />

        {loading ? (
          <LoadingSpinner label="Loading shortlisted creators..." />
        ) : shortlist.length === 0 ? (
          <EmptyState
            icon={BookmarkCheck}
            title="No creators shortlisted yet"
            description="Discover creators and generate a price estimate & negotiation plan to save them here."
            action={
              <Link
                to="/influencers"
                className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
              >
                <Users className="h-4 w-4" />
                Browse Creators
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {shortlist.map((item) => (
              <div
                key={item.recommendationId}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-slate-900">{item.name}</h3>
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-700">
                        Sample Profile
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          STATUS_BADGES[item.status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {item.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {item.handle} • {item.platform} • {formatNumber(item.followersCount)} followers •{' '}
                      {item.engagementRate}% engagement
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Update status for ${item.name}`}
                      value={item.status}
                      disabled={updatingId === item.recommendationId}
                      onChange={(e) => handleStatusChange(item.recommendationId, e.target.value)}
                      className={`${inputClassName} w-44`}
                    >
                      <option value="shortlisted">Shortlisted</option>
                      <option value="contacted_manually">Contacted Manually</option>
                      <option value="agreed">Agreed</option>
                      <option value="declined">Declined</option>
                    </select>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-3.5 text-sm sm:grid-cols-3">
                  <div>
                    <span className="text-xs text-slate-500">Est. Fair Fee (Non-binding)</span>
                    <p className="font-bold text-slate-900">
                      {formatCurrency(item.estimatedFairFee, item.currency)}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Recommended Offer Range</span>
                    <p className="font-semibold text-slate-900">
                      {formatCurrency(item.recommendedOfferMin, item.currency)} –{' '}
                      {formatCurrency(item.recommendedOfferMax, item.currency)}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Manual Contact Reference</span>
                    <p className="truncate text-xs font-medium text-slate-700">
                      {item.contactReference || item.handle}
                    </p>
                  </div>
                </div>

                {item.outreachMessageDraft && (
                  <div className="mt-4 rounded-lg border border-slate-200 p-3.5">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700">
                        Saved Manual Outreach Draft
                      </span>
                      <CopyButton text={item.outreachMessageDraft} label="Copy Draft" />
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600">
                      {item.outreachMessageDraft}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
