import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

function validUrl(value, label) {
  if (typeof value !== 'string' || !value.trim() || value.length > 1000) throw new Error('Specify a valid ' + label);
  let parsed;
  try { parsed = new URL(value.trim()); } catch { throw new Error('Specify a valid ' + label); }
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error(label + ' must use HTTP or HTTPS');
  parsed.hash = '';
  return parsed.href;
}

function normalizeSamples(samples) {
  if (!Array.isArray(samples) || samples.length > 20) throw new Error('Invalid backlink samples');
  return samples.map(item => ({
    anchor: typeof item?.anchor === 'string' ? item.anchor.trim().slice(0, 240) : '',
    rel: Array.isArray(item?.rel)
      ? [...new Set(item.rel.filter(v => typeof v === 'string' && /^[a-z0-9_-]{1,40}$/.test(v)))].slice(0, 12).sort()
      : [],
  }));
}

export function backlinkStore(folder) {
  const file = fileURLToPath(new URL('backlinks.json', folder));
  let checks;
  try {
    checks = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    checks = [];
  }

  function save(next) {
    writeFileSync(file + '.tmp', JSON.stringify(next, null, 2));
    renameSync(file + '.tmp', file);
    checks = next;
  }

  return {
    recent(limit = 50) {
      return [...checks].sort((a, b) => b.at - a.at).slice(0, limit);
    },
    add(input, now = Date.now()) {
      const source = validUrl(input?.source, 'source URL');
      const target = validUrl(input?.target, 'target URL');
      const count = Number.isInteger(input?.count) && input.count >= 0 ? input.count : -1;
      if (count < 0) throw new Error('Invalid backlink count');
      const samples = normalizeSamples(input?.samples ?? []);
      const previous = [...checks].reverse().find(item => item.source === source && item.target === target);
      let change = 'first';
      if (previous) {
        if (previous.count === 0 && count > 0) change = 'found';
        else if (previous.count > 0 && count === 0) change = 'missing';
        else if (previous.count !== count || JSON.stringify(previous.samples) !== JSON.stringify(samples)) change = 'changed';
        else change = 'same';
      }
      const entry = { at: now, source, target, count, samples, change };
      save([...checks.slice(-499), entry]);
      return entry;
    },
  };
}
