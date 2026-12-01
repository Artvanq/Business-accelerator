const $ = s => document.querySelector(s);

const sidebarBtn = $('#open-autonomous');
const sidebarBadge = $('#autonomous-live-badge');
const statusBanner = $('#auto-status-banner');
const statsBox = $('#auto-stats');
const goalInput = $('#auto-goal');
const providerSelect = $('#auto-provider');
const modelInput = $('#auto-model');
const maxCyclesInput = $('#auto-max-cycles');
const pauseInput = $('#auto-pause');
const timeoutInput = $('#auto-timeout');
const startBtn = $('#auto-start');
const oneCycleBtn = $('#auto-one-cycle');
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
const seedBtn = $('#auto-seed-btn');
const queueClearBtn = $('#auto-queue-clear');
const queuePreview = $('#auto-queue-preview');
const queueListEl = $('#auto-queue-list');
const blacklistSummary = $('#auto-blacklist-summary');
const blacklistListEl = $('#auto-blacklist-list');
const presetsBox = $('#auto-presets');
const chromeSummary = $('#auto-chrome-summary');
const chromePagesList = $('#auto-chrome-pages');
const chromeCloseAllBtn = $('#auto-chrome-close-all');
const approveMailBtn = $('#auto-approve-mail');
const triageCaptchaBtn = $('#auto-triage-captcha');
const copyNapBtn = $('#auto-copy-nap');
const captchaBatchBtn = $('#auto-captcha-batch');
const domainSearchInput = $('#auto-domain-search');
const autoResumeInput = $('#auto-resume');
const rotateInput = $('#auto-rotate');
const errorBox = $('#auto-error');

