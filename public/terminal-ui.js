const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const I18N = {
  uk: {
    splashSub: 'Командний центр управління бізнесом',
    skipToContent: 'До вмісту',
    brandSub: 'Термінал управління',
    activeProfile: 'Активний бізнес',
    quickSearch: '🔍 Швидкий пошук…',
    sections: 'Розділи',
    navAreas: 'Напрями та задачі',
    navManagement: 'Управління',
    grpSales: 'Продажі та клієнти',
    grpFinance: 'Фінанси та ресурси',
    grpGrowth: 'Проєкти, маркетинг і стратегія',
    heroReport: 'Звіт керівника (PDF)',
    btnCrm: 'CRM та угоди',
    btnProposals: 'Інтерактивні КП',
    btnClients: 'Клієнти 360° і Портал',
    btnForms: 'Форми захоплення лідів',
    btnBookings: 'Бронювання зустрічей',
    btnMeetings: 'Нотатки зустрічей',
    btnContracts: 'Договори та подовження',
    btnTickets: 'Підтримка та SLA-тікети',
    btnSurveys: 'NPS та відгуки клієнтів',
    btnCompetitors: 'Конкуренти (Battlecards)',
    btnCampaigns: 'Маркетинг і UTM-посилання',
    btnFinance: 'Фінанси та інвойси',
    btnCatalog: 'Каталог і MRR-ретейнери',
    btnInventory: 'Склад і залишки',
    btnVendors: 'Постачальники і SaaS',
    btnAnalytics: 'Аналітика та прогноз',
    btnTime: 'Трекер часу',
    btnProjects: 'Проєкти та етапи',
    btnRules: 'Правила автоматизації',
    btnWiki: 'База знань (SOP)',
    btnTeam: 'Команда та ролі',
    btnProcesses: 'Бізнес-процеси',
    btnGoals: 'Цілі та KPI',
    btnOkrs: 'OKR та стратегія',
    btnBrief: 'Операційне зведення',
    btnAiChat: 'Чат з ІІ-радником',
    navSystem: 'Система та інтеграції',
    btnBusiness: 'Профіль бізнесу',
    btnSettings: 'Інтеграції та ІІ-ключі',
    btnWebhooks: 'Вебхуки (Zapier/n8n)',
    btnHealth: 'Діагностика та витрати',
    btnBackup: 'Бекап бізнесу (JSON)',
    btnDemo: 'Завантажити демо-дані',
    workspaceLabel: 'Робоча область',
    pageHint: 'Дедлайни, чернетки, угоди та автоматизовані задачі',
    btnSeo: 'Google метрики',
    btnSeoAudit: 'HTML аудит',
    btnOutreach: 'Аутріч',
    btnNewTask: 'Нова задача',
    prefTheme: 'Тема',
    prefLang: 'Мова',
    lsPipeline: 'Воронка CRM',
    lsOpenDeals: 'Угоди',
    lsAttention: 'До уваги',
    lsProcesses: 'Процеси',
    lsProfit: 'Чистий прибуток',
    lsAi: 'ІІ-провайдер',
    lsAskAi: 'Запитати ІІ',
    heroCrm: 'Воронка CRM',
    heroFinance: 'Фінанси',
    heroBrief: 'Зведення дня',
    heroGoals: 'Цілі та KPI',
    factTasks: 'Всього задач',
    factDone: 'Виконано',
    factWon: 'Виграні угоди',
    factStale: 'Застряглі (7+ дн)',
    factGoals: 'Цілі та KPI',
    taskQueue: 'Черга задач',
    online: 'Планувальник онлайн',
    offline: 'Немає звʼязку',
    setupProfile: 'Налаштувати профіль',
    noAiKey: 'Локальний режим',
    cmdPlaceholder: 'Перейти в розділ або виконати дію…',
    refreshed: 'Телеметрію оновлено',
  },
  en: {
    splashSub: 'Business Command Center',
    skipToContent: 'Skip to content',
    brandSub: 'Management Terminal',
    activeProfile: 'Active Business',
    quickSearch: '🔍 Quick search…',
    sections: 'Sections',
    navAreas: 'Areas & Tasks',
    navManagement: 'Management',
    grpSales: 'Sales & Clients',
    grpFinance: 'Finance & Resources',
    grpGrowth: 'Projects, Growth & Strategy',
    heroReport: 'Board Report (PDF)',
    btnCrm: 'CRM & Deals',
    btnProposals: 'Interactive Proposals',
    btnClients: 'Clients 360° & Portal',
    btnForms: 'Lead Capture Forms',
    btnBookings: 'Meeting Bookings',
    btnMeetings: 'Meeting Notes & Actions',
    btnContracts: 'Contracts & Renewals',
    btnTickets: 'Helpdesk & SLA Tickets',
    btnSurveys: 'NPS & Client Feedback',
    btnCompetitors: 'Competitor Battlecards',
    btnCampaigns: 'Campaigns & UTM Links',
    btnFinance: 'Finance & Invoices',
    btnCatalog: 'Catalog & MRR Retainers',
    btnInventory: 'Inventory & Stock',
    btnVendors: 'Vendors & SaaS Bills',
    btnAnalytics: 'Analytics & Forecast',
    btnTime: 'Time Tracker',
    btnProjects: 'Projects & Milestones',
    btnRules: 'Automation Rules',
    btnWiki: 'Knowledge Base (SOP)',
    btnTeam: 'Team & Roles',
    btnProcesses: 'Business Processes',
    btnGoals: 'Goals & KPIs',
    btnOkrs: 'OKRs & Strategy',
    btnBrief: 'Operations Brief',
    btnAiChat: 'AI Advisor Chat',
    navSystem: 'System & Integrations',
    btnBusiness: 'Business Profile',
    btnSettings: 'Integrations & AI Keys',
    btnWebhooks: 'Webhooks (Zapier/n8n)',
    btnHealth: 'Diagnostics & Usage',
    btnBackup: 'Full Backup (JSON)',
    btnDemo: 'Load Demo Data',
    workspaceLabel: 'Workspace',
    pageHint: 'Deadlines, drafts, deals, and automated workflows',
    btnSeo: 'Google Metrics',
    btnSeoAudit: 'HTML Audit',
    btnOutreach: 'Outreach',
    btnNewTask: 'New Task',
    prefTheme: 'Theme',
    prefLang: 'Language',
    lsPipeline: 'CRM Pipeline',
    lsOpenDeals: 'Open Deals',
    lsAttention: 'Attention',
    lsProcesses: 'Processes',
    lsProfit: 'Net Profit',
    lsAi: 'AI Provider',
    lsAskAi: 'Ask AI',
    heroCrm: 'CRM Pipeline',
    heroFinance: 'Finance',
    heroBrief: 'Daily Brief',
    heroGoals: 'Goals & KPIs',
    factTasks: 'Total Tasks',
    factDone: 'Completed',
    factWon: 'Deals Won',
    factStale: 'Stale Deals (7d+)',
    factGoals: 'Tracked Goals',
    taskQueue: 'Task Queue',
    online: 'Scheduler Online',
    offline: 'Scheduler Offline',
    setupProfile: 'Set up profile',
    noAiKey: 'Local advisor',
    cmdPlaceholder: 'Jump to section or run an action…',
    refreshed: 'Telemetry refreshed',
  },
  ru: {
    splashSub: 'Командный центр управления бизнесом',
    skipToContent: 'К содержимому',
    brandSub: 'Терминал управления',
    activeProfile: 'Активный бизнес',
    quickSearch: '🔍 Быстрый поиск…',
    sections: 'Разделы',
    navAreas: 'Направления и задачи',
    navManagement: 'Управление',
    grpSales: 'Продажи и клиенты',
    grpFinance: 'Финансы и ресурсы',
    grpGrowth: 'Проекты, маркетинг и стратегия',
    heroReport: 'Отчёт руководителя (PDF)',
    btnCrm: 'CRM и сделки',
    btnProposals: 'Интерактивные КП',
    btnClients: 'Клиенты 360° и Портал',
    btnForms: 'Формы захвата лидов',
    btnBookings: 'Бронирование встреч',
    btnMeetings: 'Заметки встреч',
    btnContracts: 'Договоры и продления',
    btnTickets: 'Поддержка и SLA-тикеты',
    btnSurveys: 'NPS и отзывы клиентов',
    btnCompetitors: 'Конкуренты (Battlecards)',
    btnCampaigns: 'Маркетинг и UTM-ссылки',
    btnFinance: 'Финансы и инвойсы',
    btnCatalog: 'Каталог и MRR-ретейнеры',
    btnInventory: 'Склад и остатки',
    btnVendors: 'Поставщики и SaaS',
    btnAnalytics: 'Аналитика и прогноз',
    btnTime: 'Трекер времени',
    btnProjects: 'Проекты и этапы',
    btnRules: 'Правила автоматизации',
    btnWiki: 'База знаний (SOP)',
    btnTeam: 'Команда и роли',
    btnProcesses: 'Бизнес-процессы',
    btnGoals: 'Цели и KPI',
    btnOkrs: 'OKR и стратегия',
    btnBrief: 'Операционная сводка',
    btnAiChat: 'Чат с ИИ-советником',
    navSystem: 'Система и интеграции',
    btnBusiness: 'Профиль бизнеса',
    btnSettings: 'Интеграции и ИИ-ключи',
    btnWebhooks: 'Вебхуки (Zapier/n8n)',
    btnHealth: 'Диагностика и расходы',
    btnBackup: 'Бэкап бизнеса (JSON)',
    btnDemo: 'Загрузить демо-данные',
    workspaceLabel: 'Рабочая область',
    pageHint: 'Дедлайны, черновики, сделки и автоматизация',
    btnSeo: 'Google метрики',
    btnSeoAudit: 'HTML аудит',
    btnOutreach: 'Аутрич',
    btnNewTask: 'Новая задача',
    prefTheme: 'Тема',
    prefLang: 'Язык',
    lsPipeline: 'Воронка CRM',
    lsOpenDeals: 'Сделки',
    lsAttention: 'К вниманию',
    lsProcesses: 'Процессы',
    lsProfit: 'Чистая прибыль',
    lsAi: 'ИИ-провайдер',
    lsAskAi: 'Спросить ИИ',
    heroCrm: 'Воронка CRM',
    heroFinance: 'Финансы',
    heroBrief: 'Сводка дня',
    heroGoals: 'Цели и KPI',
    factTasks: 'Всего задач',
    factDone: 'Выполнено',
    factWon: 'Выиграно сделок',
    factStale: 'Застрявшие (7+ дн)',
    factGoals: 'Цели и KPI',
    taskQueue: 'Очередь задач',
    online: 'Планировщик онлайн',
    offline: 'Нет связи',
    setupProfile: 'Настроить профиль',
    noAiKey: 'Локальный режим',
    cmdPlaceholder: 'Перейти в раздел или выполнить действие…',
    refreshed: 'Телеметрия обновлена',
  },
};

