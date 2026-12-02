const areas = {
  social: 'Social media', seo: 'SEO & marketing', research: 'Research & AI agents',
  strategy: 'Strategy & business plans', deals: 'Quotes & contracts', ops: 'Operations & improvements',
};
const statuses = { scheduled: 'Scheduled', review: 'In review', revision: 'Needs changes', approved: 'Approved', done: 'Completed', cancelled: 'Cancelled' };
const APP_L10N = {
  ru: { statuses: { scheduled: 'Запланировано', review: 'На проверке', revision: 'Нужны правки', approved: 'Одобрено', done: 'Выполнено', cancelled: 'Отменено' },
    attention: 'Требует внимания', allStatuses: 'Все статусы', search: 'Поиск задач…',
    views: { list: 'Список', kanban: 'Канбан', attention: 'Требует внимания', calendar: 'Календарь', history: 'Журнал' },
    queue: { calendarMonth: 'Календарь на месяц', calendarWeek: 'Календарь на неделю', kanban: 'Канбан-доска', history: 'Журнал действий', attention: 'Требует внимания', list: 'Очередь задач' } },
  uk: { statuses: { scheduled: 'Заплановано', review: 'На перевірці', revision: 'Потрібні правки', approved: 'Схвалено', done: 'Виконано', cancelled: 'Скасовано' },
    attention: 'Потребує уваги', allStatuses: 'Усі статуси', search: 'Пошук задач…',
    views: { list: 'Список', kanban: 'Канбан', attention: 'Потребує уваги', calendar: 'Календар', history: 'Журнал' },
    queue: { calendarMonth: 'Календар на місяць', calendarWeek: 'Календар на тиждень', kanban: 'Канбан-дошка', history: 'Журнал дій', attention: 'Потребує уваги', list: 'Черга задач' } },
  en: { statuses: { scheduled: 'Scheduled', review: 'In review', revision: 'Needs changes', approved: 'Approved', done: 'Completed', cancelled: 'Cancelled' },
    attention: 'Needs attention', allStatuses: 'All statuses', search: 'Search tasks…',
    views: { list: 'List', kanban: 'Kanban', attention: 'Needs attention', calendar: 'Calendar', history: 'Log' },
    queue: { calendarMonth: 'Monthly content calendar', calendarWeek: 'Weekly content calendar', kanban: 'Kanban board', history: 'Activity log', attention: 'Needs attention', list: 'Task queue' } },
  de: { statuses: { scheduled: 'Geplant', review: 'In Prüfung', revision: 'Änderungen nötig', approved: 'Freigegeben', done: 'Erledigt', cancelled: 'Abgebrochen' },
    attention: 'Braucht Aufmerksamkeit', allStatuses: 'Alle Status', search: 'Aufgaben suchen…',
    views: { list: 'Liste', kanban: 'Kanban', attention: 'Braucht Aufmerksamkeit', calendar: 'Kalender', history: 'Protokoll' },
    queue: { calendarMonth: 'Monatskalender', calendarWeek: 'Wochenkalender', kanban: 'Kanban-Board', history: 'Aktivitätsprotokoll', attention: 'Braucht Aufmerksamkeit', list: 'Aufgabenliste' } },
};
const appL = () => APP_L10N[window.BIZ_LANG] ?? APP_L10N.ru;
const EMPTY_TASK_L10N = {
  ru: { empty: 'Задач пока нет', filtered: 'По выбранным фильтрам задач нет', calendar: 'В выбранном периоде нет задач или публикаций', history: 'В журнале пока нет записей по этому запросу', attention: 'Нет задач, требующих внимания' },
  uk: { empty: 'Задач поки немає', filtered: 'За вибраними фільтрами задач немає', calendar: 'У вибраному періоді немає задач або публікацій', history: 'У журналі немає записів за цим запитом', attention: 'Немає задач, що потребують уваги' },
  en: { empty: 'No tasks yet', filtered: 'No tasks match these filters', calendar: 'No tasks or posts in this period', history: 'No matching activity in the log', attention: 'No tasks need attention' },
  de: { empty: 'Noch keine Aufgaben', filtered: 'Keine Aufgaben für diese Filter', calendar: 'Keine Aufgaben oder Beiträge in diesem Zeitraum', history: 'Keine passenden Einträge im Protokoll', attention: 'Keine Aufgaben erfordern Aufmerksamkeit' },
};

function renderEmptyTasks(count, state) {
  get('#empty').hidden = count > 0;
  get('#empty-message').textContent = (EMPTY_TASK_L10N[window.BIZ_LANG] ?? EMPTY_TASK_L10N.ru)[state];
  get('#add-first-task').hidden = state !== 'empty';
}

const TASK_VIEW_L10N = {
  ru: { dateLabel: 'Дата запуска', dates: ['Все даты запуска', 'До сегодня', 'Сегодня', 'Ближайшие 7 дней'],
    saved: 'Сохранённые виды', open: 'Открыть', remove: 'Удалить вид', name: 'Название вида',
    save: 'Сохранить новый вид', duplicate: 'Вид с таким названием уже есть.', unavailable: 'Не удалось сохранить изменения в браузере.' },
  uk: { dateLabel: 'Дата запуску', dates: ['Усі дати запуску', 'До сьогодні', 'Сьогодні', 'Найближчі 7 днів'],
    saved: 'Збережені вигляди', open: 'Відкрити', remove: 'Видалити вигляд', name: 'Назва вигляду',
    save: 'Зберегти новий вигляд', duplicate: 'Вигляд із такою назвою вже існує.', unavailable: 'Не вдалося зберегти зміни у браузері.' },
  en: { dateLabel: 'Start date', dates: ['All start dates', 'Before today', 'Today', 'Next 7 days'],
    saved: 'Saved views', open: 'Open', remove: 'Delete view', name: 'View name',
    save: 'Save new view', duplicate: 'A view with this name already exists.', unavailable: 'Could not save changes in this browser.' },
  de: { dateLabel: 'Startdatum', dates: ['Alle Startdaten', 'Vor heute', 'Heute', 'Nächste 7 Tage'],
    saved: 'Gespeicherte Ansichten', open: 'Öffnen', remove: 'Ansicht löschen', name: 'Name der Ansicht',
    save: 'Neue Ansicht speichern', duplicate: 'Eine Ansicht mit diesem Namen ist bereits vorhanden.', unavailable: 'Änderungen konnten im Browser nicht gespeichert werden.' },
};
const taskViewL = () => TASK_VIEW_L10N[window.BIZ_LANG] ?? TASK_VIEW_L10N.ru;
function applyAppLang() {
  const l = appL();
  Object.assign(statuses, l.statuses);
  for (const option of document.querySelectorAll('#filter option')) option.textContent = option.value ? statuses[option.value] ?? option.textContent : l.allStatuses;
  for (const option of document.querySelectorAll('#view option')) option.textContent = l.views[option.value] ?? option.textContent;
  const search = document.querySelector('#task-search');
  if (search) search.placeholder = l.search;
  for (const option of document.querySelectorAll('#editor select[name="area"] option')) {
    option.textContent = window.bizAreaLabel?.(option.value) ?? areas[option.value];
  }
}
applyAppLang();
const eventNames = { ...statuses, generated: 'Content prepared', edited: 'Draft updated', failed: 'Preparation failed', linked: 'Deal link updated', rerun: 'Preparation rerun' };
Object.assign(eventNames, {
  telegram_sending: 'Sending to Telegram', telegram_published: 'Published to Telegram',
  telegram_rejected: 'Telegram rejected the message', telegram_unknown: 'Telegram did not confirm delivery',
  telegram_verified: 'Publication verified manually', telegram_absent: 'Missing post confirmed manually',
  telegram_scheduled: 'Publication scheduled', telegram_cancelled: 'Publication unscheduled',
  telegram_blocked: 'Publication stopped: Telegram settings changed',
  social_sending: 'Sending post', social_published: 'Published',
  social_rejected: 'Platform rejected the post', social_unknown: 'Delivery not confirmed',
  social_verified: 'Publication verified manually', social_absent: 'Missing post confirmed manually',
  social_scheduled: 'Publication scheduled', social_cancelled: 'Publication unscheduled',
  social_blocked: 'Publication stopped: channel settings changed',
  cms_sending: 'Sending article to CMS', cms_published: 'Article sent to CMS',
  cms_rejected: 'CMS rejected the article', cms_unknown: 'CMS did not confirm delivery',
  cms_verified: 'CMS article verified manually', cms_absent: 'Missing CMS article confirmed manually',
  cms_blocked: 'CMS publishing stopped: check settings',
  search_ready: 'Google Search Console report saved',
  search_failed: 'Google Search Console report failed',
  ai_running: 'AI preparation started', ai_ready: 'AI draft ready', ai_failed: 'AI preparation failed',
  ai_dispatched: 'AI request slot reserved',
  signature_sent: 'Contract sent for signature', signature_signed: 'Signing recorded', signature_declined: 'Signing declined',
  dropbox_sending: 'Sending to Dropbox Sign', dropbox_unknown: 'Dropbox Sign did not confirm sending',
  dropbox_rejected: 'Dropbox Sign rejected the request', dropbox_sent: 'Dropbox Sign awaiting signature',
  dropbox_signed: 'Dropbox Sign confirmed signature', dropbox_declined: 'Dropbox Sign recorded a decline', dropbox_test_reset: 'Test mark cleared',
  dropbox_absent: 'Missing Dropbox Sign request confirmed manually',
  step_waiting: 'Waiting for previous step', step_released: 'Previous step completed',
});
const get = selector => document.querySelector(selector);
const form = get('#form');
const taskAction = value => form.querySelector('button[value="' + value + '"]');
const editor = get('#editor');
const fields = form.elements;
const nav = get('#areas');
const filter = get('#filter');
const view = get('#view');
const calendarDate = get('#calendar-date');
const calendarPeriod = get('#calendar-period');
const taskSearch = get('#task-search');
const taskDateFilter = get('#task-date-filter');
const dateRanges = ['', 'past', 'today', 'week'];
const socialChannelLabels = { telegram: 'Telegram', linkedin: 'LinkedIn', facebook: 'Facebook', instagram: 'Instagram', x: 'X' };
const socialChannelLimits = [
  ['X', 280], ['Instagram', 2200], ['LinkedIn', 3000], ['Telegram', 4096], ['Facebook', 63206],
];
function taskPublications(task) {
  const map = { ...(task?.publications ?? {}) };
  if (task?.publication && !map.telegram) map.telegram = task.publication;
  return map;
}
let tasks = [];
let area = '';
let editing;
let requestVersion = 0;
const format = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

