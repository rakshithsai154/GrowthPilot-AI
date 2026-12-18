import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { setupTestDb, teardownTestDb } from '../setup/testDb.js';
import * as llmClient from '../../src/services/llmClient.js';

describe('AI Business Insights APIs', () => {
  let app;
  let token;
  let otherToken;
  let businessId;
  const originalEnv = { ...process.env };

  beforeEach(async () => {
    setupTestDb();
    app = createApp();

    const u1 = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner One',
      email: 'insights1@cafe.com',
      password: 'Password123!'
    });
    token = u1.body.data.token;

    const u2 = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner Two',
      email: 'insights2@cafe.com',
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
        monthlyMarketingBudget: 1200
      });
    businessId = biz.body.data.id;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
    teardownTestDb();
  });

  it('rejects insight generation when there is no sales history', async () => {
    const res = await request(app)
      .post(`/api/v1/businesses/${businessId}/insights/generate`)
      .set('Authorization', `Bearer ${token}`)
      .send({ focusArea: 'Weekday growth' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INSUFFICIENT_SALES_DATA');
  });

  it('returns 502 LLM_PROVIDER_ERROR when LLM provider is not configured', async () => {
    process.env.LLM_API_KEY = '';
    process.env.LLM_BASE_URL = 'https://api.openai.com/v1';

    await request(app)
      .post(`/api/v1/businesses/${businessId}/sales`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        saleDate: '2026-12-17',
        productName: 'Iced Matcha Latte',
        category: 'Beverages',
        channel: 'in_store',
        quantity: 20,
        ordersCount: 15,
        unitPrice: 5.5
      });

    const res = await request(app)
      .post(`/api/v1/businesses/${businessId}/insights/generate`)
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('LLM_PROVIDER_ERROR');
  });

  it('generates, persists, and lists structured AI insights using deterministic sales metrics', async () => {
    await request(app)
      .post(`/api/v1/businesses/${businessId}/sales`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        saleDate: '2026-12-17',
        productName: 'Iced Matcha Latte',
        category: 'Beverages',
        channel: 'in_store',
        quantity: 40,
        ordersCount: 30,
        unitPrice: 5.5
      });

    vi.spyOn(llmClient, 'generateStructuredJson').mockResolvedValue({
      modelName: 'openai:gpt-4o-mini',
      data: {
        executiveSummary: 'Verified revenue is $220.00 across 30 orders led by Iced Matcha Latte.',
        strongPeriods: [{ label: 'Thursday', avgRevenue: 220, driver: 'In-store beverage orders' }],
        weakPeriods: [{ label: 'Weekdays', avgRevenue: 0, cause: 'Limited multi-day data' }],
        growthInsights: [
          {
            title: 'Afternoon Pastry Pairing',
            observation: 'Beverage volume is high.',
            opportunity: 'Bundle pastries for manual WhatsApp VIP outreach.'
          }
        ],
        marketingRecommendations: [
          {
            title: 'Matcha + Pastry Afternoon Bundle',
            channel: 'whatsapp',
            rationale: 'Encourages repeat local visits.',
            priority: 'high',
            expectedImpact: '+10-15% average order value (directional estimate)'
          }
        ],
        risks: [{ title: 'Single-SKU concentration', mitigation: 'Promote seasonal cold brew.' }],
        suggestedCampaigns: [
          {
            title: 'Mid-Week Matcha Pairing',
            goal: 'foot_traffic',
            targetProduct: 'Iced Matcha Latte',
            offerIdea: '15% off pastry with matcha',
            channels: ['instagram', 'whatsapp']
          }
        ],
        uncertaintyNote: 'Small single-day sample size.'
      }
    });

    const genRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/insights/generate`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        startDate: '2026-12-01',
        endDate: '2026-12-18',
        focusArea: 'Afternoon beverage sales',
        useHindsightMemory: false
      });

    expect(genRes.status).toBe(201);
    expect(genRes.body.success).toBe(true);
    expect(genRes.body.data.salesAnalysis.metricsSnapshot.totalRevenue).toBe(220);
    expect(genRes.body.data.salesAnalysis.metricsSnapshot.totalOrders).toBe(30);
    expect(genRes.body.data.salesPeriods.strongPeriods).toHaveLength(1);
    expect(genRes.body.data.marketingRecommendations[0].priority).toBe('high');
    expect(genRes.body.data.hindsightUsed).toBe(false);

    const listRes = await request(app)
      .get(`/api/v1/businesses/${businessId}/insights`)
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.insights).toHaveLength(1);
    expect(listRes.body.data.insights[0].id).toBe(genRes.body.data.id);

    const forbidden = await request(app)
      .get(`/api/v1/businesses/${businessId}/insights`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(forbidden.status).toBe(403);
  });
});
