/* App shell: sections open as pages (not pop-up windows), hash routing, recent sections,
   remembered menu groups and RU / UK / EN labels for navigation & page titles. */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const lang = () => (['ru', 'uk', 'en', 'de'].includes(window.BIZ_LANG) ? window.BIZ_LANG : 'ru');

// [ru, uk, en, de]
const NAV = {
  overviewTitle: ['Обзор', 'Огляд', 'Overview', 'Übersicht'],
  overviewNav: ['Основные разделы', 'Основні розділи', 'Main sections', 'Hauptbereiche'],
  overviewAttention: ['Требует внимания', 'Потребує уваги', 'Needs attention', 'Braucht Aufmerksamkeit'],
  overviewAgenda: ['Ближайшие встречи', 'Найближчі зустрічі', 'Upcoming meetings', 'Anstehende Termine'],
  overviewConnections: ['Подключения', 'Підключення', 'Connections', 'Verbindungen'],
  overviewRefresh: ['Обновить', 'Оновити', 'Refresh', 'Aktualisieren'],
  invoiceFilter: ['Фильтр счетов', 'Фільтр рахунків', 'Invoice filter', 'Rechnungsfilter'],
  invoiceAll: ['Все счета', 'Усі рахунки', 'All invoices', 'Alle Rechnungen'],
  invoiceOverdue: ['Просроченные', 'Прострочені', 'Overdue', 'Überfällig'],
  invoiceNoOverdue: ['Просроченных счетов нет.', 'Прострочених рахунків немає.', 'No overdue invoices.', 'Keine überfälligen Rechnungen.'],
  dealNeedsAction: ['Требуют действия', 'Потребують дії', 'Need action', 'Handlungsbedarf'],
  shareLinkTitle: ['Ссылка для копирования', 'Посилання для копіювання', 'Link to copy', 'Link zum Kopieren'],
  shareLinkHint: ['Выделите ссылку и скопируйте её вручную.', 'Виділіть посилання та скопіюйте його вручну.', 'Select the link and copy it manually.', 'Wählen Sie den Link aus und kopieren Sie ihn manuell.'],
  seoConnect: ['Настроить Search Console', 'Налаштувати Search Console', 'Set up Search Console', 'Search Console einrichten'],
  seoMissing: ['Подключите Search Console, чтобы загрузить отчёт.', 'Підключіть Search Console, щоб завантажити звіт.', 'Connect Search Console to load a report.', 'Verbinden Sie Search Console, um einen Bericht zu laden.'],
  meetingTasksCreated: ['Создано задач:', 'Створено задач:', 'Tasks created:', 'Erstellte Aufgaben:'],
  teamCost: ['Ставка в час', 'Ставка за годину', 'Hourly rate', 'Stundensatz'],
  teamHours: ['Часов в неделю', 'Годин на тиждень', 'Hours per week', 'Stunden pro Woche'],
  teamCurrency: ['Валюта', 'Валюта', 'Currency', 'Währung'],
  okrValue: ['Текущее значение', 'Поточне значення', 'Current value', 'Aktueller Wert'],
  ticketStatus: ['Статус обращения', 'Статус звернення', 'Ticket status', 'Ticketstatus'],
  ticketReply: ['Текст ответа', 'Текст відповіді', 'Reply text', 'Antworttext'],
  ticketSaveReply: ['Записать ответ', 'Записати відповідь', 'Save reply', 'Antwort speichern'],
  stockQuantity: ['Остаток', 'Залишок', 'Quantity in stock', 'Lagerbestand'],
  stockReorder: ['Порог дозаказа', 'Поріг дозамовлення', 'Reorder threshold', 'Meldebestand'],
  stockCost: ['Себестоимость', 'Собівартість', 'Unit cost', 'Stückkosten'],
  stockPrice: ['Цена продажи', 'Ціна продажу', 'Sale price', 'Verkaufspreis'],
  monthlyCost: ['Расход в месяц', 'Витрата на місяць', 'Monthly cost', 'Monatskosten'],
  saveKeywordPosition: ['Сохранить позицию', 'Зберегти позицію', 'Save ranking', 'Position speichern'],
  copyCampaignLink: ['Копировать ссылку', 'Копіювати посилання', 'Copy link', 'Link kopieren'],
  campaignSpend: ['Расходы', 'Витрати', 'Spend', 'Ausgaben'],
  campaignRevenue: ['Выручка', 'Виручка', 'Revenue', 'Umsatz'],
  timeBillOpen: ['Черновик счёта по времени', 'Чернетка рахунка за часом', 'Draft invoice for time', 'Rechnungsentwurf für Zeit'],
  timeBillClient: ['Клиент для счёта', 'Клієнт для рахунка', 'Invoice client', 'Rechnungskunde'],
  timeBillCreate: ['Создать черновик счёта', 'Створити чернетку рахунка', 'Create draft invoice', 'Rechnungsentwurf erstellen'],
  timeBillEntries: ['Записей в счёте:', 'Записів у рахунку:', 'Entries on invoice:', 'Einträge auf der Rechnung:'],
  navHome: ['Задачи', 'Задачі', 'Tasks', 'Aufgaben'],
  businessSummary: ['Сводка бизнеса', 'Огляд бізнесу', 'Business overview', 'Geschäftsübersicht'],
  navRecent: ['Недавние', 'Нещодавні', 'Recent', 'Zuletzt geöffnet'],
  grpPromo: ['Продвижение', 'Просування', 'Promotion', 'Online-Marketing'],
  grpSales: ['Клиенты и продажи', 'Клієнти та продажі', 'Clients & sales', 'Kunden & Vertrieb'],
  grpFinance: ['Деньги', 'Гроші', 'Money', 'Finanzen'],
  grpTasks: ['Задачи по направлениям', 'Задачі за напрямами', 'Tasks by area', 'Aufgaben nach Bereich'],
  grpMore: ['Ещё', 'Ще', 'More', 'Mehr'],
  grpOperations: ['Управление', 'Управління', 'Operations', 'Organisation'],
  navSystem: ['Настройки', 'Налаштування', 'Settings', 'Einstellungen'],
  btnPromo: ['Сводка продвижения', 'Зведення просування', 'Promotion overview', 'Marketing-Übersicht'],
  btnKeywords: ['Позиции ключей', 'Позиції ключів', 'Keyword rankings', 'Keyword-Rankings'],
  btnAiVis: ['Видимость в ИИ', 'Видимість у ШІ', 'AI visibility', 'KI-Sichtbarkeit'],
  btnSerp: ['Конкуренты в выдаче', 'Конкуренти у видачі', 'Competitors in Google', 'Wettbewerber in Google'],
  btnContentPlan: ['Контент-план', 'Контент-план', 'Content plan', 'Redaktionsplan'],
  btnSeo: ['Search Console', 'Search Console', 'Search Console', 'Search Console'],
  btnSeoAudit: ['SEO-аудит страницы', 'SEO-аудит сторінки', 'Page SEO audit', 'SEO-Seitenaudit'],
  btnOutreach: ['Ссылки и аутрич', 'Посилання та аутріч', 'Links & outreach', 'Links & Outreach'],
  btnAutonomous: ['Авто-бэклинки', 'Авто-беклінки', 'Backlink automation', 'Backlink-Automatisierung'],
  btnGrowth: ['Автоматизация продвижения', 'Автоматизація просування', 'Growth automation', 'Marketing-Automatisierung'],
  btnCampaigns: ['Кампании и UTM', 'Кампанії та UTM', 'Campaigns & UTM', 'Kampagnen & UTM'],
  btnCompetitors: ['Конкуренты', 'Конкуренти', 'Competitors', 'Wettbewerber'],
  btnCrm: ['CRM и сделки', 'CRM та угоди', 'CRM & deals', 'CRM & Deals'],
  btnClients: ['Клиенты', 'Клієнти', 'Clients', 'Kunden'],
  btnProposals: ['Коммерческие предложения', 'Комерційні пропозиції', 'Proposals', 'Angebote'],
  btnContracts: ['Договоры', 'Договори', 'Contracts', 'Verträge'],
  btnForms: ['Формы заявок', 'Форми заявок', 'Lead forms', 'Anfrageformulare'],
  btnBookings: ['Запись на встречи', 'Запис на зустрічі', 'Bookings', 'Terminbuchungen'],
  btnTickets: ['Поддержка', 'Підтримка', 'Support tickets', 'Support'],
  btnSurveys: ['Отзывы и NPS', 'Відгуки та NPS', 'Feedback & NPS', 'Feedback & NPS'],
  btnFinance: ['Финансы и счета', 'Фінанси та рахунки', 'Finance & invoices', 'Finanzen & Rechnungen'],
  invoiceItem: ['Описание', 'Опис', 'Description', 'Beschreibung'],
  invoiceQty: ['Количество', 'Кількість', 'Quantity', 'Menge'],
  invoicePrice: ['Цена за единицу', 'Ціна за одиницю', 'Unit price', 'Stückpreis'],
  invoiceRemove: ['Удалить позицию', 'Видалити позицію', 'Remove item', 'Position entfernen'],
  invoiceTotal: ['Итого с налогом', 'Разом із податком', 'Total including tax', 'Gesamt inkl. Steuer'],
  btnAnalytics: ['Аналитика и прогноз', 'Аналітика та прогноз', 'Analytics & forecast', 'Analysen & Prognose'],
  btnCatalog: ['Услуги и абонементы', 'Послуги та абонементи', 'Services & retainers', 'Leistungen & Abos'],
  btnTime: ['Учёт времени', 'Облік часу', 'Time tracking', 'Zeiterfassung'],
  btnVendors: ['Расходы и подрядчики', 'Витрати та підрядники', 'Vendors & bills', 'Ausgaben & Lieferanten'],
  btnBrief: ['Сводка дня', 'Зведення дня', 'Daily brief', 'Tagesübersicht'],
  btnAiChat: ['ИИ-советник', 'ШІ-радник', 'AI advisor', 'KI-Berater'],
  btnProjects: ['Проекты', 'Проєкти', 'Projects', 'Projekte'],
  newProject: ['Новый проект', 'Новий проєкт', 'New project', 'Neues Projekt'],
  cancelAction: ['Отмена', 'Скасувати', 'Cancel', 'Abbrechen'],
  projectEmpty: ['Проектов пока нет. Создайте проект, чтобы отслеживать сроки, этапы и бюджет.', 'Проєктів поки немає. Створіть проєкт, щоб відстежувати терміни, етапи та бюджет.', 'No projects yet. Create a project to track deadlines, milestones and budget.', 'Noch keine Projekte. Erstellen Sie ein Projekt, um Fristen, Meilensteine und Budget zu verfolgen.'],
  projectProgress: ['Выполнено этапов', 'Виконано етапів', 'Milestones complete', 'Abgeschlossene Meilensteine'],
  projectBudget: ['Бюджет', 'Бюджет', 'Budget', 'Budget'],
  projectDue: ['Срок', 'Термін', 'Due', 'Fällig'],
  projectStageTitle: ['Название этапа', 'Назва етапу', 'Milestone title', 'Name des Meilensteins'],
  projectStatus: ['Статус проекта', 'Статус проєкту', 'Project status', 'Projektstatus'],
  projectDelete: ['Удалить проект', 'Видалити проєкт', 'Delete project', 'Projekt löschen'],
  btnGoals: ['Цели и KPI', 'Цілі та KPI', 'Goals & KPIs', 'Ziele & KPIs'],
  btnOkrs: ['OKR и стратегия', 'OKR та стратегія', 'OKRs & strategy', 'OKRs & Strategie'],
  btnProcesses: ['Бизнес-процессы', 'Бізнес-процеси', 'Processes', 'Geschäftsprozesse'],
  btnRules: ['Автоматизации', 'Автоматизації', 'Automations', 'Automatisierungen'],
  btnWiki: ['База знаний', 'База знань', 'Knowledge base', 'Wissensdatenbank'],
  btnTeam: ['Команда', 'Команда', 'Team', 'Team'],
  btnMeetings: ['Заметки встреч', 'Нотатки зустрічей', 'Meeting notes', 'Meeting-Notizen'],
  btnInventory: ['Склад', 'Склад', 'Inventory', 'Lager'],
  btnBusiness: ['Профиль бизнеса', 'Профіль бізнесу', 'Business profile', 'Unternehmensprofil'],
  btnSettings: ['Интеграции и ключи ИИ', 'Інтеграції та ключі ШІ', 'Integrations & AI keys', 'Integrationen & KI-Schlüssel'],
  btnWebhooks: ['Вебхуки', 'Вебхуки', 'Webhooks', 'Webhooks'],
  btnHealth: ['Диагностика', 'Діагностика', 'Diagnostics', 'Diagnose'],
  btnBackup: ['Резервная копия (JSON)', 'Резервна копія (JSON)', 'Backup (JSON)', 'Sicherung (JSON)'],
  btnDemo: ['Загрузить демо-данные', 'Завантажити демо-дані', 'Load demo data', 'Demodaten laden'],
  btnNewTask: ['Новая задача', 'Нова задача', 'New task', 'Neue Aufgabe'],
  taskLoadError: ['Не удалось загрузить задачи.', 'Не вдалося завантажити задачі.', 'Could not load tasks.', 'Aufgaben konnten nicht geladen werden.'],
  retry: ['Повторить', 'Повторити', 'Retry', 'Erneut versuchen'],
  notifications: ['Уведомления', 'Сповіщення', 'Notifications', 'Benachrichtigungen'],
  notificationEmpty: ['Срочных уведомлений нет.', 'Термінових сповіщень немає.', 'No urgent notifications.', 'Keine dringenden Benachrichtigungen.'],
  notificationError: ['Не удалось загрузить уведомления.', 'Не вдалося завантажити сповіщення.', 'Could not load notifications.', 'Benachrichtigungen konnten nicht geladen werden.'],
  close: ['Закрыть', 'Закрити', 'Close', 'Schließen'],
  back: ['← Назад', '← Назад', '← Back', '← Zurück'],
  areaOverview: ['Все задачи', 'Усі задачі', 'All tasks', 'Alle Aufgaben'],
  areaSocial: ['Соцсети', 'Соцмережі', 'Social media', 'Social Media'],
  areaSeo: ['SEO и маркетинг', 'SEO та маркетинг', 'SEO & marketing', 'SEO & Marketing'],
  areaResearch: ['Исследования и ИИ-агенты', 'Дослідження та ШІ-агенти', 'Research & AI agents', 'Recherche & KI-Agenten'],
  areaStrategy: ['Стратегия и бизнес-планы', 'Стратегія та бізнес-плани', 'Strategy & business plans', 'Strategie & Businesspläne'],
  areaDeals: ['КП и договоры', 'КП та договори', 'Quotes & contracts', 'Angebote & Verträge'],
  areaOps: ['Операции и улучшения', 'Операції та покращення', 'Operations & improvements', 'Betrieb & Verbesserungen'],
  pageHintHome: ['Планируйте работу и отслеживайте сроки.', 'Плануйте роботу та стежте за термінами.', 'Plan work and track deadlines.', 'Arbeit planen und Fristen im Blick behalten.'],
  heroSub: ['Открытые сделки в воронке и общее состояние бизнеса', 'Відкриті угоди у воронці та загальний стан бізнесу', 'Open deals in the pipeline and overall business health', 'Offene Deals in der Pipeline und Gesamtzustand des Unternehmens'],
  auPageUrl: ['Адрес страницы (необязательно)', 'Адреса сторінки (необов’язково)', 'Page URL (optional)', 'Seiten-URL (optional)'],
  auTarget: ['Ваша страница для проверки обратной ссылки (необязательно)', 'Ваша сторінка для перевірки зворотного посилання (необов’язково)', 'Backlink target URL (optional)', 'Ziel-URL für Backlink-Prüfung (optional)'],
  auTargetHint: ['Чтобы проверить обратную ссылку, укажите выше адрес ссылающейся страницы и дайте её HTML.', 'Щоб перевірити зворотне посилання, вкажіть вище адресу сторінки, що посилається, і додайте її HTML.', 'To check a backlink, enter the linking page URL above and provide its HTML.', 'Um einen Backlink zu prüfen, geben Sie oben die URL der verlinkenden Seite ein und fügen Sie ihr HTML hinzu.'],
  auUpload: ['Загрузить HTML-файл', 'Завантажити HTML-файл', 'Upload HTML', 'HTML-Datei hochladen'],
  auPaste: ['Или вставьте HTML страницы', 'Або вставте HTML сторінки', 'Or paste page HTML', 'Oder HTML der Seite einfügen'],
  auLocal: ['Проверка идёт прямо в браузере по переданному HTML — страница и её ресурсы не загружаются.', 'Перевірка відбувається просто в браузері за переданим HTML — сторінка та її ресурси не завантажуються.', 'Checks the supplied HTML in this browser, without loading the page or its resources.', 'Prüft das übergebene HTML direkt im Browser, ohne die Seite oder ihre Ressourcen zu laden.'],
  auRun: ['Запустить HTML-аудит', 'Запустити HTML-аудит', 'Run HTML audit', 'HTML-Audit starten'],
  auPlan: ['План исправлений', 'План виправлень', 'Fix plan', 'Korrekturplan'],
  auMakeTask: ['Открыть черновик SEO-задачи', 'Відкрити чернетку SEO-задачі', 'Open SEO task draft', 'SEO-Aufgabenentwurf öffnen'],
  auBlResult: ['Результат проверки ссылки', 'Результат перевірки посилання', 'Backlink result', 'Backlink-Ergebnis'],
  auBlSave: ['Сохранить проверку ссылки', 'Зберегти перевірку посилання', 'Save backlink check', 'Backlink-Prüfung speichern'],
  auBlHistory: ['Последние проверки ссылок', 'Останні перевірки посилань', 'Recent backlink checks', 'Letzte Backlink-Prüfungen'],
  auTaskPlan: ['План SEO-исправлений', 'План SEO-виправлень', 'SEO fix plan', 'SEO-Korrekturplan'],
  auVerify: ['Проверить исправления', 'Перевірити виправлення', 'Verify fixes', 'Korrekturen prüfen'],
  quickSearch: ['🔍 Поиск…', '🔍 Пошук…', '🔍 Search…', '🔍 Suche…'],
  cmdPlaceholder: ['Перейти в раздел или выполнить действие…', 'Перейти в розділ або виконати дію…', 'Go to a section or run an action…', 'Bereich öffnen oder Aktion ausführen…'],
};
const PAGE_TITLES = {
  'crm-dialog': ['💼', 'btnCrm'], 'clients-dialog': ['👥', 'btnClients'], 'proposals-dialog': ['📄', 'btnProposals'],
  'contracts-dialog': ['📜', 'btnContracts'], 'forms-dialog': ['📝', 'btnForms'], 'bookings-dialog': ['📅', 'btnBookings'],
  'tickets-dialog': ['🎫', 'btnTickets'], 'surveys-dialog': ['⭐', 'btnSurveys'], 'finance-dialog': ['💰', 'btnFinance'],
  'analytics-dialog': ['📈', 'btnAnalytics'], 'catalog-dialog': ['📦', 'btnCatalog'], 'time-dialog': ['⏱️', 'btnTime'],
  'vendors-dialog': ['🧾', 'btnVendors'], 'brief-dialog': ['📋', 'btnBrief'], 'projects-dialog': ['🗂️', 'btnProjects'],
  'goals-dialog': ['🎯', 'btnGoals'], 'okrs-dialog': ['🧭', 'btnOkrs'], 'process-dialog': ['⚡', 'btnProcesses'],
  'rules-dialog': ['🤖', 'btnRules'], 'wiki-dialog': ['📚', 'btnWiki'], 'team-dialog': ['🧑‍🤝‍🧑', 'btnTeam'],
  'meetings-dialog': ['🎙️', 'btnMeetings'], 'inventory-dialog': ['🏷️', 'btnInventory'], 'business-dialog': ['🏢', 'btnBusiness'],
  'settings-dialog': ['🔑', 'btnSettings'], 'webhooks-dialog': ['🔌', 'btnWebhooks'], 'health-dialog': ['💚', 'btnHealth'],
  'seo-dialog': ['📊', 'btnSeo'], 'seo-audit-dialog': ['🔎', 'btnSeoAudit'], 'outreach-dialog': ['🔗', 'btnOutreach'],
  'campaigns-dialog': ['📣', 'btnCampaigns'], 'competitors-dialog': ['⚔️', 'btnCompetitors'],
};
const AREA_KEYS = { '': 'areaOverview', social: 'areaSocial', seo: 'areaSeo', research: 'areaResearch', strategy: 'areaStrategy', deals: 'areaDeals', ops: 'areaOps' };
const idx = () => ({ ru: 0, uk: 1, en: 2, de: 3 })[lang()];
export const navT = key => NAV[key]?.[idx()];
window.bizNavT = navT;
const shareDialog = $('#share-link-dialog');
const shareValue = $('#share-link-value');
$('#close-share-link').onclick = () => shareDialog.close();
shareDialog.addEventListener('close', () => { if (!shareDialog.open) shareValue.value = ''; });
window.bizCopyLink = async (url, copiedMessage) => {
  if (navigator.clipboard && document.featurePolicy?.allowsFeature('clipboard-write') !== false) {
    try {
      await navigator.clipboard.writeText(url);
      window.showToast?.(copiedMessage);
      return;
    } catch {
      // The browser can still deny clipboard access after the policy check.
    }
  }
  shareValue.value = url;
  if (!shareDialog.open) shareDialog.showModal();
  shareValue.focus();
  shareValue.select();
};
window.bizAreaLabel = a => navT(AREA_KEYS[a] ?? '') ?? undefined;

