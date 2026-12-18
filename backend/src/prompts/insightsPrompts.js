export function buildInsightsPrompts({ business, analytics, focusArea, hindsightContext }) {
  const systemPrompt = `You are GrowthPilot AI, a senior small-business growth strategist and retail/marketing analyst.
CRITICAL RULES:
1. Never invent, alter, or recalculate sales numbers. Use ONLY the verified deterministic metrics provided in the input JSON.
2. Never recommend automatic Instagram posting, automatic WhatsApp blasting, or social media auto-scheduling. All marketing actions must be manual-execution friendly (copy-paste captions/messages, downloadable posters, in-store offers, or manual influencer outreach).
3. Always state impact estimates as cautious ranges with clear uncertainty qualifiers based on sample size.
4. Output strictly valid JSON matching the requested schema.`;

  const dataSufficiencyNote =
    analytics.summary.totalOrders < 10
      ? 'Note: Sales sample size is small (< 10 orders). Explicitly mention this limitation and uncertainty in your summary and impact estimates.'
      : 'Sales sample size is sufficient for directional trend analysis, though external seasonality and execution quality still introduce uncertainty.';

  const userPrompt = `Analyze this business and its verified sales analytics, then return JSON with the exact structure below.

BUSINESS PROFILE:
${JSON.stringify(
  {
    name: business.name,
    category: business.category,
    location: business.location,
    description: business.description,
    targetAudience: business.targetAudience,
    brandTone: business.brandTone,
    currency: business.currency,
    monthlyMarketingBudget: business.monthlyMarketingBudget
  },
  null,
  2
)}

FOCUS AREA:
${focusArea || 'Overall revenue growth, weak-period recovery, and channel optimization'}

VERIFIED DETERMINISTIC SALES ANALYTICS:
${JSON.stringify(analytics, null, 2)}

DATA SUFFICIENCY NOTE:
${dataSufficiencyNote}

PAST CAMPAIGN MEMORY (HINDSIGHT):
${hindsightContext || 'No prior campaign memories recorded yet.'}

REQUIRED JSON OUTPUT SCHEMA:
{
  "executiveSummary": "2-4 sentence summary citing exact verified totals and growth %.",
  "strongPeriods": [
    { "label": "e.g. Weekends (Sat-Sun)", "avgRevenue": 0, "driver": "Observed driver from data" }
  ],
  "weakPeriods": [
    { "label": "e.g. Tuesdays", "avgRevenue": 0, "cause": "Likely reason based on business context" }
  ],
  "growthInsights": [
    { "title": "Insight title", "observation": "Data-backed observation", "opportunity": "Concrete action" }
  ],
  "marketingRecommendations": [
    {
      "title": "Actionable manual campaign idea",
      "channel": "instagram | whatsapp | in_store | influencer | multi",
      "rationale": "Why this fits the metrics & audience",
      "priority": "high | medium | low",
      "expectedImpact": "Estimated range with uncertainty, e.g. '+8-15% mid-week revenue (directional estimate)'"
    }
  ],
  "risks": [
    { "title": "Business or concentration risk", "mitigation": "Practical mitigation" }
  ],
  "suggestedCampaigns": [
    {
      "title": "Suggested campaign title",
      "goal": "seasonal_promo | product_launch | foot_traffic | clear_inventory | loyalty",
      "targetProduct": "Product name from analytics",
      "offerIdea": "Promo or bundle offer",
      "channels": ["instagram", "whatsapp"]
    }
  ],
  "uncertaintyNote": "Brief note explaining estimate assumptions and data limitations."
}`;

  return { systemPrompt, userPrompt };
}
