export function formatCampaignOutcomeMemory({ business, campaign, result }) {
  const roiLabel =
    result.roiPercentage !== null && result.roiPercentage !== undefined
      ? `${result.roiPercentage}% ROI`
      : 'ROI not calculated (zero spend)';

  return [
    `Business: ${business.name} (${business.category}, ${business.location || 'Local'}).`,
    `Campaign: "${campaign.title}" (Goal: ${campaign.goal}, Product: ${campaign.targetProduct || 'General'}, Offer: ${campaign.offerDetails || 'Standard'}).`,
    `Channel used manually: ${result.channelUsed}. Period: ${result.reportedPeriod || 'Not specified'}.`,
    `Performance: ${result.orders} orders, ${business.currency} ${result.revenue} revenue on ${business.currency} ${result.campaignCost} spend (${roiLabel}), ${result.reach} reach, ${result.views} views, ${result.clicks} clicks, ${result.enquiries} enquiries.`,
    result.qualitativeNotes ? `Observed lessons: ${result.qualitativeNotes}` : ''
  ]
    .filter(Boolean)
    .join(' ');
}