I18N.de = { ...I18N.en,
  splashSub: 'Steuerzentrale für Ihr Unternehmen',
  skipToContent: 'Zum Inhalt',
  brandSub: 'Management-Terminal',
  activeProfile: 'Aktives Unternehmen',
  sections: 'Bereiche',
  navAreas: 'Bereiche & Aufgaben',
  navManagement: 'Verwaltung',
  workspaceLabel: 'Arbeitsbereich',
  pageHint: 'Fristen, Entwürfe, Deals und automatisierte Abläufe',
  prefTheme: 'Design',
  prefLang: 'Sprache',
  lsPipeline: 'CRM-Pipeline',
  lsOpenDeals: 'Offene Deals',
  lsAttention: 'Achtung',
  lsProcesses: 'Prozesse',
  lsProfit: 'Reingewinn',
  lsAi: 'KI-Anbieter',
  lsAskAi: 'KI fragen',
  heroCrm: 'CRM-Pipeline',
  heroFinance: 'Finanzen',
  heroBrief: 'Tagesübersicht',
  heroGoals: 'Ziele & KPIs',
  heroReport: 'Management-Bericht (PDF)',
  factTasks: 'Aufgaben gesamt',
  factDone: 'Erledigt',
  factWon: 'Gewonnene Deals',
  factStale: 'Hängende Deals (7+ T.)',
  factGoals: 'Verfolgte Ziele',
  taskQueue: 'Aufgabenliste',
  online: 'Planer online',
  offline: 'Planer offline',
  setupProfile: 'Profil einrichten',
  noAiKey: 'Lokaler Modus',
  refreshed: 'Daten aktualisiert',
};

