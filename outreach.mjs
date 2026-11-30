import { randomUUID } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const outreachStages = [
  ['prospect', 'Prospect'],
  ['pitched', 'Pitched'],
  ['negotiating', 'Negotiating'],
  ['live', 'Live backlink'],
  ['missing', 'Missing backlink'],
  ['declined', 'Declined'],
];

export const outreachTypes = [
  ['guest_post', 'Guest article'],
  ['directory', 'Industry directory'],
  ['resource_page', 'Resource page'],
  ['pr_mention', 'PR / media mention'],
  ['partnership', 'Partner / co-marketing'],
];

const validStages = new Set(outreachStages.map(([key]) => key));
const validTypes = new Set(outreachTypes.map(([key]) => key));
export const outreachAwaitingReply = browser => ['submitted', 'submitting', 'unknown', 'captcha_after_submit', 'login_after_submit'].includes(browser?.state);
export const outreachBrowserNeedsUser = state => ['captcha', 'captcha_after_submit', 'login', 'login_after_submit'].includes(state);

function text(value, max, label, required = false) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new Error('Specify ' + label);
    return '';
  }
  if (typeof value !== 'string') throw new Error('Invalid value for ' + label);
  const trimmed = value.trim();
  if (required && !trimmed) throw new Error('Specify ' + label);
  if (trimmed.length > max) throw new Error(label + ' must be up to ' + max + ' characters');
  return trimmed;
}

function optionalUrl(value, label) {
  const raw = text(value, 1000, label);
  if (!raw) return '';
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(label + ' must be a valid HTTP or HTTPS URL');
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error(label + ' must use HTTP or HTTPS');
  }
  return parsed.href;
}

function normalizeDomain(raw, urlFallback) {
  const cleaned = text(raw, 200, 'domain').toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
  if (cleaned) {
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(cleaned)) throw new Error('Enter a valid domain (e.g. example.com)');
    return cleaned;
  }
  if (urlFallback) {
    return new URL(urlFallback).hostname.toLowerCase().replace(/^www\./, '');
  }
  throw new Error('Specify a domain or page URL');
}

export function buildOutreachPitch(prospect, business = {}) {
  const greeting = prospect.contactName ? 'Hi ' + prospect.contactName + ',' : 'Hello,';
  const company = business.company || 'our team';
  const website = business.website ? ' (' + business.website + ')' : '';
  const target = prospect.targetPage || business.website || '[your target URL]';
  const subjectByType = {
    guest_post: 'Guest article idea for ' + prospect.domain,
    directory: 'Listing request for ' + (business.company || 'our business') + ' on ' + prospect.domain,
    resource_page: 'Resource suggestion for ' + prospect.domain,
    pr_mention: 'Expert quote / data for ' + prospect.domain,
    partnership: 'Content partnership idea with ' + prospect.domain,
  };
  const bodyByType = {
    guest_post: `I enjoy the content on ${prospect.domain} and would love to contribute an original, practical guide for your readers. We can cover a topic relevant to ${business.audience || 'your audience'} with actionable examples and zero fluff.`,
    directory: `I noticed your directory on ${prospect.domain} and would like to submit ${company}${website} for inclusion. ${business.summary || 'We provide practical solutions in ' + (business.industry || 'our industry') + '.'}`,
    resource_page: `I came across your resource page${prospect.url ? ' (' + prospect.url + ')' : ''} and thought our guide at ${target} could be a helpful addition for your readers.`,
    pr_mention: `We work in ${business.industry || 'this space'} at ${company}${website} and would be glad to share first-hand insights, quotes, or data for upcoming pieces on ${prospect.domain}.`,
    partnership: `I think ${company}${website} and ${prospect.domain} serve complementary audiences. Would you be open to a co-authored guide, case study, or newsletter swap?`,
  };
  return [
    'Subject: ' + (subjectByType[prospect.type] ?? subjectByType.guest_post),
    '',
    greeting,
    '',
    bodyByType[prospect.type] ?? bodyByType.guest_post,
    prospect.anchorText ? 'Suggested reference: ' + prospect.anchorText + ' — ' + target : 'Reference page: ' + target,
    '',
    'Would this be a fit for your editorial calendar?',
    '',
    'Best regards,',
    company,
  ].join('\n');
}

