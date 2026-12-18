import { apiClient, unwrapData } from './client';

export async function retainMemory(businessId, payload) {
  const response = await apiClient.post(`/businesses/${businessId}/memory/retain`, payload);
  return unwrapData(response);
}

export async function recallMemories(businessId, payload) {
  const response = await apiClient.post(`/businesses/${businessId}/memory/recall`, payload);
  return unwrapData(response);
}

export async function reflectMemories(businessId, payload) {
  const response = await apiClient.post(`/businesses/${businessId}/memory/reflect`, payload);
  return unwrapData(response);
}

export async function getMemoryLogs(businessId, params = {}) {
  const response = await apiClient.get(`/businesses/${businessId}/memory/logs`, { params });
  return unwrapData(response);
}
