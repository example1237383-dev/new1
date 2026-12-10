const BASE = '/api';

async function request(path, { method = 'GET', body, headers } = {}) {
  const init = {
    method,
    credentials: 'include',
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
  };
  if (body !== undefined) init.body = JSON.stringify(body);

  let response;
  try {
    response = await fetch(`${BASE}${path}`, init);
  } catch {
    const error = new Error('Cannot reach the dashboard server. Check your connection and retry.');
    error.offline = true;
    throw error;
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text.slice(0, 300) };
    }
  }

  if (!response.ok) {
    const error = new Error(data?.error || `Request failed with status ${response.status}`);
    error.status = response.status;
    error.code = data?.code;
    error.data = data;
    throw error;
  }
  return data;
}

function qs(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, value);
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

export const api = {
  get: (path, params) => request(`${path}${qs(params)}`),
  post: (path, body) => request(path, { method: 'POST', body: body ?? {} }),
  patch: (path, body) => request(path, { method: 'PATCH', body: body ?? {} }),
  del: (path, params) => request(`${path}${qs(params)}`, { method: 'DELETE' }),

  auth: {
    me: () => request('/auth/me'),
    login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
    register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
    logout: () => request('/auth/logout', { method: 'POST', body: {} }),
    demo: () => request('/auth/demo', { method: 'POST', body: {} }),
    updateProfile: (payload) => request('/auth/profile', { method: 'PATCH', body: payload }),
    createLinkToken: () => request('/auth/link-token', { method: 'POST', body: {} }),
    revokeLinkToken: () => request('/auth/link-token', { method: 'DELETE' }),
  },

  attendance: {
    summary: () => request('/attendance/summary'),
    refresh: () => request('/attendance/refresh', { method: 'POST', body: {} }),
    records: (params) => request(`/attendance/records${qs(params)}`),
    suggestions: (q) => request(`/attendance/suggestions${qs({ q })}`),
    facets: () => request('/attendance/facets'),
    import: (payload) => request('/attendance/import', { method: 'POST', body: payload }),
    loadSample: (payload) => request('/attendance/sample', { method: 'POST', body: payload ?? {} }),
    clear: (source) => request(`/attendance/data${qs({ source })}`, { method: 'DELETE' }),
    logs: (limit = 20) => request(`/attendance/sync-logs${qs({ limit })}`),
  },

  ai: {
    insights: () => request('/ai/insights'),
    scenario: (payload) => request('/ai/scenario', { method: 'POST', body: payload }),
    report: (month) => request(`/ai/report${qs({ month })}`),
    search: (payload) => request('/ai/search', { method: 'POST', body: payload }),
  },

  settings: {
    get: () => request('/settings'),
    update: (payload) => request('/settings', { method: 'PATCH', body: payload }),
  },
};
