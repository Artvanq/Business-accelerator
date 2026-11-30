const $ = s => document.querySelector(s);
const dialog = $('#webhooks-dialog');
const statusEl = $('#webhooks-status');
const listEl = $('#webhooks-list');
const delivEl = $('#webhooks-deliveries');
const createForm = $('#webhook-create-form');

let state = { events: {}, hooks: [], deliveries: [] };

async function api(path, method = 'GET', input) {
  const res = await fetch('/api/' + path, {
    method,
    ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function renderWebhooks() {
  listEl.replaceChildren();
  if (!state.hooks.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No outbound webhooks yet. Connect Zapier, Make, n8n, Slack, or your custom API above!';
    listEl.append(p);
  } else {
    for (const h of state.hooks) {
      const row = document.createElement('div');
      row.className = 'fin-row';
      const left = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = h.name;
      const sub = document.createElement('div');
      sub.className = 'fin-sub';
      sub.textContent = `${h.url} · Events: ${h.events.join(', ')} · HMAC: ${h.secretPreview}`;
      left.append(title, sub);

      const right = document.createElement('div');
      right.className = 'fin-actions';

      const testBtn = document.createElement('button');
      testBtn.type = 'button';
      testBtn.textContent = '⚡ Test Ping';
      testBtn.onclick = async () => {
        statusEl.textContent = 'Sending test ping…';
        try {
          const d = await api(`webhooks/${h.id}/test`, 'POST', {});
          statusEl.textContent = d.ok ? `Delivered (HTTP ${d.status} in ${d.ms}ms)` : `Failed (${d.error || 'HTTP ' + d.status})`;
          await loadWebhooks();
        } catch (err) { statusEl.textContent = err.message; }
      };

      const togBtn = document.createElement('button');
      togBtn.type = 'button';
      togBtn.className = h.enabled ? 'primary' : '';
      togBtn.textContent = h.enabled ? '● Active' : '○ Paused';
      togBtn.onclick = async () => {
        try { await api(`webhooks/${h.id}/toggle`, 'POST', {}); await loadWebhooks(); }
        catch (err) { statusEl.textContent = err.message; }
      };

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.textContent = '🗑';
      delBtn.onclick = async () => {
        try { await api('webhooks/' + h.id, 'DELETE'); await loadWebhooks(); }
        catch (err) { statusEl.textContent = err.message; }
      };

      right.append(testBtn, togBtn, delBtn);
      row.append(left, right);
      listEl.append(row);
    }
  }

  delivEl.replaceChildren();
  if (!state.deliveries.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'No webhook deliveries yet.';
    delivEl.append(li);
  } else {
    for (const d of state.deliveries) {
      const li = document.createElement('li');
      li.textContent = `${new Date(d.at).toLocaleString()} · ${d.hookName} [${d.event}] → ${d.ok ? 'HTTP ' + d.status : (d.error || 'HTTP ' + d.status)} (${d.ms}ms)`;
      delivEl.append(li);
    }
  }
}

async function loadWebhooks() {
  try {
    state = await api('webhooks');
    createForm.elements.event.replaceChildren(
      new Option('All events', ''),
      ...Object.entries(state.events).map(([k, v]) => new Option(v, k))
    );
    renderWebhooks();
  } catch (err) { statusEl.textContent = err.message; }
}

$('#open-webhooks').onclick = async () => {
  dialog.showModal();
  statusEl.textContent = '';
  await loadWebhooks();
};
$('#close-webhooks').onclick = () => dialog.close();

createForm.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Saving webhook…';
  try {
    const ev = createForm.elements.event.value;
    await api('webhooks', 'POST', {
      name: createForm.elements.name.value.trim(),
      url: createForm.elements.url.value.trim(),
      ...(ev ? { events: [ev] } : {}),
    });
    createForm.reset();
    statusEl.textContent = 'Webhook registered.';
    await loadWebhooks();
  } catch (err) { statusEl.textContent = err.message; }
};
