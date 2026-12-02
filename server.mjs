import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { settingsStore } from './settings.mjs';
import { contractSections, prepare, workflows } from './automation.mjs';
import { decision, record } from './task-flow.mjs';
import { dealsStore, stages } from './deals.mjs';
import { dealAnalytics } from './deal-analytics.mjs';
import { reconcileFollowups } from './deal-followups.mjs';
import { quoteSnapshot, renderQuote } from './quote-document.mjs';
import { publishText, telegramDestination } from './telegram.mjs';
import { channelOrder, listSocialChannels, normalizeImageUrl, publishToChannel, readChannelConfig, socialChannels, validatePost } from './social-channels.mjs';
import { searchConsoleConfigured, searchConsolePageDecay, searchConsoleQueryRows, searchConsoleReport } from './search-console.mjs';
import { renderSeoReportHtml } from './seo-report.mjs';
import { articleBacklink, cmsPlatforms, listCmsPlatforms, publishArticle, readCmsConfig } from './cms-publish.mjs';
import { buildOutreachPitch, outreachAwaitingReply, outreachBrowserNeedsUser, outreachStages, outreachStore, outreachTypes } from './outreach.mjs';
import { outreachChrome } from './outreach-chrome.mjs';
import { growthAutomation } from './growth-automation.mjs';
import { publicationUrl } from './chrome-gmail/match.mjs';
import { webmailProviders } from './outreach-webmail.mjs';
import { aiConfigured, aiProviders, generateDraft, generateText, listAiProviders, listModelPresets, readAiPreferences, saveAiPreferences } from './ai-draft.mjs';
import { briefContext, briefPrompt, templateBrief } from './content-brief.mjs';
import { alertsStore, decayAlertText, decayMemory, dropAlertText, overtakeAlertText, testText, weeklyDigestText, weeklyDue } from './alerts.mjs';
import { aiVisibilityPrompt, aiVisibilityStore, suggestPrompts } from './ai-visibility.mjs';
import { requestBudget, usageReport, validRequestLimit } from './ai-usage.mjs';
import { backlinkStore } from './backlink-checks.mjs';
import { goalMeasurements, goalStore } from './goals.mjs';
import { kpiCategories, kpisStore } from './kpis.mjs';
import { maxPdfBytes, readSignature, sendSignature, signatureConfig, signedPdf, validRequestId, validateSubmission } from './dropbox-sign.mjs';
import { createProcess, processTemplates, releaseProcessSteps } from './processes.mjs';
import { chatPersonas, chatWithBusiness } from './chat.mjs';
import { financeStore, invoiceStatuses, renderInvoiceHtml, transactionCategories } from './finance.mjs';
import { timetrackerStore } from './timetracker.mjs';
import { wikiCategories, wikiStore, wikiTemplates } from './wiki.mjs';
import { clientsStore, clientStatuses, enrichClient360, renderClientPortalHtml } from './clients.mjs';
import { ruleActions, ruleRecipes, rulesStore, ruleTriggers } from './rules.mjs';
import { billingTypes, catalogStore } from './catalog.mjs';
import { formsStore, renderPublicFormHtml } from './forms.mjs';
import { bookingsStore, renderBookingIcs, renderPublicBookingHtml } from './bookings.mjs';
import { ticketPriorities, ticketsStore, ticketStatuses } from './tickets.mjs';
import { proposalsStore, proposalStatuses, renderPublicProposalHtml } from './proposals.mjs';
import { memberStatuses, teamStore } from './team.mjs';
import { projectsStore, projectStatuses } from './projects.mjs';
import { webhookEvents, webhooksStore } from './webhooks.mjs';
import { competitorsStore, threatLevels } from './competitors.mjs';
import { renderPublicSurveyHtml, surveysStore } from './surveys.mjs';
import { inventoryStore } from './inventory.mjs';
import { vendorsStore } from './vendors.mjs';
import { campaignsStore } from './campaigns.mjs';
import { okrsStore } from './okrs.mjs';
import { renderExecutiveReportHtml } from './executive-report.mjs';
import { meetingsStore } from './meetings.mjs';
import { contractsStore, contractTypes } from './contracts.mjs';
import { keywordsStore, searchEngines } from './keywords.mjs';
import { contentChannels, contentPlanStore, contentStatuses, contentTypes } from './content-plan.mjs';
import { annotationKinds, annotationsStore } from './annotations.mjs';
import { publicText } from './public-i18n.mjs';
import { domainOf, fetchSerp, makeSnapshot, serpAnalysis, serpOvertakes, serpProviders, serpStore } from './serp-tracking.mjs';
import { composeReportMessage, deliverReport, reportDue, reportScheduleStore, smtpConfig, smtpProfileName } from './report-schedule.mjs';
import { autonomousRunner } from './autonomous-runner.mjs';

const folder = process.env.BUSINESS_DATA_DIR
  ? pathToFileURL(resolve(process.env.BUSINESS_DATA_DIR) + sep)
  : new URL('./data/', import.meta.url);
mkdirSync(folder, { recursive: true });
const settings = settingsStore(folder);
const backlinks = backlinkStore(folder);
const goals = goalStore(folder);
const outreach = outreachStore(folder);
const runOutreachChrome = outreachChrome(fileURLToPath(new URL('outreach-chrome/', folder)));
let outreachBrowserBusy = false;
const autonomous = autonomousRunner(folder, {
  getBusiness: () => settings.list().find(item => item.name === 'Business profile')?.parameters ?? {},
  getOutreach: () => outreach.list(),
  getServerPort: () => Number(process.env.BUSINESS_PORT) || 4173,
  getImapConfig: () => {
    const profile = settings.list().find(item => item.name === 'Email (IMAP)');
    if (!profile) return null;
    const { host, user, mailbox = 'INBOX', port = 993 } = profile.parameters || {};
    const password = settings.readSecret('Email (IMAP)', 'PASSWORD');
    if (typeof host !== 'string' || !host.trim() || typeof user !== 'string' || !user.trim() || !password) return null;
    return { host: host.trim(), port: Number(port) || 993, user: user.trim(), mailbox: String(mailbox || 'INBOX').trim() || 'INBOX', password };
  },
  notify: async text => {
    const dest = telegramDestination(settings);
    const token = dest ? settings.readSecret('Telegram', 'BOT_TOKEN') : '';
    if (dest && token) await publishText(token, dest, text);
  },
  recordSite: (item, status) => {
    const targetPage = settings.list().find(s => s.name === 'Business profile')?.parameters?.website || outreach.discovery().targetPage || 'https://www.clean-riesa.de/';
    const existing = outreach.list().find(p => p.domain === item.domain);
    const notePrefix = status === 'live'
      ? '[Авто-агент: LIVE] '
      : status === 'submitted'
        ? '[Авто-агент: отправлено] '
        : status === 'captcha'
          ? '[Авто-агент: нужна CAPTCHA/ручная проверка] '
          : '[Авто-агент: пропуск] ';
    try {
      if (existing) {
        if (status === 'live' && existing.stage !== 'live') {
          outreach.update({ ...existing, stage: 'live', liveUrl: item.url || existing.url, notes: (notePrefix + (item.note || existing.notes || '')).trim().slice(0, 1000) }, existing.id, Date.now(), 'autonomous');
        }
        return;
      }
      outreach.update({
        domain: item.domain,
        url: item.url || ('https://' + item.domain),
        liveUrl: status === 'live' ? (item.url || ('https://' + item.domain)) : '',
        targetPage,
        type: 'directory',
        stage: status === 'live' ? 'live' : status === 'submitted' ? 'pitched' : 'prospect',
        notes: (notePrefix + (item.note || '')).trim().slice(0, 1000),
      }, undefined, Date.now(), 'autonomous');
    } catch {}
  },
});
const kpis = kpisStore(folder);
const deals = dealsStore(folder);
const finance = financeStore(folder);
const timetracker = timetrackerStore(folder);
const wiki = wikiStore(folder);
const clients = clientsStore(folder);
const rules = rulesStore(folder);
const catalog = catalogStore(folder);
const forms = formsStore(folder);
const bookings = bookingsStore(folder);
const tickets = ticketsStore(folder);
const proposals = proposalsStore(folder);
const team = teamStore(folder);
const projects = projectsStore(folder);
const webhooks = webhooksStore(folder);
const competitors = competitorsStore(folder);
const surveys = surveysStore(folder);
const inventory = inventoryStore(folder);
const vendors = vendorsStore(folder);
const campaigns = campaignsStore(folder);
const okrs = okrsStore(folder);
const meetings = meetingsStore(folder);
const contracts = contractsStore(folder);
const keywords = keywordsStore(folder);
const contentPlan = contentPlanStore(folder);
const annotations = annotationsStore(folder);
const serp = serpStore(folder);
const reportSchedule = reportScheduleStore(folder);
const alerts = alertsStore(folder);
const aiVisibility = aiVisibilityStore(folder);
let aiVisJob = { running: false, done: 0, total: 0, errors: [], startedAt: 0, finishedAt: 0 };
async function runAiVisibility(promptIds, lang) {
  if (aiVisJob.running) return aiVisJob;
  const state = aiVisibility.get();
  if (!state.config.brand) throw new Error('Enter your brand and competitors first');
  if (!aiConfigured(settings)) throw new Error('Configure an AI provider (OpenAI, Gemini, or Anthropic) in Integration settings');
  const queue = state.prompts.filter(p => !promptIds?.length || promptIds.includes(p.id)).slice(0, 20);
  if (!queue.length) throw new Error('Add at least one prompt');
  aiVisJob = { running: true, done: 0, total: queue.length, errors: [], startedAt: Date.now(), finishedAt: 0 };
  void (async () => {
    const country = businessRecord()?.parameters?.country || '';
    for (const prompt of queue) {
      if (openAiBudget().nextAt !== null) { aiVisJob.errors.push({ prompt: prompt.text, error: 'ai_limit' }); break; }
      try {
        const result = await generateText(settings, aiVisibilityPrompt(prompt.text, { country, lang }));
        aiVisibility.recordRun(prompt.id, { answer: result.text, provider: result.provider, model: result.model });
      } catch (error) { aiVisJob.errors.push({ prompt: prompt.text, error: error.message }); }
      aiVisJob.done += 1;
    }
    aiVisJob.running = false;
    aiVisJob.finishedAt = Date.now();
  })();
  return aiVisJob;
}
function telegramBotReady() {
  return Boolean(settings.list().find(item => item.name === 'Telegram')?.keys.includes('BOT_TOKEN'));
}
async function sendAlert(text) {
  const state = alerts.get();
  if (!text || !state.chatId) return { state: 'skipped' };
  let token;
  try { token = settings.readSecret('Telegram', 'BOT_TOKEN')?.trim(); } catch {}
  if (!token) return { state: 'no_bot' };
  const result = await publishText(token, state.chatId, text.slice(0, 4000));
  alerts.mark({ lastSent: { at: Date.now(), state: result.state, code: result.code ?? null } });
  return result;
}
function seoReportHtml(lang) {
  return renderSeoReportHtml({
    lang, business: businessRecord()?.parameters ?? {}, summary: keywords.summary(), keywords: keywords.list(),
    opportunities: keywords.opportunities(), content: contentPlan.list(), syncMeta: keywords.syncMeta(), annotations: annotations.list(),
    serp: { analysis: serpAnalysis(serp.get(), keywords.list(), serpOwnDomain(), serpCompetitors()), lastRunAt: serp.get().lastRunAt, depth: serp.get().config.depth },
  });
}
/* ---------- Competitor rank tracking (SERP API) ---------- */
let serpJob = { running: false, done: 0, total: 0, errors: [], startedAt: 0, finishedAt: 0 };
function serpOwnDomain() {
  return domainOf(businessRecord()?.parameters?.website) || domainOf(aiVisibility.get().config.domain);
}
function serpCompetitors() {
  const own = serpOwnDomain();
  const out = new Map();
  const add = (name, domain) => { const d = domainOf(domain); if (d && d !== own && !out.has(d)) out.set(d, { name: String(name || d).slice(0, 80), domain: d }); };
  for (const c of competitors.list()) add(c.name, c.website);
  for (const c of aiVisibility.get().config.competitors || []) add(c.name, c.domain);
  for (const d of serp.get().config.extraDomains || []) add(d, d);
  return [...out.values()].slice(0, 10);
}
function serpCredentials(provider) {
  const meta = serpProviders[provider];
  const profile = settings.list().find(item => item.name === meta?.profile);
  if (!profile || !meta.keys.every(k => profile.keys.includes(k))) return null;
  try {
    if (provider === 'serper') { const apiKey = settings.readSecret('Serper', 'API_KEY')?.trim(); return apiKey ? { apiKey } : null; }
    const login = typeof profile.parameters?.login === 'string' ? profile.parameters.login.trim() : '';
    const password = settings.readSecret('DataForSEO', 'PASSWORD')?.trim();
    return login && password ? { login, password } : null;
  } catch { return null; }
}
function serpQueue(ids) {
  const max = serp.get().config.maxKeywords || 100;
  return keywords.list().filter(k => k.engine === 'google' && (!ids?.length || ids.includes(k.id))).slice(0, max);
}
let outreachDiscoveryRunning = false;
async function discoverOutreach() {
  const settingsForSearch = outreach.discovery();
  const { topic, targetPage } = settingsForSearch;
  if (!topic || !targetPage) throw new Error('Save a search topic and target URL first');
  if (outreachDiscoveryRunning) throw new Error('Outreach discovery is already running');
  const config = serp.get().config;
  const credentials = serpCredentials(config.provider);
  if (!credentials) throw new Error('Connect a SERP provider in Integration settings');
  outreachDiscoveryRunning = true;
  try {
    outreach.saveDiscovery({ lastAttempt: Date.now(), lastError: '' });
    const queries = [
      ['guest_post', '"write for us"'],
      ['guest_post', '"submit a guest post"'],
      ['directory', '"submit a listing"'],
      ['resource_page', '"suggest a resource"'],
    ];
    const [type, phrase] = queries[(settingsForSearch.nextQuery || 0) % queries.length];
    const results = await fetchSerp(config.provider, credentials, { ...config, keyword: topic + ' ' + phrase, depth: 10 });
    const current = outreach.discovery();
    if (current.topic !== topic || current.targetPage !== targetPage) return current;
    const seen = new Set([
      domainOf(targetPage),
      ...outreach.list().map(item => item.domain),
      ...backlinks.linkedSources(targetPage).map(domainOf),
      ...tasks.filter(task => task.cmsPublication?.backlink?.target === targetPage &&
        task.cmsPublication.state === 'published' && task.cmsPublication.cmsStatus === 'publish')
        .map(task => domainOf(task.cmsPublication.postUrl || task.inputs?.backlink?.domain)),
    ]);
    let added = 0;
    for (const result of results) {
      const domain = domainOf(result.url);
      if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain) || seen.has(domain) || !/^https?:\/\//i.test(result.url)) continue;
      const url = new URL(result.url);
      if (url.username || url.password) continue;
      outreach.update({ domain, url: result.url, targetPage, type, notes: 'Search candidate. Confirm the submission requirements on the source page.' }, undefined, Date.now(), 'search');
      seen.add(domain);
      added++;
    }
    return outreach.saveDiscovery({ lastAdded: added, nextQuery: ((settingsForSearch.nextQuery || 0) + 1) % queries.length });
  } catch (error) {
    outreach.saveDiscovery({ lastError: error.message });
    throw error;
  } finally {
    outreachDiscoveryRunning = false;
  }
}
let nextOutreachBrowserCheck = 0;
let nextOutreachMailCheck = 0;
let outreachMailBusy = false;
const validOutreachEmail = value => /^[^\s@]+@[^\s@]+$/.test(value);

function outreachBrowserData(prospect, sender) {
  const business = businessRecord()?.parameters ?? {};
  return {
    website: prospect.targetPage,
    company: business.company,
    description: business.summary,
    category: business.industry,
    name: typeof sender.name === 'string' ? sender.name.trim().slice(0, 160) : '',
    email: typeof sender.email === 'string' ? sender.email.trim().slice(0, 200) : '',
  };
}

async function processOutreachBrowser(prospect, data, action) {
  const identity = { placementUrl: prospect.url, targetPage: prospect.targetPage };
  if (action === 'submit') {
    identity.submittedAt = Date.now();
    outreach.recordBrowser(prospect.id, { ...identity, state: 'submitting' });
  } else if (action === 'response') {
    identity.submittedAt = prospect.browser.submittedAt ?? prospect.browser.at;
  }
  const result = await runOutreachChrome(prospect, data, action);
  return outreach.recordBrowser(prospect.id, { ...identity, ...result });
}

async function verifyOutreachPublication(prospect, url, monitor = false) {
  const result = await runOutreachChrome({ ...prospect, url }, { website: prospect.targetPage }, 'verify');
  if (outreach.find(prospect.id)?.version !== prospect.version) return null;
  const samePublication = result.url === prospect.liveUrl && result.url === url;
  const previous = prospect.verification;
  const confirmedMissing = monitor && result.state === 'missing' && samePublication && previous?.state === 'missing' &&
    previous.requestedUrl === url && previous.targetPage === prospect.targetPage && Date.now() - previous.at >= day;
  if (result.state === 'found' || (confirmedMissing && prospect.stage === 'live')) {
    backlinks.add({ source: result.url, target: prospect.targetPage, count: result.count, samples: result.samples });
  }
  return outreach.recordVerification(prospect.id, {
    ...result, requestedUrl: url, targetPage: prospect.targetPage, at: Date.now(),
    ...(confirmedMissing && { confirmedMissing: true }),
  });
}

function pendingOutreachMail() {
  return outreach.list().filter(item => item.stage === 'prospect' && outreachAwaitingReply(item.browser) &&
    item.browser.targetPage === item.targetPage && item.browser.placementUrl === item.url);
}

async function checkOutreachWebmail(provider, interactive) {
  outreachBrowserBusy = true;
  try {
    const pending = pendingOutreachMail();
    const result = await runOutreachChrome.mailbox(provider, interactive);
    if (outreach.discovery().webmailProvider !== provider) return outreach.discovery();
    let matched = 0;
    if (result.messages?.length && pending.length) {
      const { publicationsFromMail } = await import('./outreach-mail.mjs');
      for (const message of result.messages) {
        for (const { id, url } of publicationsFromMail(message, pending, message.receivedAt)) {
          if (outreach.find(id)?.version !== pending.find(item => item.id === id)?.version) continue;
          if (outreach.recordMailCandidate(id, url)) matched++;
        }
      }
    }
    if (matched) nextOutreachBrowserCheck = 0;
    return outreach.saveDiscovery({ webmailStatus: { state: result.state, url: result.url, matched, at: Date.now() } });
  } catch {
    if (outreach.discovery().webmailProvider !== provider) return outreach.discovery();
    return outreach.saveDiscovery({ webmailStatus: { state: 'error', at: Date.now() } });
  } finally { outreachBrowserBusy = false; }
}

async function dispatchOutreachMail(now = Date.now()) {
  if (outreachMailBusy || now < nextOutreachMailCheck) return;
  const discovery = outreach.discovery();
  if (discovery.chromeGmail?.account) return;
  const provider = discovery.webmailProvider;
  if (provider && outreachBrowserBusy) return;
  nextOutreachMailCheck = now + 5 * 60_000;
  const pending = pendingOutreachMail();
  if (!pending.length) return;
  if (provider) {
    await checkOutreachWebmail(provider, false);
    return;
  }
  const profile = settings.list().find(item => item.name === 'Email (IMAP)');
  if (profile?.parameters?.enabled !== true) return;
  const { host, user, mailbox = 'INBOX', port = 993 } = profile.parameters;
  outreachMailBusy = true;
  try {
    if (typeof host !== 'string' || !/^[a-z0-9.-]+$/i.test(host) || typeof user !== 'string' || !user.trim() ||
        typeof mailbox !== 'string' || !mailbox.trim() || !Number.isInteger(port) || port < 1 || port > 65535) {
      outreach.saveDiscovery({ mailStatus: 'Check the Email (IMAP) settings' });
      return;
    }
    const password = settings.readSecret('Email (IMAP)', 'PASSWORD');
    if (!password) {
      outreach.saveDiscovery({ mailStatus: 'Add PASSWORD to Email (IMAP) settings' });
      return;
    }
    const { scanOutreachMailbox } = await import('./outreach-mail.mjs');
    await scanOutreachMailbox({ host, port, user, mailbox, password }, ({ id, url }) => {
      const current = outreach.find(id);
      if (current?.version === pending.find(item => item.id === id)?.version) outreach.recordMailCandidate(id, url);
    });
    outreach.saveDiscovery({ mailStatus: 'Mailbox checked', mailCheckedAt: now });
  } catch (error) {
    outreach.saveDiscovery({ mailStatus: error.code === 'ERR_MODULE_NOT_FOUND'
      ? 'Install the project dependencies with npm ci to enable IMAP'
      : 'Could not read the IMAP mailbox. Check the connection and credentials.' });
  } finally {
    outreachMailBusy = false;
  }
}

