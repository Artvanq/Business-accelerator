// Content decay: pages losing Search Console clicks versus the previous period of the same length.
// Pure functions — the Search Console fetching lives in search-console.mjs.

const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const sum = rows => {
  const out = { clicks: 0, impressions: 0, posWeighted: 0 };
  for (const r of rows) {
    const impressions = Number(r.impressions) || 0;
    out.clicks += Number(r.clicks) || 0;
    out.impressions += impressions;
    out.posWeighted += (Number(r.position) || 0) * impressions;
  }
  return out;
};
const finish = a => ({
  clicks: a.clicks,
  impressions: a.impressions,
  ctr: a.impressions ? round(a.clicks / a.impressions, 4) : 0,
  position: a.impressions ? round(a.posWeighted / a.impressions) : null,
});

/**
 * Most likely reason a page lost clicks.
 *  - rankings: average position got worse by 1.5+ (or the page dropped out)
 *  - demand: impressions fell 25%+ while position stayed — seasonality or lower interest
 *  - ctr: impressions held but CTR fell 25%+ — snippet, SERP features or AI Overviews
 *  - mixed: none of the above clearly dominates
 */
export function decayCause(prev, cur) {
  if (!cur.impressions) return 'lost';
  if (prev.position !== null && cur.position !== null && cur.position - prev.position >= 1.5) return 'rankings';
  const imprDrop = prev.impressions ? 1 - cur.impressions / prev.impressions : 0;
  const ctrDrop = prev.ctr ? 1 - cur.ctr / prev.ctr : 0;
  if (imprDrop >= 0.25 && imprDrop >= ctrDrop) return 'demand';
  if (ctrDrop >= 0.25) return 'ctr';
  if (imprDrop >= 0.25) return 'demand';
  return 'mixed';
}

/**
 * @param {{page:string,clicks:number,impressions:number,position:number}[]} prevPages previous period, dimension page
 * @param {{page:string,clicks:number,impressions:number,position:number}[]} curPages current period, dimension page
 * @param {{page:string,query:string,clicks:number,impressions:number,position:number}[]} prevQueries previous period, page+query
 * @param {{page:string,query:string,clicks:number,impressions:number,position:number}[]} curQueries current period, page+query
 * @returns decaying pages sorted by lost clicks, each with its top lost queries
 */
export function contentDecay({ prevPages = [], curPages = [], prevQueries = [], curQueries = [] } = {}, { minClicks = 10, minDropPct = 20, minLost = 5, limit = 50 } = {}) {
  const byPage = rows => {
    const map = new Map();
    for (const r of rows) {
      if (typeof r?.page !== 'string' || !r.page) continue;
      if (!map.has(r.page)) map.set(r.page, []);
      map.get(r.page).push(r);
    }
    return map;
  };
  const prevMap = byPage(prevPages), curMap = byPage(curPages);
  const prevQ = byPage(prevQueries), curQ = byPage(curQueries);
  const out = [];
  for (const [page, rows] of prevMap) {
    const prev = finish(sum(rows));
    if (prev.clicks < minClicks) continue;
    const cur = finish(sum(curMap.get(page) || []));
    const lost = prev.clicks - cur.clicks;
    const dropPct = prev.clicks ? round((lost / prev.clicks) * 100, 0) : 0;
    if (lost < minLost || dropPct < minDropPct) continue;
    const curByQuery = new Map((curQ.get(page) || []).map(r => [String(r.query).toLowerCase(), r]));
    const queries = (prevQ.get(page) || []).map(r => {
      const now = curByQuery.get(String(r.query).toLowerCase());
      const p = finish(sum([r])), c = finish(sum(now ? [now] : []));
      return { query: r.query, prevClicks: p.clicks, clicks: c.clicks, lost: p.clicks - c.clicks, prevPosition: p.position, position: c.position };
    }).filter(q => q.lost > 0).sort((a, b) => b.lost - a.lost).slice(0, 5);
    out.push({ page, prev, cur, lost, dropPct, cause: decayCause(prev, cur), queries });
  }
  return out.sort((a, b) => b.lost - a.lost).slice(0, limit);
}

/** Totals for the site across both periods (from page rows). */
export function periodTotals(prevPages = [], curPages = []) {
  return { prev: finish(sum(prevPages)), cur: finish(sum(curPages)) };
}