/* ---------- Pages instead of pop-up windows ---------- */
const KEEP_MODAL = new Set(['editor', 'cmd-palette', 'notifications-dialog']);
const main = $('#main-workspace');
const pageHost = document.createElement('div');
pageHost.id = 'page-host';
main.append(pageHost);
const originalShowModal = HTMLDialogElement.prototype.showModal;
const originalClose = HTMLDialogElement.prototype.close;
let current = null;
let lastOpener = null;
let routingFromHistory = false;
let workspace = 'overview';

document.addEventListener('click', e => {
  const opener = e.target.closest?.('[id^="open-"]');
  if (opener) {
    const id = opener.id;
    lastOpener = id;
    queueMicrotask(() => { if (lastOpener === id) lastOpener = null; });
  }
}, true);

const routeOf = dlg => dlg.dataset.route || dlg.id.replace(/-dialog$/, '');
function groupLabelFor(route) {
  const btn = document.getElementById('open-' + route);
  const summary = btn?.closest('details.nav-group')?.querySelector('summary span');
  return summary?.textContent || '';
}
function markActive(route) {
  for (const b of $$('.sidebar [id^="open-"], #nav-home, #nav-overview')) b.removeAttribute('aria-current');
  const active = route ? document.getElementById('open-' + route)
    : $({ overview: '#nav-overview', tasks: '#nav-home', autonomous: '#open-autonomous' }[workspace]);
  active?.setAttribute('aria-current', 'page');
  const group = active?.closest('details.nav-group');
  if (group) group.open = true;
}
function renderWorkspace() {
  const tasksSelected = workspace === 'tasks';
  main.dataset.workspace = workspace;
  $('#automation-hub').hidden = workspace !== 'autonomous';
  $('#business-overview').hidden = workspace !== 'overview';
  for (const section of main.querySelectorAll('[data-task-workspace]')) section.hidden = !tasksSelected;
  $('#heading').textContent = navT({ overview: 'overviewTitle', tasks: 'navHome', autonomous: 'btnAutonomous' }[workspace]);
  $('#page-hint').textContent = '';
  markActive(null);
  renderHeaderActions();
  window.bizRender?.();
  if (workspace === 'overview') window.dispatchEvent(new Event('overview:shown'));
}
function renderHeaderActions() {
  $('#add').hidden = Boolean(current) || workspace === 'autonomous';
}
function syncWorkspaceAddress() {
  const hash = workspace === 'overview' ? '' : '#/' + workspace;
  if (!routingFromHistory && location.hash !== hash) {
    history.pushState({}, '', location.pathname + location.search + hash);
  }
}
function setHeader(dlg) {
  const h2 = dlg.querySelector('h2');
  $('#heading').textContent = (h2?.textContent || '').trim();
  $('#page-hint').textContent = groupLabelFor(routeOf(dlg));
}

