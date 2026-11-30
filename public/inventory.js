const $ = s => document.querySelector(s);
const dialog = $('#inventory-dialog');
const statusEl = $('#inventory-status');
const kpisEl = $('#inventory-kpis');
const listEl = $('#inventory-list');
const form = $('#inventory-form');

let state = { summary: null, items: [] };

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

function renderInventory() {
  const s = state.summary || { totalSkus: 0, totalUnits: 0, lowStockCount: 0, valueByCurrency: {} };
  const valStr = Object.entries(s.valueByCurrency || {}).map(([c, v]) => money(v, c)).join(' · ') || '$0';
  kpisEl.innerHTML = '';
  for (const c of [
    { label: 'Total SKUs', val: String(s.totalSkus), cls: '' },
    { label: 'Units in Stock', val: String(s.totalUnits), cls: '' },
    { label: 'Low Stock Alerts', val: String(s.lowStockCount), cls: s.lowStockCount ? 'down' : 'up' },
    { label: 'Inventory Value (Cost)', val: valStr, cls: 'up' },
  ]) {
    const div = document.createElement('div');
    div.className = 'fin-kpi-card';
    div.innerHTML = `<small></small><strong class="${c.cls}"></strong>`;
    div.querySelector('small').textContent = c.label;
    div.querySelector('strong').textContent = c.val;
    kpisEl.append(div);
  }

  listEl.replaceChildren();
  if (!state.items.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No inventory items yet. Add products or equipment above to track stock & reorder alerts.';
    listEl.append(p);
    return;
  }

  for (const i of state.items) {
    const row = document.createElement('div');
    row.className = 'fin-row';
    const left = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = `${i.name} [${i.sku}]`;
    const sub = document.createElement('div');
    sub.className = 'fin-sub';
    sub.textContent = [
      i.category,
      `Qty: ${i.quantity} (reorder ≤ ${i.reorderPoint})`,
      `Cost: ${money(i.unitCost, i.currency)}`,
      `Retail: ${money(i.unitPrice, i.currency)}`,
    ].join(' · ');
    left.append(title, sub);

    const right = document.createElement('div');
    right.className = 'fin-actions';

    if (i.lowStock) {
      const b = document.createElement('span');
      b.className = 'badge fin-overdue';
      b.textContent = 'Low Stock';
      right.append(b);
    }

    const minusBtn = document.createElement('button');
    minusBtn.type = 'button';
    minusBtn.textContent = '−1';
    minusBtn.onclick = async () => {
      try { await api(`inventory/${i.id}/adjust`, 'POST', { delta: -1 }); await loadInventory(); window.dispatchEvent(new CustomEvent('business-os:refresh')); }
      catch (err) { statusEl.textContent = err.message; }
    };

    const plusBtn = document.createElement('button');
    plusBtn.type = 'button';
    plusBtn.textContent = '+1';
    plusBtn.onclick = async () => {
      try { await api(`inventory/${i.id}/adjust`, 'POST', { delta: 1 }); await loadInventory(); window.dispatchEvent(new CustomEvent('business-os:refresh')); }
      catch (err) { statusEl.textContent = err.message; }
    };

    const restockBtn = document.createElement('button');
    restockBtn.type = 'button';
    restockBtn.textContent = '+10';
    restockBtn.onclick = async () => {
      try { await api(`inventory/${i.id}/adjust`, 'POST', { delta: 10 }); await loadInventory(); window.dispatchEvent(new CustomEvent('business-os:refresh')); }
      catch (err) { statusEl.textContent = err.message; }
    };

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = '🗑';
    delBtn.onclick = async () => {
      try { await api('inventory/' + i.id, 'DELETE'); await loadInventory(); }
      catch (err) { statusEl.textContent = err.message; }
    };

    right.append(minusBtn, plusBtn, restockBtn, delBtn);
    row.append(left, right);
    listEl.append(row);
  }
}

async function loadInventory() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('inventory');
    renderInventory();
    statusEl.textContent = '';
  } catch (err) { statusEl.textContent = err.message; }
}

$('#open-inventory').onclick = async () => {
  dialog.showModal();
  await loadInventory();
};
$('#close-inventory').onclick = () => dialog.close();

form.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Adding item…';
  try {
    await api('inventory', 'POST', {
      name: form.elements.name.value.trim(),
      sku: form.elements.sku.value.trim(),
      category: form.elements.category.value.trim(),
      quantity: Number(form.elements.quantity.value || 0),
      reorderPoint: Number(form.elements.reorderPoint.value || 5),
      unitCost: Number(form.elements.unitCost.value || 0),
      unitPrice: Number(form.elements.unitPrice.value || 0),
      currency: form.elements.currency.value.trim().toUpperCase(),
    });
    form.reset();
    form.elements.currency.value = 'USD';
    form.elements.reorderPoint.value = 5;
    await loadInventory();
    window.dispatchEvent(new CustomEvent('business-os:refresh'));
  } catch (err) { statusEl.textContent = err.message; }
};
