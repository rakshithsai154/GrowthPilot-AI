import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Instagram, Sparkles } from 'lucide-react';
import { useBusiness } from '../context/BusinessContext';
import * as campaignApi from '../api/campaignApi';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { FormField, inputClassName } from '../components/common/FormField';
import { InstagramPackCard } from '../components/campaigns/InstagramPackCard';

export default function InstagramContentPage() {
  const { activeBusiness, showToast } = useBusiness();
  const [campaigns, setCampaigns] = useState([]);
  const [campaignId, setCampaignId] = useState('');
  const [format, setFormat] = useState('feed_post');
  const [tone, setTone] = useState('');
  const [variantsCount, setVariantsCount] = useState('2');
  const [hashtagCount, setHashtagCount] = useState('8');
  const [includeHashtags, setIncludeHashtags] = useState(true);
  const [customInstructions, setCustomInstructions] = useState('');

  const [loadingList, setLoadingList] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!activeBusiness) return;
    let active = true;
    async function load() {
      setLoadingList(true);
      try {
        const data = await campaignApi.listCampaigns(activeBusiness.id, { limit: 50 });
        if (!active) return;
        const items = data.items || [];
        setCampaigns(items);
        if (items.length > 0) setCampaignId(String(items[0].id));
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
  }, [activeBusiness]);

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

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!campaignId) return;
    setError(null);
    setGenerating(true);
    try {
      const data = await campaignApi.generateInstagramContent(activeBusiness.id, campaignId, {
        format,
        tone: tone.trim() || undefined,
        variantsCount: Number(variantsCount),
        hashtagCount: Number(hashtagCount),
        includeHashtags,
        customInstructions: customInstructions.trim() || undefined
      });
      setResult(data);
      showToast(`Generated ${data.variants.length} Instagram variant(s)`);
    } catch (err) {
      setError(err);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Instagram Content Generator"
        description="Generate captions, hashtags, and CTAs tailored to your brand tone for manual copy-and-paste."
      />

      {loadingList ? (
        <LoadingSpinner label="Loading campaigns..." />
      ) : campaigns.length === 0 ? (
        <EmptyState
          icon={Instagram}
          title="Create a campaign first"
          description="Instagram copy is attached to a campaign brief so captions match your product and offer."
          action={
            <Link
              to="/campaigns"
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Go to Campaign Generator
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card
            title="Instagram Content Settings"
            subtitle="Copy-only workflow — auto-posting is disabled"
            className="lg:col-span-2"
          >
            <form onSubmit={handleGenerate} className="space-y-4">
              <ErrorBanner error={error} />

              <FormField label="Target Campaign" htmlFor="ig-camp" required>
                <select
                  id="ig-camp"
                  value={campaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                  className={inputClassName}
                >
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Instagram Format" htmlFor="ig-format">
                <select
                  id="ig-format"
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  className={inputClassName}
                >
                  <option value="feed_post">Feed Post</option>
                  <option value="reel">Reel</option>
                  <option value="story">Story</option>
                  <option value="carousel">Carousel</option>
                </select>
              </FormField>

              <FormField label="Tone Override" htmlFor="ig-tone">
                <input
                  id="ig-tone"
                  type="text"
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  placeholder={activeBusiness.brandTone || 'warm and urgent'}
                  className={inputClassName}
                />
              </FormField>

              <div className="grid grid-cols-2 gap-3">
                <FormField label="Variants (1–5)" htmlFor="ig-var">
                  <input
                    id="ig-var"
                    type="number"
                    min="1"
                    max="5"
                    value={variantsCount}
                    onChange={(e) => setVariantsCount(e.target.value)}
                    className={inputClassName}
                  />
                </FormField>
                <FormField label="Hashtags" htmlFor="ig-tags">
                  <input
                    id="ig-tags"
                    type="number"
                    min="0"
                    max="25"
                    value={hashtagCount}
                    onChange={(e) => setHashtagCount(e.target.value)}
                    className={inputClassName}
                  />
                </FormField>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={includeHashtags}
                  onChange={(e) => setIncludeHashtags(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600"
                />
                <span>Include targeted hashtags</span>
              </label>

              <FormField label="Custom Instructions" htmlFor="ig-inst">
                <textarea
                  id="ig-inst"
                  rows={3}
                  value={customInstructions}
                  onChange={(e) => setCustomInstructions(e.target.value)}
                  placeholder="Highlight local craftsmanship, seasonal urgency, or bundle savings"
                  className={inputClassName}
                />
              </FormField>

              <button
                type="submit"
                disabled={generating}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {generating ? 'Generating Captions...' : 'Generate Instagram Captions'}
              </button>
            </form>
          </Card>

          <div className="space-y-4 lg:col-span-3">
            {!result ? (
              <EmptyState
                icon={Instagram}
                title="Ready to generate Instagram captions"
                description="Choose a campaign and format on the left to generate copy-ready caption variations and hashtags."
              />
            ) : (
              <>
                <p className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
                  {result.manualActionNotice}
                </p>
                {result.variants.map((v) => (
                  <InstagramPackCard key={v.id} item={v} />
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
