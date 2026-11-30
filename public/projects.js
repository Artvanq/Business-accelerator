const $ = s => document.querySelector(s);
const dialog = $('#projects-dialog');
const statusEl = $('#projects-status');
const listEl = $('#projects-list');
const createForm = $('#project-create-form');

let state = { statuses: {}, projects: [] };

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

function renderProjects() {
  listEl.replaceChildren();
  if (!state.projects.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No delivery projects yet. Create one above with milestones & budget tracking!';
    listEl.append(p);
    return;
  }

  for (const p of state.projects) {
    const card = document.createElement('div');
    card.className = 'analytics-panel';
    card.style.marginBottom = '10px';

    const head = document.createElement('div');
    head.className = 'fin-row';
    head.style.border = '0';
    head.style.padding = '0';
    head.style.background = 'transparent';

    const left = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = p.client ? `${p.name} · ${p.client}` : p.name;
    const sub = document.createElement('div');
    sub.className = 'fin-sub';
    sub.textContent = [
      `Progress: ${p.progressPct}% (${p.doneMilestones}/${p.totalMilestones} milestones)`,
      p.budget > 0 ? `Budget: ${money(p.spent, p.currency)} / ${money(p.budget, p.currency)} (${p.budgetUsedPct}%)` : '',
      p.dueDate ? `Due: ${p.dueDate}` : '',
    ].filter(Boolean).join(' · ');
    left.append(title, sub);

    const right = document.createElement('div');
    right.className = 'fin-actions';

    const stSel = document.createElement('select');
    for (const [k, v] of Object.entries(state.statuses)) {
      stSel.add(new Option(v, k, false, k === p.status));
    }
    stSel.onchange = async () => {
      try { await api(`projects/${p.id}/status`, 'POST', { status: stSel.value }); await loadProjects(); }
      catch (err) { statusEl.textContent = err.message; }
    };
    right.append(stSel);

    const addMsBtn = document.createElement('button');
    addMsBtn.type = 'button';
    addMsBtn.textContent = '＋ Milestone';
    addMsBtn.onclick = async () => {
      const titleVal = prompt('New milestone title:');
      if (!titleVal) return;
      try { await api(`projects/${p.id}/milestones`, 'POST', { title: titleVal }); await loadProjects(); }
      catch (err) { statusEl.textContent = err.message; }
    };
    right.append(addMsBtn);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = '🗑';
    delBtn.onclick = async () => {
      if (!confirm(`Delete project "${p.name}"?`)) return;
      try { await api('projects/' + p.id, 'DELETE'); await loadProjects(); }
      catch (err) { statusEl.textContent = err.message; }
    };
    right.append(delBtn);

    head.append(left, right);

    const bar = document.createElement('div');
    bar.className = 'pipe-bar-track';
    bar.style.margin = '10px 0';
    bar.innerHTML = `<div class="pipe-bar-fill" style="width:${p.progressPct}%"></div>`;

    const msWrap = document.createElement('div');
    msWrap.style.display = 'flex';
    msWrap.style.flexWrap = 'wrap';
    msWrap.style.gap = '6px';
    for (const m of (p.milestones || [])) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'tpl-chip';
      chip.textContent = (m.done ? '☑ ' : '☐ ') + m.title;
      if (m.done) chip.style.opacity = '0.65';
      chip.onclick = async () => {
        try { await api(`projects/${p.id}/milestones/${m.id}/toggle`, 'POST', {}); await loadProjects(); }
        catch (err) { statusEl.textContent = err.message; }
      };
      msWrap.append(chip);
    }

    card.append(head, bar, msWrap);
    listEl.append(card);
  }
}

async function loadProjects() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('projects');
    renderProjects();
    statusEl.textContent = '';
  } catch (err) { statusEl.textContent = err.message; }
}

$('#open-projects').onclick = async () => {
  dialog.showModal();
  await loadProjects();
};
$('#close-projects').onclick = () => dialog.close();

createForm.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Creating project…';
  try {
    await api('projects', 'POST', {
      name: createForm.elements.name.value.trim(),
      client: createForm.elements.client.value.trim(),
      budget: Number(createForm.elements.budget.value || 0),
      spent: Number(createForm.elements.spent.value || 0),
      currency: createForm.elements.currency.value.trim().toUpperCase(),
      dueDate: createForm.elements.dueDate.value,
      milestones: createForm.elements.milestones.value,
    });
    createForm.reset();
    createForm.elements.currency.value = 'USD';
    await loadProjects();
  } catch (err) { statusEl.textContent = err.message; }
};
