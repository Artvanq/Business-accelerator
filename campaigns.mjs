import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || ('go-' + randomUUID().slice(0, 6));
}

export function campaignsStore(folder) {
  const file = new URL('campaigns.json', folder);
  const temporary = new URL('campaigns.json.tmp', folder);
  let campaigns;
  try {
    campaigns = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(campaigns)) campaigns = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    campaigns = [];
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    campaigns = next;
  }

  function decorate(c) {
    const cpc = c.clicks > 0 && c.spend > 0 ? Math.round((c.spend / c.clicks) * 100) / 100 : 0;
    const roas = c.spend > 0 ? Math.round((c.revenue / c.spend) * 100) / 100 : 0;
    return { ...c, cpc, roas };
  }

  return {
    list: () => campaigns.map(decorate),
    find: id => campaigns.find(c => c.id === id),
    findBySlug: slug => campaigns.find(c => c.slug === slug),
    create(input) {
      const name = typeof input?.name === 'string' ? input.name.trim() : '';
      const rawUrl = typeof input?.targetUrl === 'string' ? input.targetUrl.trim() : '';
      const source = typeof input?.source === 'string' && input.source.trim() ? input.source.trim().slice(0, 60) : 'social';
      const medium = typeof input?.medium === 'string' && input.medium.trim() ? input.medium.trim().slice(0, 60) : 'cpc';
      const spend = Number(input?.spend ?? 0);
      const revenue = Number(input?.revenue ?? 0);
      const currency = typeof input?.currency === 'string' && /^[A-Za-z]{3}$/.test(input.currency.trim())
        ? input.currency.trim().toUpperCase()
        : 'USD';
      const slug = typeof input?.slug === 'string' && input.slug.trim() ? slugify(input.slug) : slugify(name);

      if (!name || name.length > 140) throw new Error('Enter campaign name (up to 140 chars)');
      let parsed;
      try { parsed = new URL(rawUrl); } catch { throw new Error('Enter a valid target HTTP/HTTPS URL'); }
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Target URL must use HTTP or HTTPS');
      if (campaigns.some(c => c.slug === slug)) throw new Error('A short link with this slug already exists');

      parsed.searchParams.set('utm_source', source);
      parsed.searchParams.set('utm_medium', medium);
      parsed.searchParams.set('utm_campaign', slug);

      const now = Date.now();
      const item = {
        id: randomUUID(),
        name,
        slug,
        targetUrl: parsed.href,
        source,
        medium,
        spend: Number.isFinite(spend) && spend >= 0 ? Math.round(spend * 100) / 100 : 0,
        revenue: Number.isFinite(revenue) && revenue >= 0 ? Math.round(revenue * 100) / 100 : 0,
        currency,
        clicks: 0,
        lastClickAt: null,
        createdAt: now,
        updatedAt: now,
      };
      save([item, ...campaigns]);
      return decorate(item);
    },
    recordClick(slug) {
      const c = campaigns.find(x => x.slug === slug);
      if (!c) return null;
      const updated = { ...c, clicks: (c.clicks || 0) + 1, lastClickAt: Date.now() };
      save(campaigns.map(x => x.id === c.id ? updated : x));
      return updated;
    },
    remove(id) {
      if (!campaigns.some(c => c.id === id)) return false;
      save(campaigns.filter(c => c.id !== id));
      return true;
    },
  };
}
