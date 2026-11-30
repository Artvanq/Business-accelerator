const $ = s => document.querySelector(s);
const dialog = $('#competitors-dialog');
const statusEl = $('#competitors-status');
const listEl = $('#competitors-list');
const form = $('#competitor-form');

let state = { threatLevels: {}, competitors: [] };

async function api(path, method = 'GET', input) {
  const res = await fetch('/api/' + path, {
    method,
    ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function renderCompetitors() {
  listEl.replaceChildren();
  if (!state.competitors.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No competitor battlecards yet. Add your top competitors above to arm your sales & marketing strategy!';
    listEl.append(p);
    return;
  }

  for (const c of state.competitors) {
    const card = document.createElement('div');
    card.className = 'analytics-panel';
    card.style.marginBottom = '10px';
    card.innerHTML = `
      <div class="fin-row" style="border:0;padding:0;background:transparent;">
        <div>
          <strong></strong>
          <div class="fin-sub"></div>
        </div>
        <div class="fin-actions">
          <span class="badge"></span>
          <button type="button" class="del-btn">🗑</button>
        </div>
      </div>
      <div class="fin-sub comp-details" style="margin-top:8px;white-space:pre-wrap;"></div>
    `;
    card.querySelector('strong').textContent = c.name;
    card.querySelector('.fin-sub').textContent = [c.website, c.pricing ? `Pricing: ${c.pricing}` : ''].filter(Boolean).join(' · ');
    const badge = card.querySelector('.badge');
    badge.textContent = state.threatLevels[c.threat] || c.threat;
    badge.className = 'badge ' + (c.threat === 'high' ? 'fin-overdue' : c.threat === 'low' ? 'done' : 'review');
    const lines = [
      c.strengths ? `Strengths: ${c.strengths}` : '',
      c.weaknesses ? `Weaknesses: ${c.weaknesses}` : '',
      c.howWeWin ? `🏆 How We Win: ${c.howWeWin}` : '',
    ].filter(Boolean).join('\n');
    card.querySelector('.comp-details').textContent = lines;
    card.querySelector('.del-btn').onclick = async () => {
      try { await api('competitors/' + c.id, 'DELETE'); await loadCompetitors(); }
      catch (err) { statusEl.textContent = err.message; }
    };
    listEl.append(card);
  }
}

async function loadCompetitors() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('competitors');
    renderCompetitors();
    statusEl.textContent = '';
  } catch (err) { statusEl.textContent = err.message; }
}

$('#open-competitors').onclick = async () => {
  dialog.showModal();
  await loadCompetitors();
};
$('#close-competitors').onclick = () => dialog.close();

form.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Saving battlecard…';
  try {
    await api('competitors', 'POST', {
      name: form.elements.name.value.trim(),
      website: form.elements.website.value.trim(),
      pricing: form.elements.pricing.value.trim(),
      threat: form.elements.threat.value,
      strengths: form.elements.strengths.value.trim(),
      weaknesses: form.elements.weaknesses.value.trim(),
      howWeWin: form.elements.howWeWin.value.trim(),
    });
    form.reset();
    await loadCompetitors();
  } catch (err) { statusEl.textContent = err.message; }
};
