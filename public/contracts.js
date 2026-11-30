const $ = s => document.querySelector(s);
const dialog = $('#contracts-dialog');
const statusEl = $('#contracts-status');
const listEl = $('#contracts-list');
const form = $('#contract-form');

let state = { types: {}, contracts: [] };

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
  try { return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount); }
  catch { return `${amount} ${currency}`; }
}

function renderContracts() {
  listEl.replaceChildren();
  if (!state.contracts.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No legal contracts stored yet. Track NDAs, MSAs, and renewals here to get 30-day expiry alerts.';
    listEl.append(p);
    return;
  }

  for (const c of state.contracts) {
    const row = document.createElement('div');
    row.className = 'fin-row';
    const left = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = `${c.title} — ${c.counterparty}`;
    const sub = document.createElement('div');
    sub.className = 'fin-sub';
    sub.textContent = [
      state.types[c.type] || c.type,
      c.value > 0 ? money(c.value, c.currency) : '',
      c.renewalDate ? `Renewal: ${c.renewalDate}${c.daysLeft !== null ? ` (${c.daysLeft}d)` : ''}` : '',
      c.autoRenew ? 'Auto-renews' : '',
    ].filter(Boolean).join(' · ');
    left.append(title, sub);

    const right = document.createElement('div');
    right.className = 'fin-actions';

    if (c.expired) {
      const b = document.createElement('span');
      b.className = 'badge fin-overdue';
      b.textContent = 'Expired';
      right.append(b);
    } else if (c.expiringSoon) {
      const b = document.createElement('span');
      b.className = 'badge review';
      b.textContent = 'Renewing Soon';
      right.append(b);
    }

    if (c.fileLink) {
      const a = document.createElement('a');
      a.href = c.fileLink;
      a.target = '_blank';
      a.rel = 'noopener';
      a.className = 'btn-export';
      a.textContent = '🔗 Doc';
      right.append(a);
    }

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = '🗑';
    delBtn.onclick = async () => {
      try { await api('contracts/' + c.id, 'DELETE'); await loadContracts(); window.dispatchEvent(new CustomEvent('business-os:refresh')); }
      catch (err) { statusEl.textContent = err.message; }
    };
    right.append(delBtn);

    row.append(left, right);
    listEl.append(row);
  }
}

async function loadContracts() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('contracts');
    form.elements.type.replaceChildren(...Object.entries(state.types).map(([k, v]) => new Option(v, k)));
    renderContracts();
    statusEl.textContent = '';
  } catch (err) { statusEl.textContent = err.message; }
}

$('#open-contracts').onclick = async () => {
  dialog.showModal();
  await loadContracts();
};
$('#close-contracts').onclick = () => dialog.close();

form.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Saving contract…';
  try {
    await api('contracts', 'POST', {
      title: form.elements.title.value.trim(),
      counterparty: form.elements.counterparty.value.trim(),
      type: form.elements.type.value,
      value: Number(form.elements.value.value || 0),
      currency: form.elements.currency.value.trim().toUpperCase(),
      renewalDate: form.elements.renewalDate.value,
      autoRenew: form.elements.autoRenew.checked,
      fileLink: form.elements.fileLink.value.trim(),
    });
    form.reset();
    form.elements.currency.value = 'USD';
    await loadContracts();
    window.dispatchEvent(new CustomEvent('business-os:refresh'));
  } catch (err) { statusEl.textContent = err.message; }
};
