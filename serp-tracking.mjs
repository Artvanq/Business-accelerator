// Competitor rank tracking: checks Google results for tracked keywords through a SERP API
// (Serper.dev or DataForSEO) and compares your domain with competitors.
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { expectedCtr } from './keywords.mjs';

export const serpProviders = {
  serper: { profile: 'Serper', keys: ['API_KEY'], label: 'Serper.dev' },
  dataforseo: { profile: 'DataForSEO', keys: ['PASSWORD'], params: ['login'], label: 'DataForSEO' },
};
const DEFAULT_CONFIG = { provider: 'serper', country: 'ua', language: 'uk', location: '', depth: 30, device: 'desktop', autoWeekly: false, extraDomains: [], maxKeywords: 100 };
const KEEP_SNAPSHOTS = 12;

/** "https://www.Site.ua/path" → "site.ua" */
export function domainOf(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (!raw) return '';
  try { return new URL(/^https?:\/\//.test(raw) ? raw : 'https://' + raw).hostname.replace(/^www\./, ''); } catch { return ''; }
}
const sameSite = (host, domain) => Boolean(host && domain) && (host === domain || host.endsWith('.' + domain));

export function serpStore(folder) {
  const file = new URL('serp-tracking.json', folder);
  const temporary = new URL('serp-tracking.json.tmp', folder);
  let state = { config: { ...DEFAULT_CONFIG }, snapshots: {}, lastRunAt: 0, lastAutoRun: 0 };
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8'));
    state = { ...state, ...saved, config: { ...DEFAULT_CONFIG, ...(saved.config || {}) }, snapshots: saved.snapshots || {} };
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
  function save(next) {
    writeFileSync(temporary, JSON.stringify(next));
    renameSync(temporary, file);
    state = next;
  }
  return {
    get: () => state,
    updateConfig(input) {
      const c = state.config;
      const code = (v, d) => (typeof v === 'string' && /^[a-z]{2}$/i.test(v.trim()) ? v.trim().toLowerCase() : d);
      const extra = input?.extraDomains !== undefined
        ? [...new Set((Array.isArray(input.extraDomains) ? input.extraDomains : String(input.extraDomains).split(/[\s,;]+/)).map(domainOf).filter(Boolean))].slice(0, 10)
        : c.extraDomains;
      const next = {
        ...c,
        provider: Object.hasOwn(serpProviders, input?.provider) ? input.provider : c.provider,
        country: code(input?.country, c.country),
        language: code(input?.language, c.language),
        location: typeof input?.location === 'string' ? input.location.replace(/[\r\n]+/g, ' ').trim().slice(0, 120) : c.location,
        depth: [10, 20, 30, 50, 100].includes(Number(input?.depth)) ? Number(input.depth) : c.depth,
        device: ['desktop', 'mobile'].includes(input?.device) ? input.device : c.device,
        autoWeekly: typeof input?.autoWeekly === 'boolean' ? input.autoWeekly : c.autoWeekly,
        extraDomains: extra,
      };
      save({ ...state, config: next });
      return next;
    },
    record(keywordId, snapshot) {
      const list = [...(state.snapshots[keywordId] || []), snapshot].slice(-KEEP_SNAPSHOTS);
      save({ ...state, snapshots: { ...state.snapshots, [keywordId]: list }, lastRunAt: snapshot.date });
    },
    markAuto(now = Date.now()) { save({ ...state, lastAutoRun: now }); },
    prune(keywordIds) {
      const keep = new Set(keywordIds);
      const snapshots = Object.fromEntries(Object.entries(state.snapshots).filter(([id]) => keep.has(id)));
      if (Object.keys(snapshots).length !== Object.keys(state.snapshots).length) save({ ...state, snapshots });
    },
  };
}

/* ---------- Providers ---------- */
async function request(url, options, label) {
  let response;
  try { response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(30000) }); }
  catch { throw new Error(`${label} did not respond`); }
  const data = await response.json().catch(() => null);
  if (response.status === 401 || response.status === 403) throw new Error(`${label}: check the API key`);
  if (response.status === 402) throw new Error(`${label}: not enough credits`);
  if (!response.ok || !data) throw new Error(`${label} error ${response.status}${data?.message ? ': ' + String(data.message).slice(0, 120) : ''}`);
  return data;
}

