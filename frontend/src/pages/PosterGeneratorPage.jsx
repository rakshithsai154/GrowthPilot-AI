import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Building2, ImagePlus, Images, Info, Sparkles, Upload, X } from 'lucide-react';
import { useBusiness } from '../context/BusinessContext';
import * as campaignApi from '../api/campaignApi';
import * as posterApi from '../api/posterApi';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { FormField, inputClassName } from '../components/common/FormField';
import { PosterPreviewCard } from '../components/campaigns/PosterPreviewCard';
import { CopyButton } from '../components/common/CopyButton';

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read selected image file'));
    reader.readAsDataURL(file);
  });
}

export default function PosterGeneratorPage() {
  const { activeBusiness, showToast } = useBusiness();
  const [searchParams] = useSearchParams();
  const initialCampaignId = searchParams.get('campaignId') || '';

  const [campaigns, setCampaigns] = useState([]);
  const [form, setForm] = useState({
    campaignId: initialCampaignId,
    title: '',
    businessName: '',
    offerText: '',
    discountText: '',
    headlineText: '',
    productName: '',
    priceText: '',
    subheadlineText: '',
    contactInfo: '',
    aspectRatio: '4:5',
    format: 'png',
    layoutStyle: 'showcase',
    stylePreset: 'warm editorial',
    primaryColor: '#9a3412',
    accentColor: '#ca8a04',
    visualPrompt: '',
    useAiSuggestions: true
  });

  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [heroImageDataUrl, setHeroImageDataUrl] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [generatedPoster, setGeneratedPoster] = useState(null);

  useEffect(() => {
    if (!activeBusiness) return;
    const defaultContact = [
      activeBusiness.instagramHandle,
      activeBusiness.whatsappBusinessNumber || activeBusiness.contactPhone,
      activeBusiness.contactEmail
    ]
      .filter(Boolean)
      .join(' • ');

    setForm((prev) => ({
      ...prev,
      businessName: prev.businessName || activeBusiness.name,
      contactInfo: prev.contactInfo || defaultContact
    }));

    campaignApi
      .listCampaigns(activeBusiness.id, { limit: 50 })
      .then((data) => setCampaigns(data.items || []))
      .catch(() => {});
  }, [activeBusiness]);

  if (!activeBusiness) {
    return (
      <EmptyState
        icon={Building2}
        title="Select or create a business first"
        description="Posters use your business branding and are saved to your business gallery."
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

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleImageUpload = (setter, maxMb, label) => async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError(`${label} must be a PNG, JPG, or WebP image.`);
      return;
    }
    if (file.size > maxMb * 1024 * 1024) {
      setError(`${label} must be smaller than ${maxMb}MB.`);
      return;
    }
    setError(null);
    const dataUrl = await readFileAsDataUrl(file);
    setter(dataUrl);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!form.useAiSuggestions && form.headlineText.trim().length < 2) {
      setError('Enter a Main Headline Text or enable Groq AI Copy & Design Suggestions.');
      return;
    }

    setGenerating(true);
    try {
      const payload = {
        campaignId: form.campaignId ? Number(form.campaignId) : null,
        title: form.title.trim(),
        businessName: form.businessName.trim() || activeBusiness.name,
        headlineText: form.headlineText.trim() || undefined,
        subheadlineText: form.subheadlineText.trim() || undefined,
        offerText: form.offerText.trim() || undefined,
        discountText: form.discountText.trim() || undefined,
        productName: form.productName.trim() || undefined,
        priceText: form.priceText.trim() || undefined,
        contactInfo: form.contactInfo.trim() || undefined,
        aspectRatio: form.aspectRatio,
        format: form.format,
        layoutStyle: form.layoutStyle,
        stylePreset: form.stylePreset,
        primaryColor: form.primaryColor,
        accentColor: form.accentColor,
        visualPrompt: form.visualPrompt.trim() || undefined,
        logoDataUrl: logoDataUrl || undefined,
        heroImageDataUrl: heroImageDataUrl || undefined,
        useAiSuggestions: form.useAiSuggestions
      };

      const poster = await posterApi.generatePoster(activeBusiness.id, payload);
      setGeneratedPoster(poster);
      showToast(
        poster.fallbackMode
          ? 'Poster rendered locally with Sharp (downloadable PNG/WebP)'
          : 'Promotional poster generated!'
      );
    } catch (err) {
      setError(err);
    } finally {
      setGenerating(false);
    }
  };

  const captionFull = generatedPoster?.promotionalCaption
    ? [
        generatedPoster.promotionalCaption.caption,
        ...(generatedPoster.promotionalCaption.hashtags || []).length > 0
          ? ['\n' + generatedPoster.promotionalCaption.hashtags.join(' ')]
          : []
      ].join('\n')
    : '';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Poster Generator"
        description="Render downloadable PNG or WebP promotional posters locally with Sharp—supporting logos, food photos, Groq AI headlines/captions, and 4 dimensions."
        actions={
          <Link
            to="/posters"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Images className="h-4 w-4 text-brand-600" />
            Open Poster Gallery
          </Link>
        }
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
        <p>
          Posters are composited on the server with <strong>Sharp</strong> (real downloadable PNG/WebP
          files) using your uploaded logo, food/product photo, accurate offer/price/contact text, and
          optional Groq AI headline/caption suggestions.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card title="Poster Specifications" className="lg:col-span-3">
          <form onSubmit={handleSubmit} className="space-y-4">
            <ErrorBanner error={error} />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Poster Title" htmlFor="pos-title" required>
                <input
                  id="pos-title"
                  type="text"
                  required
                  value={form.title}
                  onChange={handleChange('title')}
                  placeholder="Weekend Biryani & Curry Combo"
                  className={inputClassName}
                />
              </FormField>

              <FormField label="Link to Campaign (Optional)" htmlFor="pos-camp">
                <select
                  id="pos-camp"
                  value={form.campaignId}
                  onChange={handleChange('campaignId')}
                  className={inputClassName}
                >
                  <option value="">Standalone Poster</option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Business Display Name" htmlFor="pos-biz">
                <input
                  id="pos-biz"
                  type="text"
                  value={form.businessName}
                  onChange={handleChange('businessName')}
                  className={inputClassName}
                />
              </FormField>

              <FormField label="Discount / Offer Badge" htmlFor="pos-discount">
                <input
                  id="pos-discount"
                  type="text"
                  value={form.discountText}
                  onChange={handleChange('discountText')}
                  placeholder="20% OFF THIS WEEKEND"
                  className={inputClassName}
                />
              </FormField>
            </div>

            <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Business Logo (Optional)
                </label>
                {logoDataUrl ? (
                  <div className="flex items-center gap-3">
                    <img
                      src={logoDataUrl}
                      alt="Business logo preview"
                      className="h-12 w-12 rounded-full border border-slate-300 bg-white object-contain p-1"
                    />
                    <button
                      type="button"
                      onClick={() => setLogoDataUrl('')}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <X className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                ) : (
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">
                    <Upload className="h-3.5 w-3.5 text-brand-600" />
                    Upload Logo (PNG/JPG/WebP)
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageUpload(setLogoDataUrl, 5, 'Business logo')}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Food / Product Image (Optional)
                </label>
                {heroImageDataUrl ? (
                  <div className="flex items-center gap-3">
                    <img
                      src={heroImageDataUrl}
                      alt="Food product preview"
                      className="h-12 w-16 rounded-lg border border-slate-300 bg-white object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setHeroImageDataUrl('')}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <X className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                ) : (
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">
                    <Upload className="h-3.5 w-3.5 text-brand-600" />
                    Upload Food / Product Photo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageUpload(setHeroImageDataUrl, 8, 'Food / product image')}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>

            <FormField
              label="Main Headline Text"
              htmlFor="pos-headline"
              required={!form.useAiSuggestions}
              hint={
                form.useAiSuggestions
                  ? 'Leave blank to let Groq AI write a punchy promotional headline, or type your own exact headline.'
                  : undefined
              }
            >
              <input
                id="pos-headline"
                type="text"
                required={!form.useAiSuggestions}
                value={form.headlineText}
                onChange={handleChange('headlineText')}
                placeholder="AUTHENTIC ROYAL FEAST"
                className={inputClassName}
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Product / Dish / Service" htmlFor="pos-prod">
                <input
                  id="pos-prod"
                  type="text"
                  value={form.productName}
                  onChange={handleChange('productName')}
                  placeholder="Hyderabadi Dum Biryani Combo"
                  className={inputClassName}
                />
              </FormField>

              <FormField label="Price Tag" htmlFor="pos-price">
                <input
                  id="pos-price"
                  type="text"
                  value={form.priceText}
                  onChange={handleChange('priceText')}
                  placeholder="$18.99"
                  className={inputClassName}
                />
              </FormField>
            </div>

            <FormField label="Subheadline / Details" htmlFor="pos-sub">
              <input
                id="pos-sub"
                type="text"
                value={form.subheadlineText}
                onChange={handleChange('subheadlineText')}
                placeholder="Dine-in & Takeout • Freshly prepared every evening"
                className={inputClassName}
              />
            </FormField>

            <FormField label="Contact Information Footer" htmlFor="pos-contact">
              <input
                id="pos-contact"
                type="text"
                value={form.contactInfo}
                onChange={handleChange('contactInfo')}
                placeholder="@spicegarden • +1-512-555-0199"
                className={inputClassName}
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField label="Dimensions" htmlFor="pos-ratio">
                <select
                  id="pos-ratio"
                  value={form.aspectRatio}
                  onChange={handleChange('aspectRatio')}
                  className={inputClassName}
                >
                  <option value="1:1">1:1 (1080×1080 Square)</option>
                  <option value="4:5">4:5 (1080×1350 IG Feed)</option>
                  <option value="9:16">9:16 (1080×1920 Story)</option>
                  <option value="16:9">16:9 (1920×1080 Banner)</option>
                </select>
              </FormField>

              <FormField label="Layout Style" htmlFor="pos-layout">
                <select
                  id="pos-layout"
                  value={form.layoutStyle}
                  onChange={handleChange('layoutStyle')}
                  className={inputClassName}
                >
                  <option value="showcase">Showcase Card</option>
                  <option value="hero-top">Hero Photo Frame</option>
                  <option value="full-bleed">Full-Bleed Backdrop</option>
                  <option value="editorial">Editorial Banner</option>
                </select>
              </FormField>

              <FormField label="File Format" htmlFor="pos-fmt">
                <select
                  id="pos-fmt"
                  value={form.format}
                  onChange={handleChange('format')}
                  className={inputClassName}
                >
                  <option value="png">PNG</option>
                  <option value="webp">WebP</option>
                </select>
              </FormField>

              <FormField label="Color Palette" htmlFor="pos-style">
                <select
                  id="pos-style"
                  value={form.stylePreset}
                  onChange={handleChange('stylePreset')}
                  className={inputClassName}
                >
                  <option value="warm editorial">Warm Editorial</option>
                  <option value="minimalist emerald">Minimalist Emerald</option>
                  <option value="bold modern">Bold Modern</option>
                  <option value="festive gold">Festive Gold</option>
                </select>
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              <FormField label="Primary Color" htmlFor="pos-c1">
                <input
                  id="pos-c1"
                  type="color"
                  value={form.primaryColor}
                  onChange={handleChange('primaryColor')}
                  className="h-9 w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                />
              </FormField>
              <FormField label="Accent Color" htmlFor="pos-c2">
                <input
                  id="pos-c2"
                  type="color"
                  value={form.accentColor}
                  onChange={handleChange('accentColor')}
                  className="h-9 w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                />
              </FormField>
              <FormField
                label="Background Scene Note"
                htmlFor="pos-prompt"
                className="sm:col-span-2"
              >
                <input
                  id="pos-prompt"
                  type="text"
                  value={form.visualPrompt}
                  onChange={handleChange('visualPrompt')}
                  placeholder="Optional scene description for external image API"
                  className={inputClassName}
                />
              </FormField>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-3">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.useAiSuggestions}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, useAiSuggestions: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-brand-600"
                />
                <span>Use Groq AI to generate promotional headline, caption &amp; design tips</span>
              </label>

              <button
                type="submit"
                disabled={generating}
                className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
              >
                <ImagePlus className="h-4 w-4" />
                {generating ? 'Rendering Poster...' : 'Generate Poster Image'}
              </button>
            </div>
          </form>
        </Card>

        <div className="space-y-5 lg:col-span-2">
          <Card title="Live Poster Preview" subtitle="Actual rendered PNG/WebP file">
            {!generatedPoster ? (
              <div className="flex aspect-[4/5] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
                <ImagePlus className="mb-2 h-8 w-8 text-slate-400" />
                Fill out the poster details (plus optional logo &amp; food photo) and click Generate
                Poster Image.
              </div>
            ) : (
              <PosterPreviewCard
                poster={generatedPoster}
                onDownloadComplete={() =>
                  setGeneratedPoster((p) =>
                    p ? { ...p, downloadCount: (p.downloadCount || 0) + 1 } : p
                  )
                }
              />
            )}
          </Card>

          {generatedPoster?.promotionalCaption && (
            <Card
              title="Groq Promotional Caption & Design Tips"
              subtitle="Copy manually for Instagram or WhatsApp"
              action={<CopyButton text={captionFull} label="Copy Caption" />}
            >
              <div className="space-y-3 text-xs text-slate-700">
                <p className="whitespace-pre-wrap leading-relaxed">
                  {generatedPoster.promotionalCaption.caption}
                </p>
                {generatedPoster.promotionalCaption.hashtags?.length > 0 && (
                  <p className="font-medium text-brand-700">
                    {generatedPoster.promotionalCaption.hashtags.join(' ')}
                  </p>
                )}
                {generatedPoster.aiDesignSuggestions?.layoutTip && (
                  <div className="flex items-start gap-1.5 rounded-lg bg-slate-50 p-2.5 text-slate-600">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
                    <span>
                      <strong>Design Tip:</strong> {generatedPoster.aiDesignSuggestions.layoutTip}
                    </span>
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
