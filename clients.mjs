import { randomBytes, randomUUID } from 'node:crypto';
import { errorMapScript, fill, fmtDate, money, publicText } from './public-i18n.mjs';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export const clientStatuses = {
  lead: 'Lead',
  active: 'Active Client',
  vip: 'VIP / Retainer',
  paused: 'Paused',
  churned: 'Churned',
};

function esc(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function moneyFmt(amount, currency = 'USD') {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).format(amount);
  } catch {
    return `${Number(amount || 0).toFixed(2)} ${currency}`;
  }
}

export function clientsStore(folder) {
  const file = new URL('clients.json', folder);
  const temporary = new URL('clients.json.tmp', folder);
  let clients;
  try {
    clients = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(clients)) clients = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    clients = [];
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    clients = next;
  }

  return {
    list: () => clients,
    find: id => clients.find(c => c.id === id),
    findByToken: token => clients.find(c => c.portalToken && c.portalToken === token),
    findByName: name => {
      const key = String(name || '').trim().toLowerCase();
      return key ? clients.find(c => c.name.toLowerCase() === key || c.company.toLowerCase() === key) : undefined;
    },
    upsert(input, previous) {
      const name = typeof input?.name === 'string' ? input.name.trim() : '';
      const company = typeof input?.company === 'string' ? input.company.trim().slice(0, 160) : '';
      const email = typeof input?.email === 'string' ? input.email.trim().slice(0, 200) : '';
      const phone = typeof input?.phone === 'string' ? input.phone.trim().slice(0, 80) : '';
      const website = typeof input?.website === 'string' ? input.website.trim().slice(0, 300) : '';
      const status = typeof input?.status === 'string' && Object.hasOwn(clientStatuses, input.status)
        ? input.status
        : (previous?.status ?? 'active');
      const notes = typeof input?.notes === 'string' ? input.notes.trim().slice(0, 4000) : '';
      const rawTags = Array.isArray(input?.tags)
        ? input.tags
        : (typeof input?.tags === 'string' ? input.tags.split(',') : (previous?.tags ?? []));
      const tags = [...new Set(rawTags.map(t => String(t).trim().toLowerCase()).filter(Boolean))].slice(0, 12);

      if (!name || name.length > 160) throw new Error('Enter client name (up to 160 chars)');

      const now = Date.now();
      const client = {
        id: previous?.id ?? randomUUID(),
        name,
        company,
        email,
        phone,
        website,
        status,
        tags,
        notes,
        portalToken: previous?.portalToken ?? randomBytes(12).toString('hex'),
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      save(previous ? clients.map(c => c.id === client.id ? client : c) : [client, ...clients]);
      return client;
    },
    regenerateToken(id) {
      const existing = clients.find(c => c.id === id);
      if (!existing) return null;
      const updated = { ...existing, portalToken: randomBytes(12).toString('hex'), updatedAt: Date.now() };
      save(clients.map(c => c.id === id ? updated : c));
      return updated;
    },
    syncFromRecords(dealList = [], invoiceList = []) {
      let added = 0;
      const existingKeys = new Set(clients.map(c => c.name.toLowerCase()));
      const next = [...clients];
      const now = Date.now();
      const addIfMissing = (name, email = '', phone = '', status = 'active') => {
        const clean = String(name || '').trim();
        if (!clean || existingKeys.has(clean.toLowerCase())) return;
        existingKeys.add(clean.toLowerCase());
        added++;
        next.unshift({
          id: randomUUID(),
          name: clean.slice(0, 160),
          company: clean.slice(0, 160),
          email: String(email || '').trim().slice(0, 200),
          phone: String(phone || '').trim().slice(0, 80),
          website: '',
          status,
          tags: ['imported'],
          notes: '',
          portalToken: randomBytes(12).toString('hex'),
          createdAt: now,
          updatedAt: now,
        });
      };
      for (const d of dealList) addIfMissing(d.client, d.email, d.phone, d.stage === 'won' ? 'active' : 'lead');
      for (const i of invoiceList) addIfMissing(i.client, i.clientEmail, '', 'active');
      if (added) save(next);
      return { added, total: next.length };
    },
    remove(id) {
      const exists = clients.some(c => c.id === id);
      if (!exists) return false;
      save(clients.filter(c => c.id !== id));
      return true;
    },
  };
}

