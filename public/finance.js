const $ = s => document.querySelector(s);
const dialog = $('#finance-dialog');
const statusEl = $('#finance-status');
const periodSel = $('#finance-period');
const kpisEl = $('#finance-kpis');
const invListEl = $('#invoices-list');
const invoiceFilter = $('#invoice-status-filter');
const invForm = $('#invoice-form');
const invItemsRows = $('#invoice-items-rows');
const txForm = $('#tx-form');
const txListEl = $('#tx-list');
const txCatSel = $('#tx-category');
const t = key => window.bizNavT(key);

let state = { summary: null, statuses: {}, categories: { income: [], expense: [] }, invoices: [], transactions: [] };
let editingInvoice = null;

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
  try {
    return new Intl.NumberFormat(document.documentElement.lang, { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${Number(amount || 0).toFixed(2)} ${currency}`;
  }
}

function fmtCurrencyMap(map, fallback = '$0') {
  const entries = Object.entries(map || {});
  if (!entries.length) return fallback;
  return entries.map(([cur, val]) => money(val, cur)).join(' · ');
}

function populateTxCategories() {
  const type = txForm.elements.type.value;
  const list = state.categories[type] || [];
  txCatSel.replaceChildren(...list.map(cat => new Option(cat, cat)));
}

function renderKpis() {
  const s = state.summary;
  if (!s) return;
  const curEntries = Object.entries(s.byCurrency || {});
  const primary = curEntries[0]?.[0] || 'USD';
  const bucket = curEntries[0]?.[1] || { income: 0, expense: 0, net: 0, margin: 0 };

  const revText = curEntries.length > 1
    ? curEntries.map(([c, b]) => money(b.income, c)).join(' · ')
    : money(bucket.income, primary);
  const expText = curEntries.length > 1
    ? curEntries.map(([c, b]) => money(b.expense, c)).join(' · ')
    : money(bucket.expense, primary);
  const netText = curEntries.length > 1
    ? curEntries.map(([c, b]) => money(b.net, c)).join(' · ')
    : money(bucket.net, primary);

  kpisEl.innerHTML = '';
  const cards = [
    { label: 'Revenue', val: revText, cls: 'up' },
    { label: 'Expenses', val: expText, cls: 'down' },
    { label: `Net Profit (${bucket.margin}%)`, val: netText, cls: bucket.net >= 0 ? 'up' : 'down' },
    { label: `Unpaid Invoices (${s.unpaidCount}${s.overdueCount ? ` · ${s.overdueCount} overdue` : ''})`, val: fmtCurrencyMap(s.unpaidByCurrency), cls: s.overdueCount ? 'down' : '' },
  ];
  for (const c of cards) {
    const div = document.createElement('div');
    div.className = 'fin-kpi-card';
    div.innerHTML = `<small></small><strong class="${c.cls}"></strong>`;
    div.querySelector('small').textContent = c.label;
    div.querySelector('strong').textContent = c.val;
    kpisEl.append(div);
  }
}

function renderInvoices() {
  invListEl.replaceChildren();
  const invoices = invoiceFilter.value
    ? state.invoices.filter(invoice => invoice.effectiveStatus === invoiceFilter.value)
    : state.invoices;
  if (!invoices.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = invoiceFilter.value ? t('invoiceNoOverdue') : 'No invoices yet. Create your first invoice or generate one from a CRM deal.';
    invListEl.append(p);
    return;
  }
  for (const inv of invoices) {
    const row = document.createElement('div');
    row.className = 'fin-row';
    const left = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = `${inv.number} · ${inv.client}`;
    const sub = document.createElement('div');
    sub.className = 'fin-sub';
    sub.textContent = [money(inv.total, inv.currency), inv.dueDate ? `Due ${inv.dueDate}` : '', `${inv.items.length} item(s)`].filter(Boolean).join(' · ');
    left.append(title, sub);

    const right = document.createElement('div');
    right.className = 'fin-actions';
    const badge = document.createElement('span');
    badge.className = 'badge fin-' + (inv.effectiveStatus || inv.status);
    badge.textContent = state.statuses[inv.effectiveStatus || inv.status] || inv.status;
    right.append(badge);

    if (inv.effectiveStatus !== 'paid' && inv.effectiveStatus !== 'cancelled') {
      const paidBtn = document.createElement('button');
      paidBtn.type = 'button';
      paidBtn.textContent = '✓ Mark Paid';
      paidBtn.onclick = async () => {
        try {
          await api('finance/invoices/' + inv.id, 'PUT', { ...inv, status: 'paid' });
          await loadFinance();
          window.dispatchEvent(new CustomEvent('business-os:refresh'));
        } catch (e) { statusEl.textContent = e.message; }
      };
      right.append(paidBtn);
    }

    const printLink = document.createElement('a');
    printLink.href = `/api/finance/invoices/${inv.id}/print`;
    printLink.target = '_blank';
    printLink.rel = 'noopener';
    printLink.className = 'btn-export';
    printLink.textContent = '🖨️ Print';
    right.append(printLink);

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.textContent = 'Edit';
    editBtn.onclick = () => openInvoiceForm(inv);
    right.append(editBtn);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = '🗑';
    delBtn.title = 'Delete invoice';
    delBtn.onclick = async () => {
      if (!confirm(`Delete invoice ${inv.number}?`)) return;
      try {
        await api('finance/invoices/' + inv.id, 'DELETE');
        await loadFinance();
        window.dispatchEvent(new CustomEvent('business-os:refresh'));
      } catch (e) { statusEl.textContent = e.message; }
    };
    right.append(delBtn);

    row.append(left, right);
    invListEl.append(row);
  }
}

function renderTransactions() {
  txListEl.replaceChildren();
  if (!state.transactions.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No cash flow transactions yet.';
    txListEl.append(p);
    return;
  }
  for (const tx of state.transactions) {
    const row = document.createElement('div');
    row.className = 'fin-row';
    const left = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = tx.description;
    const sub = document.createElement('div');
    sub.className = 'fin-sub';
    sub.textContent = [tx.date, tx.category, tx.notes].filter(Boolean).join(' · ');
    left.append(title, sub);

    const right = document.createElement('div');
    right.className = 'fin-actions';
    const amt = document.createElement('strong');
    amt.className = tx.type === 'income' ? 'up' : 'down';
    amt.textContent = (tx.type === 'income' ? '+' : '-') + money(tx.amount, tx.currency);
    right.append(amt);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = '🗑';
    delBtn.onclick = async () => {
      try {
        await api('finance/transactions/' + tx.id, 'DELETE');
        await loadFinance();
        window.dispatchEvent(new CustomEvent('business-os:refresh'));
      } catch (e) { statusEl.textContent = e.message; }
    };
    right.append(delBtn);

    row.append(left, right);
    txListEl.append(row);
  }
}

function updateInvoiceTotal() {
  const cents = [...invItemsRows.children].reduce((sum, row) => {
    const qty = row.querySelector('.li-qty').valueAsNumber || 0;
    const price = row.querySelector('.li-price').valueAsNumber || 0;
    return sum + Math.round(qty * price * 100);
  }, 0);
  const tax = invForm.elements.taxRate.valueAsNumber || 0;
  const currency = invForm.elements.currency.value.trim().toUpperCase();
  $('#invoice-total').value = money((cents + Math.round(cents * (tax / 100))) / 100, currency);
  const rows = [...invItemsRows.children];
  for (const row of rows) row.querySelector('.li-del').disabled = rows.length === 1;
}

function addLineItemRow(item = { description: '', qty: 1, unitPrice: 0 }) {
  const row = document.createElement('div');
  row.className = 'line-item-row';
  row.innerHTML = `
    <label class="li-description"><span></span><input class="li-desc" maxlength="200" required></label>
    <label><span></span><input class="li-qty" type="number" min="0.01" step="any" required></label>
    <label><span></span><input class="li-price" type="number" min="0" step="any" required></label>
    <button type="button" class="li-del">×</button>
  `;
  for (const [index, key] of ['invoiceItem', 'invoiceQty', 'invoicePrice'].entries()) {
    row.querySelectorAll('label span')[index].textContent = t(key);
  }
  row.querySelector('.li-desc').value = item.description ?? '';
  row.querySelector('.li-qty').value = item.qty ?? 1;
  row.querySelector('.li-price').value = item.unitPrice ?? 0;
  const remove = row.querySelector('.li-del');
  remove.title = t('invoiceRemove');
  remove.setAttribute('aria-label', remove.title);
  remove.onclick = () => {
    row.remove();
    updateInvoiceTotal();
  };
  invItemsRows.append(row);
  updateInvoiceTotal();
  return row;
}

function openInvoiceForm(inv = null, preset = null) {
  editingInvoice = inv;
  invForm.reset();
  invItemsRows.replaceChildren();
  const src = inv || preset || {};
  $('#invoice-form-title').textContent = inv ? `Edit ${inv.number}` : 'New Invoice';
  invForm.elements.client.value = src.client || '';
  invForm.elements.clientEmail.value = src.clientEmail || src.email || '';
  invForm.elements.status.value = src.status || 'draft';
  invForm.elements.currency.value = src.currency || 'USD';
  invForm.elements.taxRate.value = src.taxRate ?? 0;
  invForm.elements.dueDate.value = src.dueDate || new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10);
  invForm.elements.dealId.value = src.dealId || '';
  invForm.elements.notes.value = src.notes || '';
  const items = Array.isArray(src.items) && src.items.length
    ? src.items
    : [{ description: src.title || 'Consulting & Services', qty: 1, unitPrice: src.amount ?? 0 }];
  items.forEach(addLineItemRow);
  invListEl.hidden = true;
  invForm.hidden = false;
  statusEl.textContent = '';
}

function closeInvoiceForm() {
  invForm.hidden = true;
  invListEl.hidden = false;
}

async function loadFinance() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('finance/summary?days=' + encodeURIComponent(periodSel.value));
    populateTxCategories();
    renderKpis();
    renderInvoices();
    renderTransactions();
    statusEl.textContent = '';
  } catch (e) {
    statusEl.textContent = e.message;
  }
}

function switchTab(tab) {
  dialog.querySelectorAll('[data-fin-tab]').forEach(btn => btn.classList.toggle('active', btn.dataset.finTab === tab));
  $('#fin-tab-invoices').hidden = tab !== 'invoices';
  $('#fin-tab-ledger').hidden = tab !== 'ledger';
}

dialog.querySelectorAll('[data-fin-tab]').forEach(btn => {
  btn.onclick = () => switchTab(btn.dataset.finTab);
});

async function openFinance(invoiceId) {
  dialog.showModal();
  closeInvoiceForm();
  switchTab('invoices');
  txForm.elements.date.value = new Date().toISOString().slice(0, 10);
  await loadFinance();
  if (!invoiceId || !dialog.open) return;
  const invoice = state.invoices.find(item => item.id === invoiceId);
  if (invoice) openInvoiceForm(invoice);
}
$('#open-finance').onclick = () => openFinance();
document.addEventListener('overview:invoice', event => void openFinance(event.detail));
invoiceFilter.onchange = renderInvoices;
$('#close-finance').onclick = () => dialog.close();
periodSel.onchange = () => loadFinance();
$('#new-invoice').onclick = () => openInvoiceForm(null);
$('#add-invoice-item').onclick = () => addLineItemRow().querySelector('.li-desc').focus();
invForm.addEventListener('input', updateInvoiceTotal);
$('#cancel-invoice-form').onclick = closeInvoiceForm;
txForm.elements.type.onchange = populateTxCategories;

invForm.onsubmit = async e => {
  e.preventDefault();
  const submit = invForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  statusEl.textContent = 'Saving…';
  try {
    const items = [...invItemsRows.querySelectorAll('.line-item-row')].map(r => ({
      description: r.querySelector('.li-desc').value.trim(),
      qty: Number(r.querySelector('.li-qty').value),
      unitPrice: Number(r.querySelector('.li-price').value),
    }));
    const payload = {
      client: invForm.elements.client.value.trim(),
      clientEmail: invForm.elements.clientEmail.value.trim(),
      status: invForm.elements.status.value,
      currency: invForm.elements.currency.value.trim().toUpperCase(),
      taxRate: Number(invForm.elements.taxRate.value || 0),
      dueDate: invForm.elements.dueDate.value,
      dealId: invForm.elements.dealId.value || undefined,
      notes: invForm.elements.notes.value.trim(),
      items,
    };
    if (editingInvoice) {
      await api('finance/invoices/' + editingInvoice.id, 'PUT', payload);
    } else {
      await api('finance/invoices', 'POST', payload);
    }
    closeInvoiceForm();
    await loadFinance();
    window.dispatchEvent(new CustomEvent('business-os:refresh'));
  } catch (err) {
    statusEl.textContent = err.message;
  } finally {
    submit.disabled = false;
  }
};

txForm.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Saving transaction…';
  try {
    await api('finance/transactions', 'POST', {
      type: txForm.elements.type.value,
      category: txForm.elements.category.value,
      description: txForm.elements.description.value.trim(),
      amount: Number(txForm.elements.amount.value),
      currency: txForm.elements.currency.value.trim().toUpperCase(),
      date: txForm.elements.date.value,
    });
    txForm.elements.description.value = '';
    txForm.elements.amount.value = '';
    await loadFinance();
    window.dispatchEvent(new CustomEvent('business-os:refresh'));
  } catch (err) {
    statusEl.textContent = err.message;
  }
};

// Expose helper for CRM Deal -> Create Invoice 1-click flow
window.openInvoiceFromDeal = async deal => {
  if (!dialog.open) dialog.showModal();
  switchTab('invoices');
  await loadFinance();
  openInvoiceForm(null, {
    client: deal.client,
    email: deal.email,
    currency: deal.currency || 'USD',
    dealId: deal.id,
    title: deal.title,
    amount: deal.amount ?? 0,
  });
};
