import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export function okrsStore(folder) {
  const file = new URL('okrs.json', folder);
  const temporary = new URL('okrs.json.tmp', folder);
  let objectives;
  try {
    objectives = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(objectives)) objectives = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    objectives = [];
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    objectives = next;
  }

  function decorate(obj) {
    const krs = Array.isArray(obj.keyResults) ? obj.keyResults : [];
    const progressPct = krs.length
      ? Math.round(krs.reduce((sum, kr) => sum + Math.min(100, Math.max(0, kr.target > 0 ? (kr.current / kr.target) * 100 : 0)), 0) / krs.length)
      : 0;
    return { ...obj, progressPct };
  }

  return {
    list: () => objectives.map(decorate),
    find: id => objectives.find(o => o.id === id),
    create(input) {
      const title = typeof input?.title === 'string' ? input.title.trim() : '';
      const quarter = typeof input?.quarter === 'string' && input.quarter.trim() ? input.quarter.trim().slice(0, 20) : '2026-Q4';
      const owner = typeof input?.owner === 'string' && input.owner.trim() ? input.owner.trim().slice(0, 80) : 'CEO';
      const rawKrs = Array.isArray(input?.keyResults)
        ? input.keyResults
        : (typeof input?.keyResults === 'string' ? input.keyResults.split(/\r?\n/) : []);
      const keyResults = rawKrs
        .map(line => {
          if (typeof line === 'object' && line?.title) {
            return { id: randomUUID(), title: String(line.title).trim().slice(0, 140), current: Number(line.current) || 0, target: Math.max(1, Number(line.target) || 100), unit: String(line.unit || '%').slice(0, 20) };
          }
          const clean = String(line || '').trim();
          if (!clean) return null;
          return { id: randomUUID(), title: clean.slice(0, 140), current: 0, target: 100, unit: '%' };
        })
        .filter(Boolean)
        .slice(0, 10);

      if (!title || title.length > 160) throw new Error('Enter objective title (up to 160 chars)');
      const now = Date.now();
      const obj = { id: randomUUID(), title, quarter, owner, keyResults, createdAt: now, updatedAt: now };
      save([obj, ...objectives]);
      return decorate(obj);
    },
    updateKeyResult(objId, krId, currentVal) {
      const obj = objectives.find(o => o.id === objId);
      if (!obj) return null;
      const val = Number(currentVal);
      if (!Number.isFinite(val) || val < 0) throw new Error('Invalid progress value');
      const keyResults = (obj.keyResults || []).map(kr => kr.id === krId ? { ...kr, current: val } : kr);
      const updated = { ...obj, keyResults, updatedAt: Date.now() };
      save(objectives.map(o => o.id === objId ? updated : o));
      return decorate(updated);
    },
    remove(id) {
      if (!objectives.some(o => o.id === id)) return false;
      save(objectives.filter(o => o.id !== id));
      return true;
    },
  };
}
