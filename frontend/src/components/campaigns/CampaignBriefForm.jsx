import React, { useState } from 'react';
import { Sparkles, FilePlus2 } from 'lucide-react';
import { FormField, inputClassName } from '../common/FormField';
import { ErrorBanner } from '../common/ErrorBanner';

export function CampaignBriefForm({
  currency = 'USD',
  defaultAudience = '',
  onGenerate,
  onCreateDraft
}) {
  const [form, setForm] = useState({
    title: '',
    goal: 'seasonal_promo',
    targetProduct: '',
    targetAudience: defaultAudience || '',
    offerDetails: '',
    budget: '300',
    instagram: true,
    whatsapp: true,
    generatePoster: false,
    posterAspectRatio: '4:5',
    posterStyle: 'warm editorial aesthetic'
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const buildPayload = () => {
    const targetChannels = [];
    if (form.instagram) targetChannels.push('instagram');
    if (form.whatsapp) targetChannels.push('whatsapp');
    if (targetChannels.length === 0) {
      throw new Error('Select at least one content channel (Instagram or WhatsApp).');
    }

    return {
      title: form.title.trim(),
      goal: form.goal,
      targetProduct: form.targetProduct.trim() || undefined,
      targetAudience: form.targetAudience.trim() || undefined,
      offerDetails: form.offerDetails.trim() || undefined,
      budget: Number(form.budget || 0),
      targetChannels,
      generatePoster: form.generatePoster,
      posterAspectRatio: form.posterAspectRatio,
      posterStyle: form.posterStyle.trim() || undefined
    };
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const payload = buildPayload();
      await onGenerate(payload);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveDraft = async () => {
    setError(null);
    if (!form.title.trim()) {
      setError('Campaign title is required to save a draft.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = buildPayload();
      await onCreateDraft(payload);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleGenerate} className="space-y-4">
      <ErrorBanner error={error} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <FormField label="Campaign Title" htmlFor="camp-title" required>
          <input
            id="camp-title"
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="Holiday Matcha & Pastry Box Promo"
            className={inputClassName}
          />
        </FormField>

        <FormField label="Campaign Objective" htmlFor="camp-goal" required>
          <select
            id="camp-goal"
            value={form.goal}
            onChange={(e) => setForm((p) => ({ ...p, goal: e.target.value }))}
            className={inputClassName}
          >
            <option value="seasonal_promo">Seasonal Promo</option>
            <option value="product_launch">Product Launch</option>
            <option value="foot_traffic">In-Store Foot Traffic</option>
            <option value="clear_inventory">Clear Inventory</option>
            <option value="loyalty">Repeat Customer Loyalty</option>
          </select>
        </FormField>

        <FormField label="Target Product / Service" htmlFor="camp-product">
          <input
            id="camp-product"
            type="text"
            value={form.targetProduct}
            onChange={(e) => setForm((p) => ({ ...p, targetProduct: e.target.value }))}
            placeholder="Holiday Pastry Gift Box"
            className={inputClassName}
          />
        </FormField>

        <FormField label="Offer / Promotion" htmlFor="camp-offer">
          <input
            id="camp-offer"
            type="text"
            value={form.offerDetails}
            onChange={(e) => setForm((p) => ({ ...p, offerDetails: e.target.value }))}
            placeholder="15% off pre-orders before Dec 23"
            className={inputClassName}
          />
        </FormField>

        <FormField label="Target Audience" htmlFor="camp-audience">
          <input
            id="camp-audience"
            type="text"
            value={form.targetAudience}
            onChange={(e) => setForm((p) => ({ ...p, targetAudience: e.target.value }))}
            placeholder="Local coffee lovers and gift buyers"
            className={inputClassName}
          />
        </FormField>

        <FormField label={`Budget (${currency})`} htmlFor="camp-budget">
          <input
            id="camp-budget"
            type="number"
            min="0"
            step="1"
            value={form.budget}
            onChange={(e) => setForm((p) => ({ ...p, budget: e.target.value }))}
            className={inputClassName}
          />
        </FormField>
      </div>

      <div className="flex flex-wrap items-center gap-6 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
        <span className="font-medium text-slate-700">Content Channels (Manual Copy Only):</span>
        <label className="inline-flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.instagram}
            onChange={(e) => setForm((p) => ({ ...p, instagram: e.target.checked }))}
            className="h-4 w-4 rounded border-slate-300 text-brand-600"
          />
          <span>Instagram Captions &amp; Hashtags</span>
        </label>
        <label className="inline-flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.whatsapp}
            onChange={(e) => setForm((p) => ({ ...p, whatsapp: e.target.checked }))}
            className="h-4 w-4 rounded border-slate-300 text-brand-600"
          />
          <span>WhatsApp Promotional Messages</span>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.generatePoster}
            onChange={(e) => setForm((p) => ({ ...p, generatePoster: e.target.checked }))}
            className="h-4 w-4 rounded border-slate-300 text-brand-600"
          />
          <span>Also generate promotional poster with this campaign</span>
        </label>

        {form.generatePoster && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Poster aspect ratio"
              value={form.posterAspectRatio}
              onChange={(e) => setForm((p) => ({ ...p, posterAspectRatio: e.target.value }))}
              className={`${inputClassName} w-32`}
            >
              <option value="1:1">1:1 Square</option>
              <option value="4:5">4:5 IG Feed</option>
              <option value="9:16">9:16 Story</option>
              <option value="16:9">16:9 Banner</option>
            </select>
            <input
              type="text"
              value={form.posterStyle}
              onChange={(e) => setForm((p) => ({ ...p, posterStyle: e.target.value }))}
              placeholder="Poster style preset"
              className={`${inputClassName} w-56`}
            />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={handleSaveDraft}
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <FilePlus2 className="h-4 w-4" />
          Save as Draft Only
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" />
          {submitting ? 'Generating Campaign...' : 'Generate AI Campaign & Assets'}
        </button>
      </div>
    </form>
  );
}
