const $ = s => document.querySelector(s);
const dialog = $('#surveys-dialog');
const statusEl = $('#surveys-status');
const kpisEl = $('#surveys-kpis');
const listEl = $('#surveys-list');
const respEl = $('#surveys-responses');
const createForm = $('#survey-create-form');

let state = { summary: null, surveys: [], responses: [] };

async function api(path, method = 'GET', input) {
  const res = await fetch('/api/' + path, {
    method,
    ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function renderSurveys() {
  const s = state.summary || { total: 0, nps: 0, avgScore: 0, promoters: 0, passives: 0, detractors: 0 };
  kpisEl.innerHTML = '';
  for (const c of [
    { label: 'Net Promoter Score (NPS)', val: (s.nps > 0 ? '+' : '') + s.nps, cls: s.nps >= 30 ? 'up' : (s.nps < 0 ? 'down' : '') },
    { label: 'Average Score (0–10)', val: String(s.avgScore), cls: '' },
    { label: 'Promoters / Detractors', val: `${s.promoters} / ${s.detractors}`, cls: 'up' },
    { label: 'Total Responses', val: String(s.total), cls: '' },
  ]) {
    const div = document.createElement('div');
    div.className = 'fin-kpi-card';
    div.innerHTML = `<small></small><strong class="${c.cls}"></strong>`;
    div.querySelector('small').textContent = c.label;
    div.querySelector('strong').textContent = c.val;
    kpisEl.append(div);
  }

  listEl.replaceChildren();
  if (!state.surveys.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No NPS pulse surveys yet. Create one above to collect client feedback & testimonials!';
    listEl.append(p);
  } else {
    for (const sv of state.surveys) {
      const row = document.createElement('div');
      row.className = 'fin-row';
      const url = `${location.origin}/survey/${sv.slug}`;
      const left = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = sv.title;
      const sub = document.createElement('div');
      sub.className = 'fin-sub';
      sub.textContent = `/survey/${sv.slug} · Responses: ${sv.responsesCount || 0}`;
      left.append(title, sub);

      const right = document.createElement('div');
      right.className = 'fin-actions';

      const openLink = document.createElement('a');
      openLink.href = `/survey/${sv.slug}`;
      openLink.target = '_blank';
      openLink.rel = 'noopener';
      openLink.className = 'btn-export';
      openLink.textContent = '🌐 Open';
      right.append(openLink);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.textContent = '📋 Copy Link';
      copyBtn.onclick = async () => {
        try { await navigator.clipboard.writeText(url); window.showToast?.('Survey link copied!'); }
        catch { prompt('Survey link:', url); }
      };
      right.append(copyBtn);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.textContent = '🗑';
      delBtn.onclick = async () => {
        try { await api('surveys/' + sv.id, 'DELETE'); await loadSurveys(); }
        catch (err) { statusEl.textContent = err.message; }
      };
      right.append(delBtn);

      row.append(left, right);
      listEl.append(row);
    }
  }

  respEl.replaceChildren();
  if (!state.responses.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'No feedback responses yet.';
    respEl.append(li);
  } else {
    for (const r of state.responses) {
      const li = document.createElement('li');
      li.textContent = `[${r.score}/10 · ${r.segment}] ${r.client}: ${r.comment || '(no comment)'}`;
      respEl.append(li);
    }
  }
}

async function loadSurveys() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('surveys');
    renderSurveys();
    statusEl.textContent = '';
  } catch (err) { statusEl.textContent = err.message; }
}

$('#open-surveys').onclick = async () => {
  dialog.showModal();
  await loadSurveys();
};
$('#close-surveys').onclick = () => dialog.close();

createForm.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Creating survey…';
  try {
    await api('surveys', 'POST', {
      title: createForm.elements.title.value.trim(),
      slug: createForm.elements.slug.value.trim(),
      question: createForm.elements.question.value.trim(),
    });
    createForm.reset();
    await loadSurveys();
  } catch (err) { statusEl.textContent = err.message; }
};
