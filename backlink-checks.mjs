import { readFileSync, writeFileSync, renameSync } from 'node:fs';

function pageUrl(value) {
  if (typeof value !== 'string' || value.length > 1000) throw new Error('Enter a valid HTTP(S) URL.');
  let url;
  try { url = new URL(value); } catch { throw new Error('Enter a valid HTTP(S) URL.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Enter a valid HTTP(S) URL.');
  url.hash = '';
  return url.href;
}

function read(url) {
  try { return JSON.parse(readFileSync(url, 'utf8')); } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return undefined;
  }
}

export function backlinkStore(folder) {
  const file = new URL('backlink-checks.json', folder);
  const temp = new URL('backlink-checks.json.tmp', folder);
  let checks = read(file) ?? (read(new URL('backlinks.json', folder)) ?? [])
    .filter(item => item.source && item.target && Array.isArray(item.samples));
  return {
    recent: () => checks.slice(-50).reverse(),
    linkedSources(target) {
      const url = pageUrl(target);
      return [...new Set(checks.filter(check => check.target === url && check.count > 0).map(check => check.source))];
    },
    add(input) {
      const source = pageUrl(input.source);
      const target = pageUrl(input.target);
      if (!Number.isSafeInteger(input.count) || input.count < 0 || input.count > 150000 ||
          !Array.isArray(input.samples) || input.samples.length !== Math.min(20, input.count)) {
        throw new Error('Invalid backlink check data.');
      }
      const samples = input.samples.map(sample => {
        if (typeof sample?.anchor !== 'string' || sample.anchor.length > 240 || !Array.isArray(sample.rel) ||
            sample.rel.length > 12 || sample.rel.some(value => typeof value !== 'string' || !/^[a-z0-9_-]{1,40}$/.test(value))) {
          throw new Error('Invalid backlink evidence.');
        }
        return { anchor: sample.anchor, rel: [...new Set(sample.rel)].sort() };
      });
      const previous = checks.findLast(item => item.source === source && item.target === target);
      const change = !previous ? 'first' : previous.count === 0 && input.count > 0 ? 'found' :
        previous.count > 0 && input.count === 0 ? 'missing' :
          previous.count !== input.count || JSON.stringify(previous.samples) !== JSON.stringify(samples) ? 'changed' : 'same';
      const check = { source, target, count: input.count, samples, change, at: Date.now() };
      const next = [...checks, check];
      writeFileSync(temp, JSON.stringify(next, null, 2), { mode: 0o600 });
      renameSync(temp, file);
      checks = next;
      return check;
    },
  };
}
