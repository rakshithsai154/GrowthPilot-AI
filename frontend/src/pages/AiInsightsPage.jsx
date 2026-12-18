import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BrainCircuit,
  Building2,
  Lightbulb,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Megaphone,
  Clock
} from 'lucide-react';
import { useBusiness } from '../context/BusinessContext';
import * as insightsApi from '../api/insightsApi';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { FormField, inputClassName } from '../components/common/FormField';
import { formatCurrency, formatNumber } from '../utils/formatters';

const PRIORITY_STYLES = {
  high: 'bg-rose-50 text-rose-700 border-rose-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  low: 'bg-slate-100 text-slate-700 border-slate-200'
};

export default function AiInsightsPage() {
  const { activeBusiness, showToast } = useBusiness();

  const [insights, setInsights] = useState([]);
  const [selectedInsight, setSelectedInsight] = useState(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);

  const [form, setForm] = useState({
    startDate: '',
    endDate: '',
    focusArea: '',
    useHindsightMemory: true
  });

  const loadHistory = useCallback(async () => {
    if (!activeBusiness) return;
    setLoading(true);
    setError(null);
    try {
      const data = await insightsApi.listInsights(activeBusiness.id, { limit: 15 });
      const list = data.insights || [];
      setInsights(list);
      setSelectedInsight((prev) => {
        if (prev && list.some((i) => i.id === prev.id)) {
          return list.find((i) => i.id === prev.id);
        }
        return list[0] || null;
      });
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [activeBusiness]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  if (!activeBusiness) {
    return (
      <EmptyState
        icon={Building2}
        title="Select or create a business first"
        description="AI Business Insights analyze your business profile and sales records."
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

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError(null);
    setGenerating(true);
    try {
      const payload = {
        useHindsightMemory: form.useHindsightMemory
      };
      if (form.startDate) payload.startDate = form.startDate;
      if (form.endDate) payload.endDate = form.endDate;
      if (form.focusArea.trim()) payload.focusArea = form.focusArea.trim();

      const generated = await insightsApi.generateInsights(activeBusiness.id, payload);
      setInsights((prev) => [generated, ...prev]);
      setSelectedInsight(generated);
      showToast('AI business insights generated');
    } catch (err) {
      setError(err);
    } finally {
      setGenerating(false);
    }
  };

  const currency = activeBusiness.currency;
  const snapshot = selectedInsight?.salesAnalysis?.metricsSnapshot || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Business Insights"
        description={`Combine verified sales analytics, brand context, and Hindsight memory for ${activeBusiness.name}.`}
      />

      <Card
        title="Generate New Analysis"
        subtitle="Deterministic SQL sales metrics are computed first, then interpreted by the configured LLM."
      >
        <form onSubmit={handleGenerate} className="space-y-4">
          <ErrorBanner error={error} />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField label="Start Date (Optional)" htmlFor="ins-start">
              <input
                id="ins-start"
                type="date"
                value={form.startDate}
                onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                className={inputClassName}
              />
            </FormField>

            <FormField label="End Date (Optional)" htmlFor="ins-end">
              <input
                id="ins-end"
                type="date"
                value={form.endDate}
                onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
                className={inputClassName}
              />
            </FormField>

            <FormField
              label="Focus Area (Optional)"
              htmlFor="ins-focus"
              className="sm:col-span-2"
            >
              <input
                id="ins-focus"
                type="text"
                value={form.focusArea}
                onChange={(e) => setForm((p) => ({ ...p, focusArea: e.target.value }))}
                placeholder="e.g. Increase weekday afternoon orders and gift box bundles"
                className={inputClassName}
              />
            </FormField>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.useHindsightMemory}
                onChange={(e) => setForm((p) => ({ ...p, useHindsightMemory: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span>Include relevant Hindsight campaign memories (when available)</span>
            </label>

            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {generating ? 'Analyzing Sales Data...' : 'Generate AI Insights'}
            </button>
          </div>
        </form>
      </Card>

      {loading ? (
        <LoadingSpinner label="Loading saved insight reports..." />
      ) : !selectedInsight ? (
        <EmptyState
          icon={Lightbulb}
          title="No AI insight reports generated yet"
          description="Make sure you have added or imported sales records, then click Generate AI Insights above."
          action={
            <Link
              to="/sales"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Add Sales Records First
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-4">
          <div className="space-y-2 lg:col-span-1">
            <h3 className="px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Saved Reports ({insights.length})
            </h3>
            <div className="space-y-2">
              {insights.map((item) => {
                const active = selectedInsight?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedInsight(item)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                      active
                        ? 'border-brand-500 bg-brand-50/70 ring-1 ring-brand-500'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {item.period?.startDate} → {item.period?.endDate}
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs font-medium text-slate-800">
                      {item.salesAnalysis?.executiveSummary || item.executiveSummary}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-6 lg:col-span-3">
            <Card
              title="Executive Summary"
              subtitle={`Period: ${selectedInsight.period?.startDate} to ${selectedInsight.period?.endDate}`}
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      selectedInsight.hindsightUsed
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <BrainCircuit className="h-3.5 w-3.5" />
                    {selectedInsight.hindsightUsed ? 'Hindsight Memory Applied' : 'Sales Data Only'}
                  </span>
                  {selectedInsight.modelName && (
                    <span className="rounded-full bg-brand-50 px-2.5 py-0.5 font-mono text-xs text-brand-700">
                      {selectedInsight.modelName}
                    </span>
                  )}
                </div>
              }
            >
              <p className="text-sm leading-relaxed text-slate-700">
                {selectedInsight.salesAnalysis?.executiveSummary || selectedInsight.executiveSummary}
              </p>

              <div className="mt-4 grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
                <div>
                  <span className="text-xs text-slate-500">Verified Revenue</span>
                  <p className="text-base font-bold text-slate-900">
                    {formatCurrency(snapshot.totalRevenue, currency)}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Total Orders</span>
                  <p className="text-base font-bold text-slate-900">
                    {formatNumber(snapshot.totalOrders)}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Avg Order Value</span>
                  <p className="text-base font-bold text-slate-900">
                    {formatCurrency(snapshot.averageOrderValue, currency)}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Period Growth</span>
                  <p className="text-base font-bold text-slate-900">
                    {Number(snapshot.revenueGrowthPercent || 0).toFixed(1)}%
                  </p>
                </div>
              </div>

              {selectedInsight.uncertaintyNote && (
                <p className="mt-3 text-xs italic text-slate-500">
                  Uncertainty note: {selectedInsight.uncertaintyNote}
                </p>
              )}
            </Card>

            <div className="grid gap-6 md:grid-cols-2">
              <Card title="Strong Sales Periods">
                <div className="space-y-3">
                  {(selectedInsight.salesPeriods?.strongPeriods || []).map((p, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-sm font-semibold text-emerald-900">
                          <TrendingUp className="h-4 w-4 text-emerald-600" />
                          {p.label}
                        </span>
                        {p.avgRevenue > 0 && (
                          <span className="text-xs font-semibold text-emerald-700">
                            {formatCurrency(p.avgRevenue, currency)}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-emerald-800">{p.driver}</p>
                    </div>
                  ))}
                </div>
              </Card>

              <Card title="Weak Sales Periods">
                <div className="space-y-3">
                  {(selectedInsight.salesPeriods?.weakPeriods || []).map((p, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-sm font-semibold text-amber-900">
                          <TrendingDown className="h-4 w-4 text-amber-600" />
                          {p.label}
                        </span>
                        {p.avgRevenue > 0 && (
                          <span className="text-xs font-semibold text-amber-700">
                            {formatCurrency(p.avgRevenue, currency)}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-amber-800">{p.cause}</p>
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            <Card title="Marketing Recommendations" subtitle="Manual execution actions ranked by priority">
              <div className="space-y-3">
                {(selectedInsight.marketingRecommendations || []).map((rec, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-semibold text-slate-900">{rec.title}</h4>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
                          {rec.channel}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase ${
                            PRIORITY_STYLES[rec.priority] || PRIORITY_STYLES.medium
                          }`}
                        >
                          {rec.priority}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-600">{rec.rationale}</p>
                    <p className="mt-2 text-xs font-medium text-brand-700">
                      Expected Impact: {rec.expectedImpact}
                    </p>
                  </div>
                ))}
              </div>
            </Card>

            <div className="grid gap-6 md:grid-cols-2">
              <Card title="Growth Opportunities">
                <div className="space-y-3">
                  {(selectedInsight.growthInsights || []).map((g, idx) => (
                    <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                      <h4 className="text-sm font-semibold text-slate-900">{g.title}</h4>
                      <p className="mt-1 text-xs text-slate-600">{g.observation}</p>
                      <p className="mt-1.5 text-xs font-medium text-brand-700">
                        Opportunity: {g.opportunity}
                      </p>
                    </div>
                  ))}
                </div>
              </Card>

              <Card title="Identified Risks & Mitigations">
                <div className="space-y-3">
                  {(selectedInsight.risks || []).map((r, idx) => (
                    <div key={idx} className="rounded-lg border border-rose-100 bg-rose-50/50 p-3.5">
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-rose-900">
                        <AlertTriangle className="h-4 w-4 text-rose-600" />
                        {r.title}
                      </div>
                      <p className="mt-1 text-xs text-rose-800">{r.mitigation}</p>
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            {selectedInsight.suggestedCampaigns?.length > 0 && (
              <Card title="Suggested Campaigns" subtitle="Ideas ready to craft in Campaign Generator">
                <div className="grid gap-3 sm:grid-cols-2">
                  {selectedInsight.suggestedCampaigns.map((camp, idx) => (
                    <div key={idx} className="rounded-lg border border-slate-200 p-4">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <Megaphone className="h-4 w-4 text-brand-600" />
                        {camp.title}
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        Product: <span className="font-medium">{camp.targetProduct || 'General'}</span> • Goal:{' '}
                        <span className="font-medium">{camp.goal}</span>
                      </p>
                      <p className="mt-1.5 text-xs text-slate-700">{camp.offerIdea}</p>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
