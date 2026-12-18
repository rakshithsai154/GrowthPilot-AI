import { apiClient, unwrapData } from './client';

export async function listBusinesses() {
  const response = await apiClient.get('/businesses');
  return unwrapData(response);
}

export async function createBusiness(payload) {
  const response = await apiClient.post('/businesses', payload);
  return unwrapData(response);
}

export async function getBusiness(businessId) {
  const response = await apiClient.get(`/businesses/${businessId}`);
  return unwrapData(response);
}

export async function updateBusiness(businessId, payload) {
  const response = await apiClient.put(`/businesses/${businessId}`, payload);
  return unwrapData(response);
}
