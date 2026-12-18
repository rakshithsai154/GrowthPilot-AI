import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { setupTestDb, teardownTestDb } from '../setup/testDb.js';
import * as llmClient from '../../src/services/llmClient.js';

describe('Dashboard API (GET /api/v1/businesses/:businessId/dashboard)', () => {
  let app;
  let token;
  let otherToken;
  let businessId;
  let tempStorageDir;
  const originalEnv = { ...process.env };

  beforeEach(async () => {
    setupTestDb();
    tempStorageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gp-dash-'));
    process.env.POSTER_STORAGE_DIR = tempStorageDir;
    process.env.IMAGE_GEN_PROVIDER = 'fallback';
    process.env.HINDSIGHT_API_URL = '';

    app = createApp();

    const u1 = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner One',
      email: 'dash1@cafe.com',
      password: 'Password123!'
    });
    token = u1.body.data.token;

    const u2 = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner Two',
      email: 'dash2@cafe.com',
      password: 'Password123!'
    });
    otherToken = u2.body.data.token;

    const biz = await request(app)
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Brew & Bloom Cafe',
        category: 'Food & Beverage',
        location: 'Austin, TX',
        currency: 'USD'
      });
    businessId = biz.body.data.id;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
    teardownTestDb();
    fs.rmSync(tempStorageDir, { recursive: true, force: true });
  });

  it('returns clean empty-state structure for a brand-new business', async () => {
    const res = await request(app)
      .get(`/api/v1/businesses/${businessId}/dashboard`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.dashboardSummary.totalRevenue).toBe(0);
    expect(res.body.data.dashboardSummary.totalOrders).toBe(0);
    expect(res.body.data.salesTrends).toEqual([]);
    expect(res.body.data.topProducts).toEqual([]);
    expect(res.body.data.latestInsight).toBeNull();
    expect(res.body.data.recentActivity).toEqual([]);
  });

  it('aggregates real sales, campaigns, posters, shortlist, insights, and activity', async () => {
    const today = new Date().toISOString().slice(0, 10);

    await request(app)
      .post(`/api/v1/businesses/${businessId}/sales`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        saleDate: today,
        productName: 'Iced Matcha Latte',
        category: 'Beverages',
        channel: 'in_store',
        quantity: 20,
        ordersCount: 15,
        unitPrice: 5.5
      });

    await request(app)
      .post(`/api/v1/businesses/${businessId}/sales`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        saleDate: today,
        productName: 'Butter Croissant',
        category: 'Bakery',
        channel: 'whatsapp_manual',
        quantity: 5,
        ordersCount: 5,
        unitPrice: 4.0
      });

    const camp = await request(app)
      .post(`/api/v1/businesses/${businessId}/campaigns`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Holiday Box Promo',
        goal: 'seasonal_promo',
        budget: 200,
        targetChannels: ['instagram', 'whatsapp']
      });
    const campId = camp.body.data.id;

    await request(app)
      .post(`/api/v1/businesses/${businessId}/campaigns/${campId}/results`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        channelUsed: 'both',
        orders: 12,
        revenue: 540,
        campaignCost: 120
      });

    const poster = await request(app)
      .post(`/api/v1/businesses/${businessId}/posters/generate`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        campaignId: campId,
        title: 'Holiday Poster',
        headlineText: '15% OFF BOXES',
        aspectRatio: '4:5'
      });
    await request(app)
      .get(`/api/v1/posters/${poster.body.data.id}/download`)
      .set('Authorization', `Bearer ${token}`);

    const infList = await request(app)
      .get('/api/v1/influencers?limit=1')
      .set('Authorization', `Bearer ${token}`);
    await request(app)
      .post(`/api/v1/businesses/${businessId}/influencers/${infList.body.data.items[0].id}/negotiate`)
      .set('Authorization', `Bearer ${token}`)
      .send({ campaignGoal: 'Holiday launch' });

    vi.spyOn(llmClient, 'generateStructuredJson').mockResolvedValue({
      modelName: 'openai:gpt-4o-mini',
      data: {
        executiveSummary: 'Revenue reached $130.00 across 20 orders.',
        strongPeriods: [],
        weakPeriods: [],
        growthInsights: [],
        marketingRecommendations: [
          {
            title: 'Pair Croissants with Matcha',
            channel: 'whatsapp',
            rationale: 'Boosts bakery attach rate.',
            priority: 'high',
            expectedImpact: '+12% AOV'
          }
        ],
        risks: [],
        suggestedCampaigns: [],
        uncertaintyNote: 'Small sample'
      }
    });

    await request(app)
      .post(`/api/v1/businesses/${businessId}/insights/generate`)
      .set('Authorization', `Bearer ${token}`)
      .send({ useHindsightMemory: false });

    const dashRes = await request(app)
      .get(`/api/v1/businesses/${businessId}/dashboard?days=30`)
      .set('Authorization', `Bearer ${token}`);

    expect(dashRes.status).toBe(200);
    const d = dashRes.body.data;
    expect(d.dashboardSummary.totalRevenue).toBe(130);
    expect(d.dashboardSummary.totalOrders).toBe(20);
    expect(d.dashboardSummary.averageOrderValue).toBe(6.5);
    expect(d.dashboardSummary.activeCampaignsCount).toBe(1);
    expect(d.dashboardSummary.generatedPostersCount).toBe(1);
    expect(d.dashboardSummary.downloadedPostersCount).toBe(1);
    expect(d.topProducts[0].productName).toBe('Iced Matcha Latte');
    expect(d.weakProducts[0].productName).toBe('Butter Croissant');
    expect(d.campaignPerformance.totalLoggedRevenue).toBe(540);
    expect(d.campaignPerformance.averageRoiPercentage).toBe(350);
    expect(d.influencerSummary.shortlistedCount).toBe(1);
    expect(d.latestInsight.executiveSummary).toContain('$130.00');
    expect(d.recentActivity.length).toBeGreaterThan(0);

    // Other user blocked
    const forbidden = await request(app)
      .get(`/api/v1/businesses/${businessId}/dashboard`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(forbidden.status).toBe(403);
  });
});