function outreachQueue() {
  const pending = outreach.list().filter(item => item.stage === 'prospect' && item.url && item.targetPage &&
    item.targetPage === outreach.discovery().targetPage);
  return {
    captcha: pending.find(item => outreachBrowserNeedsUser(item.browser?.state)),
    next: pending.filter(item => item.source === 'search' && ['directory', 'resource_page'].includes(item.type) && !item.browser)
      .sort((a, b) => a.createdAt - b.createdAt)[0],
  };
}

async function dispatchOutreachBrowser(now = Date.now()) {
  if (outreachBrowserBusy || now < nextOutreachBrowserCheck) return;
  nextOutreachBrowserCheck = now + 60_000;
  const config = outreach.discovery();
  const mailEnabled = config.chromeGmail?.account || config.webmailProvider ||
    settings.list().some(item => item.name === 'Email (IMAP)' && item.parameters?.enabled === true);
  const candidates = outreach.list();
  const publication = mailEnabled && candidates.find(item => item.stage === 'prospect' && item.mailCandidate &&
    item.browser?.targetPage === item.targetPage && item.browser?.placementUrl === item.url &&
    (item.verification?.requestedUrl !== item.mailCandidate.url || item.verification.at < item.mailCandidate.at));
  const recheck = !publication && config.monitorLinks && candidates.filter(item => {
    if (!['live', 'missing'].includes(item.stage) || !item.liveUrl || !item.targetPage) return false;
    const previous = item.verification;
    const interval = item.stage === 'live' && previous?.state === 'missing' ? day : 7 * day;
    return now - (previous?.at ?? 0) >= interval;
  }).sort((a, b) => (a.verification?.at ?? 0) - (b.verification?.at ?? 0))[0];
  if (publication || recheck) {
    outreachBrowserBusy = true;
    const prospect = publication || recheck;
    const url = publication ? publication.mailCandidate.url : recheck.liveUrl;
    try { await verifyOutreachPublication(prospect, url, Boolean(recheck)); }
    catch {
      if (outreach.find(prospect.id)?.version === prospect.version) {
        outreach.recordVerification(prospect.id, { state: 'review', requestedUrl: url, url, at: now });
      }
    } finally { outreachBrowserBusy = false; }
    return;
  }
  if (!config.browserEnabled) return;
  const { next } = outreachQueue();
  if (!next) return;
  outreachBrowserBusy = true;
  try {
    const data = outreachBrowserData(next, config.browserSender ?? {});
    if (!data.name || !validOutreachEmail(data.email)) throw new Error('Save a valid sender name and email for Chrome');
    const filled = await processOutreachBrowser(next, data, 'fill');
    const current = outreach.find(next.id);
    if (filled?.browser?.state === 'filled' && current?.version === filled.version &&
        current.stage === 'prospect' && current.url === next.url && current.targetPage === next.targetPage &&
        outreach.discovery().browserEnabled && outreach.discovery().targetPage === current.targetPage) {
      await processOutreachBrowser(current, data, 'submit');
    }
    if (config.browserError) outreach.saveDiscovery({ browserError: '' });
  } catch (error) {
    outreach.saveDiscovery({ browserError: error.message });
  } finally {
    outreachBrowserBusy = false;
  }
}
function runSerpCheck(ids) {
  if (serpJob.running) return serpJob;
  const config = serp.get().config;
  const credentials = serpCredentials(config.provider);
  if (!credentials) throw new Error(`Connect ${serpProviders[config.provider].label} in Integration settings first`);
  const own = serpOwnDomain();
  if (!own) throw new Error('Enter your website in the business profile first');
  const queue = serpQueue(ids);
  if (!queue.length) throw new Error('Add Google keywords to track first');
  serpJob = { running: true, done: 0, total: queue.length, errors: [], startedAt: Date.now(), finishedAt: 0 };
  void (async () => {
    for (const k of queue) {
      try {
        const results = await fetchSerp(config.provider, credentials, { keyword: k.phrase, country: config.country, language: config.language, location: config.location, depth: config.depth, device: config.device });
        serp.record(k.id, makeSnapshot(results, own));
      } catch (error) {
        serpJob.errors.push({ keyword: k.phrase, error: error.message });
        if (/API key|credits|Payment|did not respond|location/i.test(error.message)) break; // the rest would fail the same way
      }
      serpJob.done += 1;
    }
    serp.prune(keywords.list().map(k => k.id));
    try {
      const alertState = alerts.get();
      const checked = new Set(queue.map(k => k.id));
      const events = serpOvertakes(serp.get(), keywords.list().filter(k => checked.has(k.id)), own, serpCompetitors());
      serpJob.overtakes = events.length;
      if (events.length && alertState.enabled && alertState.notifyOvertake !== false) {
        void sendAlert(overtakeAlertText(events, { lang: alertState.lang, company: businessRecord()?.parameters?.company || '' }))
          .catch(error => console.error('Failed to send overtake alert:', error.message));
      }
    } catch (error) { console.error('Overtake check failed:', error.message); }
    serpJob.running = false;
    serpJob.finishedAt = Date.now();
  })();
  return serpJob;
}
let reportSendRunning = null;
/** Build and send the SEO report to all scheduled recipients; returns per-recipient results. */
async function sendScheduledReport(trigger = 'schedule') {
  if (reportSendRunning) return reportSendRunning;
  reportSendRunning = (async () => {
    const state = reportSchedule.get();
    reportSchedule.markAttempt();
    const message = composeReportMessage({
      state, reportHtml: seoReportHtml(state.lang), business: businessRecord()?.parameters ?? {},
      summary: keywords.summary(), keywords: keywords.list(), decay: keywords.syncMeta().decay,
    });
    let smtp = smtpConfig(settings);
    if (smtp?.hasPassword) {
      try { smtp = { ...smtp, pass: settings.readSecret(smtpProfileName, 'PASSWORD') ?? '' }; } catch { smtp = null; }
    }
    let botToken = '';
    try { botToken = settings.readSecret('Telegram', 'BOT_TOKEN')?.trim() || ''; } catch {}
    const results = await deliverReport({ state, clients: clients.list(), message, deps: { smtp, botToken } });
    const entry = { at: Date.now(), trigger, subject: message.subject, results };
    reportSchedule.record(entry);
    return entry;
  })();
  try { return await reportSendRunning; } finally { reportSendRunning = null; }
}
let keywordSyncRunning = null;
async function syncKeywordsFromGsc(days = 28) {
  if (keywordSyncRunning) return keywordSyncRunning;
  keywordSyncRunning = (async () => {
    try {
      const report = await searchConsoleQueryRows(settings, days);
      const before = new Map(keywords.list().map(k => [k.id, k.position]));
      const applied = keywords.applyGsc(report.rows, { period: `${report.startDate}..${report.endDate}` });
      try {
        const decay = await searchConsolePageDecay(settings, days);
        keywords.setSyncMeta({ decay: { ...decay, checkedAt: Date.now(), error: null } });
        const alertNow = alerts.get();
        if (alertNow.enabled && alertNow.notifyDecay) {
          const recent = decayMemory(alertNow.decayAlerted);
          const { text, pages } = decayAlertText(decay, { lang: alertNow.lang, threshold: alertNow.decayThreshold,
            company: businessRecord()?.parameters?.company || '', skip: new Set(Object.keys(recent)) });
          if (text) {
            alerts.mark({ decayAlerted: decayMemory(recent, pages) });
            void sendAlert(text).catch(error => console.error('Failed to send traffic decay alert:', error.message));
          }
        }
      } catch (error) {
        keywords.setSyncMeta({ decay: { ...(keywords.syncMeta().decay || {}), error: error.message, checkedAt: Date.now() } });
      }
      const alertState = alerts.get();
      if (alertState.enabled && alertState.notifyDrops) {
        const text = dropAlertText(before, keywords.list(), {
          lang: alertState.lang, threshold: alertState.dropThreshold,
          overdue: contentPlan.summary().overdue, company: businessRecord()?.parameters?.company || '',
        });
        if (text) void sendAlert(text).catch(error => console.error('Failed to send ranking alert:', error.message));
      }
      return { ...applied, property: report.property, startDate: report.startDate, endDate: report.endDate };
    } catch (error) {
      keywords.setSyncMeta({ lastError: error.message, lastErrorAt: Date.now() });
      throw error;
    } finally {
      keywordSyncRunning = null;
    }
  })();
  return keywordSyncRunning;
}

const ruleHandlers = {
  createTask({ title, area = 'ops', due = Date.now() + 3600_000, dealId, contentPlanId, contentBrief, aiEnabled }) {
    const task = {
      id: randomUUID(),
      title,
      area,
      status: 'scheduled',
      due,
      repeat: 0,
      draft: '',
      template: '',
      ...(dealId && deals.find(dealId) ? { dealId } : {}),
      ...(contentPlanId && { contentPlanId, contentBrief, aiEnabled }),
      history: [],
    };
    record(task, 'scheduled', Date.now(), 'Created by automation rule');
    save([...tasks, task]);
    return task;
  },
  createInvoice(input) {
    return finance.upsertInvoice(input);
  },
  syncClient(payload) {
    const name = String(payload?.client || '').trim();
    if (!name || clients.findByName(name)) return null;
    return clients.upsert({
      name,
      company: name,
      email: payload.email || '',
      phone: payload.phone || '',
      status: payload.stage === 'won' ? 'active' : 'lead',
      tags: ['auto'],
    });
  },
  createWiki(input) {
    return wiki.upsert(input);
  },
};
const businessName = 'Business profile';
const legacyBusinessName = 'Профиль бизнеса';
const isBusinessName = name => name === businessName || name === legacyBusinessName;
const businessRecord = () => { const list = settings.list(); return list.find(item => item.name === businessName) ?? list.find(item => item.name === legacyBusinessName); };
const growth = growthAutomation(folder, {
  business: () => businessRecord()?.parameters,
  searchReady: () => Boolean(serpCredentials(serp.get().config.provider)),
  search(config) {
    const engine = serp.get().config;
    return fetchSerp(engine.provider, serpCredentials(engine.provider), {
      ...engine, keyword: config.query + ' ' + config.location, country: config.country, language: config.language,
      location: engine.provider === 'dataforseo' ? config.location : '', depth: 10,
    });
  },
  audit: runOutreachChrome.audit,
});
const businessFields = ['company', 'industry', 'niche', 'owner', 'country', 'region', 'language', 'currency', 'audience', 'website', 'email', 'phone', 'address', 'vatId', 'summary'];
const path = fileURLToPath(new URL('tasks.json', folder));
let tasks;
try {
  tasks = JSON.parse(readFileSync(path, 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  tasks = [];
}

function save(next) {
  writeFileSync(path + '.tmp', JSON.stringify(next, null, 2));
  renameSync(path + '.tmp', path);
  tasks = next;
}

function taskPublications(task) {
  const map = { ...(task.publications ?? {}) };
  if (task.publication && !map.telegram) map.telegram = task.publication;
  return map;
}

function saveChannelPublication(task, channelId, publication) {
  const entry = { ...publication, at: Date.now() };
  const publications = { ...taskPublications(task), [channelId]: entry };
  const updated = { ...task, publications };
  if (channelId === 'telegram') updated.publication = entry;
  const eventType = channelId === 'telegram' ? 'telegram_' + entry.state : 'social_' + entry.state;
  const note = channelId === 'telegram' ? undefined : [socialChannels[channelId]?.label ?? channelId, entry.error].filter(Boolean).join(': ');
  record(updated, eventType, entry.at, note);
  save(tasks.map(item => item.id === task.id ? updated : item));
  return updated;
}

function savePublication(task, publication) {
  return saveChannelPublication(task, 'telegram', publication);
}

function saveCmsPublication(task, cmsPublication) {
  const entry = { ...cmsPublication, at: Date.now() };
  const updated = { ...task, cmsPublication: entry };
  const label = cmsPlatforms[entry.platform]?.label ?? entry.platform ?? 'CMS';
  const note = [label, entry.cmsStatus, entry.error].filter(Boolean).join(' · ');
  record(updated, 'cms_' + entry.state, entry.at, note);
  save(tasks.map(item => item.id === task.id ? updated : item));
  return updated;
}

function saveSignature(task, signature) {
  const updated = { ...task, signature };
  if (task.signature?.state !== signature.state) record(updated, 'dropbox_' + signature.state, Date.now(), signature.requestId);
  save(tasks.map(item => item.id === task.id ? updated : item));
  return updated;
}

const signatureChecks = new Set();
const signatureInterval = 5 * 60_000;
async function syncSignature(task, id = task.signature.requestId) {
  if (signatureChecks.has(task.id)) throw new Error('Status check is already in progress');
  signatureChecks.add(task.id);
  try {
    const previous = task.signature;
    let result;
    try {
      result = { ...await readSignature(signatureConfig(settings, true), id, previous.attempt), checkError: undefined };
    } catch (error) {
      result = { checkError: error.message };
    }
    const current = tasks.find(item => item.id === task.id);
    if (current.signature?.attempt !== previous.attempt || current.signature.state !== previous.state) return current;
    return saveSignature(current, {
      ...current.signature, ...result, at: Date.now(), nextCheck: Date.now() + signatureInterval,
    });
  } finally {
    signatureChecks.delete(task.id);
  }
}

async function pollSignature() {
  if (signatureChecks.size) return;
  const task = tasks.find(item => item.signature?.provider === 'dropbox' && item.signature.state === 'sent' && item.signature.nextCheck <= Date.now());
  if (task) await syncSignature(task);
}

function telegramToken() {
  try {
    const token = settings.readSecret('Telegram', 'BOT_TOKEN')?.trim();
    return typeof token === 'string' && /^[0-9]+:[A-Za-z0-9_-]+$/.test(token) ? token : '';
  } catch {
    return '';
  }
}

async function sendChannelPublication(task, channelId, destination, imageUrl = '') {
  const existing = taskPublications(task)[channelId];
  const scheduledFor = existing?.state === 'scheduled' ? existing.due : undefined;
  const base = { destination, scheduledFor, ...(imageUrl && { imageUrl }) };
  saveChannelPublication(task, channelId, { ...base, state: 'sending' });
  const result = await publishToChannel(settings, channelId, task.draft, imageUrl);
  const current = tasks.find(item => item.id === task.id);
  return saveChannelPublication(current, channelId, { ...base, ...result });
}

async function sendPublication(task, destination, token) {
  const scheduledFor = task.publication?.state === 'scheduled' ? task.publication.due : undefined;
  savePublication(task, { state: 'sending', destination, scheduledFor });
  const result = await publishText(token, destination, task.draft);
  const current = tasks.find(item => item.id === task.id);
  return savePublication(current, { ...result, destination, scheduledFor });
}

let scheduledSendInProgress = false;
async function dispatchScheduledPublication(now = Date.now()) {
  if (scheduledSendInProgress) return;
  const candidates = [];
  for (const task of tasks) {
    if (task.status !== 'approved') continue;
    for (const [channelId, pub] of Object.entries(taskPublications(task))) {
      if (pub?.state === 'scheduled' && pub.due <= now) {
        candidates.push({ task, channelId, pub });
      }
    }
  }
  candidates.sort((a, b) => a.pub.due - b.pub.due);
  const next = candidates[0];
  if (!next) return;
  const { task, channelId, pub } = next;
  const config = readChannelConfig(settings, channelId, true);
  if (!config?.configured || config.destination !== pub.destination) {
    saveChannelPublication(task, channelId, { state: 'blocked', destination: pub.destination, scheduledFor: pub.due, ...(pub.imageUrl && { imageUrl: pub.imageUrl }) });
    return;
  }
  scheduledSendInProgress = true;
  try {
    await sendChannelPublication(task, channelId, pub.destination, pub.imageUrl ?? task.socialImageUrl ?? '');
  } finally {
    scheduledSendInProgress = false;
  }
}

const day = 86_400_000;
function runPreparation(task, now) {
  const lastGenerated = task.result?.draft ?? task.result?.previousDraft;
  const replaceDraft = task.draft === task.template || task.draft === lastGenerated;
  try {
    task.result = { at: now, draft: prepare(task) };
    if (replaceDraft) task.draft = task.result.draft;
    record(task, 'generated', now);
  } catch {
    task.result = { at: now, error: 'Content was not generated. Check the input data.', previousDraft: lastGenerated };
    record(task, 'failed', now);
  }
}

function readInputs(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || JSON.stringify(value).length > 12000) {
    throw new Error('Input data must be a JSON object of up to 12,000 characters');
  }
  return value;
}

function queueSearchReport(task) {
  const days = task.inputs?.searchConsoleDays;
  if (task.area !== 'seo' || days === undefined) {
    delete task.searchReport;
    return;
  }
  if (![7, 28, 90].includes(days)) throw new Error('searchConsoleDays must be 7, 28, or 90');
  task.searchReport = { state: 'pending', days };
}

function queueAiDraft(task) {
  if (task.aiEnabled) task.aiDraft = { state: 'pending' };
}

let aiInProgress = false;
function openAiBudget() {
  const profile = settings.list().find(item => item.name === 'OpenAI');
  return requestBudget(tasks, profile?.parameters?.dailyRequestLimit);
}

async function dispatchAiDraft() {
  if (aiInProgress) return;
  const task = tasks.find(item => item.aiDraft?.state === 'pending');
  if (!task) return;
  if (openAiBudget().nextAt !== null) return;
  let requestId;
  function update(result, usage) {
    const current = tasks.find(item => item.id === task.id);
    const updated = { ...current, aiDraft: { ...result, at: Date.now() } };
    record(updated, 'ai_' + result.state);
    if (usage) Object.assign(updated.history.at(-1), { usage, requestId });
    save(tasks.map(item => item.id === task.id ? updated : item));
  }
  aiInProgress = true;
  try {
    update({ state: 'running' });
    let result;
    let usage;
    try {
      const business = businessRecord()?.parameters;
      result = { state: 'ready', ...await generateDraft(settings, task, business, measured => {
        if (!requestId) {
          const current = tasks.find(item => item.id === task.id);
          const updated = { ...current };
          record(updated, 'ai_dispatched');
          const id = randomUUID();
          updated.history.at(-1).requestId = id;
          save(tasks.map(item => item.id === task.id ? updated : item));
          requestId = id;
        }
        usage = measured;
      }) };
    } catch (error) {
      result = { state: 'failed', error: error.message };
    }
    update(result, usage);
  } finally {
    aiInProgress = false;
  }
}

let searchReportInProgress = false;
async function dispatchSearchReport() {
  if (searchReportInProgress) return;
  const task = tasks.find(item => item.searchReport?.state === 'pending');
  if (!task) return;
  searchReportInProgress = true;
  try {
    let result;
    try {
      result = { state: 'ready', report: await searchConsoleReport(settings, task.searchReport.days) };
    } catch (error) {
      result = { state: 'failed', error: error.message };
    }
    const current = tasks.find(item => item.id === task.id);
    const updated = { ...current, searchReport: { ...current.searchReport, ...result, at: Date.now() } };
    record(updated, 'search_' + result.state);
    save(tasks.map(item => item.id === task.id ? updated : item));
  } finally {
    searchReportInProgress = false;
  }
}

function preparePlannedContent(item, now = Date.now()) {
  let task = tasks.find(t => t.id === item.taskId || t.contentPlanId === item.id);
  if (!task) {
    const publishAt = Date.parse(item.publishDate + 'T09:00:00');
    const earliest = item.autoPrepare ? now : now + 3600_000;
    const due = Number.isFinite(publishAt) && publishAt - day > now ? publishAt - day : earliest;
    const area = ['blog', 'email', 'other'].includes(item.channel) ? 'seo' : 'social';
    const title = item.keyword ? `${item.title} [${item.keyword}]` : item.title;
    task = ruleHandlers.createTask({
      title: title.slice(0, 200), area, due, contentPlanId: item.id,
      contentBrief: item.brief, aiEnabled: item.autoPrepare && aiConfigured(settings),
    });
  }
  return { task, item: contentPlan.linkTask(item.id, task.id) };
}

function tick(now = Date.now()) {
  const reconciled = releaseProcessSteps(reconcileFollowups(deals.list(), tasks, now), now);
  const due = reconciled.filter(task => task.status === 'scheduled' && task.due <= now &&
    (!task.process?.dependsOn || task.process.releasedAt !== undefined));
  if (!due.length && reconciled === tasks) return;
  const next = [...reconciled];
  for (const task of due) {
    const updated = { ...task, status: 'review' };
    record(updated, 'review', now);
    if (task.inputs) {
      runPreparation(updated, now);
      if (task.area === 'seo' && [7, 28, 90].includes(task.inputs.searchConsoleDays)) queueSearchReport(updated);
    }
    queueAiDraft(updated);
    next[next.indexOf(task)] = updated;
    if (task.repeat) {
      const interval = task.repeat * day;
      const nextDue = task.due + interval * (Math.floor((now - task.due) / interval) + 1);
      const repeated = { ...task, id: randomUUID(), due: nextDue, draft: task.template, history: [] };
      record(repeated, 'scheduled', now);
      next.push(repeated);
    }
  }
  save(next);
}

const assets = new Map([
  ['/growth.js', ['growth.js', 'text/javascript; charset=utf-8']],
  ['/goals.js', ['goals.js', 'text/javascript; charset=utf-8']],
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/overview.js', ['overview.js', 'text/javascript; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/settings.js', ['settings.js', 'text/javascript; charset=utf-8']],
  ['/crm.js', ['crm.js', 'text/javascript; charset=utf-8']],
  ['/seo.js', ['seo.js', 'text/javascript; charset=utf-8']],
  ['/outreach.js', ['outreach.js', 'text/javascript; charset=utf-8']],
  ['/autonomous.js', ['autonomous.js', 'text/javascript; charset=utf-8']],
  ['/kpis.js', ['kpis.js', 'text/javascript; charset=utf-8']],
  ['/seo-audit.js', ['seo-audit.js', 'text/javascript; charset=utf-8']],
  ['/processes.js', ['processes.js', 'text/javascript; charset=utf-8']],
  ['/terminal-ui.js', ['terminal-ui.js', 'text/javascript; charset=utf-8']],
  ['/chat-ui.js', ['chat-ui.js', 'text/javascript; charset=utf-8']],
  ['/finance.js', ['finance.js', 'text/javascript; charset=utf-8']],
  ['/timetracker.js', ['timetracker.js', 'text/javascript; charset=utf-8']],
  ['/wiki.js', ['wiki.js', 'text/javascript; charset=utf-8']],
  ['/clients.js', ['clients.js', 'text/javascript; charset=utf-8']],
  ['/rules.js', ['rules.js', 'text/javascript; charset=utf-8']],
  ['/analytics.js', ['analytics.js', 'text/javascript; charset=utf-8']],
  ['/catalog.js', ['catalog.js', 'text/javascript; charset=utf-8']],
  ['/forms.js', ['forms.js', 'text/javascript; charset=utf-8']],
  ['/bookings.js', ['bookings.js', 'text/javascript; charset=utf-8']],
  ['/tickets.js', ['tickets.js', 'text/javascript; charset=utf-8']],
  ['/proposals.js', ['proposals.js', 'text/javascript; charset=utf-8']],
  ['/team.js', ['team.js', 'text/javascript; charset=utf-8']],
  ['/projects.js', ['projects.js', 'text/javascript; charset=utf-8']],
  ['/webhooks.js', ['webhooks.js', 'text/javascript; charset=utf-8']],
  ['/competitors.js', ['competitors.js', 'text/javascript; charset=utf-8']],
  ['/surveys.js', ['surveys.js', 'text/javascript; charset=utf-8']],
  ['/inventory.js', ['inventory.js', 'text/javascript; charset=utf-8']],
  ['/vendors.js', ['vendors.js', 'text/javascript; charset=utf-8']],
  ['/campaigns.js', ['campaigns.js', 'text/javascript; charset=utf-8']],
  ['/okrs.js', ['okrs.js', 'text/javascript; charset=utf-8']],
  ['/meetings.js', ['meetings.js', 'text/javascript; charset=utf-8']],
  ['/contracts.js', ['contracts.js', 'text/javascript; charset=utf-8']],
  ['/promo.js', ['promo.js', 'text/javascript; charset=utf-8']],
  ['/shell.js', ['shell.js', 'text/javascript; charset=utf-8']],
  ['/i18n-dom.js', ['i18n-dom.js', 'text/javascript; charset=utf-8']],
  ['/logo.svg', ['logo.svg', 'image/svg+xml; charset=utf-8']],
]);

function json(response, status, value) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(value));
}

