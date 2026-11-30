import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export const contractTypes = {
  msa: 'MSA / Service Agreement',
  retainer: 'Client Retainer',
  nda: 'NDA',
  vendor: 'Vendor / SaaS Contract',
  employment: 'Employment / Contractor',
  lease: 'Lease / Other',
};

export function contractsStore(folder) {
  const file = new URL('contracts.json', folder);
  const temporary = new URL('contracts.json.tmp', folder);
  let contracts;
  try {
    contracts = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(contracts)) contracts = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    contracts = [];
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    contracts = next;
  }

  function decorate(c, now = Date.now()) {
    let daysLeft = null;
    let expiringSoon = false;
    let expired = false;
    if (c.renewalDate && c.status === 'active') {
      const dueMs = Date.parse(c.renewalDate + 'T23:59:59Z');
      if (Number.isFinite(dueMs)) {
        daysLeft = Math.ceil((dueMs - now) / 86_400_000);
        expired = daysLeft < 0;
        expiringSoon = daysLeft >= 0 && daysLeft <= 30;
      }
    }
    return { ...c, daysLeft, expiringSoon, expired };
  }

  return {
    list() {
      const now = Date.now();
      return contracts.map(c => decorate(c, now));
    },
    find: id => contracts.find(c => c.id === id),
    create(input) {
      const title = typeof input?.title === 'string' ? input.title.trim() : '';
      const counterparty = typeof input?.counterparty === 'string' ? input.counterparty.trim() : '';
      const type = typeof input?.type === 'string' && Object.hasOwn(contractTypes, input.type) ? input.type : 'msa';
      const value = Number(input?.value ?? 0);
      const currency = typeof input?.currency === 'string' && /^[A-Za-z]{3}$/.test(input.currency.trim())
        ? input.currency.trim().toUpperCase()
        : 'USD';
      const renewalDate = typeof input?.renewalDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.renewalDate.trim())
        ? input.renewalDate.trim()
        : '';
      const autoRenew = Boolean(input?.autoRenew);
      const fileLink = typeof input?.fileLink === 'string' ? input.fileLink.trim().slice(0, 500) : '';
      const notes = typeof input?.notes === 'string' ? input.notes.trim().slice(0, 2000) : '';

      if (!title || title.length > 160) throw new Error('Enter contract title (up to 160 chars)');
      if (!counterparty || counterparty.length > 160) throw new Error('Enter counterparty / client name');
      if (!Number.isFinite(value) || value < 0 || value > 1e12) throw new Error('Invalid contract value');

      const now = Date.now();
      const item = {
        id: randomUUID(),
        title,
        counterparty,
        type,
        value: Math.round(value * 100) / 100,
        currency,
        renewalDate,
        autoRenew,
        status: 'active',
        fileLink,
        notes,
        createdAt: now,
        updatedAt: now,
      };
      save([item, ...contracts]);
      return decorate(item, now);
    },
    remove(id) {
      if (!contracts.some(c => c.id === id)) return false;
      save(contracts.filter(c => c.id !== id));
      return true;
    },
  };
}
