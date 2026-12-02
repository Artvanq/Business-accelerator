import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { aiProviders, listAiProviders, readAiPreferences, readProviderConfig, resolveProviderOrder } from './ai-draft.mjs';
import { runCliPrompt } from './ai-cli.mjs';

const IMAGE_MIME_EXT = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

function saveChatImages(rawImages, uploadDir) {
  if (!Array.isArray(rawImages) || !rawImages.length) return [];
  const saved = [];
  if (uploadDir) mkdirSync(uploadDir, { recursive: true });
  for (const item of rawImages.slice(0, 4)) {
    const dataUrl = typeof item === 'string' ? item : item?.dataUrl;
    if (typeof dataUrl !== 'string') continue;
    const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i);
    if (!match) continue;
    const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
    const ext = IMAGE_MIME_EXT[mimeType];
    const base64 = match[2].replace(/\s+/g, '');
    const buffer = Buffer.from(base64, 'base64');
    if (!buffer.length || buffer.length > 6 * 1024 * 1024) continue;
    const filename = `${randomUUID()}.${ext}`;
    const filePath = uploadDir ? join(uploadDir, filename) : '';
    if (filePath) writeFileSync(filePath, buffer);
    saved.push({
      name: typeof item?.name === 'string' ? item.name.trim().slice(0, 120) : filename,
      filename,
      filePath,
      url: '/api/chat/uploads/' + filename,
      mimeType,
      base64,
      dataUrl: `data:${mimeType};base64,${base64}`,
    });
  }
  return saved;
}

export const chatPersonas = {
  advisor: {
    id: 'advisor',
    icon: '🧭',
    name: { uk: 'Бізнес-радник (CEO)', en: 'Business Advisor (CEO)', de: 'Unternehmensberater (CEO)', ru: 'Бизнес-советник (CEO)' },
    role: {
      uk: 'Стратегія, пріоритети, операційне зведення',
      en: 'Strategy, priorities & operations brief',
      ru: 'Стратегия, приоритеты и операционная сводка',
    },
    prompt: 'You are an executive business advisor. Give clear, concise, actionable guidance grounded strictly in the provided live business data (tasks, deals, goals, KPIs, business profile).',
  },
  sales: {
    id: 'sales',
    icon: '💼',
    name: { uk: 'Продажі та CRM', en: 'Sales & CRM Lead', de: 'Vertrieb & CRM', ru: 'Продажи и CRM' },
    role: {
      uk: 'Воронка угод, конверсія, пропозиції, контракти',
      en: 'Deal pipeline, conversion, quotes & contracts',
      ru: 'Воронка сделок, конверсия, КП и контракты',
    },
    prompt: 'You are a sales and CRM director. Focus on open deals, stale deals (7+ days), follow-ups, quotes, contracts, and pipeline velocity based strictly on the provided business data.',
  },
  marketing: {
    id: 'marketing',
    icon: '📣',
    name: { uk: 'Маркетинг і SEO', en: 'Marketing & SEO', de: 'Marketing & SEO', ru: 'Маркетинг и SEO' },
    role: {
      uk: 'Соцмережі, SEO-аудит, контент-план, аутріч',
      en: 'Social media, SEO, content plan & outreach',
      ru: 'Соцсети, SEO, контент-план и аутрич',
    },
    prompt: 'You are a growth marketing and SEO strategist. Focus on social media tasks, SEO reports, CMS articles, backlink outreach, and audience messaging based strictly on the provided business data.',
  },
  ops: {
    id: 'ops',
    icon: '⚙️',
    name: { uk: 'Операції та KPI', en: 'Operations & KPIs', de: 'Betrieb & KPIs', ru: 'Операции и KPI' },
    role: {
      uk: 'Процеси, дедлайни, вузькі місця, цілі',
      en: 'Processes, deadlines, bottlenecks & goals',
      ru: 'Процессы, дедлайны, узкие места и цели',
    },
    prompt: 'You are a COO / operations manager. Focus on bottlenecks, tasks needing attention, recurring workflows, business processes, and goal/KPI progress based strictly on the provided business data.',
  },
  finance: {
    id: 'finance',
    icon: '💰',
    name: { uk: 'Фінанси та CFO', en: 'Finance & CFO', de: 'Finanzen & CFO', ru: 'Финансы и CFO' },
    role: {
      uk: 'Грошовий потік, прибуток, інвойси, білінг часу',
      en: 'Cash flow, profit margin, invoices & billable hours',
      ru: 'Денежный поток, прибыль, инвойсы и биллинг времени',
    },
    prompt: 'You are a fractional CFO. Focus on cash flow, revenue vs expenses, profit margin, unpaid/overdue invoices, and unbilled time logs based strictly on the provided business data.',
  },
};

