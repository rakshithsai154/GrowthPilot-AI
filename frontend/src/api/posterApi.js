import { apiClient, unwrapData } from './client';

export async function generatePoster(businessId, payload) {
  const response = await apiClient.post(`/businesses/${businessId}/posters/generate`, payload);
  return unwrapData(response);
}

export async function listPosters(businessId, params = {}) {
  const response = await apiClient.get(`/businesses/${businessId}/posters`, { params });
  return unwrapData(response);
}

export async function getPoster(posterId) {
  const response = await apiClient.get(`/posters/${posterId}`);
  return unwrapData(response);
}

export async function fetchPosterBlobUrl(posterId) {
  const response = await apiClient.get(`/posters/${posterId}/file`, {
    responseType: 'blob'
  });
  return URL.createObjectURL(response.data);
}

export async function downloadPosterFile(posterId, fallbackTitle = 'poster') {
  const response = await apiClient.get(`/posters/${posterId}/download`, {
    responseType: 'blob'
  });

  const disposition = response.headers?.['content-disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const ext = response.data?.type === 'image/webp' ? 'webp' : 'png';
  const safeSlug = String(fallbackTitle)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const filename = match?.[1] || `${safeSlug || 'poster'}-${posterId}.${ext}`;

  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function deletePoster(posterId) {
  const response = await apiClient.delete(`/posters/${posterId}`);
  return unwrapData(response);
}
