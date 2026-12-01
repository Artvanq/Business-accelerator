const $ = s => document.querySelector(s);

const fab = $('#chat-fab');
const fabDot = $('#chat-fab-dot');
const dock = $('#chat-dock');
const stream = $('#chat-stream');
const form = $('#chat-form');
const input = $('#chat-input');
const sendBtn = $('#chat-send');
const attachBtn = $('#chat-attach');
const fileInput = $('#chat-file');
const attachmentsBox = $('#chat-attachments');
const personaSelect = $('#chat-persona-select');
const personaIco = $('#chat-persona-ico');
const providerSelect = $('#chat-provider-select');
const statusPill = $('#chat-status-pill');

const STORAGE_HISTORY = 'biz_chat_history_v2';
const STORAGE_PROVIDER = 'biz_chat_provider';
const STORAGE_PERSONA = 'biz_chat_persona';

let personas = [];
let providers = [];
let aiPrefs = { defaultProvider: '', model: '', strict: false };
let currentPersona = localStorage.getItem(STORAGE_PERSONA) || 'advisor';
let currentProvider = localStorage.getItem(STORAGE_PROVIDER) || '';
let histories = loadHistories();
let sending = false;
let pendingImages = []; // [{ name, dataUrl }]

function renderPendingImages() {
  if (!attachmentsBox) return;
  attachmentsBox.replaceChildren();
  attachmentsBox.hidden = pendingImages.length === 0;
  pendingImages.forEach((img, idx) => {
    const wrap = document.createElement('div');
    wrap.className = 'chat-attach-thumb';
    const el = document.createElement('img');
    el.src = img.dataUrl;
    el.alt = img.name || 'image';
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'chat-attach-rm';
    rm.textContent = '×';
    rm.title = 'Удалить';
    rm.addEventListener('click', () => {
      pendingImages.splice(idx, 1);
      renderPendingImages();
    });
    wrap.append(el, rm);
    attachmentsBox.append(wrap);
  });
}

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
      reject(new Error('Поддерживаются только PNG, JPG, WEBP, GIF'));
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      reject(new Error('Файл слишком большой (макс. 6 МБ)'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name || 'screenshot.png', dataUrl: String(reader.result || '') });
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.readAsDataURL(file);
  });
}

async function addImageFiles(fileList) {
  const files = Array.from(fileList || []).filter(f => f && f.type && f.type.startsWith('image/'));
  if (!files.length) return;
  for (const file of files) {
    if (pendingImages.length >= 4) break;
    try {
      const item = await readImageFile(file);
      if (item.dataUrl) pendingImages.push(item);
    } catch (err) {
      alert(err.message);
    }
  }
  renderPendingImages();
  input?.focus();
}

