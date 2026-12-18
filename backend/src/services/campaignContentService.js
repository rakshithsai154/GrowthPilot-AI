import { z } from 'zod';
import { getDb } from '../config/db.js';
import { AppError } from '../utils/response.js';
import * as llmClient from './llmClient.js';
import * as salesService from './salesService.js';
import {
  buildCampaignStrategyPrompts,
  buildInstagramContentPrompts,
  buildWhatsAppContentPrompts
} from '../prompts/campaignPrompts.js';

export const ALLOWED_CAMPAIGN_STATUSES = [
  'draft',
  'assets_ready',
  'manually_published',
  'completed',
  'archived'
];

export const ALLOWED_TARGET_CHANNELS = ['instagram', 'whatsapp'];

let optionalPosterGenerator = null;
let optionalHindsightRecallProvider = null;

export function registerPosterGenerator(fn) {
  optionalPosterGenerator = fn;
}

export function registerCampaignHindsightProvider(fn) {
  optionalHindsightRecallProvider = fn;
}

function safeParseJson(text, fallback) {
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

function formatCampaignRow(row) {
  return {
    id: row.id,
    businessId: row.business_id,
    title: row.title,
    goal: row.goal,
    targetProduct: row.target_product,
    targetAudience: row.target_audience,
    offerDetails: row.offer_details,
    budget: row.budget,
    targetChannels: safeParseJson(row.target_channels_json, ['instagram', 'whatsapp']),
    strategySummary: row.strategy_summary,
    posterPromptBrief: row.poster_prompt_brief,
    hindsightContextUsed: row.hindsight_context_used,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function formatContentRow(row) {
  return {
    id: row.id,
    channel: row.channel,
    variantName: row.variant_name,
    headline: row.headline,
    bodyText: row.body_text,
    hashtags: safeParseJson(row.hashtags_json, []),
    callToAction: row.call_to_action,
    tone: row.tone,
    createdAt: row.created_at
  };
}

async function recallHindsightForCampaign(business, query) {
  if (typeof optionalHindsightRecallProvider !== 'function') {
    return '';
  }
  try {
    const res = await optionalHindsightRecallProvider(business, query);
    if (res?.memories?.length > 0) {
      return res.memories.map((m) => m.text).join(' | ');
    }
  } catch {
    // Non-blocking fallback
  }
  return '';
}

function assertValidTargetChannels(channels) {
  if (!Array.isArray(channels) || channels.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid campaign payload', [
      { field: 'targetChannels', issue: "Allowed values are 'instagram' and 'whatsapp' only" }
    ]);
  }
  const invalid = channels.filter((c) => !ALLOWED_TARGET_CHANNELS.includes(c));
  if (invalid.length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid campaign payload', [
      { field: 'targetChannels', issue: "Allowed values are 'instagram' and 'whatsapp' only" }
    ]);
  }
}

export function createCampaign(businessId, payload) {
  const db = getDb();
  const targetChannels = payload.targetChannels || ['instagram', 'whatsapp'];
  assertValidTargetChannels(targetChannels);

  const now = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO campaigns (
        business_id, title, goal, target_product, target_audience, offer_details,
        budget, target_channels_json, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)`
    )
    .run(
      businessId,
      payload.title.trim(),
      payload.goal.trim(),
      payload.targetProduct?.trim() || null,
      payload.targetAudience?.trim() || null,
      payload.offerDetails?.trim() || null,
      Number(payload.budget ?? 0),
      JSON.stringify(targetChannels),
      now,
      now
    );

  const created = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(info.lastInsertRowid);
  return formatCampaignRow(created);
}

export function listCampaigns(businessId, query = {}) {
  const db = getDb();
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const offset = (page - 1) * limit;

  const conditions = ['c.business_id = ?'];
  const params = [businessId];

  if (query.status) {
    if (!ALLOWED_CAMPAIGN_STATUSES.includes(query.status)) {
      throw new AppError(400, 'INVALID_CAMPAIGN_STATUS', `Unsupported campaign status '${query.status}'`, [
        {
          field: 'status',
          issue: `Allowed values: ${ALLOWED_CAMPAIGN_STATUSES.join(', ')}`
        }
      ]);
    }
    conditions.push('c.status = ?');
    params.push(query.status);
  }

  const whereClause = conditions.join(' AND ');
  const totalRow = db
    .prepare(`SELECT COUNT(*) AS total FROM campaigns c WHERE ${whereClause}`)
    .get(...params);

  const rows = db
    .prepare(
      `SELECT
         c.*,
         (SELECT COUNT(*) FROM posters p WHERE p.campaign_id = c.id) AS postersCount,
         (SELECT COUNT(*) FROM campaign_contents cc WHERE cc.campaign_id = c.id) AS contentsCount,
         (SELECT COUNT(*) FROM campaign_results cr WHERE cr.campaign_id = c.id) AS resultsCount
       FROM campaigns c
       WHERE ${whereClause}
       ORDER BY c.created_at DESC, c.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  const totalItems = totalRow?.total ?? 0;

  return {
    items: rows.map((row) => ({
      ...formatCampaignRow(row),
      postersCount: row.postersCount,
      contentsCount: row.contentsCount,
      hasLoggedResults: row.resultsCount > 0
    })),
    pagination: {
      page,
      limit,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / limit))
    }
  };
}

