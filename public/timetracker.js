const $ = s => document.querySelector(s);
const dialog = $('#time-dialog');
const statusEl = $('#time-status');
const kpisEl = $('#time-kpis');
const entriesEl = $('#time-entries-list');
const stripBtn = $('#btn-live-timer');
const stripLabel = $('#ls-timer-label');
const modalClock = $('#time-modal-clock');
const startForm = $('#timer-start-form');
const toggleBtn = $('#timer-toggle-btn');
const manualForm = $('#time-manual-form');
const billBtn = $('#bill-selected-time');

let timeState = { active: null, entries: [], summary: null };
let tickInterval = null;

async function api(path, method = 'GET', input) {
  const res = await fetch('/api/' + path, {
    method,
    ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function fmtDuration(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const r = String(s % 60).padStart(2, '0');
  return `${h}:${m}:${r}`;
}

function money(amount, currency = 'USD') {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).format(amount);
  } catch {
    return `${Number(amount || 0).toFixed(2)} ${currency}`;
  }
}

function updateClockUI() {
  const active = timeState.active;
  if (active) {
    const elapsed = (Date.now() - active.startedAt) / 1000;
    const str = fmtDuration(elapsed);
    stripLabel.textContent = str;
    modalClock.textContent = str;
    stripBtn.classList.add('running');
    toggleBtn.textContent = '⏹ Stop & Save';
    toggleBtn.classList.add('danger');
  } else {
    stripLabel.textContent = '00:00:00';
    modalClock.textContent = '00:00:00';
    stripBtn.classList.remove('running');
    toggleBtn.textContent = '▶ Start';
    toggleBtn.classList.remove('danger');
  }
}

function ensureTicker() {
  if (tickInterval) clearInterval(tickInterval);
  if (timeState.active) {
    tickInterval = setInterval(updateClockUI, 1000);
  }
  updateClockUI();
}

function renderTimeModal() {
  const s = timeState.summary || { totalHours: 0, billableHours: 0, unbilledCount: 0, unbilledByCurrency: {} };
  const unbilledStr = Object.entries(s.unbilledByCurrency || {}).map(([c, v]) => money(v, c)).join(' · ') || '$0';
  kpisEl.innerHTML = '';
  for (const c of [
    { label: 'Total Logged', val: `${s.totalHours} h`, cls: '' },
    { label: 'Billable Hours', val: `${s.billableHours} h`, cls: 'up' },
    { label: `Unbilled Value (${s.unbilledCount})`, val: unbilledStr, cls: s.unbilledCount ? 'up' : '' },
  ]) {
    const div = document.createElement('div');
    div.className = 'fin-kpi-card';
    div.innerHTML = `<small></small><strong class="${c.cls}"></strong>`;
    div.querySelector('small').textContent = c.label;
    div.querySelector('strong').textContent = c.val;
    kpisEl.append(div);
  }

  billBtn.disabled = !s.unbilledCount;

  entriesEl.replaceChildren();
  if (!timeState.entries.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No time sessions logged yet. Start the stopwatch above!';
    entriesEl.append(p);
    return;
  }

  for (const e of timeState.entries) {
    const row = document.createElement('div');
    row.className = 'fin-row';
    const left = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = e.description;
    const sub = document.createElement('div');
    sub.className = 'fin-sub';
    sub.textContent = [
      e.client,
      fmtDuration(e.durationSec),
      `${e.hours} h`,
      e.billable ? `${money(e.amount, e.currency)} (${e.hourlyRate}/h)` : 'Non-billable',
    ].filter(Boolean).join(' · ');
    left.append(title, sub);

    const right = document.createElement('div');
    right.className = 'fin-actions';
    if (e.billable) {
      const b = document.createElement('span');
      b.className = 'badge ' + (e.billed ? 'done' : 'review');
      b.textContent = e.billed ? 'Billed' : 'Unbilled';
      right.append(b);
    }
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = '🗑';
    delBtn.onclick = async () => {
      try {
        await api('time/' + e.id, 'DELETE');
        await loadTime();
      } catch (err) { statusEl.textContent = err.message; }
    };
    right.append(delBtn);

    row.append(left, right);
    entriesEl.append(row);
  }
}

async function loadTime() {
  try {
    timeState = await api('time');
    ensureTicker();
    if (dialog.open) renderTimeModal();
    if (timeState.active) {
      startForm.elements.description.value = timeState.active.description || '';
      startForm.elements.client.value = timeState.active.client || '';
      startForm.elements.hourlyRate.value = timeState.active.hourlyRate ?? 75;
      startForm.elements.currency.value = timeState.active.currency || 'USD';
      startForm.elements.billable.checked = timeState.active.billable !== false;
    }
  } catch (err) {
    statusEl.textContent = err.message;
  }
}

$('#open-time').onclick = async () => {
  dialog.showModal();
  statusEl.textContent = '';
  await loadTime();
};
$('#close-time').onclick = () => dialog.close();

stripBtn.onclick = async () => {
  if (timeState.active) {
    dialog.showModal();
    await loadTime();
  } else {
    dialog.showModal();
    await loadTime();
    startForm.elements.description.focus();
  }
};

startForm.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = '';
  try {
    if (timeState.active) {
      await api('time/stop', 'POST', {
        description: startForm.elements.description.value.trim(),
        client: startForm.elements.client.value.trim(),
      });
      startForm.elements.description.value = '';
    } else {
      await api('time/start', 'POST', {
        description: startForm.elements.description.value.trim(),
        client: startForm.elements.client.value.trim(),
        hourlyRate: Number(startForm.elements.hourlyRate.value || 0),
        currency: startForm.elements.currency.value.trim().toUpperCase(),
        billable: startForm.elements.billable.checked,
      });
    }
    await loadTime();
    window.dispatchEvent(new CustomEvent('business-os:refresh'));
  } catch (err) {
    statusEl.textContent = err.message;
  }
};

