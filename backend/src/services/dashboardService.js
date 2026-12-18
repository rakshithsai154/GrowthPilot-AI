import { getDb } from '../config/db.js';
import * as salesService from './salesService.js';

function round2(val) {
  return Math.round((Number(val || 0) + Number.EPSILON) * 100) / 100;
}

function addDays(dateStr, deltaDays) {
  const dt = new Date(`${dateStr}T00:00:00.000Z`);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function safeJsonParse(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

export function getDashboardSummary(business, query = {}) {
  const db = getDb();
  const days = Math.min(365, Math.max(1, Number(query.days) || 30));

  const today = new Date().toISOString().slice(0, 10);
  const maxSaleRow = db
    .prepare('SELECT MAX(sale_date) AS maxDate FROM sales_records WHERE business_id = ?')
    .get(business.id);
  const endDate =
    maxSaleRow?.maxDate && maxSaleRow.maxDate > today ? maxSaleRow.maxDate : today;
  const startDate = addDays(endDate, -(days - 1));

  const prevEnd = addDays(startDate, -1);
  const prevStart = addDays(prevEnd, -(days - 1));

  const salesAnalytics = salesService.getSalesAnalytics(business.id, {
    startDate,
    endDate,
    granularity: 'daily'
  });

  const prevRow = db
    .prepare(
      `SELECT COALESCE(SUM(total_amount), 0) AS prevRevenue
       FROM sales_records
       WHERE business_id = ? AND sale_date >= ? AND sale_date <= ?`
    )
    .get(business.id, prevStart, prevEnd);
  const previousPeriodRevenue = round2(prevRow?.prevRevenue ?? 0);

  // Campaign counts & performance
  const activeCampaignsRow = db
    .prepare(
      `SELECT COUNT(*) AS count FROM campaigns
       WHERE business_id = ? AND status IN ('draft', 'assets_ready', 'manually_published')`
    )
    .get(business.id);

  const totalCampaignsRow = db
    .prepare('SELECT COUNT(*) AS count FROM campaigns WHERE business_id = ?')
    .get(business.id);

  const postersStatsRow = db
    .prepare(
      `SELECT
         COUNT(*) AS generatedCount,
         COALESCE(SUM(CASE WHEN download_count > 0 THEN 1 ELSE 0 END), 0) AS downloadedCount
       FROM posters
       WHERE business_id = ?`
    )
    .get(business.id);

  const campTotalsRow = db
    .prepare(
      `SELECT
         COALESCE(SUM(revenue), 0) AS totalLoggedRevenue,
         COALESCE(SUM(campaign_cost), 0) AS totalLoggedCost
       FROM campaign_results
       WHERE business_id = ?`
    )
    .get(business.id);

  const totalLoggedRevenue = round2(campTotalsRow?.totalLoggedRevenue ?? 0);
  const totalLoggedCost = round2(campTotalsRow?.totalLoggedCost ?? 0);
  const averageRoiPercentage =
    totalLoggedCost > 0
      ? round2(((totalLoggedRevenue - totalLoggedCost) / totalLoggedCost) * 100)
      : 0;

  const recentCampaignRows = db
    .prepare(
      `SELECT
         c.id,
         c.title,
         c.status,
         c.goal,
         c.created_at,
         COALESCE(SUM(cr.revenue), 0) AS revenue,
         COALESCE(SUM(cr.campaign_cost), 0) AS campaignCost
       FROM campaigns c
       LEFT JOIN campaign_results cr ON cr.campaign_id = c.id
       WHERE c.business_id = ?
       GROUP BY c.id
       ORDER BY c.created_at DESC, c.id DESC
       LIMIT 5`
    )
    .all(business.id);

  const recentCampaigns = recentCampaignRows.map((c) => {
    const rev = round2(c.revenue);
    const cost = round2(c.campaignCost);
    return {
      id: c.id,
      title: c.title,
      status: c.status,
      goal: c.goal,
      revenue: rev,
      campaignCost: cost,
      roiPercentage: cost > 0 ? round2(((rev - cost) / cost) * 100) : null,
      createdAt: c.created_at
    };
  });

  // Influencer shortlist summary
  const infCounts = db
    .prepare(
      `SELECT
         SUM(CASE WHEN status = 'shortlisted' THEN 1 ELSE 0 END) AS shortlistedCount,
         SUM(CASE WHEN status = 'contacted_manually' THEN 1 ELSE 0 END) AS contactedManuallyCount,
         SUM(CASE WHEN status = 'agreed' THEN 1 ELSE 0 END) AS agreedCount
       FROM influencer_recommendations
       WHERE business_id = ?`
    )
    .get(business.id);

  const topShortlistedRows = db
    .prepare(
      `SELECT
         r.id AS recommendationId,
         i.name,
         i.handle,
         i.platform,
         r.estimated_fair_price AS estimatedFairFee,
         r.status
       FROM influencer_recommendations r
       JOIN influencers i ON i.id = r.influencer_id
       WHERE r.business_id = ?
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT 4`
    )
    .all(business.id);

  // Latest AI Insight
  const latestInsightRow = db
    .prepare(
      `SELECT id, summary, analysis_payload_json, hindsight_used, created_at
       FROM business_insights
       WHERE business_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT 1`
    )
    .get(business.id);

  let latestInsight = null;
  if (latestInsightRow) {
    const parsed = safeJsonParse(latestInsightRow.analysis_payload_json, {});
    latestInsight = {
      id: latestInsightRow.id,
      executiveSummary: latestInsightRow.summary,
      marketingRecommendations: parsed.marketingRecommendations || [],
      hindsightUsed: Boolean(latestInsightRow.hindsight_used),
      createdAt: latestInsightRow.created_at
    };
  }

  // Recent Activity Feed across modules
  const recentSales = db
    .prepare(
      `SELECT id, product_name AS label, total_amount AS amount, created_at AS ts
       FROM sales_records WHERE business_id = ? ORDER BY created_at DESC LIMIT 3`
    )
    .all(business.id)
    .map((s) => ({
      type: 'sale',
      title: `Sale logged: ${s.label}`,
      detail: `${business.currency} ${round2(s.amount)}`,
      timestamp: s.ts
    }));

  const recentPosters = db
    .prepare(
      `SELECT id, title AS label, aspect_ratio AS ratio, created_at AS ts
       FROM posters WHERE business_id = ? ORDER BY created_at DESC LIMIT 3`
    )
    .all(business.id)
    .map((p) => ({
      type: 'poster',
      title: `Poster created: ${p.label}`,
      detail: `Format ${p.ratio}`,
      timestamp: p.ts
    }));

  const recentMemories = db
    .prepare(
      `SELECT operation, status, payload_summary, created_at AS ts
       FROM hindsight_sync_logs WHERE business_id = ? ORDER BY created_at DESC LIMIT 3`
    )
    .all(business.id)
    .map((m) => ({
      type: 'memory',
      title: `Hindsight ${m.operation} (${m.status})`,
      detail: m.payload_summary,
      timestamp: m.ts
    }));

  const recentActivity = [
    ...recentSales,
    ...recentCampaigns.slice(0, 3).map((c) => ({
      type: 'campaign',
      title: `Campaign: ${c.title}`,
      detail: `Status: ${c.status.replace('_', ' ')}`,
      timestamp: c.createdAt
    })),
    ...recentPosters,
    ...recentMemories
  ]
    .sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)))
    .slice(0, 8);

  return {
    dashboardSummary: {
      periodDays: days,
      totalRevenue: salesAnalytics.summary.totalRevenue,
      revenueGrowthPercent: salesAnalytics.summary.revenueGrowthPercent,
      totalOrders: salesAnalytics.summary.totalOrders,
      averageOrderValue: salesAnalytics.summary.averageOrderValue,
      activeCampaignsCount: activeCampaignsRow?.count ?? 0,
      generatedPostersCount: postersStatsRow?.generatedCount ?? 0,
      downloadedPostersCount: postersStatsRow?.downloadedCount ?? 0
    },
    revenueSummary: {
      currency: business.currency,
      currentPeriodRevenue: salesAnalytics.summary.totalRevenue,
      previousPeriodRevenue,
      averageOrderValue: salesAnalytics.summary.averageOrderValue,
      topChannel: salesAnalytics.channelBreakdown?.[0]?.channel || null
    },
    salesTrends: salesAnalytics.trend.map((t) => ({
      date: t.date,
      revenue: t.revenue,
      orders: t.orders
    })),
    topProducts: salesAnalytics.topProducts,
    weakProducts: salesAnalytics.weakProducts,
    campaignPerformance: {
      totalCampaigns: totalCampaignsRow?.count ?? 0,
      totalLoggedRevenue,
      totalLoggedCost,
      averageRoiPercentage,
      recentCampaigns
    },
    influencerSummary: {
      shortlistedCount: infCounts?.shortlistedCount ?? 0,
      contactedManuallyCount: infCounts?.contactedManuallyCount ?? 0,
      agreedCount: infCounts?.agreedCount ?? 0,
      topShortlisted: topShortlistedRows
    },
    latestInsight,
    recentActivity
  };
}
