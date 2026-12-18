const PLATFORM_BASE_CPM = {
  instagram: 14.0,
  youtube: 20.0,
  tiktok: 11.5,
  multi: 15.0
};

function roundToNearest5(val) {
  return Math.max(50, Math.round(val / 5) * 5);
}

function computeDeliverablesMultiplier(deliverables = []) {
  if (!Array.isArray(deliverables) || deliverables.length === 0) {
    return { multiplier: 1.0, summary: 'Standard single campaign post baseline (1.0x)' };
  }

  let weight = 0;
  for (const item of deliverables) {
    const text = String(item).toLowerCase();
    if (text.includes('video') || text.includes('youtube')) {
      weight += 1.0;
    } else if (text.includes('reel') || text.includes('tiktok')) {
      weight += 0.75;
    } else if (text.includes('carousel') || text.includes('post')) {
      weight += 0.55;
    } else if (text.includes('story') || text.includes('stories')) {
      weight += 0.25;
    } else {
      weight += 0.5;
    }
  }

  const multiplier = Math.max(0.75, Math.min(2.5, Number(weight.toFixed(2))));
  return {
    multiplier,
    summary: `${deliverables.length} deliverable(s) weighted at ${multiplier}x`
  };
}

/**
 * Deterministic influencer collaboration price estimation model.
 * Produces non-binding estimated price ranges plus transparent calculation factors.
 */
export function calculateInfluencerPricing(influencer, proposedDeliverables = [], targetBudget = null) {
  const platform = influencer.platform || 'instagram';
  const baselineCpmRate = PLATFORM_BASE_CPM[platform] || 14.0;

  // Reach proxy: use avg_views when available, or 25% of followers
  const effectiveViews =
    influencer.avgViews && influencer.avgViews > 0
      ? influencer.avgViews
      : Math.round((influencer.followersCount || 10000) * 0.25);

  const cpmBase = (effectiveViews / 1000) * baselineCpmRate;

  // Engagement multiplier: 4% is neutral (1.0x), higher engagement boosts value up to 1.35x
  const engagementRate = Number(influencer.engagementRate || 3.5);
  const engagementMultiplier = Number(
    Math.max(0.85, Math.min(1.35, 1 + (engagementRate - 4.0) * 0.08)).toFixed(2)
  );

  const { multiplier: deliverablesMultiplier, summary: deliverablesSummary } =
    computeDeliverablesMultiplier(proposedDeliverables);

  // Blend deterministic formula with creator's benchmark bracket midpoint for realism
  const formulaPrice = cpmBase * engagementMultiplier * deliverablesMultiplier;
  const bracketMid =
    ((Number(influencer.estimatedMinRate || 150) + Number(influencer.estimatedMaxRate || 350)) / 2) *
    Math.max(0.85, Math.min(1.6, deliverablesMultiplier));

  const rawFairFee = formulaPrice * 0.55 + bracketMid * 0.45;
  const estimatedFairFee = roundToNearest5(rawFairFee);
  const recommendedOfferMin = roundToNearest5(estimatedFairFee * 0.8);
  const recommendedOfferMax = roundToNearest5(estimatedFairFee * 1.1);
  const openingOffer = recommendedOfferMin;

  const pricingFactors = [
    `Platform baseline (${platform}): $${baselineCpmRate.toFixed(2)} CPM benchmark`,
    `Estimated reach/views: ${effectiveViews.toLocaleString('en-US')} avg views (${(influencer.followersCount || 0).toLocaleString('en-US')} followers)`,
    `Engagement adjustment: ${engagementRate}% engagement rate (${engagementMultiplier}x factor)`,
    `Deliverables scope: ${deliverablesSummary}`,
    `Creator bracket benchmark: ${influencer.currency || 'USD'} ${influencer.estimatedMinRate}–${influencer.estimatedMaxRate}`
  ];

  if (targetBudget && Number(targetBudget) > 0) {
    pricingFactors.push(
      Number(targetBudget) >= recommendedOfferMin
        ? `Target budget (${influencer.currency || 'USD'} ${targetBudget}) aligns with recommended offer range.`
        : `Target budget (${influencer.currency || 'USD'} ${targetBudget}) is below cash range; consider adding gifted products or affiliate bonus.`
    );
  }

  return {
    currency: influencer.currency || 'USD',
    baselineCpmRate,
    estimatedFairFee,
    openingOffer,
    recommendedOfferMin,
    recommendedOfferMax,
    pricingFactors,
    isEstimate: true,
    estimateDisclaimer:
      'Estimated range only (not a confirmed creator quote). Actual rates vary by usage rights, exclusivity, and seasonality.'
  };
}
