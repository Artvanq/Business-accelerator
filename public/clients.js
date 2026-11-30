const $ = s => document.querySelector(s);
const dialog = $('#clients-dialog');
const statusEl = $('#clients-status');
const searchEl = $('#client-search');
const listEl = $('#clients-list');
const form = $('#client-form');
const delBtn = $('#client-delete');

let state = { statuses: {}, clients: [] };
let editing = null;

async function api(path, method = 'GET', input) {
  const res = await fetch('/api/' + path, {
    method,
    ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function moneyMap(map) {
  const entries = Object.entries(map || {});
  if (!entries.length) return '$0';
  return entries.map(([c, v]) => {
    try { return new Intl.NumberFormat('en', { style: 'currency', currency: c, maximumFractionDigits: 0 }).format(v); }
    catch { return `${v} ${c}`; }
  }).join(' · ');
}

function renderList() {
  const q = searchEl.value.trim().toLowerCase();
  const items = state.clients.filter(c =>
    !q || [c.name, c.company, c.email, c.phone, ...(c.tags || [])].some(s => String(s || '').toLowerCase().includes(q))
  );
  listEl.replaceChildren();
  if (!items.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No clients yet. Add a client or click "Import from Deals & Invoices".';
    listEl.append(p);
    return;
  }
  for (const c of items) {
    const m = c.metrics || {};
    const row = document.createElement('div');
    row.className = 'fin-row';

    const left = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = c.company && c.company !== c.name ? `${c.name} (${c.company})` : c.name;
    const sub = document.createElement('div');
    sub.className = 'fin-sub';
    sub.textContent = [
      c.email,
      `LTV: ${moneyMap(m.ltvByCurrency)}`,
      `Deals: ${m.dealsCount || 0} (${m.openDealsCount || 0} open)`,
      `Invoices: ${m.invoicesCount || 0}`,
      m.totalHours ? `${m.totalHours}h logged` : '',
    ].filter(Boolean).join(' · ');
    left.append(title, sub);

    const right = document.createElement('div');
    right.className = 'fin-actions';

    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = state.statuses[c.status] || c.status;
    right.append(badge);

    const portalUrl = `${location.origin}/portal/${c.portalToken}`;
    const portalLink = document.createElement('a');
    portalLink.href = `/portal/${c.portalToken}`;
    portalLink.target = '_blank';
    portalLink.rel = 'noopener';
    portalLink.className = 'btn-export';
    portalLink.textContent = '🌐 Portal';
    right.append(portalLink);

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.textContent = '📋 Copy Link';
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(portalUrl);
        window.showToast?.('Client portal link copied!');
      } catch {
        prompt('Client portal link:', portalUrl);
      }
    };
    right.append(copyBtn);

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.textContent = 'Edit';
    editBtn.onclick = () => openForm(c);
    right.append(editBtn);

    row.append(left, right);
    listEl.append(row);
  }
}

function openForm(client = null) {
  editing = client;
  form.reset();
  form.elements.status.replaceChildren(...Object.entries(state.statuses).map(([k, v]) => new Option(v, k)));
  $('#client-form-title').textContent = client ? `Client 360: ${client.name}` : 'New Client';
  if (client) {
    form.elements.name.value = client.name || '';
    form.elements.company.value = client.company || '';
    form.elements.email.value = client.email || '';
    form.elements.phone.value = client.phone || '';
    form.elements.website.value = client.website || '';
    form.elements.status.value = client.status || 'active';
    form.elements.tags.value = (client.tags || []).join(', ');
    form.elements.notes.value = client.notes || '';
  }
  delBtn.hidden = !client;
  $('#clients-list-view').hidden = true;
  form.hidden = false;
  statusEl.textContent = '';
}

function closeForm() {
  form.hidden = true;
  $('#clients-list-view').hidden = false;
}

async function loadClients() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('clients');
    renderList();
    statusEl.textContent = '';
  } catch (err) {
    statusEl.textContent = err.message;
  }
}

$('#open-clients').onclick = async () => {
  dialog.showModal();
  closeForm();
  await loadClients();
};
$('#close-clients').onclick = () => dialog.close();
$('#new-client').onclick = () => openForm(null);
$('#client-back').onclick = closeForm;
searchEl.oninput = renderList;

$('#sync-clients').onclick = async () => {
  statusEl.textContent = 'Importing from Deals & Invoices…';
  try {
    const res = await api('clients/sync', 'POST', {});
    await loadClients();
    statusEl.textContent = res.added ? `Imported ${res.added} new client(s).` : 'All clients from Deals & Invoices are already in the directory.';
  } catch (err) {
    statusEl.textContent = err.message;
  }
};

form.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Saving…';
  try {
    const payload = {
      name: form.elements.name.value.trim(),
      company: form.elements.company.value.trim(),
      email: form.elements.email.value.trim(),
      phone: form.elements.phone.value.trim(),
      website: form.elements.website.value.trim(),
      status: form.elements.status.value,
      tags: form.elements.tags.value,
      notes: form.elements.notes.value.trim(),
    };
    if (editing) await api('clients/' + editing.id, 'PUT', payload);
    else await api('clients', 'POST', payload);
    closeForm();
    await loadClients();
  } catch (err) {
    statusEl.textContent = err.message;
  }
};

delBtn.onclick = async () => {
  if (!editing || !confirm(`Delete client "${editing.name}"?`)) return;
  try {
    await api('clients/' + editing.id, 'DELETE');
    closeForm();
    await loadClients();
  } catch (err) {
    statusEl.textContent = err.message;
  }
};