for (const [key, label] of Object.entries({ '': 'Overview', ...areas })) {
  const button = document.createElement('button');
  button.textContent = label;
  button.dataset.area = key;
  button.onclick = () => { area = key; render(); };
  nav.append(button);
  if (key) fields.area.add(new Option(label, key));
}
for (const [key, label] of Object.entries(statuses)) filter.add(new Option(label, key));
filter.onchange = render;
view.onchange = render;
calendarDate.onchange = render;
calendarPeriod.onchange = render;
taskDateFilter.onchange = render;
taskSearch.oninput = render;

function taskDateRange(range, now) {
  if (!range) return [-Infinity, Infinity];
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  if (range === 'past') return [-Infinity, today.getTime()];
  const end = new Date(today);
  end.setDate(end.getDate() + (range === 'today' ? 1 : 7));
  return [today.getTime(), end.getTime()];
}

async function api(path, method = 'GET', data) {
  const response = await fetch('/api/tasks' + path, {
    method,
    ...(data && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

async function refresh() {
  const version = ++requestVersion;
  try {
    const result = await api('');
    if (version !== requestVersion) return;
    tasks = result;
    get('#task-load-error').hidden = true;
    get('#connection').textContent = '● Scheduler connected';
    render();
  } catch {
    if (version !== requestVersion) return;
    get('#connection').textContent = 'Lost connection to scheduler';
    get('#task-load-error').hidden = false;
  }
}

function render() {
  const locale = window.BIZ_LANG ?? 'ru';
  const taskDateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  for (const button of nav.children) button.setAttribute('aria-current', button.dataset.area === area ? 'page' : 'false');
  if (!document.body.classList.contains('page-mode') && get('#main-workspace').dataset.workspace === 'tasks') {
    get('#heading').textContent = window.bizAreaLabel?.(area) ?? areas[area] ?? 'Overview';
  }
  const scoped = tasks.filter(task => !area || task.area === area);
  const now = Date.now();
  const attention = new Map(scoped.map(task => [task.id, attentionReason(task, now)]).filter(([, reason]) => reason));
  const metrics = get('#metrics');
  metrics.replaceChildren();
  for (const status of ['scheduled', 'review', 'done']) {
    const card = document.createElement('button');
    const count = document.createElement('strong');
    const label = document.createElement('span');
    count.textContent = scoped.filter(task => task.status === status).length;
    label.textContent = statuses[status];
    card.append(label, count);
    card.setAttribute('aria-pressed', String(filter.value === status));
    card.onclick = () => { filter.value = filter.value === status ? '' : status; render(); };
    metrics.append(card);
  }
  const attentionCard = document.createElement('button');
  const attentionLabel = document.createElement('span');
  const attentionCount = document.createElement('strong');
  attentionLabel.textContent = appL().attention;
  attentionCount.textContent = attention.size;
  attentionCard.append(attentionLabel, attentionCount);
  attentionCard.setAttribute('aria-pressed', String(view.value === 'attention'));
  attentionCard.onclick = () => { filter.value = ''; view.value = view.value === 'attention' ? 'list' : 'attention'; render(); };
  metrics.append(attentionCard);
  const searchTerm = taskSearch.value.trim().toLocaleLowerCase();
  const emptyListState = searchTerm || filter.value || taskDateFilter.value ? 'filtered' : 'empty';
  const [start, end] = taskDateRange(taskDateFilter.value, now);
  let visible = scoped.filter(task => (!filter.value || task.status === filter.value) &&
    (!taskDateFilter.value || (task.due >= start && task.due < end)) &&
    (!searchTerm || [task.title, window.bizAreaLabel?.(task.area), areas[task.area], task.draft]
      .some(s => String(s || '').toLocaleLowerCase().includes(searchTerm))))
    .sort((a, b) => a.due - b.due);
  const calendar = view.value === 'calendar';
  const kanban = view.value === 'kanban';
  const history = view.value === 'history';
  const needsAttention = view.value === 'attention';
  get('#calendar-range').hidden = !calendar;
  const isMonth = calendarPeriod.value === 'month';
  { const q = appL().queue; get('#queue').textContent = { calendar: isMonth ? q.calendarMonth : q.calendarWeek, kanban: q.kanban, history: q.history, attention: q.attention, list: q.list }[view.value]; }
  if (needsAttention) {
    visible = visible.filter(task => attention.has(task.id)).sort((a, b) => attention.get(a.id).priority - attention.get(b.id).priority || a.due - b.due);
  }
  let calendarStart;
  let calendarEnd;
  if (calendar) {
    const start = calendarDate.value ? new Date(calendarDate.value + 'T00:00:00') : new Date();
    start.setHours(0, 0, 0, 0);
    if (isMonth) {
      start.setDate(1);
      const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
      calendarStart = +start;
      calendarEnd = +end;
    } else {
      start.setDate(start.getDate() - (start.getDay() + 6) % 7);
      const end = new Date(start);
      end.setDate(end.getDate() + 7);
      calendarStart = +start;
      calendarEnd = +end;
    }
  }
  const list = get('#tasks');
  list.replaceChildren();
  list.classList.toggle('kanban-board', kanban);
  if (kanban) {
    const cols = Object.keys(statuses).filter(status => status !== 'cancelled' || visible.some(task => task.status === status));
    for (const statusKey of cols) {
      const col = document.createElement('li');
      col.className = 'kanban-col';
      const colTasks = visible.filter(t => t.status === statusKey);
      const head = document.createElement('div');
      head.className = 'kanban-col-head';
      head.innerHTML = `<span class="badge ${statusKey}"></span><small></small>`;
      head.querySelector('.badge').textContent = statuses[statusKey] || statusKey;
      head.querySelector('small').textContent = String(colTasks.length);
      col.append(head);
      const cardsWrap = document.createElement('div');
      cardsWrap.className = 'kanban-cards';
      for (const task of colTasks) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'kanban-card';
        const titleEl = document.createElement('strong');
        titleEl.textContent = task.title;
        const metaEl = document.createElement('span');
        metaEl.textContent = [window.bizAreaLabel?.(task.area) ?? areas[task.area], taskDateFormat.format(task.due)].filter(Boolean).join(' · ');
        card.append(titleEl, metaEl);
        if (attention.has(task.id)) {
          const warn = document.createElement('small');
          warn.className = 'kanban-warn';
          warn.textContent = '⚠ ' + attention.get(task.id).label;
          card.append(warn);
        }
        card.onclick = () => open(task);
        cardsWrap.append(card);
      }
      col.append(cardsWrap);
      list.append(col);
    }
    renderEmptyTasks(visible.length, emptyListState);
    return;
  }
  let entries = history
    ? visible.flatMap(task => (task.history ?? []).map(event => ({ task, event }))).sort((a, b) => b.event.at - a.event.at)
    : visible.map(task => ({ task }));
  if (calendar) {
    const publications = visible.flatMap(task => {
      return Object.entries(taskPublications(task)).flatMap(([channelId, publication]) => {
        const at = publication?.state === 'scheduled' ? publication.due : (publication?.scheduledFor ?? (['published', 'verified'].includes(publication?.state) ? publication.at : undefined));
        return Number.isFinite(at) ? [{ task, at, publication, channelId }] : [];
      });
    });
    entries = entries.filter(({ task }) => !isWaiting(task));
    entries = [...entries, ...publications].filter(({ task, at = task.due }) => at >= calendarStart && at < calendarEnd)
      .sort((a, b) => (a.at ?? a.task.due) - (b.at ?? b.task.due));
  }
  let lastDay;
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'full' });
  for (const { task, event, at = task.due, publication, channelId } of entries) {
    if (calendar) {
      const day = dateFormat.format(at);
      if (day !== lastDay) {
        const divider = document.createElement('li');
        divider.className = 'calendar-day';
        divider.textContent = day;
        list.append(divider);
        lastDay = day;
      }
    }
    const item = document.createElement('li');
    const button = document.createElement('button');
    const name = document.createElement('strong');
    const details = document.createElement('span');
    const status = document.createElement('span');
    name.textContent = task.title;
    const taskArea = window.bizAreaLabel?.(task.area) ?? areas[task.area];
    details.textContent = [taskArea, taskDateFormat.format(task.due), task.repeat && 'Every ' + task.repeat + ' d'].filter(Boolean).join(' · ');
    if (event) details.textContent = [taskArea, taskDateFormat.format(event.at), event.note].filter(Boolean).join(' · ');
    if (publication) details.textContent = [socialChannelLabels[channelId] ?? channelId ?? 'Telegram', publication.destination, taskDateFormat.format(at)].filter(Boolean).join(' · ');
    if (needsAttention) details.textContent += ' · ' + attention.get(task.id).label;
    status.textContent = publication ? eventNames[(channelId === 'telegram' ? 'telegram_' : 'social_') + publication.state] : event ? eventNames[event.type] :
      isWaiting(task) ? eventNames.step_waiting : statuses[task.status];
    status.className = 'badge ' + task.status;
    const description = document.createElement('div');
    description.append(name, details);
    button.append(description, status);
    button.onclick = () => open(task);
    item.append(button);
    list.append(item);
  }
  renderEmptyTasks(entries.length, calendar ? 'calendar' : history ? 'history' : needsAttention ? 'attention' : emptyListState);
}

export function attentionReason(task, now) {
  if (isWaiting(task)) return;
  if (['done', 'cancelled'].includes(task.status)) return;
  const pubEntries = Object.entries(taskPublications(task));
  const brokenPub = pubEntries.find(([, pub]) => ['unknown', 'rejected', 'blocked'].includes(pub?.state));
  if (brokenPub) {
    const [channelId, pub] = brokenPub;
    const label = eventNames[(channelId === 'telegram' ? 'telegram_' : 'social_') + pub.state];
    return { priority: 0, label: channelId === 'telegram' ? label : (socialChannelLabels[channelId] ?? channelId) + ': ' + label };
  }
  if (['unknown', 'rejected', 'blocked'].includes(task.cmsPublication?.state)) {
    return { priority: 0, label: eventNames['cms_' + task.cmsPublication.state] };
  }
  if (task.searchReport?.state === 'failed') return { priority: 0, label: eventNames.search_failed };
  if (task.aiDraft?.state === 'failed') return { priority: 0, label: eventNames.ai_failed };
  if (task.signature?.provider === 'dropbox' && (task.signature.checkError || ['unknown', 'rejected'].includes(task.signature.state))) {
    return { priority: 0, label: task.signature.checkError ?? eventNames['dropbox_' + task.signature.state] };
  }
  if (['pending', 'running'].includes(task.aiDraft?.state)) return;
  if (task.searchReport?.state === 'pending') return;
  if (pubEntries.some(([, pub]) => ['scheduled', 'sending'].includes(pub?.state))) return;
  if (task.result?.error) return { priority: 0, label: 'Preparation failed' };
  if (task.due <= now - 86_400_000) return { priority: 1, label: 'Over 24 hours since start' };
  if (task.status === 'revision') return { priority: 2, label: 'Needs changes' };
  if (task.status === 'review') return { priority: 3, label: 'Needs review' };
  if (task.signature?.testMode && ['signed', 'declined'].includes(task.signature.state)) return { priority: 4, label: 'Test complete. Ready to prepare a live request' };
  if (task.status === 'approved' && task.documentKind === 'contract' && !['signed', 'declined'].includes(task.signature?.state)) {
    return { priority: 4, label: task.signature?.state === 'sent' ? 'Check signing status' : 'Mark the contract as sent' };
  }
  if (task.status === 'approved') return { priority: 4, label: 'Ready to complete' };
}

function isWaiting(task) {
  return task?.status === 'scheduled' && task.process?.dependsOn && task.process.releasedAt === undefined;
}

let editorVersion = 0;
function open(task, preset = {}) {
  editing = task;
  form.reset();
  get('#error').textContent = '';
  get('#dialog-title').textContent = task?.title ?? 'New task';
  for (const name of ['title', 'area', 'due', 'repeat', 'automate']) {
    fields[name].closest('label').hidden = Boolean(task);
    fields[name].disabled = Boolean(task);
  }
  fields.area.value = preset.area || area || 'social';
  fields.documentKind.value = task?.documentKind ?? preset.documentKind ?? 'quote';
  get('#document-kind-field').hidden = Boolean(task) || fields.area.value !== 'deals';
  get('#ai-options').hidden = Boolean(task);
  if (preset.inputs?.backlink) fields.aiEnabled.checked = true;
  updateAiOptions();
  fields.title.value = (preset.title ?? '').slice(0, 160);
  if (preset.repeat) fields.repeat.value = String(preset.repeat);
  if (preset.inputs) fields.inputs.value = JSON.stringify(preset.inputs, null, 2);
  const selectedDeal = task?.dealId ?? preset.deal?.id ?? '';
  fields.dealId.replaceChildren(new Option('No deal', ''));
  if (selectedDeal) fields.dealId.add(new Option(preset.deal?.title ?? 'Linked deal', selectedDeal));
  fields.dealId.value = selectedDeal;
  fields.dealId.disabled = true;
  const version = ++editorVersion;
  void fetch('/api/deals').then(async response => {
    if (!response.ok) return;
    const { deals } = await response.json();
    if (!editor.open || version !== editorVersion) return;
    fields.dealId.replaceChildren(new Option('No deal', ''));
    for (const deal of deals) fields.dealId.add(new Option(deal.title + ' · ' + deal.client, deal.id));
    fields.dealId.value = selectedDeal;
    fields.dealId.disabled = Boolean(task?.crmFollowup);
  }).catch(() => {});
  fields.automate.checked = Boolean(task?.inputs ?? (preset.automate ?? preset.inputs));
  get('#workflow-inputs').hidden = Boolean(task) || !fields.automate.checked;
  get('#workflow-result').hidden = !task?.result;
  get('#workflow-result').open = Boolean(task?.result?.error);
  if (task?.result) {
    get('#workflow-summary').textContent = 'Automation result · ' + format.format(task.result.at);
    get('#workflow-output').textContent = task.result.error ?? task.result.draft;
  }
  fields.draft.closest('label').hidden = !task;
  fields.draft.value = task?.draft ?? '';
  updateCharCount();
  const fixedDraft = ['approved', 'done', 'cancelled'].includes(task?.status);
  const searchPending = task?.searchReport?.state === 'pending';
  const aiPending = ['pending', 'running'].includes(task?.aiDraft?.state);
  const preparationPending = searchPending || aiPending;
  showAiDraft(task, fixedDraft, aiPending);
  const searchSection = get('#task-seo-report');
  searchSection.hidden = !task?.searchReport;
  searchSection.open = !searchSection.hidden;
  get('#task-seo-output').textContent = searchReportText(task?.searchReport);
  get('#reload-seo-task').hidden = !searchPending;
  const auditActions = task?.area === 'seo' && typeof task.inputs?.auditFindings === 'string'
    ? task.inputs.auditFindings.trim() : '';
  get('#task-seo-audit').hidden = !auditActions;
  get('#task-seo-audit-url').textContent = auditActions ? task.inputs.url || '' : '';
  get('#task-seo-audit-actions').textContent = auditActions;
  const canRerun = Boolean((task?.inputs || task?.aiEnabled) && !preparationPending && ['review', 'revision'].includes(task.status));
  get('#workflow-rerun').hidden = !canRerun;
  get('#workflow-rerun').open = Boolean(canRerun && task.result?.error);
  fields.rerunInputs.value = canRerun ? JSON.stringify(task.inputs ?? {}, null, 2) : '';
  get('#use-result').hidden = !task?.result?.draft || fixedDraft || task.draft === task.result.draft;
  const quote = get('#print-quote');
  const contract = task?.documentKind === 'contract';
  const signature = task?.signature;
  const signatureState = signature?.state;
  const externalSignature = signature?.provider === 'dropbox';
  const signatureOpen = contract && task.status === 'approved';
  get('#signature-panel').hidden = !contract || !['approved', 'done'].includes(task.status);
  get('#signature-status').textContent = signature
    ? [eventNames[(externalSignature ? 'dropbox_' : 'signature_') + signature.state], 'Version ' + signature.version, signature.reference].filter(Boolean).join(' · ')
    : 'Send the contract by the agreed method and record the outcome here.';
  get('#signature-reference-field').hidden = !signatureOpen || externalSignature || ['signed', 'declined'].includes(signatureState);
  get('#signature-sent').hidden = !signatureOpen || Boolean(signatureState);
  get('#signature-signed').hidden = get('#signature-declined').hidden = !signatureOpen || externalSignature || signatureState !== 'sent';
  quote.hidden = task?.area !== 'deals' || !['approved', 'done'].includes(task.status);
  if (quote.hidden) quote.removeAttribute('href');
  else {
    quote.textContent = contract ? 'Open contract for printing' : 'Open quote for printing';
    quote.href = '/api/tasks/' + encodeURIComponent(task.id) + '/document';
  }
  fields.draft.readOnly = fixedDraft;
  taskAction('save').hidden = fixedDraft;
  const pubStates = Object.values(taskPublications(task)).map(pub => pub?.state).filter(Boolean);
  const cmsState = task?.cmsPublication?.state;
  taskAction('done').hidden = preparationPending || (contract && (signature?.testMode || !['signed', 'declined'].includes(signatureState))) ||
    pubStates.some(state => ['scheduled', 'sending', 'unknown'].includes(state)) ||
    ['sending', 'unknown'].includes(cmsState) ||
    (task?.status !== 'approved' && !(task?.status === 'review' && !['social', 'deals'].includes(task.area)));
  taskAction('approve').hidden = preparationPending || task?.status !== 'review';
  taskAction('revise').hidden = preparationPending || !['review', 'approved'].includes(task?.status) ||
    ['sending', 'unknown', 'sent', 'signed'].includes(signatureState) ||
    ['sending', 'unknown', 'published', 'verified'].includes(cmsState) ||
    pubStates.some(state => ['scheduled', 'sending', 'unknown', 'published', 'verified'].includes(state));
  taskAction('resubmit').hidden = preparationPending || task?.status !== 'revision';
  get('#review-note').hidden = !['review', 'approved', 'revision'].includes(task?.status);
  get('#task-history').hidden = !task?.history?.length;
  get('#task-process').hidden = !task?.process;
  get('#task-process').open = Boolean(isWaiting(task) || task?.process?.handoff);
  if (task?.process) {
    const step = task.process;
    get('#task-process-title').textContent = step.title + ' · step ' + step.step + ' of ' + step.total;
    get('#task-process-status').textContent = isWaiting(task) ? 'Starts after completion of: ' + step.previousTitle :
      step.releasedAt === undefined ? '' : 'Previous step result: ' + step.previousTitle;
    get('#task-process-handoff').textContent = step.handoff ?? '';
  }
  const events = get('#task-events');
  events.replaceChildren();
  for (const event of [...(task?.history ?? [])].reverse()) {
    const item = document.createElement('li');
    item.textContent = [format.format(event.at), eventNames[event.type], event.note].filter(Boolean).join(' · ');
    events.append(item);
  }
  get('#cancel-task').hidden = task?.status !== 'scheduled';
  editor.showModal();
  void showSocial(task, version);
  void showCms(task, version);
  void showDropbox(task, version);
}

const dropbox = get('#dropbox-sign-panel');
const dropboxStatus = get('#dropbox-status');
const dropboxInputs = ['#dropbox-name', '#dropbox-email', '#dropbox-second-name', '#dropbox-second-email'].map(get);
const dropboxButtons = [...dropbox.querySelectorAll('button')];
let dropboxTestMode = true;

async function showDropbox(task, version) {
  const signature = task?.signature?.provider === 'dropbox' ? task.signature : undefined;
  const state = signature?.state;
  dropbox.hidden = task?.documentKind !== 'contract' || (!signature && (task.status !== 'approved' || task.signature));
  dropbox.open = Boolean(signature);
  get('#dropbox-send-fields').hidden = true;
  get('#dropbox-recovery').hidden = state !== 'unknown';
  get('#dropbox-refresh').hidden = state !== 'sent';
  get('#dropbox-reset').hidden = !signature?.testMode || !['signed', 'declined'].includes(state);
  const download = get('#dropbox-download');
  download.hidden = state !== 'signed';
  download.removeAttribute('href');
  if (state === 'signed') download.href = '/api/tasks/' + encodeURIComponent(task.id) + '/dropbox-sign/pdf';
  if (dropbox.hidden) return;
  dropboxStatus.textContent = signature
    ? [signature.testMode ? 'Test mode' : 'Live mode', eventNames['dropbox_' + state], signature.requestId, signature.checkError].filter(Boolean).join(' · ')
    : 'Checking settings…';
  if (state && !['rejected', 'absent'].includes(state)) return;
  if (task.status !== 'approved') return;
  try {
    const response = await fetch('/api/dropbox-sign');
    if (!response.ok) throw new Error();
    const { configured, testMode } = await response.json();
    if (!editor.open || version !== editorVersion) return;
    dropboxTestMode = testMode;
    const mode = testMode ? 'Test mode. Dropbox Sign may send an invitation to the specified test address.' : 'Live mode. Recipients will receive the contract for signature.';
    const message = configured ? mode : 'Add a Dropbox Sign profile with an API_KEY key in integration settings.';
    dropboxStatus.textContent = (signature ? (eventNames['dropbox_' + state] + (signature.code ? ' (HTTP ' + signature.code + ')' : '') + '. ') : '') + message;
    get('#dropbox-send-fields').hidden = !configured;
  } catch {
    if (editor.open && version === editorVersion) dropboxStatus.textContent = 'Could not check Dropbox Sign settings.';
  }
}

function base64File(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the PDF'));
    reader.onload = () => resolve(String(reader.result).split(',', 2)[1]);
    reader.readAsDataURL(file);
  });
}

