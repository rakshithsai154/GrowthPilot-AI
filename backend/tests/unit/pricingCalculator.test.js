import { describe, it, expect } from 'vitest';
import { calculateInfluencerPricing } from '../../src/utils/pricingCalculator.js';

describe('pricingCalculator unit tests', () => {
  it('computes deterministic pricing range, opening offer, and factors', () => {
    const pricing = calculateInfluencerPricing(
      {
        platform: 'instagram',
        followersCount: 24500,
        avgViews: 6800,
        engagementRate: 5.4,
        estimatedMinRate: 250,
        estimatedMaxRate: 450,
        currency: 'USD'
      },
      ['1 Instagram Reel', '3 Story frames'],
      350
    );

    expect(pricing.currency).toBe('USD');
    expect(pricing.baselineCpmRate).toBe(14.0);
    expect(pricing.estimatedFairFee).toBeGreaterThan(0);
    expect(pricing.recommendedOfferMin).toBeLessThanOrEqual(pricing.estimatedFairFee);
    expect(pricing.recommendedOfferMax).toBeGreaterThanOrEqual(pricing.estimatedFairFee);
    expect(pricing.isEstimate).toBe(true);
    expect(pricing.pricingFactors.length).toBeGreaterThanOrEqual(5);
  });

  it('scales higher for multi-deliverable YouTube packages than single static posts', () => {
    const creator = {
      platform: 'youtube',
      followersCount: 50000,
      avgViews: 15000,
      engagementRate: 4.5,
      estimatedMinRate: 500,
      estimatedMaxRate: 900,
      currency: 'USD'
    };

    const single = calculateInfluencerPricing(creator, ['1 Community Post']);
    const fullVideo = calculateInfluencerPricing(creator, ['1 Dedicated YouTube Video', '2 Reels']);
    expect(fullVideo.estimatedFairFee).toBeGreaterThan(single.estimatedFairFee);
  });
});