let toastTimer;
export function showToast(msg) {
  const el = $('#toast');
  if (!el || !msg) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
}
window.showToast = showToast;

/* 1. Splash screen (once per session) */
const splash = $('#aa-splash');
if (splash) {
  const hideSplash = () => splash.classList.add('hidden');
  if (sessionStorage.getItem('biz_splash_done')) {
    hideSplash();
  } else {
    sessionStorage.setItem('biz_splash_done', '1');
    splash.addEventListener('click', hideSplash);
    setTimeout(hideSplash, 520);
  }
}

/* 2. Theme switcher */
const themeSelect = $('#theme-select');
const themeQuick = $('#btn-theme-quick');
function applyTheme(mode) {
  const valid = ['dark', 'light', 'system'].includes(mode) ? mode : 'dark';
  localStorage.setItem('biz_theme', valid);
  if (valid === 'system') {
    document.documentElement.removeAttribute('data-theme');
  } else {
    document.documentElement.setAttribute('data-theme', valid);
  }
  if (themeSelect) themeSelect.value = valid;
  const isDark = valid === 'dark' || (valid === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  if (themeQuick) themeQuick.textContent = isDark ? '☀️' : '🌙';
}
applyTheme(localStorage.getItem('biz_theme') || 'dark');
themeSelect?.addEventListener('change', () => applyTheme(themeSelect.value));
themeQuick?.addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme');
  const next = cur === 'light' ? 'dark' : 'light';
  applyTheme(next);
});