async function updateDropbox(buildInput) {
  const task = editing;
  const version = editorVersion;
  dropboxButtons.forEach(button => { button.disabled = true; });
  try {
    const input = await buildInput();
    if (!input || !editor.open || version !== editorVersion) return;
    const updated = await api('/' + task.id + '/dropbox-sign', 'POST', { version: task.quote.version, ...input });
    if (editor.open && version === editorVersion) {
      editor.close();
      open(updated);
      dropbox.open = true;
    }
    await refresh();
  } catch (error) {
    if (editor.open && version === editorVersion) dropboxStatus.textContent = error.message;
  } finally {
    dropboxButtons.forEach(button => { button.disabled = false; });
  }
}

get('#dropbox-send').onclick = () => void updateDropbox(async () => {
  const file = get('#dropbox-pdf').files[0];
  if (!file || file.size > 8 * 1024 * 1024) throw new Error('Choose a PDF of the approved version up to 8 MB');
  const [name, email, secondName, secondEmail] = dropboxInputs.map(field => field.value.trim());
  if (!name || !email || !dropboxInputs[1].checkValidity() ||
      ((secondName || secondEmail) && (!secondName || !secondEmail || !dropboxInputs[3].checkValidity()))) {
    throw new Error('Enter the name and email of each signer');
  }
  const signers = [{ name, email }];
  if (secondEmail) signers.push({ name: secondName, email: secondEmail });
  const mode = dropboxTestMode ? 'Test send' : 'Live send';
  if (!window.confirm(mode + ': send "' + file.name + '" as contract version ' + editing.quote.version + ' to ' + signers.map(signer => signer.email).join(', ') + '?')) return;
  return { action: 'send', confirmed: true, testMode: dropboxTestMode, signers, pdf: await base64File(file) };
});
get('#dropbox-refresh').onclick = () => void updateDropbox(() => ({ action: 'refresh' }));
get('#dropbox-recover').onclick = () => void updateDropbox(() => ({ action: 'recover', requestId: get('#dropbox-request-id').value.trim() }));
get('#dropbox-absent').onclick = () => {
  if (window.confirm('Have you checked Dropbox Sign and confirmed no request exists for this contract?')) {
    void updateDropbox(() => ({ action: 'confirm-absent', confirmed: true }));
  }
};
get('#dropbox-reset').onclick = () => void updateDropbox(() => ({ action: 'reset-test' }));