const CHAT_TEXT = {
  uk: {
    welcomeTitle: 'ІІ-агенти бізнесу',
    welcomeSub: 'Аналізують реальні задачі, CRM, фінанси, цілі та KPI.',
    placeholder: 'Запитайте агента про задачі, угоди, стратегію…',
    thinking: 'Агент аналізує дані бізнесу…',
    openBtn: 'Відкрити',
    autoProvider: 'Авто (найкращий доступний)',
    localProvider: 'Локальна сводка (миттєво)',
    statusReady: 'Підписка / ІІ активні',
    statusCli: 'Підписка CLI',
    statusApi: 'API активний',
    statusLocal: 'Локальний режим',
    notReady: 'не налаштовано',
    copy: 'Копіювати',
    copied: 'Скопійовано',
    clearTitle: 'Очистити історію цього агента',
    closeTitle: 'Закрити (Esc)',
    fabTitle: 'Чат з ІІ-агентами',
    quickByPersona: {
      advisor: ['Зроби коротке зведення дня', 'Які головні ризики та пріоритети зараз?', 'Що потребує моєї уваги сьогодні?', 'Створи нову задачу'],
      sales: ['Які угоди CRM застрягли 7+ днів?', 'Оціни воронку продажів і наступні кроки', 'Які пропозиції варто дотиснути сьогодні?', 'Відкрий CRM'],
      marketing: ['Запропонуй 3 ідеї контенту для бізнесу', 'Які SEO та маркетинг-задачі у пріоритеті?', 'Як посилити залучення лідів цього тижня?', 'Створи нову задачу'],
      ops: ['Де зараз вузькі місця по задачах?', 'Оціни прогрес цілей та KPI', 'Що прострочено або на перевірці?', 'Перевір процеси та дедлайни'],
      finance: ['Зроби зведення по фінансах та інвойсах', 'Які інвойси неоплачені або прострочені?', 'Скільки годин залоговано в трекері часу?', 'Як покращити маржу та грошовий потік?'],
    },
  },
  en: {
    welcomeTitle: 'AI Business Agents',
    welcomeSub: 'Analyze your live tasks, CRM deals, finance, goals, and KPIs.',
    placeholder: 'Ask the agent about tasks, deals, strategy…',
    thinking: 'Agent is analyzing business data…',
    openBtn: 'Open',
    autoProvider: 'Auto (first available)',
    localProvider: 'Local briefing (instant)',
    statusReady: 'Subscription / AI ready',
    statusCli: 'CLI Subscription',
    statusApi: 'API Ready',
    statusLocal: 'Local mode',
    notReady: 'not configured',
    copy: 'Copy',
    copied: 'Copied',
    clearTitle: 'Clear this agent chat',
    closeTitle: 'Close (Esc)',
    fabTitle: 'Chat with AI Agents',
    quickByPersona: {
      advisor: ['Give me a daily operations brief', 'What are the top priorities and risks right now?', 'What needs my attention today?', 'Create a new task'],
      sales: ['Which CRM deals are stale (7+ days)?', 'Review the sales pipeline and next actions', 'Which deals should I follow up on today?', 'Open CRM'],
      marketing: ['Suggest 3 content ideas for the business', 'Which SEO & marketing tasks are top priority?', 'How can we boost lead generation this week?', 'Create a new task'],
      ops: ['Where are the current task bottlenecks?', 'Review goal and KPI progress', 'What is overdue or waiting in review?', 'Check processes and deadlines'],
      finance: ['Give me a finance and invoice summary', 'Which invoices are unpaid or overdue?', 'How many billable hours are logged?', 'How can we improve cash flow and margin?'],
    },
  },
  ru: {
    welcomeTitle: 'ИИ-агенты бизнеса',
    welcomeSub: 'Анализируют ваши реальные задачи, CRM, финансы, цели и KPI.',
    placeholder: 'Спросите агента про задачи, сделки, стратегию…',
    thinking: 'Агент анализирует данные бизнеса…',
    openBtn: 'Открыть',
    autoProvider: 'Авто (первый доступный)',
    localProvider: 'Локальная сводка (мгновенно)',
    statusReady: 'Подписка / ИИ активны',
    statusCli: 'Подписка CLI',
    statusApi: 'API активен',
    statusLocal: 'Локальный режим',
    notReady: 'не настроен',
    copy: 'Копировать',
    copied: 'Скопировано',
    clearTitle: 'Очистить историю этого агента',
    closeTitle: 'Закрыть (Esc)',
    fabTitle: 'Чат с ИИ-агентами',
    quickByPersona: {
      advisor: ['Сделай краткую сводку дня', 'Какие главные риски и приоритеты сейчас?', 'Что требует моего внимания сегодня?', 'Создать новую задачу'],
      sales: ['Какие сделки CRM застряли 7+ дней?', 'Оцени воронку продаж и следующие шаги', 'Какие сделки стоит дожать сегодня?', 'Открыть CRM'],
      marketing: ['Предложи 3 идеи контента для бизнеса', 'Какие SEO и маркетинг-задачи в приоритете?', 'Как усилить поток лидов на этой неделе?', 'Создать новую задачу'],
      ops: ['Где сейчас узкие места по задачам?', 'Оцени прогресс по целям и KPI', 'Что просрочено или ждёт проверки?', 'Проверь процессы и дедлайны'],
      finance: ['Сделай сводку по финансам и инвойсам', 'Какие инвойсы не оплачены или просрочены?', 'Сколько часов залогировано в трекере?', 'Как улучшить прибыль и денежный поток?'],
    },
  },
  de: {
    welcomeTitle: 'KI-Unternehmensagenten',
    welcomeSub: 'Analysieren Ihre echten Aufgaben, CRM-Deals, Finanzen, Ziele und KPIs.',
    placeholder: 'Fragen Sie den Agenten zu Aufgaben, Deals, Strategie…',
    thinking: 'Agent analysiert Unternehmensdaten…',
    openBtn: 'Öffnen',
    autoProvider: 'Auto (erster verfügbarer)',
    localProvider: 'Lokale Übersicht (sofort)',
    statusReady: 'Abo / KI aktiv',
    statusCli: 'CLI-Abo',
    statusApi: 'API aktiv',
    statusLocal: 'Lokaler Modus',
    notReady: 'nicht eingerichtet',
    copy: 'Kopieren',
    copied: 'Kopiert',
    clearTitle: 'Chat dieses Agenten leeren',
    closeTitle: 'Schließen (Esc)',
    fabTitle: 'Chat mit KI-Agenten',
    quickByPersona: {
      advisor: ['Erstelle eine kurze Tagesübersicht', 'Was sind aktuell die größten Prioritäten?', 'Was braucht heute meine Aufmerksamkeit?', 'Neue Aufgabe erstellen'],
      sales: ['Welche CRM-Deals hängen seit 7+ Tagen?', 'Bewerte die Pipeline und nächste Schritte', 'Bei welchen Deals sollte ich heute nachfassen?', 'CRM öffnen'],
      marketing: ['Schlage 3 Content-Ideen vor', 'Welche SEO- & Marketing-Aufgaben sind wichtig?', 'Wie steigern wir diese Woche die Leads?', 'Neue Aufgabe erstellen'],
      ops: ['Wo liegen Engpässe bei Aufgaben?', 'Prüfe den Fortschritt bei Zielen & KPIs', 'Was ist überfällig oder in Prüfung?', 'Prozesse & Fristen prüfen'],
      finance: ['Übersicht zu Finanzen & Rechnungen', 'Welche Rechnungen sind unbezahlt?', 'Wie viele Stunden wurden erfasst?', 'Wie verbessern wir Cashflow & Marge?'],
    },
  },
};

