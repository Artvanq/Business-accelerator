import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export const billingTypes = {
  one_time: 'One-time',
  monthly: 'Monthly retainer',
  hourly: 'Hourly rate',
  package: 'Fixed package',
};

export function catalogStore(folder) {
  const file = new URL('catalog.json', folder);
  const temporary = new URL('catalog.json.tmp', folder);
  let state;
  try {
    state = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(state.items)) state.items = [];
    if (!Array.isArray(state.retainers)) state.retainers = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    state = { items: [], retainers: [] };
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    state = next;
  }

  return {
    listItems: () => state.items,
    findItem: id => state.items.find(i => i.id === id),
    upsertItem(input, previous) {
      const name = typeof input?.name === 'string' ? input.name.trim() : '';
      const sku = typeof input?.sku === 'string' ? input.sku.trim().slice(0, 40) : '';
      const billingType = typeof input?.billingType === 'string' && Object.hasOwn(billingTypes, input.billingType)
        ? input.billingType
        : 'one_time';
      const price = Number(input?.price ?? 0);
      const cost = Number(input?.cost ?? 0);
      const currency = typeof input?.currency === 'string' && /^[A-Za-z]{3}$/.test(input.currency.trim())
        ? input.currency.trim().toUpperCase()
        : 'USD';
      const description = typeof input?.description === 'string' ? input.description.trim().slice(0, 1000) : '';

      if (!name || name.length > 160) throw new Error('Enter service/product name (up to 160 chars)');
      if (!Number.isFinite(price) || price < 0 || price > 1e12) throw new Error('Invalid price');
      if (!Number.isFinite(cost) || cost < 0 || cost > 1e12) throw new Error('Invalid cost');

      const marginPct = price > 0 ? Math.round(((price - cost) / price) * 1000) / 10 : 0;
      const now = Date.now();
      const item = {
        id: previous?.id ?? randomUUID(),
        name,
        sku,
        billingType,
        price: Math.round(price * 100) / 100,
        cost: Math.round(cost * 100) / 100,
        marginPct,
        currency,
        description,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      const items = previous ? state.items.map(i => i.id === item.id ? item : i) : [item, ...state.items];
      save({ ...state, items });
      return item;
    },
    removeItem(id) {
      if (!state.items.some(i => i.id === id)) return false;
      save({ ...state, items: state.items.filter(i => i.id !== id) });
      return true;
    },

    listRetainers: () => state.retainers,
    findRetainer: id => state.retainers.find(r => r.id === id),
    upsertRetainer(input, previous) {
      const client = typeof input?.client === 'string' ? input.client.trim() : '';
      const plan = typeof input?.plan === 'string' ? input.plan.trim() : '';
      const amount = Number(input?.amount ?? 0);
      const currency = typeof input?.currency === 'string' && /^[A-Za-z]{3}$/.test(input.currency.trim())
        ? input.currency.trim().toUpperCase()
        : 'USD';
      const interval = ['monthly', 'quarterly', 'yearly'].includes(input?.interval) ? input.interval : 'monthly';
      const status = ['active', 'paused', 'cancelled'].includes(input?.status) ? input.status : (previous?.status ?? 'active');
      const nextBillingDate = typeof input?.nextBillingDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.nextBillingDate.trim())
        ? input.nextBillingDate.trim()
        : new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);

      if (!client || client.length > 160) throw new Error('Enter client name');
      if (!plan || plan.length > 160) throw new Error('Enter retainer/subscription plan name');
      if (!Number.isFinite(amount) || amount <= 0 || amount > 1e12) throw new Error('Amount must be positive');

      const now = Date.now();
      const retainer = {
        id: previous?.id ?? randomUUID(),
        client,
        plan,
        amount: Math.round(amount * 100) / 100,
        currency,
        interval,
        status,
        nextBillingDate,
        billedCount: previous?.billedCount ?? 0,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      const retainers = previous ? state.retainers.map(r => r.id === retainer.id ? retainer : r) : [retainer, ...state.retainers];
      save({ ...state, retainers });
      return retainer;
    },
    advanceRetainer(id) {
      const r = state.retainers.find(x => x.id === id);
      if (!r) return null;
      const base = Date.parse(r.nextBillingDate + 'T00:00:00Z') || Date.now();
      const d = new Date(base);
      const months = r.interval === 'yearly' ? 12 : (r.interval === 'quarterly' ? 3 : 1);
      d.setUTCMonth(d.getUTCMonth() + months);
      const updated = {
        ...r,
        nextBillingDate: d.toISOString().slice(0, 10),
        billedCount: (r.billedCount || 0) + 1,
        updatedAt: Date.now(),
      };
      save({ ...state, retainers: state.retainers.map(x => x.id === id ? updated : x) });
      return updated;
    },
    removeRetainer(id) {
      if (!state.retainers.some(r => r.id === id)) return false;
      save({ ...state, retainers: state.retainers.filter(r => r.id !== id) });
      return true;
    },
    mrrSummary() {
      const mrrByCurrency = {};
      let activeCount = 0;
      for (const r of state.retainers) {
        if (r.status !== 'active') continue;
        activeCount++;
        const monthly = r.interval === 'yearly' ? r.amount / 12 : (r.interval === 'quarterly' ? r.amount / 3 : r.amount);
        mrrByCurrency[r.currency] = Math.round(((mrrByCurrency[r.currency] ?? 0) + monthly) * 100) / 100;
      }
      const arrByCurrency = Object.fromEntries(Object.entries(mrrByCurrency).map(([c, v]) => [c, Math.round(v * 12 * 100) / 100]));
      return { activeCount, mrrByCurrency, arrByCurrency };
    },
  };
}
