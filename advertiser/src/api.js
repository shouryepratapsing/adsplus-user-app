const API_BASE = (import.meta.env.VITE_ADSPLUS_API_URL || '').replace(/\/+$/, '');

async function request(path, options = {}) {
  if (!API_BASE) throw new Error('Advertiser API is not configured for this preview workspace.');
  const headers = { Accept: 'application/json', ...(options.headers || {}) };
  if (options.body) headers['Content-Type'] = 'application/json';
  if (options.accessToken) headers.Authorization = 'Bearer ' + options.accessToken;

  const response = await fetch(API_BASE + path, {
    ...options,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
    credentials: 'omit',
    cache: 'no-store'
  });
  const payload = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(payload?.error || 'Ads+ service is unavailable.');
    error.status = response.status;
    throw error;
  }
  return payload;
}

export async function getAdvertiserPublicConfig() {
  if (!API_BASE) return { ok: false, preview: true, payments_enabled: false, campaigns_enabled: false };
  return request('/v1/advertiser/config');
}

export async function getAdvertiserProfile(accessToken) {
  return request('/v1/advertiser/me', { accessToken });
}

export async function submitAdvertiserFeedback(message) {
  return request('/v1/feedback', { method: 'POST', body: { message } });
}

// Authenticated operations are ready for the later login integration.
// No token is created, stored or requested in this version.
export async function updateAdvertiserCampaign(accessToken, campaignId, body) {
  return request('/v1/advertiser/campaigns/' + encodeURIComponent(campaignId), { method: 'PATCH', accessToken, body });
}

export async function getAdvertiserDashboard(accessToken) {
  return request('/v1/advertiser/dashboard', { accessToken });
}

export async function getAdvertiserCampaigns(accessToken) {
  return request('/v1/advertiser/campaigns', { accessToken });
}

export async function saveAdvertiserCampaign(accessToken, body) {
  return request('/v1/advertiser/campaigns', { method: 'POST', accessToken, body });
}

export async function submitAdvertiserCampaign(accessToken, campaignId) {
  return request('/v1/advertiser/campaigns/' + encodeURIComponent(campaignId) + '/submit', {
    method: 'POST', accessToken, body: {}
  });
}

export async function getAdvertiserAnalytics(accessToken) {
  return request('/v1/advertiser/analytics', { accessToken });
}

export async function getAdvertiserTransactions(accessToken) {
  return request('/v1/advertiser/transactions', { accessToken });
}

export async function createAdvertiserWalletTopup(accessToken, amountPaise, idempotencyKey) {
  return request('/v1/advertiser/wallet/topup', { method: 'POST', accessToken, body: { amount_paise: String(amountPaise), idempotency_key: idempotencyKey } });
}

export async function getAdvertiserWallet(accessToken) {
  return request('/v1/advertiser/wallet', { accessToken });
}

export async function createAdvertiserProfile(accessToken, body) {
  return request('/v1/advertiser/profile', { method: 'POST', accessToken, body });
}

export { API_BASE };