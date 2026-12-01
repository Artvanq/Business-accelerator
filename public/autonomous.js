const $ = s => document.querySelector(s);

const sidebarBtn = $('#open-autonomous');
const sidebarBadge = $('#autonomous-live-badge');
const statusBanner = $('#auto-status-banner');
const statsBox = $('#auto-stats');
const goalInput = $('#auto-goal');
const providerSelect = $('#auto-provider');
const maxCyclesInput = $('#auto-max-cycles');
const pauseInput = $('#auto-pause');
const timeoutInput = $('#auto-timeout');
const startBtn = $('#auto-start');
const stopBtn = $('#auto-stop');
const verifyBtn = $('#auto-verify-live');
const clearBtn = $('#auto-clear');
const topStartBtn = $('#top-auto-start');
const topStopBtn = $('#top-auto-stop');
const liveBox = $('#auto-live-box');
const liveTail = $('#auto-live-tail');
const historyList = $('#auto-history');
const domainList = $('#auto-domain-list');
const filterTabs = $('#auto-filter-tabs');
const enqueueInput = $('#auto-enqueue-input');
const enqueueBtn = $('#auto-enqueue-btn');
const queuePreview = $('#auto-queue-preview');
const errorBox = $('#auto-error');

let currentFilter = 'all';
let initializedForm = false;
let lastState = null;