function updateAiOptions() {
  const enabled = fields.aiEnabled.checked;
  get('#ai-provider-field').hidden = !enabled;
  get('#ai-search-option').hidden = !enabled || !['seo', 'research', 'strategy'].includes(fields.area.value);
  get('#ai-input-help').hidden = !enabled;
}

function showAiDraft(task, fixedDraft, pending) {
  const result = task?.aiDraft;
  const section = get('#task-ai-result');
  section.hidden = !result;
  section.open = Boolean(result);
  get('#reload-ai-task').hidden = !pending;
  get('#use-ai-draft').hidden = fixedDraft || !result?.draft;
  const output = get('#task-ai-output');
  output.textContent = result?.error ?? (pending ? 'The scheduler is preparing the draft. Refresh the card afterwards.' : result?.draft ?? '');
  if (!result?.sources?.length) return;
  output.replaceChildren();
  const sources = new Map(result.sources.map(source => [String(source.number), source]));
  const pieces = (result.annotatedText ?? result.draft).split(/(\[(?:Source|Источник) \d+\])/u);
  for (const text of pieces) {
    const source = sources.get(text.match(/^\[(?:Source|Источник) (\d+)\]$/u)?.[1]);
    if (!source) { output.append(text); continue; }
    const link = document.createElement('a');
    link.textContent = text;
    link.title = source.title;
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    output.append(link);
  }
}

