export function formatCurrency(amount, currency = 'USD') {
  const val = Number(amount || 0);
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 2
    }).format(val);
  } catch {
    return `${currency || 'USD'} ${val.toFixed(2)}`;
  }
}

export function formatNumber(value) {
  return new Intl.NumberFormat('en-US').format(Number(value || 0));
}

export const CHANNEL_LABELS = {
  in_store: 'In-Store',
  whatsapp_manual: 'WhatsApp (Manual)',
  instagram_manual: 'Instagram (Manual)',
  website: 'Website',
  other: 'Other'
};

export function formatChannel(channel) {
  return CHANNEL_LABELS[channel] || channel || 'Other';
}
