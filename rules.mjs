import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export const ruleTriggers = {
  'deal.created': 'CRM Deal Created',
  'deal.won': 'CRM Deal Won',
  'deal.stage_changed': 'CRM Deal Stage Changed',
  'invoice.created': 'Invoice Created',
  'invoice.paid': 'Invoice Marked Paid',
};

export const ruleActions = {
  create_task: 'Create Task',
  create_draft_invoice: 'Create Draft Invoice',
  sync_client: 'Add / Sync Client 360',
  create_wiki_note: 'Create Wiki SOP / Note',
};

export const ruleRecipes = [
  {
    name: 'Deal Won → Auto-create Draft Invoice',
    trigger: 'deal.won',
    action: 'create_draft_invoice',
    config: { taxRate: 0, dueDays: 14 },
  },
  {
    name: 'Deal Won → Client Onboarding Task',
    trigger: 'deal.won',
    action: 'create_task',
    config: { area: 'ops', titleTemplate: 'Onboard client: {{client}} ({{title}})', delayHours: 2 },
  },
  {
    name: 'New Lead → Sync to Client 360',
    trigger: 'deal.created',
    action: 'sync_client',
    config: {},
  },
  {
    name: 'Invoice Paid → Request Review & Testimonial Task',
    trigger: 'invoice.paid',
    action: 'create_task',
    config: { area: 'social', titleTemplate: 'Request testimonial from {{client}} ({{number}})', delayHours: 24 },
  },
];

function interpolate(tpl, vars) {
  return String(tpl || '').replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars[k] ?? ''));
}

export function rulesStore(folder) {
  const file = new URL('rules.json', folder);
  const temporary = new URL('rules.json.tmp', folder);
  let state;
  try {
    state = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(state.rules)) state.rules = [];
    if (!Array.isArray(state.logs)) state.logs = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    state = { rules: [], logs: [] };
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    state = next;
  }

  return {
    list: () => state.rules,
    logs: () => state.logs.slice(0, 30),
    find: id => state.rules.find(r => r.id === id),
    upsert(input, previous) {
      const name = typeof input?.name === 'string' ? input.name.trim() : '';
      const trigger = typeof input?.trigger === 'string' && Object.hasOwn(ruleTriggers, input.trigger) ? input.trigger : null;
      const action = typeof input?.action === 'string' && Object.hasOwn(ruleActions, input.action) ? input.action : null;
      const enabled = input?.enabled !== false;
      const config = input?.config && typeof input.config === 'object' ? input.config : {};

      if (!name || name.length > 140) throw new Error('Enter rule name (up to 140 chars)');
      if (!trigger) throw new Error('Select a valid trigger');
      if (!action) throw new Error('Select a valid action');

      const now = Date.now();
      const rule = {
        id: previous?.id ?? randomUUID(),
        name,
        trigger,
        action,
        enabled,
        config,
        runs: previous?.runs ?? 0,
        lastRunAt: previous?.lastRunAt ?? null,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      const nextRules = previous ? state.rules.map(r => r.id === rule.id ? rule : r) : [rule, ...state.rules];
      save({ ...state, rules: nextRules });
      return rule;
    },
    toggle(id) {
      const existing = state.rules.find(r => r.id === id);
      if (!existing) return null;
      const updated = { ...existing, enabled: !existing.enabled, updatedAt: Date.now() };
      save({ ...state, rules: state.rules.map(r => r.id === id ? updated : r) });
      return updated;
    },
    remove(id) {
      const exists = state.rules.some(r => r.id === id);
      if (!exists) return false;
      save({ ...state, rules: state.rules.filter(r => r.id !== id) });
      return true;
    },
    fire(trigger, payload, handlers) {
      const matching = state.rules.filter(r => r.enabled && r.trigger === trigger);
      if (!matching.length) return [];
      const now = Date.now();
      const executed = [];
      let nextRules = state.rules;
      let nextLogs = state.logs;

      for (const rule of matching) {
        let outcome = 'ok';
        let detail = '';
        try {
          if (rule.action === 'create_task' && handlers.createTask) {
            const title = interpolate(rule.config.titleTemplate || 'Follow up: {{client}}', payload).trim() || rule.name;
            const area = rule.config.area || 'ops';
            const delayMs = (Number(rule.config.delayHours) || 1) * 3600_000;
            const task = handlers.createTask({ title: title.slice(0, 160), area, due: now + delayMs, dealId: payload.dealId || payload.id });
            detail = `Created task "${task.title}"`;
          } else if (rule.action === 'create_draft_invoice' && handlers.createInvoice) {
            const inv = handlers.createInvoice({
              client: payload.client || 'Client',
              clientEmail: payload.email || '',
              currency: payload.currency || 'USD',
              status: 'draft',
              taxRate: Number(rule.config.taxRate) || 0,
              dueDate: new Date(now + (Number(rule.config.dueDays) || 14) * 86400_000).toISOString().slice(0, 10),
              dealId: payload.id,
              items: [{ description: payload.title || 'Project Services', qty: 1, unitPrice: Number(payload.amount) || 0 }],
              notes: `Auto-generated by rule "${rule.name}"`,
            });
            detail = `Created invoice ${inv.number}`;
          } else if (rule.action === 'sync_client' && handlers.syncClient) {
            const c = handlers.syncClient(payload);
            detail = c ? `Synced client "${c.name}"` : 'Client already exists';
          } else if (rule.action === 'create_wiki_note' && handlers.createWiki) {
            const title = interpolate(rule.config.titleTemplate || 'Project Note: {{client}}', payload).trim() || rule.name;
            const doc = handlers.createWiki({
              title: title.slice(0, 160),
              category: 'meetings',
              tags: ['automated'],
              content: `# ${title}\n\n- Client: ${payload.client || '-'}\n- Trigger: ${ruleTriggers[trigger]}\n- Date: ${new Date(now).toISOString().slice(0, 10)}`,
            });
            detail = `Created wiki "${doc.title}"`;
          }
        } catch (err) {
          outcome = 'error';
          detail = err.message;
        }
        nextRules = nextRules.map(r => r.id === rule.id ? { ...r, runs: (r.runs || 0) + 1, lastRunAt: now } : r);
        const logEntry = { id: randomUUID(), ruleId: rule.id, ruleName: rule.name, trigger, action: rule.action, outcome, detail, at: now };
        nextLogs = [logEntry, ...nextLogs].slice(0, 100);
        executed.push(logEntry);
      }
      save({ rules: nextRules, logs: nextLogs });
      return executed;
    },
  };
}