function pickProviders(settings, preferredId) {
  if (preferredId === 'local') return [];
  const order = resolveProviderOrder(settings, preferredId);
  const list = [];
  for (const id of order) {
    const cfg = readProviderConfig(settings, id, true);
    if (cfg?.configured) list.push(cfg);
  }
  return list;
}

function summarizeContext(ctx) {
  const now = Date.now();
  const tasks = Array.isArray(ctx.tasks) ? ctx.tasks : [];
  const deals = Array.isArray(ctx.deals) ? ctx.deals : [];
  const goals = Array.isArray(ctx.goals) ? ctx.goals : [];
  const openDeals = deals.filter(d => !['won', 'lost'].includes(d.stage));
  const staleDeals = openDeals.filter(d => now - (d.stageChangedAt ?? d.updatedAt ?? d.createdAt ?? now) >= 7 * 86400_000);
  const needAttention = tasks.filter(t => t.status === 'review' || t.status === 'revision' || (t.status === 'scheduled' && t.due && t.due < now));
  const pipelineTotals = {};
  for (const d of openDeals) {
    if (typeof d.amount === 'number' && Number.isFinite(d.amount)) {
      const cur = d.currency || 'USD';
      pipelineTotals[cur] = (pipelineTotals[cur] || 0) + d.amount;
    }
  }
  return {
    business: ctx.business || {},
    counts: {
      tasksTotal: tasks.length,
      tasksScheduled: tasks.filter(t => t.status === 'scheduled').length,
      tasksReview: tasks.filter(t => t.status === 'review').length,
      tasksRevision: tasks.filter(t => t.status === 'revision').length,
      tasksDone: tasks.filter(t => t.status === 'done').length,
      tasksAttention: needAttention.length,
      dealsTotal: deals.length,
      dealsOpen: openDeals.length,
      dealsWon: deals.filter(d => d.stage === 'won').length,
      dealsStale: staleDeals.length,
      goalsTotal: goals.length,
    },
    pipelineTotals,
    attentionTasks: needAttention.slice(0, 8).map(t => ({
      title: t.title, area: t.area, status: t.status, due: t.due ? new Date(t.due).toISOString().slice(0, 16) : null,
    })),
    openDeals: openDeals.slice(0, 8).map(d => ({
      title: d.title, client: d.client, stage: d.stage, amount: d.amount, currency: d.currency,
    })),
    goals: goals.slice(0, 6).map(g => ({
      title: g.title, unit: g.unit, baseline: g.baseline, target: g.target, latest: g.latest?.value ?? g.baseline, due: g.due,
    })),
    finance: ctx.finance || null,
    time: ctx.time || null,
    wikiDocs: Array.isArray(ctx.wiki) ? ctx.wiki.slice(0, 10).map(d => ({ title: d.title, category: d.category })) : [],
  };
}

