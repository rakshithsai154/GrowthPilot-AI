import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { setupTestDb, teardownTestDb } from '../setup/testDb.js';
import * as llmClient from '../../src/services/llmClient.js';
import * as hindsightService from '../../src/services/hindsightService.js';

describe('Complete 16-Step GrowthPilot AI User Journey E2E', () => {
  let app;
  let tempStorageDir;
  const originalEnv = { ...process.env };

  beforeEach(() => {
    setupTestDb();
    tempStorageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gp-e2e-'));
    process.env.POSTER_STORAGE_DIR = tempStorageDir;
    process.env.IMAGE_GEN_PROVIDER = 'fallback';
    process.env.HINDSIGHT_API_URL = 'http://localhost:8888';
    process.env.HINDSIGHT_API_KEY = 'e2e-key';

    app = createApp();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    hindsightService.setHindsightClientFactory(null);
    vi.restoreAllMocks();
    teardownTestDb();
    fs.rmSync(tempStorageDir, { recursive: true, force: true });
  });

  it('executes the complete 16-step solo business owner journey end-to-end', async () => {
    const mockHindsightStore = [];
    const mockClient = {
      createBank: vi.fn().mockResolvedValue({}),
      retain: vi.fn().mockImplementation(async (_bankId, content) => {
        mockHindsightStore.push({ id: String(mockHindsightStore.length + 1), text: content, type: 'experience' });
        return { success: true };
      }),
      recall: vi.fn().mockImplementation(async () => ({
        results: mockHindsightStore
      })),
      reflect: vi.fn().mockImplementation(async () => ({
        text: 'WhatsApp VIP broadcasts + 4:5 posters achieved 350% ROI.',
        based_on: { memories: mockHindsightStore }
      }))
    };
    hindsightService.setHindsightClientFactory(() => mockClient);

    const llmSpy = vi.spyOn(llmClient, 'generateStructuredJson');

    // 1. Register
    const regRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Saket Owner',
      email: 'saket@brewandbloom.com',
      password: 'StrongPassword!2026'
    });
    expect(regRes.status).toBe(201);

    // 2. Login
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'saket@brewandbloom.com',
      password: 'StrongPassword!2026'
    });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.token;
    const authHeader = `Bearer ${token}`;

    // 3. Create Business
    const bizRes = await request(app)
      .post('/api/v1/businesses')
      .set('Authorization', authHeader)
      .send({
        name: 'Brew & Bloom Cafe',
        category: 'Food & Beverage',
        location: 'Austin, TX',
        targetAudience: 'Young professionals and remote workers',
        brandTone: 'warm, vibrant, modern',
        currency: 'USD',
        monthlyMarketingBudget: 1200,
        instagramHandle: '@brewandbloomatx',
        whatsappBusinessNumber: '+1-512-555-0199'
      });
    expect(bizRes.status).toBe(201);
    const businessId = bizRes.body.data.id;

    // 4. Add Sales (bulk + single)
    const today = new Date().toISOString().slice(0, 10);
    const saleRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/sales`)
      .set('Authorization', authHeader)
      .send({
        saleDate: today,
        productName: 'Iced Matcha Latte',
        category: 'Beverages',
        channel: 'in_store',
        quantity: 40,
        ordersCount: 32,
        unitPrice: 5.5
      });
    expect(saleRes.status).toBe(201);

    const importRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/sales/import`)
      .set('Authorization', authHeader)
      .send({
        format: 'json',
        records: [
          {
            saleDate: today,
            productName: 'Holiday Pastry Gift Box',
            category: 'Gift Boxes',
            channel: 'whatsapp_manual',
            quantity: 10,
            ordersCount: 8,
            unitPrice: 45
          }
        ]
      });
    expect(importRes.status).toBe(201);

    // 5. View Sales Analytics
    const analyticsRes = await request(app)
      .get(`/api/v1/businesses/${businessId}/sales/analytics`)
      .set('Authorization', authHeader);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.summary.totalRevenue).toBe(670);
    expect(analyticsRes.body.data.summary.totalOrders).toBe(40);

    // 6. Generate AI Insights (before campaign history)
    llmSpy.mockResolvedValueOnce({
      modelName: 'openai:gpt-4o-mini',
      data: {
        executiveSummary: 'Revenue is $670 across 40 orders led by Holiday Pastry Gift Box.',
        strongPeriods: [{ label: 'Today', avgRevenue: 670, driver: 'In-store & WhatsApp orders' }],
        weakPeriods: [{ label: 'Early Weekdays', avgRevenue: 0, cause: 'Need mid-week offers' }],
        growthInsights: [{ title: 'Bundle Opportunity', observation: 'Strong matcha demand.', opportunity: 'Pair with pastries.' }],
        marketingRecommendations: [
          { title: 'WhatsApp VIP Gift Box Promo', channel: 'whatsapp', rationale: 'High AOV', priority: 'high', expectedImpact: '+12% revenue' }
        ],
        risks: [{ title: 'Limited days tracked', mitigation: 'Continue daily sales logging.' }],
        suggestedCampaigns: [],
        uncertaintyNote: 'Single-day sample'
      }
    });

    const insight1 = await request(app)
      .post(`/api/v1/businesses/${businessId}/insights/generate`)
      .set('Authorization', authHeader)
      .send({ focusArea: 'Holiday pre-orders', useHindsightMemory: true });
    expect(insight1.status).toBe(201);
    expect(insight1.body.data.hindsightUsed).toBe(false);

    // 7. Discover Influencers + Shortlist
    const infRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/influencers/recommend`)
      .set('Authorization', authHeader)
      .send({ goal: 'Holiday pastry box', maxBudget: 600, location: 'Austin, TX', limit: 3 });
    expect(infRes.status).toBe(200);
    expect(infRes.body.data.recommendations.length).toBeGreaterThan(0);

    const topCreatorId = infRes.body.data.recommendations[0].influencer.id;
    const negRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/influencers/${topCreatorId}/negotiate`)
      .set('Authorization', authHeader)
      .send({ campaignGoal: 'Holiday box launch', proposedDeliverables: ['1 Reel', '2 Stories'] });
    expect(negRes.status).toBe(201);

    // 8. Create a Campaign
    const campRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/campaigns`)
      .set('Authorization', authHeader)
      .send({
        title: 'Holiday Matcha & Pastry Box Promo',
        goal: 'seasonal_promo',
        targetProduct: 'Holiday Pastry Gift Box',
        offerDetails: '15% off pre-orders',
        budget: 400,
        targetChannels: ['instagram', 'whatsapp']
      });
    expect(campRes.status).toBe(201);
    const campaignId = campRes.body.data.id;

    // 9. Generate an Actual Poster
    const posterRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/posters/generate`)
      .set('Authorization', authHeader)
      .send({
        campaignId,
        title: 'Holiday Box 4:5 Poster',
        headlineText: '15% OFF HOLIDAY BOXES',
        discountText: '15% OFF',
        aspectRatio: '4:5',
        format: 'png'
      });
    expect(posterRes.status).toBe(201);
    const posterId = posterRes.body.data.id;

    const dlRes = await request(app)
      .get(`/api/v1/posters/${posterId}/download`)
      .set('Authorization', authHeader)
      .buffer(true);
    expect(dlRes.status).toBe(200);
    expect(dlRes.body.subarray(0, 4).toString('hex')).toBe('89504e47');

    // 10. Generate Instagram Content
    llmSpy.mockResolvedValueOnce({
      modelName: 'openai:gpt-4o-mini',
      data: {
        variants: [
          {
            variantName: 'Feed Storytelling',
            headline: 'Holiday Gifting Made Easy',
            caption: 'Pre-order our Holiday Pastry Gift Box for 15% off!',
            hashtags: ['#AustinEats', '#BrewAndBloom'],
            callToAction: 'DM HOLIDAY',
            tone: 'warm'
          }
        ]
      }
    });
    const igRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/campaigns/${campaignId}/contents/instagram`)
      .set('Authorization', authHeader)
      .send({ format: 'feed_post', variantsCount: 1 });
    expect(igRes.status).toBe(201);

    // 11. Generate WhatsApp Content
    llmSpy.mockResolvedValueOnce({
      modelName: 'openai:gpt-4o-mini',
      data: {
        variants: [
          {
            variantName: 'VIP Regulars',
            headline: 'Early Access',
            messageText: 'Reply BOX to reserve your Holiday Gift Box at 15% off!',
            callToAction: 'Reply BOX',
            tone: 'friendly'
          }
        ]
      }
    });
    const waRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/campaigns/${campaignId}/contents/whatsapp`)
      .set('Authorization', authHeader)
      .send({ audienceSegment: 'vip_regulars', variantsCount: 1 });
    expect(waRes.status).toBe(201);

    // 12 & 13. Record Campaign Results Manually & Store in Hindsight
    const resultRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/campaigns/${campaignId}/results`)
      .set('Authorization', authHeader)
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
        qualitativeNotes: 'WhatsApp VIP drove 27 of 38 orders; 4:5 poster drove Instagram saves.',
        syncToHindsight: true
      });
    expect(resultRes.status).toBe(201);
    expect(resultRes.body.data.result.roiPercentage).toBe(350);
    expect(resultRes.body.data.result.hindsightRetained).toBe(true);
    expect(resultRes.body.data.memorySync.status).toBe('success');

    // 14. Recall Previous Memories (and Reflect)
    const recallRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/memory/recall`)
      .set('Authorization', authHeader)
      .send({ query: 'WhatsApp VIP holiday gift box', limit: 5 });
    expect(recallRes.status).toBe(200);
    expect(recallRes.body.data.memories.length).toBeGreaterThan(0);

    // 15. Generate Improved Recommendations Informed by Recalled Hindsight Memory
    llmSpy.mockResolvedValueOnce({
      modelName: 'openai:gpt-4o-mini',
      data: {
        executiveSummary: 'Building on 350% ROI from WhatsApp VIP Holiday Box promos, scale VIP bundles.',
        strongPeriods: [{ label: 'Today', avgRevenue: 670, driver: 'Matcha & Gift Boxes' }],
        weakPeriods: [],
        growthInsights: [{ title: 'WhatsApp VIP Retention', observation: '27/38 orders via WhatsApp', opportunity: 'Run Q1 VIP pre-orders.' }],
        marketingRecommendations: [
          { title: 'Repeat WhatsApp VIP + 4:5 Poster Playbook', channel: 'whatsapp', rationale: 'Proven 350% ROI in Hindsight memory', priority: 'high', expectedImpact: '+20% repeat orders' }
        ],
        risks: [],
        suggestedCampaigns: [],
        uncertaintyNote: 'Based on 1 past campaign'
      }
    });

    const insight2 = await request(app)
      .post(`/api/v1/businesses/${businessId}/insights/generate`)
      .set('Authorization', authHeader)
      .send({ focusArea: 'Q1 repeat campaign', useHindsightMemory: true });
    expect(insight2.status).toBe(201);
    expect(insight2.body.data.hindsightUsed).toBe(true);
    expect(insight2.body.data.salesAnalysis.executiveSummary).toContain('350% ROI');

    // 16. View the Dashboard
    const dashRes = await request(app)
      .get(`/api/v1/businesses/${businessId}/dashboard?days=30`)
      .set('Authorization', authHeader);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.dashboardSummary.totalRevenue).toBe(670);
    expect(dashRes.body.data.dashboardSummary.generatedPostersCount).toBe(1);
    expect(dashRes.body.data.dashboardSummary.downloadedPostersCount).toBe(1);
    expect(dashRes.body.data.campaignPerformance.totalLoggedRevenue).toBe(1710);
    expect(dashRes.body.data.influencerSummary.shortlistedCount).toBe(1);
    expect(dashRes.body.data.latestInsight.hindsightUsed).toBe(true);

    // Logout & verify token revocation
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', authHeader)
      .send({});
    expect(logoutRes.status).toBe(200);

    const postLogout = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', authHeader);
    expect(postLogout.status).toBe(401);
  });
});