/** Returns organic results [{ position, url, domain }] up to `depth`. Billed per 10 results by both providers. */
export async function fetchSerp(provider, credentials, { keyword, country, language, location, depth, device }) {
  if (provider === 'serper') {
    const results = [];
    for (let page = 1; page <= Math.ceil(depth / 10); page++) {
      const data = await request('https://google.serper.dev/search', {
        method: 'POST',
        headers: { 'X-API-KEY': credentials.apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: keyword, gl: country, hl: language, ...(location ? { location } : {}), page, num: 10 }),
      }, 'Serper');
      const organic = Array.isArray(data.organic) ? data.organic : [];
      organic.forEach((item, index) => {
        const raw = Number(item.position);
        const position = Number.isFinite(raw) && raw > 0 ? (page > 1 && raw <= 10 ? (page - 1) * 10 + raw : raw) : (page - 1) * 10 + index + 1;
        if (typeof item.link === 'string') results.push({ position, title: item.title, url: item.link.slice(0, 500), domain: domainOf(item.link) });
      });
      if (organic.length < 8) break; // fewer results than a full page — no more pages
    }
    return results.filter(r => r.position <= depth).sort((a, b) => a.position - b.position);
  }
  if (provider === 'dataforseo') {
    const locationName = location || countryNames[country];
    if (!locationName) throw new Error('DataForSEO: enter the location name (e.g. "Kyiv,Kyiv city,Ukraine")');
    const task = { keyword, location_name: locationName, language_code: language, depth, device };
    const data = await request('https://api.dataforseo.com/v3/serp/google/organic/live/regular', {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(`${credentials.login}:${credentials.password}`).toString('base64'), 'Content-Type': 'application/json' },
      body: JSON.stringify([task]),
    }, 'DataForSEO');
    const t = data.tasks?.[0];
    if (data.status_code !== 20000 || t?.status_code !== 20000) throw new Error(`DataForSEO: ${String(t?.status_message || data.status_message || 'request failed').slice(0, 160)}`);
    return (t.result?.[0]?.items || []).filter(i => i.type === 'organic' && typeof i.url === 'string')
      .map(i => ({ position: Number(i.rank_group) || 0, title: i.title, url: i.url.slice(0, 500), domain: domainOf(i.domain || i.url) }))
      .filter(r => r.position > 0 && r.position <= depth).sort((a, b) => a.position - b.position);
  }
  throw new Error('Unknown SERP provider');
}
// DataForSEO location names for country-level checks (when no exact location is set).
const countryNames = { ua: 'Ukraine', pl: 'Poland', de: 'Germany', at: 'Austria', ch: 'Switzerland', us: 'United States', gb: 'United Kingdom', ca: 'Canada', kz: 'Kazakhstan', md: 'Moldova', ro: 'Romania', cz: 'Czechia', sk: 'Slovakia', lt: 'Lithuania', lv: 'Latvia', ee: 'Estonia', fr: 'France', it: 'Italy', es: 'Spain', nl: 'Netherlands', be: 'Belgium', il: 'Israel', ge: 'Georgia', am: 'Armenia', az: 'Azerbaijan', tr: 'Turkey', ae: 'United Arab Emirates', au: 'Australia', ie: 'Ireland', pt: 'Portugal', se: 'Sweden', no: 'Norway', fi: 'Finland', dk: 'Denmark', bg: 'Bulgaria', hu: 'Hungary' };

/** Turn provider results into a stored snapshot (own position, top-10, best position for every domain). */
export function makeSnapshot(results, ownDomain, now = Date.now()) {
  const domains = {};
  for (const r of results) if (r.domain && !(r.domain in domains)) domains[r.domain] = r.position;
  const own = results.find(r => sameSite(r.domain, ownDomain));
  return { date: now, own: own ? { position: own.position, url: own.url } : null, top: results.slice(0, 10).map(r => ({ position: r.position, domain: r.domain, url: r.url })), domains };
}
const positionFor = (snapshot, domain) => {
  if (!snapshot || !domain) return null;
  let best = null;
  for (const [host, pos] of Object.entries(snapshot.domains || {})) if (sameSite(host, domain) && (best === null || pos < best)) best = pos;
  return best;
};

/**
 * Compare your domain with competitors on the latest snapshot of each keyword.
 * keywords: tracked keyword list (needs id, phrase, volume, gsc.impressions); competitors: [{ name, domain }].
 */