function buildContextualActions(message, personaId, lang, summary, includeSettingsFallback = false) {
  const c = summary.counts;
  const q = String(message || '').toLowerCase();
  const actions = [];

  if (q.includes('задач') || q.includes('task') || q.includes('створ') || q.includes('созда')) {
    actions.push({
      id: 'new-task',
      title: lang === 'uk' ? 'Створити нову задачу' : lang === 'ru' ? 'Создать новую задачу' : lang === 'de' ? 'Neue Aufgabe erstellen' : 'Create a new task',
      description: lang === 'uk' ? 'Відкрити редактор задачі з автоматизацією та ІІ-чернеткою' : lang === 'ru' ? 'Открыть редактор задачи с автоматизацией и ИИ-черновиком' : lang === 'de' ? 'Aufgabeneditor mit Automatisierung und KI-Entwurf öffnen' : 'Open the task editor with automation and AI drafting',
      action: 'open-new-task',
    });
  }
  if (q.includes('угод') || q.includes('сделк') || q.includes('crm') || q.includes('deal') || personaId === 'sales') {
    actions.push({
      id: 'open-crm',
      title: lang === 'uk' ? 'Відкрити CRM та воронку' : lang === 'ru' ? 'Открыть CRM и воронку' : lang === 'de' ? 'CRM & Pipeline öffnen' : 'Open CRM & pipeline',
      description: lang === 'uk' ? `Відкритих угод: ${c.dealsOpen} (застряглих 7+ дн: ${c.dealsStale})` : lang === 'ru' ? `Открытых сделок: ${c.dealsOpen} (застрявших 7+ дн: ${c.dealsStale})` : lang === 'de' ? `Offene Deals: ${c.dealsOpen} (hängend 7+ Tage: ${c.dealsStale})` : `Open deals: ${c.dealsOpen} (stale 7+ days: ${c.dealsStale})`,
      action: 'open-crm',
    });
  }
  if (q.includes('ціл') || q.includes('цел') || q.includes('kpi') || q.includes('goal') || personaId === 'ops') {
    actions.push({
      id: 'open-goals',
      title: lang === 'uk' ? 'Перевірити цілі та KPI' : lang === 'ru' ? 'Проверить цели и KPI' : lang === 'de' ? 'Ziele & KPIs prüfen' : 'Check Goals & KPIs',
      description: lang === 'uk' ? `Активних цілей: ${c.goalsTotal}` : lang === 'ru' ? `Активных целей: ${c.goalsTotal}` : lang === 'de' ? `Aktive Ziele: ${c.goalsTotal}` : `Active goals: ${c.goalsTotal}`,
      action: 'open-goals',
    });
  }
  if (q.includes('фінанс') || q.includes('финанс') || q.includes('інвойс') || q.includes('инвойс') || q.includes('прибут') || q.includes('прибыл') || q.includes('invoice') || q.includes('cash') || q.includes('profit') || personaId === 'finance') {
    actions.push({
      id: 'open-finance',
      title: lang === 'uk' ? 'Відкрити Фінанси та Інвойси' : lang === 'ru' ? 'Открыть Финансы и Инвойсы' : lang === 'de' ? 'Finanzen & Rechnungen öffnen' : 'Open Finance & Invoices',
      description: lang === 'uk' ? `Неоплачених інвойсів: ${summary.finance?.unpaidCount ?? 0}` : lang === 'ru' ? `Неоплаченных инвойсов: ${summary.finance?.unpaidCount ?? 0}` : lang === 'de' ? `Unbezahlte Rechnungen: ${summary.finance?.unpaidCount ?? 0}` : `Unpaid invoices: ${summary.finance?.unpaidCount ?? 0}`,
      action: 'open-finance',
    });
  }
  if (q.includes('час') || q.includes('врем') || q.includes('таймер') || q.includes('time') || q.includes('billable')) {
    actions.push({
      id: 'open-time',
      title: lang === 'uk' ? 'Трекер часу та білінг' : lang === 'ru' ? 'Трекер времени и биллинг' : lang === 'de' ? 'Zeiterfassung & Abrechnung' : 'Time Tracker & Billing',
      description: lang === 'uk' ? `Залоговано год: ${summary.time?.totalHours ?? 0}` : lang === 'ru' ? `Залогировано ч: ${summary.time?.totalHours ?? 0}` : lang === 'de' ? `Erfasste Stunden: ${summary.time?.totalHours ?? 0}` : `Logged hours: ${summary.time?.totalHours ?? 0}`,
      action: 'open-time',
    });
  }
  if (q.includes('база') || q.includes('wiki') || q.includes('sop') || q.includes('реглам') || q.includes('плейбук')) {
    actions.push({
      id: 'open-wiki',
      title: lang === 'uk' ? 'База знань та SOP' : lang === 'ru' ? 'База знаний и SOP' : lang === 'de' ? 'Wissensdatenbank & SOPs' : 'Knowledge Base & SOPs',
      description: lang === 'uk' ? `Документів: ${summary.wikiDocs?.length ?? 0}` : lang === 'ru' ? `Документов: ${summary.wikiDocs?.length ?? 0}` : lang === 'de' ? `Dokumente: ${summary.wikiDocs?.length ?? 0}` : `Docs: ${summary.wikiDocs?.length ?? 0}`,
      action: 'open-wiki',
    });
  }
  if (!actions.length && includeSettingsFallback) {
    actions.push(
      {
        id: 'open-brief',
        title: lang === 'uk' ? 'Операційне зведення' : lang === 'ru' ? 'Операционная сводка' : lang === 'de' ? 'Tagesübersicht' : 'Operations brief',
        description: lang === 'uk' ? 'Задачі, публікації та угоди, що потребують уваги' : lang === 'ru' ? 'Задачи, публикации и сделки, требующие внимания' : lang === 'de' ? 'Aufgaben, Beiträge & Deals, die Aufmerksamkeit brauchen' : 'Tasks, publications & deals needing attention',
        action: 'open-brief',
      },
      {
        id: 'open-settings',
        title: lang === 'uk' ? 'Підключити AI-провайдера' : lang === 'ru' ? 'Подключить ИИ-провайдера' : lang === 'de' ? 'KI-Anbieter verbinden' : 'Connect AI provider',
        description: lang === 'uk' ? 'Налаштуйте підписки CLI або ключі OpenAI, Gemini, Anthropic' : lang === 'ru' ? 'Настройте подписки CLI или ключи OpenAI, Gemini, Anthropic' : lang === 'de' ? 'CLI-Abos oder OpenAI-, Gemini-, Anthropic-Schlüssel konfigurieren' : 'Configure CLI subscriptions or OpenAI, Gemini, Anthropic API keys',
        action: 'open-settings',
      },
    );
  }
  return actions.slice(0, 3);
}