function searchReportText(value) {
  if (!value) return '';
  if (value.state === 'pending') return 'The scheduler will load the report. Refresh the card afterwards.';
  if (value.state === 'failed') return value.error;
  const { property, startDate, endDate, totals, queries } = value.report;
  const number = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
  const formatMetric = value => value == null ? '—' : number.format(value);
  return [
    property + ' · ' + startDate + ' — ' + endDate + ' (PT)',
    'Clicks: ' + formatMetric(totals.clicks) + ' · Impressions: ' + formatMetric(totals.impressions),
    'CTR: ' + (totals.ctr == null ? '—' : formatMetric(totals.ctr * 100) + '%') + ' · Position: ' + formatMetric(totals.position),
    ...queries.map(item => item.query + ' · ' + formatMetric(item.clicks) + ' clicks'),
  ].join('\n');
}

const socialCharCount = get('#social-char-count');
const socialPostPanel = get('#social-post');
const socialStatus = get('#social-status');
const socialChannelsList = get('#social-channels-list');
const socialPublishControls = get('#social-publish-controls');
const socialImageUrl = get('#social-image-url');
const socialDue = get('#social-due');
const socialSendButton = get('#social-send');
const socialScheduleButton = get('#social-schedule');
let loadedSocialChannels = [];

function updateCharCount() {
  const show = Boolean(editing && editing.area === 'social');
  socialCharCount.hidden = !show;
  if (!show) return;
  const length = [...fields.draft.value].length;
  socialCharCount.replaceChildren();
  const total = document.createElement('span');
  total.textContent = length + ' chars';
  socialCharCount.append(total);
  for (const [label, limit] of socialChannelLimits) {
    const span = document.createElement('span');
    span.textContent = label + ' ' + length + '/' + limit;
    if (length > limit) span.className = 'over-limit';
    socialCharCount.append(span);
  }
}
fields.draft.addEventListener('input', updateCharCount);

function channelCanPublish(state) {
  return !state || ['rejected', 'absent', 'cancelled', 'blocked'].includes(state);
}

function selectedSocialChannels() {
  return [...socialChannelsList.querySelectorAll('input[type="checkbox"]:checked:not(:disabled)')].map(input => input.value);
}

function renderSocialChannels(task, channels) {
  const pubs = taskPublications(task);
  socialChannelsList.replaceChildren();
  let anySelectable = false;
  for (const channel of channels) {
    const pub = pubs[channel.id];
    const state = pub?.state;
    const selectable = task.status === 'approved' && channel.configured && channelCanPublish(state);
    if (selectable) anySelectable = true;

    const li = document.createElement('li');
    li.className = 'social-channel-row';

    const head = document.createElement('div');
    head.className = 'social-channel-head';
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = channel.id;
    checkbox.disabled = !selectable;
    label.append(checkbox, channel.label + (channel.destination ? ' · ' + channel.destination : ''));
    head.append(label);

    if (state) {
      const badge = document.createElement('span');
      badge.className = 'badge ' + (['published', 'verified'].includes(state) ? 'done' : ['rejected', 'unknown', 'blocked'].includes(state) ? 'revision' : 'review');
      badge.textContent = eventNames[(channel.id === 'telegram' ? 'telegram_' : 'social_') + state] ?? state;
      head.append(badge);
    }
    li.append(head);

    const meta = document.createElement('div');
    meta.className = 'social-channel-meta';
    if (!channel.configured && !pub) {
      meta.textContent = 'Not configured. ' + channel.setupHint;
    } else if (pub) {
      const parts = [
        state === 'scheduled' && pub.due ? 'Scheduled for ' + format.format(pub.due) : null,
        pub.messageId ? 'Message #' + pub.messageId : (pub.postId ? 'ID ' + pub.postId : null),
        pub.code ? 'Code ' + pub.code : null,
        pub.error || null,
        state === 'unknown' ? 'Check the platform before resending.' : null,
      ].filter(Boolean);
      if (parts.length) meta.append(parts.join(' · '));
      if (pub.postUrl) {
        if (parts.length) meta.append(' · ');
        const link = document.createElement('a');
        link.href = pub.postUrl;
        link.target = '_blank';
        link.rel = 'noopener';
        link.textContent = 'Open post';
        meta.append(link);
      }
    } else {
      meta.textContent = 'Limit: ' + channel.maxLength + ' chars' + (channel.requiresImage ? ' · image URL required' : '');
    }
    if (meta.childNodes.length) li.append(meta);

    if (task.status === 'approved' && (state === 'scheduled' || state === 'unknown')) {
      const actions = document.createElement('div');
      actions.className = 'social-channel-actions';
      if (state === 'scheduled') {
        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.textContent = 'Unschedule';
        cancelBtn.onclick = () => void updateSocial({ action: 'cancel', channel: channel.id });
        actions.append(cancelBtn);
      }
      if (state === 'unknown') {
        const foundBtn = document.createElement('button');
        foundBtn.type = 'button';
        foundBtn.textContent = 'Post is published';
        foundBtn.onclick = () => void updateSocial({ action: 'resolve', channel: channel.id, resolve: 'found' });
        const absentBtn = document.createElement('button');
        absentBtn.type = 'button';
        absentBtn.textContent = 'Post is missing';
        absentBtn.onclick = () => {
          if (window.confirm('Have you checked ' + channel.label + ' and confirmed the post is missing?')) {
            void updateSocial({ action: 'resolve', channel: channel.id, resolve: 'absent' });
          }
        };
        actions.append(foundBtn, absentBtn);
      }
      li.append(actions);
    }
    socialChannelsList.append(li);
  }
  socialPublishControls.hidden = !anySelectable;
}

