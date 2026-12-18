import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BrainCircuit,
  Building2,
  DollarSign,
  ImagePlus,
  Lightbulb,
  Megaphone,
  ShoppingBag,
  TrendingUp,
  Users,
  Activity
} from 'lucide-react';
import { useBusiness } from '../context/BusinessContext';
import * as dashboardApi from '../api/dashboardApi';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/common/Card';
import { StatTile } from '../components/common/StatTile';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { SalesTrendChart } from '../components/sales/SalesTrendChart';
import { inputClassName } from '../components/common/FormField';
import { formatChannel, formatCurrency, formatNumber } from '../utils/formatters';

export default function DashboardPage() {
  const { activeBusiness, loading: bizLoading } = useBusiness();
  const [days, setDays] = useState(30);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    if (!activeBusiness) return;
    setLoading(true);
    setError(null);
    try {
      const data = await dashboardApi.getDashboardSummary(activeBusiness.id, { days });
      setDashboard(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [activeBusiness, days]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (bizLoading) {
    return <LoadingSpinner label="Loading workspace..." />;
  }

  if (!activeBusiness) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Welcome to GrowthPilot AI"
          description="Create your first business profile to unlock sales analytics, AI insights, creator discovery, campaigns, posters, and Hindsight memory."
        />
        <EmptyState
          icon={Building2}
          title="No business profile yet"
          description="Every business gets an isolated analytics dashboard and Hindsight Memory bank."
          action={
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Create Business Profile
              <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />
      </div>
    );
  }

  const currency = activeBusiness.currency;
  const summary = dashboard?.dashboardSummary || {};
  const revSummary = dashboard?.revenueSummary || {};
  const campPerf = dashboard?.campaignPerformance || {};
  const infSummary = dashboard?.influencerSummary || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${activeBusiness.name} Dashboard`}
        description={`${activeBusiness.category}${activeBusiness.location ? ` • ${activeBusiness.location}` : ''} • Isolated Hindsight Bank: ${activeBusiness.hindsightBankId}`}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Dashboard time window"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className={`${inputClassName} w-36`}
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
              <option value={365}>Last 365 days</option>
            </select>
            <Link
              to="/campaigns"
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              <Megaphone className="h-4 w-4" />
              New Campaign
            </Link>
          </div>
        }
      />

      <ErrorBanner error={error} onRetry={loadDashboard} />

      {loading && !dashboard ? (
        <LoadingSpinner label="Aggregating business dashboard..." />
      ) : dashboard ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile
              label={`Revenue (${summary.periodDays}d)`}
              value={formatCurrency(summary.totalRevenue, currency)}
              trend={summary.revenueGrowthPercent}
              subtext={
                revSummary.topChannel
                  ? `Top channel: ${formatChannel(revSummary.topChannel)}`
                  : 'No sales recorded yet'
              }
              icon={DollarSign}
            />
            <StatTile
              label="Total Orders"
              value={formatNumber(summary.totalOrders)}
              subtext={`Prev period: ${formatCurrency(revSummary.previousPeriodRevenue, currency)}`}
              icon={ShoppingBag}
            />
            <StatTile
              label="Average Order Value"
              value={formatCurrency(summary.averageOrderValue, currency)}
              subtext="Deterministic SQL average"
              icon={TrendingUp}
            />
            <StatTile
              label="Active Campaigns & Posters"
              value={`${formatNumber(summary.activeCampaignsCount)} / ${formatNumber(
                summary.generatedPostersCount
              )}`}
              subtext={`${formatNumber(summary.downloadedPostersCount)} poster(s) downloaded`}
              icon={ImagePlus}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card
              title="Sales Trend"
              subtitle={`Daily revenue over the last ${summary.periodDays} days`}
              className="lg:col-span-2"
              action={
                <Link
                  to="/sales/analytics"
                  className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  Full Analytics →
                </Link>
              }
            >
              {dashboard.salesTrends?.length > 0 ? (
                <SalesTrendChart data={dashboard.salesTrends} currency={currency} />
              ) : (
                <div className="flex h-56 flex-col items-center justify-center text-center text-sm text-slate-500">
                  <p>No sales recorded in this period yet.</p>
                  <Link
                    to="/sales"
                    className="mt-2 font-semibold text-brand-600 hover:text-brand-700"
                  >
                    Add or import sales records →
                  </Link>
                </div>
              )}
            </Card>

            <Card
              title="AI Recommendations"
              subtitle="Latest insight from sales & Hindsight memory"
              action={
                <Link
                  to="/insights"
                  className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  Open Insights →
                </Link>
              }
            >
              {!dashboard.latestInsight ? (
                <div className="space-y-3 text-sm text-slate-500">
                  <p>No AI business insights generated yet.</p>
                  <Link
                    to="/insights"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-brand-600" />
                    Generate AI Insights
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <BrainCircuit className="h-3.5 w-3.5 text-brand-600" />
                    {dashboard.latestInsight.hindsightUsed
                      ? 'Informed by Hindsight Memory'
                      : 'Based on Sales Analytics'}
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700">
                    {dashboard.latestInsight.executiveSummary}
                  </p>
                  <div className="space-y-2 border-t border-slate-100 pt-2">
                    {(dashboard.latestInsight.marketingRecommendations || [])
                      .slice(0, 2)
                      .map((rec, i) => (
                        <div key={i} className="rounded-lg bg-slate-50 p-2.5 text-xs">
                          <p className="font-semibold text-slate-900">{rec.title}</p>
                          <p className="mt-0.5 text-slate-600">{rec.expectedImpact}</p>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card
              title="Top & Weak Products"
              subtitle="Best and lowest-performing products in period"
              action={
                <Link
                  to="/sales"
                  className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  Manage Sales →
                </Link>
              }
            >
              {dashboard.topProducts?.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Add sales records to see top-selling and weak products.
                </p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                      Top Products
                    </h4>
                    <div className="space-y-2">
                      {dashboard.topProducts.slice(0, 3).map((p) => (
                        <div
                          key={p.productName}
                          className="flex items-center justify-between rounded-lg bg-emerald-50/70 px-3 py-2 text-xs"
                        >
                          <span className="truncate font-medium text-slate-900">
                            {p.productName}
                          </span>
                          <span className="font-semibold text-emerald-800">
                            {formatCurrency(p.revenue, currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-700">
                      Weak Products
                    </h4>
                    {dashboard.weakProducts?.length > 0 ? (
                      <div className="space-y-2">
                        {dashboard.weakProducts.slice(0, 3).map((p) => (
                          <div
                            key={p.productName}
                            className="flex items-center justify-between rounded-lg bg-amber-50/70 px-3 py-2 text-xs"
                          >
                            <span className="truncate font-medium text-slate-900">
                              {p.productName}
                            </span>
                            <span className="font-semibold text-amber-800">
                              {formatCurrency(p.revenue, currency)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">
                        Add multiple products to compare weaker SKUs.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </Card>

            <Card
              title="Campaign Performance & Recent Campaigns"
              subtitle={`Logged Revenue: ${formatCurrency(campPerf.totalLoggedRevenue, currency)} • Spend: ${formatCurrency(campPerf.totalLoggedCost, currency)} • Avg ROI: ${campPerf.averageRoiPercentage || 0}%`}
              action={
                <Link
                  to="/performance"
                  className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  Performance →
                </Link>
              }
            >
              {campPerf.recentCampaigns?.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No campaigns created yet. Launch a campaign in Campaign Generator.
                </p>
              ) : (
                <div className="space-y-2">
                  {campPerf.recentCampaigns.map((c) => (
                    <Link
                      key={c.id}
                      to={`/campaigns/${c.id}`}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{c.title}</p>
                        <p className="capitalize text-slate-500">{c.status.replace('_', ' ')}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-slate-900">
                          {formatCurrency(c.revenue, currency)}
                        </p>
                        <p className="text-slate-500">
                          {c.roiPercentage !== null ? `${c.roiPercentage}% ROI` : 'No results yet'}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card
              title="Influencer Shortlist"
              subtitle={`${infSummary.shortlistedCount || 0} shortlisted • ${infSummary.contactedManuallyCount || 0} contacted manually • ${infSummary.agreedCount || 0} agreed`}
              action={
                <Link
                  to="/influencers/shortlist"
                  className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  View Shortlist →
                </Link>
              }
            >
              {infSummary.topShortlisted?.length === 0 ? (
                <div className="flex items-center justify-between text-sm text-slate-500">
                  <span>No influencers shortlisted yet.</span>
                  <Link
                    to="/influencers"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Discover Creators
                  </Link>
                </div>
              ) : (
                <div className="space-y-2">
                  {infSummary.topShortlisted.map((inf) => (
                    <div
                      key={inf.recommendationId}
                      className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{inf.name}</span>{' '}
                        <span className="text-slate-500">{inf.handle}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-700">
                          ~{formatCurrency(inf.estimatedFairFee, currency)}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 capitalize text-slate-600 shadow-sm">
                          {inf.status.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card title="Recent Activity" subtitle="Latest actions across sales, campaigns, posters, and memory">
              {dashboard.recentActivity?.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No recent activity recorded yet. Start by adding sales or generating a campaign.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {dashboard.recentActivity.map((act, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 text-xs">
                      <Activity className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-slate-900">{act.title}</p>
                        <p className="truncate text-slate-500">{act.detail}</p>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {new Date(act.timestamp).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