function lang() {
  return ['uk', 'en', 'ru', 'de'].includes(window.BIZ_LANG) ? window.BIZ_LANG : 'ru';
}
function ct(key) {
  return CHAT_TEXT[lang()]?.[key] ?? CHAT_TEXT.ru[key];
}

function loadHistories() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_HISTORY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

function saveHistories() {
  try {
    const trimmed = {};
    for (const [k, list] of Object.entries(histories)) {
      if (Array.isArray(list)) trimmed[k] = list.slice(-30);
    }
    localStorage.setItem(STORAGE_HISTORY, JSON.stringify(trimmed));
  } catch {}
}

function getPersonaHistory(id = currentPersona) {
  if (!Array.isArray(histories[id])) histories[id] = [];
  return histories[id];
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatInline(str) {
  return escapeHtml(str)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

function formatText(str) {
  const src = String(str || '').replace(/\r\n/g, '\n');
  const blocks = [];
  const codeParts = src.split(/```(?:[a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g);
  for (let i = 0; i < codeParts.length; i++) {
    if (i % 2 === 1) {
      blocks.push(`<pre class="chat-code"><code>${escapeHtml(codeParts[i].trim())}</code></pre>`);
      continue;
    }
    const lines = codeParts[i].split('\n');
    let listOpen = '';
    const flushList = () => {
      if (listOpen) {
        blocks.push(`</${listOpen}>`);
        listOpen = '';
      }
    };
    const isTableRow = l => /^\s*\|.+\|\s*$/.test(l);
    const isTableSep = l => /^\s*\|[\s:|-]+\|\s*$/.test(l);
    const splitCells = l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());

    for (let li = 0; li < lines.length; li++) {
      const line = lines[li].trimEnd();
      if (isTableRow(line) && li + 1 < lines.length && isTableSep(lines[li + 1])) {
        flushList();
        const headers = splitCells(line);
        li += 2;
        const rows = [];
        while (li < lines.length && isTableRow(lines[li])) {
          rows.push(splitCells(lines[li]));
          li++;
        }
        li--;
        const thead = `<thead><tr>${headers.map(h => `<th>${formatInline(h)}</th>`).join('')}</tr></thead>`;
        const tbody = `<tbody>${rows.map(r => `<tr>${headers.map((_, idx) => `<td>${formatInline(r[idx] || '')}</td>`).join('')}</tr>`).join('')}</tbody>`;
        blocks.push(`<div class="chat-md-table-wrap"><table class="chat-md-table">${thead}${tbody}</table></div>`);
        continue;
      }
      const bullet = line.match(/^\s*[-*•]\s+(.+)$/);
      const num = line.match(/^\s*\d+[.)]\s+(.+)$/);
      const heading = line.match(/^#{1,4}\s+(.+)$/);
      if (bullet) {
        if (listOpen !== 'ul') { flushList(); blocks.push('<ul class="chat-md-list">'); listOpen = 'ul'; }
        blocks.push(`<li>${formatInline(bullet[1])}</li>`);
      } else if (num) {
        if (listOpen !== 'ol') { flushList(); blocks.push('<ol class="chat-md-list">'); listOpen = 'ol'; }
        blocks.push(`<li>${formatInline(num[1])}</li>`);
      } else {
        flushList();
        if (/^\s*[-*_]{3,}\s*$/.test(line)) {
          blocks.push('<hr class="chat-md-hr">');
        } else if (heading) {
          blocks.push(`<div class="chat-md-h">${formatInline(heading[1])}</div>`);
        } else if (line.trim()) {
          blocks.push(`<p class="chat-md-p">${formatInline(line)}</p>`);
        }
      }
    }
    flushList();
  }
  return blocks.join('') || formatInline(src);
}

function getPersonaMeta(id) {
  return personas.find(p => p.id === id) || { id: 'advisor', icon: '🧭', name: { uk: 'Бізнес-радник', en: 'Business Advisor', ru: 'Бизнес-советник' } };
}

function updateStatusIndicators() {
  const readyProviders = providers.filter(p => p.configured);
  const effectiveId = currentProvider || aiPrefs.defaultProvider || '';
  const selected = providers.find(p => p.id === effectiveId);
  if (fabDot) {
    fabDot.hidden = readyProviders.length === 0;
  }
  if (!statusPill) return;
  if (currentProvider === 'local') {
    statusPill.textContent = ct('statusLocal');
    statusPill.className = 'chat-status-pill local';
    return;
  }
  if (selected) {
    if (selected.configured) {
      const modelTag = !currentProvider && aiPrefs.model ? ` · ${aiPrefs.model}` : '';
      const lock = !currentProvider && aiPrefs.strict ? '🔒 ' : '';
      statusPill.textContent = `${lock}${selected.kind === 'cli' ? ct('statusCli') : ct('statusApi')}${modelTag}`;
      statusPill.className = 'chat-status-pill ready';
    } else {
      statusPill.textContent = ct('notReady');
      statusPill.className = 'chat-status-pill local';
    }
    return;
  }
  if (readyProviders.length) {
    const first = readyProviders[0];
    statusPill.textContent = first.kind === 'cli' ? `${ct('statusCli')} · ${readyProviders.length}` : ct('statusApi');
    statusPill.className = 'chat-status-pill ready';
  } else {
    statusPill.textContent = ct('statusLocal');
    statusPill.className = 'chat-status-pill local';
  }
}

function renderProviders() {
  if (!providerSelect) return;
  providerSelect.replaceChildren();
  const defProv = aiPrefs.defaultProvider ? providers.find(p => p.id === aiPrefs.defaultProvider) : null;
  const autoLabel = defProv
    ? `★ ${defProv.label}${aiPrefs.model ? ' · ' + aiPrefs.model : ''}${aiPrefs.strict ? ' (🔒)' : ''}`
    : ct('autoProvider');
  providerSelect.add(new Option(autoLabel, ''));
  for (const p of providers) {
    const badge = p.configured ? '● ' : '○ ';
    const suffix = p.configured ? '' : ` (${ct('notReady')})`;
    providerSelect.add(new Option(`${badge}${p.label}${suffix}`, p.id));
  }
  providerSelect.add(new Option(`⚡ ${ct('localProvider')}`, 'local'));
  const validValues = ['', 'local', ...providers.map(p => p.id)];
  if (!validValues.includes(currentProvider)) currentProvider = '';
  providerSelect.value = currentProvider;
  updateStatusIndicators();
}

function renderPersonas() {
  if (!personaSelect) return;
  const l = lang();
  personaSelect.replaceChildren();
  for (const p of personas) {
    const label = p.name?.[l] || p.name?.en || p.id;
    personaSelect.add(new Option(label, p.id));
  }
  if (!personas.some(p => p.id === currentPersona) && personas[0]) {
    currentPersona = personas[0].id;
  }
  personaSelect.value = currentPersona;
  if (personaIco) personaIco.textContent = getPersonaMeta(currentPersona).icon || '🧭';
  if (input) input.placeholder = ct('placeholder');
  if (fab) fab.title = ct('fabTitle');
  const clearBtn = $('#chat-clear');
  if (clearBtn) clearBtn.title = ct('clearTitle');
  const closeBtn = $('#chat-close');
  if (closeBtn) closeBtn.title = ct('closeTitle');
}

async function runAction(act, btn) {
  const actionId = typeof act === 'string' ? act : act?.action;
  if (actionId === 'start-autonomous') {
    if (!act?.payload || act.done) return;
    if (btn) {
      btn.disabled = true;
      btn.textContent = '🚀 Запускаю…';
    }
    try {
      const res = await fetch('/api/autonomous/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal: act.payload.goal }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Не удалось запустить агента');
      act.done = true;
      if (btn) {
        btn.textContent = '🟢 Запущен в фоне';
        btn.classList.add('done');
      }
      if (typeof window.openAutonomousAgent === 'function') window.openAutonomousAgent(act.payload.goal);
    } catch (err) {
      if (btn) {
        btn.disabled = false;
        btn.textContent = act.buttonLabel || '🚀 Запустить агента сейчас';
      }
      alert(err.message);
    }
    return;
  }
  if (actionId === 'create-task' || actionId === 'create-deal') {
    if (!act?.payload || act.done) return;
    const isTask = actionId === 'create-task';
    const endpoint = isTask ? '/api/tasks' : '/api/deals';
    const prevText = btn?.textContent || '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = lang() === 'en' ? 'Saving…' : lang() === 'de' ? 'Speichere…' : 'Создаю…';
    }
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(act.payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Request failed');
      act.done = true;
      saveHistories();
      if (btn) {
        btn.textContent = lang() === 'en' ? '✓ Created' : lang() === 'de' ? '✓ Erstellt' : lang() === 'uk' ? '✓ Створено' : '✓ Создано';
        btn.classList.remove('primary');
        btn.classList.add('chat-action-done');
      }
      if (isTask) window.bizRefreshTasks?.();
      $('#btn-refresh-telemetry')?.click();
    } catch (err) {
      if (btn) {
        btn.disabled = false;
        btn.textContent = prevText;
        btn.title = err.message || 'Error';
      }
    }
    return;
  }
  const map = {
    'open-new-task': '#add',
    'open-crm': '#open-crm',
    'open-finance': '#open-finance',
    'open-time': '#open-time',
    'open-wiki': '#open-wiki',
    'open-goals': '#open-goals',
    'open-brief': '#open-brief',
    'open-settings': '#open-settings',
    'open-processes': '#open-processes',
  };
  const sel = map[actionId];
  if (sel) $(sel)?.click();
}

function renderWelcome() {
  stream.replaceChildren();
  const box = document.createElement('div');
  box.className = 'chat-welcome';
  const meta = getPersonaMeta(currentPersona);
  const roleDesc = meta.role?.[lang()] || meta.role?.en || ct('welcomeSub');
  box.innerHTML = `<div class="chat-welcome-ico">${meta.icon || '🧭'}</div><h4></h4><p></p><div class="chat-quick-grid"></div>`;
  box.querySelector('h4').textContent = meta.name?.[lang()] || meta.name?.en || ct('welcomeTitle');
  box.querySelector('p').textContent = roleDesc;
  const grid = box.querySelector('.chat-quick-grid');
  const quickList = ct('quickByPersona')?.[currentPersona] || ct('quickByPersona').advisor;
  for (const prompt of quickList) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chat-quick-btn';
    btn.textContent = prompt;
    btn.addEventListener('click', () => sendMessage(prompt));
    grid.append(btn);
  }
  stream.append(box);
}

function appendUserMessage(text, images = []) {
  stream.querySelector('.chat-welcome')?.remove();
  const row = document.createElement('div');
  row.className = 'chat-msg user';
  const bubble = document.createElement('div');
  bubble.className = 'chat-bubble user';
  if (Array.isArray(images) && images.length) {
    const grid = document.createElement('div');
    grid.className = 'chat-msg-images';
    for (const img of images) {
      const src = typeof img === 'string' ? img : (img?.url || img?.dataUrl);
      if (!src) continue;
      const a = document.createElement('a');
      a.href = src;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      const el = document.createElement('img');
      el.src = src;
      el.alt = img?.name || 'image';
      a.append(el);
      grid.append(a);
    }
    bubble.append(grid);
  }
  if (text) {
    const txt = document.createElement('div');
    txt.innerHTML = formatText(text);
    bubble.append(txt);
  }
  row.append(bubble);
  stream.append(row);
  stream.scrollTop = stream.scrollHeight;
}

function appendAssistantMessage(data) {
  stream.querySelector('.chat-welcome')?.remove();
  const meta = getPersonaMeta(data.persona || currentPersona);
  const row = document.createElement('div');
  row.className = 'chat-msg';

  const avatar = document.createElement('div');
  avatar.className = 'chat-avatar';
  avatar.textContent = meta.icon || '🧭';

  const bubble = document.createElement('div');
  bubble.className = 'chat-bubble';

  const head = document.createElement('div');
  head.className = 'chat-meta';
  const nameEl = document.createElement('strong');
  nameEl.textContent = meta.name?.[lang()] || meta.name?.en || meta.id;
  const rightTools = document.createElement('div');
  rightTools.className = 'chat-meta-right';
  const provEl = document.createElement('span');
  provEl.className = 'chat-prov';
  provEl.textContent = [data.providerLabel || data.provider, data.model].filter(Boolean).join(' · ');
  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'chat-copy-btn';
  copyBtn.title = ct('copy');
  copyBtn.textContent = '📋';
  copyBtn.addEventListener('click', async () => {
    try {
      const full = [data.reply, ...(Array.isArray(data.points) ? data.points.map(p => `- ${p}`) : [])].filter(Boolean).join('\n');
      await navigator.clipboard.writeText(full);
      copyBtn.textContent = '✓';
      copyBtn.title = ct('copied');
      setTimeout(() => { copyBtn.textContent = '📋'; copyBtn.title = ct('copy'); }, 1500);
    } catch {}
  });
  rightTools.append(provEl, copyBtn);
  head.append(nameEl, rightTools);

  const body = document.createElement('div');
  body.className = 'chat-body';
  body.innerHTML = formatText(data.reply || '');
  bubble.append(head, body);

  if (Array.isArray(data.points) && data.points.length) {
    const ul = document.createElement('ul');
    ul.className = 'chat-points';
    for (const pt of data.points) {
      const li = document.createElement('li');
      li.textContent = pt;
      ul.append(li);
    }
    bubble.append(ul);
  }

  if (Array.isArray(data.actions) && data.actions.length) {
    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'chat-actions';
    for (const act of data.actions) {
      const card = document.createElement('div');
      card.className = 'chat-action-card';
      const title = document.createElement('strong');
      title.textContent = act.title;
      const desc = document.createElement('p');
      desc.textContent = act.description || '';
      const btn = document.createElement('button');
      btn.type = 'button';
      if (act.done) {
        btn.className = 'chat-action-done';
        btn.disabled = true;
        btn.textContent = lang() === 'en' ? '✓ Created' : lang() === 'de' ? '✓ Erstellt' : lang() === 'uk' ? '✓ Створено' : '✓ Создано';
      } else {
        btn.className = 'primary';
        btn.textContent = act.buttonLabel || ct('openBtn');
      }
      btn.addEventListener('click', () => { void runAction(act, btn); });
      card.append(title, desc, btn);
      actionsWrap.append(card);
    }
    bubble.append(actionsWrap);
  }

  row.append(avatar, bubble);
  stream.append(row);
  stream.scrollTop = stream.scrollHeight;
}

function renderHistoryForPersona() {
  const list = getPersonaHistory(currentPersona);
  stream.replaceChildren();
  if (!list.length) {
    renderWelcome();
    return;
  }
  for (const item of list) {
    if (item.role === 'user') appendUserMessage(item.content, item.images);
    else appendAssistantMessage(item.payload || { persona: currentPersona, reply: item.content });
  }
}

function resizeTextarea() {
  if (!input) return;
  input.style.height = 'auto';
  input.style.height = Math.min(110, Math.max(38, input.scrollHeight)) + 'px';
}

async function sendMessage(text) {
  const msg = String(text || '').trim();
  const attached = pendingImages.slice(0, 4);
  if ((!msg && !attached.length) || sending) return;
  sending = true;
  if (sendBtn) sendBtn.disabled = true;
  pendingImages = [];
  renderPendingImages();
  if (input) {
    input.value = '';
    resizeTextarea();
  }

  const personaAtSend = currentPersona;
  const list = getPersonaHistory(personaAtSend);
  const apiHistory = list.slice(-8).map(m => ({ role: m.role, content: m.content }));

  appendUserMessage(msg, attached);
  const userEntry = { role: 'user', content: msg || '📷 [Изображение]', images: [] };
  list.push(userEntry);
  saveHistories();

  const thinking = document.createElement('div');
  thinking.className = 'chat-msg';
  thinking.innerHTML = `<div class="chat-avatar">⏳</div><div class="chat-bubble muted"></div>`;
  thinking.querySelector('.chat-bubble').textContent = ct('thinking');
  stream.append(thinking);
  stream.scrollTop = stream.scrollHeight;

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: msg,
        images: attached,
        persona: personaAtSend,
        provider: currentProvider || undefined,
        lang: lang(),
        history: apiHistory,
      }),
    });
    const data = await res.json();
    thinking.remove();
    if (!res.ok) throw new Error(data.error || 'Chat request failed');
    if (Array.isArray(data.uploadedImages) && data.uploadedImages.length) {
      userEntry.images = data.uploadedImages;
    }
    if (Array.isArray(data.providers)) {
      providers = data.providers;
      renderProviders();
    }
    list.push({ role: 'assistant', content: data.reply || '', payload: data });
    saveHistories();
    if (currentPersona === personaAtSend) appendAssistantMessage(data);
  } catch (err) {
    thinking.remove();
    const errPayload = {
      persona: personaAtSend,
      provider: 'error',
      model: '',
      reply: err.message || 'Could not reach server',
    };
    if (currentPersona === personaAtSend) appendAssistantMessage(errPayload);
  } finally {
    sending = false;
    if (sendBtn) sendBtn.disabled = false;
    input?.focus();
  }
}

async function initPersonas() {
  try {
    const res = await fetch('/api/chat/personas');
    if (!res.ok) return;
    const data = await res.json();
    personas = Array.isArray(data.personas) ? data.personas : [];
    providers = Array.isArray(data.providers) ? data.providers : [];
    if (data.preferences) aiPrefs = data.preferences;
    renderPersonas();
    renderProviders();
    renderHistoryForPersona();
  } catch {}
}

function toggleChat(forceOpen) {
  if (!dock) return;
  const open = typeof forceOpen === 'boolean' ? forceOpen : dock.hidden;
  dock.hidden = !open;
  fab?.classList.toggle('open', open);
  if (open) {
    if (!personas.length) void initPersonas();
    else if (!stream.children.length) renderHistoryForPersona();
    input?.focus();
  }
}
window.openBusinessChat = () => toggleChat(true);

fab?.addEventListener('click', () => toggleChat());
$('#chat-close')?.addEventListener('click', () => toggleChat(false));
$('#open-chat-sidebar')?.addEventListener('click', () => toggleChat(true));
$('#btn-quick-chat')?.addEventListener('click', () => toggleChat(true));
$('#chat-clear')?.addEventListener('click', () => {
  histories[currentPersona] = [];
  saveHistories();
  renderWelcome();
});

personaSelect?.addEventListener('change', () => {
  currentPersona = personaSelect.value;
  localStorage.setItem(STORAGE_PERSONA, currentPersona);
  if (personaIco) personaIco.textContent = getPersonaMeta(currentPersona).icon || '🧭';
  renderHistoryForPersona();
});

providerSelect?.addEventListener('change', () => {
  currentProvider = providerSelect.value;
  localStorage.setItem(STORAGE_PROVIDER, currentProvider);
  updateStatusIndicators();
});

form?.addEventListener('submit', e => {
  e.preventDefault();
  void sendMessage(input.value);
});

input?.addEventListener('input', resizeTextarea);
input?.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    void sendMessage(input.value);
  }
});

attachBtn?.addEventListener('click', () => fileInput?.click());
fileInput?.addEventListener('change', () => {
  if (fileInput.files?.length) void addImageFiles(fileInput.files);
  fileInput.value = '';
});
input?.addEventListener('paste', e => {
  const items = Array.from(e.clipboardData?.items || []);
  const imgFiles = items.filter(it => it.type?.startsWith('image/')).map(it => it.getAsFile()).filter(Boolean);
  if (imgFiles.length) {
    e.preventDefault();
    void addImageFiles(imgFiles);
  }
});
dock?.addEventListener('dragover', e => {
  if (e.dataTransfer?.types?.includes('Files')) {
    e.preventDefault();
    dock.classList.add('drag-over');
  }
});
dock?.addEventListener('dragleave', e => {
  if (!dock.contains(e.relatedTarget)) dock.classList.remove('drag-over');
});
dock?.addEventListener('drop', e => {
  dock.classList.remove('drag-over');
  if (e.dataTransfer?.files?.length) {
    e.preventDefault();
    void addImageFiles(e.dataTransfer.files);
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && dock && !dock.hidden) {
    toggleChat(false);
  }
});

window.addEventListener('biz:lang', () => {
  renderPersonas();
  renderProviders();
  if (!getPersonaHistory(currentPersona).length) renderWelcome();
});

window.addEventListener('biz:ai-prefs-changed', e => {
  if (e?.detail?.preferences) aiPrefs = e.detail.preferences;
  if (Array.isArray(e?.detail?.providers)) providers = e.detail.providers;
  currentProvider = '';
  localStorage.setItem(STORAGE_PROVIDER, '');
  renderProviders();
});

void initPersonas();