HTMLDialogElement.prototype.showModal = function showAsPage() {
  if (this.dataset.dialogMode === 'modal') {
    this.classList.remove('as-page');
    return originalShowModal.call(this);
  }
  if (!this.classList.contains('modal') || KEEP_MODAL.has(this.id)) return originalShowModal.call(this);
  if (lastOpener && !this.dataset.route) this.dataset.route = lastOpener.replace(/^open-/, '');
  lastOpener = null;
  if (current && current !== this) { const prev = current; current = null; originalClose.call(prev); }
  if (this.parentElement !== pageHost) pageHost.append(this);
  this.classList.add('as-page');
  document.body.classList.add('page-mode');
  if (!this.open) this.show();
  current = this;
  const route = routeOf(this);
  if (!routingFromHistory && location.hash !== '#/' + route) history.pushState({ route }, '', '#/' + route);
  markActive(route);
  setHeader(this);
  renderHeaderActions();
  addRecent(route);
  closeMobileNav();
  window.scrollTo({ top: 0 });
  main.scrollTop = 0;
};

function onPageClosed(dlg) {
  if (current !== dlg || dlg.open) return;
  current = null;
  document.body.classList.remove('page-mode');
  renderWorkspace();
  syncWorkspaceAddress();
}
for (const dlg of $$('dialog.modal')) {
  if (KEEP_MODAL.has(dlg.id)) continue;
  dlg.addEventListener('close', () => onPageClosed(dlg));
}

