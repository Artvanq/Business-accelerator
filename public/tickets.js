const $ = s => document.querySelector(s);
const dialog = $('#tickets-dialog');
const statusEl = $('#tickets-status');
const kpisEl = $('#tickets-kpis');
const listEl = $('#tickets-list');
const createForm = $('#ticket-create-form');
const label = key => window.bizNavT(key);
let expandedTicket;

let state = { priorities: {}, statuses: {}, summary: null, tickets: [] };

async function api(path, method = 'GET', input) {
  const res = await fetch('/api/' + path, {
    method,
    ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function renderTickets() {
  const s = state.summary || { total: 0, open: 0, breached: 0 };
  kpisEl.innerHTML = '';
  for (const c of [
    { label: 'Total Tickets', val: String(s.total), cls: '' },
    { label: 'Open / Active', val: String(s.open), cls: s.open ? 'up' : '' },
    { label: 'SLA Breached', val: String(s.breached), cls: s.breached ? 'down' : '' },
  ]) {
    const div = document.createElement('div');
    div.className = 'fin-kpi-card';
    div.innerHTML = `<small></small><strong class="${c.cls}"></strong>`;
    div.querySelector('small').textContent = c.label;
    div.querySelector('strong').textContent = c.val;
    kpisEl.append(div);
  }

  listEl.replaceChildren();
  if (!state.tickets.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No support tickets yet. Inbox zero!';
    listEl.append(p);
    return;
  }

  for (const t of state.tickets) {
    const row = document.createElement('div');
    row.className = 'fin-row';
    const card = document.createElement('section');
    card.className = 'ticket-card';
    const left = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = `${t.number} · ${t.subject} (${t.client})`;
    const sub = document.createElement('div');
    sub.className = 'fin-sub';
    const lastMsg = t.messages?.at(-1)?.body || '';
    sub.textContent = [
      `Priority: ${state.priorities[t.priority]?.label || t.priority}`,
      `SLA: ${t.slaHours}h${t.slaBreached ? ' (BREACHED!)' : ''}`,
      `${t.messages?.length || 0} msg(s)`,
      lastMsg ? `"${lastMsg.slice(0, 70)}"` : '',
    ].filter(Boolean).join(' · ');
    left.append(title, sub);

    const right = document.createElement('div');
    right.className = 'fin-actions';

    const statusSel = document.createElement('select');
    statusSel.setAttribute('aria-label', label('ticketStatus'));
    for (const [k, v] of Object.entries(state.statuses)) {
      statusSel.add(new Option(v, k, false, k === t.status));
    }
    statusSel.onchange = async () => {
      statusSel.disabled = true;
      try {
        await api(`tickets/${t.id}/status`, 'POST', { status: statusSel.value });
        await loadTickets();
        window.dispatchEvent(new CustomEvent('business-os:refresh'));
      } catch (err) { statusSel.value = t.status; statusEl.textContent = err.message; }
      finally { statusSel.disabled = false; }
    };
    right.append(statusSel);

    const replyBtn = document.createElement('button');
    replyBtn.type = 'button';
    replyBtn.textContent = '💬 Reply';
    const thread = document.createElement('div');
    thread.className = 'ticket-thread';
    thread.hidden = expandedTicket !== t.id;
    replyBtn.setAttribute('aria-expanded', String(!thread.hidden));
    const history = document.createElement('ol');
    history.className = 'ticket-history';
    for (const message of t.messages ?? []) {
      const item = document.createElement('li');
      const author = document.createElement('strong');
      author.textContent = message.author;
      const text = document.createElement('p');
      text.textContent = message.body;
      item.append(author, text);
      history.append(item);
    }
    const reply = document.createElement('form');
    const bodyField = document.createElement('textarea');
    bodyField.rows = 3;
    bodyField.required = true;
    bodyField.maxLength = 4000;
    const bodyLabel = document.createElement('label');
    bodyLabel.textContent = label('ticketReply');
    bodyLabel.append(bodyField);
    const save = document.createElement('button');
    save.type = 'submit';
    save.textContent = label('ticketSaveReply');
    reply.append(bodyLabel, save);
    if (history.childElementCount) thread.append(history);
    thread.append(reply);
    replyBtn.onclick = () => {
      thread.hidden = !thread.hidden;
      expandedTicket = thread.hidden ? undefined : t.id;
      replyBtn.setAttribute('aria-expanded', String(!thread.hidden));
      if (!thread.hidden) bodyField.focus();
    };
    reply.onsubmit = async event => {
      event.preventDefault();
      const body = bodyField.value.trim();
      if (!body) return;
      save.disabled = true;
      try {
        await api(`tickets/${t.id}/reply`, 'POST', { body, author: 'Support Team' });
        expandedTicket = t.id;
        await loadTickets();
      } catch (err) { statusEl.textContent = err.message; }
      finally { save.disabled = false; }
    };
    right.append(replyBtn);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = '🗑';
    delBtn.onclick = async () => {
      try { await api('tickets/' + t.id, 'DELETE'); await loadTickets(); }
      catch (err) { statusEl.textContent = err.message; }
    };
    right.append(delBtn);

    row.append(left, right);
    card.append(row, thread);
    listEl.append(card);
  }
}

async function loadTickets() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('tickets');
    renderTickets();
    statusEl.textContent = '';
  } catch (err) { statusEl.textContent = err.message; }
}

$('#open-tickets').onclick = async () => {
  dialog.showModal();
  await loadTickets();
};
$('#close-tickets').onclick = () => dialog.close();

createForm.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Creating ticket…';
  try {
    await api('tickets', 'POST', {
      subject: createForm.elements.subject.value.trim(),
      client: createForm.elements.client.value.trim(),
      priority: createForm.elements.priority.value,
      message: createForm.elements.message.value.trim(),
    });
    createForm.reset();
    await loadTickets();
    window.dispatchEvent(new CustomEvent('business-os:refresh'));
  } catch (err) { statusEl.textContent = err.message; }
};