export function enrichClient360(client, { deals = [], invoices = [], timeEntries = [], projects = [], tickets = [] }) {
  const keys = new Set([client.name, client.company].map(s => String(s || '').trim().toLowerCase()).filter(Boolean));
  const matches = val => keys.has(String(val || '').trim().toLowerCase());

  const clientDeals = deals.filter(d => matches(d.client));
  const clientInvoices = invoices.filter(i => matches(i.client));
  const clientTime = timeEntries.filter(t => matches(t.client));
  const clientProjects = projects.filter(p => matches(p.client));
  const clientTickets = tickets.filter(t => matches(t.client));

  const ltvByCurrency = {};
  const unpaidByCurrency = {};
  for (const inv of clientInvoices) {
    const cur = inv.currency || 'USD';
    const st = inv.effectiveStatus || inv.status;
    if (st === 'paid') ltvByCurrency[cur] = Math.round(((ltvByCurrency[cur] ?? 0) + inv.total) * 100) / 100;
    if (st === 'sent' || st === 'overdue') unpaidByCurrency[cur] = Math.round(((unpaidByCurrency[cur] ?? 0) + inv.total) * 100) / 100;
  }

  const totalHours = Math.round((clientTime.reduce((s, e) => s + (e.durationSec || 0), 0) / 3600) * 100) / 100;

  return {
    ...client,
    metrics: {
      dealsCount: clientDeals.length,
      openDealsCount: clientDeals.filter(d => !['won', 'lost'].includes(d.stage)).length,
      wonDealsCount: clientDeals.filter(d => d.stage === 'won').length,
      invoicesCount: clientInvoices.length,
      ltvByCurrency,
      unpaidByCurrency,
      totalHours,
    },
    deals: clientDeals,
    invoices: clientInvoices,
    projects: clientProjects,
    tickets: clientTickets,
  };
}