let currentFilter = 'all';
let searchQuery = '';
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
  const byTab = currentFilter === 'all' ? all : all.filter(d => d.status === currentFilter);
  const q = searchQuery.trim().toLowerCase();
  const visible = q
    ? byTab.filter(d => (d.domain || '').toLowerCase().includes(q) || (d.note || '').toLowerCase().includes(q) || (d.url || '').toLowerCase().includes(q))
    : byTab;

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
    if (item.linkType) {
      const lt = document.createElement('span');
      lt.className = 'auto-pill ' + (item.linkType === 'dofollow' ? 'st-df' : 'st-nf');
      lt.textContent = item.linkType;
      top.append(lt);
    }

    const note = document.createElement('div');
    note.className = 'auto-domain-note';
    note.textContent = [item.anchor ? `Анкор: "${item.anchor}"` : '', item.note, item.at ? fmtTime(item.at) : ''].filter(Boolean).join(' · ');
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

    const banBtn = document.createElement('button');
    banBtn.type = 'button';
    banBtn.title = 'В чёрный список (больше никогда не проверять)';
    banBtn.textContent = '🚫';
    banBtn.onclick = () => domainAction(item.domain, 'blacklist');
    actions.append(banBtn);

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
    if (modelInput) modelInput.value = state.model || '';
    if (maxCyclesInput) maxCyclesInput.value = String(state.maxCycles ?? 0);
    if (pauseInput) pauseInput.value = String(state.pauseSeconds ?? 15);
    if (timeoutInput) timeoutInput.value = String(state.cycleTimeoutMinutes ?? 12);
    if (autoResumeInput) autoResumeInput.checked = state.autoResume !== false;
    if (rotateInput) rotateInput.checked = Boolean(state.rotateStrategies);
    initializedForm = true;
  }

  if (statusBanner) {
    if (state.running) {
      const cycElapsed = state.currentCycle?.startedAt ? ` (идёт ${fmtDuration(Date.now() - state.currentCycle.startedAt)})` : '';
      const cyc = state.currentCycle ? `Цикл #${state.currentCycle.number}${cycElapsed}` : 'Пауза между циклами';
      statusBanner.textContent = state.stopping
        ? '⏳ Останавливается…'
        : `🟢 ПОЛНЫЙ АВТОМАТ РАБОТАЕТ · ${cyc} · всего ${fmtDuration(state.uptimeMs)}`;
      statusBanner.className = 'auto-banner running';
    } else {
      const reason = state.stopReason ? ` · ${state.stopReason}` : '';
      statusBanner.textContent = `⚪ Остановлен${reason}`;
      statusBanner.className = 'auto-banner idle';
    }
  }

  const canStart = !state.running && state.cliReady;
  if (startBtn) startBtn.disabled = !canStart;
  if (oneCycleBtn) oneCycleBtn.disabled = !canStart;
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

  if (chromeSummary) {
    const ct = state.chromeTabs || { connected: false, count: 0, max: 10, pages: [] };
    if (ct.connected) {
      chromeSummary.textContent = `🪟 Chrome 9222 подключён · открыто вкладок: ${ct.count} / ${ct.max}`;
    } else {
      chromeSummary.textContent = '🪟 Chrome 9222: запустится автоматически при старте агента';
    }
    if (chromeCloseAllBtn) {
      chromeCloseAllBtn.disabled = !ct.connected || !ct.count;
    }
    if (chromePagesList) {
      chromePagesList.replaceChildren();
      if (!ct.pages?.length) {
        const li = document.createElement('li');
        li.className = 'auto-empty';
        li.textContent = 'Нет открытых вкладок с заполненными формами.';
        chromePagesList.append(li);
      } else {
        for (const p of ct.pages) {
          const li = document.createElement('li');
          li.className = 'auto-chrome-page-row';
          const a = document.createElement('a');
          a.href = p.url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = p.title || p.url;
          li.append(a);
          if (p.id) {
            const closeBtn = document.createElement('button');
            closeBtn.type = 'button';
            closeBtn.className = 'auto-tab-close';
            closeBtn.title = 'Закрыть эту вкладку в Chrome 9222';
            closeBtn.textContent = '×';
            closeBtn.onclick = async () => {
              try { render(await api('/chrome/close', 'POST', { id: p.id })); } catch {}
            };
            li.append(closeBtn);
          }
          chromePagesList.append(li);
        }
      }
    }
  }

  if (captchaBatchBtn) {
    const capCount = state.stats?.captcha || 0;
    captchaBatchBtn.disabled = capCount === 0;
    captchaBatchBtn.textContent = capCount
      ? `🧩 Заполнить ${Math.min(10, capCount)} из CAPTCHA`
      : '🧩 CAPTCHA пуст';
  }

  if (presetsBox && state.presets && !presetsBox.childElementCount) {
    for (const [key, preset] of Object.entries(state.presets)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'auto-preset-btn';
      btn.dataset.preset = key;
      btn.textContent = preset.label;
      btn.onclick = () => {
        if (lastState?.running) return;
        if (goalInput) {
          goalInput.value = preset.goal;
          scheduleConfigSave();
        }
        for (const b of presetsBox.querySelectorAll('button')) b.classList.toggle('active', b === btn);
      };
      presetsBox.append(btn);
    }
  }

  if (queuePreview) {
    const q = state.priorityQueue || [];
    queuePreview.textContent = q.length
      ? `🎯 Приоритетная очередь (${q.length}): ` + q.slice(0, 4).map(u => {
          try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; }
        }).join(', ') + (q.length > 4 ? '…' : '')
      : '🎯 Приоритетная очередь пуста (агент сам ищет новые DE-каталоги)';
    if (queueClearBtn) queueClearBtn.disabled = q.length === 0;
    if (queueListEl) {
      queueListEl.replaceChildren();
      for (const u of q.slice(0, 40)) {
        const li = document.createElement('li');
        li.className = 'auto-chrome-page-row';
        const a = document.createElement('a');
        a.href = u;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = u;
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'auto-tab-close';
        rm.textContent = '×';
        rm.title = 'Убрать из очереди';
        rm.onclick = async () => {
          try { render(await api('/queue/remove', 'POST', { url: u })); } catch {}
        };
        li.append(a, rm);
        queueListEl.append(li);
      }
    }
  }

  if (blacklistSummary && blacklistListEl) {
    const bl = state.blacklist || [];
    blacklistSummary.textContent = `🚫 Чёрный список: ${bl.length}`;
    blacklistListEl.replaceChildren();
    if (!bl.length) {
      const li = document.createElement('li');
      li.className = 'auto-empty';
      li.textContent = 'Чёрный список пуст.';
      blacklistListEl.append(li);
    } else {
      for (const dom of bl.slice().reverse()) {
        const li = document.createElement('li');
        li.className = 'auto-chrome-page-row';
        const span = document.createElement('span');
        span.style.fontSize = '12px';
        span.textContent = dom;
        const unban = document.createElement('button');
        unban.type = 'button';
        unban.className = 'auto-tab-close';
        unban.textContent = '↩';
        unban.title = 'Убрать из чёрного списка';
        unban.onclick = async () => {
          try { render(await api('/unblacklist', 'POST', { domain: dom })); } catch {}
        };
        li.append(span, unban);
        blacklistListEl.append(li);
      }
    }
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

async function handleStart(singleCycle = false) {
  showError('');
  try {
    const state = await api('/start', 'POST', {
      goal: goalInput?.value || '',
      provider: providerSelect?.value || 'agy-cli',
      model: modelInput?.value?.trim() || '',
      maxCycles: singleCycle ? undefined : Number(maxCyclesInput?.value || 0),
      singleCycle,
      pauseSeconds: Number(pauseInput?.value || 15),
      cycleTimeoutMinutes: Number(timeoutInput?.value || 12),
      autoResume: Boolean(autoResumeInput?.checked),
      rotateStrategies: Boolean(rotateInput?.checked),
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

startBtn?.addEventListener('click', () => handleStart(false));
oneCycleBtn?.addEventListener('click', () => handleStart(true));
topStartBtn?.addEventListener('click', () => handleStart(false));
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

seedBtn?.addEventListener('click', async () => {
  showError('');
  try {
    const res = await api('/seed', 'POST', {});
    render(res.state);
    if (seedBtn) {
      seedBtn.textContent = res.added ? `✓ Добавлено: ${res.added}` : '✓ База уже загружена';
      setTimeout(() => { seedBtn.textContent = '🇩🇪 ＋ База DE'; }, 2500);
    }
  } catch (err) {
    showError(err.message);
  }
});

captchaBatchBtn?.addEventListener('click', async () => {
  showError('');
  try {
    const res = await api('/captcha-batch', 'POST', { limit: 10 });
    render(res.state);
    if (res.moved > 0 && !res.state.running) {
      await handleStart();
    }
  } catch (err) {
    showError(err.message);
  }
});

approveMailBtn?.addEventListener('click', async () => {
  showError('');
  if (approveMailBtn) {
    approveMailBtn.disabled = true;
    approveMailBtn.textContent = '⏳ Проверяю почту…';
  }
  try {
    const res = await api('/mail/approve', 'POST', {});
    if (res.state) render(res.state);
    if (!res.ok) {
      showError(res.error || 'Не удалось проверить почту');
    } else if (approveMailBtn) {
      const okCount = (res.approved || []).filter(a => a.ok).length;
      approveMailBtn.textContent = okCount > 0 ? `✓ Подтверждено: ${okCount}` : '✓ Новых ссылок нет';
      setTimeout(() => { approveMailBtn.textContent = '📧 Подтвердить почту'; }, 3000);
    }
  } catch (err) {
    showError(err.message);
  } finally {
    if (approveMailBtn) {
      approveMailBtn.disabled = false;
      if (approveMailBtn.textContent.startsWith('⏳')) approveMailBtn.textContent = '📧 Подтвердить почту';
    }
  }
});

triageCaptchaBtn?.addEventListener('click', async () => {
  showError('');
  try {
    const res = await api('/triage-captcha', 'POST', {});
    if (res.state) render(res.state);
    if (triageCaptchaBtn) {
      triageCaptchaBtn.textContent = `✓ Платные: ${res.movedToFailed}, в очередь: ${res.requeuedForReg}`;
      setTimeout(() => { triageCaptchaBtn.textContent = '🧹 Разобрать CAPTCHA'; }, 3500);
    }
  } catch (err) {
    showError(err.message);
  }
});

copyNapBtn?.addEventListener('click', async () => {
  const nap = [
    'Firma: TF Clean (Clean Riesa)',
    'Website: https://www.clean-riesa.de/',
    'Ort: Riesa, Sachsen, Deutschland',
    'Telefon: 03525 7790796',
    'E-Mail: info@clean-riesa.de',
    'Branche: Gebäudereinigung, Wohnungs- & Fensterreinigung, Entrümpelung, Renovierung, Malerarbeiten',
    'Beschreibung: TF Clean aus Riesa bietet zuverlässige Gebäudereinigung, Wohnungs- und Fensterreinigung, Entrümpelung, Renovierung und Malerarbeiten aus einer Hand für Privat- und Gewerbekunden in Riesa, Meißen und Sachsen.',
  ].join('\n');
  try {
    await navigator.clipboard.writeText(nap);
    copyNapBtn.textContent = '✓ NAP скопирован';
    setTimeout(() => { copyNapBtn.textContent = '📋 Копировать NAP'; }, 2000);
  } catch {}
});

let saveConfigTimer = null;
function scheduleConfigSave() {
  if (lastState?.running) return;
  clearTimeout(saveConfigTimer);
  saveConfigTimer = setTimeout(() => {
    void api('/config', 'POST', {
      goal: goalInput?.value || '',
      provider: providerSelect?.value || 'agy-cli',
      model: modelInput?.value?.trim() || '',
      maxCycles: Number(maxCyclesInput?.value || 0),
      pauseSeconds: Number(pauseInput?.value || 15),
      cycleTimeoutMinutes: Number(timeoutInput?.value || 12),
      autoResume: Boolean(autoResumeInput?.checked),
      rotateStrategies: Boolean(rotateInput?.checked),
    }).catch(() => {});
  }, 500);
}
for (const el of [goalInput, providerSelect, modelInput, maxCyclesInput, pauseInput, timeoutInput, autoResumeInput, rotateInput]) {
  el?.addEventListener('change', scheduleConfigSave);
}
goalInput?.addEventListener('blur', scheduleConfigSave);

chromeCloseAllBtn?.addEventListener('click', async () => {
  try { render(await api('/chrome/close-all', 'POST', {})); } catch (err) { showError(err.message); }
});

domainSearchInput?.addEventListener('input', () => {
  searchQuery = domainSearchInput.value || '';
  if (lastState) renderDomains(lastState);
});

queueClearBtn?.addEventListener('click', async () => {
  try { render(await api('/queue/remove', 'POST', { url: '__ALL__' })); } catch {}
});

filterTabs?.addEventListener('click', e => {
  const btn = e.target.closest('button[data-filter]');
  if (!btn) return;
  currentFilter = btn.dataset.filter;
  if (lastState) renderDomains(lastState);
});

sidebarBtn?.addEventListener('click', () => {
  window.bizGoHome?.(undefined, 'autonomous');
  document.querySelector('#automation-hub')?.scrollIntoView({ behavior: 'smooth' });
});

window.openAutonomousAgent = async (prefillGoal) => {
  window.bizGoHome?.(undefined, 'autonomous');
  await refresh();
  if (prefillGoal && goalInput && !lastState?.running) goalInput.value = prefillGoal;
  document.querySelector('#automation-hub')?.scrollIntoView({ behavior: 'smooth' });
};

refresh();
setInterval(refresh, 3000);
