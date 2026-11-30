import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { followupFor } from './deal-followups.mjs';

export const stages = {
  lead: 'New lead',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
};

export function dealsStore(folder) {
  const file = new URL('deals.json', folder);
  const temporary = new URL('deals.json.tmp', folder);
  let deals;
  try {
    deals = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    deals = [];
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    deals = next;
  }

  return {
    list: () => deals,
    find: id => deals.find(deal => deal.id === id),
    update(input, previous) {
      const limits = { title: 160, client: 160, email: 200, phone: 80, notes: 4000 };
      const fields = Object.fromEntries(Object.entries(limits).map(([key, limit]) => {
        const value = input[key] ?? '';
        if (typeof value !== 'string' || value.trim().length > limit) throw new Error('Check the length of the deal fields');
        return [key, value.trim()];
      }));
      const { stage, amount = null, currency } = input;
      const followupDays = input.followupDays === undefined ? previous?.followupDays ?? null : input.followupDays;
      if (!fields.title || !fields.client || typeof stage !== 'string' || !Object.hasOwn(stages, stage)) {
        throw new Error('Enter the deal name, client and stage');
      }
      if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency) ||
          (amount !== null && (!Number.isFinite(amount) || amount < 0 || amount > 1e12))) {
        throw new Error('Check the amount and the three-letter currency code');
      }
      if (followupDays !== null && (!Number.isInteger(followupDays) || followupDays < 0 || followupDays > 30)) {
        throw new Error('The next action must be due in 0 to 30 days');
      }
      const lossReason = stage === 'lost' ? input.lossReason ?? previous?.lossReason ?? '' : '';
      if (typeof lossReason !== 'string' || lossReason.trim().length > 160) throw new Error('Loss reason must be at most 160 characters');
      const now = Date.now();
      const history = previous?.history ?? [];
      const deal = {
        id: previous?.id ?? randomUUID(), ...fields, stage, amount, currency, followupDays,
        ...(lossReason.trim() && { lossReason: lossReason.trim() }),
        createdAt: previous?.createdAt ?? now, updatedAt: now, version: (previous?.version ?? 0) + 1,
        history,
      };
      if (previous?.stage !== stage) deal.history = [...history, { stage, at: now, followup: followupFor(deal, followupDays, now) }];
      save(previous ? deals.map(item => item.id === deal.id ? deal : item) : [...deals, deal]);
      return deal;
    },
  };
}
