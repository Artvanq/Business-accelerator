import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { domainOf } from './serp-tracking.mjs';

const day = 86_400_000;

export function growthAutomation(folder, { business, searchReady, search, audit }) {
  const file = new URL('growth-automation.json', folder);
  const temp = new URL('growth-automation.json.tmp', folder);
  let state = {
    config: { leadsEnabled: false, auditEnabled: false, query: '', location: '', country: 'de', language: 'de', leadDays: 7, auditDays: 7, auditPaths: [] },
    leads: [], audits: [], jobs: {},
  };
  try { state = { ...state, ...JSON.parse(readFileSync(file, 'utf8')) }; }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const running = new Set();
  const searchSource = config => [config.query, config.location, config.country, config.language].join(' · ');
  const auditSource = (website, config) => JSON.stringify([website, ...(config.auditPaths ?? [])]);
  function save(next) {
    writeFileSync(temp, JSON.stringify(next, null, 2));
    renameSync(temp, file);
    state = next;
  }
  function snapshot() {
    return { ...state, website: business()?.website || '', searchReady: searchReady(), running: [...running] };
  }
  function configure(input) {
    const config = { ...state.config };
    for (const key of ['leadsEnabled', 'auditEnabled']) {
      if (typeof input[key] === 'boolean') config[key] = input[key];
    }
    for (const key of ['query', 'location', 'country', 'language']) {
      if (typeof input[key] === 'string') config[key] = input[key].trim().slice(0, 200);
    }
    for (const key of ['leadDays', 'auditDays']) {
      if ([1, 3, 7, 14, 30].includes(input[key])) config[key] = input[key];
    }
    if (!/^[a-z]{2}$/.test(config.country) || !/^[a-z]{2}$/.test(config.language)) throw new Error('Use two-letter country and language codes');
    if (config.leadsEnabled && (!config.query || !config.location)) throw new Error('Set the target companies and the search region');
    if (config.auditEnabled && !business()?.website) throw new Error('Save the website in the business profile');
    if (typeof input.auditPaths === 'string') {
      const paths = [...new Set(input.auditPaths.split(/\r?\n/).map(path => path.trim()).filter(Boolean))];
      if (paths.length > 9 || paths.some(path => !/^\/(?!\/)[^?#\\\s]{1,199}$/.test(path))) {
        throw new Error('Enter up to nine paths on this site, one per line (e.g. /contact)');
      }
      config.auditPaths = paths;
    }
    const old = state.config;
    const jobs = { ...state.jobs };
    if ((!old.leadsEnabled && config.leadsEnabled) ||
        ['query', 'location', 'country', 'language'].some(key => config[key] !== old[key])) delete jobs.leads;
    if ((!old.auditEnabled && config.auditEnabled) || JSON.stringify(old.auditPaths) !== JSON.stringify(config.auditPaths)) delete jobs.audit;
    save({ ...state, config, jobs });
    return snapshot();
  }

  async function run(kind) {
    if (!['leads', 'audit'].includes(kind)) throw new Error('Unknown automation');
    if (running.has(kind)) throw new Error('This automation is already running');
    const config = state.config;
    const ownSite = business()?.website || '';
    if (kind === 'leads' && (!config.query || !config.location || !searchReady())) {
      throw new Error('Set a search query and region and connect the SERP provider');
    }
    if (kind === 'audit' && !ownSite) throw new Error('Save the website in the business profile');
    const at = Date.now();
    const source = kind === 'audit' ? auditSource(ownSite, config) : searchSource(config);
    running.add(kind);
    try {
      save({ ...state, jobs: { ...state.jobs, [kind]: { at, source, status: 'running' } } });
      if (kind === 'audit') {
        const pages = [];
        for (const url of new Set([ownSite, ...(config.auditPaths ?? []).map(path => new URL(path, ownSite).href)])) {
          try { pages.push(await audit(url)); }
          catch (error) { pages.push({ url, error: error.message, findings: [] }); }
        }
        save({ ...state, audits: [{ at, pages }, ...state.audits].slice(0, 30),
          jobs: { ...state.jobs, audit: { at, source, status: pages.every(page => page.error) ? 'error' : 'ok' } } });
      } else {
        const results = await search(config);
        const candidates = new Map(state.leads.map(item => [item.domain, item]));
        let added = 0;
        const ownDomain = domainOf(ownSite);
        for (const result of results) {
          let link;
          try { link = new URL(result.url); } catch { continue; }
          const domain = domainOf(link.href);
          if (!['http:', 'https:'].includes(link.protocol) || link.username || link.password ||
              !domain || domain === ownDomain || domain.endsWith('.' + ownDomain) || candidates.has(domain)) continue;
          const title = typeof result.title === 'string' ? result.title.trim().slice(0, 160) : '';
          candidates.set(domain, { at, title: title || domain, domain, url: link.href, query: config.query, location: config.location });
          added++;
        }
        save({ ...state, leads: [...candidates.values()].sort((a, b) => b.at - a.at).slice(0, 500),
          jobs: { ...state.jobs, leads: { at, source, status: 'ok', added } } });
      }
    } catch (error) {
      save({ ...state, jobs: { ...state.jobs, [kind]: { at, source, status: 'error', error: error.message } } });
      throw error;
    } finally { running.delete(kind); }
    return snapshot();
  }

  function tick(now = Date.now()) {
    const { config, jobs } = state;
    const website = business()?.website;
    if (config.auditEnabled && website && !running.has('audit') &&
        (jobs.audit?.source !== auditSource(website, config) || now - (jobs.audit?.at || 0) >= config.auditDays * day)) {
      void run('audit').catch(() => {});
    }
    if (config.leadsEnabled && searchReady() && !running.has('leads') &&
        (jobs.leads?.source !== searchSource(config) || now - (jobs.leads?.at || 0) >= config.leadDays * day)) {
      void run('leads').catch(() => {});
    }
  }
  return { snapshot, configure, run, tick };
}
