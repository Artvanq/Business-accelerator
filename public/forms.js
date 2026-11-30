const $ = s => document.querySelector(s);
const dialog = $('#forms-dialog');
const statusEl = $('#forms-status');
const listEl = $('#forms-list');
const subsEl = $('#forms-submissions');
const createForm = $('#lead-form-create');

let state = { forms: [], submissions: [] };

async function api(path, method = 'GET', input) {
  const res = await fetch('/api/' + path, {
    method,
    ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function renderForms() {
  listEl.replaceChildren();
  if (!state.forms.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No lead capture forms yet. Create one above to get a shareable public intake link that feeds directly into your CRM!';
    listEl.append(p);
  } else {
    for (const f of state.forms) {
      const row = document.createElement('div');
      row.className = 'fin-row';
      const url = `${location.origin}/form/${f.slug}`;
      const left = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = f.title;
      const sub = document.createElement('div');
      sub.className = 'fin-sub';
      sub.textContent = `/form/${f.slug} · Submissions: ${f.submissionsCount || 0} · CRM Stage: ${f.defaultStage}`;
      left.append(title, sub);

      const right = document.createElement('div');
      right.className = 'fin-actions';

      const openLink = document.createElement('a');
      openLink.href = `/form/${f.slug}`;
      openLink.target = '_blank';
      openLink.rel = 'noopener';
      openLink.className = 'btn-export';
      openLink.textContent = '🌐 Open Form';
      right.append(openLink);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.textContent = '📋 Copy URL';
      copyBtn.onclick = async () => {
        try { await navigator.clipboard.writeText(url); window.showToast?.('Lead form URL copied!'); }
        catch { prompt('Lead form URL:', url); }
      };
      right.append(copyBtn);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.textContent = '🗑';
      delBtn.onclick = async () => {
        try { await api('forms/' + f.id, 'DELETE'); await loadForms(); }
        catch (err) { statusEl.textContent = err.message; }
      };
      right.append(delBtn);

      row.append(left, right);
      listEl.append(row);
    }
  }

  subsEl.replaceChildren();
  if (!state.submissions.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'No submissions received yet.';
    subsEl.append(li);
  } else {
    for (const s of state.submissions) {
      const li = document.createElement('li');
      li.textContent = `${new Date(s.at).toLocaleString()} · ${s.formTitle}: ${s.name}${s.company ? ' (' + s.company + ')' : ''} <${s.email}>${s.budget ? ' · Budget ' + s.budget : ''}`;
      subsEl.append(li);
    }
  }
}

async function loadForms() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('forms');
    renderForms();
    statusEl.textContent = '';
  } catch (err) {
    statusEl.textContent = err.message;
  }
}

$('#open-forms').onclick = async () => {
  dialog.showModal();
  await loadForms();
};
$('#close-forms').onclick = () => dialog.close();

createForm.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Creating form…';
  try {
    await api('forms', 'POST', {
      title: createForm.elements.title.value.trim(),
      slug: createForm.elements.slug.value.trim(),
      description: createForm.elements.description.value.trim(),
      defaultStage: createForm.elements.defaultStage.value,
      defaultCurrency: createForm.elements.defaultCurrency.value.trim().toUpperCase(),
    });
    createForm.reset();
    createForm.elements.defaultCurrency.value = 'USD';
    await loadForms();
  } catch (err) {
    statusEl.textContent = err.message;
  }
};
