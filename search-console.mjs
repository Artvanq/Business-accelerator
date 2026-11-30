import { contentDecay, periodTotals } from './content-decay.mjs';

const profileName = 'Google Search Console';
const timezone = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' });
const day = 86_400_000;

function metrics(row) {
  return Object.fromEntries(['clicks', 'impressions', 'ctr', 'position'].map(key => [key, Number.isFinite(row?.[key]) ? row[key] : null]));
}

async function googleRequest(url, options, errorMessage) {
  try {
    const response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(12000) });
    if (response.ok) return await response.json();
  } catch {}
  throw new Error(errorMessage);
}

export function searchConsoleConfigured(settings) {
  const profile = settings.list().find(item => item.name === profileName);
  const property = typeof profile?.parameters?.site_url === 'string' ? profile.parameters.site_url.trim() : '';
  const clientId = typeof profile?.parameters?.client_id === 'string' ? profile.parameters.client_id.trim() : '';
  return /^(?:https?:\/\/[^\s]+|sc-domain:[A-Za-z0-9.-]+)$/.test(property) && Boolean(clientId) &&
    ['CLIENT_SECRET', 'REFRESH_TOKEN'].every(key => profile.keys.includes(key));
}

async function connect(settings, days, now) {
  if (![7, 28, 90].includes(days)) throw new Error('Choose a period: 7, 28, or 90 days');
  const profile = settings.list().find(item => item.name === profileName);
  const property = typeof profile?.parameters?.site_url === 'string' ? profile.parameters.site_url.trim() : '';
  const clientId = typeof profile?.parameters?.client_id === 'string' ? profile.parameters.client_id.trim() : '';
  if (!/^(?:https?:\/\/[^\s]+|sc-domain:[A-Za-z0-9.-]+)$/.test(property) || !clientId ||
      !['CLIENT_SECRET', 'REFRESH_TOKEN'].every(key => profile.keys.includes(key))) {
    throw new Error('Configure the Google Search Console profile: site_url, client_id, CLIENT_SECRET, and REFRESH_TOKEN');
  }
  let secret, refresh;
  try {
    secret = settings.readSecret(profileName, 'CLIENT_SECRET')?.trim();
    refresh = settings.readSecret(profileName, 'REFRESH_TOKEN')?.trim();
  } catch {}
  if (!secret || !refresh) throw new Error('Check the saved Google Search Console keys');
  const authorizationError = 'Google did not issue a token. Check the OAuth client and that REFRESH_TOKEN is valid.';
  const token = await googleRequest('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: clientId, client_secret: secret, refresh_token: refresh, grant_type: 'refresh_token' }),
  }, authorizationError);
  if (typeof token?.access_token !== 'string' || !token.access_token) throw new Error(authorizationError);
  const today = Date.parse(timezone.format(now) + 'T00:00:00Z');
  const end = today - 3 * day;
  const startDate = new Date(end - (days - 1) * day).toISOString().slice(0, 10);
  const endDate = new Date(end).toISOString().slice(0, 10);
  const endpoint = 'https://www.googleapis.com/webmasters/v3/sites/' + encodeURIComponent(property) + '/searchAnalytics/query';
  const query = options => googleRequest(endpoint, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token.access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ startDate, endDate, type: 'web', dataState: 'final', ...options }),
  }, 'Google Search Console did not return a report. Check property access and API status.');
  return { property, startDate, endDate, days, query };
}

/** Rows by query + page for the keyword tracker (up to 1000 rows). */
export async function searchConsoleQueryRows(settings, days = 28, now = Date.now()) {
  const { property, startDate, endDate, query } = await connect(settings, days, now);
  const result = await query({ dimensions: ['query', 'page'], rowLimit: 1000 });
  const rows = (Array.isArray(result.rows) ? result.rows : [])
    .filter(row => typeof row?.keys?.[0] === 'string')
    .map(row => ({ query: row.keys[0], page: typeof row.keys[1] === 'string' ? row.keys[1] : '', ...metrics(row) }));
  return { property, startDate, endDate, rows };
}

export async function searchConsoleReport(settings, days, now = Date.now()) {
  const { property, startDate, endDate, query } = await connect(settings, days, now);
  const [total, queries] = await Promise.all([query({ rowLimit: 1 }), query({ dimensions: ['query'], rowLimit: 20 })]);
  return {
    property, startDate, endDate, totals: metrics(total.rows?.[0]),
    queries: (Array.isArray(queries.rows) ? queries.rows : []).filter(row => typeof row?.keys?.[0] === 'string').slice(0, 20)
      .map(row => ({ query: row.keys[0], ...metrics(row) })),
  };
}

/**
 * Content decay: compare the last `days` with the previous `days` by page and by page+query.
 * Returns decaying pages (see content-decay.mjs) and site totals for both periods.
 */
export async function searchConsolePageDecay(settings, days = 28, now = Date.now()) {
  const { property, startDate, endDate, query } = await connect(settings, days, now);
  const prevEnd = Date.parse(startDate + 'T00:00:00Z') - day;
  const prevStartDate = new Date(prevEnd - (days - 1) * day).toISOString().slice(0, 10);
  const prevEndDate = new Date(prevEnd).toISOString().slice(0, 10);
  const prevRange = { startDate: prevStartDate, endDate: prevEndDate };
  const toRows = (result, dims) => (Array.isArray(result?.rows) ? result.rows : [])
    .filter(row => typeof row?.keys?.[0] === 'string')
    .map(row => ({ ...Object.fromEntries(dims.map((d, i) => [d, String(row.keys[i] ?? '')])), ...metrics(row) }));
  const [curPages, prevPages, curQueries, prevQueries] = await Promise.all([
    query({ dimensions: ['page'], rowLimit: 1000 }),
    query({ dimensions: ['page'], rowLimit: 1000, ...prevRange }),
    query({ dimensions: ['page', 'query'], rowLimit: 5000 }),
    query({ dimensions: ['page', 'query'], rowLimit: 5000, ...prevRange }),
  ]);
  const input = {
    curPages: toRows(curPages, ['page']), prevPages: toRows(prevPages, ['page']),
    curQueries: toRows(curQueries, ['page', 'query']), prevQueries: toRows(prevQueries, ['page', 'query']),
  };
  return {
    property, days,
    current: { startDate, endDate }, previous: prevRange,
    totals: periodTotals(input.prevPages, input.curPages),
    pages: contentDecay(input),
  };
}
