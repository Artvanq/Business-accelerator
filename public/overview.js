import { attentionReason } from './app.js';
import { nextDealActivities } from './crm.js';

const $ = selector => document.querySelector(selector);
const t = key => window.bizNavT(key);
const words = {
  loading: ['Загружаем данные…', 'Завантажуємо дані…', 'Loading data…', 'Daten werden geladen…'],
  incomplete: ['Часть данных недоступна. Обновите обзор, чтобы повторить запрос.', 'Частина даних недоступна. Оновіть огляд, щоб повторити запит.', 'Some data is unavailable. Refresh to retry.', 'Einige Daten sind nicht verfügbar. Aktualisieren Sie die Übersicht.'],
  unavailable: ['Данные недоступны', 'Дані недоступні', 'Data unavailable', 'Daten nicht verfügbar'],
  clear: ['Срочных дел по загруженным данным нет.', 'Термінових справ за завантаженими даними немає.', 'No urgent work in the loaded data.', 'Keine dringenden Vorgänge in den geladenen Daten.'],
  noMeetings: ['Подтверждённых встреч впереди нет.', 'Майбутніх підтверджених зустрічей немає.', 'No upcoming confirmed meetings.', 'Keine anstehenden bestätigten Termine.'],
  taskCount: ['Задачи, требующие внимания', 'Задачі, що потребують уваги', 'Tasks needing attention', 'Aufgaben mit Handlungsbedarf'],
  dealCount: ['Сделки без действия или с просрочкой', 'Угоди без дії або з простроченням', 'Deals with missing or overdue follow-up', 'Deals ohne oder mit überfälliger Folgeaktion'],
  invoiceCount: ['Просроченные счета', 'Прострочені рахунки', 'Overdue invoices', 'Überfällige Rechnungen'],
  missing: ['Нет следующего действия', 'Немає наступної дії', 'No next action', 'Keine Folgeaktion'],
  overdue: ['Просрочено', 'Прострочено', 'Overdue', 'Überfällig'],
  scheduler: ['Планировщик', 'Планувальник', 'Scheduler', 'Zeitplaner'],
  online: ['Работает', 'Працює', 'Running', 'Aktiv'],
  ready: ['Настроено', 'Налаштовано', 'Configured', 'Eingerichtet'],
  setup: ['Требует настройки', 'Потребує налаштування', 'Needs setup', 'Einrichtung erforderlich'],
  ai: ['Провайдеры ИИ', 'Провайдери ШІ', 'AI providers', 'KI-Anbieter'],
  open: ['Открыть', 'Відкрити', 'Open', 'Öffnen'],
};
const language = () => ({ ru: 0, uk: 1, en: 2, de: 3 })[window.BIZ_LANG] ?? 0;
const word = key => words[key][language()];
const dateFormat = options => new Intl.DateTimeFormat(document.documentElement.lang, options);
const sources = {
  tasks: '/api/tasks', crm: '/api/deals', finance: '/api/finance/summary',
  bookings: '/api/bookings', telemetry: '/api/telemetry',
};
const data = {};
let loading = false;
let loaded = false;
let unavailable = 0;

function node(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value !== undefined) element.textContent = value;
  return element;
}

function navigate(route) {
  document.getElementById('open-' + route)?.click();
}

function actionRow(title, detail, action, tone = '') {
  const row = node('button', 'overview-row');
  row.type = 'button';
  row.dataset.tone = tone;
  const text = node('span', 'overview-row-text');
  text.append(node('strong', '', title));
  if (detail) text.append(node('small', '', detail));
  const arrow = node('span', 'overview-arrow', '↗');
  arrow.setAttribute('aria-hidden', 'true');
  row.append(text, arrow);
  row.onclick = action;
  return row;
}

function showRows(selector, rows, empty) {
  $(selector).replaceChildren(...(rows.length ? rows : [node('p', 'overview-empty', empty)]));
}