export function outreachStore(folder) {
  const file = fileURLToPath(new URL('outreach.json', folder));
  const discoveryFile = fileURLToPath(new URL('outreach-discovery.json', folder));
  let discovery = { enabled: false, topic: '', targetPage: '', lastAttempt: 0 };
  try { discovery = { ...discovery, ...JSON.parse(readFileSync(discoveryFile, 'utf8')) }; }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  let items;
  try {
    items = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    items = [];
  }

  function save(next) {
    writeFileSync(file + '.tmp', JSON.stringify(next, null, 2));
    renameSync(file + '.tmp', file);
    items = next;
  }

  return {
    discovery: () => discovery,
    configureDiscovery(input) {
      const topic = text(input.topic, 120, 'search topic');
      const targetPage = optionalUrl(input.targetPage, 'Target page URL');
      if (input.enabled === true && (!topic || !targetPage)) throw new Error('Specify a search topic and target URL');
      const changed = topic !== discovery.topic || targetPage !== discovery.targetPage;
      const browserEnabled = input.browserEnabled === undefined ? discovery.browserEnabled === true : input.browserEnabled === true;
      if (browserEnabled && !targetPage) throw new Error('Specify the target page for Chrome');
      return this.saveDiscovery({
        enabled: input.enabled === true, topic, targetPage,
        browserEnabled,
        monitorLinks: typeof input.monitorLinks === 'boolean' ? input.monitorLinks : discovery.monitorLinks === true,
        ...(typeof input.webmailProvider === 'string' && {
          webmailProvider: input.webmailProvider,
          ...(input.webmailProvider !== discovery.webmailProvider && { webmailStatus: null }),
        }),
        ...(input.browserSender && { browserSender: {
          name: text(input.browserSender.name, 160, 'sender name'),
          email: text(input.browserSender.email, 200, 'reply email'),
        } }),
        ...(changed && { nextQuery: 0, lastError: '', lastAdded: 0 }),
      });
    },
    saveDiscovery(patch) {
      const next = { ...discovery, ...patch };
      writeFileSync(discoveryFile + '.tmp', JSON.stringify(next, null, 2));
      renameSync(discoveryFile + '.tmp', discoveryFile);
      discovery = next;
      return next;
    },
    list() {
      return [...items].sort((a, b) => b.updatedAt - a.updatedAt);
    },
    find(id) {
      return items.find(item => item.id === id);
    },
    update(input, previous, now = Date.now(), source) {
      const url = optionalUrl(input.url, 'Prospect URL');
      const domain = normalizeDomain(input.domain, url);
      const stage = validStages.has(input.stage) ? input.stage : 'prospect';
      const type = validTypes.has(input.type) ? input.type : 'guest_post';
      const liveUrl = optionalUrl(input.liveUrl, 'Live backlink URL');
      if (stage === 'live' && !liveUrl) {
        throw new Error('Specify the live backlink URL when marking as live');
      }
      const contactEmail = text(input.contactEmail, 200, 'contact email');
      if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
        throw new Error('Enter a valid contact email');
      }
      const record = {
        id: previous?.id ?? randomUUID(),
        domain,
        url,
        contactName: text(input.contactName, 120, 'contact name'),
        contactEmail,
        type,
        stage,
        targetPage: optionalUrl(input.targetPage, 'Target page URL'),
        anchorText: text(input.anchorText, 160, 'anchor text'),
        liveUrl,
        notes: text(input.notes, 2000, 'notes'),
        ...((previous?.source || source) && { source: previous?.source || source }),
        ...(previous?.browser && { browser: previous.browser }),
        ...(previous?.verification && { verification: previous.verification }),
        ...(previous?.mailCandidate && { mailCandidate: previous.mailCandidate }),
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
        version: (previous?.version ?? 0) + 1,
      };
      const next = previous
        ? items.map(item => item.id === previous.id ? record : item)
        : [...items, record];
      save(next);
      return record;
    },
    remove(id) {
      const exists = items.some(item => item.id === id);
      if (!exists) return false;
      save(items.filter(item => item.id !== id));
      return true;
    },
    recordBrowser(id, browser) {
      const current = items.find(item => item.id === id);
      if (!current) return null;
      const now = Date.now();
      const updated = { ...current, browser: { ...browser, at: now }, updatedAt: now, version: current.version + 1 };
      save(items.map(item => item.id === id ? updated : item));
      return updated;
    },
    recordVerification(id, verification) {
      const current = items.find(item => item.id === id);
      if (!current) return null;
      const updated = {
        ...current,
        ...(verification.state === 'found' && { stage: 'live', liveUrl: verification.url }),
        ...(verification.state === 'missing' && verification.confirmedMissing && { stage: 'missing' }),
        verification,
        updatedAt: Date.now(),
        version: current.version + 1,
      };
      save(items.map(item => item.id === id ? updated : item));
      return updated;
    },
    recordMailCandidate(id, url) {
      const current = items.find(item => item.id === id);
      if (!current || current.stage !== 'prospect' || !outreachAwaitingReply(current.browser) || current.mailCandidate?.url === url) return;
      const now = Date.now();
      const updated = { ...current, mailCandidate: { url, at: now }, updatedAt: now, version: current.version + 1 };
      save(items.map(item => item.id === id ? updated : item));
      return updated;
    },
  };
}