async function showSocial(task, version) {
  loadedSocialChannels = [];
  socialChannelsList.replaceChildren();
  socialPublishControls.hidden = true;
  socialDue.value = '';
  socialImageUrl.value = task?.socialImageUrl ?? '';
  const hasPubs = Object.keys(taskPublications(task)).length > 0;
  socialPostPanel.hidden = task?.area !== 'social' || (!hasPubs && task.status !== 'approved');
  if (socialPostPanel.hidden) return;
  socialStatus.textContent = 'Loading channels…';
  try {
    const response = await fetch('/api/social/channels');
    if (!response.ok) throw new Error();
    const { channels } = await response.json();
    if (!editor.open || editorVersion !== version) return;
    loadedSocialChannels = channels;
    const configuredCount = channels.filter(item => item.configured).length;
    socialStatus.textContent = configuredCount
      ? ''
      : 'No social channels configured yet. Add Telegram, LinkedIn, Facebook, Instagram or X in Integration settings.';
    renderSocialChannels(task, channels);
  } catch {
    if (editor.open && editorVersion === version) socialStatus.textContent = 'Could not load social channel settings.';
  }
}

async function updateSocial(data) {
  const task = editing;
  const version = editorVersion;
  const buttons = [...socialPostPanel.querySelectorAll('button')];
  buttons.forEach(button => { button.disabled = true; });
  socialStatus.textContent = data.action === 'publish' ? 'Publishing…' : '';
  try {
    const updated = await api('/' + task.id + '/social', 'POST', data);
    if (editor.open && editorVersion === version) {
      editor.close();
      open(updated);
    }
    await refresh();
  } catch (error) {
    if (editor.open && editorVersion === version) socialStatus.textContent = error.message;
  } finally {
    buttons.forEach(button => { button.disabled = false; });
  }
}

socialSendButton.onclick = () => {
  const channels = selectedSocialChannels();
  if (!channels.length) {
    socialStatus.textContent = 'Select at least one configured channel.';
    return;
  }
  const names = channels.map(id => socialChannelLabels[id] ?? id).join(', ');
  if (window.confirm('Publish the approved text to: ' + names + '?')) {
    void updateSocial({
      action: 'publish',
      channels,
      baseDraft: editing.draft,
      imageUrl: socialImageUrl.value.trim(),
    });
  }
};

socialScheduleButton.onclick = () => {
  const channels = selectedSocialChannels();
  if (!channels.length) {
    socialStatus.textContent = 'Select at least one configured channel.';
    return;
  }
  const due = new Date(socialDue.value);
  if (!Number.isFinite(+due) || +due <= Date.now()) {
    socialStatus.textContent = 'Enter a future publication date and time.';
    return;
  }
  const names = channels.map(id => socialChannelLabels[id] ?? id).join(', ');
  if (window.confirm('Schedule publication to ' + names + ' at ' + format.format(due) + '?')) {
    void updateSocial({
      action: 'schedule',
      channels,
      baseDraft: editing.draft,
      imageUrl: socialImageUrl.value.trim(),
      scheduledAt: due.toISOString(),
    });
  }
};

const cmsPanel = get('#cms-publish');
const cmsStatus = get('#cms-status');
const cmsControls = get('#cms-controls');
const cmsPlatform = get('#cms-platform');
const cmsMode = get('#cms-mode');
const cmsSlug = get('#cms-slug');
const cmsExcerpt = get('#cms-excerpt');
const cmsSendButton = get('#cms-send');
const cmsUnknownActions = get('#cms-unknown-actions');
const cmsFoundButton = get('#cms-found');
const cmsAbsentButton = get('#cms-absent');

async function showCms(task, version) {
  cmsControls.hidden = true;
  cmsUnknownActions.hidden = true;
  cmsSlug.value = '';
  cmsExcerpt.value = '';
  cmsPanel.hidden = task?.area !== 'seo' || (!task.cmsPublication && task.status !== 'approved');
  if (cmsPanel.hidden) return;
  const pub = task.cmsPublication;
  const state = pub?.state;
  cmsStatus.replaceChildren();
  if (pub) {
    const parts = [
      eventNames['cms_' + state] ?? state,
      pub.platform,
      pub.destination,
      pub.cmsStatus && 'Mode: ' + pub.cmsStatus,
      pub.postId && 'ID ' + pub.postId,
      pub.backlink && 'Backlink: ' + pub.backlink.target,
      pub.code && 'Code ' + pub.code,
      pub.error,
    ].filter(Boolean).join(' · ');
    cmsStatus.append(parts);
    if (pub.postUrl) {
      cmsStatus.append(' · ');
      const link = document.createElement('a');
      link.href = pub.postUrl;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = 'Open in CMS';
      cmsStatus.append(link);
    }
    if (state === 'unknown') {
      cmsStatus.append('. Check the CMS before resending.');
      cmsUnknownActions.hidden = task.status !== 'approved';
    }
  } else {
    cmsStatus.textContent = 'Loading CMS platforms…';
  }
  if (task.status !== 'approved' || (state && !['rejected', 'absent', 'blocked'].includes(state))) return;
  try {
    const response = await fetch('/api/cms/platforms');
    if (!response.ok) throw new Error();
    const { platforms } = await response.json();
    if (!editor.open || editorVersion !== version) return;
    cmsPlatform.replaceChildren();
    const configured = platforms.filter(item => item.configured);
    for (const item of configured) {
      cmsPlatform.add(new Option(item.label + ' · ' + item.destination, item.id));
    }
    if (configured.length) {
      if (!pub) {
        const backlink = task.inputs?.backlink;
        cmsStatus.textContent = backlink
          ? `Placement on ${backlink.domain} · link to ${backlink.target || 'target URL required'}`
          : 'Ready to send approved article to your CMS.';
      }
      cmsControls.hidden = false;
    } else if (!pub) {
      cmsStatus.textContent = 'Configure WordPress, Shopify, or Webflow in Integration settings to publish articles.';
    }
  } catch {
    if (editor.open && editorVersion === version && !pub) cmsStatus.textContent = 'Could not load CMS settings.';
  }
}

async function updateCms(data) {
  const task = editing;
  const version = editorVersion;
  const buttons = [cmsSendButton, cmsFoundButton, cmsAbsentButton];
  buttons.forEach(button => { button.disabled = true; });
  cmsStatus.textContent = data.action === 'publish' ? 'Sending to CMS…' : '';
  try {
    const updated = await api('/' + task.id + '/cms', 'POST', data);
    if (editor.open && editorVersion === version) {
      editor.close();
      open(updated);
    }
    await refresh();
  } catch (error) {
    if (editor.open && editorVersion === version) cmsStatus.textContent = error.message;
  } finally {
    buttons.forEach(button => { button.disabled = false; });
  }
}

cmsSendButton.onclick = () => {
  const platform = cmsPlatform.value;
  if (!platform) return;
  const modeLabel = cmsMode.value === 'publish' ? 'publish live' : 'save as a draft';
  if (window.confirm('Send the approved article to ' + platform + ' (' + modeLabel + ')?')) {
    void updateCms({
      action: 'publish',
      platform,
      publishStatus: cmsMode.value,
      slug: cmsSlug.value.trim(),
      excerpt: cmsExcerpt.value.trim(),
      baseDraft: editing.draft,
    });
  }
};
cmsFoundButton.onclick = () => void updateCms({ action: 'resolve', resolve: 'found' });
cmsAbsentButton.onclick = () => {
  if (window.confirm('Have you checked the CMS and confirmed the article is missing?')) {
    void updateCms({ action: 'resolve', resolve: 'absent' });
  }
};

async function submit(update) {
  const buttons = [...form.querySelectorAll('footer button, #rerun, #use-result, #signature-panel button')];
  buttons.forEach(button => { button.disabled = true; });
  try {
    if (editing) {
      const draft = fields.draft.value;
      const updated = await api('/' + editing.id, 'PATCH', {
        ...(draft !== editing.draft && { draft, baseDraft: editing.draft }),
        ...(update.decision === 'approve' && { baseDraft: editing.draft }),
        ...(!fields.dealId.disabled && fields.dealId.value !== (editing.dealId ?? '') && { dealId: fields.dealId.value }),
        ...update,
      });
      if (update.rerun || update.signatureState) {
        editor.close();
        open(updated);
        if (update.rerun) get('#workflow-result').open = true;
        await refresh();
        return;
      }
    }
    else await api('', 'POST', {
      title: fields.title.value, area: fields.area.value, repeat: fields.repeat.value,
      dealId: fields.dealId.value,
      documentKind: fields.documentKind.value,
      due: fields.due.value ? new Date(fields.due.value).toISOString() : '',
      aiEnabled: fields.aiEnabled.checked,
      ...(fields.aiEnabled.checked && fields.aiProvider.value && { aiProvider: fields.aiProvider.value }),
      aiSearch: !get('#ai-search-option').hidden && fields.aiSearch.checked,
      ...(fields.automate.checked && { inputs: parseInputs() }),
    });
    editor.close();
    if (!editing) filter.value = '';
    await refresh();
  } catch (error) {
    get('#error').textContent = error.message;
  } finally {
    buttons.forEach(button => { button.disabled = false; });
  }
}

