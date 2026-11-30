import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export const searchEngines = { google: 'Google', yandex: 'Yandex', bing: 'Bing' };

// Approximate organic CTR by position (industry averages) — used for a visibility estimate.
const ctrByPosition = [0, 0.28, 0.15, 0.11, 0.08, 0.07, 0.05, 0.04, 0.03, 0.025, 0.02];
export function expectedCtr(position) {
  if (!Number.isFinite(position) || position <= 0) return 0;
  if (position <= 10) return ctrByPosition[Math.round(position)] ?? 0.02;
  if (position <= 20) return 0.01;
  if (position <= 50) return 0.002;
  return 0;
}

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const int = (value, min, max) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : null;
};

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
function withPosition(history, date, position) {
  const rest = (history || []).filter(h => !sameDay(h.date, date));
  return [...rest, { date, position }].sort((a, b) => a.date - b.date).slice(-200);
}
function cleanGsc(g) {
  if (!g || typeof g !== 'object') return null;
  const n = (v, max) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(0, Number(v))) : 0);
  if (!n(g.impressions, 1e12)) return null;
  return { clicks: n(g.clicks, 1e12), impressions: n(g.impressions, 1e12), ctr: n(g.ctr, 1), position: n(g.position, 101),
    page: typeof g.page === 'string' ? g.page.slice(0, 500) : '', syncedAt: n(g.syncedAt, 1e15) || Date.now(), period: typeof g.period === 'string' ? g.period.slice(0, 40) : '' };
}
const norm = value => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');

function decorate(k) {
  const history = [...(k.history || [])].sort((a, b) => a.date - b.date);
  const last = history.at(-1) ?? null;
  const prev = history.at(-2) ?? null;
  const best = history.reduce((m, h) => (h.position > 0 && (m === null || h.position < m) ? h.position : m), null);
  const position = last?.position ?? null;
  const change = last && prev && last.position > 0 && prev.position > 0 ? prev.position - last.position : null;
  const estClicks = Math.round((k.volume || 0) * expectedCtr(position));
  return { ...k, history, position, change, best, lastChecked: last?.date ?? null, estClicks };
}

