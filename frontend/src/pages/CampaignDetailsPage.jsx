import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BrainCircuit,
  Building2,
  Info,
  Instagram,
  MessageCircle,
  Save
} from 'lucide-react';
import { useBusiness } from '../context/BusinessContext';
import * as campaignApi from '../api/campaignApi';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { InstagramPackCard } from '../components/campaigns/InstagramPackCard';
import { WhatsAppPackCard } from '../components/campaigns/WhatsAppPackCard';
import { PosterPreviewCard } from '../components/campaigns/PosterPreviewCard';
import { CampaignResultModal } from '../components/campaigns/CampaignResultModal';
import * as posterApi from '../api/posterApi';
import { FormField, inputClassName } from '../components/common/FormField';
import { formatCurrency } from '../utils/formatters';

export default function CampaignDetailsPage() {
  const { campaignId } = useParams();
  const { activeBusiness, showToast } = useBusiness();

  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [editForm, setEditForm] = useState({
    title: '',
    offerDetails: '',
    budget: '0',
    status: 'draft'
  });
  const [saving, setSaving] = useState(false);
  const [generatingChannel, setGeneratingChannel] = useState(null);
  const [resultModalOpen, setResultModalOpen] = useState(false);

  const loadDetails = useCallback(async () => {
    if (!activeBusiness || !campaignId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await campaignApi.getCampaignDetails(activeBusiness.id, campaignId);
      setDetails(data);
      setEditForm({
        title: data.campaign.title || '',
        offerDetails: data.campaign.offerDetails || '',
        budget: String(data.campaign.budget ?? 0),
        status: data.campaign.status || 'draft'
      });
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [activeBusiness, campaignId]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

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

  const handleUpdateCampaign = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await campaignApi.updateCampaign(activeBusiness.id, campaignId, {
        title: editForm.title.trim(),
        offerDetails: editForm.offerDetails.trim() || null,
        budget: Number(editForm.budget || 0),
        status: editForm.status
      });
      showToast('Campaign updated');
      await loadDetails();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateCopy = async (channel) => {
    setGeneratingChannel(channel);
    try {
      if (channel === 'instagram') {
        await campaignApi.generateInstagramContent(activeBusiness.id, campaignId, {
          format: 'feed_post',
          variantsCount: 2,
          hashtagCount: 8,
          includeHashtags: true
        });
        showToast('Generated new Instagram caption variants');
      } else {
        await campaignApi.generateWhatsAppContent(activeBusiness.id, campaignId, {
          audienceSegment: 'vip_regulars',
          variantsCount: 2,
          includeEmojis: true
        });
        showToast('Generated new WhatsApp message variants');
      }
      await loadDetails();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setGeneratingChannel(null);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading campaign details..." />;
  }

  if (error) {
    return <ErrorBanner error={error} onRetry={loadDetails} />;
  }

  if (!details) return null;

  const { campaign, instagramContents, whatsappContents, posters, results } = details;

  return (
    <div className="space-y-6">
      <PageHeader
        title={campaign.title}
        description={`Goal: ${campaign.goal} • Budget: ${formatCurrency(campaign.budget, activeBusiness.currency)}`}
        actions={
          <Link
            to="/campaigns"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            All Campaigns
          </Link>
        }
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p>
          <strong>Manual Publishing Only:</strong> Download assets and copy captions/messages to
          post yourself on Instagram and WhatsApp, then update the status below to{' '}
          <code className="font-mono">manually_published</code>.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Campaign Strategy & Memory" className="lg:col-span-2">
          <div className="space-y-3 text-sm text-slate-700">
            <p className="leading-relaxed">
              {campaign.strategySummary ||
                'No AI strategy generated yet. Edit brief details or use Campaign Generator.'}
            </p>
            {campaign.posterPromptBrief && (
              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">Poster Visual Brief: </span>
                {campaign.posterPromptBrief}
              </div>
            )}
            {campaign.hindsightContextUsed && (
              <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <BrainCircuit className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div>
                  <span className="font-semibold">Recalled Hindsight Memory: </span>
                  {campaign.hindsightContextUsed}
                </div>
              </div>
            )}
          </div>
        </Card>

        <Card title="Manual Status & Brief">
          <form onSubmit={handleUpdateCampaign} className="space-y-3">
            <FormField label="Campaign Title" htmlFor="det-title">
              <input
                id="det-title"
                type="text"
                required
                value={editForm.title}
                onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
                className={inputClassName}
              />
            </FormField>
            <FormField label="Offer Details" htmlFor="det-offer">
              <input
                id="det-offer"
                type="text"
                value={editForm.offerDetails}
                onChange={(e) => setEditForm((p) => ({ ...p, offerDetails: e.target.value }))}
                className={inputClassName}
              />
            </FormField>
            <FormField label="Budget" htmlFor="det-budget">
              <input
                id="det-budget"
                type="number"
                min="0"
                value={editForm.budget}
                onChange={(e) => setEditForm((p) => ({ ...p, budget: e.target.value }))}
                className={inputClassName}
              />
            </FormField>
            <FormField label="Manual Lifecycle Status" htmlFor="det-status">
              <select
                id="det-status"
                value={editForm.status}
                onChange={(e) => setEditForm((p) => ({ ...p, status: e.target.value }))}
                className={inputClassName}
              >
                <option value="draft">Draft</option>
                <option value="assets_ready">Assets Ready</option>
                <option value="manually_published">Manually Published</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </FormField>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Campaign Updates'}
            </button>
          </form>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Instagram Captions & Hashtags"
          subtitle="Copy and paste manually to Instagram"
          action={
            <button
              type="button"
              disabled={generatingChannel === 'instagram'}
              onClick={() => handleGenerateCopy('instagram')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Instagram className="h-3.5 w-3.5 text-pink-600" />
              {generatingChannel === 'instagram' ? 'Generating...' : 'Generate More'}
            </button>
          }
        >
          {instagramContents.length === 0 ? (
            <p className="text-sm text-slate-500">
              No Instagram copy generated yet. Click &ldquo;Generate More&rdquo; or use the
              Instagram Content Generator page.
            </p>
          ) : (
            <div className="space-y-3">
              {instagramContents.map((item) => (
                <InstagramPackCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </Card>

        <Card
          title="WhatsApp Promotional Messages"
          subtitle="Copy and send manually in WhatsApp"
          action={
            <button
              type="button"
              disabled={generatingChannel === 'whatsapp'}
              onClick={() => handleGenerateCopy('whatsapp')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
              {generatingChannel === 'whatsapp' ? 'Generating...' : 'Generate More'}
            </button>
          }
        >
          {whatsappContents.length === 0 ? (
            <p className="text-sm text-slate-500">
              No WhatsApp messages generated yet. Click &ldquo;Generate More&rdquo; or use the
              WhatsApp Content Generator page.
            </p>
          ) : (
            <div className="space-y-3">
              {whatsappContents.map((item) => (
                <WhatsAppPackCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Linked Posters"
          subtitle={`${posters.length} poster(s) linked to this campaign`}
          action={
            <Link
              to={`/posters/generate?campaignId=${campaign.id}`}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              + Create Poster
            </Link>
          }
        >
          {posters.length === 0 ? (
            <p className="text-sm text-slate-500">
              No posters attached yet. Click &ldquo;+ Create Poster&rdquo; to generate a poster for
              this campaign.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {posters.map((poster) => (
                <PosterPreviewCard
                  key={poster.id}
                  poster={poster}
                  onDownloadComplete={loadDetails}
                  onDelete={async (id) => {
                    await posterApi.deletePoster(id);
                    showToast('Poster deleted');
                    await loadDetails();
                  }}
                />
              ))}
            </div>
          )}
        </Card>
        <Card
          title="Manual Campaign Performance"
          subtitle={`${results.length} logged result entry(ies)`}
          action={
            <button
              type="button"
              onClick={() => setResultModalOpen(true)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              + Log Results
            </button>
          }
        >
          {results.length === 0 ? (
            <p className="text-sm text-slate-500">
              No performance results logged yet. Click &ldquo;+ Log Results&rdquo; after publishing
              manually to record metrics and feed Hindsight Memory.
            </p>
          ) : (
            <div className="space-y-3">
              {results.map((r) => (
                <div key={r.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div className="flex items-center justify-between font-semibold text-slate-800">
                    <span className="capitalize">{r.channelUsed}</span>
                    <span>
                      {formatCurrency(r.revenue, activeBusiness.currency)} rev •{' '}
                      {r.roiPercentage !== null ? `${r.roiPercentage}% ROI` : 'N/A ROI'}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600">
                    {r.orders} orders • {r.reach} reach • {r.views} views
                  </p>
                  {r.qualitativeNotes && (
                    <p className="mt-1 text-slate-700">{r.qualitativeNotes}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {resultModalOpen && (
        <CampaignResultModal
          campaignTitle={campaign.title}
          currency={activeBusiness.currency}
          onSave={async (payload) => {
            const res = await campaignApi.logCampaignResult(activeBusiness.id, campaign.id, payload);
            showToast(
              res.memorySync?.retained
                ? 'Campaign result saved & retained in Hindsight'
                : 'Campaign result saved locally'
            );
            await loadDetails();
          }}
          onClose={() => setResultModalOpen(false)}
        />
      )}
    </div>
  );
}
