import { getStoredToken } from './auth.js';

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : { ok: response.ok, text: await response.text() };

  if (!response.ok) {
    const message = data && data.error ? data.error : `Request failed (${response.status})`;
    return { ok: false, status: response.status, error: message, data };
  }

  return { ok: true, status: response.status, data };
}

export function fetchHealth() {
  return apiRequest('/api/health', { method: 'GET' });
}

export function fetchStudents(stream = '') {
  const query = stream ? `?stream=${encodeURIComponent(stream)}` : '';
  return apiRequest(`/api/students${query}`, { method: 'GET' });
}

export function postStudentUpdate(payload) {
  return apiRequest('/api/students', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function postSyncBatch(events) {
  const normalized = (Array.isArray(events) ? events : []).map((evt) => {
    const mutationId = String(evt.client_mutation_id || evt.id || '');
    return mutationId
      ? { ...evt, id: mutationId, client_mutation_id: mutationId }
      : evt;
  });
  return apiRequest('/api/sync', {
    method: 'POST',
    body: JSON.stringify({ events: normalized })
  });
}

export function postIdempotentMutation(type, payload, clientMutationId) {
  return postSyncBatch([
    {
      id: clientMutationId,
      client_mutation_id: clientMutationId,
      type,
      payload
    }
  ]);
}
