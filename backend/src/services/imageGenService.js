import sharp from 'sharp';
import { z } from 'zod';
import { getDb } from '../config/db.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/response.js';
import { renderPosterImage } from '../utils/posterRenderer.js';
import * as llmClient from './llmClient.js';
import {
  buildDownloadFilename,
  deletePosterFile,
  posterFileExists,
  resolvePosterPath,
  savePosterBuffer
} from '../utils/fileStorage.js';
import { registerPosterGenerator } from './campaignContentService.js';

const DATA_URL_REGEX = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i;

async function decodeValidatedImage(dataUrl, fieldName, maxBytes = 6 * 1024 * 1024) {
  if (!dataUrl) return null;

  const match = String(dataUrl).trim().match(DATA_URL_REGEX);
  if (!match) {
    throw new AppError(400, 'VALIDATION_ERROR', `Invalid ${fieldName} image format`, [
      { field: fieldName, issue: 'Must be a valid PNG, JPEG, or WebP base64 data URL' }
    ]);
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > maxBytes) {
    throw new AppError(400, 'VALIDATION_ERROR', `${fieldName} exceeds maximum allowed size`, [
      {
        field: fieldName,
        issue: `Decoded image must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))}MB`
      }
    ]);
  }

  try {
    const meta = await sharp(buffer).metadata();
    if (!['png', 'jpeg', 'webp'].includes(meta.format)) {
      throw new Error('Unsupported raster format');
    }
    return buffer;
  } catch {
    throw new AppError(400, 'VALIDATION_ERROR', `Invalid ${fieldName} image content`, [
      { field: fieldName, issue: 'File bytes could not be decoded as PNG, JPEG, or WebP' }
    ]);
  }
}

const aiPosterSuggestionsSchema = z.object({
  headlineText: z.string().min(2).max(120),
  subheadlineText: z.string().max(220).optional().default(''),
  promotionalCaption: z.string().min(10),
  hashtags: z.array(z.string()).optional().default([]),
  recommendedStylePreset: z
    .enum(['warm editorial', 'minimalist emerald', 'bold modern', 'festive gold'])
    .catch('warm editorial'),
  recommendedPrimaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).catch('#4338ca'),
  recommendedAccentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).catch('#d97706'),
  layoutTip: z.string().optional().default('')
});

async function generateAiPosterCopyAndDesign(business, payload) {
  if (!llmClient.isLlmConfigured()) {
    return null;
  }

  const systemPrompt = `You are GrowthPilot AI's creative director for small-business promotional posters.
RULES:
1. Keep headlines concise and punchy (3-7 words) so they fit cleanly on a poster.
2. Never invent or alter the user's exact price, discount, or contact details.
3. Also provide a ready-to-copy promotional social caption + hashtags for manual posting.
4. Output strictly valid JSON.`;

  const userPrompt = `Create promotional poster headline, subheadline, social caption, and design suggestions.

BUSINESS: ${business.name} (${business.category}, ${business.location || 'Local'}, Tone: ${business.brandTone})
POSTER TITLE: ${payload.title}
EXISTING HEADLINE: ${payload.headlineText || '(generate one)'}
PRODUCT: ${payload.productName || 'Featured offering'}
OFFER/DISCOUNT: ${[payload.discountText, payload.offerText].filter(Boolean).join(' ') || 'Special offer'}
PRICE: ${payload.priceText || 'Not specified'}
ASPECT RATIO: ${payload.aspectRatio || '4:5'}

REQUIRED JSON:
{
  "headlineText": "Punchy 3-7 word poster headline",
  "subheadlineText": "Supporting 6-12 word detail line",
  "promotionalCaption": "2-3 sentence social media caption for manual copy-paste",
  "hashtags": ["#Tag1", "#Tag2", "#Tag3", "#Tag4"],
  "recommendedStylePreset": "warm editorial | minimalist emerald | bold modern | festive gold",
  "recommendedPrimaryColor": "#RRGGBB",
  "recommendedAccentColor": "#RRGGBB",
  "layoutTip": "1-sentence visual tip for posting this creative"
}`;

  try {
    const { data, modelName } = await llmClient.generateStructuredJson({
      systemPrompt,
      userPrompt,
      schema: aiPosterSuggestionsSchema,
      temperature: 0.45
    });
    return { ...data, modelName };
  } catch {
    return null;
  }
}

