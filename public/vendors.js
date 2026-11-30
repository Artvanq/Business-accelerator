const $ = s => document.querySelector(s);
const dialog = $('#vendors-dialog');
const statusEl = $('#vendors-status');
const kpisEl = $('#vendors-kpis');
const listEl = $('#vendors-list');
const form = $('#vendor-form');

let state = { summary: null, vendors: [] };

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

function renderVendors() {
  const s = state.summary || { total: 0, active: 0, monthlyByCurrency: {} };
  const moStr = Object.entries(s.monthlyByCurrency || {}).map(([c, v]) => money(v, c)).join(' · ') || '$0';
  const yrStr = Object.entries(s.monthlyByCurrency || {}).map(([c, v]) => money(v * 12, c)).join(' · ') || '$0';
  kpisEl.innerHTML = '';
  for (const c of [
    { label: 'Active Vendors / SaaS', val: `${s.active} / ${s.total}`, cls: '' },
    { label: 'Monthly SaaS & Bills', val: moStr, cls: 'down' },
    { label: 'Annualized Spend', val: yrStr, cls: 'down' },
  ]) {
    const div = document.createElement('div');
    div.className = 'fin-kpi-card';
    div.innerHTML = `<small></small><strong class="${c.cls}"></strong>`;
    div.querySelector('small').textContent = c.label;
    div.querySelector('strong').textContent = c.val;
    kpisEl.append(div);
  }

  listEl.replaceChildren();
  if (!state.vendors.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No vendors or SaaS subscriptions tracked yet.';
    listEl.append(p);
    return;
  }

  for (const v of state.vendors) {
    const row = document.createElement('div');
    row.className = 'fin-row';
    const left = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = v.name;
    const sub = document.createElement('div');
    sub.className = 'fin-sub';
    sub.textContent = [v.category, `${money(v.monthlyCost, v.currency)}/mo`, `Renewal: ${v.renewalDate}`, v.email].filter(Boolean).join(' · ');
    left.append(title, sub);

    const right = document.createElement('div');
    right.className = 'fin-actions';

    const payBtn = document.createElement('button');
    payBtn.type = 'button';
    payBtn.className = 'primary';
    payBtn.textContent = '💸 Log Expense';
    payBtn.onclick = async () => {
      try {
        await api(`vendors/${v.id}/pay`, 'POST', {});
        statusEl.textContent = `Logged ${money(v.monthlyCost, v.currency)} expense for ${v.name} in Finance Ledger.`;
        window.dispatchEvent(new CustomEvent('business-os:refresh'));
      } catch (err) { statusEl.textContent = err.message; }
    };

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = '🗑';
    delBtn.onclick = async () => {
      try { await api('vendors/' + v.id, 'DELETE'); await loadVendors(); }
      catch (err) { statusEl.textContent = err.message; }
    };

    right.append(payBtn, delBtn);
    row.append(left, right);
    listEl.append(row);
  }
}

async function loadVendors() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('vendors');
    renderVendors();
    statusEl.textContent = '';
  } catch (err) { statusEl.textContent = err.message; }
}

$('#open-vendors').onclick = async () => {
  dialog.showModal();
  await loadVendors();
};
$('#close-vendors').onclick = () => dialog.close();

form.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Saving vendor…';
  try {
    await api('vendors', 'POST', {
      name: form.elements.name.value.trim(),
      category: form.elements.category.value.trim(),
      monthlyCost: Number(form.elements.monthlyCost.value || 0),
      currency: form.elements.currency.value.trim().toUpperCase(),
      renewalDate: form.elements.renewalDate.value,
      email: form.elements.email.value.trim(),
    });
    form.reset();
    form.elements.currency.value = 'USD';
    await loadVendors();
  } catch (err) { statusEl.textContent = err.message; }
};