manualForm.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = '';
  try {
    await api('time/manual', 'POST', {
      description: manualForm.elements.description.value.trim(),
      client: manualForm.elements.client.value.trim(),
      minutes: Number(manualForm.elements.minutes.value),
      hourlyRate: Number(manualForm.elements.hourlyRate.value || 0),
      currency: manualForm.elements.currency.value.trim().toUpperCase(),
      billable: manualForm.elements.billable.checked,
    });
    manualForm.elements.description.value = '';
    manualForm.elements.minutes.value = '';
    await loadTime();
    window.dispatchEvent(new CustomEvent('business-os:refresh'));
  } catch (err) {
    statusEl.textContent = err.message;
  }
};

const billForm = $('#time-bill-form');
let billingEntries = [];

function closeBillForm() {
  billForm.hidden = true;
  billBtn.setAttribute('aria-expanded', 'false');
  billingEntries = [];
}
$('#time-bill-cancel').onclick = () => { closeBillForm(); billBtn.focus(); };
dialog.addEventListener('close', closeBillForm);

billBtn.onclick = () => {
  if (!billForm.hidden) return billForm.elements.client.focus();
  const unbilled = timeState.entries.filter(e => e.billable && !e.billed && e.amount > 0);
  if (!unbilled.length) return;
  const first = unbilled[0];
  const currency = first.currency || 'USD';
  billingEntries = unbilled.filter(e =>
    (e.client || '') === (first.client || '') && (e.currency || 'USD') === currency && e.dealId === first.dealId
  ).slice(0, 50);
  billForm.elements.client.value = first.client || '';
  $('#time-bill-context').textContent = `${window.bizNavT('timeBillEntries')} ${billingEntries.length} · ${currency}`;
  billForm.hidden = false;
  billBtn.setAttribute('aria-expanded', 'true');
  billForm.elements.client.focus();
};

billForm.onsubmit = async event => {
  event.preventDefault();
  const client = billForm.elements.client.value.trim();
  if (!client || !billingEntries.length) return;
  const submit = billForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  statusEl.textContent = 'Creating invoice…';
  try {
    const res = await api('time/bill', 'POST', { ids: billingEntries.map(e => e.id), client });
    closeBillForm();
    statusEl.textContent = `Created draft invoice ${res.invoice.number} (${res.billedCount} entries billed).`;
    await loadTime();
    window.dispatchEvent(new CustomEvent('business-os:refresh'));
  } catch (err) {
    statusEl.textContent = err.message;
  } finally { submit.disabled = false; }
};

// Initialize live stopwatch state on page load
loadTime();
