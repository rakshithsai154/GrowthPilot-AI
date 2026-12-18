export function buildCampaignStrategyPrompts({ business, salesSummary, payload, hindsightContext }) {
  const systemPrompt = `You are GrowthPilot AI, an expert small-business marketing strategist.
CRITICAL RULES:
1. All campaigns are executed MANUALLY by the business owner (manual Instagram posts/Reels/Stories, manual WhatsApp broadcasts/1-to-1 chats, downloadable posters). Never imply automated posting, auto-sending, or scheduling.
2. Match the business brand tone and target audience.
3. Incorporate past campaign learnings from Hindsight memory when provided.
4. Output strictly valid JSON matching the requested schema.`;

  const channels = payload.targetChannels || ['instagram', 'whatsapp'];

  const userPrompt = `Create a cohesive marketing campaign strategy and initial copy variants.

BUSINESS PROFILE:
${JSON.stringify({
  name: business.name,
  category: business.category,
  location: business.location,
  description: business.description,
  targetAudience: payload.targetAudience || business.targetAudience,
  brandTone: business.brandTone,
  currency: business.currency
})}

RECENT VERIFIED SALES SUMMARY:
${JSON.stringify(salesSummary || { note: 'No sales logged yet' })}

CAMPAIGN BRIEF:
${JSON.stringify({
  title: payload.title,
  goal: payload.goal,
  targetProduct: payload.targetProduct,
  offerDetails: payload.offerDetails,
  budget: payload.budget,
  targetChannels: channels
})}

RECALLED HINDSIGHT MEMORY:
${hindsightContext || 'No past campaign memories recorded yet.'}

REQUIRED JSON OUTPUT:
{
  "strategySummary": "Concise 2-3 sentence strategy including concept, duration, and budget allocation.",
  "concept": "Core creative campaign hook",
  "suggestedDuration": "e.g. 10 days (Dec 14 - Dec 23)",
  "budgetAllocation": "How to split the budget across posters, promos, or creator collabs",
  "influencerSuggestions": "Type of local/niche creators to partner with manually",
  "successMetrics": ["Orders redeemed", "WhatsApp inquiries", "Instagram saves"],
  "posterPromptBrief": "Visual photography/illustration scene prompt (no text instructions, purely visual background & mood)",
  "instagramVariants": ${
    channels.includes('instagram')
      ? `[
    {
      "variantName": "Feed Post — Storytelling",
      "headline": "Short punchy hook",
      "bodyText": "Engaging Instagram caption in brand tone",
      "hashtags": ["#Tag1", "#Tag2", "#Tag3", "#Tag4", "#Tag5"],
      "callToAction": "Clear manual DM/store CTA",
      "tone": "${business.brandTone || 'warm'}"
    }
  ]`
      : '[]'
  },
  "whatsappVariants": ${
    channels.includes('whatsapp')
      ? `[
    {
      "variantName": "Customer Broadcast (Manual Copy)",
      "headline": "Short message opener",
      "bodyText": "Concise, personal WhatsApp promo message ready to copy & send manually",
      "callToAction": "Reply to reserve",
      "tone": "${business.brandTone || 'friendly'}"
    }
  ]`
      : '[]'
  }
}`;

  return { systemPrompt, userPrompt };
}

export function buildInstagramContentPrompts({ business, campaign, payload, hindsightContext }) {
  const systemPrompt = `You are GrowthPilot AI's Instagram copywriter for small businesses.
Generate captions and hashtags ONLY for manual copy-and-paste by the user. Never mention auto-posting.
Output strictly valid JSON.`;

  const userPrompt = `Generate ${payload.variantsCount} Instagram ${payload.format} copy variant(s).

BUSINESS: ${business.name} (${business.category}, ${business.location || 'Local'}, Tone: ${payload.tone || business.brandTone})
CAMPAIGN: ${campaign.title} | Goal: ${campaign.goal} | Product: ${campaign.targetProduct || 'Featured offering'} | Offer: ${campaign.offerDetails || 'Special promotion'}
FORMAT: ${payload.format}
INCLUDE HASHTAGS: ${payload.includeHashtags} (approx ${payload.hashtagCount} hashtags each if true)
CUSTOM INSTRUCTIONS: ${payload.customInstructions || 'None'}
PAST MEMORY CONTEXT: ${hindsightContext || 'None'}

REQUIRED JSON:
{
  "variants": [
    {
      "variantName": "Descriptive variant title",
      "headline": "Hook line",
      "caption": "Full Instagram caption text",
      "hashtags": ["#Hashtag1", "#Hashtag2"],
      "callToAction": "Manual CTA",
      "tone": "${payload.tone || business.brandTone || 'warm'}"
    }
  ]
}`;

  return { systemPrompt, userPrompt };
}

export function buildWhatsAppContentPrompts({ business, campaign, payload, hindsightContext }) {
  const systemPrompt = `You are GrowthPilot AI's WhatsApp Business copywriter for small businesses.
Generate conversational promotional, engagement, and follow-up messages ONLY for manual copy-and-paste. Never imply automated blasting.
Output strictly valid JSON.`;

  const userPrompt = `Generate ${payload.variantsCount} WhatsApp promotional message draft(s).

BUSINESS: ${business.name} (${business.category}, Tone: ${payload.tone || business.brandTone})
CAMPAIGN: ${campaign.title} | Goal: ${campaign.goal} | Product: ${campaign.targetProduct || 'Featured offering'} | Offer: ${campaign.offerDetails || 'Special promotion'}
AUDIENCE SEGMENT: ${payload.audienceSegment}
INCLUDE EMOJIS: ${payload.includeEmojis}
CUSTOM INSTRUCTIONS: ${payload.customInstructions || 'Keep concise and conversational with a clear reply CTA'}
PAST MEMORY CONTEXT: ${hindsightContext || 'None'}

REQUIRED JSON:
{
  "variants": [
    {
      "variantName": "Descriptive variant title (e.g. VIP Early Access / Follow-Up)",
      "headline": "Short title or opener",
      "messageText": "Concise WhatsApp message ready for manual copy-paste",
      "callToAction": "Reply keyword or action",
      "tone": "${payload.tone || business.brandTone || 'friendly'}"
    }
  ]
}`;

  return { systemPrompt, userPrompt };
}