export function serpAnalysis(state, keywords, ownDomain, competitors) {
  const rows = [];
  const players = [{ key: 'you', name: ownDomain || '—', domain: ownDomain }, ...competitors.filter(c => c.domain && c.domain !== ownDomain)];
  const totals = Object.fromEntries(players.map(p => [p.key ?? p.domain, { ...p, key: p.key ?? p.domain, ranked: 0, top3: 0, top10: 0, posSum: 0, score: 0 }]));
  let maxScore = 0;
  const discovered = new Map();
  const tracked = new Set(players.map(p => p.domain).filter(Boolean));
  let checked = 0;
  for (const k of keywords) {
    const snaps = state.snapshots[k.id] || [];
    const last = snaps.at(-1), prev = snaps.at(-2);
    if (!last) continue;
    checked += 1;
    const weight = k.volume || k.gsc?.impressions || 1;
    maxScore += expectedCtr(1) * weight;
    const cells = players.map(p => {
      const pos = p.key === 'you' ? last.own?.position ?? null : positionFor(last, p.domain);
      const before = prev ? (p.key === 'you' ? prev.own?.position ?? null : positionFor(prev, p.domain)) : undefined;
      const t = totals[p.key ?? p.domain];
      if (pos) { t.ranked += 1; t.posSum += pos; if (pos <= 3) t.top3 += 1; if (pos <= 10) t.top10 += 1; t.score += expectedCtr(pos) * weight; }
      return { key: p.key ?? p.domain, position: pos, change: before === undefined ? null : before && pos ? before - pos : before && !pos ? -100 : !before && pos ? 100 : 0 };
    });
    for (const r of last.top || []) {
      if (!r.domain || [...tracked].some(d => sameSite(r.domain, d))) continue;
      const d = discovered.get(r.domain) || { domain: r.domain, count: 0, posSum: 0, keywords: [] };
      d.count += 1; d.posSum += r.position; if (d.keywords.length < 5) d.keywords.push(k.phrase);
      discovered.set(r.domain, d);
    }
    const own = cells[0].position;
    const ahead = cells.slice(1).filter(c => c.position && (!own || c.position < own)).map(c => ({ key: c.key, position: c.position }));
    rows.push({ id: k.id, phrase: k.phrase, weight, date: last.date, ownUrl: last.own?.url || '', cells, ahead, top: last.top || [] });
  }
  const table = Object.values(totals).map(t => ({
    key: t.key, name: t.name, domain: t.domain, ranked: t.ranked, top3: t.top3, top10: t.top10,
    avgPosition: t.ranked ? Math.round((t.posSum / t.ranked) * 10) / 10 : null,
    visibility: maxScore ? Math.round((t.score / maxScore) * 1000) / 10 : 0,
  }));
  const scoreSum = table.reduce((s, t) => s + t.visibility, 0);
  for (const t of table) t.shareOfVoice = scoreSum ? Math.round((t.visibility / scoreSum) * 1000) / 10 : 0;
  const outranked = rows.filter(r => r.ahead.length).map(r => ({ ...r, best: Math.min(...r.ahead.map(a => a.position)) }))
    .sort((a, b) => b.weight - a.weight).slice(0, 30);
  return {
    checked, players: players.map(p => ({ key: p.key ?? p.domain, name: p.name, domain: p.domain })), table, rows, outranked,
    discovered: [...discovered.values()].filter(d => d.count >= 2 || discovered.size <= 10).map(d => ({ ...d, avgPosition: Math.round((d.posSum / d.count) * 10) / 10 }))
      .sort((a, b) => b.count - a.count || a.avgPosition - b.avgPosition).slice(0, 15),
  };
}

/**
 * Competitors that moved above you between the last two checks of each keyword.
 * Returns [{ keywordId, phrase, weight, competitor, domain, before, now, ownBefore, ownNow }] sorted by keyword weight.
 */
export function serpOvertakes(state, keywords, ownDomain, competitors) {
  const out = [];
  for (const k of keywords) {
    const snaps = state.snapshots[k.id] || [];
    const last = snaps.at(-1), prev = snaps.at(-2);
    if (!last || !prev) continue;
    const ownNow = last.own?.position ?? null, ownBefore = prev.own?.position ?? null;
    for (const c of competitors) {
      if (!c.domain || c.domain === ownDomain) continue;
      const now = positionFor(last, c.domain), before = positionFor(prev, c.domain);
      const aboveNow = now && (!ownNow || now < ownNow);
      const aboveBefore = before && (!ownBefore || before < ownBefore);
      if (aboveNow && !aboveBefore && (ownNow || ownBefore)) {
        out.push({ keywordId: k.id, phrase: k.phrase, weight: k.volume || k.gsc?.impressions || 0, competitor: c.name, domain: c.domain, before, now, ownBefore, ownNow, at: last.date });
      }
    }
  }
  return out.sort((a, b) => b.weight - a.weight || a.now - b.now);
}