/* 3. Language switcher (UK / EN / RU) */
const langSelect = $('#lang-select');
function t(key) {
  const lang = window.BIZ_LANG || 'ru';
  return window.bizNavT?.(key) ?? I18N[lang]?.[key] ?? I18N.en[key] ?? key;
}
function applyLang(lang) {
  const valid = ['uk', 'en', 'ru', 'de'].includes(lang) ? lang : 'ru';
  window.BIZ_LANG = valid;
  document.documentElement.lang = valid;
  localStorage.setItem('biz_lang', valid);
  if (langSelect) langSelect.value = valid;
  for (const el of $$('[data-i18n]')) {
    const key = el.dataset.i18n;
    if (I18N[valid]?.[key]) el.textContent = I18N[valid][key];
  }
  const cmdInput = $('#cmd-input');
  if (cmdInput) cmdInput.placeholder = t('cmdPlaceholder');
  window.dispatchEvent(new CustomEvent('biz:lang', { detail: { lang: valid } }));
}
applyLang(localStorage.getItem('biz_lang') || 'ru');
langSelect?.addEventListener('change', () => applyLang(langSelect.value));

/* 4. Sidebar collapse & mobile nav & prefs drawer */
const railBtn = $('#btn-rail-collapse');
function setRailCollapsed(collapsed) {
  document.body.classList.toggle('rail-collapsed', collapsed);
  localStorage.setItem('biz_rail', collapsed ? '1' : '0');
  if (railBtn) railBtn.textContent = collapsed ? '⇥' : '⇤';
}
if (localStorage.getItem('biz_rail') === '1') setRailCollapsed(true);
railBtn?.addEventListener('click', () => setRailCollapsed(!document.body.classList.contains('rail-collapsed')));

const navToggle = $('#nav-toggle');
const sidebar = $('.sidebar');
navToggle?.addEventListener('click', () => {
  const open = sidebar.classList.toggle('nav-open');
  navToggle.setAttribute('aria-expanded', String(open));
});

const prefsToggle = $('#btn-prefs-toggle');
const prefsDrawer = $('#prefs-drawer');
prefsToggle?.addEventListener('click', () => {
  const open = prefsDrawer.hidden;
  prefsDrawer.hidden = !open;
  prefsToggle.setAttribute('aria-expanded', String(open));
});

