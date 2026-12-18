import { apiClient, unwrapData } from './client';

export async function listInsights(businessId, params = {}) {
  const response = await apiClient.get(`/businesses/${businessId}/insights`, { params });
  return unwrapData(response);
}

export async function generateInsights(businessId, payload) {
  const response = await apiClient.post(`/businesses/${businessId}/insights/generate`, payload);
  return unwrapData(response);
}
