export function buildNegotiationPrompts({
  business,
  influencer,
  campaignGoal,
  proposedDeliverables,
  pricing
}) {
  const systemPrompt = `You are GrowthPilot AI's creator partnership advisor for small businesses.
RULES:
1. Never claim prices are confirmed quotes; refer to them as estimated offers.
2. Generate practical negotiation talking points and ONE polite, personalized manual outreach draft for copy-pasting.
3. Never imply automatic outreach or messaging.
4. Return strictly valid JSON.`;

  const userPrompt = `Generate negotiation suggestions and a manual outreach draft.

BUSINESS:
${JSON.stringify({
  name: business.name,
  category: business.category,
  location: business.location,
  brandTone: business.brandTone,
  instagramHandle: business.instagramHandle
})}

SAMPLE CREATOR PROFILE:
${JSON.stringify({
  name: influencer.name,
  handle: influencer.handle,
  platform: influencer.platform,
  niche: influencer.category,
  location: influencer.location,
  followersCount: influencer.followersCount,
  engagementRate: influencer.engagementRate
})}

CAMPAIGN GOAL: ${campaignGoal || 'Brand awareness and product promotion'}
PROPOSED DELIVERABLES: ${JSON.stringify(proposedDeliverables)}
DETERMINISTIC PRICING ESTIMATE:
${JSON.stringify({
  currency: pricing.currency,
  estimatedFairFee: pricing.estimatedFairFee,
  openingOffer: pricing.openingOffer,
  recommendedOfferMin: pricing.recommendedOfferMin,
  recommendedOfferMax: pricing.recommendedOfferMax
})}

REQUIRED JSON:
{
  "negotiationSuggestions": [
    "3-4 concise, tactical negotiation points referencing the opening offer, deliverables, usage rights, or product gifting."
  ],
  "outreachMessageDraft": "Polite, copy-paste-ready outreach DM/email tailored to the creator and business."
}`;

  return { systemPrompt, userPrompt };
}