function parseInputs() {
  try { return JSON.parse(fields.inputs.value || '{}'); }
  catch { throw new Error('Fix the JSON syntax in the input data.'); }
}

fields.automate.onchange = () => { get('#workflow-inputs').hidden = !fields.automate.checked; };
fields.area.onchange = () => {
  get('#document-kind-field').hidden = fields.area.value !== 'deals';
  updateAiOptions();
};
fields.aiEnabled.onchange = updateAiOptions;
get('#workflow-example').onclick = async () => {
  try {
    const requestedArea = fields.area.value;
    if (requestedArea === 'deals' && fields.documentKind.value === 'contract') {
      fields.inputs.value = JSON.stringify({
        scope: 'Scope of work', timeline: 'Timeline and milestones', terms: 'Agreed price and payment terms',
        acceptance: 'Delivery and acceptance terms',
      }, null, 2);
      return;
    }
    const response = await fetch('/api/workflows');
    if (!response.ok) throw new Error();
    const examples = await response.json();
    if (editor.open && !editing && fields.area.value === requestedArea) {
      fields.inputs.value = JSON.stringify(examples[requestedArea], null, 2);
      get('#error').textContent = '';
    }
  } catch { get('#error').textContent = 'Could not load the example.'; }
};

get('#retry-tasks').onclick = refresh;
get('#add').onclick = () => open();
get('#add-first-task').onclick = () => open();
document.addEventListener('crm:open-task', event => open(event.detail.task, event.detail));
document.addEventListener('process:task', event => open(event.detail));
document.addEventListener('seo:schedule', event => open(undefined, {
  area: 'seo', title: 'Weekly Google Search Console report', repeat: 7, inputs: { searchConsoleDays: event.detail.days },
}));
document.addEventListener('outreach:task', event => open(undefined, {
  area: 'seo',
  title: 'Guest article for ' + event.detail.domain,
  inputs: {
    keyword: event.detail.anchorText || event.detail.domain,
    url: event.detail.targetPage || '',
    ...(event.detail.type === 'guest_post' && {
      backlink: { domain: event.detail.domain, target: event.detail.targetPage, anchor: event.detail.anchorText },
    }),
    prospect: event.detail.domain,
    contact: event.detail.contactEmail || event.detail.contactName || '',
  },
}));
document.addEventListener('seo:audit-task', event => {
  const { title, ...inputs } = event.detail ?? {};
  open(undefined, { area: 'seo', title: title || 'Address HTML audit findings', inputs });
});
get('#task-seo-audit-repeat').onclick = () => {
  document.dispatchEvent(new CustomEvent('seo:verify-audit', { detail: { url: editing?.inputs?.url } }));
};
get('#reload-seo-task').onclick = get('#reload-ai-task').onclick = async () => {
  const version = editorVersion;
  const current = editing;
  await refresh();
  if (!editor.open || version !== editorVersion) return;
  const updated = tasks.find(task => task.id === current.id);
  if (!updated) return;
  const draft = fields.draft.value;
  editor.close();
  open(updated);
  if (draft !== current.draft) fields.draft.value = draft;
};
get('#use-ai-draft').onclick = () => {
  fields.draft.value = editing.aiDraft.draft;
  fields.draft.focus();
};
for (const action of ['sent', 'signed', 'declined']) {
  get('#signature-' + action).onclick = () => submit({
    signatureState: action, documentVersion: editing.quote?.version, signatureReference: fields.signatureReference.value,
  });
}
get('#close').onclick = () => editor.close();
get('#cancel-task').onclick = () => submit({ cancel: true });
get('#use-result').onclick = () => {
  fields.draft.value = editing.result.draft;
  fields.draft.focus();
};
get('#rerun').onclick = () => {
  let inputs;
  try { inputs = JSON.parse(fields.rerunInputs.value); }
  catch { get('#error').textContent = 'Fix the JSON syntax in the input data.'; return; }
  submit({ rerun: true, inputs });
};
form.onsubmit = event => {
  event.preventDefault();
  const action = event.submitter?.value;
  submit(['approve', 'revise', 'resubmit'].includes(action)
    ? { decision: action, note: fields.note.value }
    : { complete: action === 'done' });
};
render();
refresh();
setInterval(refresh, 5000);

const health = get('#health-dialog');
const healthStatus = get('#health-status');
const healthJobs = get('#health-jobs');
const healthNames = { tasks: 'Tasks', social: 'Social publishing', cms: 'CMS publishing', telegram: 'Telegram', searchConsole: 'Google Search Console', openai: 'AI', dropboxSign: 'Dropbox Sign' };
const healthStates = { ...statuses, pending: 'queued', running: 'running', ready: 'ready', failed: 'failed', sending: 'sending',
  published: 'published', rejected: 'rejected', unknown: 'needs checking', verified: 'verified', absent: 'post missing', blocked: 'stopped',
  sent: 'awaiting signature', signed: 'signed', declined: 'declined' };

async function loadHealth() {
  get('#refresh-health').disabled = true;
  healthStatus.textContent = 'Checking…';
  healthJobs.replaceChildren();
  try {
    const response = await fetch('/api/health');
    if (!response.ok) throw new Error();
    const data = await response.json();
    const latest = data.lastTick ? 'Last cycle: ' + format.format(data.lastTick) : 'The scheduler has not run a cycle yet.';
    const delayed = data.lastTick && Date.now() - data.lastTick > 10000 ? ' The scheduler is responding slowly.' : '';
    healthStatus.textContent = 'Server started ' + format.format(data.startedAt) + '. ' + latest + delayed;
    for (const [key, label] of Object.entries(healthNames)) {
      const item = document.createElement('li');
      const counts = Object.entries(data.jobs[key]).map(([state, count]) => (healthStates[state] ?? state) + ' ' + count);
      item.textContent = label + ' · ' + (counts.join(', ') || 'no records');
      healthJobs.append(item);
    }
  } catch {
    healthStatus.textContent = 'The server did not respond to the diagnostics request.';
  } finally {
    get('#refresh-health').disabled = false;
  }
}
get('#open-health').onclick = () => { health.showModal(); void loadHealth(); };
get('#close-health').onclick = () => health.close();
get('#refresh-health').onclick = loadHealth;

const usage = get('#ai-usage');
const usageDays = get('#ai-usage-days');
const usageStatus = get('#ai-usage-status');
const usageResults = get('#ai-usage-results');
const usageRows = get('#ai-usage-rows');
const budgetStatus = get('#ai-request-budget');
const usd = new Intl.NumberFormat('en', { style: 'currency', currency: 'USD', maximumFractionDigits: 6 });
let usageVersion = 0;

async function loadUsage() {
  const version = ++usageVersion;
  usageResults.hidden = true;
  usageStatus.textContent = 'Loading usage…';
  budgetStatus.textContent = '';
  try {
    const response = await fetch('/api/ai-usage', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ days: Number(usageDays.value) }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    if (version !== usageVersion) return;
    const { rows, budget } = data;
    budgetStatus.textContent = budget.limit === null
      ? budget.used + ' requests reserved in the last 24 hours. No request limit is configured.'
      : budget.used + ' / ' + budget.limit + ' requests reserved in the last 24 hours.' +
        (budget.nextAt === null ? '' : ' Queue resumes at ' + format.format(budget.nextAt) + '.');
    usageRows.replaceChildren();
    for (const row of rows) {
      const tr = document.createElement('tr');
      const cost = row.estimatedUsd === null ? '—' : usd.format(row.estimatedUsd) + (row.priced < row.requests ? ' (partial)' : '');
      const numbers = row.measured ? [row.input, row.cached, row.output].map(value => value.toLocaleString('en')) : ['—', '—', '—'];
      for (const value of [row.model, row.requests, row.failed, ...numbers, cost]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        tr.append(cell);
      }
      usageRows.append(tr);
    }
    usageResults.hidden = !rows.length;
    const partial = rows.some(row => row.measured < row.requests);
    usageStatus.textContent = rows.length ? (partial ? 'Some requests did not return token counts.' : '') : 'No recorded OpenAI requests in this period.';
  } catch {
    if (version === usageVersion) usageStatus.textContent = 'Could not load OpenAI usage.';
  }
}
usage.ontoggle = () => { if (usage.open) void loadUsage(); };
usageDays.onchange = loadUsage;
get('#open-health').addEventListener('click', () => { if (usage.open) void loadUsage(); });

