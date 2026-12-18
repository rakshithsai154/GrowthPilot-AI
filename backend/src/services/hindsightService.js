import { HindsightClient } from '@vectorize-io/hindsight-client';
import { getDb } from '../config/db.js';
import { env } from '../config/env.js';
import { registerHindsightContextProvider } from './insightsService.js';
import { registerCampaignHindsightProvider } from './campaignContentService.js';

let customClientFactory = null;

export function setHindsightClientFactory(factory) {
  customClientFactory = factory;
}

export function getHindsightConfig() {
  return {
    apiUrl: (process.env.HINDSIGHT_API_URL ?? env.HINDSIGHT_API_URL ?? '').replace(/\/+$/, ''),
    apiKey: process.env.HINDSIGHT_API_KEY ?? env.HINDSIGHT_API_KEY ?? '',
    timeoutMs: Number(process.env.HINDSIGHT_TIMEOUT_MS ?? env.HINDSIGHT_TIMEOUT_MS ?? 6000)
  };
}

export function isHindsightConfigured() {
  return Boolean(getHindsightConfig().apiUrl);
}

function createSdkClient() {
  const cfg = getHindsightConfig();
  if (!cfg.apiUrl) return null;
  if (typeof customClientFactory === 'function') {
    return customClientFactory(cfg);
  }
  return new HindsightClient({
    baseUrl: cfg.apiUrl,
    ...(cfg.apiKey ? { apiKey: cfg.apiKey } : {})
  });
}

function getBankId(business) {
  return business.hindsightBankId || `gp-business-${business.id}`;
}

function logSync({ businessId, operation, sourceType, sourceId, bankId, payloadSummary, status, errorMessage = null }) {
  const db = getDb();
  const now = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO hindsight_sync_logs (
        business_id, operation, source_type, source_id, bank_id, payload_summary, status, error_message, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      businessId,
      operation,
      sourceType,
      sourceId ?? null,
      bankId,
      String(payloadSummary || '').slice(0, 500),
      status,
      errorMessage ? String(errorMessage).slice(0, 500) : null,
      now
    );

  return { logId: info.lastInsertRowid, createdAt: now };
}

function isNetworkOrTimeoutError(err) {
  const msg = String(err?.message || err || '').toLowerCase();
  return (
    msg.includes('fetch failed') ||
    msg.includes('econnrefused') ||
    msg.includes('enotfound') ||
    msg.includes('timeout') ||
    msg.includes('aborted') ||
    msg.includes('network')
  );
}

export async function ensureBusinessBank(business) {
  const client = createSdkClient();
  if (!client) return { configured: false };

  const bankId = getBankId(business);
  const cfg = getHindsightConfig();
  await client.createBank(bankId, {
    name: business.name,
    reflectMission: `Analyze past marketing campaigns, sales outcomes, and audience responses for ${business.name} (${business.category}).`,
    retainMission: `Extract actionable marketing channel performance, offer ROI, poster styles, and customer behavior lessons for ${business.name}.`,
    signal: AbortSignal.timeout(cfg.timeoutMs)
  });

  return { configured: true, bankId };
}

export async function retainMemory(business, { sourceType = 'manual_note', sourceId = null, campaignId = null, content, tags = [] }) {
  const bankId = getBankId(business);
  const cfg = getHindsightConfig();
  const summaryPreview = content.slice(0, 350);

  if (!cfg.apiUrl) {
    const { logId } = logSync({
      businessId: business.id,
      operation: 'retain',
      sourceType,
      sourceId: sourceId ?? campaignId ?? null,
      bankId,
      payloadSummary: summaryPreview,
      status: 'skipped_offline',
      errorMessage: 'HINDSIGHT_API_URL is not configured'
    });

    return {
      bankId,
      operation: 'retain',
      status: 'skipped_offline',
      fallbackUsed: true,
      retained: false,
      logId,
      retainedAt: null,
      message: 'Hindsight service is not configured. Saved locally in audit log for later sync.'
    };
  }

  try {
    const client = createSdkClient();
    await ensureBusinessBank(business).catch(() => {});

    await client.retain(bankId, content, {
      timestamp: new Date().toISOString(),
      context: sourceType,
      metadata: {
        businessId: String(business.id),
        sourceType: String(sourceType),
        ...(sourceId ? { sourceId: String(sourceId) } : {}),
        ...(campaignId ? { campaignId: String(campaignId) } : {})
      },
      tags: Array.isArray(tags) ? tags : [],
      signal: AbortSignal.timeout(cfg.timeoutMs)
    });

    const db = getDb();
    if (sourceType === 'campaign_result' && sourceId) {
      db.prepare('UPDATE campaign_results SET hindsight_retained = 1 WHERE id = ? AND business_id = ?').run(
        sourceId,
        business.id
      );
    }

    const { logId, createdAt } = logSync({
      businessId: business.id,
      operation: 'retain',
      sourceType,
      sourceId: sourceId ?? campaignId ?? null,
      bankId,
      payloadSummary: summaryPreview,
      status: 'success'
    });

    return {
      bankId,
      operation: 'retain',
      status: 'success',
      fallbackUsed: false,
      retained: true,
      logId,
      retainedAt: createdAt,
      message: 'Campaign performance and qualitative learnings retained in Hindsight Memory.'
    };
  } catch (err) {
    const status = isNetworkOrTimeoutError(err) ? 'skipped_offline' : 'failed';
    const { logId } = logSync({
      businessId: business.id,
      operation: 'retain',
      sourceType,
      sourceId: sourceId ?? campaignId ?? null,
      bankId,
      payloadSummary: summaryPreview,
      status,
      errorMessage: err.message
    });

    return {
      bankId,
      operation: 'retain',
      status,
      fallbackUsed: true,
      retained: false,
      logId,
      retainedAt: null,
      errorMessage: err.message,
      message: `Hindsight retain did not complete (${err.message}). Local SQLite record is preserved.`
    };
  }
}