function render() {
  const now = Date.now();
  const number = new Intl.NumberFormat(document.documentElement.lang);
  const time = dateFormat({ dateStyle: 'medium', timeStyle: 'short' });
  $('#overview-date').textContent = dateFormat({ dateStyle: 'full' }).format(now);
  const company = $('#overview-company');
  company.textContent = data.telemetry?.business?.company || '';
  company.hidden = !company.textContent;
  $('#overview-status').textContent = loading ? word('loading') : unavailable ? word('incomplete') : '';

  const tasks = data.tasks?.flatMap(task => {
    const reason = attentionReason(task, now);
    return reason ? [{ task, reason }] : [];
  }).sort((a, b) => a.reason.priority - b.reason.priority || a.task.due - b.task.due);
  const nextActivities = data.crm && data.tasks ? nextDealActivities(data.crm.deals, data.tasks, new Date(now)) : new Map();
  const deals = data.crm && data.tasks ? data.crm.deals.flatMap(deal => {
    const activity = nextActivities.get(deal.id);
    return ['missing', 'overdue'].includes(activity?.state) ? [{ deal, activity }] : [];
  }) : undefined;
  const invoices = data.finance?.invoices.filter(invoice => invoice.effectiveStatus === 'overdue')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const meetings = data.bookings?.bookings.filter(item => item.status === 'confirmed' && item.startMs >= now)
    .sort((a, b) => a.startMs - b.startMs);

  const cards = [
    [word('taskCount'), tasks, () => {
      window.bizGoHome('');
      const filter = $('#filter');
      filter.value = '';
      $('#task-search').value = '';
      $('#task-date-filter').value = '';
      const view = $('#view');
      view.value = 'attention';
      view.dispatchEvent(new Event('change'));
    }],
    [word('dealCount'), deals, () => {
      $('#deal-search').value = '';
      $('#deal-activity-filter').value = 'attention';
      navigate('crm');
    }],
    [word('invoiceCount'), invoices, () => {
      $('#invoice-status-filter').value = 'overdue';
      navigate('finance');
    }],
    [t('overviewAgenda'), meetings, () => navigate('bookings')],
  ];
  $('#overview-counts').replaceChildren(...cards.map(([label, items, run], index) => {
    const card = node('button', 'overview-count');
    card.type = 'button';
    card.dataset.tone = !items?.length || index === 3 ? 'neutral' : index === 2 ? 'danger' : 'warn';
    card.append(node('span', 'overview-count-label', label),
      node('strong', '', items ? number.format(items.length) : '—'),
      node('span', 'overview-count-action', word('open') + ' ↗'));
    card.onclick = run;
    return card;
  }));
  const work = [
    ...(invoices ?? []).map(invoice => ({
      rank: 0, title: invoice.number + ' · ' + invoice.client,
      detail: word('overdue') + ' · ' + new Intl.NumberFormat(document.documentElement.lang, { style: 'currency', currency: invoice.currency }).format(invoice.total),
      run: () => document.dispatchEvent(new CustomEvent('overview:invoice', { detail: invoice.id })),
    })),
    ...(tasks ?? []).map(({ task, reason }) => ({
      rank: reason.priority <= 1 ? 0 : 1, title: task.title,
      detail: t('navHome') + ' · ' + (window.bizTranslate?.(reason.label) ?? reason.label),
      run: () => document.dispatchEvent(new CustomEvent('process:task', { detail: task })),
    })),
    ...(deals ?? []).map(({ deal, activity }) => ({
      rank: activity.state === 'overdue' ? 1 : 2, title: deal.title,
      detail: [deal.client, word(activity.state)].filter(Boolean).join(' · '),
      run: () => document.dispatchEvent(new CustomEvent('brief:deal', { detail: deal.id })),
    })),
  ].sort((a, b) => a.rank - b.rank);
  showRows('#overview-attention', work.slice(0, 8).map(item =>
    actionRow(item.title, item.detail, item.run, item.rank === 0 ? 'danger' : 'warn')),
  !loaded ? word('loading') : unavailable ? word('unavailable') : word('clear'));
  showRows('#overview-agenda', (meetings ?? []).slice(0, 4).map(item =>
    actionRow(item.eventTitle, [time.format(item.startMs), item.guestName].filter(Boolean).join(' · '), () => navigate('bookings'))),
  meetings ? word('noMeetings') : loaded ? word('unavailable') : word('loading'));

  const telemetry = data.telemetry;
  const providers = telemetry?.aiProviders?.filter(provider => provider.configured) ?? [];
  showRows('#overview-connections', telemetry ? [
    actionRow(word('scheduler'), word('online'), () => navigate('health'), 'good'),
    actionRow('Search Console', word(telemetry.searchConsoleConfigured ? 'ready' : 'setup'), () => {
      if (telemetry.searchConsoleConfigured) navigate('seo');
      else document.dispatchEvent(new CustomEvent('settings:open-profile', { detail: 'Google Search Console' }));
    }, telemetry.searchConsoleConfigured ? 'good' : 'warn'),
    actionRow(word('ai'), providers.length ? providers.map(provider => provider.label).join(' · ') : word('setup'),
      () => navigate('settings'), providers.length ? 'good' : 'warn'),
  ] : [], loaded ? word('unavailable') : word('loading'));
}

async function load() {
  if (loading) return;
  loading = true;
  const refresh = $('#refresh-overview');
  refresh.disabled = true;
  render();
  await Promise.all(Object.entries(sources).map(async ([key, url]) => {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
      data[key] = response.ok ? await response.json() : undefined;
    } catch { data[key] = undefined; }
  }));
  unavailable = Object.keys(sources).filter(key => !data[key]).length;
  loading = false;
  loaded = true;
  refresh.disabled = false;
  render();
}

const visible = () => !$('#business-overview').hidden && !document.body.classList.contains('page-mode');
$('#refresh-overview').onclick = load;
$('#business-overview').addEventListener('click', event => {
  const button = event.target.closest('[data-overview-route]');
  if (button) navigate(button.dataset.overviewRoute);
});
window.addEventListener('biz:lang', render);
window.addEventListener('business-os:refresh', () => { if (visible()) void load(); });
window.addEventListener('overview:shown', load);
$('#editor').addEventListener('close', () => { if (visible()) void load(); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && visible()) void load();
});
if (visible()) void load();