async function body(request, limit = 50000) {
  if (request.headers['content-type'] !== 'application/json') throw new Error('JSON required');
  let raw = '';
  for await (const chunk of request.setEncoding('utf8')) {
    raw += chunk;
    if (raw.length > limit) throw new Error('Request too large');
  }
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid data');
  return parsed;
}

const port = Number(process.env.BUSINESS_PORT ?? 4173);
const startedAt = Date.now();
const chromeGmailRoute = '/api/outreach/chrome-gmail';
const chromeGmailOrigin = 'chrome-extension://phaaaabhojbgaigmcgacglhhjkmdjeio';
let lastTick;
const server = createServer(async (request, response) => {
  const allowedHosts = new Set(['127.0.0.1:' + port, 'localhost:' + port]);
  const allowedOrigins = request.url === chromeGmailRoute
    ? new Set([chromeGmailOrigin])
    : new Set(['http://127.0.0.1:' + port, 'http://localhost:' + port]);
  if (!allowedHosts.has(request.headers.host) || (request.headers.origin && !allowedOrigins.has(request.headers.origin))) {
    return json(response, 403, { error: 'Access is allowed only from the local dashboard address' });
  }
  const reqPath = (request.url || '/').split('?')[0];
  if (request.method === 'GET' && (reqPath === '/' || reqPath === '/index.html')) {
    try {
      const content = await readFile(new URL('./dist/index.html', import.meta.url));
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      return response.end(content);
    } catch {
      // Fall back to legacy public/index.html if dist is not built
    }
  }
  if (request.method === 'GET' && reqPath === '/legacy') {
    const content = await readFile(new URL('./public/index.html', import.meta.url));
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
    return response.end(content);
  }
  const distAsset = request.method === 'GET' && reqPath.match(/^\/assets\/([a-zA-Z0-9._-]+)$/);
  if (distAsset) {
    const name = distAsset[1];
    const mime = name.endsWith('.js') ? 'text/javascript; charset=utf-8'
      : name.endsWith('.css') ? 'text/css; charset=utf-8'
      : name.endsWith('.svg') ? 'image/svg+xml; charset=utf-8'
      : name.endsWith('.png') ? 'image/png'
      : 'application/octet-stream';
    try {
      const content = await readFile(new URL('./dist/assets/' + name, import.meta.url));
      response.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' });
      return response.end(content);
    } catch (error) {
      if (error.code === 'ENOENT') return json(response, 404, { error: 'Asset not found' });
      return json(response, 500, { error: 'Could not load asset' });
    }
  }
  const asset = assets.get(reqPath);
  if (asset && request.method === 'GET') {
    try {
      const content = await readFile(new URL('./public/' + asset[0], import.meta.url));
      response.writeHead(200, { 'Content-Type': asset[1], 'X-Content-Type-Options': 'nosniff' });
      return response.end(content);
    } catch (error) {
      if (error.code === 'ENOENT') return json(response, 404, { error: 'Page not found' });
      console.error('Failed to read dashboard asset:', asset[0], error.code ?? 'unknown');
      return json(response, 500, { error: 'Could not load dashboard asset' });
    }
  }
  try {
    if (request.url === '/api/growth' && request.method === 'GET') return json(response, 200, growth.snapshot());
    if (request.url === '/api/growth' && request.method === 'PUT') return json(response, 200, growth.configure(await body(request)));
    if (request.url === '/api/growth/run' && request.method === 'POST') {
      const input = await body(request);
      return json(response, 200, await growth.run(input.kind));
    }
    if (request.url === '/api/dropbox-sign' && request.method === 'GET') {
      return json(response, 200, signatureConfig(settings));
    }
    const signingRoute = request.url?.match(/^\/api\/tasks\/([a-f0-9-]{36})\/dropbox-sign(?:\/(pdf))?$/);
    if (signingRoute) {
      const task = tasks.find(item => item.id === signingRoute[1] && item.documentKind === 'contract');
      if (!task) return json(response, 404, { error: 'Contract not found' });
      if (signingRoute[2] && request.method === 'GET') {
        if (task.signature?.provider !== 'dropbox' || task.signature.state !== 'signed') return json(response, 409, { error: 'Signed PDF is not available yet' });
        const file = await signedPdf(signatureConfig(settings, true), task.signature.requestId);
        response.writeHead(200, {
          'Content-Type': 'application/pdf', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
          'Content-Disposition': 'attachment; filename="' + (task.signature.testMode ? 'test-' : '') + 'signed-contract-' + task.quote.version + '.pdf"',
        });
        await pipeline(Readable.fromWeb(file), response).catch(() => {});
        return;
      }
      if (!signingRoute[2] && request.method === 'POST') {
        const input = await body(request, Math.ceil(maxPdfBytes / 3) * 4 + 10000);
        const current = tasks.find(item => item.id === task.id);
        if (current.status !== 'approved' || current.quote?.version !== input.version) {
          return json(response, 409, { error: 'Approve the current contract version' });
        }
        const previous = current.signature;
        if (input.action === 'refresh') {
          if (previous?.provider !== 'dropbox' || previous.state !== 'sent') return json(response, 409, { error: 'No request to check' });
          return json(response, 200, await syncSignature(current));
        }
        if (input.action === 'recover') {
          if (previous?.provider !== 'dropbox' || previous.state !== 'unknown' || !validRequestId(input.requestId)) {
            return json(response, 409, { error: 'Specify the ID of the unconfirmed request' });
          }
          return json(response, 200, await syncSignature(current, input.requestId));
        }
        if (input.action === 'confirm-absent') {
          if (previous?.provider !== 'dropbox' || previous.state !== 'unknown' || input.confirmed !== true) {
            return json(response, 409, { error: 'The request does not require manual review yet' });
          }
          return json(response, 200, saveSignature(current, { ...previous, state: 'absent', at: Date.now(), checkError: undefined }));
        }
        if (input.action === 'reset-test') {
          if (previous?.provider !== 'dropbox' || !previous.testMode || !['signed', 'declined'].includes(previous.state)) {
            return json(response, 409, { error: 'The test request is not complete yet' });
          }
          const updated = { ...current };
          delete updated.signature;
          record(updated, 'dropbox_test_reset');
          save(tasks.map(item => item.id === current.id ? updated : item));
          return json(response, 200, updated);
        }
        if (input.action !== 'send' || (previous && !(previous.provider === 'dropbox' && ['rejected', 'absent'].includes(previous.state)))) {
          return json(response, 409, { error: 'Check the current status of the signature request' });
        }
        const config = signatureConfig(settings, true);
        if (input.testMode !== config.testMode || input.confirmed !== true) {
          return json(response, 409, { error: 'Sending mode has changed or is not confirmed' });
        }
        const submission = validateSubmission(input);
        const pending = { provider: 'dropbox', state: 'sending', attempt: randomUUID(), testMode: config.testMode,
          version: input.version, digest: submission.digest, at: Date.now() };
        saveSignature(current, pending);
        const outcome = await sendSignature(config, current, submission, pending.attempt);
        const latest = tasks.find(item => item.id === task.id);
        return json(response, 200, saveSignature(latest, {
          ...pending, ...outcome, at: Date.now(), nextCheck: Date.now() + signatureInterval,
        }));
      }
    }
    if (request.url === '/api/goals' && request.method === 'GET') return json(response, 200, goals.list());
    if (request.url === '/api/goals' && request.method === 'POST') return json(response, 201, goals.add(await body(request)));
    const goalMatch = request.url?.match(/^\/api\/goals\/([a-f0-9-]{36})\/(observations|source)$/);
    if (goalMatch && request.method === 'POST') {
      const input = await body(request);
      const isObservation = goalMatch[2] === 'observations';
      const updated = isObservation ? goals.observe(goalMatch[1], input) : goals.setSource(goalMatch[1], input);
      return updated ? json(response, isObservation ? 201 : 200, updated) : json(response, 404, { error: 'Goal not found.' });
    }
    if (request.url === '/api/health' && request.method === 'GET') {
      const counts = states => states.reduce((result, state) => {
        if (state) result[state] = (result[state] ?? 0) + 1;
        return result;
      }, Object.create(null));
      return json(response, 200, {
        startedAt, lastTick: lastTick ?? null,
        jobs: {
          tasks: counts(tasks.map(task => task.status)),
          telegram: counts(tasks.map(task => task.publication?.state)),
          social: counts(tasks.flatMap(task => Object.values(taskPublications(task)).map(pub => pub?.state))),
          cms: counts(tasks.map(task => task.cmsPublication?.state)),
          searchConsole: counts(tasks.map(task => task.searchReport?.state)),
          openai: counts(tasks.map(task => task.aiDraft?.state)),
          dropboxSign: counts(tasks.filter(task => task.signature?.provider === 'dropbox').map(task => task.signature.state)),
        },
      });
    }
    if (request.url === '/api/backlinks' && request.method === 'GET') {
      return json(response, 200, backlinks.recent());
    }
    if (request.url === '/api/backlinks' && request.method === 'POST') {
      const input = await body(request);
      return json(response, 201, backlinks.add(input));
    }
    if (request.url === '/api/cms/platforms' && request.method === 'GET') {
      return json(response, 200, { platforms: listCmsPlatforms(settings) });
    }
    const cmsMatch = request.url?.match(/^\/api\/tasks\/([a-f0-9-]{36})\/cms$/);
    if (cmsMatch && request.method === 'POST') {
      const input = await body(request);
      const task = tasks.find(item => item.id === cmsMatch[1] && item.area === 'seo');
      if (!task) return json(response, 404, { error: 'SEO task not found' });
      if (task.status !== 'approved') return json(response, 409, { error: 'Approve the article first' });
      const existing = task.cmsPublication;
      if (input.action === 'resolve') {
        if (existing?.state !== 'unknown' || !['found', 'absent'].includes(input.resolve)) {
          return json(response, 409, { error: 'No unconfirmed CMS publication found' });
        }
        const state = input.resolve === 'found' ? 'verified' : 'absent';
        return json(response, 200, saveCmsPublication(task, { ...existing, state }));
      }
      if (input.action !== 'publish') return json(response, 400, { error: 'Unknown CMS action' });
      if (existing && !['rejected', 'absent', 'blocked'].includes(existing.state)) {
        return json(response, 409, { error: 'Article is already sending, published, or awaiting verification in CMS' });
      }
      if (input.baseDraft !== task.draft) return json(response, 409, { error: 'The draft has changed. Reopen the card.' });
      const platform = input.platform;
      if (!Object.hasOwn(cmsPlatforms, platform)) return json(response, 400, { error: 'Select a valid CMS platform' });
      const config = readCmsConfig(settings, platform, true);
      if (!config?.configured) {
        return json(response, 400, { error: 'Configure ' + cmsPlatforms[platform].label + ' in Integration settings first' });
      }
      const publishStatus = input.publishStatus === 'publish' ? 'publish' : 'draft';
      const backlink = task.inputs?.backlink;
      const pending = {
        platform, destination: config.destination, cmsStatus: publishStatus, state: 'sending',
        ...(backlink !== undefined && { backlink: articleBacklink(backlink, config) }),
      };
      saveCmsPublication(task, pending);
      const outcome = await publishArticle(settings, platform, {
        title: task.title,
        body: task.draft,
        slug: input.slug,
        excerpt: input.excerpt,
        status: publishStatus,
        backlink,
      });
      const current = tasks.find(item => item.id === task.id);
      return json(response, 200, saveCmsPublication(current, { ...pending, ...outcome }));
    }
    if (request.url === '/api/outreach' && request.method === 'GET') {
      return json(response, 200, { stages: outreachStages, types: outreachTypes, items: outreach.list(), discovery: outreach.discovery(), captcha: outreachQueue().captcha?.id ?? null });
    }
    if (request.url === chromeGmailRoute) {
      if (request.headers.origin !== chromeGmailOrigin) return json(response, 403, { error: 'Use the Business OS Gmail extension' });
      response.setHeader('Access-Control-Allow-Origin', chromeGmailOrigin);
      if (request.method === 'OPTIONS') {
        response.writeHead(204, { 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' });
        return response.end();
      }
      if (request.method !== 'POST') return json(response, 405, { error: 'Use POST' });
      const input = await body(request);
      const account = typeof input.account === 'string' ? input.account.toLowerCase().trim() : '';
      if (account.length > 200 || !validOutreachEmail(account)) return json(response, 400, { error: 'Invalid Gmail account' });
      const discovery = outreach.discovery();
      if (input.action === 'connect') {
        outreach.saveDiscovery({ chromeGmail: { account, state: 'ready', at: Date.now() }, webmailStatus: null });
        return json(response, 200, { connected: true });
      }
      if (discovery.chromeGmail?.account !== account) return json(response, 403, { error: 'Connect this Gmail account first' });
      const pending = pendingOutreachMail();
      if (input.action === 'jobs') {
        const offset = Number.isSafeInteger(input.offset) && input.offset >= 0 ? input.offset % (pending.length || 1) : 0;
        const prospects = [...pending.slice(offset), ...pending.slice(0, offset)].slice(0, 8).map(item => ({
          id: item.id, domain: item.domain, contactEmail: item.contactEmail, url: item.url, targetPage: item.targetPage,
          updatedAt: item.updatedAt, browser: { submittedAt: item.browser.submittedAt, at: item.browser.at },
        }));
        return json(response, 200, { prospects, nextOffset: (offset + prospects.length) % (pending.length || 1) });
      }
      if (input.action !== 'report' || !['ready', 'login', 'review'].includes(input.state) ||
          !Array.isArray(input.candidates) || input.candidates.length > 10) {
        return json(response, 400, { error: 'Invalid Gmail result' });
      }
      let matched = 0;
      for (const candidate of input.candidates) {
        const item = pending.find(prospect => prospect.id === candidate?.id);
        const url = publicationUrl(candidate?.url);
        if (!item || !url || url === item.url || url === item.targetPage || domainOf(url) !== item.domain) continue;
        if (outreach.recordMailCandidate(item.id, url)) matched++;
      }
      if (matched) nextOutreachBrowserCheck = 0;
      outreach.saveDiscovery({ chromeGmail: { account, state: input.state, matched, at: Date.now() } });
      return json(response, 200, { matched });
    }
    if (request.url === '/api/outreach/discovery' && request.method === 'PUT') {
      const input = await body(request);
      if (input.webmailProvider !== undefined && input.webmailProvider !== '' && !Object.hasOwn(webmailProviders, input.webmailProvider)) {
        return json(response, 400, { error: 'Select a supported webmail provider' });
      }
      if (input.browserEnabled === true && (!input.browserSender?.name?.trim?.() ||
          typeof input.browserSender?.email !== 'string' || !validOutreachEmail(input.browserSender.email.trim()))) {
        return json(response, 400, { error: 'Enter the Chrome sender name and a valid reply email address' });
      }
      const updated = outreach.configureDiscovery(input);
      if (!outreachBrowserBusy) nextOutreachBrowserCheck = 0;
      nextOutreachMailCheck = updated.webmailProvider ? Date.now() + 60_000 : 0;
      return json(response, 200, updated);
    }
    if (['/api/outreach/webmail/open', '/api/outreach/webmail/check'].includes(request.url) && request.method === 'POST') {
      await body(request);
      const provider = outreach.discovery().webmailProvider;
      if (!provider) return json(response, 400, { error: 'Save a webmail provider first' });
      if (outreachBrowserBusy || outreachMailBusy) return json(response, 409, { error: 'Chrome or the mailbox is busy. Try again shortly.' });
      const interactive = request.url.endsWith('/open');
      nextOutreachMailCheck = Date.now() + (interactive ? 60_000 : 5 * 60_000);
      return json(response, 200, await checkOutreachWebmail(provider, interactive));
    }
    if (request.url === '/api/autonomous' && request.method === 'GET') {
      return json(response, 200, await autonomous.snapshotWithChrome());
    }
    if (request.url === '/api/autonomous/config' && request.method === 'POST') {
      const input = await body(request);
      return json(response, 200, autonomous.saveConfig(input));
    }
    if (request.url === '/api/autonomous/captcha-batch' && request.method === 'POST') {
      const input = await body(request);
      return json(response, 200, autonomous.requeueCaptchaBatch(input.limit));
    }
    if (request.url === '/api/autonomous/triage-captcha' && request.method === 'POST') {
      return json(response, 200, autonomous.triageCaptchaQueue());
    }
    if (request.url === '/api/autonomous/mail/approve' && request.method === 'POST') {
      return json(response, 200, await autonomous.approvePendingEmails({ silent: false }));
    }
    if (request.url?.startsWith('/api/autonomous/mail/latest') && request.method === 'GET') {
      const parsedUrl = new URL(request.url, 'http://127.0.0.1');
      const domain = parsedUrl.searchParams.get('domain') || '';
      return json(response, 200, await autonomous.getLatestMail(domain));
    }
    if (request.url === '/api/autonomous/seed' && request.method === 'POST') {
      return json(response, 200, autonomous.seedDirectories());
    }
    if (request.url === '/api/autonomous/chrome/open' && request.method === 'POST') {
      return json(response, 200, await autonomous.openChrome());
    }
    if (request.url === '/api/autonomous/chrome/close' && request.method === 'POST') {
      const input = await body(request);
      return json(response, 200, await autonomous.closeChromeTab(input.id));
    }
    if (request.url === '/api/autonomous/chrome/close-all' && request.method === 'POST') {
      return json(response, 200, await autonomous.closeAllChromeTabs());
    }
    if (request.url === '/api/autonomous/start' && request.method === 'POST') {
      const input = await body(request);
      return json(response, 200, autonomous.start(input));
    }
    if (request.url === '/api/autonomous/stop' && request.method === 'POST') {
      return json(response, 200, autonomous.stop());
    }
    if (request.url === '/api/autonomous/clear' && request.method === 'POST') {
      return json(response, 200, autonomous.clearHistory());
    }
    if (request.url === '/api/autonomous/enqueue' && request.method === 'POST') {
      const input = await body(request);
      return json(response, 200, autonomous.enqueueUrls(input.urls || ''));
    }
    if (request.url === '/api/autonomous/queue/remove' && request.method === 'POST') {
      const input = await body(request);
      return json(response, 200, autonomous.removeQueuedUrl(input.url || ''));
    }
    if (request.url === '/api/autonomous/unblacklist' && request.method === 'POST') {
      const input = await body(request);
      return json(response, 200, autonomous.unblacklistDomain(input.domain || ''));
    }
    if (request.url === '/api/autonomous/domain' && request.method === 'POST') {
      const input = await body(request);
      return json(response, 200, autonomous.updateDomain(input.domain, input.action));
    }
    if (request.url === '/api/autonomous/verify-live' && request.method === 'POST') {
      return json(response, 200, await autonomous.verifyLiveLinks());
    }
    if (request.url === '/api/autonomous/export.csv' && request.method === 'GET') {
      response.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="backlinks-report.csv"',
      });
      return response.end('\uFEFF' + autonomous.exportCsv());
    }
    if (request.url === '/api/outreach/discovery/run' && request.method === 'POST') {
      return json(response, 200, await discoverOutreach());
    }
    if (request.url === '/api/outreach' && request.method === 'POST') {
      return json(response, 201, outreach.update(await body(request)));
    }
    const outreachMatch = request.url?.match(/^\/api\/outreach\/([a-f0-9-]{36})(?:\/(pitch|browser|verify|focus))?$/);
    if (outreachMatch) {
      const existing = outreach.find(outreachMatch[1]);
      if (!existing) return json(response, 404, { error: 'Outreach prospect not found' });
      if (outreachMatch[2] === 'pitch' && request.method === 'POST') {
        return json(response, 200, { pitch: buildOutreachPitch(existing, businessRecord()?.parameters ?? {}) });
      }
      if (outreachMatch[2] === 'focus' && request.method === 'POST') {
        const input = await body(request);
        const item = outreach.find(outreachMatch[1]);
        if (!item) return json(response, 404, { error: 'Outreach prospect not found' });
        const verification = input.verification === true;
        const state = verification ? item.verification?.state : item.browser?.state;
        if (!outreachBrowserNeedsUser(state)) {
          return json(response, 409, { error: 'This placement no longer needs a browser check' });
        }
        if (!await runOutreachChrome.focus(item.id, verification)) {
          return json(response, 409, { error: 'The original Chrome tab is no longer available' });
        }
        return json(response, 200, { focused: true });
      }
      if (outreachMatch[2] === 'verify' && request.method === 'POST') {
        const input = await body(request);
        const current = outreach.find(outreachMatch[1]);
        if (!current) return json(response, 404, { error: 'Outreach prospect not found' });
        if (outreachBrowserBusy) return json(response, 409, { error: 'A Chrome placement is already in progress' });
        const url = typeof input.url === 'string' ? input.url.trim() : current.liveUrl;
        if (!url || url.length > 1000 || !current.targetPage) {
          return json(response, 400, { error: 'Specify the publication URL and save the target URL' });
        }
        outreachBrowserBusy = true;
        try {
          const updated = await verifyOutreachPublication(current, url);
          if (!updated) {
            return json(response, 409, { error: 'The prospect changed during verification. Run the check again.' });
          }
          return json(response, 200, updated);
        } finally {
          outreachBrowserBusy = false;
        }
      }
      if (outreachMatch[2] === 'browser' && request.method === 'POST') {
        const input = await body(request);
        const current = outreach.find(outreachMatch[1]);
        if (!current) return json(response, 404, { error: 'Outreach prospect not found' });
        if (outreachBrowserBusy) return json(response, 409, { error: 'A Chrome placement is already in progress' });
        if (!['fill', 'submit', 'response'].includes(input.action) || !current.url || !current.targetPage) {
          return json(response, 400, { error: 'Save the placement URL and target URL before starting Chrome' });
        }
        if (input.action === 'submit' && (!['filled', 'captcha', 'review'].includes(current.browser?.state) ||
            current.browser.placementUrl !== current.url || current.browser.targetPage !== current.targetPage)) {
          return json(response, 409, { error: 'Fill the current form in Chrome first. Check for an existing submission before retrying.' });
        }
        if (input.action === 'response' && (!['captcha_after_submit', 'login_after_submit', 'unknown'].includes(current.browser?.state) ||
            current.browser.placementUrl !== current.url || current.browser.targetPage !== current.targetPage)) {
          return json(response, 409, { error: 'There is no pending response for this placement' });
        }
        if (input.action !== 'response' && (outreachAwaitingReply(current.browser) || current.browser?.state === 'rejected')) {
          return json(response, 409, { error: 'A submission was already requested. Check the site or your email.' });
        }
        const sender = outreach.discovery().browserSender ?? {};
        const data = outreachBrowserData(current, { name: input.name || sender.name, email: input.email || sender.email });
        if (data.email && !validOutreachEmail(data.email)) {
          return json(response, 400, { error: 'Enter a valid reply email address' });
        }
        outreachBrowserBusy = true;
        try {
          const updated = await processOutreachBrowser(current, data, input.action);
          if (outreachBrowserNeedsUser(current.browser?.state) &&
              !outreachBrowserNeedsUser(updated?.browser?.state)) nextOutreachBrowserCheck = 0;
          return json(response, updated ? 200 : 404, updated ?? { error: 'Outreach prospect not found' });
        } finally {
          outreachBrowserBusy = false;
        }
      }
      if (!outreachMatch[2] && request.method === 'PUT') {
        const input = await body(request);
        if (input.version !== existing.version) return json(response, 409, { error: 'The prospect has changed. Reopen it.' });
        return json(response, 200, outreach.update(input, existing));
      }
      if (!outreachMatch[2] && request.method === 'DELETE') {
        outreach.remove(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    if (request.url === '/api/ai/providers' && request.method === 'GET') {
      return json(response, 200, { providers: listAiProviders(settings), preferences: readAiPreferences(settings) });
    }
    if (request.url === '/api/ai/preferences' && request.method === 'GET') {
      return json(response, 200, { preferences: readAiPreferences(settings), providers: listAiProviders(settings), modelPresets: await listModelPresets() });
    }
    if (request.url === '/api/ai/preferences' && request.method === 'PUT') {
      const preferences = saveAiPreferences(settings, await body(request));
      return json(response, 200, { preferences, providers: listAiProviders(settings), modelPresets: await listModelPresets() });
    }
    if (request.url === '/api/telemetry' && request.method === 'GET') {
      const now = Date.now();
      const dealList = deals.list();
      const goalList = goals.list();
      const openDeals = dealList.filter(d => !['won', 'lost'].includes(d.stage));
      const staleDeals = openDeals.filter(d => now - (d.stageChangedAt ?? d.updatedAt ?? d.createdAt ?? now) >= 7 * 86400_000);
      const pipelineByCurrency = {};
      for (const d of openDeals) {
        if (typeof d.amount === 'number' && Number.isFinite(d.amount)) {
          const cur = d.currency || 'USD';
          pipelineByCurrency[cur] = (pipelineByCurrency[cur] || 0) + d.amount;
        }
      }
      const attentionCount = tasks.filter(t =>
        t.status === 'review' || t.status === 'revision' || (t.status === 'scheduled' && t.due && t.due < now)
      ).length;
      const processIds = new Set(tasks.filter(t => t.process?.id && !['done', 'cancelled'].includes(t.status)).map(t => t.process.id));
      const biz = businessRecord()?.parameters ?? {};
      return json(response, 200, {
        business: {
          company: biz.company || '',
          industry: biz.industry || '',
          currency: biz.currency || 'USD',
          language: biz.language || '',
          country: biz.country || '',
        },
        tasks: {
          total: tasks.length,
          scheduled: tasks.filter(t => t.status === 'scheduled').length,
          review: tasks.filter(t => t.status === 'review').length,
          revision: tasks.filter(t => t.status === 'revision').length,
          approved: tasks.filter(t => t.status === 'approved').length,
          done: tasks.filter(t => t.status === 'done').length,
          attention: attentionCount,
        },
        deals: {
          total: dealList.length,
          open: openDeals.length,
          won: dealList.filter(d => d.stage === 'won').length,
          stale: staleDeals.length,
          pipelineByCurrency,
        },
        goals: { total: goalList.length },
        processes: { active: processIds.size },
        finance: finance.summary(0),
        mrr: catalog.mrrSummary(),
        time: timetracker.summary(),
        tickets: tickets.summary(),
        wiki: { total: wiki.list().length },
        aiProviders: listAiProviders(settings),
        aiPreferences: readAiPreferences(settings),
        searchConsoleConfigured: searchConsoleConfigured(settings),
        scheduler: { online: true, startedAt, lastTick: lastTick ?? null },
      });
    }
    if (request.url === '/api/chat/personas' && request.method === 'GET') {
      return json(response, 200, { personas: Object.values(chatPersonas), providers: listAiProviders(settings), preferences: readAiPreferences(settings) });
    }
    const chatUploadMatch = request.url?.match(/^\/api\/chat\/uploads\/([a-f0-9-]{36}\.(png|jpe?g|webp|gif))$/i);
    if (chatUploadMatch && request.method === 'GET') {
      const ext = chatUploadMatch[2].toLowerCase();
      const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'gif' ? 'image/gif' : 'image/jpeg';
      try {
        const content = await readFile(new URL('chat-uploads/' + chatUploadMatch[1], folder));
        response.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
        return response.end(content);
      } catch (error) {
        if (error.code === 'ENOENT') return json(response, 404, { error: 'Image not found' });
        throw error;
      }
    }
    if (request.url === '/api/chat' && request.method === 'POST') {
      const input = await body(request, 20_000_000);
      const reply = await chatWithBusiness(settings, input, {
        business: businessRecord()?.parameters ?? {},
        tasks,
        deals: deals.list(),
        goals: goals.list(),
        kpis: kpis.list(),
        finance: finance.summary(0),
        mrr: catalog.mrrSummary(),
        time: timetracker.summary(),
        wiki: wiki.list(),
        uploadDir: fileURLToPath(new URL('chat-uploads/', folder)),
      });
      return json(response, 200, reply);
    }
    if (request.url?.startsWith('/api/finance/summary') && request.method === 'GET') {
      const url = new URL(request.url, 'http://localhost');
      const days = Math.max(0, Number(url.searchParams.get('days') || 0) || 0);
      return json(response, 200, {
        summary: finance.summary(days),
        statuses: invoiceStatuses,
        categories: transactionCategories,
        invoices: finance.listInvoices(),
        transactions: finance.listTransactions(),
      });
    }
    if (request.url === '/api/finance/invoices' && request.method === 'POST') {
      const created = finance.upsertInvoice(await body(request));
      rules.fire('invoice.created', created, ruleHandlers);
      if (created.status === 'paid') rules.fire('invoice.paid', created, ruleHandlers);
      return json(response, 201, created);
    }
    const invoiceMatch = request.url?.match(/^\/api\/finance\/invoices\/([a-f0-9-]{36})(?:\/(print))?$/);
    if (invoiceMatch) {
      const input = request.method === 'PUT' && !invoiceMatch[2] ? await body(request) : null;
      const existing = finance.findInvoice(invoiceMatch[1]);
      if (!existing) return json(response, 404, { error: 'Invoice not found' });
      if (invoiceMatch[2] === 'print' && request.method === 'GET') {
        const html = renderInvoiceHtml({ ...existing, effectiveStatus: finance.listInvoices().find(i => i.id === existing.id)?.effectiveStatus }, businessRecord()?.parameters ?? {});
        response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return response.end(html);
      }
      if (input) {
        const updated = finance.upsertInvoice(input, existing);
        if (updated.status === 'paid' && existing.status !== 'paid') {
          rules.fire('invoice.paid', updated, ruleHandlers);
          webhooks.dispatch('invoice.paid', updated);
        }
        return json(response, 200, updated);
      }
      if (!invoiceMatch[2] && request.method === 'DELETE') {
        finance.deleteInvoice(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    if (request.url === '/api/finance/transactions' && request.method === 'POST') {
      return json(response, 201, finance.addTransaction(await body(request)));
    }
    const txMatch = request.url?.match(/^\/api\/finance\/transactions\/([a-f0-9-]{36})$/);
    if (txMatch && request.method === 'DELETE') {
      return finance.deleteTransaction(txMatch[1])
        ? json(response, 200, { deleted: true })
        : json(response, 404, { error: 'Transaction not found' });
    }
    if (request.url === '/api/time' && request.method === 'GET') {
      return json(response, 200, { ...timetracker.getState(), summary: timetracker.summary() });
    }
    if (request.url === '/api/time/start' && request.method === 'POST') {
      return json(response, 201, timetracker.start(await body(request)));
    }
    if (request.url === '/api/time/stop' && request.method === 'POST') {
      return json(response, 200, timetracker.stop(await body(request)));
    }
    if (request.url === '/api/time/manual' && request.method === 'POST') {
      return json(response, 201, timetracker.addManual(await body(request)));
    }
    if (request.url === '/api/time/bill' && request.method === 'POST') {
      const input = await body(request);
      const ids = new Set(Array.isArray(input.ids) ? input.ids : []);
      const entries = timetracker.getState().entries.filter(e => ids.has(e.id) && e.billable && !e.billed && e.amount > 0);
      if (!entries.length || entries.length !== ids.size) {
        return json(response, 400, { error: 'Select only existing unbilled billable entries' });
      }
      const client = (typeof input.client === 'string' && input.client.trim()) || entries[0].client || 'Client';
      const currency = entries[0].currency || 'USD';
      if (entries.some(e => (e.currency || 'USD') !== currency || (e.client || '') !== (entries[0].client || '') || e.dealId !== entries[0].dealId)) {
        return json(response, 400, { error: 'Select entries for the same client, currency, and deal' });
      }
      const items = entries.map(e => {
        const billingDetails = ` (${e.durationSec}s @ ${e.hourlyRate} ${currency}/h)`;
        return {
          description: e.description.slice(0, 200 - billingDetails.length) + billingDetails,
          qty: 1,
          unitPrice: e.amount,
        };
      });
      const inv = finance.upsertInvoice({
        client,
        currency,
        status: 'draft',
        dealId: entries[0].dealId,
        items,
        notes: `Generated from ${entries.length} time log(s).`,
      });
      timetracker.markBilled(entries.map(e => e.id), inv.id);
      return json(response, 201, { invoice: inv, billedCount: entries.length });
    }
    const timeMatch = request.url?.match(/^\/api\/time\/([a-f0-9-]{36})$/);
    if (timeMatch && request.method === 'DELETE') {
      return timetracker.remove(timeMatch[1])
        ? json(response, 200, { deleted: true })
        : json(response, 404, { error: 'Time entry not found' });
    }
    if (request.url === '/api/wiki' && request.method === 'GET') {
      return json(response, 200, { categories: wikiCategories, templates: wikiTemplates, docs: wiki.list() });
    }
    if (request.url === '/api/wiki' && request.method === 'POST') {
      return json(response, 201, wiki.upsert(await body(request)));
    }
    const wikiMatch = request.url?.match(/^\/api\/wiki\/([a-f0-9-]{36})$/);
    if (wikiMatch) {
      const existing = wiki.find(wikiMatch[1]);
      if (!existing) return json(response, 404, { error: 'Document not found' });
      if (request.method === 'PUT') return json(response, 200, wiki.upsert(await body(request), existing));
      if (request.method === 'DELETE') {
        wiki.remove(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    const exportMatch = request.url?.match(/^\/api\/export\/(deals|invoices|transactions|tasks)\.csv$/);
    if (exportMatch && request.method === 'GET') {
      const kind = exportMatch[1];
      const csvCell = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const toCsv = (headers, rows) => [headers.map(csvCell).join(','), ...rows.map(r => r.map(csvCell).join(','))].join('\r\n');
      let csv = '';
      if (kind === 'deals') {
        csv = toCsv(['ID', 'Title', 'Client', 'Stage', 'Amount', 'Currency', 'Email', 'Phone', 'Updated'],
          deals.list().map(d => [d.id, d.title, d.client, d.stage, d.amount ?? '', d.currency, d.email, d.phone, new Date(d.updatedAt).toISOString()]));
      } else if (kind === 'invoices') {
        csv = toCsv(['Number', 'Client', 'Status', 'Subtotal', 'Tax', 'Total', 'Currency', 'DueDate', 'Created'],
          finance.listInvoices().map(i => [i.number, i.client, i.effectiveStatus, i.subtotal, i.taxAmount, i.total, i.currency, i.dueDate, new Date(i.createdAt).toISOString()]));
      } else if (kind === 'transactions') {
        csv = toCsv(['Date', 'Type', 'Category', 'Description', 'Amount', 'Currency', 'Notes'],
          finance.listTransactions().map(t => [t.date, t.type, t.category, t.description, t.amount, t.currency, t.notes]));
      } else {
        csv = toCsv(['ID', 'Title', 'Area', 'Status', 'Due', 'RepeatDays'],
          tasks.map(t => [t.id, t.title, t.area, t.status, t.due ? new Date(t.due).toISOString() : '', t.repeat || 0]));
      }
      response.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="business-os-${kind}.csv"`,
      });
      return response.end('\uFEFF' + csv);
    }
    const portalMatch = request.url?.match(/^\/portal\/([a-f0-9]{16,64})$/);
    if (portalMatch && request.method === 'GET') {
      const client = clients.findByToken(portalMatch[1]);
      if (!client) {
        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return response.end(publicText(businessRecord()?.parameters ?? {}).t.notFound.portal);
      }
      const enriched = enrichClient360(client, {
        deals: deals.list(),
        invoices: finance.listInvoices(),
        timeEntries: timetracker.getState().entries,
        projects: projects.list(),
        tickets: tickets.list(),
      });
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return response.end(renderClientPortalHtml(enriched, businessRecord()?.parameters ?? {}, stages));
    }
    if (request.url === '/api/clients' && request.method === 'GET') {
      const ctx = { deals: deals.list(), invoices: finance.listInvoices(), timeEntries: timetracker.getState().entries };
      return json(response, 200, {
        statuses: clientStatuses,
        clients: clients.list().map(c => enrichClient360(c, ctx)),
      });
    }
    if (request.url === '/api/clients' && request.method === 'POST') {
      return json(response, 201, clients.upsert(await body(request)));
    }
    if (request.url === '/api/clients/sync' && request.method === 'POST') {
      return json(response, 200, clients.syncFromRecords(deals.list(), finance.listInvoices()));
    }
    const clientMatch = request.url?.match(/^\/api\/clients\/([a-f0-9-]{36})(?:\/(regenerate-token))?$/);
    if (clientMatch) {
      const existing = clients.find(clientMatch[1]);
      if (!existing) return json(response, 404, { error: 'Client not found' });
      if (clientMatch[2] === 'regenerate-token' && request.method === 'POST') {
        return json(response, 200, clients.regenerateToken(existing.id));
      }
      if (request.method === 'PUT') return json(response, 200, clients.upsert(await body(request), existing));
      if (request.method === 'DELETE') {
        clients.remove(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    if (request.url === '/api/rules' && request.method === 'GET') {
      return json(response, 200, {
        triggers: ruleTriggers,
        actions: ruleActions,
        recipes: ruleRecipes,
        rules: rules.list(),
        logs: rules.logs(),
      });
    }
    if (request.url === '/api/rules' && request.method === 'POST') {
      return json(response, 201, rules.upsert(await body(request)));
    }
    const ruleMatch = request.url?.match(/^\/api\/rules\/([a-f0-9-]{36})(?:\/(toggle))?$/);
    if (ruleMatch) {
      const existing = rules.find(ruleMatch[1]);
      if (!existing) return json(response, 404, { error: 'Rule not found' });
      if (ruleMatch[2] === 'toggle' && request.method === 'POST') {
        return json(response, 200, rules.toggle(existing.id));
      }
      if (request.method === 'DELETE') {
        rules.remove(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    if (request.url === '/api/analytics' && request.method === 'GET') {
      const now = new Date();
      const months = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
        months.push(d.toISOString().slice(0, 7));
      }
      const txs = finance.listTransactions();
      const monthlyCashFlow = months.map(ym => {
        let income = 0, expense = 0;
        for (const t of txs) {
          if (String(t.date || '').startsWith(ym)) {
            if (t.type === 'income') income += t.amount;
            else expense += t.amount;
          }
        }
        return {
          month: ym,
          income: Math.round(income * 100) / 100,
          expense: Math.round(expense * 100) / 100,
          net: Math.round((income - expense) * 100) / 100,
        };
      });

      const weights = { lead: 0.1, qualified: 0.25, proposal: 0.5, negotiation: 0.75, won: 1, lost: 0 };
      const dealList = deals.list();
      const pipelineForecast = Object.entries(stages).filter(([k]) => k !== 'lost').map(([key, label]) => {
        const items = dealList.filter(d => d.stage === key);
        const raw = Math.round(items.reduce((s, d) => s + (Number(d.amount) || 0), 0) * 100) / 100;
        const weighted = Math.round(raw * (weights[key] ?? 0) * 100) / 100;
        return { stage: key, label, count: items.length, raw, weighted, weight: Math.round((weights[key] ?? 0) * 100) };
      });

      const closed = dealList.filter(d => d.stage === 'won' || d.stage === 'lost');
      const wonDeals = dealList.filter(d => d.stage === 'won');
      const winRate = closed.length ? Math.round((wonDeals.length / closed.length) * 1000) / 10 : 0;
      const avgDealSize = wonDeals.length
        ? Math.round((wonDeals.reduce((s, d) => s + (Number(d.amount) || 0), 0) / wonDeals.length) * 100) / 100
        : 0;

      const ltvMap = new Map();
      for (const inv of finance.listInvoices()) {
        if ((inv.effectiveStatus || inv.status) === 'paid') {
          ltvMap.set(inv.client, Math.round(((ltvMap.get(inv.client) ?? 0) + inv.total) * 100) / 100);
        }
      }
      const topClients = [...ltvMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([client, total]) => ({ client, total }));

      const mrrSum = catalog.mrrSummary();
      const teamSum = team.summary();
      const primaryCur = businessRecord()?.parameters?.currency || 'USD';
      const monthlyMrr = mrrSum.mrrByCurrency[primaryCur] ?? Object.values(mrrSum.mrrByCurrency)[0] ?? 0;
      const payrollBurn = teamSum.monthlyBurnByCurrency[primaryCur] ?? Object.values(teamSum.monthlyBurnByCurrency)[0] ?? 0;
      const avgMonthlyExpense = Math.round((monthlyCashFlow.reduce((s, m) => s + m.expense, 0) / Math.max(1, monthlyCashFlow.length)) * 100) / 100;
      const grossMonthlyBurn = Math.round((payrollBurn + avgMonthlyExpense) * 100) / 100;

      return json(response, 200, {
        currency: primaryCur,
        monthlyCashFlow,
        pipelineForecast,
        totalWeightedForecast: Math.round(pipelineForecast.filter(p => p.stage !== 'won').reduce((s, p) => s + p.weighted, 0) * 100) / 100,
        winRate,
        avgDealSize,
        topClients,
        runway: {
          monthlyMrr,
          payrollBurn,
          avgMonthlyExpense,
          grossMonthlyBurn,
          netMonthlyBurn: Math.round(Math.max(0, grossMonthlyBurn - monthlyMrr) * 100) / 100,
        },
      });
    }
    if (request.url === '/api/backup/export' && request.method === 'GET') {
      const snapshot = {
        exportedAt: new Date().toISOString(),
        app: 'Business OS',
        business: businessRecord()?.parameters ?? {},
        tasks,
        deals: deals.list(),
        clients: clients.list(),
        invoices: finance.listInvoices(),
        transactions: finance.listTransactions(),
        timelogs: timetracker.getState(),
        goals: goals.list(),
        kpis: kpis.list(),
        wiki: wiki.list(),
        rules: rules.list(),
        outreach: outreach.list(),
        keywords: keywords.list(),
        contentPlan: contentPlan.list(),
        competitors: competitors.list(),
        aiVisibility: aiVisibility.get(),
      };
      const stamp = new Date().toISOString().slice(0, 10);
      response.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="business-os-backup-${stamp}.json"`,
      });
      return response.end(JSON.stringify(snapshot, null, 2));
    }
    if (request.url === '/api/catalog' && request.method === 'GET') {
      return json(response, 200, {
        billingTypes,
        items: catalog.listItems(),
        retainers: catalog.listRetainers(),
        mrr: catalog.mrrSummary(),
      });
    }
    if (request.url === '/api/catalog/items' && request.method === 'POST') {
      return json(response, 201, catalog.upsertItem(await body(request)));
    }
    const catItemMatch = request.url?.match(/^\/api\/catalog\/items\/([a-f0-9-]{36})$/);
    if (catItemMatch) {
      const existing = catalog.findItem(catItemMatch[1]);
      if (!existing) return json(response, 404, { error: 'Catalog item not found' });
      if (request.method === 'PUT') return json(response, 200, catalog.upsertItem(await body(request), existing));
      if (request.method === 'DELETE') {
        catalog.removeItem(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    if (request.url === '/api/catalog/retainers' && request.method === 'POST') {
      return json(response, 201, catalog.upsertRetainer(await body(request)));
    }
    const retMatch = request.url?.match(/^\/api\/catalog\/retainers\/([a-f0-9-]{36})(?:\/(invoice))?$/);
    if (retMatch) {
      const existing = catalog.findRetainer(retMatch[1]);
      if (!existing) return json(response, 404, { error: 'Retainer not found' });
      if (retMatch[2] === 'invoice' && request.method === 'POST') {
        const inv = finance.upsertInvoice({
          client: existing.client,
          currency: existing.currency,
          status: 'sent',
          dueDate: new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10),
          items: [{ description: `${existing.plan} (${existing.interval} retainer)`, qty: 1, unitPrice: existing.amount }],
          notes: `Recurring retainer billing — ${existing.plan}`,
        });
        const updatedRetainer = catalog.advanceRetainer(existing.id);
        rules.fire('invoice.created', inv, ruleHandlers);
        return json(response, 201, { invoice: inv, retainer: updatedRetainer });
      }
      if (request.method === 'PUT') return json(response, 200, catalog.upsertRetainer(await body(request), existing));
      if (request.method === 'DELETE') {
        catalog.removeRetainer(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    const publicFormMatch = request.url?.match(/^\/form\/([a-z0-9-]{1,64})$/);
    if (publicFormMatch && request.method === 'GET') {
      const form = forms.findBySlug(publicFormMatch[1]);
      if (!form) {
        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return response.end(publicText(businessRecord()?.parameters ?? {}).t.notFound.form);
      }
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return response.end(renderPublicFormHtml(form, businessRecord()?.parameters ?? {}));
    }
    const submitFormMatch = request.url?.match(/^\/api\/public\/forms\/([a-z0-9-]{1,64})\/submit$/);
    if (submitFormMatch && request.method === 'POST') {
      const form = forms.findBySlug(submitFormMatch[1]);
      if (!form) return json(response, 404, { error: 'Lead form not found' });
      const input = await body(request);
      const name = String(input.name || '').trim();
      const email = String(input.email || '').trim();
      const message = String(input.message || '').trim();
      if (!name || !email || !message) return json(response, 400, { error: 'Please fill in name, email, and project details' });
      const budget = input.budget !== undefined && input.budget !== '' ? Number(input.budget) : null;
      const clientLabel = String(input.company || '').trim() || name;
      const deal = deals.update({
        title: `${form.title}: ${clientLabel}`.slice(0, 160),
        client: clientLabel.slice(0, 160),
        email: email.slice(0, 200),
        phone: String(input.phone || '').trim().slice(0, 80),
        stage: form.defaultStage,
        amount: Number.isFinite(budget) && budget >= 0 ? budget : null,
        currency: form.defaultCurrency,
        followupDays: 1,
        notes: `Submitted via form "${form.title}" by ${name}:\n${message}`.slice(0, 4000),
      });
      const submission = forms.recordSubmission(form, input, deal.id);
      rules.fire('deal.created', deal, ruleHandlers);
      return json(response, 201, { submission, dealId: deal.id });
    }
    if (request.url === '/api/forms' && request.method === 'GET') {
      return json(response, 200, { forms: forms.list(), submissions: forms.submissions() });
    }
    if (request.url === '/api/forms' && request.method === 'POST') {
      return json(response, 201, forms.upsert(await body(request)));
    }
    const formMatch = request.url?.match(/^\/api\/forms\/([a-f0-9-]{36})$/);
    if (formMatch) {
      const existing = forms.find(formMatch[1]);
      if (!existing) return json(response, 404, { error: 'Form not found' });
      if (request.method === 'PUT') return json(response, 200, forms.upsert(await body(request), existing));
      if (request.method === 'DELETE') {
        forms.remove(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    if (request.url === '/api/bookings' && request.method === 'GET') {
      return json(response, 200, { eventTypes: bookings.listEventTypes(), bookings: bookings.listBookings() });
    }
    if (request.url === '/api/bookings/types' && request.method === 'POST') {
      return json(response, 201, bookings.upsertEventType(await body(request)));
    }
    const etMatch = request.url?.match(/^\/api\/bookings\/types\/([a-f0-9-]{36})$/);
    if (etMatch && request.method === 'DELETE') {
      return bookings.removeEventType(etMatch[1])
        ? json(response, 200, { deleted: true })
        : json(response, 404, { error: 'Meeting type not found' });
    }
    const bookingActionMatch = request.url?.match(/^\/api\/bookings\/([a-f0-9-]{36})\/(cancel|ics)$/);
    if (bookingActionMatch) {
      const existing = bookings.findBooking(bookingActionMatch[1]);
      if (!existing) return json(response, 404, { error: 'Booking not found' });
      if (bookingActionMatch[2] === 'ics' && request.method === 'GET') {
        response.writeHead(200, {
          'Content-Type': 'text/calendar; charset=utf-8',
          'Content-Disposition': `attachment; filename="booking-${existing.date}.ics"`,
        });
        return response.end(renderBookingIcs(existing, businessRecord()?.parameters ?? {}));
      }
      if (bookingActionMatch[2] === 'cancel' && request.method === 'POST') {
        return json(response, 200, bookings.cancelBooking(existing.id));
      }
    }
    const publicBookMatch = request.url?.match(/^\/book\/([a-z0-9-]{1,64})$/);
    if (publicBookMatch && request.method === 'GET') {
      const et = bookings.findEventTypeBySlug(publicBookMatch[1]);
      if (!et) {
        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return response.end(publicText(businessRecord()?.parameters ?? {}).t.notFound.book);
      }
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return response.end(renderPublicBookingHtml(et, businessRecord()?.parameters ?? {}));
    }
    const submitBookMatch = request.url?.match(/^\/api\/public\/book\/([a-z0-9-]{1,64})$/);
    if (submitBookMatch && request.method === 'POST') {
      const input = await body(request);
      const et = bookings.findEventTypeBySlug(submitBookMatch[1]);
      if (!et) return json(response, 404, { error: 'Booking page not found' });
      const booking = bookings.createBooking(et, input);
      ruleHandlers.createTask({
        title: `Meeting: ${et.title} with ${booking.guestName}`.slice(0, 160),
        area: 'ops',
        due: booking.startMs,
      });
      return json(response, 201, { booking });
    }
    if (request.url === '/api/tickets' && request.method === 'GET') {
      return json(response, 200, {
        priorities: ticketPriorities,
        statuses: ticketStatuses,
        summary: tickets.summary(),
        tickets: tickets.list(),
      });
    }
    if (request.url === '/api/tickets' && request.method === 'POST') {
      return json(response, 201, tickets.create(await body(request)));
    }
    const ticketMatch = request.url?.match(/^\/api\/tickets\/([a-f0-9-]{36})(?:\/(status|reply))?$/);
    if (ticketMatch) {
      const existing = tickets.find(ticketMatch[1]);
      if (!existing) return json(response, 404, { error: 'Ticket not found' });
      if (ticketMatch[2] === 'status' && request.method === 'POST') {
        const input = await body(request);
        return json(response, 200, tickets.updateStatus(existing.id, input.status));
      }
      if (ticketMatch[2] === 'reply' && request.method === 'POST') {
        return json(response, 200, tickets.addReply(existing.id, await body(request)));
      }
      if (!ticketMatch[2] && request.method === 'DELETE') {
        tickets.remove(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    if (request.url === '/api/proposals' && request.method === 'GET') {
      return json(response, 200, { statuses: proposalStatuses, proposals: proposals.list() });
    }
    if (request.url === '/api/proposals' && request.method === 'POST') {
      return json(response, 201, proposals.create(await body(request)));
    }
    const propMatch = request.url?.match(/^\/api\/proposals\/([a-f0-9-]{36})$/);
    if (propMatch && request.method === 'DELETE') {
      return proposals.remove(propMatch[1])
        ? json(response, 200, { deleted: true })
        : json(response, 404, { error: 'Proposal not found' });
    }
    const pubPropMatch = request.url?.match(/^\/proposal\/([a-f0-9]{16,64})$/);
    if (pubPropMatch && request.method === 'GET') {
      const prop = proposals.recordView(pubPropMatch[1]);
      if (!prop) {
        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return response.end(publicText(businessRecord()?.parameters ?? {}).t.notFound.prop);
      }
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return response.end(renderPublicProposalHtml(prop, businessRecord()?.parameters ?? {}));
    }
    const acceptPropMatch = request.url?.match(/^\/api\/public\/proposals\/([a-f0-9]{16,64})\/accept$/);
    if (acceptPropMatch && request.method === 'POST') {
      const input = await body(request);
      const accepted = proposals.accept(acceptPropMatch[1], input.signerName);
      if (!accepted) return json(response, 404, { error: 'Proposal not found' });
      if (accepted.dealId) {
        const linkedDeal = deals.find(accepted.dealId);
        if (linkedDeal && linkedDeal.stage !== 'won') {
          const updatedDeal = deals.update({
            title: linkedDeal.title, client: linkedDeal.client, email: linkedDeal.email, phone: linkedDeal.phone,
            notes: linkedDeal.notes, stage: 'won', amount: linkedDeal.amount, currency: linkedDeal.currency,
            followupDays: linkedDeal.followupDays,
          }, linkedDeal);
          rules.fire('deal.stage_changed', updatedDeal, ruleHandlers);
          rules.fire('deal.won', updatedDeal, ruleHandlers);
        }
      }
      webhooks.dispatch('proposal.accepted', accepted);
      return json(response, 200, { proposal: accepted });
    }
    if (request.url === '/api/team' && request.method === 'GET') {
      return json(response, 200, { statuses: memberStatuses, summary: team.summary(), members: team.list() });
    }
    if (request.url === '/api/team' && request.method === 'POST') {
      return json(response, 201, team.upsert(await body(request)));
    }
    const teamMatch = request.url?.match(/^\/api\/team\/([a-f0-9-]{36})$/);
    if (teamMatch && request.method === 'DELETE') {
      return team.remove(teamMatch[1])
        ? json(response, 200, { deleted: true })
        : json(response, 404, { error: 'Team member not found' });
    }
    if (teamMatch && request.method === 'PUT') {
      const input = await body(request);
      const member = team.find(teamMatch[1]);
      return member
        ? json(response, 200, team.upsert(input, member))
        : json(response, 404, { error: 'Team member not found' });
    }
    if (request.url === '/api/notifications' && request.method === 'GET') {
      const now = Date.now();
      const items = [];
      const discovery = outreach.discovery();
      const mail = discovery.chromeGmail || discovery.webmailStatus;
      if ((discovery.chromeGmail || discovery.webmailProvider) && ['login', 'review', 'error'].includes(mail?.state)) {
        items.push({
          kind: 'warn', icon: '✉️',
          title: mail.state === 'login' ? 'Почта в Chrome требует входа или проверки' : 'Проверьте вкладку почты в Chrome',
          detail: mail.url || 'Откройте веб-почту в Chrome', at: mail.at,
          outreachAction: { type: discovery.chromeGmail ? 'chrome-mail' : 'mail' },
        });
      }
      for (const prospect of outreach.list()) {
        if (prospect.stage === 'declined') continue;
        if (outreachBrowserNeedsUser(prospect.browser?.state) &&
            prospect.browser.placementUrl === prospect.url && prospect.browser.targetPage === prospect.targetPage &&
            prospect.stage === 'prospect') {
          items.push({
            kind: 'warn', icon: '🔗',
            title: `${prospect.browser.state.startsWith('login') ? 'Требуется вход' : 'CAPTCHA'} на площадке ${prospect.domain}`,
            detail: prospect.browser.url || prospect.url, at: prospect.browser.at ?? prospect.updatedAt,
            outreachAction: { type: 'placement', id: prospect.id },
          });
        }
        if (outreachBrowserNeedsUser(prospect.verification?.state) &&
            (!prospect.verification.targetPage || prospect.verification.targetPage === prospect.targetPage)) {
          items.push({
            kind: 'warn', icon: '🔎',
            title: `${prospect.verification.state === 'login' ? 'Требуется вход' : 'CAPTCHA'} при проверке ссылки на ${prospect.domain}`,
            detail: prospect.verification.url, at: prospect.verification.at,
            outreachAction: { type: 'verification', id: prospect.id },
          });
        }
      }
      for (const inv of finance.listInvoices()) {
        if (inv.effectiveStatus === 'overdue') {
          items.push({ kind: 'danger', icon: '💰', title: `Overdue invoice ${inv.number} (${inv.client})`, detail: `${inv.total} ${inv.currency} · Due ${inv.dueDate}`, target: '#open-finance', at: inv.updatedAt });
        }
      }
      for (const t of tickets.list()) {
        if (t.slaBreached || (t.status !== 'resolved' && t.priority === 'urgent')) {
          items.push({ kind: 'danger', icon: '🎫', title: `${t.slaBreached ? 'SLA Breached' : 'Urgent Ticket'}: ${t.number}`, detail: `${t.subject} (${t.client})`, target: '#open-tickets', at: t.updatedAt });
        }
      }
      for (const p of proposals.list()) {
        if (p.status === 'accepted') {
          items.push({ kind: 'success', icon: '📄', title: `Proposal accepted: ${p.number}`, detail: `${p.client} signed by ${p.acceptedBy}`, target: '#open-proposals', at: p.acceptedAt || p.updatedAt });
        } else if (p.status === 'viewed') {
          items.push({ kind: 'info', icon: '👀', title: `Proposal viewed (${p.views}×): ${p.number}`, detail: `${p.title} · ${p.client}`, target: '#open-proposals', at: p.lastViewedAt || p.updatedAt });
        }
      }
      for (const d of deals.list()) {
        if (!['won', 'lost'].includes(d.stage) && now - (d.updatedAt || d.createdAt || now) >= 7 * 86400_000) {
          items.push({ kind: 'warn', icon: '💼', title: `Stale deal (7+ days): ${d.title}`, detail: `${d.client} · Stage: ${d.stage}`, target: '#open-crm', at: d.updatedAt });
        }
      }
      for (const b of bookings.listBookings().slice(0, 5)) {
        if (b.status === 'confirmed') {
          items.push({ kind: 'info', icon: '📅', title: `Booking: ${b.eventTitle}`, detail: `${b.guestName} · ${b.date} ${b.time} UTC`, target: '#open-bookings', at: b.createdAt });
        }
      }
      for (const s of forms.submissions().slice(0, 5)) {
        items.push({ kind: 'success', icon: '📝', title: `New lead via ${s.formTitle}`, detail: `${s.name}${s.company ? ' (' + s.company + ')' : ''} <${s.email}>`, target: '#open-forms', at: s.at });
      }
      for (const invItem of inventory.list()) {
        if (invItem.lowStock) {
          items.push({ kind: 'warn', icon: '📦', title: `Low stock: ${invItem.name} (${invItem.sku})`, detail: `Only ${invItem.quantity} left (reorder at ${invItem.reorderPoint})`, target: '#open-inventory', at: invItem.updatedAt });
        }
      }
      for (const ct of contracts.list()) {
        if (ct.expiringSoon || ct.expired) {
          items.push({ kind: ct.expired ? 'danger' : 'warn', icon: '📜', title: `${ct.expired ? 'Contract expired' : 'Contract renewing soon'}: ${ct.title}`, detail: `${ct.counterparty} · Renewal: ${ct.renewalDate}`, target: '#open-contracts', at: ct.updatedAt });
        }
      }
      items.sort((a, b) => Number(Boolean(b.outreachAction)) - Number(Boolean(a.outreachAction)) || (b.at || 0) - (a.at || 0));
      return json(response, 200, { count: items.length, items: items.slice(0, 25) });
    }
    if (request.url === '/api/projects' && request.method === 'GET') {
      return json(response, 200, { statuses: projectStatuses, projects: projects.list() });
    }
    if (request.url === '/api/projects' && request.method === 'POST') {
      return json(response, 201, projects.create(await body(request)));
    }
    const projMatch = request.url?.match(/^\/api\/projects\/([a-f0-9-]{36})(?:\/(status|milestones)(?:\/([a-f0-9-]{36})\/toggle)?)?$/);
    if (projMatch) {
      const existing = projects.find(projMatch[1]);
      if (!existing) return json(response, 404, { error: 'Project not found' });
      if (projMatch[2] === 'status' && request.method === 'POST') {
        return json(response, 200, projects.updateStatus(existing.id, (await body(request)).status));
      }
      if (projMatch[2] === 'milestones' && !projMatch[3] && request.method === 'POST') {
        return json(response, 201, projects.addMilestone(existing.id, (await body(request)).title));
      }
      if (projMatch[2] === 'milestones' && projMatch[3] && request.method === 'POST') {
        return json(response, 200, projects.toggleMilestone(existing.id, projMatch[3]));
      }
      if (!projMatch[2] && request.method === 'DELETE') {
        projects.remove(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    if (request.url === '/api/webhooks' && request.method === 'GET') {
      return json(response, 200, { events: webhookEvents, hooks: webhooks.list(), deliveries: webhooks.deliveries() });
    }
    if (request.url === '/api/webhooks' && request.method === 'POST') {
      return json(response, 201, webhooks.add(await body(request)));
    }
    const hookMatch = request.url?.match(/^\/api\/webhooks\/([a-f0-9-]{36})(?:\/(toggle|test))?$/);
    if (hookMatch) {
      const existing = webhooks.find(hookMatch[1]);
      if (!existing) return json(response, 404, { error: 'Webhook not found' });
      if (hookMatch[2] === 'toggle' && request.method === 'POST') return json(response, 200, webhooks.toggle(existing.id));
      if (hookMatch[2] === 'test' && request.method === 'POST') return json(response, 200, await webhooks.test(existing.id));
      if (!hookMatch[2] && request.method === 'DELETE') {
        webhooks.remove(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    if (request.url === '/api/ai-visibility' && request.method === 'GET') {
      return json(response, 200, { ...aiVisibility.summary(), aiReady: aiConfigured(settings), job: aiVisJob, budgetBlocked: openAiBudget().nextAt !== null });
    }
    if (request.url === '/api/ai-visibility/config' && request.method === 'PUT') {
      return json(response, 200, aiVisibility.setConfig(await body(request)));
    }
    if (request.url === '/api/ai-visibility/prompts' && request.method === 'POST') {
      const input = await body(request, 100000);
      return json(response, 201, { added: aiVisibility.addPrompts(input?.text ?? input?.prompts) });
    }
    if (request.url === '/api/ai-visibility/suggest' && request.method === 'POST') {
      const input = await body(request);
      return json(response, 200, { prompts: suggestPrompts(keywords.list(), { lang: input?.lang, country: businessRecord()?.parameters?.country || '' }) });
    }
    if (request.url === '/api/ai-visibility/run' && request.method === 'POST') {
      const input = await body(request);
      const ids = Array.isArray(input?.promptIds) ? input.promptIds.filter(id => typeof id === 'string') : [];
      return json(response, 202, await runAiVisibility(ids, ['ru', 'uk', 'en', 'de'].includes(input?.lang) ? input.lang : ''));
    }
    const aiPromptMatch = request.url?.match(/^\/api\/ai-visibility\/prompts\/([a-f0-9-]{36})$/);
    if (aiPromptMatch && request.method === 'DELETE') {
      return json(response, aiVisibility.removePrompt(aiPromptMatch[1]) ? 200 : 404, { deleted: true });
    }
    if (request.url === '/api/alerts' && request.method === 'GET') {
      return json(response, 200, { ...alerts.get(), botReady: telegramBotReady() });
    }
    if (request.url === '/api/alerts' && request.method === 'PUT') {
      const input = await body(request);
      const publishChat = String(settings.list().find(item => item.name === 'Telegram')?.parameters?.chat_id ?? '').trim().toLowerCase();
      if (publishChat && typeof input?.chatId === 'string' && input.chatId.trim().toLowerCase() === publishChat) {
        return json(response, 400, { error: 'This is the channel your posts are published to — subscribers would see the alerts. Use your personal chat or a private team group.' });
      }
      return json(response, 200, { ...alerts.update(input), botReady: telegramBotReady() });
    }
    if (request.url === '/api/alerts/test' && request.method === 'POST') {
      if (!telegramBotReady()) return json(response, 400, { error: 'Add BOT_TOKEN in the Telegram integration settings first' });
      if (!alerts.get().chatId) return json(response, 400, { error: 'Enter and save the chat ID first' });
      return json(response, 200, await sendAlert(testText(alerts.get().lang)));
    }
    if (request.url === '/api/alerts/digest' && request.method === 'POST') {
      if (!telegramBotReady() || !alerts.get().chatId) return json(response, 400, { error: 'Configure the bot and chat ID first' });
      return json(response, 200, await sendAlert(weeklyDigestText({
        lang: alerts.get().lang, company: businessRecord()?.parameters?.company || '', summary: keywords.summary(),
        keywords: keywords.list(), content: contentPlan.list(), opportunities: keywords.opportunities(), decay: keywords.syncMeta().decay,
      })));
    }
    if (request.url === '/api/keywords' && request.method === 'GET') {
      return json(response, 200, {
        engines: searchEngines, summary: keywords.summary(), keywords: keywords.list(),
        opportunities: keywords.opportunities(), sync: keywords.syncMeta(), gscConfigured: searchConsoleConfigured(settings),
        annotations: annotations.list(), annotationKinds,
        publications: contentPlan.list().filter(c => c.status === 'published' || (c.publishDate && c.publishDate <= new Date().toISOString().slice(0, 10)))
          .map(c => ({ id: c.id, title: c.title, keyword: c.keyword, url: c.url, status: c.status, date: c.publishDate && c.publishDate <= new Date().toISOString().slice(0, 10) ? c.publishDate : c.publishedAt ? new Date(c.publishedAt).toISOString().slice(0, 10) : c.publishDate })),
      });
    }
    if (request.url === '/api/serp' && request.method === 'GET') {
      const state = serp.get();
      const queue = serpQueue();
      return json(response, 200, {
        config: state.config, lastRunAt: state.lastRunAt, job: serpJob, ownDomain: serpOwnDomain(), competitors: serpCompetitors(),
        providers: Object.fromEntries(Object.entries(serpProviders).map(([key, p]) => [key, { label: p.label, profile: p.profile, ready: Boolean(serpCredentials(key)) }])),
        estimate: { keywords: queue.length, requests: queue.length * Math.ceil(state.config.depth / 10), skipped: keywords.list().filter(k => k.engine !== 'google').length },
        analysis: serpAnalysis(state, keywords.list(), serpOwnDomain(), serpCompetitors()),
      });
    }
    if (request.url === '/api/serp/config' && request.method === 'PUT') {
      return json(response, 200, serp.updateConfig(await body(request)));
    }
    if (request.url === '/api/serp/run' && request.method === 'POST') {
      const input = await body(request);
      return json(response, 202, runSerpCheck(Array.isArray(input?.ids) ? input.ids.filter(x => typeof x === 'string') : []));
    }
    if (request.url === '/api/serp/competitor' && request.method === 'POST') {
      const input = await body(request);
      const domain = domainOf(input?.domain);
      if (!domain) return json(response, 400, { error: 'Enter a domain' });
      if (serpCompetitors().some(c => c.domain === domain)) return json(response, 200, { exists: true });
      return json(response, 201, competitors.upsert({ name: typeof input?.name === 'string' && input.name.trim() ? input.name : domain, website: 'https://' + domain, threat: 'medium' }));
    }
    if (request.url === '/api/report-schedule' && request.method === 'GET') {
      return json(response, 200, {
        ...reportSchedule.get(), smtpReady: Boolean(smtpConfig(settings)), botReady: telegramBotReady(), running: Boolean(reportSendRunning),
        clients: clients.list().map(c => ({ id: c.id, name: c.name, company: c.company, email: c.email, status: c.status })),
      });
    }
    if (request.url === '/api/report-schedule' && request.method === 'PUT') {
      return json(response, 200, reportSchedule.update(await body(request)));
    }
    if (request.url === '/api/report-schedule/send' && request.method === 'POST') {
      const state = reportSchedule.get();
      if (!state.clientIds.length && !state.emails.length && !state.telegramChats.length) return json(response, 400, { error: 'Add at least one recipient' });
      return json(response, 200, await sendScheduledReport('manual'));
    }
    if (request.url === '/api/annotations' && request.method === 'GET') {
      return json(response, 200, { kinds: annotationKinds, items: annotations.list() });
    }
    if (request.url === '/api/annotations' && request.method === 'POST') {
      return json(response, 201, annotations.add(await body(request)));
    }
    const annMatch = request.url?.match(/^\/api\/annotations\/([a-f0-9-]{36})$/);
    if (annMatch && request.method === 'DELETE') {
      return json(response, annotations.remove(annMatch[1]) ? 200 : 404, { deleted: true });
    }
    if (request.url === '/api/keywords/sync-gsc' && request.method === 'POST') {
      const input = await body(request);
      const days = [7, 28, 90].includes(Number(input?.days)) ? Number(input.days) : 28;
      return json(response, 200, await syncKeywordsFromGsc(days));
    }
    if (request.url === '/api/keywords/export.csv' && request.method === 'GET') {
      const cell = v => {
        const text = String(v ?? '');
        return /^[=+\-@\t\r]/.test(text) && !/^-?\d+(?:\.\d+)?%?$/.test(text) ? `"'${text.replace(/"/g, '""')}"` : `"${text.replace(/"/g, '""')}"`;
      };
      const header = ['keyword', 'group', 'engine', 'region', 'position', 'change', 'best', 'target', 'volume', 'est_clicks', 'gsc_clicks', 'gsc_impressions', 'gsc_ctr', 'url', 'last_checked'];
      const lines = keywords.list().map(k => [k.phrase, k.group, k.engine, k.region, k.position ?? '', k.change ?? '', k.best ?? '', k.target, k.volume, k.estClicks,
        k.gsc?.clicks ?? '', k.gsc?.impressions ?? '', k.gsc ? (k.gsc.ctr * 100).toFixed(2) + '%' : '', k.url, k.lastChecked ? new Date(k.lastChecked).toISOString().slice(0, 10) : ''].map(cell).join(','));
      response.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="keywords-${new Date().toISOString().slice(0, 10)}.csv"` });
      return response.end('\ufeff' + [header.join(','), ...lines].join('\r\n'));
    }
    if (request.url?.startsWith('/api/report/seo') && request.method === 'GET') {
      const html = seoReportHtml(new URL(request.url, 'http://local').searchParams.get('lang') || 'ru');
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return response.end(html);
    }
    if (request.url === '/api/keywords' && request.method === 'POST') {
      return json(response, 201, keywords.upsert(await body(request)));
    }
    if (request.url === '/api/keywords/bulk' && request.method === 'POST') {
      const input = await body(request, 200000);
      return json(response, 200, keywords.bulk(input?.text, { engine: input?.engine, region: input?.region, group: input?.group }));
    }
    const kwMatch = request.url?.match(/^\/api\/keywords\/([a-f0-9-]{36})(?:\/(position))?$/);
    if (kwMatch) {
      const existing = keywords.find(kwMatch[1]);
      if (!existing) return json(response, 404, { error: 'Keyword not found' });
      if (kwMatch[2] === 'position' && request.method === 'POST') return json(response, 200, keywords.record(existing.id, await body(request)));
      if (!kwMatch[2] && request.method === 'PUT') return json(response, 200, keywords.upsert(await body(request), existing));
      if (!kwMatch[2] && request.method === 'DELETE') {
        keywords.remove(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    if (request.url === '/api/content-plan' && request.method === 'GET') {
      return json(response, 200, { types: contentTypes, channels: contentChannels, statuses: contentStatuses, summary: contentPlan.summary(), items: contentPlan.list() });
    }
    if (request.url === '/api/content-plan' && request.method === 'POST') {
      return json(response, 201, contentPlan.upsert(await body(request)));
    }
    const cpMatch = request.url?.match(/^\/api\/content-plan\/([a-f0-9-]{36})(?:\/(task|brief))?$/);
    if (cpMatch) {
      const existing = contentPlan.find(cpMatch[1]);
      if (!existing) return json(response, 404, { error: 'Content item not found' });
      if (cpMatch[2] === 'brief' && request.method === 'POST') {
        const input = await body(request);
        const lang = ['ru', 'uk', 'en', 'de'].includes(input?.lang) ? input.lang : 'ru';
        const ctx = briefContext(existing, { keywords: keywords.list(), contentItems: contentPlan.list(), business: businessRecord()?.parameters ?? {} });
        let text = '';
        let source = 'template';
        let notice = '';
        if (input?.useAi !== false && aiConfigured(settings)) {
          if (openAiBudget().nextAt !== null) notice = 'ai_limit';
          else {
            try {
              const result = await generateText(settings, briefPrompt(existing, ctx, lang));
              text = result.text;
              source = `${result.provider} · ${result.model}`;
            } catch (error) { notice = 'ai_failed: ' + error.message; }
          }
        } else if (input?.useAi !== false) notice = 'ai_not_configured';
        if (!text) text = templateBrief(existing, ctx, lang);
        return json(response, 200, { item: contentPlan.setBrief(existing.id, text, source), notice });
      }
      if (cpMatch[2] === 'brief' && request.method === 'PUT') {
        const input = await body(request, 60000);
        return json(response, 200, { item: contentPlan.setBrief(existing.id, String(input?.brief ?? ''), 'manual') });
      }
      if (cpMatch[2] === 'task' && request.method === 'POST') {
        if (existing.taskId && tasks.some(t => t.id === existing.taskId)) return json(response, 409, { error: 'A task already exists for this item' });
        return json(response, 201, preparePlannedContent(existing));
      }
      if (!cpMatch[2] && request.method === 'PUT') return json(response, 200, contentPlan.upsert(await body(request), existing));
      if (!cpMatch[2] && request.method === 'DELETE') {
        contentPlan.remove(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    if (request.url === '/api/competitors' && request.method === 'GET') {
      return json(response, 200, { threatLevels, competitors: competitors.list() });
    }
    if (request.url === '/api/competitors' && request.method === 'POST') {
      return json(response, 201, competitors.upsert(await body(request)));
    }
    const compMatch = request.url?.match(/^\/api\/competitors\/([a-f0-9-]{36})$/);
    if (compMatch) {
      const existing = competitors.find(compMatch[1]);
      if (!existing) return json(response, 404, { error: 'Competitor not found' });
      if (request.method === 'PUT') return json(response, 200, competitors.upsert(await body(request), existing));
      if (request.method === 'DELETE') {
        competitors.remove(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    if (request.url === '/api/surveys' && request.method === 'GET') {
      return json(response, 200, { summary: surveys.npsSummary(), surveys: surveys.list(), responses: surveys.responses() });
    }
    if (request.url === '/api/surveys' && request.method === 'POST') {
      return json(response, 201, surveys.create(await body(request)));
    }
    const survMatch = request.url?.match(/^\/api\/surveys\/([a-f0-9-]{36})$/);
    if (survMatch && request.method === 'DELETE') {
      return surveys.remove(survMatch[1])
        ? json(response, 200, { deleted: true })
        : json(response, 404, { error: 'Survey not found' });
    }
    const pubSurveyMatch = request.url?.match(/^\/survey\/([a-z0-9-]{1,64})$/);
    if (pubSurveyMatch && request.method === 'GET') {
      const s = surveys.findBySlug(pubSurveyMatch[1]);
      if (!s) {
        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return response.end(publicText(businessRecord()?.parameters ?? {}).t.notFound.survey);
      }
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return response.end(renderPublicSurveyHtml(s, businessRecord()?.parameters ?? {}));
    }
    const subSurveyMatch = request.url?.match(/^\/api\/public\/surveys\/([a-z0-9-]{1,64})\/submit$/);
    if (subSurveyMatch && request.method === 'POST') {
      const s = surveys.findBySlug(subSurveyMatch[1]);
      if (!s) return json(response, 404, { error: 'Survey not found' });
      return json(response, 201, surveys.recordResponse(s, await body(request)));
    }
    if (request.url?.startsWith('/api/search') && request.method === 'GET') {
      const url = new URL(request.url, 'http://localhost');
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();
      if (!q) return json(response, 200, { results: [] });
      const results = [];
      const has = (...vals) => vals.some(v => String(v || '').toLowerCase().includes(q));
      for (const d of deals.list()) {
        if (has(d.title, d.client, d.email)) results.push({ icon: '💼', label: `${d.title} · ${d.client}`, hint: 'deal · ' + d.stage, target: '#open-crm' });
      }
      for (const c of clients.list()) {
        if (has(c.name, c.company, c.email)) results.push({ icon: '👥', label: `${c.name}${c.company && c.company !== c.name ? ' (' + c.company + ')' : ''}`, hint: 'client', target: '#open-clients' });
      }
      for (const i of finance.listInvoices()) {
        if (has(i.number, i.client)) results.push({ icon: '🧾', label: `${i.number} · ${i.client} (${i.total} ${i.currency})`, hint: 'invoice · ' + i.effectiveStatus, target: '#open-finance' });
      }
      for (const p of proposals.list()) {
        if (has(p.number, p.title, p.client)) results.push({ icon: '📄', label: `${p.number} · ${p.title} (${p.client})`, hint: 'proposal · ' + p.status, target: '#open-proposals' });
      }
      for (const pr of projects.list()) {
        if (has(pr.name, pr.client)) results.push({ icon: '🗂', label: `${pr.name}${pr.client ? ' · ' + pr.client : ''} (${pr.progressPct}%)`, hint: 'project', target: '#open-projects' });
      }
      for (const t of tickets.list()) {
        if (has(t.number, t.subject, t.client)) results.push({ icon: '🎫', label: `${t.number} · ${t.subject} (${t.client})`, hint: 'ticket · ' + t.status, target: '#open-tickets' });
      }
      for (const w of wiki.list()) {
        if (has(w.title, w.content, ...(w.tags || []))) results.push({ icon: '📚', label: w.title, hint: 'wiki', target: '#open-wiki' });
      }
      for (const comp of competitors.list()) {
        if (has(comp.name, comp.howWeWin, comp.pricing)) results.push({ icon: '⚔️', label: comp.name, hint: 'competitor', target: '#open-competitors' });
      }
      for (const k of keywords.list()) {
        if (has(k.phrase, k.url, k.group)) results.push({ icon: '🔑', label: `${k.phrase}${k.position ? ' · #' + k.position : ''}`, hint: 'keyword', target: '#open-keywords' });
      }
      for (const c of contentPlan.list()) {
        if (has(c.title, c.keyword, c.notes)) results.push({ icon: '🗓', label: `${c.title}${c.publishDate ? ' · ' + c.publishDate : ''}`, hint: 'content · ' + c.status, target: '#open-content-plan' });
      }
      return json(response, 200, { results: results.slice(0, 15) });
    }
    if (request.url === '/api/inventory' && request.method === 'GET') {
      return json(response, 200, { summary: inventory.summary(), items: inventory.list() });
    }
    if (request.url === '/api/inventory' && request.method === 'POST') {
      return json(response, 201, inventory.upsert(await body(request)));
    }
    const invItemMatch = request.url?.match(/^\/api\/inventory\/([a-f0-9-]{36})(?:\/(adjust))?$/);
    if (invItemMatch) {
      const existing = inventory.find(invItemMatch[1]);
      if (!existing) return json(response, 404, { error: 'Inventory item not found' });
      if (invItemMatch[2] === 'adjust' && request.method === 'POST') {
        const updated = inventory.adjust(existing.id, (await body(request)).delta);
        return updated
          ? json(response, 200, updated)
          : json(response, 404, { error: 'Inventory item not found' });
      }
      if (!invItemMatch[2] && request.method === 'DELETE') {
        inventory.remove(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    if (request.url === '/api/vendors' && request.method === 'GET') {
      return json(response, 200, { summary: vendors.summary(), vendors: vendors.list() });
    }
    if (request.url === '/api/vendors' && request.method === 'POST') {
      return json(response, 201, vendors.upsert(await body(request)));
    }
    const vendMatch = request.url?.match(/^\/api\/vendors\/([a-f0-9-]{36})(?:\/(pay))?$/);
    if (vendMatch) {
      const existing = vendors.find(vendMatch[1]);
      if (!existing) return json(response, 404, { error: 'Vendor not found' });
      if (vendMatch[2] === 'pay' && request.method === 'POST') {
        const tx = finance.addTransaction({
          type: 'expense',
          category: existing.category || 'Software / SaaS',
          description: `Vendor bill: ${existing.name}`,
          amount: existing.monthlyCost > 0 ? existing.monthlyCost : 1,
          currency: existing.currency || 'USD',
          notes: `Logged from Vendors & Bills (${existing.name})`,
        });
        return json(response, 201, { transaction: tx });
      }
      if (!vendMatch[2] && request.method === 'DELETE') {
        vendors.remove(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    if (request.url === '/api/demo/seed' && request.method === 'POST') {
      const created = [];
      if (!keywords.list().length) {
        const day = 86400_000;
        for (const [phrase, volume, positions, group] of [
          ['seo продвижение сайта', 4400, [18, 14, 11], 'Услуги'],
          ['аудит сайта цена', 1300, [9, 7, 6], 'Услуги'],
          ['контекстная реклама', 2900, [34, 29, 31], 'Реклама'],
          ['продвижение в telegram', 880, [5, 4, 3], 'Соцсети'],
        ]) {
          const k = keywords.upsert({ phrase, volume, group, engine: 'google', region: 'UA', url: '' });
          positions.forEach((position, i) => keywords.record(k.id, { position, date: Date.now() - (positions.length - 1 - i) * 7 * day }));
        }
        created.push('keywords');
      }
      if (!contentPlan.list().length) {
        const iso = d => new Date(Date.now() + d * 86400_000).toISOString().slice(0, 10);
        contentPlan.upsert({ title: 'Чек-лист SEO-аудита на 2027 год', type: 'article', channel: 'blog', status: 'writing', publishDate: iso(3), keyword: 'аудит сайта цена' });
        contentPlan.upsert({ title: 'Кейс: +120% трафика за 4 месяца', type: 'case', channel: 'linkedin', status: 'idea', publishDate: iso(9), keyword: 'seo продвижение сайта' });
        contentPlan.upsert({ title: 'Еженедельные советы по продвижению', type: 'post', channel: 'telegram', status: 'scheduled', publishDate: iso(1) });
        created.push('content plan');
      }
      if (!deals.list().length) {
        deals.update({ title: 'Enterprise CRM Rollout', client: 'Atlas Logistics', email: 'ops@atlas.example', phone: '+1-555-0102', stage: 'negotiation', amount: 12500, currency: 'USD', followupDays: 2, notes: 'Decision call this Friday' });
        deals.update({ title: 'Q1 Growth Retainer', client: 'Nordic Roasters', email: 'ceo@nordic.example', phone: '+1-555-0199', stage: 'won', amount: 4800, currency: 'USD', followupDays: null, notes: 'Signed 6-month retainer' });
        created.push('deals');
      }
      if (!finance.listInvoices().length) {
        finance.upsertInvoice({ client: 'Nordic Roasters', clientEmail: 'ceo@nordic.example', status: 'paid', currency: 'USD', taxRate: 0, items: [{ description: 'Q1 Growth Retainer (Month 1)', qty: 1, unitPrice: 4800 }] });
        finance.addTransaction({ type: 'expense', category: 'Software / SaaS', description: 'Cloud Infrastructure & AI APIs', amount: 420, currency: 'USD' });
        created.push('finance');
      }
      if (!clients.list().length) {
        clients.syncFromRecords(deals.list(), finance.listInvoices());
        created.push('clients');
      }
      if (!projects.list().length) {
        projects.create({ name: 'Nordic Q1 Growth Sprint', client: 'Nordic Roasters', budget: 4800, spent: 1200, currency: 'USD', milestones: 'Audit & Strategy\nLanding Page Redesign\nLaunch Paid Campaigns' });
        created.push('projects');
      }
      if (!catalog.listRetainers().length) {
        catalog.upsertRetainer({ client: 'Nordic Roasters', plan: 'Monthly Growth Retainer', amount: 4800, currency: 'USD', interval: 'monthly' });
        created.push('retainers');
      }
      if (!wiki.list().length) {
        wiki.upsert(wikiTemplates[0]);
        created.push('wiki');
      }
      return json(response, 200, { seeded: created });
    }
    const goMatch = request.url?.match(/^\/go\/([a-z0-9-]{1,48})$/);
    if (goMatch && request.method === 'GET') {
      const c = campaigns.recordClick(goMatch[1]);
      if (!c) {
        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return response.end('Short link not found.');
      }
      response.writeHead(302, { Location: c.targetUrl });
      return response.end();
    }
    if (request.url === '/api/campaigns' && request.method === 'GET') {
      return json(response, 200, { campaigns: campaigns.list() });
    }
    if (request.url === '/api/campaigns' && request.method === 'POST') {
      return json(response, 201, campaigns.create(await body(request)));
    }
    const campMatch = request.url?.match(/^\/api\/campaigns\/([a-f0-9-]{36})$/);
    if (campMatch && request.method === 'DELETE') {
      return campaigns.remove(campMatch[1])
        ? json(response, 200, { deleted: true })
        : json(response, 404, { error: 'Campaign not found' });
    }
    if (request.url === '/api/okrs' && request.method === 'GET') {
      return json(response, 200, { objectives: okrs.list() });
    }
    if (request.url === '/api/okrs' && request.method === 'POST') {
      return json(response, 201, okrs.create(await body(request)));
    }
    const okrMatch = request.url?.match(/^\/api\/okrs\/([a-f0-9-]{36})(?:\/kr\/([a-f0-9-]{36}))?$/);
    if (okrMatch) {
      if (okrMatch[2] && request.method === 'POST') {
        const updated = okrs.updateKeyResult(okrMatch[1], okrMatch[2], (await body(request)).current);
        return updated ? json(response, 200, updated) : json(response, 404, { error: 'Objective not found' });
      }
      if (!okrMatch[2] && request.method === 'DELETE') {
        return okrs.remove(okrMatch[1])
          ? json(response, 200, { deleted: true })
          : json(response, 404, { error: 'Objective not found' });
      }
    }
    if (request.url === '/api/report/executive' && request.method === 'GET') {
      const html = renderExecutiveReportHtml({
        business: businessRecord()?.parameters ?? {},
        finance: finance.summary(0),
        mrr: catalog.mrrSummary(),
        deals: deals.list(),
        clients: clients.list(),
        projects: projects.list(),
        tickets: tickets.summary(),
        nps: surveys.npsSummary(),
        team: team.summary(),
        okrs: okrs.list(),
      });
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return response.end(html);
    }
    if (request.url === '/api/meetings' && request.method === 'GET') {
      return json(response, 200, { meetings: meetings.list() });
    }
    if (request.url === '/api/meetings' && request.method === 'POST') {
      return json(response, 201, meetings.create(await body(request)));
    }
    const meetMatch = request.url?.match(/^\/api\/meetings\/([a-f0-9-]{36})(?:\/(convert-tasks))?$/);
    if (meetMatch) {
      const existing = meetings.find(meetMatch[1]);
      if (!existing) return json(response, 404, { error: 'Meeting note not found' });
      if (meetMatch[2] === 'convert-tasks' && request.method === 'POST') {
        const res = meetings.markConverted(existing.id);
        const createdTasks = res.convertedItems.map(item =>
          ruleHandlers.createTask({
            title: `[Meeting: ${existing.title}] ${item.text}`.slice(0, 160),
            area: 'ops',
            due: Date.now() + 86_400_000,
          })
        );
        return json(response, 201, { meeting: res.meeting, createdCount: createdTasks.length });
      }
      if (!meetMatch[2] && request.method === 'DELETE') {
        meetings.remove(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    if (request.url === '/api/contracts' && request.method === 'GET') {
      return json(response, 200, { types: contractTypes, contracts: contracts.list() });
    }
    if (request.url === '/api/contracts' && request.method === 'POST') {
      return json(response, 201, contracts.create(await body(request)));
    }
    const contMatch = request.url?.match(/^\/api\/contracts\/([a-f0-9-]{36})$/);
    if (contMatch && request.method === 'DELETE') {
      return contracts.remove(contMatch[1])
        ? json(response, 200, { deleted: true })
        : json(response, 404, { error: 'Contract not found' });
    }
    if (request.url === '/api/kpis' && request.method === 'GET') {
      return json(response, 200, { categories: kpiCategories, items: kpis.list() });
    }
    if (request.url === '/api/kpis' && request.method === 'POST') {
      return json(response, 201, kpis.update(await body(request)));
    }
    const kpiMatch = request.url?.match(/^\/api\/kpis\/([a-f0-9-]{36})$/);
    if (kpiMatch) {
      const existing = kpis.find(kpiMatch[1]);
      if (!existing) return json(response, 404, { error: 'KPI not found' });
      if (request.method === 'PUT') {
        const input = await body(request);
        if (input.version !== existing.version) return json(response, 409, { error: 'The KPI has changed. Reopen it.' });
        return json(response, 200, kpis.update(input, existing));
      }
      if (request.method === 'DELETE') {
        kpis.remove(existing.id);
        return json(response, 200, { deleted: true });
      }
    }
    if (request.url === '/api/ai-usage' && request.method === 'POST') {
      const input = await body(request);
      return json(response, 200, { rows: usageReport(tasks, input.days), budget: openAiBudget() });
    }
    if (request.url === '/api/telegram' && request.method === 'GET') {
      return json(response, 200, { destination: telegramDestination(settings) });
    }
    if (request.url === '/api/social/channels' && request.method === 'GET') {
      return json(response, 200, { channels: listSocialChannels(settings) });
    }
    const socialMatch = request.url?.match(/^\/api\/tasks\/([a-f0-9-]{36})\/social$/);
    if (socialMatch && request.method === 'POST') {
      const input = await body(request);
      let task = tasks.find(item => item.id === socialMatch[1] && item.area === 'social');
      if (!task) return json(response, 404, { error: 'Post not found' });
      if (task.status !== 'approved') return json(response, 409, { error: 'Approve the post first' });
      const pubs = taskPublications(task);
      if (input.action === 'cancel') {
        const channelId = input.channel;
        if (!socialChannels[channelId]) return json(response, 400, { error: 'Unknown social channel' });
        if (pubs[channelId]?.state !== 'scheduled') {
          return json(response, 409, { error: 'Publication was already unscheduled or has started' });
        }
        return json(response, 200, saveChannelPublication(task, channelId, { ...pubs[channelId], state: 'cancelled' }));
      }
      if (input.action === 'resolve') {
        const channelId = input.channel;
        if (!socialChannels[channelId] || !['found', 'absent'].includes(input.resolve)) {
          return json(response, 400, { error: 'Specify a valid channel and resolution' });
        }
        if (pubs[channelId]?.state !== 'unknown') {
          return json(response, 409, { error: 'No publication check request found for this channel' });
        }
        const state = input.resolve === 'found' ? 'verified' : 'absent';
        return json(response, 200, saveChannelPublication(task, channelId, { ...pubs[channelId], state }));
      }
      if (!['publish', 'schedule'].includes(input.action)) {
        return json(response, 400, { error: 'Unknown social action' });
      }
      if (input.baseDraft !== task.draft) return json(response, 409, { error: 'The text has changed. Reopen the card.' });
      const requested = Array.isArray(input.channels)
        ? [...new Set(input.channels.filter(id => channelOrder.includes(id)))]
        : [];
      if (!requested.length) return json(response, 400, { error: 'Select at least one configured channel' });
      const imageUrl = input.imageUrl !== undefined ? normalizeImageUrl(input.imageUrl) : (task.socialImageUrl ?? '');
      let due;
      if (input.action === 'schedule') {
        due = typeof input.scheduledAt === 'string' ? Date.parse(input.scheduledAt) : NaN;
        if (!Number.isFinite(due) || due <= Date.now()) return json(response, 400, { error: 'Specify a future date and time' });
      }
      const configs = new Map();
      for (const channelId of requested) {
        const existing = pubs[channelId];
        if (existing && !['rejected', 'absent', 'cancelled', 'blocked'].includes(existing.state)) {
          return json(response, 409, { error: socialChannels[channelId].label + ' is already sending, scheduled, published, or awaiting verification' });
        }
        const config = readChannelConfig(settings, channelId, true);
        if (!config?.configured) {
          return json(response, 400, { error: 'Configure ' + socialChannels[channelId].label + ' in Integration settings first' });
        }
        const validationError = validatePost(channelId, task.draft, imageUrl);
        if (validationError) return json(response, 400, { error: validationError });
        configs.set(channelId, config);
      }
      if (imageUrl !== (task.socialImageUrl ?? '')) {
        const withImage = { ...task };
        if (imageUrl) withImage.socialImageUrl = imageUrl;
        else delete withImage.socialImageUrl;
        save(tasks.map(item => item.id === task.id ? withImage : item));
        task = withImage;
      }
      if (input.action === 'schedule') {
        for (const channelId of requested) {
          const config = configs.get(channelId);
          task = saveChannelPublication(task, channelId, {
            state: 'scheduled',
            destination: config.destination,
            due,
            ...(imageUrl && { imageUrl }),
          });
        }
        return json(response, 200, task);
      }
      for (const channelId of requested) {
        const config = configs.get(channelId);
        task = await sendChannelPublication(task, channelId, config.destination, imageUrl);
      }
      return json(response, 200, task);
    }
    if (request.url === '/api/search-console' && request.method === 'POST') {
      const input = await body(request);
      if (!searchConsoleConfigured(settings)) {
        return json(response, 409, { code: 'search_console_not_configured', error: 'Google Search Console is not configured' });
      }
      return json(response, 200, await searchConsoleReport(settings, input.days));
    }
    const telegramMatch = request.url?.match(/^\/api\/tasks\/([a-f0-9-]{36})\/telegram$/);
    if (telegramMatch && request.method === 'POST') {
      const input = await body(request);
      const task = tasks.find(item => item.id === telegramMatch[1] && item.area === 'social');
      if (!task) return json(response, 404, { error: 'Post not found' });
      if (task.status !== 'approved') return json(response, 409, { error: 'Approve the post first' });
      if (input.cancelSchedule === true) {
        if (task.publication?.state !== 'scheduled') return json(response, 409, { error: 'Publication was already unscheduled or has started' });
        return json(response, 200, savePublication(task, { ...task.publication, state: 'cancelled' }));
      }
      if (['found', 'absent'].includes(input.resolve)) {
        if (task.publication?.state !== 'unknown') return json(response, 409, { error: 'No publication check request found' });
        const state = input.resolve === 'found' ? 'verified' : 'absent';
        return json(response, 200, savePublication(task, { ...task.publication, state }));
      }
      if (task.publication && !['rejected', 'absent', 'cancelled', 'blocked'].includes(task.publication.state)) {
        return json(response, 409, { error: 'Post is already sending, published, or awaiting verification in Telegram' });
      }
      const destination = telegramDestination(settings);
      if (!destination || destination !== input.destination) return json(response, 409, { error: 'Check the publication destination in Telegram settings' });
      if (input.baseDraft !== task.draft) return json(response, 409, { error: 'The text has changed. Reopen the card.' });
      if (!task.draft.trim() || [...task.draft].length > 4096) return json(response, 400, { error: 'Telegram accepts 1 to 4096 characters' });
      const token = telegramToken();
      if (!token) {
        return json(response, 400, { error: 'Check the BOT_TOKEN key in Telegram settings' });
      }
      if (input.scheduledAt !== undefined) {
        const due = typeof input.scheduledAt === 'string' ? Date.parse(input.scheduledAt) : NaN;
        if (!Number.isFinite(due) || due <= Date.now()) return json(response, 400, { error: 'Specify a future date and time' });
        return json(response, 200, savePublication(task, { state: 'scheduled', destination, due }));
      }
      return json(response, 200, await sendPublication(task, destination, token));
    }
    if (request.url === '/api/deals' && request.method === 'GET') {
      return json(response, 200, { stages, deals: deals.list() });
    }
    if (request.url === '/api/deals/analytics' && request.method === 'POST') {
      const input = await body(request);
      return json(response, 200, dealAnalytics(deals.list(), input.days));
    }
    const dealMatch = request.url?.match(/^\/api\/deals\/([a-f0-9-]{36})$/);
    if (request.url === '/api/deals' && request.method === 'POST') {
      const created = deals.update(await body(request));
      rules.fire('deal.created', created, ruleHandlers);
      webhooks.dispatch('deal.created', created);
      if (created.stage === 'won') {
        rules.fire('deal.won', created, ruleHandlers);
        webhooks.dispatch('deal.won', created);
      }
      return json(response, 201, created);
    }
    if (dealMatch && request.method === 'PUT') {
      const input = await body(request);
      const previous = deals.find(dealMatch[1]);
      if (!previous) return json(response, 404, { error: 'Deal not found' });
      if (input.version !== previous.version) return json(response, 409, { error: 'The deal has changed. Reopen it.' });
      const updated = deals.update(input, previous);
      if (updated.stage !== previous.stage) {
        rules.fire('deal.stage_changed', updated, ruleHandlers);
        if (updated.stage === 'won') {
          rules.fire('deal.won', updated, ruleHandlers);
          webhooks.dispatch('deal.won', updated);
        }
      }
      return json(response, 200, updated);
    }
    if (request.url === '/api/business' && request.method === 'GET') {
      return json(response, 200, businessRecord()?.parameters ?? {});
    }
    if (request.url === '/api/business' && request.method === 'PUT') {
      const input = await body(request);
      const existing = businessRecord()?.parameters ?? {};
      const parameters = Object.fromEntries(
        businessFields.map(key => {
          if (Object.hasOwn(input, key)) return [key, typeof input[key] === 'string' ? input[key].trim() : ''];
          return [key, typeof existing[key] === 'string' ? existing[key] : ''];
        })
      );
      if (Object.values(parameters).some(value => value.length > 1000)) throw new Error('Maximum 1,000 characters per field');
      if (parameters.website && !['https:', 'http:'].includes(new URL(parameters.website).protocol)) throw new Error('Website URL must use HTTP or HTTPS');
      settings.update({ name: businessRecord()?.name ?? businessName, parameters });
      return json(response, 200, parameters);
    }
    if (request.url === '/api/settings' && request.method === 'GET') {
      return json(response, 200, settings.list().filter(item => !isBusinessName(item.name)));
    }
    if (request.url === '/api/settings' && request.method === 'PUT') {
      const input = await body(request);
      if (typeof input.name === 'string' && input.name.trim() === 'OpenAI' && !validRequestLimit(input.parameters?.dailyRequestLimit)) {
        return json(response, 400, { error: 'dailyRequestLimit must be an integer between 1 and 100,000' });
      }
      if (isBusinessName(input.name?.trim?.())) throw new Error('This name is reserved for the business profile');
      settings.update(input);
      if (input.name?.trim() === 'Email (IMAP)') nextOutreachMailCheck = 0;
      return json(response, 200, settings.list().filter(item => !isBusinessName(item.name)));
    }
    if (request.url === '/api/tasks' && request.method === 'GET') {
      tick();
      return json(response, 200, tasks);
    }
    if (request.url === '/api/workflows' && request.method === 'GET') {
      return json(response, 200, Object.fromEntries(Object.entries(workflows).map(([area, workflow]) => [area, workflow.example])));
    }
    if (request.url === '/api/processes' && request.method === 'GET') {
      return json(response, 200, { templates: processTemplates });
    }
    if (request.url === '/api/processes' && request.method === 'POST') {
      const input = await body(request);
      if (input.runId !== undefined) {
        if (typeof input.runId !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(input.runId)) {
          return json(response, 400, { error: 'Invalid run ID' });
        }
        if (tasks.some(item => item.process?.id === input.runId)) return json(response, 200, { id: input.runId });
      }
      const deal = input.dealId ? deals.find(input.dealId) : undefined;
      if (input.dealId && !deal) return json(response, 400, { error: 'Linked deal not found' });
      const profile = businessRecord()?.parameters;
      const steps = createProcess(input, Date.now(), profile, deal);
      save([...tasks, ...steps]);
      return json(response, 201, { id: steps[0].process.id });
    }
    const quoteMatch = request.url?.match(/^\/api\/tasks\/([a-f0-9-]{36})\/(?:quote|document)$/);
    if (quoteMatch && request.method === 'GET') {
      const task = tasks.find(item => item.id === quoteMatch[1] && item.area === 'deals');
      if (!task) return json(response, 404, { error: 'Document not found' });
      if (!['approved', 'done'].includes(task.status)) return json(response, 409, { error: 'Approve the document first' });
      const quote = task.quote ?? quoteSnapshot(task);
      response.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
      });
      return response.end(renderQuote(quote));
    }
    const match = request.url?.match(/^\/api\/tasks\/([a-f0-9-]{36})$/);
    if (request.url === '/api/tasks' && request.method === 'POST') {
      const input = await body(request);
      const title = typeof input.title === 'string' ? input.title.trim() : '';
      const repeat = Number(input.repeat);
      if (!title || title.length > 160 || !Object.hasOwn(workflows, input.area) || ![0, 1, 7, 30].includes(repeat)) {
        return json(response, 400, { error: 'Check the name, section, and frequency' });
      }
      const due = input.due ? Date.parse(input.due) : Date.now();
      if (!Number.isFinite(due)) return json(response, 400, { error: 'Specify a valid date' });
      const contract = input.area === 'deals' && input.documentKind === 'contract';
      const template = (contract ? contractSections : workflows[input.area].sections).join('\n\n');
      const task = { id: randomUUID(), title, area: input.area, due, repeat, status: 'scheduled', template, draft: template };
      if (contract) task.documentKind = 'contract';
      if (input.aiEnabled === true) {
        task.aiEnabled = true;
        if (typeof input.aiProvider === 'string' && Object.hasOwn(aiProviders, input.aiProvider)) task.aiProvider = input.aiProvider;
        if (input.aiSearch === true && ['seo', 'research', 'strategy'].includes(task.area)) task.aiSearch = true;
      }
      const deal = input.dealId ? deals.find(input.dealId) : undefined;
      if (input.dealId && !deal) return json(response, 400, { error: 'Linked deal not found' });
      if (deal) task.dealId = deal.id;
      record(task, 'scheduled');
      if (input.inputs !== undefined) {
        readInputs(input.inputs);
        const profile = businessRecord()?.parameters ?? {};
        const defaults = { social: { audience: profile.audience }, seo: { url: profile.website },
          research: { context: profile.summary }, deals: { company: profile.company, client: deal?.client, currency: deal?.currency || profile.currency?.toUpperCase() || undefined } };
        task.inputs = { ...defaults[task.area], ...input.inputs };
        if (task.area === 'seo' && task.inputs.searchConsoleDays !== undefined && ![7, 28, 90].includes(task.inputs.searchConsoleDays)) {
          throw new Error('searchConsoleDays must be 7, 28, or 90');
        }
        prepare(task);
      }
      save([...tasks, task]);
      tick();
      return json(response, 201, { id: task.id });
    }
    if (match && request.method === 'PATCH') {
      const input = await body(request);
      tick();
      const task = tasks.find(item => item.id === match[1]);
      if (!task) return json(response, 404, { error: 'Task not found' });
      const updated = { ...task };
      if (task.documentKind === 'contract' && ['sending', 'unknown', 'sent', 'signed'].includes(task.signature?.state) && input.decision) {
        return json(response, 409, { error: 'This version has already been sent for signature. Record its outcome.' });
      }
      if (['pending', 'running'].includes(task.aiDraft?.state) && (input.rerun || input.decision || input.complete)) {
        return json(response, 409, { error: 'Wait for the OpenAI draft to be ready' });
      }
      if (task.searchReport?.state === 'pending' && (input.rerun || input.decision || input.complete)) {
        return json(response, 409, { error: 'Wait for the Google Search Console report to load' });
      }
      const pubStates = Object.values(taskPublications(task)).map(pub => pub?.state).filter(Boolean);
      if (pubStates.includes('scheduled') && (input.decision || input.complete)) {
        return json(response, 409, { error: 'Unschedule the publication before changing the status' });
      }
      if (pubStates.some(state => ['sending', 'unknown', 'published', 'verified'].includes(state))) {
        if (input.decision || (input.complete && pubStates.some(state => ['sending', 'unknown'].includes(state)))) {
          return json(response, 409, { error: 'Check the social publication status first' });
        }
      }
      if (task.cmsPublication && ['sending', 'unknown', 'published', 'verified'].includes(task.cmsPublication.state)) {
        if (input.decision || (input.complete && ['sending', 'unknown'].includes(task.cmsPublication.state))) {
          return json(response, 409, { error: 'Check the CMS publication status first' });
        }
      }
      if (input.signatureState !== undefined) {
        if (input.rerun || input.decision || input.complete || input.cancel || Object.hasOwn(input, 'dealId') || typeof input.draft === 'string') {
          return json(response, 400, { error: 'Specify only the signing action' });
        }
        const from = task.signature?.state;
        const valid = (!from && input.signatureState === 'sent') || (from === 'sent' && ['signed', 'declined'].includes(input.signatureState));
        if (!valid || task.documentKind !== 'contract' || task.status !== 'approved' || task.quote?.version !== input.documentVersion) {
          return json(response, 409, { error: 'Check the contract version and the current signing stage' });
        }
        const reference = typeof input.signatureReference === 'string' ? input.signatureReference.trim() : '';
        if (reference.length > 250) return json(response, 400, { error: 'Record link or number must be up to 250 characters' });
        if (input.signatureState === 'signed' && !reference) return json(response, 400, { error: 'Specify the number or storage location of the signed copy' });
        updated.signature = { state: input.signatureState, at: Date.now(), version: task.quote.version, reference };
        record(updated, 'signature_' + input.signatureState, updated.signature.at, reference);
      } else if (input.rerun === true) {
        if ((!task.inputs && !task.aiEnabled) || !['review', 'revision'].includes(task.status)) {
          return json(response, 409, { error: 'Generation can be retried only for an automated task in review or revision' });
        }
        updated.inputs = readInputs(input.inputs);
      }
      if (Object.hasOwn(input, 'dealId')) {
        if (task.crmFollowup && input.dealId !== task.dealId) return json(response, 409, { error: 'Automated task is linked to its original deal' });
        if (input.dealId && !deals.find(input.dealId)) return json(response, 400, { error: 'Linked deal not found' });
        if (input.dealId) updated.dealId = input.dealId;
        else delete updated.dealId;
        if (updated.dealId !== task.dealId) record(updated, 'linked');
      }
      if (Object.hasOwn(input, 'socialImageUrl') && task.area === 'social') {
        const imageUrl = normalizeImageUrl(input.socialImageUrl);
        if (imageUrl) updated.socialImageUrl = imageUrl;
        else delete updated.socialImageUrl;
      }
      if (typeof input.draft === 'string') {
        if (task.status === 'approved' || task.status === 'done') {
          return json(response, 409, { error: 'To edit approved content, send it back for revision' });
        }
        if (input.draft.length > 8000) return json(response, 400, { error: 'Draft exceeds 8,000 characters' });
        if (input.baseDraft !== undefined && input.baseDraft !== task.draft && input.draft !== task.draft) {
          return json(response, 409, { error: 'The scheduler updated the draft. Copy your edits and reopen the card.' });
        }
        updated.draft = input.draft;
        if (updated.draft !== task.draft) record(updated, 'edited');
      }
      if (input.rerun === true) {
        record(updated, 'rerun');
        runPreparation(updated, Date.now());
        queueSearchReport(updated);
        queueAiDraft(updated);
      } else if (input.decision) {
        if (input.decision === 'approve' && input.baseDraft !== undefined && input.baseDraft !== task.draft) {
          return json(response, 409, { error: 'The draft has changed. Reopen the card before approving.' });
        }
        const note = typeof input.note === 'string' ? input.note.trim() : '';
        if (note.length > 500) return json(response, 400, { error: 'Comment must be up to 500 characters' });
        if (!decision(updated, input.decision, note)) return json(response, 409, { error: 'Task status has changed. Reopen the card.' });
        if (updated.area === 'deals' && input.decision === 'approve') {
          const profile = businessRecord()?.parameters;
          updated.quote = quoteSnapshot(updated, profile, deals.find(updated.dealId));
          delete updated.signature;
        }
      } else if (input.complete === true || input.cancel === true) {
        if (input.complete === true && task.documentKind === 'contract' &&
            (task.signature?.testMode || !['signed', 'declined'].includes(task.signature?.state))) {
          return json(response, 409, { error: 'Specify the contract signing outcome' });
        }
        const allowed = input.cancel
          ? task.status === 'scheduled'
          : task.status === 'approved' || (task.status === 'review' && !['social', 'deals'].includes(task.area));
        if (!allowed) return json(response, 409, { error: 'Check the current task status' });
        updated.status = input.cancel ? 'cancelled' : 'done';
        record(updated, updated.status);
      }
      save(tasks.map(item => item.id === task.id ? updated : item));
      return json(response, 200, updated);
    }
  } catch (error) {
    if (error.code) {
      console.error(error);
      return json(response, 500, { error: 'Data storage error' });
    }
    return json(response, 400, { error: error.message });
  }
  json(response, 404, { error: 'Page not found' });
});

server.on('error', error => {
  if (error.code === 'EADDRINUSE') {
    console.error('Port ' + port + ' is in use. Check whether the dashboard is already running.');
    process.exitCode = 2;
    return;
  }
  console.error('Server startup error:', error.code ?? 'unknown');
  process.exitCode = 1;
});

server.listen(port, '127.0.0.1', () => {
  for (const task of tasks) {
    for (const [channelId, pub] of Object.entries(taskPublications(task))) {
      if (pub?.state === 'sending') {
        const latest = tasks.find(item => item.id === task.id);
        saveChannelPublication(latest, channelId, { ...pub, state: 'unknown' });
      }
    }
  }
  for (const task of tasks.filter(item => item.cmsPublication?.state === 'sending')) {
    saveCmsPublication(task, { ...task.cmsPublication, state: 'unknown' });
  }
  for (const task of tasks.filter(item => item.signature?.provider === 'dropbox' && item.signature.state === 'sending')) {
    saveSignature(task, { ...task.signature, state: 'unknown' });
  }
  const interrupted = tasks.filter(item => item.aiDraft?.state === 'running');
  if (interrupted.length) {
    save(tasks.map(task => {
      if (task.aiDraft?.state !== 'running') return task;
      const updated = { ...task, aiDraft: { state: 'failed', at: Date.now(), error: 'The server restarted during the request. Retry manually.' } };
      record(updated, 'ai_failed');
      return updated;
    }));
  }
  console.log('http://127.0.0.1:' + port);
  let nextGoalCheck = 0;
  let nextContentCheck = 0;
  setInterval(() => {
    growth.tick();
    autonomous.tick();
    try {
      const now = Date.now();
      if (now >= nextContentCheck) {
        nextContentCheck = now + 15_000;
        const business = businessRecord()?.parameters ?? {};
        for (let item of contentPlan.list().filter(i => i.autoPrepare && !i.taskId && ['idea', 'writing'].includes(i.status)).slice(0, 20)) {
          if (!item.brief) {
            const ctx = briefContext(item, { keywords: keywords.list(), contentItems: contentPlan.list(), business });
            const lang = ['ru', 'uk', 'en', 'de'].includes(business.language) ? business.language : 'ru';
            item = contentPlan.setBrief(item.id, templateBrief(item, ctx, lang), 'template');
          }
          preparePlannedContent(item, now);
        }
      }
      tick();
      lastTick = Date.now();
    } catch (error) { console.error(error); }
    if (Date.now() >= nextGoalCheck) {
      const now = Date.now();
      nextGoalCheck = now + 60_000;
      try {
        if (goals.list().some(goal => goal.source)) {
          const profile = settings.list().find(item => item.name === 'Google Search Console');
          const property = typeof profile?.parameters?.site_url === 'string' ? profile.parameters.site_url.trim() : '';
          goals.collect(goalMeasurements(deals.list(), tasks, property, now), now);
        }
      } catch (error) { console.error('Failed to save goal measurements:', error.code ?? 'unknown'); }
    }
    void dispatchScheduledPublication().catch(error => console.error('Failed to save publication status:', error.code ?? 'unknown'));
    void dispatchSearchReport().catch(error => console.error('Failed to save SEO report:', error.code ?? 'unknown'));
    void dispatchOutreachBrowser().catch(error => console.error('Outreach Chrome queue failed:', error.message));
    void dispatchOutreachMail().catch(error => console.error('Outreach mailbox state could not be saved:', error.code ?? 'unknown'));
    const discovery = outreach.discovery();
    if (discovery.enabled && !outreachDiscoveryRunning && Date.now() - discovery.lastAttempt >= day &&
        serpCredentials(serp.get().config.provider)) {
      void discoverOutreach().catch(error => console.error('Outreach discovery failed:', error.message));
    }
    try {
      const meta = keywords.syncMeta();
      const lastAttempt = Math.max(meta.lastSync || 0, meta.lastErrorAt || 0);
      if (keywords.list().some(k => k.engine === 'google') && Date.now() - lastAttempt > 24 * 3600_000 && searchConsoleConfigured(settings)) {
        void syncKeywordsFromGsc(28).catch(error => console.error('Keyword sync with Search Console failed:', error.message));
      }
    } catch (error) { console.error('Keyword sync check failed:', error.message); }
    try {
      const sv = serp.get();
      if (sv.config.autoWeekly && !serpJob.running && Date.now() - Math.max(sv.lastAutoRun || 0, sv.lastRunAt || 0) > 7 * 86400_000 && serpCredentials(sv.config.provider) && serpOwnDomain() && serpQueue().length) {
        serp.markAuto(Date.now());
        runSerpCheck([]);
      }
    } catch (error) { console.error('Competitor rank check failed:', error.message); }
    try {
      if (!reportSendRunning && reportDue(reportSchedule.get())) {
        void sendScheduledReport('schedule').catch(error => console.error('Scheduled SEO report failed:', error.message));
      }
    } catch (error) { console.error('SEO report schedule check failed:', error.message); }
    try {
      if (weeklyDue(alerts.get()) && telegramBotReady()) {
        alerts.mark({ lastWeeklyAt: Date.now() });
        void sendAlert(weeklyDigestText({
          lang: alerts.get().lang, company: businessRecord()?.parameters?.company || '', summary: keywords.summary(),
          keywords: keywords.list(), content: contentPlan.list(), opportunities: keywords.opportunities(), decay: keywords.syncMeta().decay,
        })).catch(error => console.error('Failed to send weekly digest:', error.message));
      }
    } catch (error) { console.error('Weekly digest check failed:', error.message); }
    try {
      const av = aiVisibility.get();
      if (av.config.autoWeekly && av.prompts.length && !aiVisJob.running && Date.now() - (av.lastAutoRun || 0) > 7 * 86400_000 && aiConfigured(settings)) {
        aiVisibility.markAuto(Date.now());
        void runAiVisibility([], alerts.get().lang).catch(error => console.error('AI visibility auto-run failed:', error.message));
      }
    } catch (error) { console.error('AI visibility check failed:', error.message); }
    void dispatchAiDraft().catch(error => console.error('Failed to save OpenAI draft:', error.code ?? 'unknown'));
    void pollSignature().catch(error => console.error('Failed to save signature status:', error.code ?? 'unknown'));
  }, 1000).unref();
});
