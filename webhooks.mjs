import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export const webhookEvents = {
  'deal.created': 'CRM Deal Created',
  'deal.won': 'CRM Deal Won',
  'invoice.created': 'Invoice Created',
  'invoice.paid': 'Invoice Paid',
  'proposal.accepted': 'Proposal Accepted',
  'form.submitted': 'Lead Form Submitted',
  'booking.created': 'Meeting Booked',
};

export function webhooksStore(folder) {
  const file = new URL('webhooks.json', folder);
  const temporary = new URL('webhooks.json.tmp', folder);
  let state;
  try {
    state = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(state.hooks)) state.hooks = [];
    if (!Array.isArray(state.deliveries)) state.deliveries = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    state = { hooks: [], deliveries: [] };
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    state = next;
  }

  async function deliver(hook, event, payload) {
    const body = JSON.stringify({ event, timestamp: new Date().toISOString(), data: payload });
    const sig = createHmac('sha256', hook.secret).update(body).digest('hex');
    const started = Date.now();
    let status = 0;
    let ok = false;
    let error = '';
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(hook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-BusinessOS-Event': event,
          'X-BusinessOS-Signature': `sha256=${sig}`,
        },
        body,
        signal: controller.signal,
      });
      clearTimeout(timer);
      status = res.status;
      ok = res.ok;
    } catch (err) {
      error = err.message || 'Network error';
    }
    const entry = {
      id: randomUUID(),
      hookId: hook.id,
      hookName: hook.name,
      event,
      status,
      ok,
      error,
      ms: Date.now() - started,
      at: Date.now(),
    };
    save({ ...state, deliveries: [entry, ...state.deliveries].slice(0, 50) });
    return entry;
  }

  return {
    list: () => state.hooks.map(({ secret, ...pub }) => ({ ...pub, secretPreview: secret.slice(0, 8) + '…' })),
    deliveries: () => state.deliveries.slice(0, 25),
    find: id => state.hooks.find(h => h.id === id),
    add(input) {
      const name = typeof input?.name === 'string' ? input.name.trim() : '';
      const urlStr = typeof input?.url === 'string' ? input.url.trim() : '';
      const events = Array.isArray(input?.events)
        ? input.events.filter(e => Object.hasOwn(webhookEvents, e))
        : (typeof input?.event === 'string' && Object.hasOwn(webhookEvents, input.event) ? [input.event] : Object.keys(webhookEvents));

      if (!name || name.length > 120) throw new Error('Enter webhook name (up to 120 chars)');
      let parsed;
      try { parsed = new URL(urlStr); } catch { throw new Error('Enter a valid HTTP/HTTPS webhook URL'); }
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Webhook URL must use HTTP or HTTPS');
      if (!events.length) throw new Error('Select at least one event');

      const hook = {
        id: randomUUID(),
        name,
        url: parsed.href,
        events,
        secret: randomBytes(16).toString('hex'),
        enabled: true,
        createdAt: Date.now(),
      };
      save({ ...state, hooks: [hook, ...state.hooks] });
      return { ...hook, secretPreview: hook.secret.slice(0, 8) + '…' };
    },
    toggle(id) {
      const h = state.hooks.find(x => x.id === id);
      if (!h) return null;
      const updated = { ...h, enabled: !h.enabled };
      save({ ...state, hooks: state.hooks.map(x => x.id === id ? updated : x) });
      return { ...updated, secretPreview: updated.secret.slice(0, 8) + '…' };
    },
    remove(id) {
      if (!state.hooks.some(h => h.id === id)) return false;
      save({ ...state, hooks: state.hooks.filter(h => h.id !== id) });
      return true;
    },
    async test(id) {
      const h = state.hooks.find(x => x.id === id);
      if (!h) return null;
      return deliver(h, 'test.ping', { message: 'Hello from Business OS Webhooks!', hookName: h.name });
    },
    dispatch(event, payload) {
      const targets = state.hooks.filter(h => h.enabled && h.events.includes(event));
      for (const hook of targets) {
        void deliver(hook, event, payload).catch(() => {});
      }
    },
  };
}