function buildLocalReply(message, personaId, lang, summary) {
  const c = summary.counts;
  const company = summary.business?.company || (lang === 'uk' ? 'Ваш бізнес' : lang === 'ru' ? 'Ваш бизнес' : lang === 'de' ? 'Ihr Unternehmen' : 'Your business');
  const pipeStr = Object.entries(summary.pipelineTotals)
    .map(([cur, val]) => `${Math.round(val).toLocaleString('en-US')} ${cur}`)
    .join(' · ') || '0';

  const actions = buildContextualActions(message, personaId, lang, summary, true);

  const points = [];
  if (lang === 'uk') {
    points.push(`Задачі: всього ${c.tasksTotal} · заплановано ${c.tasksScheduled} · на перевірці ${c.tasksReview} · потребують уваги ${c.tasksAttention}`);
    points.push(`CRM: відкритих угод ${c.dealsOpen} (${pipeStr}) · виграних ${c.dealsWon} · застряглих 7+ дн: ${c.dealsStale}`);
    points.push(`Цілі та KPI: відстежується ${c.goalsTotal}`);
    if (summary.attentionTasks.length) {
      points.push(`Найближче до уваги: ${summary.attentionTasks.slice(0, 3).map(t => t.title).join('; ')}`);
    }
    return {
      reply: `Локальне зведення для **${company}** (без зовнішнього API-ключа). Щоб отримувати повноцінні відповіді LLM, підключіть OpenAI, Gemini або Anthropic у розділі «Налаштування інтеграцій».`,
      points,
      actions,
      provider: 'local-advisor',
      model: 'live-data',
    };
  }
  if (lang === 'ru') {
    points.push(`Задачи: всего ${c.tasksTotal} · запланировано ${c.tasksScheduled} · на проверке ${c.tasksReview} · требуют внимания ${c.tasksAttention}`);
    points.push(`CRM: открытых сделок ${c.dealsOpen} (${pipeStr}) · выиграно ${c.dealsWon} · застрявших 7+ дн: ${c.dealsStale}`);
    points.push(`Цели и KPI: отслеживается ${c.goalsTotal}`);
    if (summary.attentionTasks.length) {
      points.push(`Требуют внимания: ${summary.attentionTasks.slice(0, 3).map(t => t.title).join('; ')}`);
    }
    return {
      reply: `Локальная сводка для **${company}** (без внешнего API-ключа). Чтобы получать полноценные ответы LLM, подключите OpenAI, Gemini или Anthropic в разделе «Настройки интеграций».`,
      points,
      actions,
      provider: 'local-advisor',
      model: 'live-data',
    };
  }
  if (lang === 'de') {
    points.push(`Aufgaben: ${c.tasksTotal} gesamt · ${c.tasksScheduled} geplant · ${c.tasksReview} in Prüfung · ${c.tasksAttention} brauchen Aufmerksamkeit`);
    points.push(`CRM: ${c.dealsOpen} offene Deals (${pipeStr}) · ${c.dealsWon} gewonnen · ${c.dealsStale} hängend 7+ Tage`);
    points.push(`Ziele & KPIs: ${c.goalsTotal} verfolgt`);
    if (summary.attentionTasks.length) {
      points.push(`Wichtigste Punkte: ${summary.attentionTasks.slice(0, 3).map(t => t.title).join('; ')}`);
    }
    return {
      reply: `Lokale Übersicht für **${company}** (ohne externen KI-Schlüssel). Für vollwertige KI-Antworten verbinden Sie OpenAI, Gemini oder Anthropic in den Integrationseinstellungen.`,
      points,
      actions,
      provider: 'local-advisor',
      model: 'live-data',
    };
  }
  points.push(`Tasks: ${c.tasksTotal} total · ${c.tasksScheduled} scheduled · ${c.tasksReview} in review · ${c.tasksAttention} need attention`);
  points.push(`CRM: ${c.dealsOpen} open deals (${pipeStr}) · ${c.dealsWon} won · ${c.dealsStale} stale 7+ days`);
  points.push(`Goals & KPIs: ${c.goalsTotal} tracked`);
  if (summary.attentionTasks.length) {
    points.push(`Top attention items: ${summary.attentionTasks.slice(0, 3).map(t => t.title).join('; ')}`);
  }
  return {
    reply: `Live local briefing for **${company}** (no external AI key configured). Connect OpenAI, Gemini, or Anthropic in Integration settings for full conversational AI responses.`,
    points,
    actions,
    provider: 'local-advisor',
    model: 'live-data',
  };
}