export function keywordsStore(folder) {
  const file = new URL('keywords.json', folder);
  const temporary = new URL('keywords.json.tmp', folder);
  let keywords;
  try {
    keywords = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(keywords)) keywords = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    keywords = [];
  }
  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    keywords = next;
  }
  const metaFile = new URL('keywords-sync.json', folder);
  let meta = {};
  try { meta = JSON.parse(readFileSync(metaFile, 'utf8')) || {}; } catch {}
  function saveMeta(next) {
    meta = { ...meta, ...next };
    writeFileSync(metaFile, JSON.stringify(meta, null, 2));
  }
  function normalize(input, previous) {
    const phrase = text(input?.phrase, 200);
    if (!phrase) throw new Error('Enter a keyword phrase (up to 200 chars)');
    const engine = Object.hasOwn(searchEngines, input?.engine) ? input.engine : previous?.engine ?? 'google';
    const now = Date.now();
    return {
      id: previous?.id ?? randomUUID(),
      phrase,
      url: text(input?.url, 500),
      engine,
      region: text(input?.region, 80),
      group: text(input?.group, 80),
      volume: int(input?.volume, 0, 100_000_000) ?? 0,
      target: int(input?.target, 1, 100) ?? 10,
      history: previous?.history ?? [],
      gsc: previous?.gsc ?? cleanGsc(input?.gsc),
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
    };
  }
  const api = {
    list: () => keywords.map(decorate),
    find: id => keywords.find(k => k.id === id),
    upsert(input, previous) {
      const item = normalize(input, previous);
      if (!previous && keywords.some(k => k.phrase.toLowerCase() === item.phrase.toLowerCase() && k.engine === item.engine && k.region === item.region)) {
        throw new Error('This keyword is already tracked');
      }
      const startPosition = !previous ? int(input?.position, 0, 101) : null;
      if (startPosition !== null) item.history = [{ date: Date.now(), position: startPosition }];
      save(previous ? keywords.map(k => (k.id === item.id ? item : k)) : [item, ...keywords]);
      return decorate(item);
    },
    record(id, input) {
      const existing = keywords.find(k => k.id === id);
      if (!existing) return null;
      const position = int(input?.position, 0, 101);
      if (position === null) throw new Error('Position must be a number from 0 (not ranking) to 100');
      const date = Number.isFinite(Number(input?.date)) && Number(input.date) > 0 ? Number(input.date) : Date.now();
      const history = withPosition(existing.history, date, position);
      const item = { ...existing, history, updatedAt: Date.now() };
      save(keywords.map(k => (k.id === id ? item : k)));
      return decorate(item);
    },
    bulk(raw, defaults = {}) {
      const lines = String(raw || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, 500);
      const added = [];
      const skipped = [];
      for (const line of lines) {
        const [phrase, volume, position, url] = line.split(/[;\t]/).map(s => s?.trim());
        try {
          added.push(api.upsert({ ...defaults, phrase, volume, position: position === '' || position === undefined ? null : position, url: url || defaults.url }));
        } catch (error) {
          skipped.push({ line, reason: error.message });
        }
      }
      return { added: added.length, skipped };
    },
    syncMeta: () => meta,
    setSyncMeta: saveMeta,
    /**
     * Apply Search Console rows ({query, page, clicks, impressions, ctr, position}) to tracked keywords.
     * Returns how many keywords were updated and the best untracked queries (discovered).
     */
    applyGsc(rows, { now = Date.now(), period = '' } = {}) {
      const byQuery = new Map();
      for (const row of Array.isArray(rows) ? rows : []) {
        const q = norm(row?.query);
        if (!q) continue;
        const agg = byQuery.get(q) ?? { query: String(row.query).trim(), clicks: 0, impressions: 0, posWeighted: 0, page: '', pageClicks: -1, pageImpr: -1, pages: [] };
        if (row.page) agg.pages.push({ page: row.page, clicks: Number(row.clicks) || 0, impressions: Number(row.impressions) || 0, position: Math.round((Number(row.position) || 0) * 10) / 10 });
        const clicks = Number(row.clicks) || 0;
        const impressions = Number(row.impressions) || 0;
        agg.clicks += clicks;
        agg.impressions += impressions;
        agg.posWeighted += (Number(row.position) || 0) * impressions;
        if (row.page && (clicks > agg.pageClicks || (clicks === agg.pageClicks && impressions > agg.pageImpr))) {
          agg.page = row.page; agg.pageClicks = clicks; agg.pageImpr = impressions;
        }
        byQuery.set(q, agg);
      }
      const stats = q => {
        const a = byQuery.get(q);
        if (!a || !a.impressions) return null;
        return {
          clicks: a.clicks, impressions: a.impressions,
          ctr: Math.round((a.clicks / a.impressions) * 10000) / 10000,
          position: Math.round((a.posWeighted / a.impressions) * 10) / 10,
          page: a.page, syncedAt: now, period,
        };
      };
      let updated = 0;
      const tracked = new Set();
      const next = keywords.map(k => {
        if (k.engine !== 'google') return k;
        const key = norm(k.phrase);
        tracked.add(key);
        const g = stats(key);
        if (!g) return k;
        updated += 1;
        const position = Math.min(101, Math.max(1, Math.round(g.position)));
        return { ...k, gsc: g, url: k.url || g.page, history: withPosition(k.history, now, position), updatedAt: now };
      });
      save(next);
      const list = [...byQuery.entries()].filter(([q]) => !tracked.has(q)).map(([q, a]) => ({ query: a.query, ...stats(q) }))
        .filter(x => x.impressions > 0).sort((a, b) => b.impressions - a.impressions).slice(0, 50);
      // Cannibalization: 2+ own pages each getting a real share (≥10% and ≥5) of a query's impressions.
      const cannibalization = [...byQuery.entries()].map(([q, a]) => {
        const pages = a.pages.filter(pg => pg.impressions >= 5 && pg.impressions >= a.impressions * 0.1).sort((x, y) => y.impressions - x.impressions);
        return pages.length >= 2 ? { query: a.query, tracked: tracked.has(q), impressions: a.impressions, clicks: a.clicks, pages: pages.slice(0, 5) } : null;
      }).filter(Boolean).sort((x, y) => Number(y.tracked) - Number(x.tracked) || y.impressions - x.impressions).slice(0, 50);
      saveMeta({ lastSync: now, lastError: null, lastUpdated: updated, period, cannibalization, discovered: list.slice(0, 50) });
      return { updated, discovered: list };
    },
    /** Growth opportunities: "striking distance" keywords and low-CTR pages. */
    opportunities() {
      const out = [];
      for (const k of api.list()) {
        const pos = k.gsc?.position ?? k.position;
        const demand = k.volume || k.gsc?.impressions || 0;
        if (!(pos > 0) || !demand) continue;
        if (pos >= 4 && pos <= 20) {
          const gain = Math.round(demand * (expectedCtr(3) - expectedCtr(pos)));
          if (gain > 0) out.push({ type: 'striking', id: k.id, phrase: k.phrase, url: k.url, position: Math.round(pos * 10) / 10, demand, gain });
        }
        if (k.gsc && k.gsc.impressions >= 100 && pos <= 10) {
          const expected = expectedCtr(pos);
          if (expected && k.gsc.ctr < expected * 0.5) {
            const gain = Math.round(k.gsc.impressions * (expected - k.gsc.ctr));
            if (gain > 0) out.push({ type: 'lowctr', id: k.id, phrase: k.phrase, url: k.url || k.gsc.page, position: Math.round(pos * 10) / 10, ctr: k.gsc.ctr, expectedCtr: expected, demand: k.gsc.impressions, gain });
          }
        }
      }
      return out.sort((a, b) => b.gain - a.gain).slice(0, 20);
    },
    remove(id) {
      if (!keywords.some(k => k.id === id)) return false;
      save(keywords.filter(k => k.id !== id));
      return true;
    },
    summary() {
      const list = api.list();
      const ranked = list.filter(k => k.position > 0);
      const avg = ranked.length ? Math.round((ranked.reduce((s, k) => s + k.position, 0) / ranked.length) * 10) / 10 : null;
      return {
        total: list.length,
        ranked: ranked.length,
        avgPosition: avg,
        top3: ranked.filter(k => k.position <= 3).length,
        top10: ranked.filter(k => k.position <= 10).length,
        top30: ranked.filter(k => k.position <= 30).length,
        improved: list.filter(k => k.change > 0).length,
        declined: list.filter(k => k.change < 0).length,
        onTarget: ranked.filter(k => k.position <= k.target).length,
        estClicks: list.reduce((s, k) => s + k.estClicks, 0),
        stale: list.filter(k => !k.lastChecked || Date.now() - k.lastChecked > 7 * 86400_000).length,
      };
    },
  };
  return api;
}
