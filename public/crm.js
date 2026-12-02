const get = selector => document.querySelector(selector);
const dialog = get('#crm-dialog');
const form = get('#deal-form');
const status = get('#crm-status');
const search = get('#deal-search');
const pipelineView = get('#crm-pipeline');
const activityFilter = get('#deal-activity-filter');
const activityStatus = get('#deal-activity-status');
const analytics = get('#deal-analytics');
const analyticsResult = get('#deal-analytics-result');
const period = get('#deal-analytics-period');
const date = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });
let pipeline = {};
let deals = [];
let pipelineTasks;
let pipelineVersion = 0;
let editing;
let analyticsVersion = 0;
let linkedTasksVersion = 0;

const activityLabels = {
  ru: { label: 'Следующее действие', all: 'Все сделки', overdue: 'Просрочено', today: 'На сегодня', missing: 'Без следующего действия', upcoming: 'Запланировано', schedule: 'Назначить контакт', unavailable: 'Не удалось загрузить следующие действия.' },
  uk: { label: 'Наступна дія', all: 'Усі угоди', overdue: 'Прострочено', today: 'На сьогодні', missing: 'Без наступної дії', upcoming: 'Заплановано', schedule: 'Призначити контакт', unavailable: 'Не вдалося завантажити наступні дії.' },
  en: { label: 'Next activity', all: 'All deals', overdue: 'Overdue', today: 'Today', missing: 'No next activity', upcoming: 'Upcoming', schedule: 'Schedule follow-up', unavailable: 'Could not load next activities.' },
  de: { label: 'Nächste Aktivität', all: 'Alle Geschäfte', overdue: 'Überfällig', today: 'Heute', missing: 'Keine nächste Aktivität', upcoming: 'Geplant', schedule: 'Kontakt planen', unavailable: 'Nächste Aktivitäten konnten nicht geladen werden.' },
};
const activityOrder = { overdue: 0, today: 1, missing: 2, upcoming: 3 };

export function nextDealActivities(dealList, taskList, now = new Date()) {
  const openDeals = new Map(dealList.filter(deal => !['won', 'lost'].includes(deal.stage)).map(deal => [deal.id, deal]));
  const next = new Map();
  for (const task of taskList) {
    const deal = openDeals.get(task.dealId);
    if (!deal || !['scheduled', 'review', 'revision', 'approved'].includes(task.status) || !Number.isFinite(task.due)) continue;
    if (task.status === 'scheduled' && task.process?.dependsOn && task.process.releasedAt === undefined) continue;
    if (task.crmFollowup && deal.history?.length && deal.history.at(-1)?.followup?.id !== task.id) continue;
    if (!next.has(deal.id) || task.due < next.get(deal.id).due) next.set(deal.id, task);
  }
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return new Map([...openDeals.keys()].map(id => {
    const task = next.get(id);
    const state = !task ? 'missing' : task.due < today ? 'overdue' : task.due < tomorrow ? 'today' : 'upcoming';
    return [id, { state, task }];
  }));
}

