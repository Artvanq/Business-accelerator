const $ = s => document.querySelector(s);
const dialog = $('#projects-dialog');
const statusEl = $('#projects-status');
const listEl = $('#projects-list');
const createForm = $('#project-create-form');
const createToggle = $('#project-create-toggle');
const t = key => window.bizNavT(key);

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
  try { return new Intl.NumberFormat(document.documentElement.lang, { style: 'currency', currency }).format(amount); }
  catch { return `${Math.round(amount)} ${currency}`; }
}

function renderProjects() {
  listEl.replaceChildren();
  if (!state.projects.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = t('projectEmpty');
    listEl.append(p);
    return;
  }

  for (const p of state.projects) {
    const card = document.createElement('div');
    card.className = 'project-card';

    const head = document.createElement('div');
    head.className = 'project-card-header';

    const left = document.createElement('div');
    const title = document.createElement('h3');
    title.textContent = p.name;
    const sub = document.createElement('div');
    sub.className = 'fin-sub';
    const due = p.dueDate ? Date.parse(p.dueDate) : NaN;
    sub.textContent = [
      p.client,
      p.budget > 0 ? `${t('projectBudget')} ${money(p.spent, p.currency)} / ${money(p.budget, p.currency)}` : '',
      Number.isFinite(due) ? `${t('projectDue')} ${new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: 'medium', timeZone: 'UTC' }).format(due)}` : '',
    ].filter(Boolean).join(' · ');
    left.append(title, sub);

    const right = document.createElement('div');
    right.className = 'fin-actions';

    const stSel = document.createElement('select');
    stSel.setAttribute('aria-label', t('projectStatus'));
    for (const [k, v] of Object.entries(state.statuses)) {
      stSel.add(new Option(v, k, false, k === p.status));
    }
    stSel.onchange = async () => {
      stSel.disabled = true;
      try { await api(`projects/${p.id}/status`, 'POST', { status: stSel.value }); await loadProjects(); }
      catch (err) { stSel.value = p.status; statusEl.textContent = err.message; }
      finally { stSel.disabled = false; }
    };
    right.append(stSel);

    const addMsBtn = document.createElement('button');
    addMsBtn.type = 'button';
    addMsBtn.textContent = '＋ Milestone';
    addMsBtn.setAttribute('aria-expanded', 'false');
    const stageForm = document.createElement('form');
    stageForm.className = 'project-stage-form';
    stageForm.hidden = true;
    const stageTitle = document.createElement('input');
    stageTitle.placeholder = t('projectStageTitle');
    stageTitle.setAttribute('aria-label', t('projectStageTitle'));
    stageTitle.maxLength = 160;
    stageTitle.required = true;
    const stageSave = document.createElement('button');
    stageSave.type = 'submit';
    stageSave.textContent = 'Save';
    stageForm.append(stageTitle, stageSave);
    addMsBtn.onclick = () => {
      stageForm.hidden = !stageForm.hidden;
      addMsBtn.setAttribute('aria-expanded', String(!stageForm.hidden));
      if (!stageForm.hidden) stageTitle.focus();
    };
    stageForm.onsubmit = async event => {
      event.preventDefault();
      const titleVal = stageTitle.value.trim();
      if (!titleVal) return;
      stageSave.disabled = true;
      try { await api(`projects/${p.id}/milestones`, 'POST', { title: titleVal }); await loadProjects(); }
      catch (err) { statusEl.textContent = err.message; }
      finally { stageSave.disabled = false; }
    };
    right.append(addMsBtn);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = '🗑';
    delBtn.setAttribute('aria-label', t('projectDelete'));
    delBtn.onclick = async () => {
      if (!confirm(`Delete project "${p.name}"?`)) return;
      try { await api('projects/' + p.id, 'DELETE'); await loadProjects(); }
      catch (err) { statusEl.textContent = err.message; }
    };
    right.append(delBtn);

    head.append(left, right);

    const progress = document.createElement('div');
    progress.className = 'project-progress';
    const progressText = document.createElement('span');
    progressText.textContent = `${t('projectProgress')} ${p.doneMilestones}/${p.totalMilestones}`;
    const bar = document.createElement('progress');
    bar.max = 100;
    bar.value = p.progressPct;
    bar.setAttribute('aria-label', progressText.textContent);
    progress.append(progressText, bar);

    const msWrap = document.createElement('div');
    msWrap.className = 'project-milestones';
    for (const m of (p.milestones || [])) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'tpl-chip';
      chip.textContent = (m.done ? '☑ ' : '☐ ') + m.title;
      chip.setAttribute('aria-pressed', String(m.done));
      chip.onclick = async () => {
        chip.disabled = true;
        try { await api(`projects/${p.id}/milestones/${m.id}/toggle`, 'POST', {}); await loadProjects(); }
        catch (err) { statusEl.textContent = err.message; }
        finally { chip.disabled = false; }
      };
      msWrap.append(chip);
    }

    card.append(head, progress, msWrap, stageForm);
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
window.addEventListener('biz:lang', () => { if (dialog.open) renderProjects(); });

function showCreate(visible) {
  createForm.hidden = !visible;
  createToggle.setAttribute('aria-expanded', String(visible));
  if (visible) createForm.elements.name.focus();
  else createToggle.focus();
}
createToggle.onclick = () => showCreate(createForm.hidden);
$('#project-create-cancel').onclick = () => showCreate(false);

createForm.onsubmit = async e => {
  e.preventDefault();
  const submit = createForm.querySelector('button[type="submit"]');
  submit.disabled = true;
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
    showCreate(false);
    await loadProjects();
  } catch (err) { statusEl.textContent = err.message; }
  finally { submit.disabled = false; }
};