export function getCampaignDetails(businessId, campaignId) {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM campaigns WHERE id = ? AND business_id = ?')
    .get(campaignId, businessId);

  if (!row) {
    throw new AppError(
      404,
      'CAMPAIGN_NOT_FOUND',
      `Campaign with id ${campaignId} was not found for business ${businessId}`,
      []
    );
  }

  const contents = db
    .prepare('SELECT * FROM campaign_contents WHERE campaign_id = ? ORDER BY id DESC')
    .all(campaignId)
    .map(formatContentRow);

  const posters = db
    .prepare('SELECT * FROM posters WHERE campaign_id = ? ORDER BY created_at DESC')
    .all(campaignId)
    .map((p) => ({
      id: p.id,
      title: p.title,
      aspectRatio: p.aspect_ratio,
      stylePreset: p.style_preset,
      imageProvider: p.image_provider,
      previewUrl: `/api/v1/posters/${p.id}/file`,
      downloadUrl: `/api/v1/posters/${p.id}/download`,
      downloadCount: p.download_count,
      createdAt: p.created_at
    }));

  const results = db
    .prepare('SELECT * FROM campaign_results WHERE campaign_id = ? ORDER BY created_at DESC')
    .all(campaignId)
    .map((r) => ({
      id: r.id,
      channelUsed: r.channel_used,
      reach: r.reach,
      views: r.views,
      clicks: r.clicks,
      enquiries: r.enquiries,
      likes: r.likes,
      comments: r.comments,
      shares: r.shares,
      orders: r.orders,
      revenue: r.revenue,
      campaignCost: r.campaign_cost,
      roiPercentage: r.roi_percentage,
      reportedPeriod: r.reported_period,
      qualitativeNotes: r.qualitative_notes,
      hindsightRetained: Boolean(r.hindsight_retained),
      createdAt: r.created_at
    }));

  return {
    campaign: formatCampaignRow(row),
    instagramContents: contents.filter((c) => c.channel === 'instagram'),
    whatsappContents: contents.filter((c) => c.channel === 'whatsapp'),
    posters,
    results
  };
}