const brief = get('#brief-dialog');
const briefStatus = get('#brief-status');
const briefSections = get('#brief-sections');
const refreshBrief = get('#refresh-brief');
const dayMs = 86_400_000;

function briefItems(target, items, empty) {
  const expanded = target.dataset.expanded === 'true';
  target.replaceChildren();
  if (!items.length) {
    const row = document.createElement('li');
    row.textContent = empty;
    target.append(row);
  }
  const extraRows = [];
  for (const [index, item] of items.entries()) {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = item.label;
    button.onclick = item.open;
    row.append(button);
    if (index >= 10) {
      row.hidden = !expanded;
      extraRows.push(row);
    }
    target.append(row);
  }
  if (extraRows.length) {
    const row = document.createElement('li');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    const showAll = 'Show all ' + items.length;
    toggle.textContent = expanded ? 'Show first 10' : showAll;
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.onclick = () => {
      const expanded = toggle.getAttribute('aria-expanded') !== 'true';
      target.dataset.expanded = String(expanded);
      for (const extra of extraRows) extra.hidden = !expanded;
      toggle.setAttribute('aria-expanded', String(expanded));
      toggle.textContent = expanded ? 'Show first 10' : showAll;
    };
    row.append(toggle);
    target.append(row);
  }
}

function briefTaskItems(current, now) {
  const attention = current.flatMap(task => {
    const reason = attentionReason(task, now);
    return reason ? [{ task, reason }] : [];
  }).sort((a, b) => a.reason.priority - b.reason.priority || a.task.due - b.task.due);
  briefItems(get('#brief-attention'), attention.map(({ task, reason }) => ({
    label: task.title + ' · ' + reason.label, open: () => open(task),
  })), 'No tasks need attention.');
  const publications = current.flatMap(task => Object.entries(taskPublications(task))
    .filter(([, item]) => item?.state === 'scheduled' && item.due <= now + dayMs)
    .map(([channel, item]) => ({ task, channel, due: item.due }))).sort((a, b) => a.due - b.due);
  briefItems(get('#brief-publications'), publications.map(({ task, channel, due }) => ({
    label: task.title + ' · ' + (socialChannelLabels[channel] ?? channel) + ' · ' +
      (due < now ? 'Overdue · ' : '') + format.format(due), open: () => open(task),
  })), 'No publications due in this window.');
}

async function loadBrief() {
  refreshBrief.disabled = true;
  briefSections.hidden = true;
  briefStatus.textContent = 'Loading current operations…';
  try {
    const getJson = async (url, options) => {
      const response = await fetch(url, options);
      if (!response.ok) throw new Error();
      return response.json();
    };
    const [current, report] = await Promise.allSettled([
      getJson('/api/tasks'),
      getJson('/api/deals/analytics', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ days: 0 }) }),
    ]);
    const now = Date.now();
    if (current.status === 'fulfilled') {
      briefTaskItems(current.value, now);
    } else {
      briefItems(get('#brief-attention'), [], 'Could not load tasks.');
      briefItems(get('#brief-publications'), [], 'Could not load publications.');
    }
    if (report.status === 'fulfilled') {
      const stages = Object.fromEntries(report.value.stages.map(item => [item.stage, item.label]));
      briefItems(get('#brief-deals'), report.value.stale.map(deal => ({
        label: deal.title + ' · ' + (stages[deal.stage] ?? deal.stage) + ' · ' + deal.days + ' days',
        open: () => {
          brief.close();
          document.dispatchEvent(new CustomEvent('brief:deal', { detail: deal.id }));
        },
      })), 'No open deals have reached this threshold.');
    } else {
      briefItems(get('#brief-deals'), [], 'Could not load the CRM report.');
    }
    briefSections.hidden = false;
    briefStatus.textContent = current.status === 'fulfilled' && report.status === 'fulfilled'
      ? 'Updated ' + format.format(now) : 'Some sections could not be updated. Refresh to try again.';
  } catch {
    briefStatus.textContent = 'Could not load the operations brief. Refresh to try again.';
  } finally {
    refreshBrief.disabled = false;
  }
}
get('#open-brief').onclick = () => { brief.showModal(); if (!refreshBrief.disabled) void loadBrief(); };
get('#close-brief').onclick = () => brief.close();
refreshBrief.onclick = loadBrief;
editor.addEventListener('close', () => {
  if (!editor.open && brief.open && !refreshBrief.disabled) void loadBrief();
});

const taskViewsKey = 'biz_task_views';
const taskViewsForm = get('#task-views');
const savedTaskView = get('#saved-task-view');
const taskViewName = get('#task-view-name');
const applyTaskView = get('#apply-task-view');
const deleteTaskView = get('#delete-task-view');
const taskViewStatus = get('#task-view-status');

function readTaskViews() {
  try {
    const stored = JSON.parse(localStorage.getItem(taskViewsKey) ?? '[]');
    if (!Array.isArray(stored)) return [];
    return stored.filter(item => typeof item?.name === 'string' && item.name.trim());
  } catch { return []; }
}

function renderTaskViewOptions(selected = savedTaskView.value) {
  savedTaskView.replaceChildren(new Option(taskViewL().saved, ''),
    ...readTaskViews().map(item => new Option(item.name, item.name)));
  savedTaskView.value = selected;
  if (savedTaskView.selectedIndex < 0) savedTaskView.selectedIndex = 0;
  applyTaskView.disabled = deleteTaskView.disabled = !savedTaskView.value;
}

function localizeTaskViews() {
  const labels = taskViewL();
  taskDateFilter.setAttribute('aria-label', labels.dateLabel);
  get('#task-views-label').textContent = labels.saved;
  for (const [index, option] of [...taskDateFilter.options].entries()) option.textContent = labels.dates[index];
  savedTaskView.setAttribute('aria-label', labels.saved);
  taskViewName.placeholder = labels.name;
  taskViewName.setAttribute('aria-label', labels.name);
  applyTaskView.textContent = labels.open;
  deleteTaskView.textContent = labels.remove;
  get('#save-task-view').textContent = labels.save;
  renderTaskViewOptions();
}

function writeTaskViews(items, selected) {
  try {
    localStorage.setItem(taskViewsKey, JSON.stringify(items));
    taskViewStatus.textContent = '';
    renderTaskViewOptions(selected);
    return true;
  } catch {
    taskViewStatus.textContent = taskViewL().unavailable;
    return false;
  }
}

taskViewsForm.onsubmit = event => {
  event.preventDefault();
  const name = taskViewName.value.trim();
  if (!name) {
    taskViewName.value = '';
    taskViewName.reportValidity();
    return;
  }
  const items = readTaskViews();
  if (items.some(item => item.name.toLowerCase() === name.toLowerCase())) {
    taskViewStatus.textContent = taskViewL().duplicate;
    return;
  }
  const entry = { name, area, status: filter.value, mode: view.value, search: taskSearch.value.trim(),
    range: taskDateFilter.value, period: calendarPeriod.value, date: calendarDate.value };
  if (writeTaskViews([...items, entry], name)) taskViewName.value = '';
};
savedTaskView.onchange = () => {
  applyTaskView.disabled = deleteTaskView.disabled = !savedTaskView.value;
  taskViewStatus.textContent = '';
};
applyTaskView.onclick = () => {
  const entry = readTaskViews().find(item => item.name === savedTaskView.value);
  if (!entry) return renderTaskViewOptions();
  area = Object.hasOwn(areas, entry.area) ? entry.area : '';
  filter.value = Object.hasOwn(statuses, entry.status) ? entry.status : '';
  view.value = Object.hasOwn(appL().views, entry.mode) ? entry.mode : 'list';
  taskSearch.value = typeof entry.search === 'string' ? entry.search : '';
  taskDateFilter.value = dateRanges.includes(entry.range) ? entry.range : '';
  calendarPeriod.value = entry.period === 'month' ? 'month' : 'week';
  calendarDate.value = typeof entry.date === 'string' ? entry.date : '';
  taskViewStatus.textContent = '';
  render();
};
deleteTaskView.onclick = () => {
  writeTaskViews(readTaskViews().filter(item => item.name !== savedTaskView.value), '');
};
window.addEventListener('storage', event => {
  if (event.key === taskViewsKey || event.key === null) renderTaskViewOptions();
});
localizeTaskViews();
window.bizRender = () => { applyAppLang(); localizeTaskViews(); render(); };
window.bizRefreshTasks = refresh;