/* 5. Quick triggers */
$('#profile-pill-box')?.addEventListener('click', () => $('#open-business')?.click());
$('#profile-pill-box')?.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#open-business')?.click(); }
});
for (const btn of $$('[data-trigger]')) {
  btn.addEventListener('click', () => $(btn.dataset.trigger)?.click());
}

/* 6. Live Telemetry Strip & Hero Card */
function formatMoneyMap(map, fallbackCurrency = 'USD') {
  const entries = Object.entries(map || {});
  if (!entries.length) {
    try {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: fallbackCurrency, maximumFractionDigits: 0 }).format(0);
    } catch {
      return '0 ' + fallbackCurrency;
    }
  }
  return entries.map(([cur, val]) => {
    try {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(val);
    } catch {
      return `${Math.round(val).toLocaleString('en-US')} ${cur}`;
    }
  }).join(' · ');
}

export async function refreshTelemetry(notify = false) {
  const badge = $('#mode-badge');
  try {
    const res = await fetch('/api/telemetry');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();

    if (badge) {
      badge.dataset.state = 'online';
      badge.textContent = t('online');
    }

    const company = data.business?.company?.trim();
    const industry = data.business?.industry?.trim();
    const currency = data.business?.currency?.trim() || 'USD';
    const pipeText = formatMoneyMap(data.deals?.pipelineByCurrency, currency);

    const sideComp = $('#sidebar-company-label');
    if (sideComp) sideComp.textContent = company || t('setupProfile');

    const heroInd = $('#hero-industry');
    if (heroInd) heroInd.textContent = [company, industry].filter(Boolean).join(' · ') || 'BUSINESS COMMAND CENTER';
    const heroPipe = $('#hero-pipeline-val');
    if (heroPipe) heroPipe.textContent = pipeText;

    $('#hero-tasks-total').textContent = String(data.tasks?.total ?? 0);
    $('#hero-tasks-done').textContent = String(data.tasks?.done ?? 0);
    $('#hero-deals-won').textContent = String(data.deals?.won ?? 0);
    const staleEl = $('#hero-deals-stale');
    staleEl.textContent = String(data.deals?.stale ?? 0);
    staleEl.className = (data.deals?.stale ?? 0) > 0 ? 'down' : '';
    $('#hero-goals-total').textContent = String(data.goals?.total ?? 0);

    $('#ls-pipeline').textContent = pipeText;
    $('#ls-deals').textContent = String(data.deals?.open ?? 0);
    const attEl = $('#ls-attention');
    attEl.textContent = String(data.tasks?.attention ?? 0);
    attEl.className = (data.tasks?.attention ?? 0) > 0 ? 'warn' : 'up';
    $('#ls-processes').textContent = String(data.processes?.active ?? 0);

    const profitEl = $('#ls-profit');
    if (profitEl) {
      const finCur = data.finance?.byCurrency || {};
      const entries = Object.entries(finCur);
      const netMap = Object.fromEntries(entries.map(([c, b]) => [c, b.net]));
      profitEl.textContent = formatMoneyMap(netMap, currency);
      const firstNet = entries[0]?.[1]?.net ?? 0;
      profitEl.className = firstNet > 0 ? 'up' : (firstNet < 0 ? 'down' : '');
    }

    const allAi = data.aiProviders || [];
    const prefs = data.aiPreferences || {};
    if (prefs.defaultProvider) {
      const chosen = allAi.find(p => p.id === prefs.defaultProvider);
      const shortName = chosen ? chosen.label.replace(' (подписка CLI)', ' (CLI)') : prefs.defaultProvider;
      const modelSuffix = prefs.model ? ` · ${prefs.model}` : '';
      const lock = prefs.strict ? '🔒 ' : '';
      $('#ls-ai').textContent = chosen?.configured ? `${lock}${shortName}${modelSuffix}` : `${shortName} (${t('noAiKey')})`;
    } else {
      const readyAi = allAi.filter(p => p.configured);
      const cliNames = readyAi.filter(p => p.kind === 'cli').map(p => p.id.replace('-cli', '')).map(s => s[0].toUpperCase() + s.slice(1));
      const apiNames = readyAi.filter(p => p.kind !== 'cli').map(p => p.label.replace(/\s*\(API\)$/, ''));
      const aiParts = [];
      if (cliNames.length) aiParts.push(`${cliNames.join(' · ')} (CLI)`);
      if (apiNames.length) aiParts.push(apiNames.join(', '));
      $('#ls-ai').textContent = aiParts.length ? aiParts.join(' + ') : t('noAiKey');
    }

    if (notify) showToast(t('refreshed'));
  } catch {
    if (badge) {
      badge.dataset.state = 'offline';
      badge.textContent = t('offline');
    }
  }
}
window.refreshTelemetry = refreshTelemetry;