export function updateCampaign(businessId, campaignId, payload) {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM campaigns WHERE id = ? AND business_id = ?')
    .get(campaignId, businessId);

  if (!existing) {
    throw new AppError(
      404,
      'CAMPAIGN_NOT_FOUND',
      `Campaign with id ${campaignId} was not found for business ${businessId}`,
      []
    );
  }

  if (payload.status !== undefined && !ALLOWED_CAMPAIGN_STATUSES.includes(payload.status)) {
    throw new AppError(
      400,
      'INVALID_CAMPAIGN_STATUS',
      `Unsupported campaign status '${payload.status}'`,
      [
        {
          field: 'status',
          issue: `Allowed values: ${ALLOWED_CAMPAIGN_STATUSES.join(', ')}`
        }
      ]
    );
  }

  if (payload.targetChannels !== undefined) {
    assertValidTargetChannels(payload.targetChannels);
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE campaigns SET
      title = ?,
      goal = ?,
      target_product = ?,
      target_audience = ?,
      offer_details = ?,
      budget = ?,
      target_channels_json = ?,
      status = ?,
      updated_at = ?
     WHERE id = ? AND business_id = ?`
  ).run(
    (payload.title ?? existing.title).trim(),
    (payload.goal ?? existing.goal).trim(),
    payload.targetProduct !== undefined
      ? (payload.targetProduct?.trim() || null)
      : existing.target_product,
    payload.targetAudience !== undefined
      ? (payload.targetAudience?.trim() || null)
      : existing.target_audience,
    payload.offerDetails !== undefined
      ? (payload.offerDetails?.trim() || null)
      : existing.offer_details,
    payload.budget !== undefined ? Number(payload.budget) : existing.budget,
    payload.targetChannels !== undefined
      ? JSON.stringify(payload.targetChannels)
      : existing.target_channels_json,
    payload.status ?? existing.status,
    now,
    campaignId,
    businessId
  );

  const updated = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
  return formatCampaignRow(updated);
}

const llmCampaignSchema = z.object({
  strategySummary: z.string().min(10),
  concept: z.string().optional().default(''),
  suggestedDuration: z.string().optional().default(''),
  budgetAllocation: z.string().optional().default(''),
  influencerSuggestions: z.string().optional().default(''),
  successMetrics: z.array(z.string()).optional().default([]),
  posterPromptBrief: z.string().min(5),
  instagramVariants: z
    .array(
      z.object({
        variantName: z.string(),
        headline: z.string().optional().default(''),
        bodyText: z.string(),
        hashtags: z.array(z.string()).optional().default([]),
        callToAction: z.string().optional().default(''),
        tone: z.string().optional().default('friendly')
      })
    )
    .optional()
    .default([]),
  whatsappVariants: z
    .array(
      z.object({
        variantName: z.string(),
        headline: z.string().optional().default(''),
        bodyText: z.string(),
        callToAction: z.string().optional().default(''),
        tone: z.string().optional().default('friendly')
      })
    )
    .optional()
    .default([])
});

export async function generateCampaign(business, payload) {
  const db = getDb();
  const targetChannels = payload.targetChannels || ['instagram', 'whatsapp'];
  assertValidTargetChannels(targetChannels);

  let existingCampaign = null;
  if (payload.campaignId) {
    existingCampaign = db
      .prepare('SELECT * FROM campaigns WHERE id = ? AND business_id = ?')
      .get(payload.campaignId, business.id);
    if (!existingCampaign) {
      throw new AppError(
        404,
        'CAMPAIGN_NOT_FOUND',
        `Campaign with id ${payload.campaignId} was not found for business ${business.id}`
      );
    }
  }

  const analytics = salesService.getSalesAnalytics(business.id);
  const hindsightContext = await recallHindsightForCampaign(
    business,
    `${payload.goal} ${payload.targetProduct || ''} ${targetChannels.join(' ')}`
  );

  const { systemPrompt, userPrompt } = buildCampaignStrategyPrompts({
    business,
    salesSummary: analytics.summary,
    payload: { ...payload, targetChannels },
    hindsightContext
  });

  const { data: ai } = await llmClient.generateStructuredJson({
    systemPrompt,
    userPrompt,
    schema: llmCampaignSchema,
    temperature: 0.45
  });

  const richStrategySummary = [
    ai.strategySummary,
    ai.suggestedDuration ? `Duration: ${ai.suggestedDuration}.` : '',
    ai.budgetAllocation ? `Budget plan: ${ai.budgetAllocation}.` : ''
  ]
    .filter(Boolean)
    .join(' ');

  const now = new Date().toISOString();

  const { campaignRow, igRows, waRows } = db.transaction(() => {
    let campId;
    if (existingCampaign) {
      campId = existingCampaign.id;
      db.prepare(
        `UPDATE campaigns SET
          title = ?, goal = ?, target_product = ?, target_audience = ?, offer_details = ?,
          budget = ?, target_channels_json = ?, strategy_summary = ?, poster_prompt_brief = ?,
          hindsight_context_used = ?, status = 'assets_ready', updated_at = ?
         WHERE id = ?`
      ).run(
        payload.title.trim(),
        payload.goal.trim(),
        payload.targetProduct?.trim() || null,
        payload.targetAudience?.trim() || null,
        payload.offerDetails?.trim() || null,
        Number(payload.budget ?? 0),
        JSON.stringify(targetChannels),
        richStrategySummary,
        ai.posterPromptBrief,
        hindsightContext || null,
        now,
        campId
      );
    } else {
      const info = db
        .prepare(
          `INSERT INTO campaigns (
            business_id, title, goal, target_product, target_audience, offer_details,
            budget, target_channels_json, strategy_summary, poster_prompt_brief,
            hindsight_context_used, status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'assets_ready', ?, ?)`
        )
        .run(
          business.id,
          payload.title.trim(),
          payload.goal.trim(),
          payload.targetProduct?.trim() || null,
          payload.targetAudience?.trim() || null,
          payload.offerDetails?.trim() || null,
          Number(payload.budget ?? 0),
          JSON.stringify(targetChannels),
          richStrategySummary,
          ai.posterPromptBrief,
          hindsightContext || null,
          now,
          now
        );
      campId = info.lastInsertRowid;
    }

    const insertContent = db.prepare(
      `INSERT INTO campaign_contents (
        campaign_id, channel, variant_name, headline, body_text, hashtags_json, call_to_action, tone, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const insertedIg = [];
    if (targetChannels.includes('instagram')) {
      for (const v of ai.instagramVariants) {
        const res = insertContent.run(
          campId,
          'instagram',
          v.variantName,
          v.headline || null,
          v.bodyText,
          JSON.stringify(v.hashtags || []),
          v.callToAction || null,
          v.tone || business.brandTone,
          now
        );
        insertedIg.push(db.prepare('SELECT * FROM campaign_contents WHERE id = ?').get(res.lastInsertRowid));
      }
    }

    const insertedWa = [];
    if (targetChannels.includes('whatsapp')) {
      for (const v of ai.whatsappVariants) {
        const res = insertContent.run(
          campId,
          'whatsapp',
          v.variantName,
          v.headline || null,
          v.bodyText,
          '[]',
          v.callToAction || null,
          v.tone || business.brandTone,
          now
        );
        insertedWa.push(db.prepare('SELECT * FROM campaign_contents WHERE id = ?').get(res.lastInsertRowid));
      }
    }

    return {
      campaignRow: db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campId),
      igRows: insertedIg,
      waRows: insertedWa
    };
  })();

  let poster = null;
  if (payload.generatePoster && typeof optionalPosterGenerator === 'function') {
    try {
      poster = await optionalPosterGenerator(business, {
        campaignId: campaignRow.id,
        title: `${campaignRow.title} — ${payload.posterAspectRatio || '4:5'}`,
        headlineText: payload.offerDetails || campaignRow.title,
        subheadlineText: `${business.name}${payload.targetProduct ? ` • ${payload.targetProduct}` : ''}`,
        visualPrompt: ai.posterPromptBrief,
        aspectRatio: payload.posterAspectRatio || '4:5',
        stylePreset: payload.posterStyle || 'warm editorial'
      });
    } catch {
      poster = null;
    }
  }

  return {
    campaign: {
      ...formatCampaignRow(campaignRow),
      strategyDetails: {
        concept: ai.concept,
        suggestedDuration: ai.suggestedDuration,
        budgetAllocation: ai.budgetAllocation,
        influencerSuggestions: ai.influencerSuggestions,
        successMetrics: ai.successMetrics
      }
    },
    instagramContents: igRows.map(formatContentRow),
    whatsappContents: waRows.map(formatContentRow),
    poster,
    manualPublishingReminder:
      'Auto-posting is disabled. Download your poster and copy captions/messages to publish manually on Instagram and WhatsApp.'
  };
}

