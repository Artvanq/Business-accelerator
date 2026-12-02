const $ = s => document.querySelector(s);
const dialog = $('#team-dialog');
const statusEl = $('#team-status');
const kpisEl = $('#team-kpis');
const listEl = $('#team-list');
const createForm = $('#team-create-form');
const saveButton = createForm.querySelector('button[type="submit"]');
const cancelButton = $('#team-cancel-edit');

let state = { statuses: {}, summary: null, members: [] };
let editing = null;

function editMember(member = null) {
  editing = member;
  createForm.reset();
  for (const field of createForm.querySelectorAll('[name]')) {
    if (member) field.value = member[field.name] ?? '';
  }
  saveButton.textContent = member ? 'Save' : '＋ Add';
  cancelButton.hidden = !member;
  if (member) createForm.elements.name.focus();
}
cancelButton.onclick = () => editMember();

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
  catch { return `${Math.round(amount)} ${currency}`; }
}

function renderTeam() {
  const s = state.summary || { total: 0, active: 0, totalWeeklyHours: 0, monthlyBurnByCurrency: {} };
  const burnStr = Object.entries(s.monthlyBurnByCurrency || {}).map(([c, v]) => money(v, c)).join(' · ') || '$0';
  kpisEl.innerHTML = '';
  for (const c of [
    { label: 'Active Members', val: `${s.active} / ${s.total}`, cls: '' },
    { label: 'Weekly Capacity', val: `${s.totalWeeklyHours} h/wk`, cls: 'up' },
    { label: 'Est. Monthly Payroll Burn', val: burnStr, cls: 'down' },
  ]) {
    const div = document.createElement('div');
    div.className = 'fin-kpi-card';
    div.innerHTML = `<small></small><strong class="${c.cls}"></strong>`;
    div.querySelector('small').textContent = c.label;
    div.querySelector('strong').textContent = c.val;
    kpisEl.append(div);
  }

  listEl.replaceChildren();
  if (!state.members.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No team members added yet.';
    listEl.append(p);
    return;
  }

  for (const m of state.members) {
    const row = document.createElement('div');
    row.className = 'fin-row';
    const left = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = `${m.name} — ${m.role}`;
    const sub = document.createElement('div');
    sub.className = 'fin-sub';
    sub.textContent = [
      m.department,
      m.email,
      `${m.weeklyHours}h/wk`,
      m.hourlyCost > 0 ? `${m.hourlyCost} ${m.currency}/h (~${money(m.monthlyEstCost, m.currency)}/mo)` : '',
    ].filter(Boolean).join(' · ');
    left.append(title, sub);

    const right = document.createElement('div');
    right.className = 'fin-actions';
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = state.statuses[m.status] || m.status;
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.textContent = 'Edit';
    edit.onclick = () => editMember(m);
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = '🗑';
    delBtn.onclick = async () => {
      try { await api('team/' + m.id, 'DELETE'); await loadTeam(); }
      catch (err) { statusEl.textContent = err.message; }
    };
    right.append(badge, edit, delBtn);
    row.append(left, right);
    listEl.append(row);
  }
}

async function loadTeam() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('team');
    renderTeam();
    statusEl.textContent = '';
  } catch (err) { statusEl.textContent = err.message; }
}

$('#open-team').onclick = async () => {
  dialog.showModal();
  await loadTeam();
};
$('#close-team').onclick = () => dialog.close();

createForm.onsubmit = async e => {
  e.preventDefault();
  saveButton.disabled = true;
  cancelButton.disabled = true;
  const member = editing;
  statusEl.textContent = 'Adding member…';
  try {
    await api(member ? 'team/' + member.id : 'team', member ? 'PUT' : 'POST', {
      name: createForm.elements.name.value.trim(),
      role: createForm.elements.role.value.trim(),
      department: createForm.elements.department.value.trim(),
      email: createForm.elements.email.value.trim(),
      status: createForm.elements.status.value,
      hourlyCost: Number(createForm.elements.hourlyCost.value || 0),
      weeklyHours: Number(createForm.elements.weeklyHours.value || 40),
      currency: createForm.elements.currency.value.trim().toUpperCase(),
    });
    if (editing === member) editMember();
    await loadTeam();
  } catch (err) { statusEl.textContent = err.message; }
  finally {
    saveButton.disabled = false;
    cancelButton.disabled = false;
  }
};
