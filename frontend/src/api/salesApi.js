import { apiClient, unwrapData } from './client';

export async function listSales(businessId, params = {}) {
  const response = await apiClient.get(`/businesses/${businessId}/sales`, { params });
  return unwrapData(response);
}

export async function createSale(businessId, payload) {
  const response = await apiClient.post(`/businesses/${businessId}/sales`, payload);
  return unwrapData(response);
}

export async function importSales(businessId, payload) {
  const response = await apiClient.post(`/businesses/${businessId}/sales/import`, payload);
  return unwrapData(response);
}

export async function updateSale(businessId, saleId, payload) {
  const response = await apiClient.put(`/businesses/${businessId}/sales/${saleId}`, payload);
  return unwrapData(response);
}

export async function deleteSale(businessId, saleId) {
  const response = await apiClient.delete(`/businesses/${businessId}/sales/${saleId}`);
  return unwrapData(response);
}

export async function getSalesAnalytics(businessId, params = {}) {
  const response = await apiClient.get(`/businesses/${businessId}/sales/analytics`, { params });
  return unwrapData(response);
}
