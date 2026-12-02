import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cliProviders, detectCliProvider } from './ai-cli.mjs';
import { approveConfirmationEmails, fetchRecentConfirmationMails } from './autonomous-mail.mjs';

const PERSISTENT_CHROME_PORT = 9229;
const PERSISTENT_CHROME_URL = `http://127.0.0.1:${PERSISTENT_CHROME_PORT}`;
const MAX_OPEN_CAPTCHA_TABS = 10;

const MAIL_TAB_RE = /(?:mail\.google\.com|outlook\.(?:live|office|office365)\.com|(?:^|\/\/)(?:web)?mail\.|roundcube|horde|sogo|\/webmail|mail\.ionos\.|mail\.strato\.|gmx\.net\/mail|web\.de\/mail|mail\.yahoo\.|mail\.yandex\.|e\.mail\.ru|mail\.proton\.|mailbox\.org|fastmail\.com|mail\.zoho\.)/i;
function isMailTab(page) {
  const url = String(page?.url || '');
  return MAIL_TAB_RE.test(url);
}

function findChromeExecutable() {
  if (process.platform === 'win32') {
    for (const root of [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]) {
      if (!root) continue;
      const candidate = join(root, 'Google', 'Chrome', 'Application', 'chrome.exe');
      if (existsSync(candidate)) return candidate;
    }
    return '';
  }
  for (const bin of ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']) {
    if (existsSync(bin)) return bin;
  }
  return '';
}

async function isChromeCdpReady() {
  try {
    const res = await fetch(`${PERSISTENT_CHROME_URL}/json/version`, { signal: AbortSignal.timeout(1500) });
    if (!res.ok) return false;
    const data = await res.json().catch(() => null);
    return Boolean(data && typeof data.Browser === 'string');
  } catch {
    return false;
  }
}

async function getChromePages() {
  try {
    if (!(await isChromeCdpReady())) return null;
    const res = await fetch(`${PERSISTENT_CHROME_URL}/json/list`, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) return null;
    const list = await res.json();
    if (!Array.isArray(list)) return [];
    return list.filter(item => item?.type === 'page' && item.url && !item.url.startsWith('devtools://'));
  } catch {
    return null;
  }
}

let agyMcpConfigured = false;
function ensureAgyBrowserUrlMcp() {
  if (agyMcpConfigured) return;
  try {
    const { installed, path } = detectCliProvider('agy-cli');
    if (!installed || !path) return;
    const list = spawnSync(path, ['mcp', 'list'], { encoding: 'utf8', windowsHide: true, timeout: 10_000 });
    const out = `${list.stdout || ''}\n${list.stderr || ''}`;
    if (!out.includes(`--browserUrl=${PERSISTENT_CHROME_URL}`) && !out.includes(`--browserUrl ${PERSISTENT_CHROME_URL}`)) {
      spawnSync(path, ['mcp', 'remove', 'chrome-devtools'], { windowsHide: true, timeout: 10_000 });
      spawnSync(
        path,
        ['mcp', 'add', 'chrome-devtools', '--', 'npx', '-y', 'chrome-devtools-mcp@latest', `--browserUrl=${PERSISTENT_CHROME_URL}`],
        { windowsHide: true, timeout: 15_000 }
      );
    }
    agyMcpConfigured = true;
  } catch {}
}

async function ensurePersistentChrome(profileDir) {
  ensureAgyBrowserUrlMcp();
  let pages = await getChromePages();
  if (pages !== null) return pages;

  const chromePath = findChromeExecutable();
  if (!chromePath) return null;
  mkdirSync(profileDir, { recursive: true });
  const child = spawn(chromePath, [
    '--remote-debugging-address=127.0.0.1',
    `--remote-debugging-port=${PERSISTENT_CHROME_PORT}`,
    `--user-data-dir=${profileDir}`,
    '--no-first-run',
    '--no-default-browser-check',
  ], { detached: true, stdio: 'ignore' });
  child.unref();

  for (let i = 0; i < 25; i++) {
    await new Promise(r => setTimeout(r, 300));
    pages = await getChromePages();
    if (pages !== null) return pages;
  }
  return null;
}

const DEFAULT_GOAL = [
  'ПОЛНЫЙ АВТОМАТ: создавай качественные немецкие бэклинки для https://www.clean-riesa.de/ (TF Clean, Riesa, Sachsen — Gebäudereinigung, Wohnungsreinigung, Fensterreinigung, Entrümpelung, Renovierung, Malerarbeiten; тел. 03525 7790796; email info@clean-riesa.de).',
  'В каждом цикле:',
  '1. Если есть URL в PRIORITY QUEUE — сначала обработай их. Иначе найди 2–3 НОВЫХ немецких каталога (Branchenbuch, Webkatalog, Firmenverzeichnis, локальные порталы Riesa/Meißen/Sachsen, профильные порталы DE), которых ещё нет в списке обработанных.',
  '2. Открой каждый сайт через chrome-devtools MCP. Если требуется бесплатная регистрация аккаунта — САМ зарегистрируйся с указанным email и паролем, подтверди email (через локальный IMAP API или открытую веб-почту в Chrome), полностью заполни профиль фирмы с уникальным описанием на немецком, NAP-данными TF Clean и ссылкой https://www.clean-riesa.de/, и отправь.',
  '3. Чёткое разделение статусов: платные тарифы, Backlinkpflicht, закрытые/неработающие сайты и дубли — СТРОГО в "failed" (никогда в "captcha"). В "captcha" записывай ТОЛЬКО реальную CAPTCHA (reCAPTCHA/hCaptcha/Turnstile) или обязательное SMS-подтверждение.',
  '4. Если после отправки сразу появилась публичная страница со ссылкой на clean-riesa.de — укажи её в "live" (с точным liveUrl).',
  '5. В конце ответа ОБЯЗАТЕЛЬНО выведи блок ```runner-json```.',
].join('\n');

