const $ = s => document.querySelector(s);
const dialog = $('#okrs-dialog');
const statusEl = $('#okrs-status');
const listEl = $('#okrs-list');
const form = $('#okr-form');
const t = key => window.bizNavT(key);

function currentQuarter(now = new Date()) {
  return `${now.getFullYear()}-Q${Math.floor(now.getMonth() / 3) + 1}`;
}

let state = { objectives: [] };

async function api(path, method = 'GET', input) {
  const res = await fetch('/api/' + path, {
    method,
    ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function renderOkrs() {
  listEl.replaceChildren();
  if (!state.objectives.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No OKRs defined yet. Add a quarterly Objective with Key Results above!';
    listEl.append(p);
    return;
  }

  for (const obj of state.objectives) {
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
    title.textContent = `[${obj.quarter}] ${obj.title}`;
    const sub = document.createElement('div');
    sub.className = 'fin-sub';
    sub.textContent = `Owner: ${obj.owner} · Progress: ${obj.progressPct}%`;
    left.append(title, sub);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = '🗑';
    delBtn.onclick = async () => {
      try { await api('okrs/' + obj.id, 'DELETE'); await loadOkrs(); }
      catch (err) { statusEl.textContent = err.message; }
    };
    head.append(left, delBtn);

    const bar = document.createElement('div');
    bar.className = 'pipe-bar-track';
    bar.style.margin = '8px 0 10px';
    bar.innerHTML = `<div class="pipe-bar-fill" style="width:${obj.progressPct}%"></div>`;

    const krsWrap = document.createElement('div');
    krsWrap.style.display = 'flex';
    krsWrap.style.flexDirection = 'column';
    krsWrap.style.gap = '6px';
    for (const kr of (obj.keyResults || [])) {
      const krRow = document.createElement('div');
      krRow.className = 'fin-row';
      krRow.style.padding = '6px 10px';
      const krTitle = document.createElement('span');
      krTitle.textContent = `${kr.title} (${kr.current} / ${kr.target} ${kr.unit})`;
      const updBtn = document.createElement('button');
      updBtn.type = 'button';
      updBtn.textContent = 'Update';
      updBtn.setAttribute('aria-expanded', 'false');
      const progressForm = document.createElement('form');
      progressForm.className = 'okr-progress-form';
      progressForm.hidden = true;
      const label = document.createElement('label');
      label.textContent = t('okrValue');
      const value = document.createElement('input');
      value.type = 'number';
      value.step = 'any';
      value.required = true;
      value.value = kr.current;
      label.append(value);
      const save = document.createElement('button');
      save.type = 'submit';
      save.textContent = 'Save';
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.textContent = t('cancelAction');
      function showEditor(open) {
        progressForm.hidden = !open;
        updBtn.setAttribute('aria-expanded', String(open));
        if (open) value.focus();
        else updBtn.focus();
      }
      updBtn.onclick = () => showEditor(progressForm.hidden);
      cancel.onclick = () => { value.value = kr.current; showEditor(false); };
      progressForm.onsubmit = async event => {
        event.preventDefault();
        save.disabled = true;
        try {
          await api(`okrs/${obj.id}/kr/${kr.id}`, 'POST', { current: value.valueAsNumber });
          await loadOkrs();
        } catch (err) { statusEl.textContent = err.message; }
        finally { save.disabled = false; }
      };
      progressForm.append(label, save, cancel);
      krRow.append(krTitle, updBtn);
      krsWrap.append(krRow, progressForm);
    }

    card.append(head, bar, krsWrap);
    listEl.append(card);
  }
}

async function loadOkrs() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('okrs');
    renderOkrs();
    statusEl.textContent = '';
  } catch (err) { statusEl.textContent = err.message; }
}

$('#open-okrs').onclick = async () => {
  if (!form.elements.quarter.value) form.elements.quarter.value = currentQuarter();
  dialog.showModal();
  await loadOkrs();
};
$('#close-okrs').onclick = () => dialog.close();

form.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Saving OKR…';
  try {
    await api('okrs', 'POST', {
      title: form.elements.title.value.trim(),
      quarter: form.elements.quarter.value.trim(),
      owner: form.elements.owner.value.trim(),
      keyResults: form.elements.keyResults.value,
    });
    form.reset();
    form.elements.quarter.value = currentQuarter();
    await loadOkrs();
  } catch (err) { statusEl.textContent = err.message; }
};
