import { getDb } from '../config/db.js';
import { AppError } from '../utils/response.js';
import { formatCampaignOutcomeMemory } from '../prompts/memoryPrompts.js';
import * as hindsightService from './hindsightService.js';

export const RESULT_CHANNELS = ['instagram', 'whatsapp', 'both', 'influencer'];

function round2(val) {
  return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
}

function computeRoi(revenue, campaignCost) {
  const cost = Number(campaignCost || 0);
  const rev = Number(revenue || 0);
  if (cost <= 0) return null;
  return round2(((rev - cost) / cost) * 100);
}

function formatResultRow(row) {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    businessId: row.business_id,
    channelUsed: row.channel_used,
    reach: row.reach,
    views: row.views,
    clicks: row.clicks,
    enquiries: row.enquiries,
    likes: row.likes,
    comments: row.comments,
    shares: row.shares,
    orders: row.orders,
    revenue: row.revenue,
    campaignCost: row.campaign_cost,
    roiPercentage: row.roi_percentage,
    reportedPeriod: row.reported_period,
    qualitativeNotes: row.qualitative_notes,
    hindsightRetained: Boolean(row.hindsight_retained),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function logCampaignResult(business, campaignId, payload) {
  const db = getDb();
  const campaignRow = db
    .prepare('SELECT * FROM campaigns WHERE id = ? AND business_id = ?')
    .get(campaignId, business.id);

  if (!campaignRow) {
    throw new AppError(
      404,
      'CAMPAIGN_NOT_FOUND',
      `Campaign with id ${campaignId} was not found for business ${business.id}`,
      []
    );
  }

  const roiPercentage = computeRoi(payload.revenue, payload.campaignCost);
  const now = new Date().toISOString();

  const info = db
    .prepare(
      `INSERT INTO campaign_results (
        campaign_id, business_id, channel_used, reach, views, clicks, enquiries,
        likes, comments, shares, orders, revenue, campaign_cost, roi_percentage,
        qualitative_notes, reported_period, hindsight_retained, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    )
    .run(
      campaignId,
      business.id,
      payload.channelUsed,
      Number(payload.reach ?? 0),
      Number(payload.views ?? 0),
      Number(payload.clicks ?? 0),
      Number(payload.enquiries ?? 0),
      Number(payload.likes ?? 0),
      Number(payload.comments ?? 0),
      Number(payload.shares ?? 0),
      Number(payload.orders ?? 0),
      round2(payload.revenue ?? 0),
      round2(payload.campaignCost ?? 0),
      roiPercentage,
      payload.qualitativeNotes?.trim() || null,
      payload.reportedPeriod?.trim() || null,
      now,
      now
    );

  let row = db.prepare('SELECT * FROM campaign_results WHERE id = ?').get(info.lastInsertRowid);
  let result = formatResultRow(row);

  let memorySync = {
    status: 'skipped',
    bankId: business.hindsightBankId || `gp-business-${business.id}`,
    message: 'Hindsight sync was disabled for this entry.'
  };

  if (payload.syncToHindsight !== false) {
    const campaignDto = {
      id: campaignRow.id,
      title: campaignRow.title,
      goal: campaignRow.goal,
      targetProduct: campaignRow.target_product,
      offerDetails: campaignRow.offer_details
    };

    const memoryContent = formatCampaignOutcomeMemory({
      business,
      campaign: campaignDto,
      result
    });

    const syncRes = await hindsightService.retainMemory(business, {
      sourceType: 'campaign_result',
      sourceId: result.id,
      campaignId,
      content: memoryContent,
      tags: [campaignRow.goal, payload.channelUsed]
    });

    row = db.prepare('SELECT * FROM campaign_results WHERE id = ?').get(result.id);
    result = formatResultRow(row);

    memorySync = {
      status: syncRes.status,
      bankId: syncRes.bankId,
      retained: syncRes.retained,
      fallbackUsed: syncRes.fallbackUsed,
      message: syncRes.message
    };
  }

  return { result, memorySync };
}

export function getCampaignResults(businessId, campaignId) {
  const db = getDb();
  const campaign = db
    .prepare('SELECT id FROM campaigns WHERE id = ? AND business_id = ?')
    .get(campaignId, businessId);

  if (!campaign) {
    throw new AppError(
      404,
      'CAMPAIGN_NOT_FOUND',
      `Campaign with id ${campaignId} was not found for business ${businessId}`,
      []
    );
  }

  const rows = db
    .prepare(
      `SELECT * FROM campaign_results
       WHERE campaign_id = ? AND business_id = ?
       ORDER BY created_at DESC, id DESC`
    )
    .all(campaignId, businessId);

  const totals = rows.reduce(
    (acc, r) => ({
      reach: acc.reach + r.reach,
      views: acc.views + r.views,
      clicks: acc.clicks + r.clicks,
      enquiries: acc.enquiries + r.enquiries,
      likes: acc.likes + r.likes,
      comments: acc.comments + r.comments,
      shares: acc.shares + r.shares,
      orders: acc.orders + r.orders,
      revenue: round2(acc.revenue + r.revenue),
      campaignCost: round2(acc.campaignCost + r.campaign_cost)
    }),
    {
      reach: 0,
      views: 0,
      clicks: 0,
      enquiries: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      orders: 0,
      revenue: 0,
      campaignCost: 0
    }
  );

  return {
    campaignId,
    totals: {
      ...totals,
      roiPercentage: computeRoi(totals.revenue, totals.campaignCost) ?? 0
    },
    results: rows.map(formatResultRow)
  };
}

export async function updateCampaignResult(business, campaignId, resultId, payload) {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM campaign_results WHERE id = ? AND campaign_id = ? AND business_id = ?')
    .get(resultId, campaignId, business.id);

  if (!existing) {
    throw new AppError(
      404,
      'CAMPAIGN_RESULT_NOT_FOUND',
      `Campaign result with id ${resultId} was not found for campaign ${campaignId}`,
      []
    );
  }

  const campaignRow = db
    .prepare('SELECT * FROM campaigns WHERE id = ? AND business_id = ?')
    .get(campaignId, business.id);

  const revenue = payload.revenue !== undefined ? round2(payload.revenue) : existing.revenue;
  const campaignCost =
    payload.campaignCost !== undefined ? round2(payload.campaignCost) : existing.campaign_cost;
  const roiPercentage = computeRoi(revenue, campaignCost);
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE campaign_results SET
      channel_used = ?,
      reach = ?,
      views = ?,
      clicks = ?,
      enquiries = ?,
      likes = ?,
      comments = ?,
      shares = ?,
      orders = ?,
      revenue = ?,
      campaign_cost = ?,
      roi_percentage = ?,
      qualitative_notes = ?,
      reported_period = ?,
      updated_at = ?
     WHERE id = ? AND campaign_id = ? AND business_id = ?`
  ).run(
    payload.channelUsed ?? existing.channel_used,
    payload.reach !== undefined ? Number(payload.reach) : existing.reach,
    payload.views !== undefined ? Number(payload.views) : existing.views,
    payload.clicks !== undefined ? Number(payload.clicks) : existing.clicks,
    payload.enquiries !== undefined ? Number(payload.enquiries) : existing.enquiries,
    payload.likes !== undefined ? Number(payload.likes) : existing.likes,
    payload.comments !== undefined ? Number(payload.comments) : existing.comments,
    payload.shares !== undefined ? Number(payload.shares) : existing.shares,
    payload.orders !== undefined ? Number(payload.orders) : existing.orders,
    revenue,
    campaignCost,
    roiPercentage,
    payload.qualitativeNotes !== undefined
      ? (payload.qualitativeNotes?.trim() || null)
      : existing.qualitative_notes,
    payload.reportedPeriod !== undefined
      ? (payload.reportedPeriod?.trim() || null)
      : existing.reported_period,
    now,
    resultId,
    campaignId,
    business.id
  );

  let row = db.prepare('SELECT * FROM campaign_results WHERE id = ?').get(resultId);
  let result = formatResultRow(row);

  let memorySync = {
    status: 'skipped',
    bankId: business.hindsightBankId || `gp-business-${business.id}`,
    message: 'Hindsight sync was disabled for this update.'
  };

  if (payload.syncToHindsight !== false) {
    const memoryContent = formatCampaignOutcomeMemory({
      business,
      campaign: {
        id: campaignRow.id,
        title: campaignRow.title,
        goal: campaignRow.goal,
        targetProduct: campaignRow.target_product,
        offerDetails: campaignRow.offer_details
      },
      result
    });

    const syncRes = await hindsightService.retainMemory(business, {
      sourceType: 'campaign_result',
      sourceId: result.id,
      campaignId,
      content: memoryContent,
      tags: [campaignRow.goal, result.channelUsed]
    });

    row = db.prepare('SELECT * FROM campaign_results WHERE id = ?').get(resultId);
    result = formatResultRow(row);

    memorySync = {
      status: syncRes.status,
      bankId: syncRes.bankId,
      retained: syncRes.retained,
      fallbackUsed: syncRes.fallbackUsed,
      message:
        syncRes.status === 'success'
          ? 'Updated campaign learning retained in Hindsight Memory.'
          : syncRes.message
    };
  }

  return { result, memorySync };
}