function queryLocalFallbackMemories(businessId, query, limit = 5) {
  const db = getDb();
  const terms = String(query || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  const resultRows = db
    .prepare(
      `SELECT cr.*, c.title AS campaign_title, c.goal AS campaign_goal, c.offer_details AS offer_details
       FROM campaign_results cr
       JOIN campaigns c ON c.id = cr.campaign_id
       WHERE cr.business_id = ?
       ORDER BY cr.created_at DESC
       LIMIT 25`
    )
    .all(businessId);

  const noteRows = db
    .prepare(
      `SELECT payload_summary, source_type, created_at
       FROM hindsight_sync_logs
       WHERE business_id = ? AND operation = 'retain'
       ORDER BY created_at DESC
       LIMIT 25`
    )
    .all(businessId);

  const candidates = [];

  for (const r of resultRows) {
    const text = `${r.campaign_title} (${r.channel_used}): ${r.orders} orders, ${r.revenue} revenue, ${r.campaign_cost} cost, ${r.roi_percentage ?? 0}% ROI.${r.qualitative_notes ? ` Notes: ${r.qualitative_notes}` : ''}`;
    let hits = 0;
    const lower = text.toLowerCase();
    for (const term of terms) {
      if (lower.includes(term)) hits += 1;
    }
    candidates.push({
      text,
      category: 'experience',
      relevanceScore: terms.length > 0 ? Number(Math.min(0.95, 0.4 + hits * 0.15).toFixed(2)) : 0.65
    });
  }

  for (const n of noteRows) {
    if (!candidates.some((c) => c.text.includes(n.payload_summary.slice(0, 40)))) {
      let hits = 0;
      const lower = n.payload_summary.toLowerCase();
      for (const term of terms) {
        if (lower.includes(term)) hits += 1;
      }
      candidates.push({
        text: n.payload_summary,
        category: 'observation',
        relevanceScore: terms.length > 0 ? Number(Math.min(0.9, 0.35 + hits * 0.15).toFixed(2)) : 0.55
      });
    }
  }

  candidates.sort((a, b) => b.relevanceScore - a.relevanceScore);
  return candidates.slice(0, limit);
}

export async function recallMemories(business, { query, limit = 5 }) {
  const bankId = getBankId(business);
  const cfg = getHindsightConfig();

  if (cfg.apiUrl) {
    try {
      const client = createSdkClient();
      const res = await client.recall(bankId, query, {
        budget: 'mid',
        signal: AbortSignal.timeout(cfg.timeoutMs)
      });

      const memories = (res?.results || []).slice(0, limit).map((item) => ({
        text: item.text,
        category: item.type || 'experience',
        relevanceScore: 0.9
      }));

      logSync({
        businessId: business.id,
        operation: 'recall',
        sourceType: 'query',
        bankId,
        payloadSummary: `Recall query: ${query} (${memories.length} hits)`,
        status: 'success'
      });

      return {
        bankId,
        operation: 'recall',
        source: 'hindsight',
        fallbackUsed: false,
        memories
      };
    } catch (err) {
      const status = isNetworkOrTimeoutError(err) ? 'skipped_offline' : 'failed';
      logSync({
        businessId: business.id,
        operation: 'recall',
        sourceType: 'query',
        bankId,
        payloadSummary: `Recall fallback for: ${query}`,
        status,
        errorMessage: err.message
      });
    }
  } else {
    logSync({
      businessId: business.id,
      operation: 'recall',
      sourceType: 'query',
      bankId,
      payloadSummary: `Recall offline fallback for: ${query}`,
      status: 'skipped_offline',
      errorMessage: 'HINDSIGHT_API_URL is not configured'
    });
  }

  const fallbackMemories = queryLocalFallbackMemories(business.id, query, limit);
  return {
    bankId,
    operation: 'recall',
    source: 'sqlite_fallback',
    fallbackUsed: true,
    memories: fallbackMemories
  };
}

export async function reflectOnMemories(business, { query }) {
  const bankId = getBankId(business);
  const cfg = getHindsightConfig();

  if (cfg.apiUrl) {
    try {
      const client = createSdkClient();
      const res = await client.reflect(bankId, query, {
        budget: 'low',
        includeFacts: true,
        signal: AbortSignal.timeout(cfg.timeoutMs)
      });

      const supportingEvidence = (res?.based_on?.memories || []).map((m) => ({
        text: m.text,
        sourceType: m.type || 'experience'
      }));

      logSync({
        businessId: business.id,
        operation: 'reflect',
        sourceType: 'query',
        bankId,
        payloadSummary: `Reflect query: ${query}`,
        status: 'success'
      });

      return {
        bankId,
        operation: 'reflect',
        source: 'hindsight',
        fallbackUsed: false,
        answer: res?.text || 'No reflection output returned by Hindsight.',
        supportingEvidence
      };
    } catch (err) {
      const status = isNetworkOrTimeoutError(err) ? 'skipped_offline' : 'failed';
      logSync({
        businessId: business.id,
        operation: 'reflect',
        sourceType: 'query',
        bankId,
        payloadSummary: `Reflect fallback for: ${query}`,
        status,
        errorMessage: err.message
      });
    }
  } else {
    logSync({
      businessId: business.id,
      operation: 'reflect',
      sourceType: 'query',
      bankId,
      payloadSummary: `Reflect offline fallback for: ${query}`,
      status: 'skipped_offline',
      errorMessage: 'HINDSIGHT_API_URL is not configured'
    });
  }

  const localEvidence = queryLocalFallbackMemories(business.id, query, 5);
  let answer;
  if (localEvidence.length === 0) {
    answer =
      'No past campaign outcomes or memories have been recorded for this business yet. Log manual campaign results first to build historical learnings.';
  } else {
    const db = getDb();
    const channelStats = db
      .prepare(
        `SELECT channel_used, COUNT(*) AS runs, ROUND(SUM(revenue), 2) AS totalRev, ROUND(AVG(roi_percentage), 1) AS avgRoi
         FROM campaign_results
         WHERE business_id = ?
         GROUP BY channel_used
         ORDER BY avgRoi DESC`
      )
      .all(business.id);

    if (channelStats.length > 0) {
      const top = channelStats[0];
      answer = `Based on local SQLite fallback records (Hindsight server unavailable), ${top.channel_used} campaigns averaged ${top.avgRoi ?? 0}% ROI across ${top.runs} logged run(s) generating ${business.currency} ${top.totalRev}. Review the supporting evidence below for campaign-specific qualitative notes.`;
    } else {
      answer =
        'Hindsight server is unavailable; showing locally logged memory notes from SQLite fallback.';
    }
  }

  return {
    bankId,
    operation: 'reflect',
    source: 'sqlite_fallback',
    fallbackUsed: true,
    answer,
    supportingEvidence: localEvidence.map((item) => ({
      text: item.text,
      sourceType: item.category
    }))
  };
}

export function getMemoryLogs(business, query = {}) {
  const db = getDb();
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 25));
  const conditions = ['business_id = ?'];
  const params = [business.id];

  if (query.operation) {
    conditions.push('operation = ?');
    params.push(query.operation);
  }

  const rows = db
    .prepare(
      `SELECT * FROM hindsight_sync_logs
       WHERE ${conditions.join(' AND ')}
       ORDER BY created_at DESC, id DESC
       LIMIT ?`
    )
    .all(...params, limit);

  return {
    bankId: getBankId(business),
    configured: isHindsightConfigured(),
    logs: rows.map((row) => ({
      id: row.id,
      operation: row.operation,
      sourceType: row.source_type,
      sourceId: row.source_id,
      payloadSummary: row.payload_summary,
      status: row.status,
      errorMessage: row.error_message,
      createdAt: row.created_at
    }))
  };
}

export async function recallCampaignContext(business, topicQuery) {
  return recallMemories(business, { query: topicQuery, limit: 4 });
}

// Wire Hindsight recall into Phase 5 insightsService & Phase 7 campaignContentService
registerHindsightContextProvider(recallCampaignContext);
registerCampaignHindsightProvider(recallCampaignContext);
