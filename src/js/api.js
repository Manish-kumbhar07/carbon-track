const isProd = typeof import.meta !== 'undefined' && Boolean(import.meta.env?.PROD);
const API_BASE = isProd
  ? '/api'
  : (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) ||
    'http://localhost:5000/api';

const TOKEN_KEY = 'carbontrack_jwt_token';

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = getToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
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

export function apiMe() {
  return request('/auth/me');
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
  const token = getToken();
  const res = await fetch(`${API_BASE}/reports/${encodeURIComponent(shipmentId)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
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

export function apiVerifyHash(hash) {
  return request(`/verify/${encodeURIComponent(hash)}`);
}