export function renderClientPortalHtml(enrichedClient, business = {}, stageLabels = {}) {
  const brand = esc(business.company || 'Business OS');
  const { lang, t: T } = publicText(business);
  const fmtMoney = money(lang);
  const t = T.portal;
  const industry = esc(business.industry || t.industry);
  const website = esc(business.website || '');
  const label = (map, key) => esc(map[key] || stageLabels[key] || key);

  const dealRows = enrichedClient.deals.length
    ? enrichedClient.deals.map(d => `
      <div class="row">
        <div>
          <strong>${esc(d.title)}</strong>
          <div class="sub">${esc(fill(t.updated, { d: fmtDate(d.updatedAt, lang) }))}</div>
        </div>
        <div class="right">
          ${d.amount != null ? `<span class="amt">${esc(fmtMoney(d.amount, d.currency))}</span>` : ''}
          <span class="badge stage-${esc(d.stage)}">${label(T.stage, d.stage)}</span>
        </div>
      </div>`).join('')
    : `<p class="muted">${esc(t.noDeals)}</p>`;

  const invRows = enrichedClient.invoices.length
    ? enrichedClient.invoices.map(i => {
      const st = i.effectiveStatus || i.status;
      return `
      <div class="row">
        <div>
          <strong>${esc(i.number)}</strong>
          <div class="sub">${esc(i.dueDate ? fill(t.due, { d: fmtDate(i.dueDate, lang) }) : fill(t.issued, { d: fmtDate(i.createdAt, lang) }))}</div>
        </div>
        <div class="right">
          <span class="amt">${esc(fmtMoney(i.total, i.currency))}</span>
          <span class="badge inv-${esc(st)}">${label(T.invStatus, st)}</span>
          <a class="btn" href="/api/finance/invoices/${esc(i.id)}/print" target="_blank" rel="noopener">${esc(t.view)}</a>
        </div>
      </div>`;
    }).join('')
    : `<p class="muted">${esc(t.noInv)}</p>`;

  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(fill(t.title, { c: enrichedClient.name, b: business.company || 'Business OS' }))}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f3f6fa; color: #0f172a; margin: 0; padding: 32px 16px; }
    .wrap { max-width: 860px; margin: 0 auto; }
    header { background: #0b1623; color: #f8fafc; padding: 24px 28px; border-radius: 16px; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
    header small { color: #70e0c1; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 700; font-size: 11px; }
    header h1 { margin: 4px 0 0; font-size: 24px; }
    .meta { text-align: right; font-size: 13px; color: #94a3b8; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 20px 24px; margin-top: 18px; box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04); }
    .card h2 { margin: 0 0 14px; font-size: 17px; }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid #f1f5f9; flex-wrap: wrap; }
    .row:last-child { border-bottom: 0; }
    .sub { font-size: 12px; color: #64748b; margin-top: 2px; }
    .right { display: flex; align-items: center; gap: 10px; }
    .amt { font-weight: 700; font-variant-numeric: tabular-nums; }
    .badge { padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; text-transform: uppercase; background: #e2e8f0; color: #334155; }
    .badge.inv-paid, .badge.stage-won { background: #d1fae5; color: #065f46; }
    .badge.inv-overdue, .badge.stage-lost { background: #fee2e2; color: #991b1b; }
    .badge.inv-sent { background: #dbeafe; color: #1e40af; }
    .btn { padding: 6px 12px; border-radius: 8px; background: #0f172a; color: #fff; text-decoration: none; font-size: 12px; font-weight: 600; }
    .muted { color: #64748b; font-size: 14px; }
    footer { text-align: center; margin-top: 24px; font-size: 12px; color: #64748b; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <small>${brand} · ${industry}</small>
        <h1>${esc(fill(t.welcome, { n: enrichedClient.name }))}</h1>
      </div>
      <div class="meta">
        <div>${esc(t.portal)}</div>
        ${website ? `<div>${website}</div>` : ''}
      </div>
    </header>
    <section class="card">
      <h2>${esc(fill(t.deals, { n: enrichedClient.deals.length }))}</h2>
      ${dealRows}
    </section>
    <section class="card">
      <h2>${esc(fill(t.invoices, { n: enrichedClient.invoices.length }))}</h2>
      ${invRows}
    </section>
    ${(enrichedClient.projects?.length) ? `<section class="card"><h2>${esc(fill(t.projects, { n: enrichedClient.projects.length }))}</h2>${enrichedClient.projects.map(p => `<div class="row"><div><strong>${esc(p.name)}</strong><div class="sub">${esc(fill(t.milestones, { a: p.doneMilestones || 0, b: p.totalMilestones || 0 }))}${p.dueDate ? ' · ' + esc(fill(t.dueShort, { d: fmtDate(p.dueDate, lang) })) : ''}</div></div><div class="right"><span class="amt">${p.progressPct || 0}%</span><span class="badge">${label(T.projStatus, p.status)}</span></div></div>`).join('')}</section>` : ''}
    ${(enrichedClient.tickets?.length) ? `<section class="card"><h2>${esc(fill(t.tickets, { n: enrichedClient.tickets.length }))}</h2>${enrichedClient.tickets.map(k => `<div class="row"><div><strong>${esc(k.number)} · ${esc(k.subject)}</strong><div class="sub">${esc(fill(t.priority, { p: T.priority[k.priority] || k.priority }))}</div></div><div class="right"><span class="badge">${label(T.ticket, k.status)}</span></div></div>`).join('')}</section>` : ''}
    <footer>${esc(fill(t.footer, { b: business.company || 'Business OS' }))}</footer>
  </div>
</body>
</html>`;
}