async function api(path, method = 'GET', input) {
  const response = await fetch('/api/' + path, {
    method,
    ...(input && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function button(label, action) {
  const item = document.createElement('button');
  item.type = 'button';
  item.textContent = label;
  item.onclick = action;
  return item;
}

function money(amount, currency) {
  return new Intl.NumberFormat('en', { style: 'currency', currency }).format(amount);
}

function drawPipeline() {
  const term = search.value.trim().toLocaleLowerCase();
  const labels = activityLabels[window.BIZ_LANG] ?? activityLabels.ru;
  const activities = pipelineTasks ? nextDealActivities(deals, pipelineTasks) : new Map();
  activityFilter.setAttribute('aria-label', labels.label);
  activityFilter.disabled = !pipelineTasks;
  const counts = new Map();
  for (const activity of activities.values()) counts.set(activity.state, (counts.get(activity.state) ?? 0) + 1);
  counts.set('attention', (counts.get('missing') ?? 0) + (counts.get('overdue') ?? 0));
  for (const option of activityFilter.options) {
    const label = option.value === 'attention' ? window.bizNavT('dealNeedsAction') : labels[option.value];
    option.textContent = option.value ? label + ' (' + (counts.get(option.value) ?? 0) + ')' : labels.all;
  }
  const container = get('#deal-stages');
  container.replaceChildren();
  for (const [key, title] of Object.entries(pipeline)) {
    const items = deals.filter(deal => {
      const state = activities.get(deal.id)?.state;
      const selected = activityFilter.value;
      const matchesActivity = selected === 'attention' ? ['missing', 'overdue'].includes(state) : state === selected;
      return deal.stage === key && (!pipelineTasks || !selected || matchesActivity) &&
        [deal.title, deal.client, deal.email, deal.phone].some(value => String(value ?? '').toLocaleLowerCase().includes(term));
    });
    items.sort((a, b) => {
      const left = activities.get(a.id);
      const right = activities.get(b.id);
      if (!left || !right) return 0;
      return activityOrder[left.state] - activityOrder[right.state] || (left.task?.due ?? 0) - (right.task?.due ?? 0);
    });
    const section = document.createElement('section');
    section.dataset.stage = key;
    section.ondragover = e => { e.preventDefault(); section.classList.add('drag-over'); };
    section.ondragleave = () => section.classList.remove('drag-over');
    section.ondrop = async e => {
      e.preventDefault();
      section.classList.remove('drag-over');
      const dealId = e.dataTransfer.getData('text/plain');
      const deal = deals.find(d => d.id === dealId);
      if (!deal || deal.stage === key) return;
      status.textContent = 'Moving deal…';
      try {
        const updated = await api('deals/' + deal.id, 'PUT', {
          title: deal.title, client: deal.client, email: deal.email, phone: deal.phone,
          notes: deal.notes, stage: key, amount: deal.amount, currency: deal.currency,
          followupDays: deal.followupDays, version: deal.version,
          ...(key === 'lost' ? { lossReason: deal.lossReason || '' } : {}),
        });
        deals = deals.map(d => d.id === updated.id ? updated : d);
        void window.bizRefreshTasks?.();
        if (dialog.open && !pipelineView.hidden) await showPipeline();
        window.dispatchEvent(new CustomEvent('business-os:refresh'));
      } catch (err) {
        status.textContent = err.message;
      }
    };
    const heading = document.createElement('h3');
    heading.textContent = title + ' · ' + items.length;
    section.append(heading);
    const totals = new Map();
    for (const deal of items) {
      if (deal.amount !== null) totals.set(deal.currency, (totals.get(deal.currency) ?? 0) + deal.amount);
      const card = document.createElement('div');
      card.className = 'deal-pipeline-card';
      const cardBtn = button('', () => openDeal(deal));
      cardBtn.className = 'deal-card-main';
      const name = document.createElement('strong');
      name.textContent = deal.title;
      const client = document.createElement('span');
      client.className = 'deal-card-client';
      client.textContent = deal.client;
      cardBtn.append(name, client);
      if (deal.amount !== null) {
        const amount = document.createElement('span');
        amount.className = 'deal-card-amount';
        amount.textContent = money(deal.amount, deal.currency);
        cardBtn.append(amount);
      }
      cardBtn.draggable = true;
      cardBtn.ondragstart = e => {
        e.dataTransfer.setData('text/plain', deal.id);
        cardBtn.classList.add('dragging');
      };
      cardBtn.ondragend = () => cardBtn.classList.remove('dragging');
      const activity = activities.get(deal.id);
      if (activity) {
        const badge = document.createElement('small');
        badge.className = 'deal-activity';
        badge.dataset.state = activity.state;
        badge.textContent = labels[activity.state];
        cardBtn.append(badge);
      }
      card.append(cardBtn);
      if (activity?.task) {
        const task = activity.task;
        card.append(button(task.title + ' · ' + date.format(task.due), () => openTask({ task })));
      } else if (activity?.state === 'missing') {
        card.append(button(labels.schedule, () => openTask({ deal, area: 'ops', title: labels.schedule + ' · ' + deal.client, automate: false })));
      }
      section.append(card);
    }
    const total = document.createElement('p');
    total.textContent = [...totals].map(([currency, amount]) => money(amount, currency)).join(' · ');
    if (totals.size) section.append(total);
    container.append(section);
  }
}

async function showPipeline() {
  const version = ++pipelineVersion;
  analytics.hidden = true;
  form.hidden = true;
  pipelineView.hidden = false;
  activityStatus.hidden = true;
  get('#new-deal').disabled = true;
  status.textContent = 'Loading deals…';
  try {
    const [result, taskResult] = await Promise.all([api('deals'), api('tasks').catch(() => undefined)]);
    if (version !== pipelineVersion || !dialog.open || pipelineView.hidden) return;
    pipeline = result.stages;
    deals = result.deals;
    pipelineTasks = taskResult;
    if (!taskResult) {
      activityStatus.textContent = (activityLabels[window.BIZ_LANG] ?? activityLabels.ru).unavailable;
      activityStatus.hidden = false;
    }
    drawPipeline();
    get('#new-deal').disabled = false;
    status.textContent = '';
  } catch (error) {
    if (version === pipelineVersion && dialog.open && !pipelineView.hidden) status.textContent = error.message;
  }
}

async function openDeal(deal) {
  analytics.hidden = true;
  editing = deal;
  form.reset();
  const stage = form.elements.stage;
  stage.replaceChildren(...Object.entries(pipeline).map(([value, label]) => new Option(label, value)));
  for (const field of form.querySelectorAll('[name]')) {
    if (deal) field.value = deal[field.name] ?? '';
  }
  toggleLossReason();
  if (deal?.followupDays != null && !form.elements.followupDays.value) {
    const delay = deal.followupDays;
    form.elements.followupDays.add(new Option('Days until task: ' + delay, String(delay), false, true));
  }
  get('#deal-form-title').textContent = deal?.title ?? 'New deal';
  get('#crm-pipeline').hidden = true;
  get('#deal-links').hidden = !deal;
  form.hidden = false;
  status.textContent = '';
  if (!deal) return;
  const history = get('#deal-history');
  history.replaceChildren();
  for (const event of [...deal.history].reverse()) {
    const entry = document.createElement('li');
    entry.textContent = [pipeline[event.stage], date.format(event.at), event.followup && 'Auto-task on ' + date.format(event.followup.due)].filter(Boolean).join(' · ');
    history.append(entry);
  }
  await loadLinkedTasks(deal);
}

async function loadLinkedTasks(deal) {
  const version = ++linkedTasksVersion;
  const tasks = get('#deal-tasks');
  tasks.replaceChildren();
  try {
    const linked = (await api('tasks')).filter(task => task.dealId === deal.id).sort((a, b) => a.due - b.due);
    if (version !== linkedTasksVersion || editing !== deal || form.hidden || !dialog.open) return;
    for (const task of linked) {
      const entry = document.createElement('li');
      entry.append(button(task.title + ' · ' + date.format(task.due), () => openTask({ task })));
      tasks.append(entry);
    }
    if (!linked.length) {
      const entry = document.createElement('li');
      entry.textContent = 'No linked tasks yet.';
      tasks.append(entry);
    }
  } catch (error) {
    if (version === linkedTasksVersion && editing === deal && !form.hidden && dialog.open) status.textContent = error.message;
  }
}

function toggleLossReason() {
  get('#deal-loss-reason').hidden = form.elements.stage.value !== 'lost';
}

const percent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 });
const dayNumber = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });
const ratio = number => number === null ? '—' : percent.format(number);
const duration = number => number === null ? '—' : dayNumber.format(number) + ' d';

