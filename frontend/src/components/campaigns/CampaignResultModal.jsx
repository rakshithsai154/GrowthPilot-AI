import React, { useEffect, useState } from 'react';
import { BarChart2, Save, X } from 'lucide-react';
import { FormField, inputClassName } from '../common/FormField';
import { ErrorBanner } from '../common/ErrorBanner';

const DEFAULT_FORM = {
  channelUsed: 'both',
  reach: '0',
  views: '0',
  clicks: '0',
  enquiries: '0',
  likes: '0',
  comments: '0',
  shares: '0',
  orders: '0',
  revenue: '0',
  campaignCost: '0',
  reportedPeriod: '',
  qualitativeNotes: '',
  syncToHindsight: true
};

export function CampaignResultModal({
  campaignTitle,
  currency = 'USD',
  initialValues = null,
  onSave,
  onClose
}) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (initialValues) {
      setForm({
        channelUsed: initialValues.channelUsed || 'both',
        reach: String(initialValues.reach ?? 0),
        views: String(initialValues.views ?? 0),
        clicks: String(initialValues.clicks ?? 0),
        enquiries: String(initialValues.enquiries ?? 0),
        likes: String(initialValues.likes ?? 0),
        comments: String(initialValues.comments ?? 0),
        shares: String(initialValues.shares ?? 0),
        orders: String(initialValues.orders ?? 0),
        revenue: String(initialValues.revenue ?? 0),
        campaignCost: String(initialValues.campaignCost ?? 0),
        reportedPeriod: initialValues.reportedPeriod || '',
        qualitativeNotes: initialValues.qualitativeNotes || '',
        syncToHindsight: true
      });
    } else {
      setForm(DEFAULT_FORM);
    }
  }, [initialValues]);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSave({
        channelUsed: form.channelUsed,
        reach: Number(form.reach || 0),
        views: Number(form.views || 0),
        clicks: Number(form.clicks || 0),
        enquiries: Number(form.enquiries || 0),
        likes: Number(form.likes || 0),
        comments: Number(form.comments || 0),
        shares: Number(form.shares || 0),
        orders: Number(form.orders || 0),
        revenue: Number(form.revenue || 0),
        campaignCost: Number(form.campaignCost || 0),
        reportedPeriod: form.reportedPeriod.trim() || null,
        qualitativeNotes: form.qualitativeNotes.trim() || null,
        syncToHindsight: form.syncToHindsight
      });
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <BarChart2 className="h-5 w-5 text-brand-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {initialValues ? 'Edit Campaign Results' : 'Log Manual Campaign Results'}
              </h2>
              {campaignTitle && <p className="text-xs text-slate-500">{campaignTitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <ErrorBanner error={error} />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Channel Used" htmlFor="res-channel" required>
              <select
                id="res-channel"
                value={form.channelUsed}
                onChange={handleChange('channelUsed')}
                className={inputClassName}
              >
                <option value="both">Instagram + WhatsApp</option>
                <option value="instagram">Instagram Only</option>
                <option value="whatsapp">WhatsApp Only</option>
                <option value="influencer">Influencer Collaboration</option>
              </select>
            </FormField>

            <FormField label="Reported Period" htmlFor="res-period">
              <input
                id="res-period"
                type="text"
                value={form.reportedPeriod}
                onChange={handleChange('reportedPeriod')}
                placeholder="e.g. 2026-12-18 to 2026-12-24"
                className={inputClassName}
              />
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <FormField label="Reach" htmlFor="res-reach">
              <input id="res-reach" type="number" min="0" value={form.reach} onChange={handleChange('reach')} className={inputClassName} />
            </FormField>
            <FormField label="Views / Impressions" htmlFor="res-views">
              <input id="res-views" type="number" min="0" value={form.views} onChange={handleChange('views')} className={inputClassName} />
            </FormField>
            <FormField label="Clicks" htmlFor="res-clicks">
              <input id="res-clicks" type="number" min="0" value={form.clicks} onChange={handleChange('clicks')} className={inputClassName} />
            </FormField>
            <FormField label="Enquiries / Leads" htmlFor="res-enquiries">
              <input id="res-enquiries" type="number" min="0" value={form.enquiries} onChange={handleChange('enquiries')} className={inputClassName} />
            </FormField>
            <FormField label="Likes" htmlFor="res-likes">
              <input id="res-likes" type="number" min="0" value={form.likes} onChange={handleChange('likes')} className={inputClassName} />
            </FormField>
            <FormField label="Comments" htmlFor="res-comments">
              <input id="res-comments" type="number" min="0" value={form.comments} onChange={handleChange('comments')} className={inputClassName} />
            </FormField>
            <FormField label="Shares" htmlFor="res-shares">
              <input id="res-shares" type="number" min="0" value={form.shares} onChange={handleChange('shares')} className={inputClassName} />
            </FormField>
            <FormField label="Orders" htmlFor="res-orders">
              <input id="res-orders" type="number" min="0" value={form.orders} onChange={handleChange('orders')} className={inputClassName} />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={`Revenue Generated (${currency})`} htmlFor="res-rev" required>
              <input
                id="res-rev"
                type="number"
                min="0"
                step="0.01"
                required
                value={form.revenue}
                onChange={handleChange('revenue')}
                className={inputClassName}
              />
            </FormField>
            <FormField label={`Campaign Spend (${currency})`} htmlFor="res-cost" required>
              <input
                id="res-cost"
                type="number"
                min="0"
                step="0.01"
                required
                value={form.campaignCost}
                onChange={handleChange('campaignCost')}
                className={inputClassName}
              />
            </FormField>
          </div>

          <FormField
            label="Qualitative Notes & Learnings"
            htmlFor="res-notes"
            hint="Stored in Hindsight Memory to improve future campaigns"
          >
            <textarea
              id="res-notes"
              rows={3}
              value={form.qualitativeNotes}
              onChange={handleChange('qualitativeNotes')}
              placeholder="e.g. WhatsApp VIP broadcast generated 27 of 38 orders; 4:5 poster drove high Instagram saves."
              className={inputClassName}
            />
          </FormField>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.syncToHindsight}
              onChange={(e) => setForm((p) => ({ ...p, syncToHindsight: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-brand-600"
            />
            <span>Retain campaign outcome &amp; lessons in Hindsight Memory</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {submitting ? 'Saving...' : 'Save Results'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
