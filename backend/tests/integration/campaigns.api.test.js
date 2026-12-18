import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { setupTestDb, teardownTestDb } from '../setup/testDb.js';
import * as llmClient from '../../src/services/llmClient.js';

describe('Campaigns, Instagram & WhatsApp Content APIs', () => {
  let app;
  let token;
  let otherToken;
  let businessId;

  beforeEach(async () => {
    setupTestDb();
    app = createApp();

    const u1 = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner One',
      email: 'camp1@cafe.com',
      password: 'Password123!'
    });
    token = u1.body.data.token;

    const u2 = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner Two',
      email: 'camp2@cafe.com',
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
        brandTone: 'warm, artisanal'
      });
    businessId = biz.body.data.id;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    teardownTestDb();
  });

  it('creates draft campaign, updates manual status, and rejects scheduled status', async () => {
    const createRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/campaigns`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Winter Matcha Drop',
        goal: 'seasonal_promo',
        targetProduct: 'Holiday Pastry Gift Box',
        offerDetails: '15% off pre-orders',
        budget: 400,
        targetChannels: ['instagram', 'whatsapp']
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.status).toBe('draft');
    const campaignId = createRes.body.data.id;

    // Reject 'scheduled' status with INVALID_CAMPAIGN_STATUS
    const badStatus = await request(app)
      .put(`/api/v1/businesses/${businessId}/campaigns/${campaignId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'scheduled' });
    expect(badStatus.status).toBe(400);
    expect(badStatus.body.error.code).toBe('INVALID_CAMPAIGN_STATUS');

    // Allow 'manually_published'
    const goodStatus = await request(app)
      .put(`/api/v1/businesses/${businessId}/campaigns/${campaignId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'manually_published', budget: 450 });
    expect(goodStatus.status).toBe(200);
    expect(goodStatus.body.data.status).toBe('manually_published');
    expect(goodStatus.body.data.budget).toBe(450);

    // Other user blocked
    const forbidden = await request(app)
      .get(`/api/v1/businesses/${businessId}/campaigns/${campaignId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(forbidden.status).toBe(403);
  });

  it('generates full campaign strategy plus Instagram & WhatsApp variants', async () => {
    const spy = vi.spyOn(llmClient, 'generateStructuredJson');

    spy.mockResolvedValueOnce({
      modelName: 'openai:gpt-4o-mini',
      data: {
        strategySummary: 'Pre-order urgency paired with warm storytelling.',
        concept: 'Early-bird festive gifting',
        suggestedDuration: '7 days',
        budgetAllocation: '60% local creator, 40% in-store samples',
        influencerSuggestions: 'Austin micro foodies',
        successMetrics: ['Pre-order redemptions', 'WhatsApp replies'],
        posterPromptBrief: 'Artisanal pastry box next to matcha latte on oak table',
        instagramVariants: [
          {
            variantName: 'Feed Post — Warm Storytelling',
            headline: 'Gifting made delicious',
            bodyText: 'Reserve your Holiday Pastry Gift Box for 15% off.',
            hashtags: ['#AustinEats', '#BrewAndBloom'],
            callToAction: 'DM HOLIDAY to reserve',
            tone: 'warm'
          }
        ],
        whatsappVariants: [
          {
            variantName: 'VIP Broadcast',
            headline: 'Early Access: 15% Off',
            bodyText: 'Hi! Reply BOX to reserve your holiday pastry box at 15% off.',
            callToAction: 'Reply BOX',
            tone: 'friendly'
          }
        ]
      }
    });

    const genRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/campaigns/generate`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Holiday Matcha & Pastry Box Promo',
        goal: 'seasonal_promo',
        targetProduct: 'Holiday Pastry Gift Box',
        offerDetails: '15% off pre-orders',
        targetChannels: ['instagram', 'whatsapp'],
        budget: 400
      });

    expect(genRes.status).toBe(201);
    expect(genRes.body.data.campaign.status).toBe('assets_ready');
    expect(genRes.body.data.instagramContents).toHaveLength(1);
    expect(genRes.body.data.whatsappContents).toHaveLength(1);
    expect(genRes.body.data.manualPublishingReminder).toMatch(/Auto-posting is disabled/i);

    const campaignId = genRes.body.data.campaign.id;

    // Generate Instagram variants
    spy.mockResolvedValueOnce({
      modelName: 'openai:gpt-4o-mini',
      data: {
        variants: [
          {
            variantName: 'Reel Hook',
            headline: 'Fresh from the oven',
            caption: 'Watch our bakers craft holiday matcha croissants!',
            hashtags: ['#AustinCafe', '#MatchaLovers'],
            callToAction: 'Save & DM BOX',
            tone: 'warm'
          },
          {
            variantName: 'Short Punchy',
            headline: 'Ends Dec 23',
            caption: '15% off pre-orders ends soon!',
            hashtags: ['#ATXFoodie'],
            callToAction: 'DM today',
            tone: 'urgent'
          }
        ]
      }
    });

    const igRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/campaigns/${campaignId}/contents/instagram`)
      .set('Authorization', `Bearer ${token}`)
      .send({ format: 'reel', variantsCount: 2, hashtagCount: 5, includeHashtags: true });

    expect(igRes.status).toBe(201);
    expect(igRes.body.data.channel).toBe('instagram');
    expect(igRes.body.data.variants).toHaveLength(2);

    // Generate WhatsApp variants
    spy.mockResolvedValueOnce({
      modelName: 'openai:gpt-4o-mini',
      data: {
        variants: [
          {
            variantName: 'VIP Regulars',
            headline: 'Early Bird',
            messageText: 'Reply BOX for 15% off your holiday gift box!',
            callToAction: 'Reply BOX',
            tone: 'friendly'
          }
        ]
      }
    });

    const waRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/campaigns/${campaignId}/contents/whatsapp`)
      .set('Authorization', `Bearer ${token}`)
      .send({ audienceSegment: 'vip_regulars', variantsCount: 1 });

    expect(waRes.status).toBe(201);
    expect(waRes.body.data.channel).toBe('whatsapp');
    expect(waRes.body.data.variants).toHaveLength(1);

    // Verify campaign details aggregates all saved copy
    const detailRes = await request(app)
      .get(`/api/v1/businesses/${businessId}/campaigns/${campaignId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.instagramContents).toHaveLength(3);
    expect(detailRes.body.data.whatsappContents).toHaveLength(2);
  });
});
