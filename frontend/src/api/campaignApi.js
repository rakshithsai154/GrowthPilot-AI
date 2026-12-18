import { apiClient, unwrapData } from './client';

export async function listCampaigns(businessId, params = {}) {
  const response = await apiClient.get(`/businesses/${businessId}/campaigns`, { params });
  return unwrapData(response);
}

export async function createCampaign(businessId, payload) {
  const response = await apiClient.post(`/businesses/${businessId}/campaigns`, payload);
  return unwrapData(response);
}

export async function getCampaignDetails(businessId, campaignId) {
  const response = await apiClient.get(`/businesses/${businessId}/campaigns/${campaignId}`);
  return unwrapData(response);
}

export async function updateCampaign(businessId, campaignId, payload) {
  const response = await apiClient.put(`/businesses/${businessId}/campaigns/${campaignId}`, payload);
  return unwrapData(response);
}

export async function generateCampaign(businessId, payload) {
  const response = await apiClient.post(`/businesses/${businessId}/campaigns/generate`, payload);
  return unwrapData(response);
}

export async function generateInstagramContent(businessId, campaignId, payload) {
  const response = await apiClient.post(
    `/businesses/${businessId}/campaigns/${campaignId}/contents/instagram`,
    payload
  );
  return unwrapData(response);
}

export async function generateWhatsAppContent(businessId, campaignId, payload) {
  const response = await apiClient.post(
    `/businesses/${businessId}/campaigns/${campaignId}/contents/whatsapp`,
    payload
  );
  return unwrapData(response);
}

export async function logCampaignResult(businessId, campaignId, payload) {
  const response = await apiClient.post(
    `/businesses/${businessId}/campaigns/${campaignId}/results`,
    payload
  );
  return unwrapData(response);
}

export async function getCampaignResults(businessId, campaignId) {
  const response = await apiClient.get(
    `/businesses/${businessId}/campaigns/${campaignId}/results`
  );
  return unwrapData(response);
}

export async function updateCampaignResult(businessId, campaignId, resultId, payload) {
  const response = await apiClient.put(
    `/businesses/${businessId}/campaigns/${campaignId}/results/${resultId}`,
    payload
  );
  return unwrapData(response);
}