async function callLLM(config, systemPrompt, messages, images = []) {
  if (config.kind === 'cli') {
    const imageNote = images.length
      ? '\n\n[ATTACHED IMAGES — read and inspect these local image files before answering:\n' +
        images.map((img, i) => `${i + 1}. ${img.filePath || img.name}`).join('\n') + '\n]'
      : '';
    const transcript = messages.map((m, idx) => {
      const suffix = idx === messages.length - 1 && m.role === 'user' ? imageNote : '';
      return `${m.role === 'assistant' ? 'Assistant' : 'User'}: ${String(m.content || '')}${suffix}`;
    }).join('\n\n');
    const result = await runCliPrompt(config.provider, {
      systemPrompt,
      prompt: transcript,
      model: config.model,
      timeoutMs: 90_000,
    });
    return result.text;
  }

  if (config.provider === 'gemini') {
    const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(config.model) + ':generateContent';
    const contents = messages.map((m, idx) => {
      const parts = [{ text: String(m.content || '') }];
      if (idx === messages.length - 1 && m.role === 'user' && images.length) {
        for (const img of images) {
          parts.push({ inlineData: { mimeType: img.mimeType, data: img.base64 } });
        }
      }
      return {
        role: m.role === 'assistant' ? 'model' : 'user',
        parts,
      };
    });
    const response = await fetch(endpoint, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(45000),
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { maxOutputTokens: 1400 },
      }),
    });
    if (!response.ok) throw new Error('Gemini HTTP ' + response.status);
    const data = await response.json();
    const parts = data?.candidates?.[0]?.content?.parts ?? [];
    const text = parts.filter(p => typeof p?.text === 'string').map(p => p.text).join('\n\n').trim();
    if (!text) throw new Error('Empty Gemini response');
    return text;
  }

  if (config.provider === 'anthropic') {
    const anthropicMessages = messages.map((m, idx) => {
      if (idx === messages.length - 1 && m.role === 'user' && images.length) {
        return {
          role: 'user',
          content: [
            ...images.map(img => ({ type: 'image', source: { type: 'base64', media_type: img.mimeType, data: img.base64 } })),
            { type: 'text', text: String(m.content || '') },
          ],
        };
      }
      return { role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '') };
    });
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(45000),
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': config.key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: 1400,
        system: systemPrompt,
        messages: anthropicMessages,
      }),
    });
    if (!response.ok) throw new Error('Anthropic HTTP ' + response.status);
    const data = await response.json();
    const text = (data?.content ?? []).filter(b => b?.type === 'text').map(b => b.text).join('\n\n').trim();
    if (!text) throw new Error('Empty Anthropic response');
    return text;
  }

  const openaiInput = images.length
    ? messages.map((m, idx) => {
        if (idx === messages.length - 1 && m.role === 'user') {
          return {
            role: 'user',
            content: [
              { type: 'input_text', text: String(m.content || '') },
              ...images.map(img => ({ type: 'input_image', image_url: img.dataUrl })),
            ],
          };
        }
        return { role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '') };
      })
    : messages.map(m => `${m.role === 'assistant' ? 'Assistant' : 'User'}: ${m.content}`).join('\n\n');

  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(45000),
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + config.key },
    body: JSON.stringify({
      model: config.model,
      store: false,
      max_output_tokens: 1400,
      instructions: systemPrompt,
      input: openaiInput,
    }),
  });
  if (!response.ok) throw new Error('OpenAI HTTP ' + response.status);
  const data = await response.json();
  const content = (Array.isArray(data?.output) ? data.output : []).flatMap(item => Array.isArray(item?.content) ? item.content : []);
  const text = content.filter(item => item?.type === 'output_text' && typeof item.text === 'string').map(item => item.text).join('\n\n').trim();
  if (!text) throw new Error('Empty OpenAI response');
  return text;
}