const llmIgVariantsSchema = z.object({
  variants: z
    .array(
      z.object({
        variantName: z.string(),
        headline: z.string().optional().default(''),
        caption: z.string().min(5),
        hashtags: z.array(z.string()).optional().default([]),
        callToAction: z.string().optional().default(''),
        tone: z.string().optional().default('warm')
      })
    )
    .min(1)
});

export async function generateInstagramContent(business, campaignId, payload) {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM campaigns WHERE id = ? AND business_id = ?')
    .get(campaignId, business.id);

  if (!row) {
    throw new AppError(
      404,
      'CAMPAIGN_NOT_FOUND',
      `Campaign with id ${campaignId} was not found for business ${business.id}`
    );
  }

  const campaign = formatCampaignRow(row);
  const hindsightContext = await recallHindsightForCampaign(
    business,
    `Instagram ${payload.format} for ${campaign.title} ${campaign.targetProduct || ''}`
  );

  const { systemPrompt, userPrompt } = buildInstagramContentPrompts({
    business,
    campaign,
    payload,
    hindsightContext
  });

  const { data: ai } = await llmClient.generateStructuredJson({
    systemPrompt,
    userPrompt,
    schema: llmIgVariantsSchema,
    temperature: 0.55
  });

  const now = new Date().toISOString();
  const savedVariants = db.transaction(() => {
    const stmt = db.prepare(
      `INSERT INTO campaign_contents (
        campaign_id, channel, variant_name, headline, body_text, hashtags_json, call_to_action, tone, created_at
      ) VALUES (?, 'instagram', ?, ?, ?, ?, ?, ?, ?)`
    );

    return ai.variants.slice(0, payload.variantsCount).map((v) => {
      const tags = payload.includeHashtags ? v.hashtags : [];
      const info = stmt.run(
        campaignId,
        v.variantName,
        v.headline || null,
        v.caption,
        JSON.stringify(tags),
        v.callToAction || null,
        v.tone || payload.tone || business.brandTone,
        now
      );
      return {
        id: info.lastInsertRowid,
        variantName: v.variantName,
        headline: v.headline,
        caption: v.caption,
        hashtags: tags,
        callToAction: v.callToAction,
        tone: v.tone || payload.tone || business.brandTone
      };
    });
  })();

  return {
    campaignId,
    channel: 'instagram',
    variants: savedVariants,
    manualActionNotice:
      'Copy captions and hashtags to post manually on Instagram. Auto-posting and scheduling are not supported.'
  };
}