$('#btn-strip-refresh')?.addEventListener('click', () => refreshTelemetry(true));
window.addEventListener('business-os:refresh', () => refreshTelemetry(false));
refreshTelemetry(false);
setInterval(() => refreshTelemetry(false), 15000);
for (const dlg of $$('dialog.modal')) {
  dlg.addEventListener('close', () => refreshTelemetry(false));
}

/* 7. Command Palette (Ctrl+K) */
const cmdDialog = $('#cmd-palette');
const cmdInput = $('#cmd-input');
const cmdList = $('#cmd-list');
let cmdActive = 0;

function getCommands() {
  const items = [
    { label: '＋ ' + t('btnNewTask'), hint: 'action', run: () => $('#add')?.click() },
    { label: t('overviewTitle'), hint: 'home', run: () => $('#nav-overview')?.click() },
    { label: t('navHome'), hint: 'tasks', run: () => window.bizGoHome?.('') },
    { label: '🚀 ' + t('btnPromo'), hint: 'seo', run: () => $('#open-promo')?.click() },
    { label: '🔑 ' + t('btnKeywords'), hint: 'seo', run: () => $('#open-keywords')?.click() },
    { label: '📅 ' + t('btnContentPlan'), hint: 'seo', run: () => $('#open-content-plan')?.click() },
    { label: '💼 ' + t('btnCrm'), hint: 'modal', run: () => $('#open-crm')?.click() },
    { label: '📄 ' + t('btnProposals'), hint: 'modal', run: () => $('#open-proposals')?.click() },
    { label: '👥 ' + t('btnClients'), hint: 'modal', run: () => $('#open-clients')?.click() },
    { label: '📝 ' + t('btnForms'), hint: 'modal', run: () => $('#open-forms')?.click() },
    { label: '📅 ' + t('btnBookings'), hint: 'modal', run: () => $('#open-bookings')?.click() },
    { label: '🎙️ ' + t('btnMeetings'), hint: 'modal', run: () => $('#open-meetings')?.click() },
    { label: '📜 ' + t('btnContracts'), hint: 'legal', run: () => $('#open-contracts')?.click() },
    { label: '🎫 ' + t('btnTickets'), hint: 'modal', run: () => $('#open-tickets')?.click() },
    { label: '⭐ ' + t('btnSurveys'), hint: 'modal', run: () => $('#open-surveys')?.click() },
    { label: '⚔️ ' + t('btnCompetitors'), hint: 'strategy', run: () => $('#open-competitors')?.click() },
    { label: '📣 ' + t('btnCampaigns'), hint: 'marketing', run: () => $('#open-campaigns')?.click() },
    { label: '🧭 ' + t('btnOkrs'), hint: 'strategy', run: () => $('#open-okrs')?.click() },
    { label: '💰 ' + t('btnFinance'), hint: 'modal', run: () => $('#open-finance')?.click() },
    { label: '📦 ' + t('btnCatalog'), hint: 'modal', run: () => $('#open-catalog')?.click() },
    { label: '🏷️ ' + t('btnInventory'), hint: 'modal', run: () => $('#open-inventory')?.click() },
    { label: '🧾 ' + t('btnVendors'), hint: 'modal', run: () => $('#open-vendors')?.click() },
    { label: '📈 ' + t('btnAnalytics'), hint: 'modal', run: () => $('#open-analytics')?.click() },
    { label: '⏱️ ' + t('btnTime'), hint: 'modal', run: () => $('#open-time')?.click() },
    { label: '🗂️ ' + t('btnProjects'), hint: 'modal', run: () => $('#open-projects')?.click() },
    { label: '🔌 ' + t('btnWebhooks'), hint: 'integrations', run: () => $('#open-webhooks')?.click() },
    { label: '🤖 ' + t('btnRules'), hint: 'modal', run: () => $('#open-rules')?.click() },
    { label: '📚 ' + t('btnWiki'), hint: 'modal', run: () => $('#open-wiki')?.click() },
    { label: '🧑‍🤝‍🧑 ' + t('btnTeam'), hint: 'modal', run: () => $('#open-team')?.click() },
    { label: '🔔 Live Notifications', hint: 'alerts', run: () => $('#btn-notifications')?.click() },
    { label: '🖨️ ' + t('heroReport'), hint: 'report', run: () => window.open('/api/report/executive', '_blank', 'noopener') },
    { label: '💾 ' + t('btnBackup'), hint: 'export', run: () => { location.href = '/api/backup/export'; } },
    { label: '⚡ ' + t('btnProcesses'), hint: 'modal', run: () => $('#open-processes')?.click() },
    { label: '🎯 ' + t('btnGoals'), hint: 'modal', run: () => $('#open-goals')?.click() },
    { label: '📋 ' + t('btnBrief'), hint: 'modal', run: () => $('#open-brief')?.click() },
    { label: '💬 ' + t('btnAiChat'), hint: 'chat', run: () => window.openBusinessChat?.() },
    { label: '🏢 ' + t('btnBusiness'), hint: 'settings', run: () => $('#open-business')?.click() },
    { label: '🔑 ' + t('btnSettings'), hint: 'settings', run: () => $('#open-settings')?.click() },
    { label: '💚 ' + t('btnHealth'), hint: 'system', run: () => $('#open-health')?.click() },
    { label: '📊 ' + t('btnSeo'), hint: 'seo', run: () => $('#open-seo')?.click() },
    { label: '🔎 ' + t('btnSeoAudit'), hint: 'seo', run: () => $('#open-seo-audit')?.click() },
    { label: '🔗 ' + t('btnOutreach'), hint: 'seo', run: () => $('#open-outreach')?.click() },
    { label: '🌓 Toggle Dark / Light Theme', hint: 'theme', run: () => themeQuick?.click() },
    { label: '↻ Refresh Telemetry', hint: 'sync', run: () => refreshTelemetry(true) },
  ];
  for (const btn of $$('#areas button')) {
    items.push({
      label: '📂 ' + btn.textContent.trim(),
      hint: 'area',
      run: () => btn.click(),
    });
  }
  return items;
}

