const $ = s => document.querySelector(s);
const dialog = $('#meetings-dialog');
const statusEl = $('#meetings-status');
const listEl = $('#meetings-list');
const form = $('#meeting-form');

let state = { meetings: [] };

async function api(path, method = 'GET', input) {
  const res = await fetch('/api/' + path, {
    method,
    ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function renderMeetings() {
  listEl.replaceChildren();
  if (!state.meetings.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No meeting notes yet. Log a call above and convert its action items into tasks in 1 click!';
    listEl.append(p);
    return;
  }

  for (const m of state.meetings) {
    const card = document.createElement('div');
    card.className = 'analytics-panel';
    card.style.marginBottom = '10px';

    const pendingCount = (m.actionItems || []).filter(a => !a.converted).length;
    const head = document.createElement('div');
    head.className = 'fin-row';
    head.style.border = '0';
    head.style.padding = '0';
    head.style.background = 'transparent';

    const left = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = `${m.date} · ${m.title}`;
    const sub = document.createElement('div');
    sub.className = 'fin-sub';
    sub.textContent = [m.client, m.attendees ? `Attendees: ${m.attendees}` : ''].filter(Boolean).join(' · ');
    left.append(title, sub);

    const right = document.createElement('div');
    right.className = 'fin-actions';

    if (pendingCount > 0) {
      const convBtn = document.createElement('button');
      convBtn.type = 'button';
      convBtn.className = 'primary';
      convBtn.textContent = `⚡ Convert ${pendingCount} Action(s) → Tasks`;
      convBtn.onclick = async () => {
        convBtn.disabled = true;
        try {
          const res = await api(`meetings/${m.id}/convert-tasks`, 'POST', {});
          await Promise.all([loadMeetings(), window.bizRefreshTasks?.()]);
          statusEl.textContent = `${window.bizNavT('meetingTasksCreated')} ${res.createdCount}`;
          window.dispatchEvent(new CustomEvent('business-os:refresh'));
        } catch (err) { statusEl.textContent = err.message; }
        finally { convBtn.disabled = false; }
      };
      right.append(convBtn);
    }

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = '🗑';
    delBtn.onclick = async () => {
      try { await api('meetings/' + m.id, 'DELETE'); await loadMeetings(); }
      catch (err) { statusEl.textContent = err.message; }
    };
    right.append(delBtn);
    head.append(left, right);
    card.append(head);

    if (m.summary) {
      const sumEl = document.createElement('p');
      sumEl.className = 'fin-sub';
      sumEl.style.marginTop = '8px';
      sumEl.style.whiteSpace = 'pre-wrap';
      sumEl.textContent = m.summary;
      card.append(sumEl);
    }

    if (m.actionItems?.length) {
      const ul = document.createElement('ul');
      ul.className = 'rules-logs';
      for (const a of m.actionItems) {
        const li = document.createElement('li');
        li.textContent = (a.converted ? '✅ ' : '☐ ') + a.text;
        ul.append(li);
      }
      card.append(ul);
    }
    listEl.append(card);
  }
}

async function loadMeetings() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('meetings');
    renderMeetings();
    statusEl.textContent = '';
  } catch (err) { statusEl.textContent = err.message; }
}

$('#open-meetings').onclick = async () => {
  dialog.showModal();
  form.elements.date.value = new Date().toISOString().slice(0, 10);
  await loadMeetings();
};
$('#close-meetings').onclick = () => dialog.close();

form.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Saving meeting notes…';
  try {
    await api('meetings', 'POST', {
      title: form.elements.title.value.trim(),
      date: form.elements.date.value,
      client: form.elements.client.value.trim(),
      attendees: form.elements.attendees.value.trim(),
      summary: form.elements.summary.value.trim(),
      actionItems: form.elements.actionItems.value,
    });
    form.reset();
    form.elements.date.value = new Date().toISOString().slice(0, 10);
    await loadMeetings();
  } catch (err) { statusEl.textContent = err.message; }
};