const llmWaVariantsSchema = z.object({
  variants: z
    .array(
      z.object({
        variantName: z.string(),
        headline: z.string().optional().default(''),
        messageText: z.string().min(5),
        callToAction: z.string().optional().default(''),
        tone: z.string().optional().default('friendly')
      })
    )
    .min(1)
});

export async function generateWhatsAppContent(business, campaignId, payload) {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM campaigns WHERE id = ? AND business_id = ?')
    .get(campaignId, business.id);

  if (!row) {
    throw new AppError(
      404,
      'CAMPAIGN_NOT_FOUND',
      `Campaign with id ${campaignId} was not found for business ${business.id}`
    );
  }

  const campaign = formatCampaignRow(row);
  const hindsightContext = await recallHindsightForCampaign(
    business,
    `WhatsApp ${payload.audienceSegment} for ${campaign.title} ${campaign.targetProduct || ''}`
  );

  const { systemPrompt, userPrompt } = buildWhatsAppContentPrompts({
    business,
    campaign,
    payload,
    hindsightContext
  });

  const { data: ai } = await llmClient.generateStructuredJson({
    systemPrompt,
    userPrompt,
    schema: llmWaVariantsSchema,
    temperature: 0.55
  });

  const now = new Date().toISOString();
  const savedVariants = db.transaction(() => {
    const stmt = db.prepare(
      `INSERT INTO campaign_contents (
        campaign_id, channel, variant_name, headline, body_text, hashtags_json, call_to_action, tone, created_at
      ) VALUES (?, 'whatsapp', ?, ?, ?, '[]', ?, ?, ?)`
    );

    return ai.variants.slice(0, payload.variantsCount).map((v) => {
      const info = stmt.run(
        campaignId,
        v.variantName,
        v.headline || null,
        v.messageText,
        v.callToAction || null,
        v.tone || payload.tone || business.brandTone,
        now
      );
      return {
        id: info.lastInsertRowid,
        variantName: v.variantName,
        headline: v.headline,
        messageText: v.messageText,
        callToAction: v.callToAction,
        tone: v.tone || payload.tone || business.brandTone
      };
    });
  })();

  return {
    campaignId,
    channel: 'whatsapp',
    variants: savedVariants,
    manualActionNotice:
      'Copy message drafts to send manually via WhatsApp. Automatic WhatsApp messaging is disabled.'
  };
}