const VALID_TASK_AREAS = new Set(['social', 'seo', 'research', 'strategy', 'deals', 'ops']);
const VALID_DEAL_STAGES = new Set(['lead', 'qualified', 'proposal', 'negotiation', 'won', 'lost']);

function extractAgentActions(rawReply, lang, defaultCurrency = 'USD') {
  const text = String(rawReply || '');
  const re = /```(action-json|json)\s*([\s\S]*?)```/gi;
  const parsed = [];
  const blocksToStrip = [];
  let match;
  while ((match = re.exec(text)) !== null) {
    const fenceType = match[1].toLowerCase();
    const beforeCount = parsed.length;
    try {
      const json = JSON.parse(match[2].trim());
      const items = Array.isArray(json) ? json : [json];
      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        if (item.type === 'start-autonomous' && typeof item.goal === 'string' && item.goal.trim()) {
          const goal = item.goal.trim().slice(0, 4000);
          parsed.push({
            id: 'agent-auto-' + parsed.length,
            action: 'start-autonomous',
            title: lang === 'en' ? 'Autonomous 24/7 Agent' : lang === 'de' ? 'Autonomer 24/7-Agent' : 'Автономный агент (прямо сейчас)',
            description: goal.slice(0, 140),
            buttonLabel: lang === 'en' ? '🚀 Start overnight agent now' : lang === 'de' ? '🚀 Agent jetzt starten' : '🚀 Запустить агента сейчас',
            payload: { goal },
          });
        } else if (item.type === 'create-task' && typeof item.title === 'string' && item.title.trim()) {
          const title = item.title.trim().slice(0, 160);
          const area = VALID_TASK_AREAS.has(item.area) ? item.area : 'ops';
          const repeat = [0, 1, 7, 30].includes(Number(item.repeat)) ? Number(item.repeat) : 0;
          const due = typeof item.due === 'string' && Number.isFinite(Date.parse(item.due)) ? item.due.trim() : '';
          const notes = typeof item.notes === 'string' ? item.notes.trim().slice(0, 2000) : '';
          parsed.push({
            id: 'agent-task-' + parsed.length,
            action: 'create-task',
            title: (lang === 'uk' ? 'Задача: ' : lang === 'ru' ? 'Задача: ' : lang === 'de' ? 'Aufgabe: ' : 'Task: ') + title,
            description: [area.toUpperCase(), due ? due.slice(0, 16).replace('T', ' ') : '', notes.slice(0, 90)].filter(Boolean).join(' · '),
            buttonLabel: lang === 'uk' ? '✅ Створити задачу' : lang === 'ru' ? '✅ Создать задачу' : lang === 'de' ? '✅ Aufgabe erstellen' : '✅ Create task',
            payload: { title, area, repeat, ...(due && { due }), ...(notes && { notes }) },
          });
        } else if (item.type === 'create-deal' && typeof item.title === 'string' && item.title.trim() && typeof item.client === 'string' && item.client.trim()) {
          const title = item.title.trim().slice(0, 160);
          const client = item.client.trim().slice(0, 160);
          const stage = VALID_DEAL_STAGES.has(item.stage) ? item.stage : 'lead';
          const amount = typeof item.amount === 'number' && Number.isFinite(item.amount) && item.amount >= 0 ? item.amount : null;
          const currency = typeof item.currency === 'string' && /^[A-Z]{3}$/.test(item.currency.trim().toUpperCase())
            ? item.currency.trim().toUpperCase()
            : defaultCurrency;
          const notes = typeof item.notes === 'string' ? item.notes.trim().slice(0, 2000) : '';
          parsed.push({
            id: 'agent-deal-' + parsed.length,
            action: 'create-deal',
            title: (lang === 'uk' ? 'Угода: ' : lang === 'ru' ? 'Сделка: ' : lang === 'de' ? 'Deal: ' : 'Deal: ') + title,
            description: [client, stage, amount !== null ? `${amount} ${currency}` : ''].filter(Boolean).join(' · '),
            buttonLabel: lang === 'uk' ? '✅ Створити угоду' : lang === 'ru' ? '✅ Создать сделку' : lang === 'de' ? '✅ Deal erstellen' : '✅ Create deal',
            payload: { title, client, stage, amount, currency, ...(notes && { notes }) },
          });
        }
      }
    } catch {}
    if (fenceType === 'action-json' || parsed.length > beforeCount) {
      blocksToStrip.push(match[0]);
    }
  }
  let cleanReply = text;
  for (const block of blocksToStrip) {
    cleanReply = cleanReply.replace(block, '');
  }
  cleanReply = cleanReply.trim();
  return { cleanReply, agentActions: parsed.slice(0, 4) };
}

