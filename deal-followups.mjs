import { randomUUID } from 'node:crypto';
import { record } from './task-flow.mjs';

const day = 86_400_000;
export const followupActions = {
  lead: 'Reply to the new lead',
  qualified: 'Clarify the client’s needs',
  proposal: 'Check whether the client received the proposal',
  negotiation: 'Confirm the next negotiation step',
  won: 'Agree on the start of work',
};

export function followupFor(deal, delay, now) {
  const title = followupActions[deal.stage];
  if (!title || delay === null) return undefined;
  return { id: randomUUID(), title, client: deal.client, due: now + delay * day };
}

export function reconcileFollowups(deals, tasks, now) {
  const requested = new Map();
  for (const deal of deals) {
    const followup = deal.history.at(-1)?.followup;
    if (followup) requested.set(followup.id, { ...followup, dealId: deal.id });
  }
  const existing = new Set(tasks.map(task => task.id));
  let changed = false;
  const next = tasks.map(task => {
    if (!task.crmFollowup || task.status !== 'scheduled' || requested.has(task.id)) return task;
    changed = true;
    const cancelled = { ...task, status: 'cancelled' };
    record(cancelled, 'cancelled', now, 'The deal stage changed');
    return cancelled;
  });
  for (const item of requested.values()) {
    if (existing.has(item.id)) continue;
    const draft = [item.title, 'Client: ' + item.client, 'Record the outcome and agree on the next step.'].join('\n\n');
    const task = {
      id: item.id, title: (item.title + ': ' + item.client).slice(0, 160), area: 'ops',
      due: item.due, repeat: 0, status: 'scheduled', draft, template: draft,
      dealId: item.dealId, crmFollowup: true,
    };
    record(task, 'scheduled', now, 'Created automatically from CRM');
    next.push(task);
    changed = true;
  }
  return changed ? next : tasks;
}
