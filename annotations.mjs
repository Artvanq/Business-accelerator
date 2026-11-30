// Site change log: dated notes shown on ranking charts ("new title", "site migration", "Google core update").
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export const annotationKinds = ['change', 'technical', 'links', 'google', 'other'];
const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const isoDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const ms = Date.parse(value + 'T00:00:00Z');
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === value ? value : '';
};

export function annotationsStore(folder) {
  const file = new URL('annotations.json', folder);
  const temporary = new URL('annotations.json.tmp', folder);
  let items;
  try {
    items = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(items)) items = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    items = [];
  }
  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    items = next;
  }
  return {
    list: () => [...items].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
    add(input) {
      const date = isoDate(input?.date);
      if (!date) throw new Error('Choose a date (YYYY-MM-DD)');
      const note = text(input?.text, 200);
      if (!note) throw new Error('Describe the change (up to 200 chars)');
      if (items.length >= 2000) throw new Error('Too many notes — delete old ones first');
      const item = {
        id: randomUUID(), date, text: note,
        kind: annotationKinds.includes(input?.kind) ? input.kind : 'change',
        url: text(input?.url, 500),
        createdAt: Date.now(),
      };
      save([item, ...items]);
      return item;
    },
    remove(id) {
      if (!items.some(i => i.id === id)) return false;
      save(items.filter(i => i.id !== id));
      return true;
    },
  };
}
