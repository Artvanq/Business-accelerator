import { randomUUID } from 'node:crypto';
import { errorMapScript, fill, fmtDate, publicText } from './public-i18n.mjs';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

function esc(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || ('form-' + randomUUID().slice(0, 6));
}

export function formsStore(folder) {
  const file = new URL('forms.json', folder);
  const temporary = new URL('forms.json.tmp', folder);
  let state;
  try {
    state = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(state.forms)) state.forms = [];
    if (!Array.isArray(state.submissions)) state.submissions = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    state = { forms: [], submissions: [] };
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    state = next;
  }

  return {
    list: () => state.forms,
    submissions: () => state.submissions.slice(0, 50),
    find: id => state.forms.find(f => f.id === id),
    findBySlug: slug => state.forms.find(f => f.slug === slug),
    upsert(input, previous) {
      const title = typeof input?.title === 'string' ? input.title.trim() : '';
      const description = typeof input?.description === 'string' ? input.description.trim().slice(0, 1000) : '';
      const defaultStage = ['lead', 'qualified', 'proposal'].includes(input?.defaultStage) ? input.defaultStage : 'lead';
      const defaultCurrency = typeof input?.defaultCurrency === 'string' && /^[A-Za-z]{3}$/.test(input.defaultCurrency.trim())
        ? input.defaultCurrency.trim().toUpperCase()
        : 'USD';
      const thankYou = typeof input?.thankYou === 'string' && input.thankYou.trim()
        ? input.thankYou.trim().slice(0, 400)
        : 'Thank you! We received your request and will reply shortly.';
      const rawSlug = typeof input?.slug === 'string' && input.slug.trim() ? slugify(input.slug) : (previous?.slug ?? slugify(title));

      if (!title || title.length > 160) throw new Error('Enter form title (up to 160 chars)');
      if (state.forms.some(f => f.slug === rawSlug && f.id !== previous?.id)) {
        throw new Error('A form with this URL slug already exists');
      }

      const now = Date.now();
      const form = {
        id: previous?.id ?? randomUUID(),
        title,
        slug: rawSlug,
        description,
        defaultStage,
        defaultCurrency,
        thankYou,
        submissionsCount: previous?.submissionsCount ?? 0,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      const forms = previous ? state.forms.map(f => f.id === form.id ? form : f) : [form, ...state.forms];
      save({ ...state, forms });
      return form;
    },
    recordSubmission(form, payload, dealId) {
      const entry = {
        id: randomUUID(),
        formId: form.id,
        formTitle: form.title,
        name: String(payload.name || '').trim().slice(0, 160),
        company: String(payload.company || '').trim().slice(0, 160),
        email: String(payload.email || '').trim().slice(0, 200),
        phone: String(payload.phone || '').trim().slice(0, 80),
        budget: payload.budget != null && payload.budget !== '' ? Number(payload.budget) : null,
        message: String(payload.message || '').trim().slice(0, 2000),
        dealId,
        at: Date.now(),
      };
      const forms = state.forms.map(f => f.id === form.id ? { ...f, submissionsCount: (f.submissionsCount || 0) + 1 } : f);
      save({ forms, submissions: [entry, ...state.submissions].slice(0, 200) });
      return entry;
    },
    remove(id) {
      if (!state.forms.some(f => f.id === id)) return false;
      save({ ...state, forms: state.forms.filter(f => f.id !== id) });
      return true;
    },
  };
}

export function renderPublicFormHtml(form, business = {}) {
  const brand = esc(business.company || 'Business OS');
  const industry = esc(business.industry || '');
  const { lang, t: T } = publicText(business);
  const t = T.form;
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(form.title)} — ${brand}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #09121c; color: #e6f0f7; margin: 0; padding: 36px 16px; }
    .card { max-width: 560px; margin: 0 auto; background: #0f1c2b; border: 1px solid rgba(112,224,193,0.18); border-radius: 16px; padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,0.35); }
    small { color: #70e0c1; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 700; font-size: 11px; }
    h1 { margin: 6px 0 8px; font-size: 24px; }
    p.desc { color: #9db4c8; margin: 0 0 20px; font-size: 14px; line-height: 1.5; }
    label { display: block; margin-bottom: 14px; font-size: 13px; color: #c7d7e6; font-weight: 600; }
    input, textarea { width: 100%; box-sizing: border-box; margin-top: 6px; padding: 10px 12px; border-radius: 10px; border: 1px solid rgba(112,224,193,0.2); background: #09121c; color: #fff; font-size: 14px; font-family: inherit; }
    input:focus, textarea:focus { outline: none; border-color: #70e0c1; }
    button { width: 100%; padding: 12px; border: 0; border-radius: 10px; background: #40c9b3; color: #041d1a; font-weight: 700; font-size: 15px; cursor: pointer; margin-top: 6px; }
    button:hover { background: #70e0c1; }
    .ok { padding: 18px; border-radius: 12px; background: rgba(87,214,160,0.14); border: 1px solid #57d6a0; color: #d1fae5; margin-top: 12px; }
    .err { color: #ff7085; font-size: 13px; margin-top: 8px; }
  </style>
</head>
<body>
  <main class="card">
    <small>${brand}${industry ? ' · ' + industry : ''}</small>
    <h1>${esc(form.title)}</h1>
    ${form.description ? `<p class="desc">${esc(form.description)}</p>` : ''}
    <form id="lead-form">
      <label>${esc(t.name)}<input name="name" maxlength="160" required></label>
      <label>${esc(t.company)}<input name="company" maxlength="160"></label>
      <label>${esc(t.email)}<input name="email" type="email" maxlength="200" required></label>
      <label>${esc(t.phone)}<input name="phone" type="tel" maxlength="80"></label>
      <label>${esc(fill(t.budget, { c: form.defaultCurrency }))}<input name="budget" type="number" min="0" step="any" placeholder="${esc(t.budgetPh)}"></label>
      <label>${esc(t.details)}<textarea name="message" rows="4" maxlength="2000" required></textarea></label>
      <button type="submit">${esc(t.submit)}</button>
      <p id="msg" class="err"></p>
    </form>
    <div id="done" class="ok" hidden>${esc(form.thankYou)}</div>
  </main>
  <script>
    ${errorMapScript(T)}
    const f = document.getElementById('lead-form');
    const msg = document.getElementById('msg');
    const done = document.getElementById('done');
    f.onsubmit = async e => {
      e.preventDefault();
      msg.textContent = '';
      const data = Object.fromEntries(new FormData(f));
      try {
        const res = await fetch('/api/public/forms/${esc(form.slug)}/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        const out = await res.json();
        if (!res.ok) throw new Error(tErr(out.error) || ${JSON.stringify(t.failed)});
        f.hidden = true;
        done.hidden = false;
      } catch (err) {
        msg.textContent = err.message;
      }
    };
  </script>
</body>
</html>`;
}
