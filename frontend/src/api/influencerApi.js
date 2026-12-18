import { apiClient, unwrapData } from './client';

export async function listInfluencers(params = {}) {
  const response = await apiClient.get('/influencers', { params });
  return unwrapData(response);
}

export async function recommendInfluencers(businessId, payload = {}) {
  const response = await apiClient.post(`/businesses/${businessId}/influencers/recommend`, payload);
  return unwrapData(response);
}

export async function negotiateInfluencer(businessId, influencerId, payload = {}) {
  const response = await apiClient.post(
    `/businesses/${businessId}/influencers/${influencerId}/negotiate`,
    payload
  );
  return unwrapData(response);
}

export async function getShortlist(businessId, params = {}) {
  const response = await apiClient.get(`/businesses/${businessId}/influencers/shortlist`, {
    params
  });
  return unwrapData(response);
}

export async function updateShortlistStatus(businessId, recId, status) {
  const response = await apiClient.patch(
    `/businesses/${businessId}/influencers/shortlist/${recId}`,
    { status }
  );
  return unwrapData(response);
}
