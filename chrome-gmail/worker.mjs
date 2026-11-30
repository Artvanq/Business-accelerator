import { publicationsFromMail } from './match.mjs';

const endpoint = 'http://127.0.0.1:4173/api/outreach/chrome-gmail';
const alarmName = 'backlink-approvals';
let scanning = false;

async function request(action, payload = {}) {
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...payload }), signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('Business OS is unavailable or the mailbox is not connected');
  return response.json();
}

async function badge(text, title) {
  await chrome.action.setBadgeText({ text });
  await chrome.action.setTitle({ title });
}

function readGmail(action, argument) {
  if (location.hostname !== 'mail.google.com') return { state: 'login' };
  const account = [...document.querySelectorAll('a[href*="SignOutOptions"], [aria-label^="Google Account:"], [aria-label^="Google-Konto:"]')]
    .map(element => (element.getAttribute('aria-label') || element.title || '').match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i)?.[0]?.toLowerCase())
    .find(Boolean);
  if (action === 'account') return { account, base: location.origin + (location.pathname.match(/^\/mail\/u\/\d+\//)?.[0] || '') };
  if (!account || account !== argument.account) return { state: 'login' };
  const visible = node => node.getClientRects().length > 0;
  const text = node => (node?.innerText || node?.textContent || '').trim();
  if (action === 'rows') {
    if (!location.hash.startsWith('#search/')) return { state: 'loading' };
    const subjects = [...document.querySelectorAll('tr.zA .bog')].filter(visible).map(text).filter(Boolean);
    if (subjects.length || /Es stimmen keine Nachrichten|No conversations found|No messages matched|Нет сообщений, соответствующих/i.test(document.body.innerText)) {
      return { state: 'rows', subjects: subjects.slice(0, 5) };
    }
    return { state: 'loading' };
  }
  if (action === 'open') {
    const rows = [...document.querySelectorAll('tr.zA .bog')].filter(visible);
    const selected = rows[argument.index];
    if (selected && text(selected) === argument.subject) {
      selected.click();
      return { state: 'opened' };
    }
    return { state: 'loading' };
  }
  if (![...document.querySelectorAll('h2.hP')].some(heading => visible(heading) && text(heading) === argument.subject)) {
    return { state: 'loading' };
  }
  const parseDate = value => {
    const normal = Date.parse(value);
    if (Number.isFinite(normal)) return normal;
    const localized = value.match(/(\d{1,2})\.\s*(Jan\.?|Feb\.?|März?|Apr\.?|Mai|Juni?|Juli?|Aug\.?|Sep(?:t)?\.?|Okt\.?|Nov\.?|Dez\.?)\s+(\d{4}),?\s+(\d{1,2}):(\d{2})/i);
    if (!localized) return NaN;
    const [, day, month, year, hour, minute] = localized;
    const index = ['jan', 'feb', 'mär', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dez'].indexOf(month.toLowerCase().slice(0, 3));
    return new Date(Number(year), index, Number(day), Number(hour), Number(minute)).getTime();
  };
  const messages = [];
  const quoted = 'blockquote, .gmail_quote';
  for (const body of [...document.querySelectorAll('.a3s')].filter(visible).slice(-8)) {
    const container = body.closest('.adn');
    const sender = container?.querySelector('.gD[email]')?.getAttribute('email');
    const stamp = container?.querySelector('time[datetime], .g3[title]');
    const receivedAt = parseDate(stamp?.getAttribute('datetime') || stamp?.title || '');
    if (!sender || !Number.isFinite(receivedAt)) continue;
    const copy = body.cloneNode(true);
    for (const node of copy.querySelectorAll(quoted)) node.remove();
    const links = [...body.querySelectorAll('a[href]')].filter(link => visible(link) && !link.closest(quoted)).slice(0, 40).map(link => link.href);
    messages.push({ subject: argument.subject, from: { address: sender }, text: text(copy).slice(0, 30_000), links, receivedAt });
  }
  return messages.length ? { state: 'messages', messages } : { state: 'loading' };
}

async function inspect(tabId, action, argument, attempts = 1) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const tab = await chrome.tabs.get(tabId);
    if (tab.url?.startsWith('https://accounts.google.com/')) return { state: 'login' };
    if (!tab.url && tab.status === 'complete') return { state: 'login' };
    if (tab.url?.startsWith('https://mail.google.com/')) {
      const [injected] = await chrome.scripting.executeScript({ target: { tabId }, func: readGmail, args: [action, argument ?? null] }).catch(() => []);
      if (injected?.result && injected.result.state !== 'loading') return injected.result;
    }
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  return { state: 'review' };
}

async function scan(mailbox) {
  if (scanning) return;
  scanning = true;
  let searchTab;
  let keepTab = false;
  try {
    const { gmailScanOffset } = await chrome.storage.local.get('gmailScanOffset');
    const { prospects, nextOffset } = await request('jobs', { account: mailbox.account, offset: gmailScanOffset });
    if (!prospects.length) {
      await request('report', { account: mailbox.account, state: 'ready', candidates: [] });
      await badge('', 'Business OS: нет заявок, ожидающих решения');
      return;
    }
    const senderTerms = [...new Set(prospects.flatMap(p => [p.domain, p.contactEmail]).filter(Boolean))]
      .filter(value => /^[a-z0-9.@_+%-]+$/i.test(value)).map(value => 'from:' + value);
    if (!senderTerms.length) return;
    const search = mailbox.base + '#search/' + encodeURIComponent('in:anywhere newer_than:90d {' + senderTerms.join(' ') + '}');
    searchTab = await chrome.tabs.create({ url: search, active: false });
    const tabId = searchTab.id;
    const scope = { account: mailbox.account };
    const initial = await inspect(tabId, 'rows', scope, 30);
    let state = initial.state === 'rows' ? 'ready' : initial.state;
    const candidates = new Map();
    for (const [index, subject] of (initial.subjects ?? []).entries()) {
      if (!/(?:approved|published|accepted|listing|website|is live|now live|опубликован|размещ[её]н|одобрен|опублікован|розміщен|genehmigt|veröffentlicht|freigeschaltet)/i.test(subject)) continue;
      const context = { ...scope, index, subject };
      const opened = await inspect(tabId, 'open', context, 5);
      if (opened.state !== 'opened') { state = opened.state; break; }
      const result = await inspect(tabId, 'message', context, 15);
      if (result.state === 'login') { state = 'login'; break; }
      for (const message of result.messages ?? []) {
        for (const candidate of publicationsFromMail(message, prospects, message.receivedAt)) {
          if (!candidates.has(candidate.id)) candidates.set(candidate.id, candidate);
        }
      }
      await chrome.tabs.update(tabId, { url: search });
      const rows = await inspect(tabId, 'rows', scope, 18);
      if (rows.state !== 'rows') { state = rows.state; break; }
    }
    keepTab = state === 'login';
    await request('report', { account: mailbox.account, state, candidates: [...candidates.values()] });
    if (state === 'ready') await chrome.storage.local.set({ gmailScanOffset: nextOffset });
    await badge(state === 'ready' ? '' : '!', state === 'login'
      ? 'Business OS: проверьте вход в открытой вкладке Gmail'
      : 'Business OS: проверка почты');
  } catch {
    await badge('!', 'Business OS: не удалось проверить почту');
  } finally {
    if (searchTab && !keepTab) await chrome.tabs.remove(searchTab.id).catch(() => {});
    scanning = false;
  }
}

chrome.action.onClicked.addListener(async tab => {
  try {
    const mailbox = await inspect(tab.id, 'account');
    if (!mailbox.account || !/^https:\/\/mail\.google\.com\/mail\/u\/\d+\/$/.test(mailbox.base)) {
      await badge('!', 'Business OS: откройте нужный Gmail и нажмите значок ещё раз');
      return;
    }
    await request('connect', { account: mailbox.account });
    await chrome.storage.local.set({ mailbox });
    await chrome.alarms.create(alarmName, { periodInMinutes: 5 });
    await scan(mailbox);
  } catch {
    await badge('!', 'Business OS: запустите приложение на порту 4173');
  }
});

async function scanSavedMailbox() {
  const { mailbox } = await chrome.storage.local.get('mailbox');
  if (mailbox) await scan(mailbox);
}
chrome.alarms.onAlarm.addListener(alarm => { if (alarm.name === alarmName) void scanSavedMailbox(); });
chrome.runtime.onStartup.addListener(async () => {
  if (!await chrome.alarms.get(alarmName)) await chrome.alarms.create(alarmName, { periodInMinutes: 5 });
  await scanSavedMailbox();
});