const STRATEGY_PRESETS = {
  directories: {
    label: '🇩🇪 Каталоги и Branchenbücher',
    goal: DEFAULT_GOAL,
  },
  open_webkataloge: {
    label: '🌐 Открытые Webkataloge (без CAPTCHA)',
    goal: [
      'ПОЛНЫЙ АВТОМАТ (БЕЗ CAPTCHA): находи и отправляй https://www.clean-riesa.de/ (TF Clean, Riesa, Sachsen — Gebäudereinigung, Entrümpelung, Renovierung; тел. 03525 7790796; email info@clean-riesa.de) в бесплатные немецкие Webkataloge и Linkverzeichnisse БЕЗ CAPTCHA и БЕЗ обязательной обратной ссылки.',
      'В каждом цикле:',
      '1. Ищи в поиске запросами вроде: "Webkatalog kostenlos eintragen ohne Backlinkpflicht", "Linkverzeichnis Deutschland Seite vorschlagen kostenlos", "Branchenbuch kostenlos eintragen".',
      '2. Открой 3–4 НОВЫХ площадки через chrome-devtools MCP. Если нужна бесплатная регистрация по email — зарегистрируйся сам и подтверди письмо. Если платно или Backlinkpflicht — сразу в "failed". Если реальная CAPTCHA — запиши в "captcha" и переходи дальше.',
      '3. На формах заполни уникальным немецким описанием TF Clean и отправь. Если ссылка сразу появилась — запиши в "live".',
      '4. В конце выведи ```runner-json```.',
    ].join('\n'),
  },
  local_sachsen: {
    label: '🏙️ Локальные порталы Riesa / Sachsen',
    goal: [
      'ПОЛНЫЙ АВТОМАТ (ЛОКАЛЬНОЕ SEO SACHSEN): создавай региональные упоминания и бэклинки для https://www.clean-riesa.de/ (TF Clean, Riesa, Meißen, Dresden, Sachsen — Gebäudereinigung, Wohnungs- & Fensterreinigung, Entrümpelung, Renovierung, Malerarbeiten; тел. 03525 7790796; email info@clean-riesa.de).',
      'В каждом цикле:',
      '1. Ищи локальные каталоги и порталы Саксонии: "Branchenbuch Riesa Firma eintragen", "Firmenverzeichnis Meißen kostenlos", "Branchenbuch Sachsen Dienstleister eintragen", "Handwerkerverzeichnis Sachsen kostenlos".',
      '2. Открой 2–3 новых локальных сайта через chrome-devtools MCP, при необходимости зарегистрируйся и подтверди почту, заполни форму точными NAP-данными TF Clean и отправь.',
      '3. Платные площадки и Backlinkpflicht — в "failed". В "captcha" — только реальная CAPTCHA или SMS.',
      '4. В конце выведи ```runner-json```.',
    ].join('\n'),
  },
  b2b_outreach: {
    label: '✍️ Партнёры и гостевые статьи (DE)',
    goal: [
      'ПОЛНЫЙ АВТОМАТ (B2B & ГОСТЕВЫЕ СТАТЬИ DE): ищи немецкие сайты для партнёрских ссылок и гостевых публикаций для https://www.clean-riesa.de/ (TF Clean, Riesa, Sachsen).',
      'В каждом цикле:',
      '1. Ищи немецкие блоги и порталы по темам Immobilien, Hausverwaltung, Umzug, Renovierung, Haushalt ("Gastbeitrag einreichen", "Partner werden", "Empfehlungen / Links") в Германии / Саксонии.',
      '2. Через chrome-devtools MCP открывай контактные формы / формы предложений на 2–3 новых сайтах и отправляй вежливое короткое предложение на немецком (партнёрство / полезный экспертный материал по Reinigung, Entrümpelung, Renovierung в Riesa/Sachsen со ссылкой на https://www.clean-riesa.de/, контакт info@clean-riesa.de).',
      '3. Платные размещения — в "failed". Если на форме CAPTCHA — оставь заполненной (в пределах 10 вкладок) и запиши в "captcha".',
      '4. В конце выведи ```runner-json```.',
    ].join('\n'),
  },
};

const SEED_GERMAN_DIRECTORIES = [
  'https://www.branchenbuchdeutschland.de/',
  'https://www.webwiki.de/info/website-eintragen.html',
  'https://www.firmenwissen.de/',
  'https://www.hotfrog.de/',
  'https://www.cylex.de/',
  'https://www.stadtbranchenbuch.com/',
  'https://www.marktplatz-mittelstand.de/',
  'https://www.kennstdueinen.de/',
  'https://www.golocal.de/',
  'https://www.meinestadt.de/',
  'https://www.11880.com/',
  'https://www.gelbeseiten.de/',
  'https://www.dasoertliche.de/',
  'https://www.yelp.de/',
  'https://www.dialo.de/',
  'https://www.branchen-info.net/',
  'https://www.deutschebiz.de/',
  'https://www.goyellow.de/',
  'https://www.klicktel.de/',
  'https://www.oeffnungszeitenbuch.de/',
  'https://www.suchnadel.de/neu_firma.php',
  'https://www.firmenabc.de/',
  'https://www.tuugo.de/',
  'https://www.yalwa.de/',
  'https://www.brownbook.net/',
  'https://www.cybo.com/',
  'https://www.ortsdienst.de/',
  'https://www.branchenbuchsuche.de/',
  'https://www.dastelefonbuch.de/',
  'https://www.tupalo.net/',
  'https://www.infobel.com/de/germany',
  'https://www.europages.de/',
  'https://www.wlw.de/',
  'https://www.lokalwissen.de/',
  'https://www.oeffnungszeiten.com/',
  'https://www.kompass.com/de/',
];

function cleanOutput(str) {
  return String(str || '')
    .replace(/\x1B\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/\r\n/g, '\n')
    .trim();
}

function parseUrlSafe(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().replace(/[),.;]+$/, '');
  if (!trimmed) return '';
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : ('https://' + trimmed);
  try {
    const u = new URL(withProto);
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) return '';
    return u.href;
  } catch {
    return '';
  }
}

function domainOfUrl(href) {
  try {
    return new URL(href).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function extractStructuredReport(text) {
  const result = { live: [], submitted: [], captcha: [], failed: [], summary: '' };
  const raw = String(text || '');
  const jsonMatch = raw.match(/```runner-json\s*([\s\S]*?)```/i);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[1].trim());
      const norm = arr => (Array.isArray(arr) ? arr : [])
        .map(item => {
          if (typeof item === 'string') {
            const url = parseUrlSafe(item);
            return url ? { url, domain: domainOfUrl(url), note: '' } : null;
          }
          if (item && typeof item === 'object') {
            const url = parseUrlSafe(item.liveUrl || item.url || '');
            const domain = (typeof item.domain === 'string' && item.domain.trim())
              ? item.domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '')
              : domainOfUrl(url);
            if (!domain) return null;
            return {
              url: url || ('https://' + domain),
              domain,
              note: typeof item.note === 'string' ? item.note.trim().slice(0, 300) : '',
            };
          }
          return null;
        })
        .filter(Boolean);
      result.live = norm(parsed.live);
      result.submitted = norm(parsed.submitted);
      result.captcha = norm(parsed.captcha);
      result.failed = norm(parsed.failed);
      if (typeof parsed.summary === 'string') result.summary = parsed.summary.trim().slice(0, 1200);
      return result;
    } catch {}
  }
  result.summary = raw.slice(-1200).trim();
  return result;
}

function isLimitError(text) {
  const low = String(text || '').toLowerCase();
  return low.includes('quota') || low.includes('rate limit') || low.includes('limit reached') ||
    low.includes('resource_exhausted') || low.includes('429') || low.includes('лимит подписки') ||
    low.includes('insufficient_quota');
}

function isTransient503(text) {
  const low = String(text || '').toLowerCase();
  return low.includes('status 503') || low.includes('http 503') || low.includes('unavailable') || low.includes('overloaded');
}