function getImageGenConfig() {
  return {
    provider: (process.env.IMAGE_GEN_PROVIDER ?? env.IMAGE_GEN_PROVIDER ?? 'fallback').toLowerCase(),
    baseUrl: (process.env.IMAGE_GEN_BASE_URL ?? env.IMAGE_GEN_BASE_URL ?? '').replace(/\/+$/, ''),
    apiKey: process.env.IMAGE_GEN_API_KEY ?? env.IMAGE_GEN_API_KEY ?? '',
    model: process.env.IMAGE_GEN_MODEL ?? env.IMAGE_GEN_MODEL ?? 'gpt-image-1'
  };
}

async function generateBackgroundArtwork(cfg, visualPrompt, aspectRatio) {
  if (!cfg.apiKey || cfg.provider === 'fallback') {
    return { buffer: null, providerName: 'local-template-fallback', fallbackUsed: true };
  }

  const cleanPrompt = `Pure visual background artwork only (NO text, NO letters, NO words, NO logos): ${visualPrompt}`;

  try {
    if (cfg.provider === 'openai') {
      const base = cfg.baseUrl || 'https://api.openai.com/v1';
      const size = aspectRatio === '1:1' ? '1024x1024' : '1024x1536';
      const res = await fetch(`${base}/images/generations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.apiKey}`
        },
        signal: AbortSignal.timeout(45000),
        body: JSON.stringify({
          model: cfg.model || 'gpt-image-1',
          prompt: cleanPrompt,
          n: 1,
          size,
          response_format: 'b64_json'
        })
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`OpenAI Image HTTP ${res.status}: ${errText.slice(0, 200)}`);
      }

      const json = await res.json();
      const b64 = json?.data?.[0]?.b64_json;
      if (b64) {
        return {
          buffer: Buffer.from(b64, 'base64'),
          providerName: `openai:${cfg.model || 'gpt-image-1'}`,
          fallbackUsed: false
        };
      }

      const imgUrl = json?.data?.[0]?.url;
      if (imgUrl) {
        const imgRes = await fetch(imgUrl, { signal: AbortSignal.timeout(20000) });
        if (!imgRes.ok) throw new Error(`Failed to fetch image URL (${imgRes.status})`);
        return {
          buffer: Buffer.from(await imgRes.arrayBuffer()),
          providerName: `openai:${cfg.model || 'gpt-image-1'}`,
          fallbackUsed: false
        };
      }

      throw new Error('Image generation response contained neither b64_json nor url');
    }

    if (!cfg.baseUrl) {
      throw new Error('IMAGE_GEN_BASE_URL is required for custom image provider');
    }

    const res = await fetch(cfg.baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`
      },
      signal: AbortSignal.timeout(45000),
      body: JSON.stringify({ prompt: cleanPrompt, aspectRatio, model: cfg.model })
    });

    if (!res.ok) {
      throw new Error(`Custom image provider HTTP ${res.status}`);
    }

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const json = await res.json();
      const b64 = json?.b64_json || json?.data?.[0]?.b64_json;
      if (!b64) throw new Error('JSON response missing b64_json');
      return {
        buffer: Buffer.from(b64, 'base64'),
        providerName: cfg.provider,
        fallbackUsed: false
      };
    }

    return {
      buffer: Buffer.from(await res.arrayBuffer()),
      providerName: cfg.provider,
      fallbackUsed: false
    };
  } catch (err) {
    throw new AppError(
      502,
      'IMAGE_GENERATION_FAILED',
      `External image-generation service failed to produce an image: ${err.message}`,
      []
    );
  }
}

function formatPosterRow(row, extra = {}) {
  return {
    id: row.id,
    businessId: row.business_id,
    campaignId: row.campaign_id,
    title: row.title,
    promptUsed: row.prompt_used,
    aspectRatio: row.aspect_ratio,
    stylePreset: row.style_preset,
    imageProvider: row.image_provider,
    fallbackMode: row.image_provider === 'local-template-fallback',
    mimeType: row.mime_type,
    previewUrl: `/api/v1/posters/${row.id}/file`,
    downloadUrl: `/api/v1/posters/${row.id}/download`,
    downloadCount: row.download_count,
    createdAt: row.created_at,
    ...extra
  };
}

export async function generatePoster(business, payload) {
  const db = getDb();

  let campaignId = null;
  if (payload.campaignId) {
    const camp = db
      .prepare('SELECT id FROM campaigns WHERE id = ? AND business_id = ?')
      .get(payload.campaignId, business.id);
    if (!camp) {
      throw new AppError(
        404,
        'CAMPAIGN_NOT_FOUND',
        `Campaign with id ${payload.campaignId} was not found for business ${business.id}`
      );
    }
    campaignId = camp.id;
  }

  const [logoBuffer, heroImageBuffer] = await Promise.all([
    decodeValidatedImage(payload.logoDataUrl, 'logoDataUrl', 5 * 1024 * 1024),
    decodeValidatedImage(payload.heroImageDataUrl, 'heroImageDataUrl', 8 * 1024 * 1024)
  ]);

  let aiSuggestions = null;
  if (payload.useAiSuggestions) {
    aiSuggestions = await generateAiPosterCopyAndDesign(business, payload);
  }

  const businessDisplayName = (payload.businessName || business.name).trim();
  const offerBadge = [payload.discountText, payload.offerText].filter(Boolean).join(' • ');
  const contactInfo =
    payload.contactInfo ||
    [
      business.instagramHandle,
      business.whatsappBusinessNumber || business.contactPhone,
      business.contactEmail
    ]
      .filter(Boolean)
      .join('  •  ');

  const finalHeadline = payload.headlineText?.trim() || aiSuggestions?.headlineText || payload.title.trim();
  const finalSubheadline = payload.subheadlineText?.trim() || aiSuggestions?.subheadlineText || '';
  const finalStylePreset = payload.stylePreset || aiSuggestions?.recommendedStylePreset || 'warm editorial';
  const finalPrimaryColor = payload.primaryColor || aiSuggestions?.recommendedPrimaryColor || '';
  const finalAccentColor = payload.accentColor || aiSuggestions?.recommendedAccentColor || '';

  const visualPrompt =
    payload.visualPrompt?.trim() ||
    `Promotional poster background for ${businessDisplayName} (${business.category}): ${payload.title}`;

  const cfg = getImageGenConfig();
  const artwork = await generateBackgroundArtwork(cfg, visualPrompt, payload.aspectRatio || '4:5');

  const rendered = await renderPosterImage({
    aspectRatio: payload.aspectRatio || '4:5',
    outputFormat: payload.format || 'png',
    layoutStyle: payload.layoutStyle || 'showcase',
    stylePreset: finalStylePreset,
    primaryColor: finalPrimaryColor,
    accentColor: finalAccentColor,
    businessName: businessDisplayName,
    offerBadge,
    headlineText: finalHeadline,
    productName: payload.productName || '',
    priceText: payload.priceText || '',
    subheadlineText: finalSubheadline,
    contactInfo,
    backgroundBuffer: artwork.buffer,
    heroImageBuffer,
    logoBuffer
  });

  const uniqueName = `poster-${business.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${rendered.ext}`;
  const savedFileName = savePosterBuffer(uniqueName, rendered.buffer);
  const now = new Date().toISOString();

  const info = db
    .prepare(
      `INSERT INTO posters (
        business_id, campaign_id, title, prompt_used, aspect_ratio,
        style_preset, image_provider, file_path, mime_type, download_count, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    )
    .run(
      business.id,
      campaignId,
      payload.title.trim(),
      visualPrompt,
      payload.aspectRatio || '4:5',
      finalStylePreset,
      artwork.providerName,
      savedFileName,
      rendered.mimeType,
      now
    );

  const created = db.prepare('SELECT * FROM posters WHERE id = ?').get(info.lastInsertRowid);
  return formatPosterRow(created, {
    dimensions: { width: rendered.width, height: rendered.height },
    hasLogo: Boolean(logoBuffer),
    hasHeroImage: Boolean(heroImageBuffer),
    ...(aiSuggestions
      ? {
          aiDesignSuggestions: {
            headlineText: aiSuggestions.headlineText,
            subheadlineText: aiSuggestions.subheadlineText,
            recommendedStylePreset: aiSuggestions.recommendedStylePreset,
            recommendedPrimaryColor: aiSuggestions.recommendedPrimaryColor,
            recommendedAccentColor: aiSuggestions.recommendedAccentColor,
            layoutTip: aiSuggestions.layoutTip,
            modelName: aiSuggestions.modelName
          },
          promotionalCaption: {
            caption: aiSuggestions.promotionalCaption,
            hashtags: aiSuggestions.hashtags
          }
        }
      : {})
  });
}

// Register poster handoff for Phase 7 campaignContentService.generateCampaign({ generatePoster: true })
registerPosterGenerator((business, brief) => generatePoster(business, brief));

export function listBusinessPosters(businessId, query = {}) {
  const db = getDb();
  const conditions = ['business_id = ?'];
  const params = [businessId];

  if (query.campaignId) {
    conditions.push('campaign_id = ?');
    params.push(Number(query.campaignId));
  }

  const rows = db
    .prepare(
      `SELECT * FROM posters
       WHERE ${conditions.join(' AND ')}
       ORDER BY created_at DESC, id DESC`
    )
    .all(...params);

  return {
    posters: rows.map((row) => ({
      id: row.id,
      businessId: row.business_id,
      campaignId: row.campaign_id,
      title: row.title,
      aspectRatio: row.aspect_ratio,
      stylePreset: row.style_preset,
      imageProvider: row.image_provider,
      fallbackMode: row.image_provider === 'local-template-fallback',
      mimeType: row.mime_type,
      previewUrl: `/api/v1/posters/${row.id}/file`,
      downloadUrl: `/api/v1/posters/${row.id}/download`,
      downloadCount: row.download_count,
      createdAt: row.created_at
    }))
  };
}

function getOwnedPosterRow(posterId, userId) {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT p.*, b.user_id AS owner_user_id
       FROM posters p
       JOIN businesses b ON b.id = p.business_id
       WHERE p.id = ?`
    )
    .get(posterId);

  if (!row) {
    throw new AppError(404, 'POSTER_NOT_FOUND', `Poster with id ${posterId} was not found`, []);
  }

  if (row.owner_user_id !== userId) {
    throw new AppError(
      403,
      'FORBIDDEN_BUSINESS_ACCESS',
      'You do not have permission to access this poster',
      []
    );
  }

  return row;
}

export function getPosterDetails(posterId, userId) {
  const row = getOwnedPosterRow(posterId, userId);
  return formatPosterRow(row);
}

export function getPosterBinary(posterId, userId, { incrementDownload = false } = {}) {
  const row = getOwnedPosterRow(posterId, userId);

  if (!posterFileExists(row.file_path)) {
    throw new AppError(
      404,
      'POSTER_FILE_NOT_FOUND',
      `Poster image file for id ${posterId} could not be found on disk`,
      []
    );
  }

  if (incrementDownload) {
    const db = getDb();
    db.prepare('UPDATE posters SET download_count = download_count + 1 WHERE id = ?').run(posterId);
  }

  const ext = row.mime_type === 'image/webp' ? 'webp' : 'png';
  return {
    fullPath: resolvePosterPath(row.file_path),
    mimeType: row.mime_type,
    inlineFilename: `poster-${row.id}.${ext}`,
    attachmentFilename: buildDownloadFilename(row.title, row.id, ext)
  };
}

export function deletePoster(posterId, userId) {
  const row = getOwnedPosterRow(posterId, userId);
  const db = getDb();

  db.prepare('DELETE FROM posters WHERE id = ?').run(posterId);
  deletePosterFile(row.file_path);

  return {
    deletedId: posterId,
    deleted: true
  };
}