let liveSearchItems = [];
let searchSeq = 0;

function renderCommands() {
  const q = (cmdInput?.value || '').trim().toLowerCase();
  const baseFiltered = getCommands().filter(item =>
    !q || item.label.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q)
  );
  const combined = [...baseFiltered, ...(q.length >= 2 ? liveSearchItems : [])];
  if (cmdActive >= combined.length) cmdActive = Math.max(0, combined.length - 1);
  cmdList.replaceChildren();
  combined.forEach((item, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cmd-item' + (idx === cmdActive ? ' active' : '');
    btn.innerHTML = `<span></span><small></small>`;
    btn.firstChild.textContent = item.label;
    btn.lastChild.textContent = item.hint;
    btn.addEventListener('click', () => {
      cmdDialog.close();
      item.run();
    });
    cmdList.append(btn);
  });
}

async function fetchLiveSearch(q) {
  const seq = ++searchSeq;
  if (q.length < 2) { liveSearchItems = []; renderCommands(); return; }
  try {
    const res = await fetch('/api/search?q=' + encodeURIComponent(q));
    if (!res.ok || seq !== searchSeq) return;
    const data = await res.json();
    liveSearchItems = (data.results || []).map(r => ({
      label: `${r.icon} ${r.label}`,
      hint: r.hint,
      run: () => $(r.target)?.click(),
    }));
    renderCommands();
  } catch {}
}

function openCmdPalette() {
  if (!cmdDialog) return;
  cmdInput.value = '';
  liveSearchItems = [];
  cmdActive = 0;
  renderCommands();
  cmdDialog.showModal();
  cmdInput.focus();
}

