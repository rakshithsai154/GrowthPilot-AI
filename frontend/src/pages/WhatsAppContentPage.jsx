import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, MessageCircle, Sparkles } from 'lucide-react';
import { useBusiness } from '../context/BusinessContext';
import * as campaignApi from '../api/campaignApi';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { FormField, inputClassName } from '../components/common/FormField';
import { WhatsAppPackCard } from '../components/campaigns/WhatsAppPackCard';

export default function WhatsAppContentPage() {
  const { activeBusiness, showToast } = useBusiness();
  const [campaigns, setCampaigns] = useState([]);
  const [campaignId, setCampaignId] = useState('');
  const [audienceSegment, setAudienceSegment] = useState('vip_regulars');
  const [tone, setTone] = useState('');
  const [variantsCount, setVariantsCount] = useState('2');
  const [includeEmojis, setIncludeEmojis] = useState(true);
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
      const data = await campaignApi.generateWhatsAppContent(activeBusiness.id, campaignId, {
        audienceSegment,
        tone: tone.trim() || undefined,
        variantsCount: Number(variantsCount),
        includeEmojis,
        customInstructions: customInstructions.trim() || undefined
      });
      setResult(data);
      showToast(`Generated ${data.variants.length} WhatsApp message draft(s)`);
    } catch (err) {
      setError(err);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="WhatsApp Content Generator"
        description="Generate promotional offers, engagement check-ins, and follow-up drafts for manual WhatsApp sending."
      />

      {loadingList ? (
        <LoadingSpinner label="Loading campaigns..." />
      ) : campaigns.length === 0 ? (
        <EmptyState
          icon={MessageCircle}
          title="Create a campaign first"
          description="WhatsApp drafts are attached to a campaign brief so offers stay consistent."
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
            title="WhatsApp Message Settings"
            subtitle="Manual copy-only drafts — automatic sending is disabled"
            className="lg:col-span-2"
          >
            <form onSubmit={handleGenerate} className="space-y-4">
              <ErrorBanner error={error} />

              <FormField label="Target Campaign" htmlFor="wa-camp" required>
                <select
                  id="wa-camp"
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

              <FormField label="Audience Segment" htmlFor="wa-seg">
                <select
                  id="wa-seg"
                  value={audienceSegment}
                  onChange={(e) => setAudienceSegment(e.target.value)}
                  className={inputClassName}
                >
                  <option value="vip_regulars">VIP Regulars</option>
                  <option value="new_leads">New Leads / Inquiries</option>
                  <option value="corporate_gifting">Corporate &amp; Group Buyers</option>
                  <option value="general">General Customer Broadcast</option>
                </select>
              </FormField>

              <div className="grid grid-cols-2 gap-3">
                <FormField label="Tone" htmlFor="wa-tone">
                  <input
                    id="wa-tone"
                    type="text"
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    placeholder={activeBusiness.brandTone || 'friendly'}
                    className={inputClassName}
                  />
                </FormField>
                <FormField label="Variants (1–5)" htmlFor="wa-var">
                  <input
                    id="wa-var"
                    type="number"
                    min="1"
                    max="5"
                    value={variantsCount}
                    onChange={(e) => setVariantsCount(e.target.value)}
                    className={inputClassName}
                  />
                </FormField>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={includeEmojis}
                  onChange={(e) => setIncludeEmojis(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600"
                />
                <span>Include friendly emojis</span>
              </label>

              <FormField label="Custom Instructions" htmlFor="wa-inst">
                <textarea
                  id="wa-inst"
                  rows={3}
                  value={customInstructions}
                  onChange={(e) => setCustomInstructions(e.target.value)}
                  placeholder="Keep concise so customers can reply BOX to reserve"
                  className={inputClassName}
                />
              </FormField>

              <button
                type="submit"
                disabled={generating}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {generating ? 'Generating Messages...' : 'Generate WhatsApp Messages'}
              </button>
            </form>
          </Card>

          <div className="space-y-4 lg:col-span-3">
            {!result ? (
              <EmptyState
                icon={MessageCircle}
                title="Ready to generate WhatsApp drafts"
                description="Choose a campaign and audience segment on the left to generate copy-ready promotional and follow-up messages."
              />
            ) : (
              <>
                <p className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
                  {result.manualActionNotice}
                </p>
                {result.variants.map((v) => (
                  <WhatsAppPackCard key={v.id} item={v} />
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
