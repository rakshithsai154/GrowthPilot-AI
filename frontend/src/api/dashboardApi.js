import { apiClient, unwrapData } from './client';

export async function getDashboardSummary(businessId, params = {}) {
  const response = await apiClient.get(`/businesses/${businessId}/dashboard`, { params });
  return unwrapData(response);
}