function goHome(areaKey, nextWorkspace = 'tasks') {
  lastOpener = null;
  const previous = current;
  current = null;
  previous?.close();
  document.body.classList.remove('page-mode');
  workspace = nextWorkspace;
  if (areaKey !== undefined) $(`#areas button[data-area="${areaKey}"]`)?.click();
  renderWorkspace();
  syncWorkspaceAddress();
  closeMobileNav();
  window.scrollTo({ top: 0 });
}
window.bizGoHome = goHome;
$('#nav-overview').addEventListener('click', () => goHome(undefined, 'overview'));
$('#nav-home')?.addEventListener('click', () => goHome(''));
$('#page-back')?.addEventListener('click', () => { if (current) current.close(); else goHome(undefined, 'overview'); });
$('#areas')?.addEventListener('click', () => { if (current) current.close(); markActive(null); });

function openRoute(route) {
  const opener = route === 'overview' ? $('#nav-overview') : route === 'tasks' ? $('#nav-home') : document.getElementById('open-' + route);
  if (!opener) return false;
  routingFromHistory = true;
  try { opener.click(); } finally { routingFromHistory = false; }
  return true;
}
function addressRoute() {
  if (!location.hash.startsWith('#/')) return '';
  try { return decodeURIComponent(location.hash.slice(2)); } catch { return ''; }
}
window.addEventListener('popstate', () => {
  const route = addressRoute();
  if (route && current && routeOf(current) === route) return;
  if (route && openRoute(route)) return;
  if (location.hash.startsWith('#/')) history.replaceState({}, '', location.pathname + location.search);
  routingFromHistory = true;
  try { goHome(undefined, 'overview'); } finally { routingFromHistory = false; }
});

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !current) return;
  if ($$('dialog[open]').some(d => d !== current && !d.classList.contains('as-page'))) return;
  if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName) && document.activeElement.value) return;
  current.close();
});

