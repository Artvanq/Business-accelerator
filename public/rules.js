const $ = s => document.querySelector(s);
const dialog = $('#rules-dialog');
const statusEl = $('#rules-status');
const recipesBar = $('#rules-recipes');
const listEl = $('#rules-list');
const logsEl = $('#rules-logs');
const form = $('#rule-form');

let state = { triggers: {}, actions: {}, recipes: [], rules: [], logs: [] };

async function api(path, method = 'GET', input) {
  const res = await fetch('/api/' + path, {
    method,
    ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function renderRules() {
  recipesBar.replaceChildren();
  const label = document.createElement('small');
  label.textContent = '1-Click Recipes: ';
  recipesBar.append(label);
  for (const r of state.recipes) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tpl-chip';
    b.textContent = '⚡ ' + r.name;
    b.onclick = async () => {
      try {
        await api('rules', 'POST', { ...r, enabled: true });
        await loadRules();
        window.showToast?.('Automation rule enabled!');
      } catch (err) { statusEl.textContent = err.message; }
    };
    recipesBar.append(b);
  }

  listEl.replaceChildren();
  if (!state.rules.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No automation rules active yet. Pick a 1-click recipe above or build a custom If → Then rule!';
    listEl.append(p);
  } else {
    for (const rule of state.rules) {
      const row = document.createElement('div');
      row.className = 'fin-row';
      const left = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = rule.name;
      const sub = document.createElement('div');
      sub.className = 'fin-sub';
      sub.textContent = `IF ${state.triggers[rule.trigger] || rule.trigger} → THEN ${state.actions[rule.action] || rule.action} · Runs: ${rule.runs || 0}`;
      left.append(title, sub);

      const right = document.createElement('div');
      right.className = 'fin-actions';

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = rule.enabled ? 'primary' : '';
      toggleBtn.textContent = rule.enabled ? '● Active' : '○ Paused';
      toggleBtn.onclick = async () => {
        try {
          await api(`rules/${rule.id}/toggle`, 'POST', {});
          await loadRules();
        } catch (err) { statusEl.textContent = err.message; }
      };
      right.append(toggleBtn);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.textContent = '🗑';
      delBtn.onclick = async () => {
        try {
          await api('rules/' + rule.id, 'DELETE');
          await loadRules();
        } catch (err) { statusEl.textContent = err.message; }
      };
      right.append(delBtn);

      row.append(left, right);
      listEl.append(row);
    }
  }

  logsEl.replaceChildren();
  if (!state.logs.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'No rule executions yet.';
    logsEl.append(li);
  } else {
    for (const log of state.logs) {
      const li = document.createElement('li');
      li.textContent = `${new Date(log.at).toLocaleString()} · ${log.ruleName} → ${log.detail} (${log.outcome})`;
      logsEl.append(li);
    }
  }
}

async function loadRules() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('rules');
    form.elements.trigger.replaceChildren(...Object.entries(state.triggers).map(([k, v]) => new Option(v, k)));
    form.elements.action.replaceChildren(...Object.entries(state.actions).map(([k, v]) => new Option(v, k)));
    renderRules();
    statusEl.textContent = '';
  } catch (err) {
    statusEl.textContent = err.message;
  }
}

$('#open-rules').onclick = async () => {
  dialog.showModal();
  await loadRules();
};
$('#close-rules').onclick = () => dialog.close();

form.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Creating rule…';
  try {
    await api('rules', 'POST', {
      name: form.elements.name.value.trim(),
      trigger: form.elements.trigger.value,
      action: form.elements.action.value,
      config: {
        titleTemplate: form.elements.titleTemplate.value.trim() || 'Follow up: {{client}}',
        area: form.elements.area.value || 'ops',
      },
      enabled: true,
    });
    form.reset();
    await loadRules();
  } catch (err) {
    statusEl.textContent = err.message;
  }
};
