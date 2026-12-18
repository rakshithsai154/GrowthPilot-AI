import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { setupTestDb, teardownTestDb } from '../setup/testDb.js';
import * as hindsightService from '../../src/services/hindsightService.js';

describe('Campaign Results & Hindsight Memory APIs', () => {
  let app;
  let token;
  let otherToken;
  let businessId;
  let campaignId;
  const originalEnv = { ...process.env };

  beforeEach(async () => {
    setupTestDb();
    app = createApp();

    const u1 = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner One',
      email: 'res1@cafe.com',
      password: 'Password123!'
    });
    token = u1.body.data.token;

    const u2 = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner Two',
      email: 'res2@cafe.com',
      password: 'Password123!'
    });
    otherToken = u2.body.data.token;

    const biz = await request(app)
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Brew & Bloom Cafe', category: 'Food & Beverage' });
    businessId = biz.body.data.id;

    const camp = await request(app)
      .post(`/api/v1/businesses/${businessId}/campaigns`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Holiday Matcha & Pastry Box Promo',
        goal: 'seasonal_promo',
        targetProduct: 'Holiday Pastry Gift Box',
        offerDetails: '15% off pre-orders',
        budget: 400,
        targetChannels: ['instagram', 'whatsapp']
      });
    campaignId = camp.body.data.id;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    hindsightService.setHindsightClientFactory(null);
    vi.restoreAllMocks();
    teardownTestDb();
  });

  it('logs, aggregates, updates manual campaign results, and syncs with Hindsight when online', async () => {
    process.env.HINDSIGHT_API_URL = 'http://localhost:8888';

    const mockClient = {
      createBank: vi.fn().mockResolvedValue({}),
      retain: vi.fn().mockResolvedValue({ success: true }),
      recall: vi.fn().mockResolvedValue({
        results: [{ id: '1', text: 'WhatsApp VIP drove 27 of 38 orders', type: 'experience' }]
      }),
      reflect: vi.fn().mockResolvedValue({
        text: 'WhatsApp VIP broadcasts delivered 350%+ ROI.',
        based_on: { memories: [{ text: 'Holiday Matcha Promo achieved 350% ROI', type: 'experience' }] }
      })
    };
    hindsightService.setHindsightClientFactory(() => mockClient);

    // Log results
    const postRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/campaigns/${campaignId}/results`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        channelUsed: 'both',
        reach: 4100,
        views: 4800,
        clicks: 92,
        enquiries: 53,
        orders: 38,
        revenue: 1710,
        campaignCost: 380,
        reportedPeriod: '2026-12-18 to 2026-12-24',
        qualitativeNotes: 'WhatsApp VIP message generated 27 of the 38 orders.',
        syncToHindsight: true
      });

    expect(postRes.status).toBe(201);
    expect(postRes.body.data.result.roiPercentage).toBe(350);
    expect(postRes.body.data.result.hindsightRetained).toBe(true);
    expect(postRes.body.data.memorySync.status).toBe('success');

    const resultId = postRes.body.data.result.id;

    // Update results (1845 rev / 380 cost -> 385.53% ROI)
    const putRes = await request(app)
      .put(`/api/v1/businesses/${businessId}/campaigns/${campaignId}/results/${resultId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ orders: 41, revenue: 1845, campaignCost: 380, syncToHindsight: true });

    expect(putRes.status).toBe(200);
    expect(putRes.body.data.result.roiPercentage).toBe(385.53);

    // Get aggregated results
    const getRes = await request(app)
      .get(`/api/v1/businesses/${businessId}/campaigns/${campaignId}/results`)
      .set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.totals.orders).toBe(41);
    expect(getRes.body.data.totals.roiPercentage).toBe(385.53);

    // Recall & Reflect endpoints
    const recallRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/memory/recall`)
      .set('Authorization', `Bearer ${token}`)
      .send({ query: 'WhatsApp VIP gift box', limit: 5 });
    expect(recallRes.status).toBe(200);
    expect(recallRes.body.data.source).toBe('hindsight');
    expect(recallRes.body.data.fallbackUsed).toBe(false);

    const reflectRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/memory/reflect`)
      .set('Authorization', `Bearer ${token}`)
      .send({ query: 'Which channel produced best ROI?' });
    expect(reflectRes.status).toBe(200);
    expect(reflectRes.body.data.source).toBe('hindsight');
    expect(reflectRes.body.data.answer).toContain('350%');

    // Logs endpoint
    const logsRes = await request(app)
      .get(`/api/v1/businesses/${businessId}/memory/logs`)
      .set('Authorization', `Bearer ${token}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.logs.length).toBeGreaterThanOrEqual(4);
  });

  it('rejects negative metrics, handles offline Hindsight fallback, and enforces ownership', async () => {
    process.env.HINDSIGHT_API_URL = '';

    const badMetrics = await request(app)
      .post(`/api/v1/businesses/${businessId}/campaigns/${campaignId}/results`)
      .set('Authorization', `Bearer ${token}`)
      .send({ channelUsed: 'instagram', revenue: -10, campaignCost: 50 });
    expect(badMetrics.status).toBe(400);

    const offlineResult = await request(app)
      .post(`/api/v1/businesses/${businessId}/campaigns/${campaignId}/results`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        channelUsed: 'whatsapp',
        orders: 10,
        revenue: 450,
        campaignCost: 100,
        qualitativeNotes: 'Offline fallback test'
      });

    expect(offlineResult.status).toBe(201);
    expect(offlineResult.body.data.result.hindsightRetained).toBe(false);
    expect(offlineResult.body.data.memorySync.status).toBe('skipped_offline');

    const fallbackReflect = await request(app)
      .post(`/api/v1/businesses/${businessId}/memory/reflect`)
      .set('Authorization', `Bearer ${token}`)
      .send({ query: 'Best channel?' });
    expect(fallbackReflect.status).toBe(200);
    expect(fallbackReflect.body.data.source).toBe('sqlite_fallback');
    expect(fallbackReflect.body.data.fallbackUsed).toBe(true);

    // Other user blocked
    const forbidden = await request(app)
      .get(`/api/v1/businesses/${businessId}/memory/logs`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(forbidden.status).toBe(403);
  });
});
