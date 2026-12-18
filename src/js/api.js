const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) ||
  (typeof window !== 'undefined' && window.location.port === '5173'
    ? 'http://127.0.0.1:5000/api'
    : '/api');

let inMemoryToken = '';

// Clear any legacy token stored in localStorage
try {
  localStorage.removeItem('carbontrack_jwt_token');
} catch {
  // Ignore storage errors
}

export function getToken() {
  return inMemoryToken;
}

export function setToken(token) {
  inMemoryToken = token || '';
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'CarbonTrack');
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const isCrossOrigin = /^https?:\/\//i.test(API_BASE);
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: isCrossOrigin ? 'include' : 'same-origin',
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const err = new Error((data && data.message) || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function apiHealth() {
  return request('/health');
}

export async function apiRegister(payload) {
  const data = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (data?.token) setToken(data.token);
  return data;
}

export async function apiLogin(payload) {
  const data = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (data?.token) setToken(data.token);
  return data;
}

export async function apiMe() {
  const data = await request('/auth/me');
  if (data?.token) setToken(data.token);
  return data;
}

export async function apiLogout() {
  setToken('');
  try {
    await request('/auth/logout', { method: 'POST' });
  } catch {
    // Ignore logout errors when offline
  }
}

export function apiListShipments() {
  return request('/shipments');
}

export function apiCreateShipment(payload) {
  return request('/shipments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiExtractDocument(file) {
  const formData = new FormData();
  formData.append('file', file);
  return request('/documents/extract', {
    method: 'POST',
    body: formData,
  });
}

export async function apiFetchReportPdf(shipmentId) {
  const isCrossOrigin = /^https?:\/\//i.test(API_BASE);
  const res = await fetch(`${API_BASE}/reports/${encodeURIComponent(shipmentId)}`, {
    headers: inMemoryToken ? { Authorization: `Bearer ${inMemoryToken}` } : {},
    credentials: isCrossOrigin ? 'include' : 'same-origin',
  });
  if (!res.ok) {
    throw new Error(`Failed to generate PDF (${res.status})`);
  }
  return res.blob();
}

export function apiListDirectory(industry = '') {
  const q = industry ? `?industry=${encodeURIComponent(industry)}` : '';
  return request(`/directory${q}`);
}

export function apiGetCompany(orgId) {
  return request(`/company/${encodeURIComponent(orgId)}`);
}

export function apiRequestSupplierData(orgId, payload) {
  return request(`/company/${encodeURIComponent(orgId)}/request`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiGetVerifySamples() {
  return request('/verify/samples');
}

export function apiVerifyHash(hash) {
  return request(`/verify/${encodeURIComponent(hash)}`);
}

export function apiUpdateOrganization(payload) {
  return request('/organization', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function apiListReports() {
  return request('/reports');
}

export function apiCreateReport(payload) {
  return request('/reports', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiListScenarios() {
  return request('/scenarios');
}

export function apiCreateScenario(payload) {
  return request('/scenarios', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
