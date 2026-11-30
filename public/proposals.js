const $ = s => document.querySelector(s);
const dialog = $('#proposals-dialog');
const statusEl = $('#proposals-status');
const listEl = $('#proposals-list');
const createForm = $('#proposal-create-form');

let state = { statuses: {}, proposals: [] };

async function api(path, method = 'GET', input) {
  const res = await fetch('/api/' + path, {
    method,
    ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function money(amount, currency = 'USD') {
  try { return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount); }
  catch { return `${amount} ${currency}`; }
}

function renderProposals() {
  listEl.replaceChildren();
  if (!state.proposals.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No interactive proposals yet. Create one above to share a live web link with view tracking and 1-click e-acceptance!';
    listEl.append(p);
    return;
  }
  for (const p of state.proposals) {
    const row = document.createElement('div');
    row.className = 'fin-row';
    const url = `${location.origin}/proposal/${p.token}`;
    const left = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = `${p.number} · ${p.title} (${p.client})`;
    const sub = document.createElement('div');
    sub.className = 'fin-sub';
    sub.textContent = [
      money(p.amount, p.currency),
      `Views: ${p.views || 0}`,
      p.acceptedBy ? `Signed by ${p.acceptedBy}` : `Valid until ${p.validUntil}`,
    ].join(' · ');
    left.append(title, sub);

    const right = document.createElement('div');
    right.className = 'fin-actions';

    const badge = document.createElement('span');
    badge.className = 'badge ' + (p.status === 'accepted' ? 'done' : p.status === 'viewed' ? 'fin-sent' : 'review');
    badge.textContent = state.statuses[p.status] || p.status;
    right.append(badge);

    const openLink = document.createElement('a');
    openLink.href = `/proposal/${p.token}`;
    openLink.target = '_blank';
    openLink.rel = 'noopener';
    openLink.className = 'btn-export';
    openLink.textContent = '🌐 View';
    right.append(openLink);

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.textContent = '📋 Copy Link';
    copyBtn.onclick = async () => {
      try { await navigator.clipboard.writeText(url); window.showToast?.('Proposal link copied!'); }
      catch { prompt('Proposal link:', url); }
    };
    right.append(copyBtn);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = '🗑';
    delBtn.onclick = async () => {
      try { await api('proposals/' + p.id, 'DELETE'); await loadProposals(); }
      catch (err) { statusEl.textContent = err.message; }
    };
    right.append(delBtn);

    row.append(left, right);
    listEl.append(row);
  }
}

async function loadProposals() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('proposals');
    renderProposals();
    statusEl.textContent = '';
  } catch (err) { statusEl.textContent = err.message; }
}

$('#open-proposals').onclick = async () => {
  dialog.showModal();
  await loadProposals();
};
$('#close-proposals').onclick = () => dialog.close();

createForm.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Creating proposal…';
  try {
    await api('proposals', 'POST', {
      title: createForm.elements.title.value.trim(),
      client: createForm.elements.client.value.trim(),
      amount: Number(createForm.elements.amount.value || 0),
      currency: createForm.elements.currency.value.trim().toUpperCase(),
      summary: createForm.elements.summary.value.trim(),
      scope: createForm.elements.scope.value.trim(),
    });
    createForm.reset();
    createForm.elements.currency.value = 'USD';
    await loadProposals();
  } catch (err) { statusEl.textContent = err.message; }
};
