import axios from 'axios';

export const AUTH_TOKEN_STORAGE_KEY = 'gp_auth_token';
export const ACTIVE_BUSINESS_STORAGE_KEY = 'gp_active_business_id';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const apiClient = axios.create({
  baseURL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json'
  }
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status || 0;
    const payload = error.response?.data?.error;

    if (status === 401) {
      window.dispatchEvent(new CustomEvent('gp:unauthorized'));
    }

    const normalizedError = new Error(
      payload?.message || error.message || 'An unexpected network error occurred'
    );
    normalizedError.status = status;
    normalizedError.code = payload?.code || (status === 0 ? 'NETWORK_ERROR' : 'API_ERROR');
    normalizedError.details = Array.isArray(payload?.details) ? payload.details : [];

    return Promise.reject(normalizedError);
  }
);

export function unwrapData(response) {
  return response.data?.data;
}

export async function checkHealth() {
  const response = await apiClient.get('/health');
  return unwrapData(response);
}
