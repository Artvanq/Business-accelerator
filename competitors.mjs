import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export const threatLevels = {
  low: 'Low Threat',
  medium: 'Medium Threat',
  high: 'High Threat',
};

export function competitorsStore(folder) {
  const file = new URL('competitors.json', folder);
  const temporary = new URL('competitors.json.tmp', folder);
  let competitors;
  try {
    competitors = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(competitors)) competitors = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    competitors = [];
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    competitors = next;
  }

  return {
    list: () => competitors,
    find: id => competitors.find(c => c.id === id),
    upsert(input, previous) {
      const name = typeof input?.name === 'string' ? input.name.trim() : '';
      const website = typeof input?.website === 'string' ? input.website.trim().slice(0, 300) : '';
      const pricing = typeof input?.pricing === 'string' ? input.pricing.trim().slice(0, 200) : '';
      const threat = typeof input?.threat === 'string' && Object.hasOwn(threatLevels, input.threat) ? input.threat : 'medium';
      const strengths = typeof input?.strengths === 'string' ? input.strengths.trim().slice(0, 2000) : '';
      const weaknesses = typeof input?.weaknesses === 'string' ? input.weaknesses.trim().slice(0, 2000) : '';
      const howWeWin = typeof input?.howWeWin === 'string' ? input.howWeWin.trim().slice(0, 2000) : '';

      if (!name || name.length > 140) throw new Error('Enter competitor name (up to 140 chars)');

      const now = Date.now();
      const item = {
        id: previous?.id ?? randomUUID(),
        name,
        website,
        pricing,
        threat,
        strengths,
        weaknesses,
        howWeWin,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      save(previous ? competitors.map(c => c.id === item.id ? item : c) : [item, ...competitors]);
      return item;
    },
    remove(id) {
      if (!competitors.some(c => c.id === id)) return false;
      save(competitors.filter(c => c.id !== id));
      return true;
    },
  };
}
