import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Building2,
  Calendar,
  DollarSign,
  Package,
  ShoppingBag,
  TrendingDown,
  TrendingUp
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';
import { useBusiness } from '../context/BusinessContext';
import * as salesApi from '../api/salesApi';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/common/Card';
import { StatTile } from '../components/common/StatTile';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { SalesTrendChart } from '../components/sales/SalesTrendChart';
import { inputClassName } from '../components/common/FormField';
import { formatChannel, formatCurrency, formatNumber } from '../utils/formatters';

export default function SalesAnalyticsPage() {
  const { activeBusiness } = useBusiness();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    granularity: 'daily',
    category: '',
    channel: ''
  });

  const loadAnalytics = useCallback(async () => {
    if (!activeBusiness) return;
    setLoading(true);
    setError(null);
    try {
      const params = { granularity: filters.granularity };
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;
      if (filters.category.trim()) params.category = filters.category.trim();
      if (filters.channel) params.channel = filters.channel;

      const data = await salesApi.getSalesAnalytics(activeBusiness.id, params);
      setAnalytics(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [activeBusiness, filters]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (!activeBusiness) {
    return (
      <EmptyState
        icon={Building2}
        title="Select or create a business first"
        description="Sales analytics are calculated per business profile."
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

  const currency = activeBusiness.currency;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Analytics"
        description={`Deterministic SQL revenue, orders, channel mix, product rankings, and weekday trends for ${activeBusiness.name}.`}
        actions={
          <Link
            to="/sales"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Manage Sales Records
          </Link>
        }
      />

      <Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input
            type="date"
            aria-label="Analytics start date"
            value={filters.startDate}
            onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value }))}
            className={inputClassName}
          />
          <input
            type="date"
            aria-label="Analytics end date"
            value={filters.endDate}
            onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value }))}
            className={inputClassName}
          />
          <select
            aria-label="Trend granularity"
            value={filters.granularity}
            onChange={(e) => setFilters((p) => ({ ...p, granularity: e.target.value }))}
            className={inputClassName}
          >
            <option value="daily">Daily Trend</option>
            <option value="weekly">Weekly Trend</option>
          </select>
          <input
            type="text"
            value={filters.category}
            onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value }))}
            placeholder="Filter category..."
            className={inputClassName}
          />
          <select
            aria-label="Filter channel"
            value={filters.channel}
            onChange={(e) => setFilters((p) => ({ ...p, channel: e.target.value }))}
            className={inputClassName}
          >
            <option value="">All Channels</option>
            <option value="in_store">In-Store</option>
            <option value="whatsapp_manual">WhatsApp (Manual)</option>
            <option value="instagram_manual">Instagram (Manual)</option>
            <option value="website">Website</option>
            <option value="other">Other</option>
          </select>
          <button
            type="button"
            onClick={() =>
              setFilters({
                startDate: '',
                endDate: '',
                granularity: 'daily',
                category: '',
                channel: ''
              })
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Reset Range
          </button>
        </div>
      </Card>

      <ErrorBanner error={error} onRetry={loadAnalytics} />

      {loading ? (
        <LoadingSpinner label="Computing deterministic sales metrics..." />
      ) : analytics && analytics.summary.totalOrders === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No sales data in this period"
          description="Add or import sales records in Sales Management to see revenue trends, top products, and weekday insights."
          action={
            <Link
              to="/sales"
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Add Sales Data
            </Link>
          }
        />
      ) : analytics ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile
              label="Total Revenue"
              value={formatCurrency(analytics.summary.totalRevenue, currency)}
              trend={analytics.summary.revenueGrowthPercent}
              subtext={`${analytics.period.startDate} to ${analytics.period.endDate}`}
              icon={DollarSign}
            />
            <StatTile
              label="Total Orders"
              value={formatNumber(analytics.summary.totalOrders)}
              subtext="Completed transactions"
              icon={ShoppingBag}
            />
            <StatTile
              label="Units Sold"
              value={formatNumber(analytics.summary.totalUnitsSold)}
              subtext="Total item quantity"
              icon={Package}
            />
            <StatTile
              label="Average Order Value"
              value={formatCurrency(analytics.summary.averageOrderValue, currency)}
              subtext="Revenue divided by orders"
              icon={TrendingUp}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card
              title="Revenue Trend"
              subtitle={`Granularity: ${analytics.period.granularity}`}
              className="lg:col-span-2"
            >
              <SalesTrendChart data={analytics.trend} currency={currency} />
            </Card>

            <Card
              title="Strong & Weak Weekdays"
              subtitle="Average daily revenue by weekday"
            >
              <div className="space-y-4">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-700">
                    <TrendingUp className="h-4 w-4" />
                    Strongest Weekday
                  </div>
                  <p className="mt-1 text-lg font-bold text-emerald-950">
                    {analytics.weekdayPerformance?.strongestDay?.day || 'N/A'}
                  </p>
                  <p className="text-xs text-emerald-800">
                    Avg{' '}
                    {formatCurrency(
                      analytics.weekdayPerformance?.strongestDay?.avgRevenue || 0,
                      currency
                    )}
                    /day
                  </p>
                </div>

                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-amber-700">
                    <TrendingDown className="h-4 w-4" />
                    Weakest Weekday
                  </div>
                  <p className="mt-1 text-lg font-bold text-amber-950">
                    {analytics.weekdayPerformance?.weakestDay?.day || 'N/A'}
                  </p>
                  <p className="text-xs text-amber-800">
                    Avg{' '}
                    {formatCurrency(
                      analytics.weekdayPerformance?.weakestDay?.avgRevenue || 0,
                      currency
                    )}
                    /day
                  </p>
                </div>

                {analytics.weekdayPerformance?.breakdown?.length > 0 && (
                  <div className="space-y-1.5 pt-2 text-xs">
                    {analytics.weekdayPerformance.breakdown.map((d) => (
                      <div key={d.day} className="flex items-center justify-between text-slate-600">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {d.day}
                        </span>
                        <span className="font-semibold text-slate-900">
                          {formatCurrency(d.avgRevenue, currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Channel Breakdown" subtitle="Revenue share across sales channels">
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.channelBreakdown.map((c) => ({
                      ...c,
                      label: formatChannel(c.channel)
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                    <Tooltip
                      formatter={(val) => [formatCurrency(val, currency), 'Revenue']}
                      contentStyle={{ borderRadius: '0.5rem', fontSize: '0.75rem' }}
                    />
                    <Bar dataKey="revenue" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card title="Category Mix" subtitle="Share of revenue by product category">
              <div className="space-y-3">
                {analytics.categoryBreakdown.map((cat) => (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-800">{cat.category}</span>
                      <span className="text-slate-600">
                        {formatCurrency(cat.revenue, currency)} ({cat.sharePercent}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-brand-600"
                        style={{ width: `${Math.min(100, cat.sharePercent)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Top-Selling Products" subtitle="Highest revenue performers">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">Product</th>
                      <th className="px-3 py-2.5">Category</th>
                      <th className="px-3 py-2.5 text-right">Units</th>
                      <th className="px-3 py-2.5 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analytics.topProducts.map((p) => (
                      <tr key={p.productName}>
                        <td className="px-3 py-2.5 font-medium text-slate-900">{p.productName}</td>
                        <td className="px-3 py-2.5 text-slate-500">{p.category}</td>
                        <td className="px-3 py-2.5 text-right text-slate-700">
                          {formatNumber(p.units)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-emerald-700">
                          {formatCurrency(p.revenue, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card title="Weak / Low-Revenue Products" subtitle="Products needing bundling or promotion">
              {analytics.weakProducts && analytics.weakProducts.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2.5">Product</th>
                        <th className="px-3 py-2.5">Category</th>
                        <th className="px-3 py-2.5 text-right">Units</th>
                        <th className="px-3 py-2.5 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {analytics.weakProducts.map((p) => (
                        <tr key={p.productName}>
                          <td className="px-3 py-2.5 font-medium text-slate-900">{p.productName}</td>
                          <td className="px-3 py-2.5 text-slate-500">{p.category}</td>
                          <td className="px-3 py-2.5 text-right text-slate-700">
                            {formatNumber(p.units)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold text-amber-700">
                            {formatCurrency(p.revenue, currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  Add multiple products to compare strong vs. weak product performance.
                </p>
              )}
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
