import { randomBytes, randomUUID } from 'node:crypto';
import { errorMapScript, fill, fmtDate, money, publicText } from './public-i18n.mjs';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export const proposalStatuses = {
  draft: 'Draft',
  sent: 'Sent',
  viewed: 'Viewed',
  accepted: 'Accepted',
  declined: 'Declined',
};

function esc(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function moneyFmt(amount, currency = 'USD') {
  try { return new Intl.NumberFormat('en', { style: 'currency', currency }).format(amount); }
  catch { return `${Number(amount || 0).toFixed(2)} ${currency}`; }
}

export function proposalsStore(folder) {
  const file = new URL('proposals.json', folder);
  const temporary = new URL('proposals.json.tmp', folder);
  let state;
  try {
    state = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(state.proposals)) state.proposals = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    state = { seq: 0, proposals: [] };
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    state = next;
  }

  return {
    list: () => state.proposals,
    find: id => state.proposals.find(p => p.id === id),
    findByToken: token => state.proposals.find(p => p.token === token),
    create(input) {
      const title = typeof input?.title === 'string' ? input.title.trim() : '';
      const client = typeof input?.client === 'string' ? input.client.trim() : '';
      const clientEmail = typeof input?.clientEmail === 'string' ? input.clientEmail.trim().slice(0, 200) : '';
      const summary = typeof input?.summary === 'string' ? input.summary.trim().slice(0, 4000) : '';
      const scope = typeof input?.scope === 'string' ? input.scope.trim().slice(0, 8000) : '';
      const currency = typeof input?.currency === 'string' && /^[A-Za-z]{3}$/.test(input.currency.trim())
        ? input.currency.trim().toUpperCase()
        : 'USD';
      const amount = Number(input?.amount ?? 0);
      const validUntil = typeof input?.validUntil === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.validUntil.trim())
        ? input.validUntil.trim()
        : new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10);
      const dealId = typeof input?.dealId === 'string' && input.dealId.trim() ? input.dealId.trim() : undefined;

      if (!title || title.length > 160) throw new Error('Enter proposal title (up to 160 chars)');
      if (!client || client.length > 160) throw new Error('Enter client name');
      if (!Number.isFinite(amount) || amount < 0 || amount > 1e12) throw new Error('Invalid proposal amount');

      const now = Date.now();
      const seq = (state.seq || state.proposals.length) + 1;
      const year = new Date(now).getFullYear();
      const proposal = {
        id: randomUUID(),
        number: `PROP-${year}-${String(seq).padStart(4, '0')}`,
        token: randomBytes(12).toString('hex'),
        title,
        client,
        clientEmail,
        ...(dealId && { dealId }),
        summary,
        scope,
        amount: Math.round(amount * 100) / 100,
        currency,
        validUntil,
        status: 'sent',
        views: 0,
        lastViewedAt: null,
        acceptedBy: null,
        acceptedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      save({ seq, proposals: [proposal, ...state.proposals] });
      return proposal;
    },
    recordView(token) {
      const p = state.proposals.find(x => x.token === token);
      if (!p) return null;
      const now = Date.now();
      const nextStatus = p.status === 'sent' || p.status === 'draft' ? 'viewed' : p.status;
      const updated = { ...p, views: (p.views || 0) + 1, lastViewedAt: now, status: nextStatus };
      save({ ...state, proposals: state.proposals.map(x => x.id === p.id ? updated : x) });
      return updated;
    },
    accept(token, signerName) {
      const p = state.proposals.find(x => x.token === token);
      if (!p) return null;
      if (p.status === 'accepted') return p;
      const cleanName = String(signerName || '').trim();
      if (!cleanName || cleanName.length > 160) throw new Error('Enter your full name to accept');
      const now = Date.now();
      const updated = { ...p, status: 'accepted', acceptedBy: cleanName, acceptedAt: now, updatedAt: now };
      save({ ...state, proposals: state.proposals.map(x => x.id === p.id ? updated : x) });
      return updated;
    },
    remove(id) {
      if (!state.proposals.some(p => p.id === id)) return false;
      save({ ...state, proposals: state.proposals.filter(p => p.id !== id) });
      return true;
    },
  };
}

