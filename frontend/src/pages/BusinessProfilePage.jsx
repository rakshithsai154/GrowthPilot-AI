import React, { useEffect, useState } from 'react';
import { Building2, Check, PlusCircle, Save, BrainCircuit } from 'lucide-react';
import { useBusiness } from '../context/BusinessContext';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/common/Card';
import { FormField, inputClassName } from '../components/common/FormField';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

const EMPTY_FORM = {
  name: '',
  category: '',
  location: '',
  description: '',
  targetAudience: '',
  brandTone: 'warm, friendly, modern',
  currency: 'USD',
  monthlyMarketingBudget: '500',
  contactEmail: '',
  contactPhone: '',
  instagramHandle: '',
  whatsappBusinessNumber: ''
};

export default function BusinessProfilePage() {
  const {
    businesses,
    activeBusiness,
    loading,
    selectBusiness,
    createBusinessProfile,
    updateBusinessProfile
  } = useBusiness();

  const [mode, setMode] = useState('edit'); // 'edit' | 'create'
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (mode === 'create' || !activeBusiness) {
      if (!activeBusiness) {
        setMode('create');
      }
      setForm(EMPTY_FORM);
      return;
    }

    setForm({
      name: activeBusiness.name || '',
      category: activeBusiness.category || '',
      location: activeBusiness.location || '',
      description: activeBusiness.description || '',
      targetAudience: activeBusiness.targetAudience || '',
      brandTone: activeBusiness.brandTone || 'friendly',
      currency: activeBusiness.currency || 'USD',
      monthlyMarketingBudget: String(activeBusiness.monthlyMarketingBudget ?? 0),
      contactEmail: activeBusiness.contactEmail || '',
      contactPhone: activeBusiness.contactPhone || '',
      instagramHandle: activeBusiness.instagramHandle || '',
      whatsappBusinessNumber: activeBusiness.whatsappBusinessNumber || ''
    });
  }, [activeBusiness, mode]);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const payload = {
      name: form.name.trim(),
      category: form.category.trim(),
      location: form.location.trim(),
      description: form.description.trim(),
      targetAudience: form.targetAudience.trim(),
      brandTone: form.brandTone.trim() || 'friendly',
      currency: form.currency.trim().toUpperCase() || 'USD',
      monthlyMarketingBudget: Number(form.monthlyMarketingBudget || 0),
      contactEmail: form.contactEmail.trim(),
      contactPhone: form.contactPhone.trim(),
      instagramHandle: form.instagramHandle.trim(),
      whatsappBusinessNumber: form.whatsappBusinessNumber.trim()
    };

    try {
      if (mode === 'create' || !activeBusiness) {
        await createBusinessProfile(payload);
        setMode('edit');
      } else {
        await updateBusinessProfile(activeBusiness.id, payload);
      }
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  if (loading && businesses.length === 0) {
    return <LoadingSpinner label="Loading business profiles..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Business Profile"
        description="Configure your brand identity, target audience, marketing budget, and display-only channel handles."
        actions={
          mode === 'edit' && activeBusiness ? (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode('create');
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <PlusCircle className="h-4 w-4 text-brand-600" />
              New Business Profile
            </button>
          ) : businesses.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode('edit');
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Back to Active Business
            </button>
          ) : null
        }
      />

      {businesses.length > 0 && (
        <Card title="Your Businesses" subtitle="Select a workspace or create another business profile">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {businesses.map((biz) => {
              const isSelected = mode === 'edit' && activeBusiness?.id === biz.id;
              return (
                <button
                  key={biz.id}
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode('edit');
                    selectBusiness(biz.id);
                  }}
                  className={`flex items-start justify-between rounded-xl border p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-brand-500 bg-brand-50/60 ring-1 ring-brand-500'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 shrink-0 text-brand-600" />
                      <span className="truncate font-semibold text-slate-900">{biz.name}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {biz.category} {biz.location ? `• ${biz.location}` : ''}
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-600">
                      Budget: {biz.currency} {biz.monthlyMarketingBudget}/mo
                    </p>
                  </div>
                  {isSelected && <Check className="h-4 w-4 shrink-0 text-brand-600" />}
                </button>
              );
            })}
          </div>
        </Card>
      )}

      <Card
        title={mode === 'create' || !activeBusiness ? 'Create Business Profile' : `Edit: ${activeBusiness.name}`}
        subtitle={
          mode === 'edit' && activeBusiness?.hindsightBankId ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <BrainCircuit className="h-3.5 w-3.5 text-brand-600" />
              Isolated Hindsight Memory Bank: <code className="font-mono">{activeBusiness.hindsightBankId}</code>
            </span>
          ) : (
            'Each business gets an isolated analytics workspace and Hindsight Memory bank.'
          )
        }
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <ErrorBanner error={error} />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Business Name" htmlFor="biz-name" required>
              <input
                id="biz-name"
                type="text"
                required
                value={form.name}
                onChange={handleChange('name')}
                placeholder="Brew & Bloom Cafe"
                className={inputClassName}
              />
            </FormField>

            <FormField label="Category / Industry" htmlFor="biz-category" required>
              <input
                id="biz-category"
                type="text"
                required
                value={form.category}
                onChange={handleChange('category')}
                placeholder="Food & Beverage"
                className={inputClassName}
              />
            </FormField>

            <FormField label="Location" htmlFor="biz-location">
              <input
                id="biz-location"
                type="text"
                value={form.location}
                onChange={handleChange('location')}
                placeholder="Austin, TX"
                className={inputClassName}
              />
            </FormField>

            <FormField label="Brand Tone" htmlFor="biz-tone">
              <input
                id="biz-tone"
                type="text"
                value={form.brandTone}
                onChange={handleChange('brandTone')}
                placeholder="warm, vibrant, modern"
                className={inputClassName}
              />
            </FormField>

            <FormField label="Currency" htmlFor="biz-currency">
              <select
                id="biz-currency"
                value={form.currency}
                onChange={handleChange('currency')}
                className={inputClassName}
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="INR">INR (₹)</option>
                <option value="CAD">CAD (C$)</option>
                <option value="AUD">AUD (A$)</option>
              </select>
            </FormField>

            <FormField label="Monthly Marketing Budget" htmlFor="biz-budget">
              <input
                id="biz-budget"
                type="number"
                min="0"
                step="0.01"
                value={form.monthlyMarketingBudget}
                onChange={handleChange('monthlyMarketingBudget')}
                className={inputClassName}
              />
            </FormField>
          </div>

          <FormField label="Business Description" htmlFor="biz-description">
            <textarea
              id="biz-description"
              rows={3}
              value={form.description}
              onChange={handleChange('description')}
              placeholder="Specialty coffee bar and artisanal bakery in downtown Austin."
              className={inputClassName}
            />
          </FormField>

          <FormField label="Target Audience" htmlFor="biz-audience">
            <input
              id="biz-audience"
              type="text"
              value={form.targetAudience}
              onChange={handleChange('targetAudience')}
              placeholder="Young professionals and remote workers aged 22-38"
              className={inputClassName}
            />
          </FormField>

          <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <FormField label="Contact Email" htmlFor="biz-email">
              <input
                id="biz-email"
                type="email"
                value={form.contactEmail}
                onChange={handleChange('contactEmail')}
                placeholder="hello@brewandbloom.com"
                className={inputClassName}
              />
            </FormField>

            <FormField label="Contact Phone" htmlFor="biz-phone">
              <input
                id="biz-phone"
                type="text"
                value={form.contactPhone}
                onChange={handleChange('contactPhone')}
                placeholder="+1-512-555-0140"
                className={inputClassName}
              />
            </FormField>

            <FormField
              label="Instagram Handle (Reference Only)"
              htmlFor="biz-ig"
              hint="Used for copy context & posters only. Auto-posting is disabled."
            >
              <input
                id="biz-ig"
                type="text"
                value={form.instagramHandle}
                onChange={handleChange('instagramHandle')}
                placeholder="@brewandbloomatx"
                className={inputClassName}
              />
            </FormField>

            <FormField
              label="WhatsApp Business Number (Reference Only)"
              htmlFor="biz-wa"
              hint="Used for copy & poster contact info only. Auto-sending is disabled."
            >
              <input
                id="biz-wa"
                type="text"
                value={form.whatsappBusinessNumber}
                onChange={handleChange('whatsappBusinessNumber')}
                placeholder="+1-512-555-0199"
                className={inputClassName}
              />
            </FormField>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving
                ? 'Saving...'
                : mode === 'create' || !activeBusiness
                  ? 'Create Business Profile'
                  : 'Save Changes'}
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}
