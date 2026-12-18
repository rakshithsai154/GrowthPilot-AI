import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { setupTestDb, teardownTestDb } from '../setup/testDb.js';
import * as llmClient from '../../src/services/llmClient.js';

describe('Posters Generation, Preview, Download & Delete APIs', () => {
  let app;
  let token;
  let otherToken;
  let businessId;
  let tempStorageDir;
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(async () => {
    setupTestDb();
    tempStorageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gp-posters-'));
    process.env.POSTER_STORAGE_DIR = tempStorageDir;
    process.env.IMAGE_GEN_PROVIDER = 'fallback';
    process.env.IMAGE_GEN_API_KEY = '';

    app = createApp();

    const u1 = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner One',
      email: 'poster1@cafe.com',
      password: 'Password123!'
    });
    token = u1.body.data.token;

    const u2 = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner Two',
      email: 'poster2@cafe.com',
      password: 'Password123!'
    });
    otherToken = u2.body.data.token;

    const biz = await request(app)
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Brew & Bloom Cafe',
        category: 'Food & Beverage',
        instagramHandle: '@brewandbloomatx',
        whatsappBusinessNumber: '+1-512-555-0199'
      });
    businessId = biz.body.data.id;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
    teardownTestDb();
    fs.rmSync(tempStorageDir, { recursive: true, force: true });
  });

  it('generates real PNG poster file, serves inline preview, increments download count, and deletes cleanly', async () => {
    const genRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/posters/generate`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Holiday Box Story Variant',
        headlineText: '15% OFF HOLIDAY GIFT BOXES',
        subheadlineText: 'Pre-order by Dec 23 • Brew & Bloom Cafe',
        discountText: '15% OFF',
        productName: 'Holiday Pastry Gift Box',
        priceText: '$38.25',
        aspectRatio: '9:16',
        format: 'png',
        stylePreset: 'minimalist emerald'
      });

    expect(genRes.status).toBe(201);
    expect(genRes.body.data.imageProvider).toBe('local-template-fallback');
    expect(genRes.body.data.fallbackMode).toBe(true);
    expect(genRes.body.data.mimeType).toBe('image/png');
    const posterId = genRes.body.data.id;

    // File exists on disk and starts with PNG signature
    const files = fs.readdirSync(tempStorageDir);
    expect(files).toHaveLength(1);
    const savedBuf = fs.readFileSync(path.join(tempStorageDir, files[0]));
    expect(savedBuf.subarray(0, 4).toString('hex')).toBe('89504e47');

    // List posters
    const listRes = await request(app)
      .get(`/api/v1/businesses/${businessId}/posters`)
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.posters).toHaveLength(1);

    // Inline preview does NOT increment downloadCount
    const previewRes = await request(app)
      .get(`/api/v1/posters/${posterId}/file`)
      .set('Authorization', `Bearer ${token}`)
      .buffer(true);
    expect(previewRes.status).toBe(200);
    expect(previewRes.headers['content-type']).toContain('image/png');
    expect(previewRes.headers['content-disposition']).toContain('inline');
    expect(previewRes.body.subarray(0, 4).toString('hex')).toBe('89504e47');

    // Download increments downloadCount
    const dlRes = await request(app)
      .get(`/api/v1/posters/${posterId}/download`)
      .set('Authorization', `Bearer ${token}`)
      .buffer(true);
    expect(dlRes.status).toBe(200);
    expect(dlRes.headers['content-disposition']).toContain('attachment');

    const detailsRes = await request(app)
      .get(`/api/v1/posters/${posterId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detailsRes.status).toBe(200);
    expect(detailsRes.body.data.downloadCount).toBe(1);

    // Other user forbidden
    const forbidden = await request(app)
      .get(`/api/v1/posters/${posterId}/download`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN_BUSINESS_ACCESS');

    // Delete removes DB row + file on disk
    const delRes = await request(app)
      .delete(`/api/v1/posters/${posterId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);
    expect(fs.readdirSync(tempStorageDir)).toHaveLength(0);

    const afterDelete = await request(app)
      .get(`/api/v1/posters/${posterId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(afterDelete.status).toBe(404);
    expect(afterDelete.body.error.code).toBe('POSTER_NOT_FOUND');
  });

  it('returns 502 IMAGE_GENERATION_FAILED when configured external image provider fails', async () => {
    process.env.IMAGE_GEN_PROVIDER = 'openai';
    process.env.IMAGE_GEN_API_KEY = 'test-img-key';

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => 'upstream error'
    });

    const res = await request(app)
      .post(`/api/v1/businesses/${businessId}/posters/generate`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'External Fail Test',
        headlineText: 'TEST HEADLINE',
        aspectRatio: '1:1'
      });

    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('IMAGE_GENERATION_FAILED');
  });

  it('wires poster generation into POST /campaigns/generate when generatePoster is true', async () => {
    vi.spyOn(llmClient, 'generateStructuredJson').mockResolvedValue({
      modelName: 'openai:gpt-4o-mini',
      data: {
        strategySummary: 'Seasonal bundle promotion.',
        concept: 'Warm pre-order',
        suggestedDuration: '7 days',
        budgetAllocation: 'Local promo',
        influencerSuggestions: 'Local foodies',
        successMetrics: ['Orders'],
        posterPromptBrief: 'Warm coffee shop table',
        instagramVariants: [],
        whatsappVariants: []
      }
    });

    const res = await request(app)
      .post(`/api/v1/businesses/${businessId}/campaigns/generate`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Holiday Box Promo',
        goal: 'seasonal_promo',
        offerDetails: '15% OFF',
        targetChannels: ['instagram'],
        generatePoster: true,
        posterAspectRatio: '4:5'
      });

    expect(res.status).toBe(201);
    expect(res.body.data.poster).toBeTruthy();
    expect(res.body.data.poster.previewUrl).toMatch(/^\/api\/v1\/posters\/\d+\/file$/);
    expect(fs.readdirSync(tempStorageDir)).toHaveLength(1);
  });

  it('composites uploaded logo and food photo across 16:9 and 4:5 dimensions and returns Groq AI caption/design tips', async () => {
    const logoPng = await sharp({
      create: { width: 120, height: 120, channels: 4, background: { r: 220, g: 38, b: 38, alpha: 1 } }
    })
      .png()
      .toBuffer();
    const foodJpg = await sharp({
      create: { width: 640, height: 480, channels: 3, background: { r: 217, g: 119, b: 6 } }
    })
      .jpeg()
      .toBuffer();

    vi.spyOn(llmClient, 'isLlmConfigured').mockReturnValue(true);
    vi.spyOn(llmClient, 'generateStructuredJson').mockResolvedValue({
      modelName: 'openai:openai/gpt-oss-20b',
      data: {
        headlineText: 'SPICY ROYAL BIRYANI FEAST',
        subheadlineText: 'Freshly layered every evening in Austin',
        promotionalCaption: 'Craving authentic Hyderabadi Dum Biryani? Get 20% off weekend combos!',
        hashtags: ['#AustinEats', '#SpiceGarden'],
        recommendedStylePreset: 'warm editorial',
        recommendedPrimaryColor: '#9a3412',
        recommendedAccentColor: '#ca8a04',
        layoutTip: 'Center the steaming biryani dish above the offer ribbon.'
      }
    });

    const genRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/posters/generate`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Weekend Biryani Banner',
        discountText: '20% OFF',
        productName: 'Hyderabadi Biryani Combo',
        priceText: '$18.99',
        aspectRatio: '16:9',
        layoutStyle: 'showcase',
        logoDataUrl: `data:image/png;base64,${logoPng.toString('base64')}`,
        heroImageDataUrl: `data:image/jpeg;base64,${foodJpg.toString('base64')}`,
        useAiSuggestions: true
      });

    expect(genRes.status).toBe(201);
    expect(genRes.body.data.fallbackMode).toBe(true);
    expect(genRes.body.data.hasLogo).toBe(true);
    expect(genRes.body.data.hasHeroImage).toBe(true);
    expect(genRes.body.data.dimensions).toEqual({ width: 1920, height: 1080 });
    expect(genRes.body.data.promotionalCaption.caption).toContain('Biryani');
    expect(genRes.body.data.aiDesignSuggestions.headlineText).toBe('SPICY ROYAL BIRYANI FEAST');

    const dlRes = await request(app)
      .get(`/api/v1/posters/${genRes.body.data.id}/download`)
      .set('Authorization', `Bearer ${token}`)
      .buffer(true);

    expect(dlRes.status).toBe(200);
    const meta = await sharp(dlRes.body).metadata();
    expect(meta.format).toBe('png');
    expect(meta.width).toBe(1920);
    expect(meta.height).toBe(1080);

    // Full-bleed food photo in 4:5
    const bleedRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/posters/generate`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Full Bleed Story',
        headlineText: 'TASTE THE TRADITION',
        aspectRatio: '4:5',
        layoutStyle: 'full-bleed',
        heroImageDataUrl: `data:image/jpeg;base64,${foodJpg.toString('base64')}`
      });
    expect(bleedRes.status).toBe(201);
    expect(bleedRes.body.data.dimensions).toEqual({ width: 1080, height: 1350 });

    // Reject non-raster SVG data URL
    const badUpload = await request(app)
      .post(`/api/v1/businesses/${businessId}/posters/generate`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Bad Logo Upload',
        headlineText: 'TEST',
        logoDataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='
      });
    expect(badUpload.status).toBe(400);
    expect(badUpload.body.error.code).toBe('VALIDATION_ERROR');
  });
});