export function renderPublicProposalHtml(proposal, business = {}) {
  const brand = esc(business.company || 'Business OS');
  const accepted = proposal.status === 'accepted';
  const { lang, t: T } = publicText(business);
  const fmtMoney = money(lang);
  const t = T.prop;
  const total = esc(fmtMoney(proposal.amount, proposal.currency));
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(proposal.number)} — ${esc(proposal.title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f3f6fa; color: #0f172a; margin: 0; padding: 32px 16px; }
    .wrap { max-width: 780px; margin: 0 auto; }
    header { background: #09121c; color: #f8fafc; padding: 28px 32px; border-radius: 16px; display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
    header small { color: #70e0c1; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 700; font-size: 11px; }
    header h1 { margin: 6px 0 4px; font-size: 26px; }
    .price-box { text-align: right; }
    .price { font-size: 28px; font-weight: 800; color: #70e0c1; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 24px 28px; margin-top: 18px; line-height: 1.65; }
    .card h2 { margin: 0 0 10px; font-size: 17px; }
    .pre { white-space: pre-wrap; color: #334155; }
    .sign-box { background: #f0fdf4; border: 1px solid #86efac; border-radius: 14px; padding: 22px 26px; margin-top: 18px; }
    input { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 8px; border: 1px solid #cbd5e1; margin: 8px 0 12px; font-size: 15px; }
    button { padding: 12px 22px; border: 0; border-radius: 10px; background: #059669; color: #fff; font-weight: 700; font-size: 15px; cursor: pointer; }
    button:hover { background: #047857; }
    .err { color: #dc2626; font-size: 13px; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <small>${brand} · ${esc(proposal.number)}</small>
        <h1>${esc(proposal.title)}</h1>
        <div>${esc(t.preparedFor)} <strong>${esc(proposal.client)}</strong>${proposal.validUntil ? ` · ${esc(t.validUntil)} ${esc(fmtDate(proposal.validUntil, lang))}` : ''}</div>
      </div>
      <div class="price-box">
        <small>${esc(t.total)}</small>
        <div class="price">${total}</div>
      </div>
    </header>
    ${proposal.summary ? `<section class="card"><h2>${esc(t.summary)}</h2><div class="pre">${esc(proposal.summary)}</div></section>` : ''}
    ${proposal.scope ? `<section class="card"><h2>${esc(t.scope)}</h2><div class="pre">${esc(proposal.scope)}</div></section>` : ''}
    <section class="sign-box" id="sign-box">
      ${accepted
        ? `<h2>${esc(t.accepted)}</h2><p>${esc(fill(t.acceptedBy, { n: proposal.acceptedBy, d: fmtDate(proposal.acceptedAt, lang) }))}</p>`
        : `<h2>${esc(t.acceptTitle)}</h2>
           <p>${esc(t.acceptText).replace('{a}', `<strong>${total}</strong>`)}</p>
           <form id="accept-form">
             <input name="signerName" placeholder="${esc(t.namePh)}" maxlength="160" required>
             <button type="submit">${esc(t.acceptBtn)}</button>
             <p id="err" class="err"></p>
           </form>`}
    </section>
  </div>
  <script>
    ${errorMapScript(T)}
    const TXT = ${JSON.stringify({ accepted: t.accepted, thanks: t.thanks }).replace(/</g, '\\u003c')};
    const f = document.getElementById('accept-form');
    if (f) {
      f.onsubmit = async e => {
        e.preventDefault();
        const err = document.getElementById('err');
        err.textContent = '';
        try {
          const res = await fetch('/api/public/proposals/${esc(proposal.token)}/accept', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(Object.fromEntries(new FormData(f))),
          });
          const out = await res.json();
          if (!res.ok) throw new Error(tErr(out.error) || ${JSON.stringify(t.failed)});
          // The signer's name is user input: insert it as text, never as HTML.
          const h2 = document.createElement('h2'); h2.textContent = TXT.accepted;
          const p = document.createElement('p'); p.textContent = TXT.thanks.replace('{n}', String(out.proposal.acceptedBy || ''));
          document.getElementById('sign-box').replaceChildren(h2, p);
        } catch (ex) { err.textContent = ex.message; }
      };
    }
  </script>
</body>
</html>`;
}