/* ---------- Recent sections ---------- */
function getRecent() { try { return JSON.parse(localStorage.getItem('biz_recent') || '[]'); } catch { return []; } }
function addRecent(route) {
  if (!$('#open-' + route)) return;
  const list = [route, ...getRecent().filter(r => r !== route)].slice(0, 5);
  try { localStorage.setItem('biz_recent', JSON.stringify(list)); } catch {}
  renderRecent();
}
function renderRecent() {
  const box = $('#nav-recent'); if (!box) return;
  const items = getRecent().map(r => $('#open-' + r)).filter(Boolean).slice(0, 4);
  box.replaceChildren(...items.map(src => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'nav-recent-item';
    b.textContent = src.textContent.trim();
    b.onclick = () => src.click();
    return b;
  }));
  $('#nav-recent-box').hidden = !items.length;
}

/* ---------- Remember which menu groups are open ---------- */
const groupState = (() => { try { return JSON.parse(localStorage.getItem('biz_nav_groups') || '{}'); } catch { return {}; } })();
const navGroups = $$('details.nav-group[data-group]');
// Accordion: one group open at a time, so the menu never grows past the screen.
const savedOpen = navGroups.find(d => groupState[d.dataset.group]);
for (const d of navGroups) d.open = d === savedOpen;
for (const d of navGroups) {
  d.addEventListener('toggle', () => {
    if (d.open) for (const other of navGroups) if (other !== d && other.open) other.open = false;
    for (const g of navGroups) groupState[g.dataset.group] = g.open;
    try { localStorage.setItem('biz_nav_groups', JSON.stringify(groupState)); } catch {}
  });
}
function closeMobileNav() {
  const toggle = $('#nav-toggle');
  if (toggle?.getAttribute('aria-expanded') === 'true' && getComputedStyle(toggle).display !== 'none') toggle.click();
}

