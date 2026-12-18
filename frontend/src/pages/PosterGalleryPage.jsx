import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, ImagePlus, Images } from 'lucide-react';
import { useBusiness } from '../context/BusinessContext';
import * as posterApi from '../api/posterApi';
import * as campaignApi from '../api/campaignApi';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { PosterPreviewCard } from '../components/campaigns/PosterPreviewCard';
import { inputClassName } from '../components/common/FormField';

export default function PosterGalleryPage() {
  const { activeBusiness, showToast } = useBusiness();
  const [posters, setPosters] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [campaignFilter, setCampaignFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    if (!activeBusiness) return;
    setLoading(true);
    setError(null);
    try {
      const params = campaignFilter ? { campaignId: campaignFilter } : {};
      const [posterRes, campRes] = await Promise.all([
        posterApi.listPosters(activeBusiness.id, params),
        campaignApi.listCampaigns(activeBusiness.id, { limit: 50 })
      ]);
      setPosters(posterRes.posters || []);
      setCampaigns(campRes.items || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [activeBusiness, campaignFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!activeBusiness) {
    return (
      <EmptyState
        icon={Building2}
        title="Select or create a business first"
        action={
          <Link
            to="/profile"
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Go to Business Profile
          </Link>
        }
      />
    );
  }

  const handleDelete = async (posterId) => {
    await posterApi.deletePoster(posterId);
    setPosters((prev) => prev.filter((p) => p.id !== posterId));
    showToast('Poster deleted');
  };

  const handleDownloadComplete = (posterId) => {
    setPosters((prev) =>
      prev.map((p) =>
        p.id === posterId ? { ...p, downloadCount: (p.downloadCount || 0) + 1 } : p
      )
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Poster Gallery"
        description={`Browse, preview, and download generated promotional posters for ${activeBusiness.name}.`}
        actions={
          <Link
            to="/posters/generate"
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <ImagePlus className="h-4 w-4" />
            Generate New Poster
          </Link>
        }
      />

      <Card
        title="Saved Posters"
        subtitle={`${posters.length} poster(s)`}
        action={
          <select
            aria-label="Filter by campaign"
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
            className={`${inputClassName} w-56`}
          >
            <option value="">All Campaigns &amp; Standalone</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        }
      >
        <ErrorBanner error={error} onRetry={loadData} />

        {loading ? (
          <LoadingSpinner label="Loading poster gallery..." />
        ) : posters.length === 0 ? (
          <EmptyState
            icon={Images}
            title="No posters generated yet"
            description="Create a promotional poster for Instagram Feed, Stories, or WhatsApp Status."
            action={
              <Link
                to="/posters/generate"
                className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
              >
                <ImagePlus className="h-4 w-4" />
                Create First Poster
              </Link>
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {posters.map((poster) => (
              <PosterPreviewCard
                key={poster.id}
                poster={poster}
                onDownloadComplete={handleDownloadComplete}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