async function showAnalytics() {
  const version = ++analyticsVersion;
  get('#crm-pipeline').hidden = true;
  analytics.hidden = false;
  analyticsResult.hidden = true;
  status.textContent = 'Calculating report…';
  try {
    const report = await api('deals/analytics', 'POST', { days: Number(period.value) });
    if (analytics.hidden || version !== analyticsVersion) return;
    const totals = get('#deal-analytics-totals');
    totals.replaceChildren();
    const labels = {
      'Total deals': report.total, 'Open': report.open, 'Won': report.won, 'Lost': report.lost,
      'Win rate (closed deals)': ratio(report.winRate), 'Average time to close': duration(report.averageDaysToClose),
      'Won deal amounts': report.wonAmounts.map(({ currency, amount }) => money(amount, currency)).join(' · ') || '—',
    };
    for (const [label, value] of Object.entries(labels)) {
      const term = document.createElement('dt');
      const item = document.createElement('dd');
      term.textContent = label;
      item.textContent = value;
      totals.append(term, item);
    }
    const rows = get('#deal-analytics-stages');
    rows.replaceChildren();
    for (const stage of report.stages) {
      const row = document.createElement('tr');
      const header = document.createElement('th');
      header.scope = 'row';
      header.textContent = stage.label;
      row.append(header);
      for (const value of [stage.reached, stage.current, ratio(stage.conversion), duration(stage.averageDays)]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      rows.append(row);
    }
    const stale = get('#deal-analytics-stale');
    stale.replaceChildren();
    for (const item of report.stale) {
      const entry = document.createElement('li');
      const deal = deals.find(deal => deal.id === item.id);
      const label = [item.title, pipeline[item.stage], duration(item.days)].join(' · ');
      if (deal) entry.append(button(label, () => openDeal(deal)));
      else entry.textContent = label;
      stale.append(entry);
    }
    if (!report.stale.length) {
      const empty = document.createElement('li');
      empty.textContent = 'No such deals in the selected period.';
      stale.append(empty);
    }
    const losses = get('#deal-analytics-losses');
    losses.replaceChildren();
    for (const { reason, count } of report.lossReasons) {
      const item = document.createElement('li');
      item.textContent = reason + ' · ' + count;
      losses.append(item);
    }
    if (!report.lossReasons.length) {
      const item = document.createElement('li');
      item.textContent = 'No lost deals in this period.';
      losses.append(item);
    }
    analyticsResult.hidden = false;
    status.textContent = report.total ? '' : 'No deals were created in the selected period.';
  } catch (error) {
    if (!analytics.hidden && version === analyticsVersion) status.textContent = error.message;
  }
}

function openTask(detail) {
  document.dispatchEvent(new CustomEvent('crm:open-task', { detail }));
}

get('#open-crm').onclick = () => { dialog.showModal(); showPipeline(); };
document.addEventListener('brief:deal', async event => {
  dialog.showModal();
  await showPipeline();
  if (!dialog.open) return;
  const deal = deals.find(item => item.id === event.detail);
  if (deal) await openDeal(deal);
  else if (!status.textContent) status.textContent = 'This deal is no longer available.';
});
get('#close-crm').onclick = () => dialog.close();
get('#new-deal').onclick = () => openDeal();
get('#back-to-deals').onclick = showPipeline;
get('#open-deal-analytics').onclick = period.onchange = showAnalytics;
get('#back-to-pipeline').onclick = showPipeline;
form.elements.stage.onchange = toggleLossReason;
search.oninput = drawPipeline;
activityFilter.onchange = drawPipeline;
window.addEventListener('biz:lang', () => { if (dialog.open && !pipelineView.hidden) drawPipeline(); });
const taskEditor = get('#editor');
taskEditor.addEventListener('close', () => {
  if (taskEditor.open || !dialog.open) return;
  if (!pipelineView.hidden) void showPipeline();
  else if (!form.hidden && editing) void loadLinkedTasks(editing);
});
get('#deal-followup').onclick = () => {
  const { schedule } = activityLabels[window.BIZ_LANG] ?? activityLabels.ru;
  openTask({ deal: editing, area: 'ops', title: schedule + ' · ' + editing.client });
};
get('#deal-estimate').onclick = () => openTask({ deal: editing, area: 'deals', title: 'Quote: ' + editing.title });
get('#deal-contract').onclick = () => openTask({ deal: editing, area: 'deals', documentKind: 'contract', title: 'Contract: ' + editing.title });
get('#deal-invoice').onclick = () => {
  if (!editing) return;
  const deal = editing;
  dialog.close();
  window.openInvoiceFromDeal?.(deal);
};

form.onsubmit = async event => {
  event.preventDefault();
  const target = editing;
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    const values = Object.fromEntries(new FormData(form));
    values.amount = values.amount === '' ? null : Number(values.amount);
    values.followupDays = values.followupDays === '' ? null : Number(values.followupDays);
    values.currency = values.currency.toUpperCase();
    if (target) values.version = target.version;
    const saved = await api(target ? 'deals/' + target.id : 'deals', target ? 'PUT' : 'POST', values);
    void window.bizRefreshTasks?.();
    if (dialog.open && editing === target && !form.hidden) {
      void openDeal(saved);
      status.textContent = 'Deal saved.';
    }
  } catch (error) {
    status.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
};