/* ---------- Language ---------- */
function applyShellLang() {
  for (const node of $$('[data-i18n]')) { const v = navT(node.dataset.i18n); if (v) node.textContent = v; }
  for (const node of $$('[data-i18n-aria]')) node.setAttribute('aria-label', navT(node.dataset.i18nAria));
  for (const button of $$('.workspace-nav button, .workspace-assistant')) {
    button.setAttribute('aria-label', button.querySelector('span').textContent);
  }
  for (const [id, [icon, key]] of Object.entries(PAGE_TITLES)) {
    const h2 = $('#' + id + ' h2'); if (h2) h2.textContent = `${icon} ${navT(key)}`;
  }
  for (const btn of $$('dialog.modal > header button[id^="close"], dialog.modal header button[id^="close"]')) btn.textContent = navT('close');
  for (const btn of $$('#areas button')) { const v = window.bizAreaLabel(btn.dataset.area ?? ''); if (v) btn.textContent = v; }
  const cmd = $('#cmd-input'); if (cmd) cmd.placeholder = navT('cmdPlaceholder');
  const notifications = $('#btn-notifications');
  const notificationLabel = navT('notifications');
  notifications.title = notificationLabel;
  notifications.setAttribute('aria-label', notificationLabel);
  if (current) setHeader(current); else renderWorkspace();
  renderRecent();
}
window.addEventListener('biz:lang', applyShellLang);
// app.js builds #areas asynchronously-safe at import time, so labels exist now
applyShellLang();

/* ---------- Open the page from the address on load ---------- */
if (location.hash.startsWith('#/')) setTimeout(() => {
  const route = addressRoute();
  if (route && openRoute(route)) return;
  if (location.hash.startsWith('#/')) history.replaceState({}, '', location.pathname + location.search);
}, 0);
