import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { setupTestDb, teardownTestDb } from '../setup/testDb.js';

describe('Influencers Discovery, Negotiation & Shortlist APIs', () => {
  let app;
  let token;
  let otherToken;
  let businessId;

  beforeEach(async () => {
    setupTestDb();
    app = createApp();

    const u1 = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner One',
      email: 'inf1@cafe.com',
      password: 'Password123!'
    });
    token = u1.body.data.token;

    const u2 = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner Two',
      email: 'inf2@cafe.com',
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
        monthlyMarketingBudget: 600
      });
    businessId = biz.body.data.id;
  });

  afterEach(() => {
    teardownTestDb();
  });

  it('lists and filters sample influencers and validates follower bounds', async () => {
    const res = await request(app)
      .get('/api/v1/influencers?location=Austin&platform=instagram')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items.length).toBeGreaterThanOrEqual(2);
    expect(res.body.data.items[0].isSample).toBe(true);
    expect(res.body.data.items.every((i) => i.location.includes('Austin'))).toBe(true);

    const badBounds = await request(app)
      .get('/api/v1/influencers?minFollowers=50000&maxFollowers=10000')
      .set('Authorization', `Bearer ${token}`);
    expect(badBounds.status).toBe(400);
    expect(badBounds.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('recommends influencers, generates negotiation plan, shortlists, and updates status', async () => {
    const recRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/influencers/recommend`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        goal: 'Promote winter holiday pastry gift boxes',
        maxBudget: 600,
        preferredPlatform: 'instagram',
        location: 'Austin, TX',
        limit: 5
      });

    expect(recRes.status).toBe(200);
    expect(recRes.body.data.recommendations.length).toBeGreaterThan(0);
    const topMatch = recRes.body.data.recommendations[0];
    expect(topMatch.matchScore).toBeGreaterThan(50);
    expect(topMatch.influencer.isSample).toBe(true);

    // Negotiate & save to shortlist
    const negRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/influencers/${topMatch.influencer.id}/negotiate`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        campaignGoal: 'Holiday pastry box launch',
        proposedDeliverables: ['1 Instagram Reel', '3 Story frames'],
        targetBudget: 350
      });

    expect(negRes.status).toBe(201);
    expect(negRes.body.data.pricing.isEstimate).toBe(true);
    expect(negRes.body.data.pricing.pricingFactors.length).toBeGreaterThan(0);
    expect(negRes.body.data.negotiationSuggestions.length).toBeGreaterThanOrEqual(3);
    expect(negRes.body.data.outreachMessageDraft).toContain(topMatch.influencer.handle);
    expect(negRes.body.data.status).toBe('shortlisted');

    const recId = negRes.body.data.recommendationId;

    // Get shortlist
    const shortlistRes = await request(app)
      .get(`/api/v1/businesses/${businessId}/influencers/shortlist`)
      .set('Authorization', `Bearer ${token}`);
    expect(shortlistRes.status).toBe(200);
    expect(shortlistRes.body.data.shortlist).toHaveLength(1);
    expect(shortlistRes.body.data.shortlist[0].recommendationId).toBe(recId);

    // Update shortlist status
    const patchRes = await request(app)
      .patch(`/api/v1/businesses/${businessId}/influencers/shortlist/${recId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'contacted_manually' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.status).toBe('contacted_manually');

    // Invalid status rejected
    const badPatch = await request(app)
      .patch(`/api/v1/businesses/${businessId}/influencers/shortlist/${recId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'auto_dm_sent' });
    expect(badPatch.status).toBe(400);

    // Other user blocked
    const forbidden = await request(app)
      .get(`/api/v1/businesses/${businessId}/influencers/shortlist`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(forbidden.status).toBe(403);
  });
});