async function api(path, method = 'GET', payload) {
  const res = await fetch('/api/autonomous' + path, {
    method,
    ...(payload !== undefined ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Ошибка запроса');
  return data;
}

function fmtTime(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function fmtDuration(ms) {
  if (!ms || ms < 0) return '0с';
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}ч ${m}м`;
  if (m > 0) return `${m}м ${sec}с`;
  return `${sec}с`;
}

function showError(msg) {
  if (!errorBox) return;
  if (msg) {
    errorBox.hidden = false;
    errorBox.textContent = msg;
  } else {
    errorBox.hidden = true;
    errorBox.textContent = '';
  }
}

function statusBadge(status) {
  const map = {
    live: ['🟢 LIVE', 'st-live'],
    submitted: ['📤 Отправлено', 'st-sub'],
    captcha: ['🧩 CAPTCHA', 'st-cap'],
    failed: ['❌ Пропуск', 'st-fail'],
  };
  const [label, cls] = map[status] || [status, 'st-fail'];
  const span = document.createElement('span');
  span.className = 'auto-pill ' + cls;
  span.textContent = label;
  return span;
}

function renderDomains(state) {
  if (!domainList) return;
  const all = [...(state.processedDomains || [])].reverse();
  const visible = currentFilter === 'all' ? all : all.filter(d => d.status === currentFilter);

  if (filterTabs) {
    for (const btn of filterTabs.querySelectorAll('button[data-filter]')) {
      btn.classList.toggle('active', btn.dataset.filter === currentFilter);
    }
  }

  domainList.replaceChildren();
  if (!visible.length) {
    const li = document.createElement('li');
    li.className = 'auto-empty';
    li.textContent = all.length
      ? 'Нет площадок с этим статусом.'
      : 'Реестр пока пуст. Нажми «🚀 Запустить сейчас на всю ночь» — агент сразу пойдёт по очереди каталогов.';
    domainList.append(li);
    return;
  }

  for (const item of visible) {
    const li = document.createElement('li');
    li.className = 'auto-domain-row';

    const left = document.createElement('div');
    left.className = 'auto-domain-info';
    const top = document.createElement('div');
    top.className = 'auto-domain-top';
    const a = document.createElement('a');
    a.href = item.url || ('https://' + item.domain);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = item.domain;
    top.append(a, statusBadge(item.status));

    const note = document.createElement('div');
    note.className = 'auto-domain-note';
    note.textContent = [item.note, item.at ? fmtTime(item.at) : ''].filter(Boolean).join(' · ');
    left.append(top, note);

    const actions = document.createElement('div');
    actions.className = 'auto-domain-actions';

    if (item.status !== 'live') {
      const liveBtn = document.createElement('button');
      liveBtn.type = 'button';
      liveBtn.title = 'Отметить как LIVE';
      liveBtn.textContent = '✓ LIVE';
      liveBtn.onclick = () => domainAction(item.domain, 'live');
      actions.append(liveBtn);
    }

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.title = 'Вернуть в приоритетную очередь';
    retryBtn.textContent = '↻';
    retryBtn.onclick = () => domainAction(item.domain, 'retry');
    actions.append(retryBtn);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.title = 'Удалить из реестра';
    delBtn.textContent = '×';
    delBtn.onclick = () => domainAction(item.domain, 'delete');
    actions.append(delBtn);

    li.append(left, actions);
    domainList.append(li);
  }
}

async function domainAction(domain, action) {
  try {
    const state = await api('/domain', 'POST', { domain, action });
    render(state);
  } catch (err) {
    showError(err.message);
  }
}

function render(state) {
  lastState = state;
  if (sidebarBadge) {
    sidebarBadge.hidden = !state.running;
    sidebarBadge.textContent = state.running ? `● #${state.currentCycle?.number || state.cyclesDone || 1}` : '';
  }

  if (!initializedForm) {
    if (goalInput && state.goal) goalInput.value = state.goal;
    if (providerSelect && state.provider) providerSelect.value = state.provider;
    if (maxCyclesInput) maxCyclesInput.value = String(state.maxCycles ?? 0);
    if (pauseInput) pauseInput.value = String(state.pauseSeconds ?? 15);
    if (timeoutInput) timeoutInput.value = String(state.cycleTimeoutMinutes ?? 12);
    initializedForm = true;
  }

  if (statusBanner) {
    if (state.running) {
      const cyc = state.currentCycle ? `Цикл #${state.currentCycle.number}` : 'Пауза между циклами';
      statusBanner.textContent = state.stopping
        ? '⏳ Останавливается…'
        : `🟢 ПОЛНЫЙ АВТОМАТ РАБОТАЕТ · ${cyc} · в работе ${fmtDuration(state.uptimeMs)}`;
      statusBanner.className = 'auto-banner running';
    } else {
      const reason = state.stopReason ? ` · ${state.stopReason}` : '';
      statusBanner.textContent = `⚪ Остановлен${reason}`;
      statusBanner.className = 'auto-banner idle';
    }
  }

  const canStart = !state.running && state.cliReady;
  if (startBtn) startBtn.disabled = !canStart;
  if (topStartBtn) { topStartBtn.hidden = state.running; topStartBtn.disabled = !canStart; }
  if (stopBtn) stopBtn.disabled = !state.running || state.stopping;
  if (topStopBtn) { topStopBtn.hidden = !state.running; topStopBtn.disabled = state.stopping; }
  if (verifyBtn) {
    verifyBtn.disabled = Boolean(state.verifyingLive);
    verifyBtn.textContent = state.verifyingLive ? '⏳ Проверяю LIVE…' : '🔍 Проверить LIVE';
  }
  if (goalInput) goalInput.disabled = state.running;

  if (!state.cliReady) showError('Antigravity CLI (agy) не найден на этом ПК.');
  else if (errorBox && errorBox.textContent.includes('не найден')) showError('');

  if (statsBox) {
    const s = state.stats || {};
    const qLen = (state.priorityQueue || []).length;
    statsBox.innerHTML = [
      `<div class="auto-kpi kpi-live"><strong>${s.live || 0}</strong><span>🟢 LIVE бэклинки</span></div>`,
      `<div class="auto-kpi"><strong>${s.submitted || 0}</strong><span>📤 Отправлено</span></div>`,
      `<div class="auto-kpi"><strong>${s.captcha || 0}</strong><span>🧩 Ждут капчу</span></div>`,
      `<div class="auto-kpi"><strong>${state.cyclesDone || 0}</strong><span>🔄 Циклов</span></div>`,
      `<div class="auto-kpi"><strong>${qLen}</strong><span>🎯 В очереди</span></div>`,
    ].join('');
  }

  if (liveBox && liveTail) {
    if (state.running && state.currentCycle) {
      liveBox.hidden = false;
      liveTail.textContent = state.currentCycle.liveTail || 'Агент открывает площадки в Chrome…';
    } else {
      liveBox.hidden = true;
    }
  }

  if (queuePreview) {
    const q = state.priorityQueue || [];
    queuePreview.textContent = q.length
      ? `Следующие в очереди (${q.length}): ` + q.slice(0, 6).map(u => {
          try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; }
        }).join(', ') + (q.length > 6 ? '…' : '')
      : 'Приоритетная очередь пуста — агент будет сам искать новые немецкие каталоги через веб-поиск.';
  }

  renderDomains(state);

  if (historyList) {
    historyList.replaceChildren();
    const list = state.history || [];
    if (!list.length) {
      const li = document.createElement('li');
      li.className = 'auto-empty';
      li.textContent = 'Журнал пуст. Нажми «🚀 Запустить сейчас на всю ночь».';
      historyList.append(li);
    } else {
      for (const h of list) {
        const li = document.createElement('li');
        li.className = 'auto-log-item status-' + h.status;
        const head = document.createElement('div');
        head.className = 'auto-log-head';
        const icon = h.status === 'ok' ? '✅' : h.status === 'limit' ? '🛑' : h.status === 'stopped' ? '⏹' : '⚠️';
        const dur = fmtDuration((h.finishedAt || 0) - (h.startedAt || 0));
        head.textContent = `${icon} Цикл #${h.number} · ${fmtTime(h.startedAt)} (${dur}) · LIVE: ${h.live?.length || 0}, отправл.: ${h.submitted?.length || 0}, CAPTCHA: ${h.captcha?.length || 0}`;
        const body = document.createElement('div');
        body.className = 'auto-log-body';
        body.textContent = h.summary || h.error || '';
        li.append(head, body);
        const allOk = [...(h.live || []), ...(h.submitted || [])];
        if (allOk.length) {
          const links = document.createElement('div');
          links.className = 'auto-log-links';
          links.textContent = 'Площадки: ' + allOk.map(s => s.domain).join(', ');
          li.append(links);
        }
        historyList.append(li);
      }
    }
  }
}

async function refresh() {
  try {
    const state = await api('');
    render(state);
  } catch {}
}

async function handleStart() {
  showError('');
  try {
    const state = await api('/start', 'POST', {
      goal: goalInput?.value || '',
      provider: providerSelect?.value || 'agy-cli',
      maxCycles: Number(maxCyclesInput?.value || 0),
      pauseSeconds: Number(pauseInput?.value || 15),
      cycleTimeoutMinutes: Number(timeoutInput?.value || 12),
    });
    render(state);
  } catch (err) {
    showError(err.message);
  }
}

async function handleStop() {
  try {
    const state = await api('/stop', 'POST', {});
    render(state);
  } catch (err) {
    showError(err.message);
  }
}

startBtn?.addEventListener('click', handleStart);
topStartBtn?.addEventListener('click', handleStart);
stopBtn?.addEventListener('click', handleStop);
topStopBtn?.addEventListener('click', handleStop);

verifyBtn?.addEventListener('click', async () => {
  showError('');
  try {
    const state = await api('/verify-live', 'POST', {});
    render(state);
  } catch (err) {
    showError(err.message);
  }
});

clearBtn?.addEventListener('click', async () => {
  try {
    const state = await api('/clear', 'POST', {});
    render(state);
  } catch {}
});

enqueueBtn?.addEventListener('click', async () => {
  const urls = enqueueInput?.value?.trim() || '';
  if (!urls) return;
  try {
    const res = await api('/enqueue', 'POST', { urls });
    if (enqueueInput) enqueueInput.value = '';
    render(res.state);
  } catch (err) {
    showError(err.message);
  }
});

filterTabs?.addEventListener('click', e => {
  const btn = e.target.closest('button[data-filter]');
  if (!btn) return;
  currentFilter = btn.dataset.filter;
  if (lastState) renderDomains(lastState);
});

sidebarBtn?.addEventListener('click', () => {
  document.querySelector('#automation-hub')?.scrollIntoView({ behavior: 'smooth' });
});

window.openAutonomousAgent = async (prefillGoal) => {
  await refresh();
  if (prefillGoal && goalInput && !lastState?.running) goalInput.value = prefillGoal;
  document.querySelector('#automation-hub')?.scrollIntoView({ behavior: 'smooth' });
};

refresh();
setInterval(refresh, 3000);