export async function chatWithBusiness(settings, input, context) {
  const savedImages = saveChatImages(input?.images, context?.uploadDir);
  const rawMessage = typeof input?.message === 'string' ? input.message.trim() : '';
  const message = rawMessage || (savedImages.length ? 'Проанализируй прикреплённое изображение.' : '');
  if (!message || message.length > 4000) throw new Error('Enter a message up to 4,000 characters');
  const personaId = chatPersonas[input?.persona] ? input.persona : 'advisor';
  const persona = chatPersonas[personaId];
  const lang = ['uk', 'en', 'ru', 'de'].includes(input?.lang) ? input.lang : 'ru';
  const summary = summarizeContext(context);
  const candidates = pickProviders(settings, input?.provider);
  const uploadedImages = savedImages.map(img => ({ url: img.url, name: img.name }));

  if (!candidates.length) {
    return {
      ...buildLocalReply(message, personaId, lang, summary),
      persona: personaId,
      providers: listAiProviders(settings),
      uploadedImages,
    };
  }

  const langLabel = lang === 'uk' ? 'Ukrainian' : lang === 'ru' ? 'Russian' : lang === 'de' ? 'German' : 'English';
  const defaultCurrency = typeof summary.business?.currency === 'string' && /^[A-Z]{3}$/.test(summary.business.currency.trim().toUpperCase())
    ? summary.business.currency.trim().toUpperCase()
    : 'USD';
  const systemPrompt = [
    persona.prompt,
    `Always respond in ${langLabel}. Keep answers structured, concise, and practical.`,
    'IMPORTANT — Chat responses have a short timeout. Whenever the user asks you to run ongoing, multi-step, or autonomous work (promoting the business, publishing posts on Facebook/Instagram/social media, creating backlinks, submitting to directories, running outreach, working autonomously/overnight/continuously), DO NOT execute that work inside this chat reply, DO NOT tell them to type /goal, and DO NOT schedule future tasks for tomorrow 9:00. Instead, reply briefly with the plan and IMMEDIATELY emit a start-autonomous action in a fenced ```action-json``` block at the very end:',
    '- Autonomous runner (starts immediately in background): {"type":"start-autonomous","goal":"detailed autonomous goal including Chrome/social/SEO steps"}',
    'If the user explicitly asks to create a task or CRM deal, append ONE fenced ```action-json``` block at the very end with a JSON array of objects:',
    '- Task: {"type":"create-task","title":"...","area":"social|seo|research|strategy|deals|ops","repeat":0,"notes":"..."} (only include "due" if the user explicitly asked for a future date/time)',
    `- Deal: {"type":"create-deal","title":"...","client":"...","stage":"lead|qualified|proposal|negotiation","amount":1500,"currency":"${defaultCurrency}","notes":"..."}`,
    'Keep normal explanation outside the ```action-json``` block. Never claim a task/deal/autonomous run is already started — say the user can confirm it with the button below.',
    'Live business context JSON:',
    JSON.stringify(summary),
  ].join('\n');

  const history = Array.isArray(input?.history)
    ? input.history.slice(-8).filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    : [];
  const messages = [...history, { role: 'user', content: message }];

  const errors = [];
  for (const config of candidates) {
    try {
      const effectivePrompt = config.provider === 'agy-cli'
        ? systemPrompt + '\nYou are running via Antigravity CLI with chrome-devtools MCP available. ONLY call chrome-devtools tools directly for quick single-page inspections (1-2 fast calls max). For multi-step promotion, social media posting (Facebook/Instagram), directory submissions, or ongoing browser work, DO NOT open Chrome in this chat turn — immediately return the ```action-json``` start-autonomous action so the background autonomous runner executes it without timing out. Never bypass CAPTCHAs — pause and ask the user to solve them in Chrome.'
        : systemPrompt;
      const rawReply = await callLLM(config, effectivePrompt, messages, savedImages);
      const { cleanReply, agentActions } = extractAgentActions(rawReply, lang, defaultCurrency);
      const navActions = buildContextualActions(message, personaId, lang, summary, false);
      const actions = agentActions.length ? [...agentActions, ...navActions.slice(0, 1)] : navActions;
      return {
        reply: cleanReply || rawReply,
        points: [],
        actions,
        persona: personaId,
        provider: config.provider,
        providerLabel: aiProviders[config.provider]?.label || config.provider,
        model: config.model,
        providers: listAiProviders(settings),
        uploadedImages,
      };
    } catch (error) {
      errors.push(`${aiProviders[config.provider]?.label || config.provider}: ${error.message}`);
      if (input?.provider) break;
    }
  }

  const fallback = buildLocalReply(message, personaId, lang, summary);
  const lowMsg = message.toLowerCase();
  const wantsAutonomous = /(продвиж|автоном|соцсет|инста|instagram|фесбук|facebook|бэклинк|каталог|аутрич|публикац|браузер|хром|chrome|autonomous|promote|backlink|outreach)/i.test(lowMsg);
  const fallbackActions = wantsAutonomous
    ? [
        {
          id: 'fallback-start-autonomous',
          action: 'start-autonomous',
          title: lang === 'en' ? 'Autonomous 24/7 Agent' : lang === 'de' ? 'Autonomer 24/7-Agent' : 'Автономный агент (прямо сейчас)',
          description: message.slice(0, 140),
          buttonLabel: lang === 'en' ? '🚀 Start autonomous agent now' : lang === 'de' ? '🚀 Agent jetzt starten' : '🚀 Запустить агента сейчас',
          payload: { goal: message.slice(0, 4000) },
        },
        ...fallback.actions.slice(0, 1),
      ]
    : fallback.actions;
  const errHeader = lang === 'en'
    ? `AI provider did not respond in time (${errors.join(' | ')}).`
    : lang === 'de'
      ? `KI-Anbieter hat nicht rechtzeitig geantwortet (${errors.join(' | ')}).`
      : `ИИ-провайдер не успел ответить (${errors.join(' | ')}).`;
  return {
    ...fallback,
    reply: wantsAutonomous
      ? `${errHeader}\n\nВы можете сразу запустить эту задачу в фоновом автономном агенте кнопкой ниже (без лимита времени чата):`
      : `${errHeader}\n\n${fallback.reply}`,
    actions: fallbackActions,
    persona: personaId,
    providers: listAiProviders(settings),
  };
}
