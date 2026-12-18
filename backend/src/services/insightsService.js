import { z } from 'zod';
import { getDb } from '../config/db.js';
import { AppError } from '../utils/response.js';
import * as salesService from './salesService.js';
import * as llmClient from './llmClient.js';
import { buildInsightsPrompts } from '../prompts/insightsPrompts.js';

const llmInsightSchema = z.object({
  executiveSummary: z.string().min(10),
  strongPeriods: z
    .array(
      z.object({
        label: z.string(),
        avgRevenue: z.coerce.number().optional().default(0),
        driver: z.string()
      })
    )
    .default([]),
  weakPeriods: z
    .array(
      z.object({
        label: z.string(),
        avgRevenue: z.coerce.number().optional().default(0),
        cause: z.string()
      })
    )
    .default([]),
  growthInsights: z
    .array(
      z.object({
        title: z.string(),
        observation: z.string(),
        opportunity: z.string()
      })
    )
    .default([]),
  marketingRecommendations: z
    .array(
      z.object({
        title: z.string(),
        channel: z.string(),
        rationale: z.string(),
        priority: z.enum(['high', 'medium', 'low']).catch('medium'),
        expectedImpact: z.string()
      })
    )
    .default([]),
  risks: z
    .array(
      z.object({
        title: z.string(),
        mitigation: z.string()
      })
    )
    .default([]),
  suggestedCampaigns: z
    .array(
      z.object({
        title: z.string(),
        goal: z.string(),
        targetProduct: z.string().optional().default(''),
        offerIdea: z.string(),
        channels: z.array(z.string()).default(['instagram', 'whatsapp'])
      })
    )
    .optional()
    .default([]),
  uncertaintyNote: z.string().optional().default('Estimates are directional and depend on execution and seasonality.')
});

let optionalHindsightProvider = null;

/**
 * Allows Phase 9 hindsightService to register without creating circular imports.
 */
export function registerHindsightContextProvider(fn) {
  optionalHindsightProvider = fn;
}

async function fetchHindsightContextIfEnabled(business, focusArea, useHindsightMemory) {
  if (!useHindsightMemory) {
    return { hindsightUsed: false, contextText: '' };
  }

  if (typeof optionalHindsightProvider === 'function') {
    try {
      const result = await optionalHindsightProvider(
        business,
        focusArea || 'sales growth and marketing campaign performance'
      );
      if (result?.memories?.length > 0) {
        const text = result.memories.map((m) => `- ${m.text}`).join('\n');
        return { hindsightUsed: true, contextText: text };
      }
    } catch {
      // Hindsight failure must never break insights generation
    }
  }

  return { hindsightUsed: false, contextText: '' };
}

export async function generateInsights(business, payload = {}) {
  const analytics = salesService.getSalesAnalytics(business.id, {
    startDate: payload.startDate,
    endDate: payload.endDate,
    granularity: 'daily'
  });

  if (!analytics.summary || analytics.summary.totalOrders === 0) {
    throw new AppError(
      400,
      'INSUFFICIENT_SALES_DATA',
      'Not enough sales history in the selected period to generate AI insights. Add or import at least one sales record first.',
      [{ field: 'sales', issue: 'At least 1 sales record is required' }]
    );
  }

  const useHindsight = payload.useHindsightMemory !== false;
  const { hindsightUsed, contextText } = await fetchHindsightContextIfEnabled(
    business,
    payload.focusArea,
    useHindsight
  );

  const { systemPrompt, userPrompt } = buildInsightsPrompts({
    business,
    analytics,
    focusArea: payload.focusArea,
    hindsightContext: contextText
  });

  const { data: aiData, modelName } = await llmClient.generateStructuredJson({
    systemPrompt,
    userPrompt,
    schema: llmInsightSchema,
    temperature: 0.3
  });

  const metricsSnapshot = {
    totalRevenue: analytics.summary.totalRevenue,
    totalOrders: analytics.summary.totalOrders,
    averageOrderValue: analytics.summary.averageOrderValue,
    revenueGrowthPercent: analytics.summary.revenueGrowthPercent
  };

  const fullResponseData = {
    businessId: business.id,
    period: {
      startDate: analytics.period.startDate,
      endDate: analytics.period.endDate
    },
    salesAnalysis: {
      executiveSummary: aiData.executiveSummary,
      metricsSnapshot
    },
    salesPeriods: {
      strongPeriods: aiData.strongPeriods,
      weakPeriods: aiData.weakPeriods
    },
    growthInsights: aiData.growthInsights,
    marketingRecommendations: aiData.marketingRecommendations,
    risks: aiData.risks,
    suggestedCampaigns: aiData.suggestedCampaigns,
    uncertaintyNote: aiData.uncertaintyNote,
    hindsightUsed,
    modelName
  };

  const db = getDb();
  const now = new Date().toISOString();

  const info = db
    .prepare(
      `INSERT INTO business_insights (
        business_id, period_start, period_end, focus_area,
        metrics_snapshot_json, summary, recommendations_json, risks_json,
        analysis_payload_json, hindsight_used, model_name, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      business.id,
      analytics.period.startDate,
      analytics.period.endDate,
      payload.focusArea?.trim() || null,
      JSON.stringify(metricsSnapshot),
      aiData.executiveSummary,
      JSON.stringify(aiData.marketingRecommendations),
      JSON.stringify(aiData.risks),
      JSON.stringify(fullResponseData),
      hindsightUsed ? 1 : 0,
      modelName,
      now
    );

  return {
    id: info.lastInsertRowid,
    ...fullResponseData,
    createdAt: now
  };
}

export function listInsights(businessId, query = {}) {
  const db = getDb();
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));

  const rows = db
    .prepare(
      `SELECT * FROM business_insights
       WHERE business_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT ?`
    )
    .all(businessId, limit);

  const insights = rows.map((row) => {
    let parsedPayload = {};
    try {
      parsedPayload = JSON.parse(row.analysis_payload_json || '{}');
    } catch {
      parsedPayload = {};
    }

    return {
      id: row.id,
      businessId: row.business_id,
      period: {
        startDate: row.period_start,
        endDate: row.period_end
      },
      focusArea: row.focus_area,
      executiveSummary: row.summary,
      salesAnalysis: parsedPayload.salesAnalysis || {
        executiveSummary: row.summary,
        metricsSnapshot: JSON.parse(row.metrics_snapshot_json || '{}')
      },
      salesPeriods: parsedPayload.salesPeriods || { strongPeriods: [], weakPeriods: [] },
      growthInsights: parsedPayload.growthInsights || [],
      marketingRecommendations:
        parsedPayload.marketingRecommendations || JSON.parse(row.recommendations_json || '[]'),
      risks: parsedPayload.risks || JSON.parse(row.risks_json || '[]'),
      suggestedCampaigns: parsedPayload.suggestedCampaigns || [],
      uncertaintyNote: parsedPayload.uncertaintyNote || '',
      hindsightUsed: Boolean(row.hindsight_used),
      modelName: row.model_name,
      createdAt: row.created_at
    };
  });

  return { insights };
}
