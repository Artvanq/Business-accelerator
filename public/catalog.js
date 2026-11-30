const $ = s => document.querySelector(s);
const dialog = $('#catalog-dialog');
const statusEl = $('#catalog-status');
const kpisEl = $('#catalog-kpis');
const itemsListEl = $('#catalog-items-list');
const retListEl = $('#retainers-list');
const itemForm = $('#catalog-item-form');
const retForm = $('#retainer-form');

let state = { billingTypes: {}, items: [], retainers: [], mrr: null };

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

function fmtMap(map) {
  const entries = Object.entries(map || {});
  return entries.length ? entries.map(([c, v]) => money(v, c)).join(' · ') : '$0';
}

function renderCatalog() {
  const mrr = state.mrr || { activeCount: 0, mrrByCurrency: {}, arrByCurrency: {} };
  kpisEl.innerHTML = '';
  for (const c of [
    { label: 'Monthly Recurring Revenue (MRR)', val: fmtMap(mrr.mrrByCurrency), cls: 'up' },
    { label: 'Annual Recurring Revenue (ARR)', val: fmtMap(mrr.arrByCurrency), cls: 'up' },
    { label: 'Active Retainers', val: String(mrr.activeCount), cls: '' },
    { label: 'Catalog Services / Packages', val: String(state.items.length), cls: '' },
  ]) {
    const div = document.createElement('div');
    div.className = 'fin-kpi-card';
    div.innerHTML = `<small></small><strong class="${c.cls}"></strong>`;
    div.querySelector('small').textContent = c.label;
    div.querySelector('strong').textContent = c.val;
    kpisEl.append(div);
  }

  itemsListEl.replaceChildren();
  if (!state.items.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No services or packages yet. Add your standard offers above to quote & invoice in 1 click.';
    itemsListEl.append(p);
  } else {
    for (const item of state.items) {
      const row = document.createElement('div');
      row.className = 'fin-row';
      const left = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = [item.name, item.sku ? `[${item.sku}]` : ''].filter(Boolean).join(' ');
      const sub = document.createElement('div');
      sub.className = 'fin-sub';
      sub.textContent = [
        money(item.price, item.currency),
        state.billingTypes[item.billingType] || item.billingType,
        item.cost > 0 ? `Cost ${money(item.cost, item.currency)} · Margin ${item.marginPct}%` : '',
        item.description,
      ].filter(Boolean).join(' · ');
      left.append(title, sub);

      const right = document.createElement('div');
      right.className = 'fin-actions';
      const invBtn = document.createElement('button');
      invBtn.type = 'button';
      invBtn.textContent = '🧾 Invoice';
      invBtn.onclick = () => {
        dialog.close();
        window.openInvoiceFromDeal?.({ client: '', title: item.name, amount: item.price, currency: item.currency });
      };
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.textContent = '🗑';
      delBtn.onclick = async () => {
        try { await api('catalog/items/' + item.id, 'DELETE'); await loadCatalog(); }
        catch (err) { statusEl.textContent = err.message; }
      };
      right.append(invBtn, delBtn);
      row.append(left, right);
      itemsListEl.append(row);
    }
  }

  retListEl.replaceChildren();
  if (!state.retainers.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No recurring retainers yet. Add monthly/quarterly retainers to track live MRR & ARR.';
    retListEl.append(p);
  } else {
    for (const r of state.retainers) {
      const row = document.createElement('div');
      row.className = 'fin-row';
      const left = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = `${r.client} — ${r.plan}`;
      const sub = document.createElement('div');
      sub.className = 'fin-sub';
      sub.textContent = `${money(r.amount, r.currency)} / ${r.interval} · Next bill: ${r.nextBillingDate} · Billed: ${r.billedCount || 0}×`;
      left.append(title, sub);

      const right = document.createElement('div');
      right.className = 'fin-actions';
      const badge = document.createElement('span');
      badge.className = 'badge ' + (r.status === 'active' ? 'done' : 'review');
      badge.textContent = r.status;
      right.append(badge);

      if (r.status === 'active') {
        const billBtn = document.createElement('button');
        billBtn.type = 'button';
        billBtn.className = 'primary';
        billBtn.textContent = '🧾 Generate Invoice';
        billBtn.onclick = async () => {
          try {
            const res = await api(`catalog/retainers/${r.id}/invoice`, 'POST', {});
            statusEl.textContent = `Generated invoice ${res.invoice.number} and advanced next billing to ${res.retainer.nextBillingDate}.`;
            await loadCatalog();
            window.dispatchEvent(new CustomEvent('business-os:refresh'));
          } catch (err) { statusEl.textContent = err.message; }
        };
        right.append(billBtn);
      }

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.textContent = '🗑';
      delBtn.onclick = async () => {
        try { await api('catalog/retainers/' + r.id, 'DELETE'); await loadCatalog(); }
        catch (err) { statusEl.textContent = err.message; }
      };
      right.append(delBtn);
      row.append(left, right);
      retListEl.append(row);
    }
  }
}

async function loadCatalog() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('catalog');
    itemForm.elements.billingType.replaceChildren(...Object.entries(state.billingTypes).map(([k, v]) => new Option(v, k)));
    renderCatalog();
    statusEl.textContent = '';
  } catch (err) {
    statusEl.textContent = err.message;
  }
}

function switchTab(tab) {
  dialog.querySelectorAll('[data-cat-tab]').forEach(b => b.classList.toggle('active', b.dataset.catTab === tab));
  $('#cat-tab-services').hidden = tab !== 'services';
  $('#cat-tab-retainers').hidden = tab !== 'retainers';
}
dialog.querySelectorAll('[data-cat-tab]').forEach(b => { b.onclick = () => switchTab(b.dataset.catTab); });

$('#open-catalog').onclick = async () => {
  dialog.showModal();
  switchTab('services');
  await loadCatalog();
};
$('#close-catalog').onclick = () => dialog.close();

itemForm.onsubmit = async e => {
  e.preventDefault();
  try {
    await api('catalog/items', 'POST', {
      name: itemForm.elements.name.value.trim(),
      sku: itemForm.elements.sku.value.trim(),
      billingType: itemForm.elements.billingType.value,
      price: Number(itemForm.elements.price.value),
      cost: Number(itemForm.elements.cost.value || 0),
      currency: itemForm.elements.currency.value.trim().toUpperCase(),
      description: itemForm.elements.description.value.trim(),
    });
    itemForm.reset();
    itemForm.elements.currency.value = 'USD';
    await loadCatalog();
  } catch (err) { statusEl.textContent = err.message; }
};

retForm.onsubmit = async e => {
  e.preventDefault();
  try {
    await api('catalog/retainers', 'POST', {
      client: retForm.elements.client.value.trim(),
      plan: retForm.elements.plan.value.trim(),
      amount: Number(retForm.elements.amount.value),
      currency: retForm.elements.currency.value.trim().toUpperCase(),
      interval: retForm.elements.interval.value,
      nextBillingDate: retForm.elements.nextBillingDate.value,
    });
    retForm.reset();
    retForm.elements.currency.value = 'USD';
    await loadCatalog();
    window.dispatchEvent(new CustomEvent('business-os:refresh'));
  } catch (err) { statusEl.textContent = err.message; }
};
