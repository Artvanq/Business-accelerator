import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export const ticketPriorities = {
  low: { label: 'Low', slaHours: 72 },
  normal: { label: 'Normal', slaHours: 24 },
  high: { label: 'High', slaHours: 8 },
  urgent: { label: 'Urgent', slaHours: 2 },
};

export const ticketStatuses = {
  open: 'Open',
  in_progress: 'In Progress',
  waiting: 'Waiting on Client',
  resolved: 'Resolved',
};

export function ticketsStore(folder) {
  const file = new URL('tickets.json', folder);
  const temporary = new URL('tickets.json.tmp', folder);
  let state;
  try {
    state = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(state.tickets)) state.tickets = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    state = { seq: 0, tickets: [] };
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    state = next;
  }

  function decorate(t, now = Date.now()) {
    const breached = t.status !== 'resolved' && t.slaDueAt && now > t.slaDueAt;
    return { ...t, slaBreached: Boolean(breached) };
  }

  return {
    list() {
      const now = Date.now();
      return state.tickets.map(t => decorate(t, now));
    },
    find: id => state.tickets.find(t => t.id === id),
    create(input) {
      const subject = typeof input?.subject === 'string' ? input.subject.trim() : '';
      const client = typeof input?.client === 'string' ? input.client.trim().slice(0, 160) : '';
      const priority = typeof input?.priority === 'string' && Object.hasOwn(ticketPriorities, input.priority) ? input.priority : 'normal';
      const message = typeof input?.message === 'string' ? input.message.trim().slice(0, 4000) : '';

      if (!subject || subject.length > 160) throw new Error('Enter ticket subject (up to 160 chars)');
      if (!client) throw new Error('Enter client name');

      const now = Date.now();
      const seq = (state.seq || state.tickets.length) + 1;
      const slaHours = ticketPriorities[priority].slaHours;
      const ticket = {
        id: randomUUID(),
        number: `TCK-${String(seq).padStart(4, '0')}`,
        subject,
        client,
        priority,
        status: 'open',
        slaHours,
        slaDueAt: now + slaHours * 3600_000,
        messages: message ? [{ id: randomUUID(), author: 'Client / Intake', body: message, at: now }] : [],
        createdAt: now,
        updatedAt: now,
      };
      save({ seq, tickets: [ticket, ...state.tickets] });
      return decorate(ticket, now);
    },
    updateStatus(id, status) {
      const existing = state.tickets.find(t => t.id === id);
      if (!existing) return null;
      if (!Object.hasOwn(ticketStatuses, status)) throw new Error('Invalid ticket status');
      const now = Date.now();
      const updated = { ...existing, status, updatedAt: now, ...(status === 'resolved' ? { resolvedAt: now } : {}) };
      save({ ...state, tickets: state.tickets.map(t => t.id === id ? updated : t) });
      return decorate(updated, now);
    },
    addReply(id, input) {
      const existing = state.tickets.find(t => t.id === id);
      if (!existing) return null;
      const body = typeof input?.body === 'string' ? input.body.trim().slice(0, 4000) : '';
      const author = typeof input?.author === 'string' && input.author.trim() ? input.author.trim().slice(0, 80) : 'Team';
      if (!body) throw new Error('Enter a reply message');
      const now = Date.now();
      const updated = {
        ...existing,
        messages: [...(existing.messages || []), { id: randomUUID(), author, body, at: now }],
        updatedAt: now,
      };
      save({ ...state, tickets: state.tickets.map(t => t.id === id ? updated : t) });
      return decorate(updated, now);
    },
    remove(id) {
      if (!state.tickets.some(t => t.id === id)) return false;
      save({ ...state, tickets: state.tickets.filter(t => t.id !== id) });
      return true;
    },
    summary() {
      const list = this.list();
      return {
        total: list.length,
        open: list.filter(t => t.status !== 'resolved').length,
        breached: list.filter(t => t.slaBreached).length,
      };
    },
  };
}
