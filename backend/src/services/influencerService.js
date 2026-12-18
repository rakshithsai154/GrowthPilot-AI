import { z } from 'zod';
import { getDb } from '../config/db.js';
import { AppError } from '../utils/response.js';
import { calculateInfluencerPricing } from '../utils/pricingCalculator.js';
import * as llmClient from './llmClient.js';
import { buildNegotiationPrompts } from '../prompts/negotiationPrompts.js';

export const SHORTLIST_STATUSES = ['shortlisted', 'contacted_manually', 'agreed', 'declined'];

function safeParseArray(jsonText) {
  try {
    const parsed = JSON.parse(jsonText || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function formatInfluencerRow(row) {
  return {
    id: row.id,
    name: row.name,
    handle: row.handle,
    platform: row.platform,
    category: row.niche,
    location: row.location,
    followersCount: row.followers_count,
    avgViews: row.avg_views,
    engagementRate: row.engagement_rate,
    audienceAgeGroup: row.audience_age_group,
    audienceGenderSplit: row.audience_gender_split,
    estimatedMinRate: row.estimated_min_rate,
    estimatedMaxRate: row.estimated_max_rate,
    currency: row.currency,
    pastBrandCategories: safeParseArray(row.past_brand_categories_json),
    contactReference: row.contact_info,
    bioSummary: row.bio_summary,
    isSample: Boolean(row.is_sample)
  };
}

export function listInfluencers(query = {}) {
  const db = getDb();
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const offset = (page - 1) * limit;

  const minFollowers =
    query.minFollowers !== undefined && query.minFollowers !== '' ? Number(query.minFollowers) : null;
  const maxFollowers =
    query.maxFollowers !== undefined && query.maxFollowers !== '' ? Number(query.maxFollowers) : null;

  if (minFollowers !== null && maxFollowers !== null && minFollowers > maxFollowers) {
    throw new AppError(400, 'VALIDATION_ERROR', 'minFollowers cannot be greater than maxFollowers', [
      { field: 'minFollowers', issue: 'Must be <= maxFollowers' }
    ]);
  }

  const conditions = ['1 = 1'];
  const params = [];

  if (query.location) {
    conditions.push('LOWER(location) LIKE LOWER(?)');
    params.push(`%${String(query.location).trim()}%`);
  }

  const categoryFilter = query.category || query.niche;
  if (categoryFilter) {
    conditions.push('LOWER(niche) LIKE LOWER(?)');
    params.push(`%${String(categoryFilter).trim()}%`);
  }

  if (query.platform) {
    conditions.push('platform = ?');
    params.push(String(query.platform).trim().toLowerCase());
  }

  if (minFollowers !== null && !Number.isNaN(minFollowers)) {
    conditions.push('followers_count >= ?');
    params.push(minFollowers);
  }

  if (maxFollowers !== null && !Number.isNaN(maxFollowers)) {
    conditions.push('followers_count <= ?');
    params.push(maxFollowers);
  }

  if (query.minEngagement !== undefined && query.minEngagement !== '') {
    conditions.push('engagement_rate >= ?');
    params.push(Number(query.minEngagement));
  }

  if (query.maxBudget !== undefined && query.maxBudget !== '') {
    conditions.push('estimated_min_rate <= ?');
    params.push(Number(query.maxBudget));
  }

  if (query.audienceRelevance) {
    const term = `%${String(query.audienceRelevance).trim()}%`;
    conditions.push(
      '(LOWER(COALESCE(audience_age_group, \'\')) LIKE LOWER(?) OR LOWER(niche) LIKE LOWER(?) OR LOWER(COALESCE(bio_summary, \'\')) LIKE LOWER(?) OR LOWER(past_brand_categories_json) LIKE LOWER(?))'
    );
    params.push(term, term, term, term);
  }

  if (query.search) {
    const term = `%${String(query.search).trim()}%`;
    conditions.push(
      '(LOWER(name) LIKE LOWER(?) OR LOWER(handle) LIKE LOWER(?) OR LOWER(niche) LIKE LOWER(?) OR LOWER(location) LIKE LOWER(?) OR LOWER(COALESCE(bio_summary, \'\')) LIKE LOWER(?))'
    );
    params.push(term, term, term, term, term);
  }

  const whereClause = conditions.join(' AND ');

  const totalRow = db
    .prepare(`SELECT COUNT(*) AS total FROM influencers WHERE ${whereClause}`)
    .get(...params);

  const rows = db
    .prepare(
      `SELECT * FROM influencers
       WHERE ${whereClause}
       ORDER BY engagement_rate DESC, followers_count DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  const totalItems = totalRow?.total ?? 0;

  return {
    items: rows.map(formatInfluencerRow),
    pagination: {
      page,
      limit,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / limit))
    },
    datasetNotice:
      'Sample/demo creator profiles for planning and price estimation only. No real influencer outreach is automated.'
  };
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
}

export function recommendInfluencers(business, payload = {}) {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM influencers').all();

  const targetCategory = payload.category || business.category || '';
  const targetLocation = payload.location || business.location || '';
  const targetBudget =
    payload.maxBudget !== undefined && payload.maxBudget !== null
      ? Number(payload.maxBudget)
      : Number(business.monthlyMarketingBudget || 0) || null;
  const preferredPlatform = payload.preferredPlatform ? payload.preferredPlatform.toLowerCase() : null;
  const goalTokens = new Set([
    ...tokenize(payload.goal),
    ...tokenize(targetCategory),
    ...tokenize(business.description),
    ...tokenize(business.targetAudience)
  ]);

  const scored = rows.map((row) => {
    const inf = formatInfluencerRow(row);
    const pricing = calculateInfluencerPricing(inf, ['1 Campaign Post', '2 Story frames'], targetBudget);

    let score = 35; // Base score
    const reasons = [];

    // 1. Niche / Category keyword overlap (+30 max)
    const creatorText = [
      inf.category,
      inf.bioSummary,
      ...(inf.pastBrandCategories || [])
    ]
      .join(' ')
      .toLowerCase();

    let tokenHits = 0;
    for (const token of goalTokens) {
      if (creatorText.includes(token)) tokenHits += 1;
    }

    if (
      targetCategory &&
      (inf.category.toLowerCase().includes(targetCategory.toLowerCase()) ||
        targetCategory.toLowerCase().includes(inf.category.split('&')[0].trim().toLowerCase()))
    ) {
      score += 25;
      reasons.push(`Strong niche alignment (${inf.category})`);
    } else if (tokenHits > 0) {
      const bonus = Math.min(24, tokenHits * 6);
      score += bonus;
      reasons.push('Relevant audience & content focus');
    }

    // 2. Location match (+15)
    if (targetLocation && inf.location.toLowerCase().includes(targetLocation.split(',')[0].trim().toLowerCase())) {
      score += 18;
      reasons.push(`Local audience in ${inf.location}`);
    }

    // 3. Platform preference (+10)
    if (preferredPlatform) {
      if (inf.platform === preferredPlatform || inf.platform === 'multi') {
        score += 10;
      } else {
        score -= 8;
      }
    }

    // 4. Engagement bonus (+12 max)
    if (inf.engagementRate >= 5.5) {
      score += 12;
      reasons.push(`High ${inf.engagementRate}% engagement rate`);
    } else if (inf.engagementRate >= 4.5) {
      score += 7;
      reasons.push(`${inf.engagementRate}% engagement rate`);
    }

    // 5. Budget fit (+10 or penalty)
    if (targetBudget && targetBudget > 0) {
      if (inf.estimatedMinRate <= targetBudget) {
        score += 10;
        reasons.push(`Estimated range fits within ${inf.currency} ${targetBudget} budget`);
      } else {
        score -= 22;
      }
    }

    const matchScore = Math.max(10, Math.min(99, Math.round(score)));
    const fitReason =
      reasons.length > 0
        ? `${reasons.join('; ')}. (Sample creator profile — estimated fee only.)`
        : `${inf.category} creator in ${inf.location} with ${inf.engagementRate}% engagement. (Sample creator profile.)`;

    return {
      influencer: {
        id: inf.id,
        name: inf.name,
        handle: inf.handle,
        platform: inf.platform,
        category: inf.category,
        location: inf.location,
        followersCount: inf.followersCount,
        avgViews: inf.avgViews,
        engagementRate: inf.engagementRate,
        estimatedMinRate: inf.estimatedMinRate,
        estimatedMaxRate: inf.estimatedMaxRate,
        currency: inf.currency,
        isSample: true
      },
      matchScore,
      estimatedFee: pricing.estimatedFairFee,
      pricingFactors: pricing.pricingFactors,
      fitReason
    };
  });

  scored.sort((a, b) => b.matchScore - a.matchScore || b.influencer.engagementRate - a.influencer.engagementRate);

  const limit = Math.min(20, Math.max(1, Number(payload.limit) || 5));
  return {
    recommendations: scored.slice(0, limit)
  };
}

const llmNegotiationSchema = z.object({
  negotiationSuggestions: z.array(z.string().min(5)).min(2).max(6),
  outreachMessageDraft: z.string().min(20)
});

function buildDeterministicNegotiation({ business, influencer, campaignGoal, deliverablesText, pricing }) {
  const suggestions = [
    `Open at ${pricing.currency} ${pricing.openingOffer} (estimated entry point) and pair with complimentary ${business.name} product samples to add perceived value.`,
    `Clearly define deliverables (${deliverablesText}) and request 30-day organic repost rights so you can share their post manually on your profile.`,
    `Offer a performance incentive (e.g., bonus or affiliate perk tied to a unique promo code for ${influencer.handle}) if you want to stay near ${pricing.currency} ${pricing.recommendedOfferMin}.`,
    `Confirm timeline and disclosure requirements upfront; treat ${pricing.currency} ${pricing.recommendedOfferMin}–${pricing.recommendedOfferMax} as an estimated range rather than a fixed quote.`
  ];

  const outreachMessageDraft = `Hi ${influencer.name}! We love your ${influencer.category} content at ${influencer.handle}. We're ${business.name}${business.location ? ` in ${business.location}` : ''} and are planning a campaign around ${campaignGoal || 'our signature products'}. Would you be open to collaborating on ${deliverablesText}? Our estimated starting budget is ${pricing.currency} ${pricing.openingOffer} (plus complimentary products to try). Let us know your current rates and availability!`;

  return {
    negotiationSuggestions: suggestions,
    outreachMessageDraft,
    aiPowered: false
  };
}

export async function negotiateInfluencer(business, influencerId, payload = {}) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM influencers WHERE id = ?').get(influencerId);
  if (!row) {
    throw new AppError(404, 'INFLUENCER_NOT_FOUND', `Influencer with id ${influencerId} was not found`, []);
  }

  const influencer = formatInfluencerRow(row);
  const proposedDeliverables =
    Array.isArray(payload.proposedDeliverables) && payload.proposedDeliverables.length > 0
      ? payload.proposedDeliverables
      : ['1 Instagram Reel', '2 Story frames'];

  const pricing = calculateInfluencerPricing(influencer, proposedDeliverables, payload.targetBudget);
  const deliverablesText = proposedDeliverables.join(' + ');

  let negotiationContent;
  if (llmClient.isLlmConfigured()) {
    try {
      const { systemPrompt, userPrompt } = buildNegotiationPrompts({
        business,
        influencer,
        campaignGoal: payload.campaignGoal,
        proposedDeliverables,
        pricing
      });
      const { data } = await llmClient.generateStructuredJson({
        systemPrompt,
        userPrompt,
        schema: llmNegotiationSchema,
        temperature: 0.4
      });
      negotiationContent = { ...data, aiPowered: true };
    } catch {
      negotiationContent = buildDeterministicNegotiation({
        business,
        influencer,
        campaignGoal: payload.campaignGoal,
        deliverablesText,
        pricing
      });
    }
  } else {
    negotiationContent = buildDeterministicNegotiation({
      business,
      influencer,
      campaignGoal: payload.campaignGoal,
      deliverablesText,
      pricing
    });
  }

  const now = new Date().toISOString();
  const fitReason = `Estimated fair fee ${pricing.currency} ${pricing.estimatedFairFee} for ${deliverablesText} (${influencer.engagementRate}% engagement, ${influencer.location}).`;

  const campaignId = payload.campaignId ? Number(payload.campaignId) : null;
  if (campaignId) {
    const camp = db
      .prepare('SELECT id FROM campaigns WHERE id = ? AND business_id = ?')
      .get(campaignId, business.id);
    if (!camp) {
      throw new AppError(
        404,
        'CAMPAIGN_NOT_FOUND',
        `Campaign with id ${campaignId} was not found for business ${business.id}`
      );
    }
  }

  const info = db
    .prepare(
      `INSERT INTO influencer_recommendations (
        business_id, influencer_id, campaign_id, match_score, fit_reason,
        estimated_fair_price, recommended_offer_min, recommended_offer_max,
        negotiation_points_json, outreach_draft, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'shortlisted', ?, ?)`
    )
    .run(
      business.id,
      influencer.id,
      campaignId,
      85,
      fitReason,
      pricing.estimatedFairFee,
      pricing.recommendedOfferMin,
      pricing.recommendedOfferMax,
      JSON.stringify(negotiationContent.negotiationSuggestions),
      negotiationContent.outreachMessageDraft,
      now,
      now
    );

  return {
    recommendationId: info.lastInsertRowid,
    businessId: business.id,
    influencerId: influencer.id,
    influencer: {
      id: influencer.id,
      name: influencer.name,
      handle: influencer.handle,
      platform: influencer.platform,
      category: influencer.category,
      location: influencer.location,
      followersCount: influencer.followersCount,
      engagementRate: influencer.engagementRate,
      contactReference: influencer.contactReference,
      isSample: true
    },
    pricing: {
      currency: pricing.currency,
      baselineCpmRate: pricing.baselineCpmRate,
      estimatedFairFee: pricing.estimatedFairFee,
      openingOffer: pricing.openingOffer,
      recommendedOfferMin: pricing.recommendedOfferMin,
      recommendedOfferMax: pricing.recommendedOfferMax,
      pricingFactors: pricing.pricingFactors,
      isEstimate: true,
      estimateDisclaimer: pricing.estimateDisclaimer
    },
    negotiationSuggestions: negotiationContent.negotiationSuggestions,
    outreachMessageDraft: negotiationContent.outreachMessageDraft,
    aiPowered: negotiationContent.aiPowered,
    status: 'shortlisted',
    manualActionNotice:
      'Copy this outreach draft to contact the influencer manually. GrowthPilot AI does not send messages or process payments.'
  };
}

export function getShortlist(businessId, query = {}) {
  const db = getDb();
  const conditions = ['r.business_id = ?'];
  const params = [businessId];

  if (query.status) {
    if (!SHORTLIST_STATUSES.includes(query.status)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid shortlist status filter', [
        { field: 'status', issue: `Must be one of: ${SHORTLIST_STATUSES.join(', ')}` }
      ]);
    }
    conditions.push('r.status = ?');
    params.push(query.status);
  }

  const rows = db
    .prepare(
      `SELECT
         r.id AS recommendationId,
         r.influencer_id AS influencerId,
         r.campaign_id AS campaignId,
         r.fit_reason AS fitReason,
         r.estimated_fair_price AS estimatedFairFee,
         r.recommended_offer_min AS recommendedOfferMin,
         r.recommended_offer_max AS recommendedOfferMax,
         r.negotiation_points_json AS negotiationPointsJson,
         r.outreach_draft AS outreachMessageDraft,
         r.status AS status,
         r.created_at AS createdAt,
         r.updated_at AS updatedAt,
         i.name AS name,
         i.handle AS handle,
         i.platform AS platform,
         i.niche AS category,
         i.location AS location,
         i.followers_count AS followersCount,
         i.engagement_rate AS engagementRate,
         i.currency AS currency,
         i.contact_info AS contactReference,
         i.is_sample AS isSample
       FROM influencer_recommendations r
       JOIN influencers i ON i.id = r.influencer_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY r.created_at DESC, r.id DESC`
    )
    .all(...params);

  return {
    shortlist: rows.map((row) => ({
      recommendationId: row.recommendationId,
      influencerId: row.influencerId,
      campaignId: row.campaignId,
      name: row.name,
      handle: row.handle,
      platform: row.platform,
      category: row.category,
      location: row.location,
      followersCount: row.followersCount,
      engagementRate: row.engagementRate,
      currency: row.currency,
      estimatedFairFee: row.estimatedFairFee,
      recommendedOfferMin: row.recommendedOfferMin,
      recommendedOfferMax: row.recommendedOfferMax,
      fitReason: row.fitReason,
      negotiationSuggestions: safeParseArray(row.negotiationPointsJson),
      outreachMessageDraft: row.outreachMessageDraft,
      contactReference: row.contactReference,
      isSample: Boolean(row.isSample),
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt
    }))
  };
}

export function updateShortlistStatus(businessId, recId, status) {
  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM influencer_recommendations WHERE id = ? AND business_id = ?')
    .get(recId, businessId);

  if (!existing) {
    throw new AppError(
      404,
      'SHORTLIST_NOT_FOUND',
      `Shortlist entry with id ${recId} was not found for business ${businessId}`,
      []
    );
  }

  const now = new Date().toISOString();
  db.prepare(
    'UPDATE influencer_recommendations SET status = ?, updated_at = ? WHERE id = ? AND business_id = ?'
  ).run(status, now, recId, businessId);

  return {
    recommendationId: recId,
    status,
    updatedAt: now
  };
}