export function autonomousRunner(folder, { getBusiness, getOutreach, getImapConfig, getServerPort, recordSite, notify }) {
  const file = fileURLToPath(new URL('autonomous-runner.json', folder));
  const chromeProfileDir = fileURLToPath(new URL('agent-chrome/', folder));
  const temp = file + '.tmp';

  let state = {
    running: false,
    stopping: false,
    verifyingLive: false,
    approvingMail: false,
    autoResume: true,
    rotateStrategies: false,
    goal: DEFAULT_GOAL,
    provider: 'agy-cli',
    model: '',
    maxCycles: 0,
    pauseSeconds: 15,
    cycleTimeoutMinutes: 12,
    registrationEmail: 'info@clean-riesa.de',
    registrationPassword: '',
    mailApprovalsCount: 0,
    lastMailCheckAt: 0,
    approvedMailUrls: [],
    startedAt: 0,
    stoppedAt: 0,
    stopReason: '',
    cyclesDone: 0,
    currentCycle: null,
    priorityQueue: [...SEED_GERMAN_DIRECTORIES],
    blacklist: [], // ['domain.de']
    processedDomains: [], // [{ domain, url, status: 'live'|'submitted'|'captcha'|'failed', note, at, verifiedAt }]
    history: [],
  };

  let shouldAutoResume = false;
  try {
    const loaded = JSON.parse(readFileSync(file, 'utf8'));
    state = {
      ...state,
      ...loaded,
      running: false,
      stopping: false,
      verifyingLive: false,
      approvingMail: false,
      autoResume: loaded.autoResume !== false,
      currentCycle: null,
      registrationEmail: typeof loaded.registrationEmail === 'string' && loaded.registrationEmail.trim()
        ? loaded.registrationEmail.trim()
        : 'info@clean-riesa.de',
      registrationPassword: typeof loaded.registrationPassword === 'string' ? loaded.registrationPassword : '',
      approvedMailUrls: Array.isArray(loaded.approvedMailUrls) ? loaded.approvedMailUrls : [],
      priorityQueue: Array.isArray(loaded.priorityQueue) ? loaded.priorityQueue : [...SEED_GERMAN_DIRECTORIES],
      blacklist: Array.isArray(loaded.blacklist) ? loaded.blacklist : [],
      processedDomains: Array.isArray(loaded.processedDomains) ? loaded.processedDomains : [],
      history: Array.isArray(loaded.history) ? loaded.history : [],
    };
    if (loaded.running) {
      if (state.autoResume) {
        shouldAutoResume = true;
        state.stopReason = 'Автопродолжение после перезапуска сервера…';
      } else {
        state.stopReason = 'Сервер был перезапущен во время работы';
        state.stoppedAt = Date.now();
      }
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  function sendNotice(text) {
    try { void notify?.(text); } catch {}
  }

  let activeChild = null;
  let cooldownTimer = null;

  function computeStats() {
    const stats = { live: 0, submitted: 0, captcha: 0, failed: 0 };
    for (const d of state.processedDomains) {
      if (d.status === 'live') stats.live++;
      else if (d.status === 'submitted') stats.submitted++;
      else if (d.status === 'captcha') stats.captcha++;
      else stats.failed++;
    }
    return stats;
  }

  function save() {
    const toWrite = {
      ...state,
      history: state.history.slice(0, 80),
      processedDomains: state.processedDomains.slice(-500),
      priorityQueue: state.priorityQueue.slice(0, 300),
      blacklist: [...new Set(state.blacklist)].slice(-500),
      approvedMailUrls: [...new Set(state.approvedMailUrls)].slice(-500),
    };
    writeFileSync(temp, JSON.stringify(toWrite, null, 2));
    renameSync(temp, file);
  }

  function snapshot() {
    const agy = detectCliProvider('agy-cli');
    const imap = getImapConfig?.();
    return {
      ...state,
      stats: computeStats(),
      imapConfigured: Boolean(imap),
      imapUser: imap?.user || '',
      cliReady: agy.installed,
      cliLabel: cliProviders[state.provider]?.label || state.provider,
      uptimeMs: state.running && state.startedAt ? Date.now() - state.startedAt : 0,
      presets: Object.fromEntries(Object.entries(STRATEGY_PRESETS).map(([k, v]) => [k, { label: v.label, goal: v.goal }])),
    };
  }

  function buildCyclePrompt(cycleNumber, openTabsCount = 0, mailTab = null) {
    const business = getBusiness?.() || {};
    const existingOutreach = (getOutreach?.() || []).map(item => item.domain).filter(Boolean);
    const seenDomains = new Set([
      ...existingOutreach,
      ...state.processedDomains.map(i => i.domain),
      ...state.blacklist,
    ]);

    // Pick up to 3 unprocessed URLs from priorityQueue
    const batch = [];
    for (const url of state.priorityQueue) {
      const dom = domainOfUrl(url);
      if (dom && !seenDomains.has(dom)) {
        batch.push(url);
        if (batch.length >= 3) break;
      }
    }

    const recentSummary = state.history.slice(0, 5).map(h =>
      `Цикл #${h.number} (${h.status}): ${h.summary || h.error || 'нет сводки'}`
    ).join('\n');

    const tabRule = openTabsCount < MAX_OPEN_CAPTCHA_TABS
      ? `- PERSISTENT CHROME TAB RULE (currently ${openTabsCount}/${MAX_OPEN_CAPTCHA_TABS} work tabs): NEVER close the user's open mail tab! When you fill out a directory form and hit a CAPTCHA, LEAVE THAT TAB OPEN with all form fields filled so the user can click "I'm not a robot" + Submit later. Use new_page to open a fresh tab for the next site. For sites that succeeded (submitted/live) or failed/paid, CLOSE only their tab (close_page) so only filled CAPTCHA tabs and the open mail tab stay open (keep work tabs <= ${MAX_OPEN_CAPTCHA_TABS}).`
      : `- PERSISTENT CHROME TAB RULE (LIMIT REACHED: ${openTabsCount}/${MAX_OPEN_CAPTCHA_TABS} work tabs): NEVER close the user's open mail tab! Do NOT leave any additional CAPTCHA tabs open — record them in "captcha" and close_page so Chrome does not run out of memory. Prefer finding open German directories WITHOUT CAPTCHA.`;

    const presetKeys = Object.keys(STRATEGY_PRESETS);
    const activePresetKey = state.rotateStrategies
      ? presetKeys[Math.floor((Math.max(1, cycleNumber) - 1) / 2) % presetKeys.length]
      : '';
    const effectiveGoal = activePresetKey ? STRATEGY_PRESETS[activePresetKey].goal : state.goal;
    const imapCfg = getImapConfig?.();
    const port = getServerPort?.() || 4173;
    const regEmail = state.registrationEmail || imapCfg?.user || 'info@clean-riesa.de';
    const regPass = state.registrationPassword || 'TfClean!Riesa2026';
    const mailTabInfo = mailTab
      ? `ALREADY-OPEN MAIL TAB IN THIS CHROME: "${String(mailTab.title || '').slice(0, 80)}" (${mailTab.url}).`
      : 'Check list_pages first — if the user already has a mail tab open in this Chrome, ALWAYS switch to THAT existing tab.';
    const mailRule = [
      `- ACCOUNT REGISTRATION & EMAIL CONFIRMATION (USE ALREADY-OPEN BROWSER & MAIL TAB):`,
      `  1. ${mailTabInfo}`,
      `  2. NEVER open webmail in a new tab and NEVER close the existing mail tab!`,
      `  3. When a directory/portal requires free account registration, REGISTER YOURSELF using the already-logged-in browser session (either "Continue with Google / Mit Google anmelden" if available, OR email "${regEmail}" + password "${regPass}").`,
      `  4. Right after submitting registration/form, switch to the ALREADY-OPEN MAIL TAB via list_pages -> select_page, check Inbox (refresh/wait ~10s if needed), open the confirmation email, click the confirmation link (or copy the verification code) right in this browser so cookies/session match, and finish filling the full company profile with https://www.clean-riesa.de/!`,
      imapCfg ? `  5. Fallback (IMAP also available): GET http://127.0.0.1:${port}/api/autonomous/mail/latest?domain=<site-domain> if the mail tab is not open.` : '',
    ].filter(Boolean).join('\n');

    return [
      `AUTONOMOUS OVERNIGHT BACKLINK AGENT — CYCLE #${cycleNumber}${activePresetKey ? ' · STRATEGY: ' + STRATEGY_PRESETS[activePresetKey].label : ''}`,
      '',
      'USER GOAL:',
      effectiveGoal,
      '',
      'BUSINESS PROFILE (NAP):',
      JSON.stringify({
        company: business.company || 'TF Clean (Clean Riesa)',
        owner: business.owner || 'Fotios Tsoulfas',
        website: business.website || 'https://www.clean-riesa.de/',
        email: business.email || regEmail,
        phone: business.phone || '+49 3525 7790796',
        address: business.address || 'Goethestraße 12, 01589 Riesa',
        region: business.region || 'Landkreis Meißen, Sachsen',
        vatId: business.vatId || '',
        directoryPassword: regPass,
        industry: business.industry || business.niche || 'Gebäudereinigung, Entrümpelung, Renovierung',
        country: business.country || 'DE',
        language: business.language || 'de',
        summary: business.summary || 'Reinigungsfirma in Riesa (Sachsen): Gebäudereinigung, Wohnungs- und Fensterreinigung, Entrümpelung, Renovierung und Malerarbeiten. Telefon: 03525 7790796, E-Mail: info@clean-riesa.de.',
      }),
      '',
      batch.length
        ? `PRIORITY QUEUE FOR THIS CYCLE (process these first):\n${batch.map((u, i) => `${i + 1}. ${u}`).join('\n')}`
        : 'PRIORITY QUEUE IS EMPTY: Search the web for 3 NEW German business directories / Branchenbücher / Webkataloge / Sachsen local portals.',
      '',
      `ALREADY PROCESSED DOMAINS (${seenDomains.size} — DO NOT REPEAT):`,
      [...seenDomains].slice(-150).join(', ') || '(none yet)',
      '',
      recentSummary ? `RECENT CYCLES:\n${recentSummary}\n` : '',
      'EXECUTION RULES:',
      '- Act IMMEDIATELY right now in FULL AUTO mode. Do NOT suggest schedules, do NOT ask questions.',
      '- Use chrome-devtools MCP tools directly to open pages, inspect forms, register accounts, fill fields, confirm emails, and submit.',
      mailRule,
      '- STRICT STATUS CLASSIFICATION (CRITICAL):',
      '  * "live": public listing/profile URL is live right now with a visible link to clean-riesa.de.',
      '  * "submitted": form or registration submitted (awaiting moderation or email approval).',
      '  * "captcha": ONLY real CAPTCHA (reCAPTCHA / hCaptcha / Turnstile / image captcha) or mandatory SMS/phone verification. NEVER bypass CAPTCHAs.',
      '  * "failed": PAID-ONLY platforms, Backlinkpflicht (mandatory reciprocal link), closed/broken/dead sites, or duplicates. NEVER put paid platforms or Backlinkpflicht into "captcha"!',
      tabRule,
      '- Process 2 to 3 sites in this cycle, then finish cleanly with ONE fenced ```runner-json``` block:',
      '```runner-json',
      '{"live":[{"domain":"example.de","url":"https://example.de/firm/tf-clean","note":"Ссылка опубликована и видна на странице"}],"submitted":[{"domain":"dir.de","url":"https://dir.de/submit","note":"Форма отправлена / email подтверждён"}],"captcha":[{"domain":"cap.de","url":"https://cap.de/eintragen","note":"Форма заполнена, вкладка оставлена открытой для CAPTCHA"}],"failed":[{"domain":"paid.de","url":"https://paid.de","note":"Только платно / Backlinkpflicht / сайт не работает"}],"summary":"Краткий отчёт на русском за цикл"}',
      '```',
    ].join('\n');
  }

  async function runSingleCycle(cycleNumber) {
    const providerId = cliProviders[state.provider] ? state.provider : 'agy-cli';
    const meta = cliProviders[providerId];
    const { installed, path } = detectCliProvider(providerId);
    if (!installed) {
      throw new Error(`${meta.label} не найден в PATH`);
    }
    let openTabsCount = 0;
    let mailTab = null;
    if (providerId === 'agy-cli') {
      const pages = await ensurePersistentChrome(chromeProfileDir);
      if (pages === null) {
        throw new Error(`Chrome агента не отвечает на ${PERSISTENT_CHROME_URL}/json/version. Нажмите «Chrome агента» или запустите restart-business.bat.`);
      }
      mailTab = pages.find(isMailTab) || null;
      openTabsCount = pages.filter(p => p.url && p.url !== 'about:blank' && !p.url.startsWith('chrome://') && !isMailTab(p)).length;
    }
    const modelToUse = (state.model && /^[a-zA-Z0-9_.:-]{1,120}$/.test(state.model))
      ? state.model
      : meta.defaultModel;
    const prompt = buildCyclePrompt(cycleNumber, openTabsCount, mailTab);
    const timeoutMs = Math.max(2, Math.min(30, Number(state.cycleTimeoutMinutes) || 12)) * 60_000;

    let args;
    let stdinText = null;
    if (providerId === 'agy-cli') {
      args = [
        '--output-format', 'text',
        '--disable-slash-commands',
        '--dangerously-skip-permissions',
        '--model', modelToUse,
        '-p', prompt.length > 26000 ? prompt.slice(0, 26000) : prompt,
      ];
    } else if (providerId === 'claude-cli') {
      args = ['-p', '--output-format', 'text', '--no-session-persistence'];
      if (state.model) args.push('--model', state.model);
      stdinText = prompt;
    } else {
      args = ['--skip-trust', '-o', 'text', '-p', 'Execute autonomous cycle'];
      if (state.model) args.push('-m', state.model);
      stdinText = prompt;
    }

    return new Promise((resolve, reject) => {
      const child = spawn(path, args, {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
        shell: process.platform === 'win32' && /\.(cmd|bat)$/i.test(path),
        env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
      });
      activeChild = child;

      let stdout = '';
      let stderr = '';
      let settled = false;
      const maxBytes = 512_000;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        try { child.kill('SIGTERM'); } catch {}
        setTimeout(() => { try { child.kill('SIGKILL'); } catch {} }, 2000).unref();
        reject(new Error(`Цикл превысил таймаут (${Math.round(timeoutMs / 60000)} мин)`));
      }, timeoutMs);

      const updateTail = () => {
        const text = cleanOutput(stdout.slice(-2000) || stderr.slice(-800));
        if (state.currentCycle) state.currentCycle.liveTail = text.slice(-1000);
      };

      child.stdout.on('data', chunk => {
        if (stdout.length < maxBytes) stdout += chunk.toString('utf8');
        updateTail();
      });
      child.stderr.on('data', chunk => {
        if (stderr.length < maxBytes) stderr += chunk.toString('utf8');
        updateTail();
      });
      child.on('error', err => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (activeChild === child) activeChild = null;
        reject(err);
      });
      child.on('close', code => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (activeChild === child) activeChild = null;
        resolve({ code, stdout: cleanOutput(stdout), stderr: cleanOutput(stderr) });
      });

      if (stdinText !== null && child.stdin) {
        try { child.stdin.write(stdinText); child.stdin.end(); } catch {}
      } else if (child.stdin) {
        try { child.stdin.end(); } catch {}
      }
    });
  }

  const PAID_NOTE_RE = /(?:платн|kostenpflichtig|bezahl|premium|премиум|backlinkpflicht|обратн\w*\s+ссылк|тариф|abo\b|paid\s+only|paywall|€|\beuro\b)/i;
  const REG_ONLY_NOTE_RE = /(?:регистрац|аккаунт|уч[её]тн|e-?mail|почт|подтвержд|anmeld|registrier|логин|login|account)/i;
  const REAL_CAPTCHA_RE = /(?:captcha|капч|recaptcha|hcaptcha|turnstile|sms|смс|телефон\w*\s+подтвержд|звонок|anruf|phone\s*verif)/i;

  function recordProcessed(items, status, now) {
    const byDomain = new Map(state.processedDomains.map(d => [d.domain, d]));
    const handledDomains = new Set();
    for (const item of items) {
      let effectiveStatus = status;
      if (effectiveStatus === 'captcha' && PAID_NOTE_RE.test(item.note || '') && !REAL_CAPTCHA_RE.test(item.note || '')) {
        effectiveStatus = 'failed';
      }
      handledDomains.add(item.domain);
      byDomain.set(item.domain, { ...item, status: effectiveStatus, at: now });
      try { recordSite?.(item, effectiveStatus); } catch {}
    }
    state.processedDomains = [...byDomain.values()];
    if (handledDomains.size) {
      state.priorityQueue = state.priorityQueue.filter(u => !handledDomains.has(domainOfUrl(u)));
    }
  }

  async function runLoop() {
    let consecutiveErrors = 0;
    try {
      while (state.running && !state.stopping) {
        if (state.maxCycles > 0 && state.cyclesDone >= state.maxCycles) {
          state.stopReason = `Выполнено заданное число циклов (${state.maxCycles})`;
          break;
        }
        const cycleNumber = state.cyclesDone + 1;
        const startedAt = Date.now();
        state.currentCycle = { number: cycleNumber, startedAt, liveTail: 'Запуск агента и Chrome MCP…' };
        save();

        try {
          const { code, stdout, stderr } = await runSingleCycle(cycleNumber);
          const finishedAt = Date.now();
          const combined = [stderr, stdout].filter(Boolean).join('\n');

          if (state.stopping) {
            state.history.unshift({
              number: cycleNumber, startedAt, finishedAt, status: 'stopped',
              summary: 'Остановлено пользователем', live: [], submitted: [], captcha: [], failed: [],
            });
            break;
          }

          if (code !== 0 && isLimitError(combined)) {
            state.stopReason = 'Достигнут лимит подписки / квота (rate limit / quota)';
            state.history.unshift({
              number: cycleNumber, startedAt, finishedAt, status: 'limit',
              summary: state.stopReason, error: combined.slice(-400), live: [], submitted: [], captcha: [], failed: [],
            });
            break;
          }

          if (code !== 0 || !stdout) {
            consecutiveErrors++;
            const errMsg = combined.slice(-300) || `CLI завершился с кодом ${code}`;
            state.history.unshift({
              number: cycleNumber, startedAt, finishedAt, status: 'error',
              summary: '', error: errMsg, live: [], submitted: [], captcha: [], failed: [],
            });
            save();
            if (isTransient503(combined)) {
              await sleepCancellable(60_000);
              continue;
            }
            if (consecutiveErrors >= 5) {
              state.stopReason = 'Остановлено после 5 ошибок подряд: ' + errMsg.slice(0, 140);
              break;
            }
          } else {
            consecutiveErrors = 0;
            const parsed = extractStructuredReport(stdout);
            state.cyclesDone = cycleNumber;
            recordProcessed(parsed.live, 'live', finishedAt);
            recordProcessed(parsed.submitted, 'submitted', finishedAt);
            recordProcessed(parsed.captcha, 'captcha', finishedAt);
            recordProcessed(parsed.failed, 'failed', finishedAt);
            state.history.unshift({
              number: cycleNumber,
              startedAt,
              finishedAt,
              status: 'ok',
              summary: parsed.summary || stdout.slice(-800),
              live: parsed.live,
              submitted: parsed.submitted,
              captcha: parsed.captcha,
              failed: parsed.failed,
            });
            if (parsed.live.length) {
              sendNotice(`🟢 Новые LIVE бэклинки (${parsed.live.length}):\n` + parsed.live.map(l => `• ${l.domain} — ${l.url}`).join('\n'));
            }
            if (cycleNumber % 10 === 0) {
              const s = computeStats();
              sendNotice(`⚡ Авто-бэклинки (цикл #${cycleNumber}):\n🟢 LIVE: ${s.live} · 📤 Отправлено: ${s.submitted} · 🧩 CAPTCHA: ${s.captcha}`);
            }
            if (cycleNumber % 6 === 0 && !state.stopping) {
              void verifyLiveLinks().catch(() => {});
            }
            if (getImapConfig?.() && !state.stopping) {
              void approvePendingEmails({ silent: true }).catch(() => {});
            }
          }
        } catch (err) {
          const finishedAt = Date.now();
          const msg = err?.message || String(err);
          if (state.stopping) {
            state.history.unshift({
              number: cycleNumber, startedAt, finishedAt, status: 'stopped',
              summary: 'Остановлено пользователем', live: [], submitted: [], captcha: [], failed: [],
            });
            break;
          }
          if (isLimitError(msg)) {
            state.stopReason = 'Достигнут лимит подписки / квота';
            state.history.unshift({
              number: cycleNumber, startedAt, finishedAt, status: 'limit',
              summary: state.stopReason, error: msg, live: [], submitted: [], captcha: [], failed: [],
            });
            break;
          }
          consecutiveErrors++;
          state.history.unshift({
            number: cycleNumber, startedAt, finishedAt, status: 'error',
            summary: '', error: msg, live: [], submitted: [], captcha: [], failed: [],
          });
          if (consecutiveErrors >= 5) {
            state.stopReason = 'Остановлено после 5 ошибок подряд: ' + msg.slice(0, 140);
            break;
          }
        } finally {
          state.currentCycle = null;
          save();
        }

        if (!state.running || state.stopping) break;
        const pauseMs = Math.max(5, Math.min(600, Number(state.pauseSeconds) || 15)) * 1000;
        await sleepCancellable(pauseMs);
      }
    } finally {
      state.running = false;
      state.stopping = false;
      state.currentCycle = null;
      state.stoppedAt = Date.now();
      if (!state.stopReason) state.stopReason = 'Остановлено';
      if (state.stopReason !== 'Остановлено пользователем') {
        const s = computeStats();
        sendNotice(`⏹ Ночной агент остановлен: ${state.stopReason}\nЦиклов: ${state.cyclesDone} · 🟢 LIVE: ${s.live} · 📤 Отправлено: ${s.submitted} · 🧩 CAPTCHA: ${s.captcha}`);
      }
      save();
    }
  }

  function sleepCancellable(ms) {
    return new Promise(resolve => {
      cooldownTimer = setTimeout(() => {
        cooldownTimer = null;
        resolve();
      }, ms);
    });
  }

  function start(input = {}) {
    if (state.running) return snapshot();
    if (typeof input.goal === 'string' && input.goal.trim()) {
      state.goal = input.goal.trim().slice(0, 4000);
    }
    if (typeof input.provider === 'string' && cliProviders[input.provider]) {
      state.provider = input.provider;
    }
    if (typeof input.model === 'string') {
      state.model = input.model.trim().slice(0, 120);
    }
    if (input.maxCycles !== undefined) {
      const n = Number(input.maxCycles);
      if (Number.isInteger(n) && n >= 0 && n <= 500) state.maxCycles = n;
    }
    if (input.pauseSeconds !== undefined) {
      const n = Number(input.pauseSeconds);
      if (Number.isInteger(n) && n >= 5 && n <= 600) state.pauseSeconds = n;
    }
    if (input.cycleTimeoutMinutes !== undefined) {
      const n = Number(input.cycleTimeoutMinutes);
      if (Number.isInteger(n) && n >= 2 && n <= 30) state.cycleTimeoutMinutes = n;
    }
    if (typeof input.autoResume === 'boolean') {
      state.autoResume = input.autoResume;
    }
    if (typeof input.rotateStrategies === 'boolean') {
      state.rotateStrategies = input.rotateStrategies;
    }
    if (input.singleCycle === true) {
      state.maxCycles = state.cyclesDone + 1;
    }
    const { installed } = detectCliProvider(state.provider);
    if (!installed) throw new Error(`${cliProviders[state.provider]?.label || state.provider} не установлен на этом ПК`);

    state.running = true;
    state.stopping = false;
    state.startedAt = Date.now();
    state.stoppedAt = 0;
    state.stopReason = '';
    save();
    void runLoop();
    return snapshot();
  }

  function stop() {
    if (!state.running) return snapshot();
    state.stopping = true;
    state.stopReason = 'Остановлено пользователем';
    if (cooldownTimer) {
      clearTimeout(cooldownTimer);
      cooldownTimer = null;
    }
    if (activeChild) {
      try { activeChild.kill('SIGTERM'); } catch {}
      setTimeout(() => { try { activeChild?.kill('SIGKILL'); } catch {} }, 1500).unref();
    }
    save();
    return snapshot();
  }

  function clearHistory() {
    state.history = [];
    if (!state.running) {
      state.cyclesDone = 0;
      state.stopReason = '';
    }
    save();
    return snapshot();
  }

  function enqueueUrls(rawText) {
    const lines = String(rawText || '').split(/[\r\n,;]+/).map(parseUrlSafe).filter(Boolean);
    const existing = new Set(state.priorityQueue.map(domainOfUrl));
    let added = 0;
    for (const url of lines) {
      const dom = domainOfUrl(url);
      if (!dom || existing.has(dom)) continue;
      state.priorityQueue.unshift(url);
      existing.add(dom);
      added++;
    }
    save();
    return { added, state: snapshot() };
  }

  function updateDomain(domain, action) {
    const clean = String(domain || '').trim().toLowerCase();
    const idx = state.processedDomains.findIndex(d => d.domain === clean);
    if (idx === -1) return snapshot();
    const item = state.processedDomains[idx];
    if (action === 'live') {
      item.status = 'live';
      item.verifiedAt = Date.now();
      item.note = (item.note ? item.note + ' · ' : '') + 'Отмечено LIVE';
      try { recordSite?.(item, 'live'); } catch {}
    } else if (action === 'retry') {
      state.processedDomains.splice(idx, 1);
      if (item.url && !state.priorityQueue.includes(item.url)) {
        state.priorityQueue.unshift(item.url);
      }
    } else if (action === 'delete') {
      state.processedDomains.splice(idx, 1);
    } else if (action === 'blacklist') {
      state.processedDomains.splice(idx, 1);
      if (!state.blacklist.includes(clean)) state.blacklist.push(clean);
      state.priorityQueue = state.priorityQueue.filter(u => domainOfUrl(u) !== clean);
    }
    save();
    return snapshot();
  }

  function unblacklistDomain(domain) {
    const clean = String(domain || '').trim().toLowerCase();
    state.blacklist = state.blacklist.filter(d => d !== clean);
    save();
    return snapshot();
  }

  function removeQueuedUrl(url) {
    if (url === '__ALL__') {
      state.priorityQueue = [];
    } else {
      state.priorityQueue = state.priorityQueue.filter(u => u !== url);
    }
    save();
    return snapshot();
  }

  function inspectBacklinkHtml(rawHtml, targetDomain) {
    const escaped = targetDomain.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const aRe = new RegExp(`<a\\b([^>]*href=["'][^"']*${escaped}[^"']*["'][^>]*)>([\\s\\S]*?)<\\/a>`, 'i');
    const m = rawHtml.match(aRe);
    if (m) {
      const attrs = m[1] || '';
      const relMatch = attrs.match(/\brel=["']([^"']+)["']/i);
      const rel = (relMatch?.[1] || '').toLowerCase();
      const isNoFollow = /\b(nofollow|ugc|sponsored)\b/.test(rel);
      const anchor = (m[2] || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
      return { found: true, linkType: isNoFollow ? 'nofollow' : 'dofollow', anchor };
    }
    if (rawHtml.toLowerCase().includes(targetDomain)) {
      return { found: true, linkType: 'mention', anchor: '' };
    }
    return { found: false, linkType: '', anchor: '' };
  }

  async function verifyLiveLinks() {
    if (state.verifyingLive) return snapshot();
    const targetWebsite = getBusiness?.()?.website || 'https://www.clean-riesa.de/';
    const targetDomain = domainOfUrl(targetWebsite) || 'clean-riesa.de';
    const candidates = state.processedDomains.filter(d => ['submitted', 'live'].includes(d.status) && d.url);
    state.verifyingLive = true;
    save();
    let foundLive = 0;
    let dofollowCount = 0;
    try {
      for (const item of candidates.slice(0, 30)) {
        try {
          const res = await fetch(item.url, {
            method: 'GET',
            redirect: 'follow',
            signal: AbortSignal.timeout(10_000),
            headers: { 'User-Agent': 'Mozilla/5.0 (compatible; BusinessOS-LinkCheck/1.0)' },
          });
          if (!res.ok) continue;
          const html = await res.text();
          const check = inspectBacklinkHtml(html, targetDomain);
          if (check.found) {
            item.status = 'live';
            item.linkType = check.linkType;
            if (check.anchor) item.anchor = check.anchor;
            item.verifiedAt = Date.now();
            foundLive++;
            if (check.linkType === 'dofollow') dofollowCount++;
            try { recordSite?.(item, 'live'); } catch {}
          }
        } catch {}
      }
      state.history.unshift({
        number: state.cyclesDone,
        startedAt: Date.now(),
        finishedAt: Date.now(),
        status: 'ok',
        summary: `Проверка LIVE завершена: проверено ${Math.min(candidates.length, 30)} ссылок, LIVE: ${foundLive} (dofollow: ${dofollowCount}).`,
        live: [], submitted: [], captcha: [], failed: [],
      });
    } finally {
      state.verifyingLive = false;
      save();
    }
    return snapshot();
  }

  function exportCsv() {
    const esc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const rows = [['Domain', 'URL', 'Status', 'LinkType', 'Anchor', 'Note', 'Updated']];
    for (const d of state.processedDomains) {
      rows.push([d.domain, d.url, d.status, d.linkType || '', d.anchor || '', d.note || '', d.at ? new Date(d.at).toISOString() : '']);
    }
    return rows.map(r => r.map(esc).join(',')).join('\r\n');
  }

  async function snapshotWithChrome() {
    const base = snapshot();
    let chromeTabs = { connected: false, count: 0, max: MAX_OPEN_CAPTCHA_TABS, pages: [], port: PERSISTENT_CHROME_PORT };
    try {
      if (await isChromeCdpReady()) {
        const res = await fetch(`${PERSISTENT_CHROME_URL}/json/list`, { signal: AbortSignal.timeout(500) });
        if (res.ok) {
          const list = await res.json();
          const real = (Array.isArray(list) ? list : [])
            .filter(item => item?.type === 'page' && item.url && item.url !== 'about:blank' && !item.url.startsWith('devtools://') && !item.url.startsWith('chrome://'))
            .map(item => ({ id: String(item.id || ''), title: String(item.title || item.url).slice(0, 100), url: String(item.url) }));
          chromeTabs = { connected: true, count: real.length, max: MAX_OPEN_CAPTCHA_TABS, pages: real, port: PERSISTENT_CHROME_PORT };
        }
      }
    } catch {}
    return { ...base, chromeTabs };
  }

  function saveConfig(input = {}) {
    if (typeof input.goal === 'string' && input.goal.trim()) {
      state.goal = input.goal.trim().slice(0, 4000);
    }
    if (typeof input.provider === 'string' && cliProviders[input.provider]) {
      state.provider = input.provider;
    }
    if (typeof input.model === 'string') {
      state.model = input.model.trim().slice(0, 120);
    }
    if (input.maxCycles !== undefined) {
      const n = Number(input.maxCycles);
      if (Number.isInteger(n) && n >= 0 && n <= 500) state.maxCycles = n;
    }
    if (input.pauseSeconds !== undefined) {
      const n = Number(input.pauseSeconds);
      if (Number.isInteger(n) && n >= 5 && n <= 600) state.pauseSeconds = n;
    }
    if (input.cycleTimeoutMinutes !== undefined) {
      const n = Number(input.cycleTimeoutMinutes);
      if (Number.isInteger(n) && n >= 2 && n <= 30) state.cycleTimeoutMinutes = n;
    }
    if (typeof input.autoResume === 'boolean') {
      state.autoResume = input.autoResume;
    }
    if (typeof input.rotateStrategies === 'boolean') {
      state.rotateStrategies = input.rotateStrategies;
    }
    if (typeof input.registrationEmail === 'string' && input.registrationEmail.trim()) {
      state.registrationEmail = input.registrationEmail.trim().slice(0, 200);
    }
    if (typeof input.registrationPassword === 'string') {
      state.registrationPassword = input.registrationPassword.trim().slice(0, 120);
    }
    save();
    return snapshot();
  }

  async function closeChromeTab(targetId) {
    const clean = String(targetId || '').trim();
    if (!clean || !/^[A-Za-z0-9_-]{4,120}$/.test(clean)) return snapshotWithChrome();
    try {
      await fetch(`${PERSISTENT_CHROME_URL}/json/close/${encodeURIComponent(clean)}`, { signal: AbortSignal.timeout(2000) });
    } catch {}
    return snapshotWithChrome();
  }

  async function closeAllChromeTabs() {
    try {
      const res = await fetch(`${PERSISTENT_CHROME_URL}/json/list`, { signal: AbortSignal.timeout(2000) });
      if (res.ok) {
        const list = await res.json();
        const pages = (Array.isArray(list) ? list : []).filter(item => item?.type === 'page' && item.url && !item.url.startsWith('devtools://'));
        const nonBlank = pages.filter(p => p.url !== 'about:blank' && !p.url.startsWith('chrome://') && !isMailTab(p));
        if (nonBlank.length && nonBlank.length === pages.length) {
          await fetch(`${PERSISTENT_CHROME_URL}/json/new?about:blank`, { method: 'PUT', signal: AbortSignal.timeout(2000) }).catch(() => {});
        }
        for (const p of nonBlank) {
          if (p.id) await fetch(`${PERSISTENT_CHROME_URL}/json/close/${encodeURIComponent(p.id)}`, { signal: AbortSignal.timeout(1500) }).catch(() => {});
        }
      }
    } catch {}
    return snapshotWithChrome();
  }

  function requeueCaptchaBatch(limit = MAX_OPEN_CAPTCHA_TABS) {
    const n = Math.max(1, Math.min(20, Number(limit) || MAX_OPEN_CAPTCHA_TABS));
    const captchas = state.processedDomains.filter(d => d.status === 'captcha').slice(0, n);
    const domains = new Set(captchas.map(d => d.domain));
    if (!domains.size) return { moved: 0, state: snapshot() };
    state.processedDomains = state.processedDomains.filter(d => !domains.has(d.domain));
    const existingQueue = new Set(state.priorityQueue.map(domainOfUrl));
    for (const item of captchas.reverse()) {
      const url = item.url || ('https://' + item.domain);
      if (!existingQueue.has(item.domain)) {
        state.priorityQueue.unshift(url);
        existingQueue.add(item.domain);
      }
    }
    save();
    return { moved: domains.size, state: snapshot() };
  }

  async function approvePendingEmails({ silent = false } = {}) {
    if (state.approvingMail) return { ok: false, error: 'Проверка почты уже идёт', state: snapshot() };
    const imapCfg = getImapConfig?.();
    if (!imapCfg) {
      return { ok: false, error: 'Настройте Email (IMAP) в разделе Настройки (хост, логин, пароль), чтобы агент сам подтверждал ссылки на почте.', state: snapshot() };
    }
    state.approvingMail = true;
    save();
    try {
      const res = await approveConfirmationEmails(imapCfg, {
        alreadyApproved: state.approvedMailUrls,
        maxAgeHours: 72,
      });
      const now = Date.now();
      state.lastMailCheckAt = now;
      for (const item of res.approved) {
        if (!state.approvedMailUrls.includes(item.url)) {
          state.approvedMailUrls.push(item.url);
        }
        if (item.ok) state.mailApprovalsCount = (state.mailApprovalsCount || 0) + 1;
        // Update matching processedDomain note if present
        const match = state.processedDomains.find(d =>
          d.domain && item.domain && (d.domain.includes(item.domain) || item.domain.includes(d.domain))
        );
        if (match && item.ok) {
          if (match.status === 'captcha') match.status = 'submitted';
          if (!String(match.note || '').includes('Email подтверждён')) {
            match.note = ((match.note ? match.note + ' · ' : '') + 'Email подтверждён автоматически').slice(0, 300);
          }
          match.at = now;
        }
      }
      const okCount = res.approved.filter(a => a.ok).length;
      if (!silent || okCount > 0) {
        state.history.unshift({
          number: state.cyclesDone,
          startedAt: now,
          finishedAt: Date.now(),
          status: 'ok',
          summary: okCount > 0
            ? `📧 Автоподтверждение почты: подтверждено ${okCount} ссылок (${res.approved.filter(a => a.ok).map(a => a.domain).join(', ')}).`
            : `📧 Почта проверена (писем подтверждения: ${res.scanned}, новых ссылок для клика нет).`,
          live: [], submitted: [], captcha: [], failed: [],
        });
      }
      if (okCount > 0) {
        sendNotice(`📧 Автоподтверждение почты (${okCount}):\n` + res.approved.filter(a => a.ok).map(a => `• ${a.domain} — ${a.subject}`).join('\n'));
      }
      return { ok: true, scanned: res.scanned, approved: res.approved, errors: res.errors, state: snapshot() };
    } catch (err) {
      return { ok: false, error: err?.message || String(err), state: snapshot() };
    } finally {
      state.approvingMail = false;
      save();
    }
  }

  async function getLatestMail(domainQuery = '') {
    const imapCfg = getImapConfig?.();
    if (!imapCfg) {
      return { ok: false, configured: false, error: 'Email (IMAP) not configured', messages: [] };
    }
    try {
      const messages = await fetchRecentConfirmationMails(imapCfg, {
        limit: 25,
        maxAgeHours: 24,
        domainFilter: domainQuery,
      });
      return { ok: true, configured: true, messages: messages.slice(0, 5) };
    } catch (err) {
      return { ok: false, configured: true, error: err?.message || String(err), messages: [] };
    }
  }

  function triageCaptchaQueue() {
    let movedToFailed = 0;
    let requeuedForReg = 0;
    const remaining = [];
    const existingQueue = new Set(state.priorityQueue.map(domainOfUrl));

    for (const item of state.processedDomains) {
      if (item.status !== 'captcha') {
        remaining.push(item);
        continue;
      }
      const note = String(item.note || '');
      const hasRealCaptcha = REAL_CAPTCHA_RE.test(note);
      if (PAID_NOTE_RE.test(note) && !hasRealCaptcha) {
        item.status = 'failed';
        item.at = Date.now();
        remaining.push(item);
        movedToFailed++;
        continue;
      }
      if (REG_ONLY_NOTE_RE.test(note) && !hasRealCaptcha) {
        const url = item.url || ('https://' + item.domain);
        if (item.domain && !existingQueue.has(item.domain)) {
          state.priorityQueue.unshift(url);
          existingQueue.add(item.domain);
        }
        requeuedForReg++;
        continue;
      }
      remaining.push(item);
    }

    state.processedDomains = remaining;
    if (movedToFailed || requeuedForReg) {
      state.history.unshift({
        number: state.cyclesDone,
        startedAt: Date.now(),
        finishedAt: Date.now(),
        status: 'ok',
        summary: `🧹 Разбор CAPTCHA: платные → Пропуск (${movedToFailed}), регистрация/email → обратно в очередь (${requeuedForReg}).`,
        live: [], submitted: [], captcha: [], failed: [],
      });
      save();
    }
    return { movedToFailed, requeuedForReg, state: snapshot() };
  }

  function seedDirectories() {
    const seen = new Set([
      ...state.priorityQueue.map(domainOfUrl),
      ...state.processedDomains.map(d => d.domain),
    ]);
    let added = 0;
    for (const url of SEED_GERMAN_DIRECTORIES) {
      const dom = domainOfUrl(url);
      if (!dom || seen.has(dom)) continue;
      state.priorityQueue.push(url);
      seen.add(dom);
      added++;
    }
    save();
    return { added, state: snapshot() };
  }

  let nextMailTickAt = 0;
  let nextVerifyTickAt = 0;

  async function openChrome() {
    await ensurePersistentChrome(chromeProfileDir);
    return snapshotWithChrome();
  }

  function tick(now = Date.now()) {
    const imapCfg = getImapConfig?.();
    if (imapCfg && !state.approvingMail && now >= nextMailTickAt) {
      nextMailTickAt = now + 15 * 60_000;
      void approvePendingEmails({ silent: true }).catch(() => {});
    }
    const hasCheckable = state.processedDomains.some(d => (d.status === 'submitted' || d.status === 'live') && d.url);
    if (hasCheckable && !state.verifyingLive && now >= nextVerifyTickAt) {
      nextVerifyTickAt = now + 12 * 3600_000;
      void verifyLiveLinks().catch(() => {});
    }
  }

  if (shouldAutoResume) {
    setTimeout(() => {
      try { start(); } catch {}
    }, 5000).unref();
  }

  return {
    snapshot,
    snapshotWithChrome,
    saveConfig,
    start,
    stop,
    clearHistory,
    enqueueUrls,
    removeQueuedUrl,
    updateDomain,
    unblacklistDomain,
    requeueCaptchaBatch,
    triageCaptchaQueue,
    approvePendingEmails,
    getLatestMail,
    seedDirectories,
    verifyLiveLinks,
    openChrome,
    tick,
    closeChromeTab,
    closeAllChromeTabs,
    exportCsv,
    defaultGoal: DEFAULT_GOAL,
  };
}
