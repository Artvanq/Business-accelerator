import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { inspectWebmail, webmailProviders } from './outreach-webmail.mjs';

function chromeExecutable() {
  for (const root of [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]) {
    if (!root) continue;
    const path = join(root, 'Google', 'Chrome', 'Application', 'chrome.exe');
    if (existsSync(path)) return path;
  }
  throw new Error('Google Chrome was not found on this computer');
}

async function openDebugSocket(activePort) {
  let contents;
  try { contents = await readFile(activePort, 'utf8'); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
  const [port, path] = contents.trim().split(/\r?\n/);
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535 ||
      !/^\/devtools\/browser\/[a-f0-9-]+$/.test(path)) return null;
  const socket = new WebSocket(`ws://127.0.0.1:${port}${path}`);
  const opened = await new Promise(resolve => {
    const timeout = setTimeout(() => resolve(false), 1000);
    socket.addEventListener('open', () => { clearTimeout(timeout); resolve(true); }, { once: true });
    socket.addEventListener('error', () => { clearTimeout(timeout); resolve(false); }, { once: true });
  });
  if (opened) return socket;
  socket.close();
  return null;
}

async function connect(profile) {
  const activePort = join(profile, 'DevToolsActivePort');
  let socket = await openDebugSocket(activePort);
  let chrome;
  let startupError;
  try {
    if (!socket) {
      await unlink(activePort).catch(error => { if (error.code !== 'ENOENT') throw error; });
      chrome = spawn(chromeExecutable(), ['--remote-debugging-port=0',
        '--user-data-dir=' + profile, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
      chrome.on('error', error => { startupError = error; });
      for (let attempt = 0; attempt < 50; attempt++) {
        if (startupError) throw startupError;
        if (chrome.exitCode !== null) throw new Error('Chrome exited before opening the outreach window');
        socket = await openDebugSocket(activePort);
        if (socket) break;
        await delay(200);
      }
    }
    if (!socket) throw new Error('Chrome did not initialize the outreach window');
  } catch (error) {
    chrome?.kill();
    throw error;
  }
  let nextId = 0;
  let closed = false;
  const pending = new Map();
  function close(error) {
    closed = true;
    for (const call of pending.values()) call.finish(error);
  }
  chrome?.on('error', close);
  chrome?.on('exit', () => close(new Error('The outreach Chrome window was closed')));
  socket.addEventListener('close', () => close(new Error('Chrome connection was closed')));
  socket.addEventListener('message', event => {
    const { id, result, error } = JSON.parse(event.data);
    pending.get(id)?.finish(error ? new Error(error.message) : null, result);
  });
  return {
    get closed() { return closed; },
    send(method, params = {}, sessionId) {
      if (closed) throw new Error('The outreach Chrome window was closed');
      const id = ++nextId;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => finish(new Error('Chrome did not respond')), 10_000);
        function finish(error, result) {
          clearTimeout(timer);
          pending.delete(id);
          if (error) reject(error); else resolve(result);
        }
        pending.set(id, { finish });
        socket.send(JSON.stringify({ id, method, params, sessionId }));
      });
    },
  };
}

