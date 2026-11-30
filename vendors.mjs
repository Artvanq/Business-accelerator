import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export function vendorsStore(folder) {
  const file = new URL('vendors.json', folder);
  const temporary = new URL('vendors.json.tmp', folder);
  let vendors;
  try {
    vendors = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(vendors)) vendors = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    vendors = [];
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    vendors = next;
  }

  return {
    list: () => vendors,
    find: id => vendors.find(v => v.id === id),
    upsert(input, previous) {
      const name = typeof input?.name === 'string' ? input.name.trim() : '';
      const category = typeof input?.category === 'string' && input.category.trim() ? input.category.trim().slice(0, 80) : 'Software / SaaS';
      const monthlyCost = Number(input?.monthlyCost ?? 0);
      const currency = typeof input?.currency === 'string' && /^[A-Za-z]{3}$/.test(input.currency.trim())
        ? input.currency.trim().toUpperCase()
        : 'USD';
      const renewalDate = typeof input?.renewalDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.renewalDate.trim())
        ? input.renewalDate.trim()
        : new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);
      const status = ['active', 'paused', 'cancelled'].includes(input?.status) ? input.status : 'active';
      const email = typeof input?.email === 'string' ? input.email.trim().slice(0, 200) : '';
      const notes = typeof input?.notes === 'string' ? input.notes.trim().slice(0, 1000) : '';

      if (!name || name.length > 160) throw new Error('Enter vendor / SaaS name (up to 160 chars)');
      if (!Number.isFinite(monthlyCost) || monthlyCost < 0 || monthlyCost > 1e12) throw new Error('Invalid monthly cost');

      const now = Date.now();
      const vendor = {
        id: previous?.id ?? randomUUID(),
        name,
        category,
        monthlyCost: Math.round(monthlyCost * 100) / 100,
        currency,
        renewalDate,
        status,
        email,
        notes,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      save(previous ? vendors.map(v => v.id === vendor.id ? vendor : v) : [vendor, ...vendors]);
      return vendor;
    },
    remove(id) {
      if (!vendors.some(v => v.id === id)) return false;
      save(vendors.filter(v => v.id !== id));
      return true;
    },
    summary() {
      const active = vendors.filter(v => v.status === 'active');
      const monthlyByCurrency = {};
      for (const v of active) {
        monthlyByCurrency[v.currency] = Math.round(((monthlyByCurrency[v.currency] ?? 0) + v.monthlyCost) * 100) / 100;
      }
      return { total: vendors.length, active: active.length, monthlyByCurrency };
    },
  };
}