$('#btn-cmd-open')?.addEventListener('click', openCmdPalette);
cmdInput?.addEventListener('input', () => {
  cmdActive = 0;
  renderCommands();
  void fetchLiveSearch(cmdInput.value.trim());
});
cmdInput?.addEventListener('keydown', e => {
  const buttons = $$('#cmd-list .cmd-item');
  if (!buttons.length) return;
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    cmdActive = (cmdActive + 1) % buttons.length;
    renderCommands();
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    cmdActive = (cmdActive - 1 + buttons.length) % buttons.length;
    renderCommands();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    buttons[cmdActive]?.click();
  }
});
cmdDialog?.addEventListener('click', e => {
  if (e.target === cmdDialog) cmdDialog.close();
});

document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (cmdDialog?.open) cmdDialog.close();
    else openCmdPalette();
  }
});

/* 8. Unified Live Notification Center */
const notifBtn = $('#btn-notifications');
const notifBadge = $('#notif-badge');
const notifDialog = $('#notifications-dialog');
const notifList = $('#notifications-list');

async function refreshNotifications(renderModal = false) {
  try {
    const res = await fetch('/api/notifications');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (notifBadge) {
      notifBadge.hidden = !data.count;
      notifBadge.textContent = data.count > 99 ? '99+' : String(data.count);
    }
    if (renderModal && notifList) {
      notifList.replaceChildren();
      if (!data.items.length) {
        const p = document.createElement('p');
        p.className = 'muted';
        p.textContent = t('notificationEmpty');
        notifList.append(p);
        return;
      }
      for (const item of data.items) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'fin-row notif-item notif-' + (item.kind || 'info');
        row.style.width = '100%';
        row.style.textAlign = 'left';
        row.style.cursor = 'pointer';
        row.innerHTML = `<div><strong></strong><div class="fin-sub"></div></div><small class="muted"></small>`;
        row.querySelector('strong').textContent = `${item.icon} ${item.title}`;
        row.querySelector('.fin-sub').textContent = item.detail || '';
        row.querySelector('small').textContent = item.at ? new Date(item.at).toLocaleDateString() : '';
        row.onclick = () => {
          notifDialog.close();
          if (item.outreachAction) window.dispatchEvent(new CustomEvent('outreach:attention', { detail: item.outreachAction }));
          else if (item.target) $(item.target)?.click();
        };
        notifList.append(row);
      }
    }
  } catch {
    if (renderModal && notifList) {
      const message = document.createElement('p');
      message.setAttribute('role', 'status');
      message.textContent = t('notificationError');
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = t('retry');
      retry.onclick = () => void refreshNotifications(true);
      notifList.replaceChildren(message, retry);
    }
  }
}

notifBtn?.addEventListener('click', () => {
  notifDialog?.showModal();
  void refreshNotifications(true);
});
$('#close-notifications')?.addEventListener('click', () => notifDialog?.close());
window.addEventListener('business-os:refresh', () => void refreshNotifications(false));
refreshNotifications(false);
setInterval(() => void refreshNotifications(notifDialog?.open), 20000);

/* 9. 1-Click Demo Workspace Seeder */
$('#btn-seed-demo')?.addEventListener('click', async () => {
  try {
    const res = await fetch('/api/demo/seed', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Seed failed');
    showToast(data.seeded?.length ? `Demo loaded: ${data.seeded.join(', ')}` : 'Workspace already has data!');
    refreshTelemetry(false);
    void refreshNotifications(false);
  } catch (err) {
    showToast(err.message);
  }
});

/* 10. Power-User Keyboard Shortcuts (Linear / Superhuman inspired) */
document.addEventListener('keydown', e => {
  if (!e.altKey || e.ctrlKey || e.metaKey) return;
  const tag = (document.activeElement?.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
  const k = e.key.toLowerCase();
  const map = { n: '#add', c: '#open-crm', f: '#open-finance', a: '#open-analytics', t: '#open-time', p: '#open-projects' };
  if (map[k]) {
    e.preventDefault();
    $(map[k])?.click();
  }
});
window.addEventListener('biz:lang', () => refreshTelemetry(false));