export function processPlacementForm(data, action, expectedOrigin) {
  const url = location.href;
  const loginRoute = /(?:^|\/)(?:login|log-in|signin|sign-in|authenticate)(?:\/|$)/i.test(location.pathname);
  const loginField = [...document.querySelectorAll('input[type="password"], input[autocomplete="one-time-code"]')]
    .some(field => field.getClientRects().length);
  if (loginRoute && (loginField || location.hostname.endsWith('.auth0.com'))) {
    return { state: 'login', url: location.origin + location.pathname };
  }
  if (location.origin !== expectedOrigin) return { state: 'review', url, reason: 'The page redirected to another site' };
  const challenge = document.querySelector('iframe[src*="recaptcha"], iframe[src*="hcaptcha"], iframe[src*="challenges.cloudflare.com"], .g-recaptcha, .h-captcha, .cf-turnstile, [name*="captcha" i]');
  const solved = [...document.querySelectorAll('[name="g-recaptcha-response"], [name="h-captcha-response"], [name="cf-turnstile-response"]')].some(field => field.value);
  if ((challenge && !solved) ||
      /^(just a moment|attention required|access denied)/i.test(document.title)) {
    return { state: 'captcha', url, reason: 'Complete the CAPTCHA in Chrome, then continue from this card' };
  }
  const responseSignals = () => {
    const text = (document.body?.innerText || '').slice(0, 24_000);
    return {
      accepted: /\b(?:thank you for (?:your (?:submission|application|listing)|submitting)|submission (?:received|successful|complete)|successfully submitted|pending (?:review|moderation)|submitted for (?:review|approval))\b|заявк[ау] (?:принят[ао]|получен[ао]|отправлен[ао])|на модерации|заявку (?:отримано|надіслано)|заявка прийнята|erfolgreich (?:gesendet|eingereicht)/i.test(text),
      rejected: /\b(?:submission failed|invalid submission|could not submit|already (?:listed|submitted)|please correct the errors)\b|не удалось отправить|заявка отклонена|уже добавлен|не вдалося надіслати|bereits eingetragen/i.test(text),
    };
  };
  const httpStatus = performance.getEntriesByType('navigation')[0]?.responseStatus;
  if (action === 'response') {
    const changedDocument = performance.timeOrigin !== data.timeOrigin;
    const status = changedDocument ? performance.getEntriesByType('navigation')[0]?.responseStatus : 0;
    const signals = responseSignals();
    if (status >= 400 && status < 500 && ![408, 425, 429].includes(status)) {
      return { state: 'rejected', url, reason: 'Placement returned HTTP ' + status };
    }
    if (status >= 400) return { state: 'unknown', url, reason: 'Placement returned HTTP ' + status };
    const accepted = signals.accepted && (changedDocument || !data.accepted);
    const rejected = signals.rejected && (changedDocument || !data.rejected);
    if (accepted && !rejected) return { state: 'submitted', url };
    if (rejected && !accepted) return { state: 'rejected', url, reason: 'The site displayed a submission error' };
    return { state: 'waiting', url };
  }
  if (action === 'verify') {
    const status = httpStatus;
    if (status && status !== 404 && status !== 410 && (status < 200 || status >= 300)) {
      return { state: 'review', url, reason: 'Publication returned HTTP ' + status };
    }
    const normalize = value => {
      const link = new URL(value, document.baseURI);
      link.hash = '';
      return link.href;
    };
    const target = normalize(data.website);
    const samples = [];
    let count = 0;
    for (const link of document.querySelectorAll('a[href]')) {
      if (!link.getClientRects().length || getComputedStyle(link).visibility !== 'visible') continue;
      try { if (normalize(link.href) !== target) continue; } catch { continue; }
      count++;
      if (samples.length < 20) {
        const anchor = (link.textContent.trim() || link.querySelector('img')?.alt || '').slice(0, 240);
        const rel = link.rel.toLowerCase().split(/\s+/).filter(value => /^[a-z0-9_-]{1,40}$/.test(value)).slice(0, 12);
        samples.push({ anchor, rel });
      }
    }
    return { state: count ? 'found' : 'missing', url, count, samples };
  }
  if (httpStatus >= 400) return { state: 'review', url, reason: 'Placement page returned HTTP ' + httpStatus };
  const aliases = {
    website: /^(website|websiteurl|siteurl|linkurl|resourceurl|businesswebsite|url|сайт|адрессайта|вебсайт|посиланнянасайт|webseite|webadresse)$/,
    company: /^(company|companyname|business|businessname|organization|organisation|title|websitename|websitetitle|sitetitle|listingtitle|компания|названиекомпании|организация|названиесайта|компанія|назвакомпанії|назвасайту|firmenname|unternehmen|webseitentitel)$/,
    email: /^(email|emailaddress|contactemail|businessemail|электроннаяпочта|електроннапошта|пошта|emailadresse)$/,
    name: /^(name|fullname|contactname|yourname|имя|вашеимя|имяифамилия|вашеімя|імя|vollständigername)$/,
    description: /^(description|businessdescription|listingdescription|resourcedescription|summary|описание|описаниекомпании|опис|опискомпанії|beschreibung|unternehmensbeschreibung)$/,
    category: /^(category|categoryid|listingcategory|industry|категория|категорія|kategorie|branche)$/,
  };
  const normalizeLabel = value => String(value ?? '').toLowerCase().replace(/[^\p{L}]/gu, '');
  const keyFor = field => {
    const labels = [field.name, field.id, field.getAttribute('aria-label'), ...Array.from(field.labels || [], label => label.textContent)];
    for (const label of labels.map(normalizeLabel)) {
      const key = Object.keys(aliases).find(name => aliases[name].test(label));
      if (key) return key;
    }
    return field.type === 'email' ? 'email' : undefined;
  };
  const fields = form => [...form.querySelectorAll('input,textarea,select')].filter(field =>
    field.getClientRects().length && !field.disabled && !field.readOnly &&
    ['text', 'url', 'email', 'textarea', 'select-one'].includes(field.type));
  const forms = [...document.forms].filter(form => {
    const keys = new Set(fields(form).map(keyFor));
    return keys.has('website') && (keys.has('company') || keys.has('description'));
  });
  if (!forms.length && action === 'fill') {
    const submission = /^(?:(?:add|submit|suggest|list) (?:a |an |your |new )?(?:listing|business|company|website|site|resource|link)|(?:добавить|предложить|подать) (?:сайт|компанию|организацию|ресурс|ссылку|заявку)|(?:додати|запропонувати) (?:сайт|компанію|ресурс|посилання)|(?:unternehmen|website|ressource) (?:hinzufügen|eintragen|vorschlagen))$/i;
    const destinations = new Set();
    for (const link of document.querySelectorAll('a[href]')) {
      if (!link.getClientRects().length || getComputedStyle(link).visibility !== 'visible') continue;
      const label = (link.textContent.trim() || link.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
      if (!submission.test(label)) continue;
      let destination;
      try { destination = new URL(link.href); } catch { continue; }
      if (destination.origin !== expectedOrigin || destination.username || destination.password || destination.search ||
          /(?:^|\/)(?:login|logout|register|signup|account|payment|checkout|confirm|delete)(?:\/|$)/i.test(destination.pathname)) continue;
      destination.hash = '';
      if (destination.pathname !== location.pathname || location.search) destinations.add(destination.href);
    }
    if (destinations.size === 1) return { state: 'navigate', url, destination: [...destinations][0] };
    if (destinations.size > 1) return { state: 'review', url, reason: 'Several possible submission pages were found' };
  }
  if (forms.length !== 1) return { state: 'review', url, reason: 'No single supported placement form found' };
  const [form] = forms;
  const submitters = [...form.querySelectorAll('button[type="submit"],button:not([type]),input[type="submit"]')]
    .filter(button => button.getClientRects().length && !button.disabled);
  if (form.method.toLowerCase() !== 'post' || new URL(form.action, url).origin !== expectedOrigin ||
      submitters.some(button => ['formaction', 'formmethod', 'formtarget'].some(attr => button.hasAttribute(attr)))) {
    return { state: 'review', url, reason: 'The form uses an unsupported submission route' };
  }
  const filled = [];
  for (const field of fields(form)) {
    const key = keyFor(field);
    if (!key || !data[key] || field.value) continue;
    let value = data[key];
    if (field.type === 'select-one') {
      if (key !== 'category') continue;
      const options = [...field.options].filter(option => option.value && !option.disabled && !option.closest('optgroup[disabled]') &&
        normalizeLabel(option.label) === normalizeLabel(value));
      if (options.length !== 1) continue;
      value = options[0].value;
    } else if (key === 'category' || (field.maxLength >= 0 && value.length > field.maxLength)) {
      continue;
    }
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')?.set;
    if (!setter) continue;
    setter.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    filled.push(key);
  }
  if (action !== 'submit') return { state: 'filled', url, filled };
  if (submitters.length !== 1 || !form.reportValidity() ||
      !fields(form).some(field => keyFor(field) === 'website' && field.value === data.website)) {
    return { state: 'review', url, reason: 'Review missing or changed form fields in Chrome before submitting' };
  }
  const responseContext = { timeOrigin: performance.timeOrigin, ...responseSignals() };
  setTimeout(() => form.requestSubmit(submitters[0]), 0);
  return { state: 'sent', url, responseContext };
}

export function outreachChrome(profile, providers = webmailProviders) {
  let connection;
  let connecting;
  const sessions = new Map();
  async function ensureConnection() {
    if (!connection || connection.closed) {
      connecting ??= connect(profile).then(next => {
        connection = next;
        sessions.clear();
      }).finally(() => { connecting = null; });
      await connecting;
    }
  }
  async function createSession(url, background = false) {
    const { targetId } = await connection.send('Target.createTarget', { url: 'about:blank', background });
    const { sessionId } = await connection.send('Target.attachToTarget', { targetId, flatten: true });
    const result = await connection.send('Page.navigate', { url }, sessionId);
    if (result.errorText) throw new Error('Chrome could not open the page');
    return { targetId, sessionId, url };
  }
  const placement = async (prospect, data, action) => {
    const page = new URL(prospect.url);
    if (!['http:', 'https:'].includes(page.protocol) || page.username || page.password ||
        page.hostname.toLowerCase().replace(/^www\./, '') !== prospect.domain) {
      throw new Error('Specify a placement page on the prospect domain');
    }
    await ensureConnection();
    const sessionKey = action === 'verify' ? prospect.id + ':verify' : prospect.id;
    let session = sessions.get(sessionKey);
    if (session && ['fill', 'verify'].includes(action)) {
      const open = await connection.send('Target.getTargetInfo', { targetId: session.targetId }).catch(() => null);
      if (!open) session = null;
    }
    if (['submit', 'response'].includes(action) && session?.url !== page.href) throw new Error('Open the existing placement tab in Chrome first');
    if (!session || session.url !== page.href || (action === 'verify' && !['captcha', 'login'].includes(session.verificationState))) {
      if (session && action === 'verify') await connection.send('Target.closeTarget', { targetId: session.targetId }).catch(() => {});
      session = await createSession(page.href);
      sessions.set(sessionKey, session);
    }
    await connection.send('Target.activateTarget', { targetId: session.targetId });
    const evaluate = expression => connection.send('Runtime.evaluate', { expression, returnByValue: true }, session.sessionId);
    async function readResponse(context) {
      let url = page.href;
      for (let attempt = 0; attempt < 16; attempt++) {
        await delay(350);
        try {
          const output = await evaluate(`document.readyState === 'loading' ? null :
            (${processPlacementForm})(${JSON.stringify(context)}, 'response', ${JSON.stringify(page.origin)})`);
          const result = output.result?.value;
          if (!result) continue;
          url = result.url;
          if (['captcha', 'login'].includes(result.state)) return { ...result, state: result.state + '_after_submit' };
          if (result.state === 'submitted' || result.state === 'rejected' || result.state === 'unknown') return result;
          if (result.state === 'review') return { ...result, state: 'unknown' };
        } catch (error) {
          if (!/context|navigat/i.test(error.message)) throw error;
        }
      }
      return { state: 'unknown', url, reason: 'The site did not show an explicit submission result' };
    }
    if (action === 'response') {
      if (!session.responseContext) throw new Error('The previous submission tab is no longer available');
      return readResponse(session.responseContext);
    }
    const visited = new Set([page.href]);
    let previousUrl = '';
    for (let attempt = 0; attempt < 20; attempt++) {
      try {
        const { result } = await evaluate(`document.readyState !== "loading" && location.href !== "about:blank" && location.href !== ${JSON.stringify(previousUrl)}`);
        if (result.value) {
          const output = await evaluate(`(${processPlacementForm})(${JSON.stringify(data)}, ${JSON.stringify(action)}, ${JSON.stringify(page.origin)})`);
          if (output.result?.value) {
            const outcome = output.result.value;
            if (outcome.state === 'navigate' && action === 'fill') {
              const next = new URL(outcome.destination);
              if (next.origin !== page.origin || visited.has(next.href) || visited.size >= 3) {
                return { state: 'review', url: outcome.url, reason: 'Could not identify a unique placement form' };
              }
              visited.add(next.href);
              previousUrl = outcome.url;
              const navigation = await connection.send('Page.navigate', { url: next.href }, session.sessionId);
              if (navigation.errorText) return { state: 'review', url: outcome.url, reason: 'Chrome could not open the submission page' };
            } else {
              if (outcome.state === 'sent') {
                session.responseContext = outcome.responseContext;
                return readResponse(session.responseContext);
              }
              if (action === 'verify') session.verificationState = outcome.state;
              return outcome;
            }
          }
          if (output.exceptionDetails) throw new Error('Chrome could not process this form');
        }
      } catch (error) {
        if (!/context|navigat/i.test(error.message)) throw error;
      }
      await delay(350);
    }
    throw new Error('The placement page is still loading in Chrome');
  };
  placement.focus = async (id, verification = false) => {
    const session = sessions.get(verification ? id + ':verify' : id);
    if (!connection || connection.closed || !session) return false;
    try {
      await connection.send('Target.activateTarget', { targetId: session.targetId });
      return true;
    } catch { return false; }
  };
  placement.audit = async value => {
    const page = new URL(value);
    if (!['http:', 'https:'].includes(page.protocol) || page.username || page.password) throw new Error('Use an HTTP(S) business website URL');
    await ensureConnection();
    const session = await createSession(page.href, true);
    try {
      for (let attempt = 0; attempt < 30; attempt++) {
        const expression = `document.readyState !== 'complete' || location.href === 'about:blank' ? null : (() => {
          const meta = selector => document.querySelector(selector)?.getAttribute('content')?.trim() || '';
          const navigation = performance.getEntriesByType('navigation')[0];
          const headings = [...document.querySelectorAll('h1')];
          const images = [...document.images];
          return {
            url: location.href, status: navigation?.responseStatus || 0,
            loadMs: Math.round(navigation?.loadEventEnd || 0),
            title: document.title.trim().slice(0, 300),
            description: meta('meta[name="description" i]').slice(0, 500),
            robots: meta('meta[name="robots" i]').slice(0, 200),
            canonical: document.querySelector('link[rel~="canonical" i]')?.href?.slice(0, 1000) || '',
            viewport: Boolean(meta('meta[name="viewport" i]')),
            lang: document.documentElement.lang.slice(0, 40),
            h1: headings.length, imagesWithoutAlt: images.filter(image => !image.hasAttribute('alt')).length,
            blocked: /^(just a moment|attention required|access denied)/i.test(document.title)
          };
        })()`;
        const output = await connection.send('Runtime.evaluate', { expression, returnByValue: true }, session.sessionId).catch(() => null);
        const result = output?.result?.value;
        if (result) {
          const normalize = host => host.toLowerCase().replace(/^www\./, '');
          if (normalize(new URL(result.url).hostname) !== normalize(page.hostname)) throw new Error('The website redirected to another domain');
          const findings = [];
          if (result.blocked || result.status >= 400) {
            findings.push(result.status >= 400 ? 'Страница вернула HTTP ' + result.status : 'Страница показала проверку доступа');
          } else {
            if (!result.title) findings.push('Отсутствует title');
            if (!result.description) findings.push('Отсутствует meta description');
            if (!result.canonical) findings.push('Не указан canonical');
            if (!result.viewport) findings.push('Не указан мобильный viewport');
            if (!result.lang) findings.push('Не указан язык страницы');
            if (result.h1 !== 1) findings.push('Количество заголовков H1: ' + result.h1);
            if (result.imagesWithoutAlt) findings.push('Изображения без атрибута alt: ' + result.imagesWithoutAlt);
            if (/\bnoindex\b/i.test(result.robots)) findings.push('Найдена директива noindex');
            if (new URL(result.url).protocol !== 'https:') findings.push('Страница доступна по HTTP');
          }
          return { ...result, findings };
        }
        await delay(350);
      }
      throw new Error('Chrome did not finish loading the website for audit');
    } finally { await connection.send('Target.closeTarget', { targetId: session.targetId }).catch(() => {}); }
  };
  placement.mailbox = async (provider, interactive = false) => {
    if (!Object.hasOwn(providers, provider)) throw new Error('Select a supported webmail provider');
    const config = providers[provider];
    await ensureConnection();
    const key = 'webmail:' + provider;
    let session = sessions.get(key);
    if (session) {
      const current = await connection.send('Target.getTargetInfo', { targetId: session.targetId }).catch(() => null);
      if (!current) session = null;
    }
    if (!session) {
      const { targetInfos } = await connection.send('Target.getTargets');
      const pages = targetInfos.filter(target => target.type === 'page' && URL.canParse(target.url));
      const existing = pages.find(target => config.hosts.includes(new URL(target.url).hostname)) ||
        pages.find(target => config.login.includes(new URL(target.url).hostname));
      if (existing) {
        const { sessionId } = await connection.send('Target.attachToTarget', { targetId: existing.targetId, flatten: true });
        session = { targetId: existing.targetId, sessionId, url: config.url, inMessage: true };
      } else {
        session = await createSession(config.url);
      }
      sessions.set(key, session);
    }
    if (interactive) await connection.send('Target.activateTarget', { targetId: session.targetId });
    async function read(action, selected, maxAttempts = 20) {
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        try {
          const expression = `document.readyState === 'loading' || location.href === 'about:blank'
            ? {state:'loading'} : (${inspectWebmail})(${JSON.stringify(provider)}, ${JSON.stringify(config)}, ${JSON.stringify(action)}, ${JSON.stringify(selected)})`;
          const output = await connection.send('Runtime.evaluate', { expression, returnByValue: true }, session.sessionId);
          if (output.result?.value && output.result.value.state !== 'loading') return output.result.value;
          if (output.exceptionDetails) throw new Error('Chrome could not read the webmail page');
        } catch (error) {
          if (!/context|navigat/i.test(error.message)) throw error;
        }
        await delay(350);
      }
      const page = await connection.send('Target.getTargetInfo', { targetId: session.targetId });
      const url = new URL(page.targetInfo.url);
      return { state: 'review', url: url.origin + url.pathname };
    }
    async function openInbox() {
      const result = await connection.send('Page.navigate', { url: config.url }, session.sessionId);
      if (result.errorText) throw new Error('Chrome could not open the inbox');
      await delay(450);
      return read('inbox');
    }
    if (session.inMessage) {
      const current = await read('inbox', undefined, 1);
      if (current.state === 'login') return current;
      session.inMessage = false;
      if (!interactive) await openInbox();
    }
    const inbox = await read('inbox');
    if (inbox.state !== 'inbox' || interactive) return inbox.state === 'inbox' ? { state: 'ready', url: inbox.url } : inbox;
    const messages = [];
    const count = inbox.candidates.length;
    const offset = count ? (session.offset ?? 0) % count : 0;
    const candidates = [...inbox.candidates.slice(offset), ...inbox.candidates.slice(0, offset)].slice(0, 6);
    for (const candidate of candidates) {
      const clicked = await read('open', candidate, 3);
      if (clicked.state === 'login') return clicked;
      if (clicked.state !== 'opened') continue;
      session.inMessage = true;
      const message = await read('message', candidate, 12);
      if (message.state === 'login') return message;
      if (message.state === 'messages') messages.push(...message.messages);
      const current = await openInbox();
      session.inMessage = false;
      if (current.state !== 'inbox') return current;
    }
    session.offset = offset + candidates.length;
    return { state: 'ready', url: inbox.url, messages };
  };
  return placement;
}
