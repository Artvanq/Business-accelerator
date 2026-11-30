// Telegram alerts for promotion: ranking drops after sync and a weekly digest (RU / UK / EN / DE).
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

const DEFAULTS = { enabled: false, chatId: '', lang: 'ru', dropThreshold: 3, notifyDrops: true, notifyDecay: true, decayThreshold: 30, decayAlerted: {}, notifyOvertake: true, weekly: true, weeklyDay: 1, weeklyHour: 9, lastWeeklyAt: 0, lastSent: null };
export const validChatId = v => /^(@[A-Za-z0-9_]{5,32}|-?[1-9][0-9]{0,18})$/.test(String(v || '').trim());

export function alertsStore(folder) {
  const file = new URL('alerts.json', folder);
  const temporary = new URL('alerts.json.tmp', folder);
  let state = { ...DEFAULTS };
  try { state = { ...DEFAULTS, ...JSON.parse(readFileSync(file, 'utf8')) }; } catch (error) { if (error.code !== 'ENOENT') throw error; }
  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    state = next;
  }
  return {
    get: () => state,
    update(input) {
      const chatId = typeof input?.chatId === 'string' ? input.chatId.trim() : state.chatId;
      if (chatId && !validChatId(chatId)) throw new Error('Chat ID: a number like 123456789 / -100123… or @username');
      const int = (v, min, max, d) => (Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max ? Number(v) : d);
      const next = {
        ...state,
        enabled: typeof input?.enabled === 'boolean' ? input.enabled : state.enabled,
        chatId,
        lang: ['ru', 'uk', 'en', 'de'].includes(input?.lang) ? input.lang : state.lang,
        dropThreshold: int(input?.dropThreshold, 1, 50, state.dropThreshold),
        notifyDrops: typeof input?.notifyDrops === 'boolean' ? input.notifyDrops : state.notifyDrops,
        notifyDecay: typeof input?.notifyDecay === 'boolean' ? input.notifyDecay : state.notifyDecay,
        notifyOvertake: typeof input?.notifyOvertake === 'boolean' ? input.notifyOvertake : state.notifyOvertake,
        decayThreshold: int(input?.decayThreshold, 10, 90, state.decayThreshold),
        weekly: typeof input?.weekly === 'boolean' ? input.weekly : state.weekly,
        weeklyDay: int(input?.weeklyDay, 0, 6, state.weeklyDay),
        weeklyHour: int(input?.weeklyHour, 0, 23, state.weeklyHour),
      };
      if (next.enabled && !next.chatId) throw new Error('Enter the chat ID that should receive alerts');
      save(next);
      return next;
    },
    mark(patch) { save({ ...state, ...patch }); },
  };
}

const T = {
  ru: { drops: '📉 Падение позиций', out10: 'вылетел из ТОП-10', lost: 'выпал из выдачи', overdue: '⚠️ Просроченные публикации: {n}', weekly: '📊 Еженедельная сводка по продвижению', avg: 'Средняя позиция', top10: 'В ТОП-10', top3: 'В ТОП-3', moved: 'Выросли / упали', clicks: 'Клики / показы (GSC, 28 дн.)', up: '🚀 Главный рост', down: '📉 Главные падения', next: '🗓 Публикации на неделю', none: 'нет', opps: '💡 Лучшая точка роста', test: '✅ Тестовое сообщение Business OS: оповещения о продвижении настроены.', decay: '📉 Страницы теряют трафик', decayPeriod: 'Клики: {b} против {a}', site: 'Весь сайт: {p} → {c} ({d})', clicksWord: 'кл.', c_rankings: 'упали позиции', c_demand: 'меньше спроса', c_ctr: 'упал CTR', c_lost: 'выпала из выдачи', c_mixed: 'несколько причин', decayMore: '…и ещё {n}. Подробнее — Ключевые слова → «Падение трафика».', decayWeekly: '📉 Теряют трафик', pages: 'страниц: {n}', overtake: '🏁 Конкуренты обогнали вас в Google', ovLine: '• {k}: {c} — {b} → {n}, вы — {o}', ovOut: 'нет в выдаче', ovMore: '…и ещё {n}. Подробнее — «Конкуренты в выдаче».' },
  uk: { drops: '📉 Падіння позицій', out10: 'випав із ТОП-10', lost: 'випав із видачі', overdue: '⚠️ Прострочені публікації: {n}', weekly: '📊 Щотижневе зведення з просування', avg: 'Середня позиція', top10: 'У ТОП-10', top3: 'У ТОП-3', moved: 'Зросли / впали', clicks: 'Кліки / покази (GSC, 28 дн.)', up: '🚀 Найбільше зростання', down: '📉 Найбільші падіння', next: '🗓 Публікації на тиждень', none: 'немає', opps: '💡 Найкраща точка зростання', test: '✅ Тестове повідомлення Business OS: сповіщення про просування налаштовано.', decay: '📉 Сторінки втрачають трафік', decayPeriod: 'Кліки: {b} проти {a}', site: 'Увесь сайт: {p} → {c} ({d})', clicksWord: 'кл.', c_rankings: 'впали позиції', c_demand: 'менше попиту', c_ctr: 'впав CTR', c_lost: 'випала з видачі', c_mixed: 'кілька причин', decayMore: '…і ще {n}. Детальніше — Ключові слова → «Падіння трафіку».', decayWeekly: '📉 Втрачають трафік', pages: 'сторінок: {n}', overtake: '🏁 Конкуренти обігнали вас у Google', ovLine: '• {k}: {c} — {b} → {n}, ви — {o}', ovOut: 'немає у видачі', ovMore: '…і ще {n}. Детальніше — «Конкуренти у видачі».' },
  en: { drops: '📉 Ranking drops', out10: 'fell out of TOP-10', lost: 'dropped out of results', overdue: '⚠️ Overdue publications: {n}', weekly: '📊 Weekly promotion digest', avg: 'Avg. position', top10: 'In TOP-10', top3: 'In TOP-3', moved: 'Improved / declined', clicks: 'Clicks / impressions (GSC, 28 d)', up: '🚀 Top gains', down: '📉 Top drops', next: '🗓 Publishing this week', none: 'none', opps: '💡 Best growth opportunity', test: '✅ Business OS test message: promotion alerts are set up.', decay: '📉 Pages losing traffic', decayPeriod: 'Clicks: {b} vs {a}', site: 'Whole site: {p} → {c} ({d})', clicksWord: 'clicks', c_rankings: 'rankings dropped', c_demand: 'lower demand', c_ctr: 'CTR dropped', c_lost: 'dropped out of search', c_mixed: 'several causes', decayMore: '…and {n} more. Details: Keywords → “Traffic decay”.', decayWeekly: '📉 Losing traffic', pages: 'pages: {n}', overtake: '🏁 Competitors overtook you in Google', ovLine: '• {k}: {c} — {b} → {n}, you — {o}', ovOut: 'not ranking', ovMore: '…and {n} more. Details: “Competitors in Google”.' },
  de: { drops: '📉 Ranking-Verluste', out10: 'aus den TOP-10 gefallen', lost: 'nicht mehr in den Ergebnissen', overdue: '⚠️ Überfällige Beiträge: {n}', weekly: '📊 Wöchentliche Marketing-Übersicht', avg: 'Ø Position', top10: 'In TOP-10', top3: 'In TOP-3', moved: 'Gestiegen / gefallen', clicks: 'Klicks / Impressionen (GSC, 28 T.)', up: '🚀 Größte Gewinne', down: '📉 Größte Verluste', next: '🗓 Beiträge diese Woche', none: 'keine', opps: '💡 Beste Wachstumschance', test: '✅ Testnachricht von Business OS: Marketing-Benachrichtigungen sind eingerichtet.', decay: '📉 Seiten verlieren Traffic', decayPeriod: 'Klicks: {b} gegenüber {a}', site: 'Gesamte Website: {p} → {c} ({d})', clicksWord: 'Klicks', c_rankings: 'Rankings gefallen', c_demand: 'weniger Nachfrage', c_ctr: 'CTR gesunken', c_lost: 'aus der Suche verschwunden', c_mixed: 'mehrere Ursachen', decayMore: '…und {n} weitere. Details: Keywords → „Traffic-Verlust“.', decayWeekly: '📉 Verlieren Traffic', pages: 'Seiten: {n}', overtake: '🏁 Wettbewerber haben Sie in Google überholt', ovLine: '• {k}: {c} — {b} → {n}, Sie — {o}', ovOut: 'nicht im Ranking', ovMore: '…und {n} weitere. Details: „Wettbewerber in Google“.' },
};
const tr = lang => T[lang] ?? T.ru;

/** before: Map(id -> position) captured before the sync; keywords: list after sync. */
export function dropAlertText(before, keywords, { lang = 'ru', threshold = 3, overdue = 0, company = '' } = {}) {
  const t = tr(lang);
  const lines = [];
  for (const k of keywords) {
    const prev = before.get(k.id);
    const now = k.position;
    if (!(prev > 0) || now === null || now === undefined) continue;
    if (now === 0 || now > 100) lines.push(`• ${k.phrase}: ${prev} → — (${t.lost})`);
    else if (prev <= 10 && now > 10) lines.push(`• ${k.phrase}: ${prev} → ${now} (${t.out10})`);
    else if (now - prev >= threshold) lines.push(`• ${k.phrase}: ${prev} → ${now} (▼${now - prev})`);
  }
  if (!lines.length) return '';
  return [`${t.drops}${company ? ' · ' + company : ''}`, '', ...lines.slice(0, 15), ...(overdue ? ['', t.overdue.replace('{n}', overdue)] : [])].join('\n');
}

export function weeklyDigestText({ lang = 'ru', company = '', summary = {}, keywords = [], content = [], opportunities = [], decay = null, now = Date.now() }) {
  const t = tr(lang);
  const nf = n => Number(n || 0).toLocaleString(lang === 'en' ? 'en-US' : lang);
  const clicks = keywords.reduce((s, k) => s + (k.gsc?.clicks || 0), 0);
  const impr = keywords.reduce((s, k) => s + (k.gsc?.impressions || 0), 0);
  const up = keywords.filter(k => k.change > 0).sort((a, b) => b.change - a.change).slice(0, 3);
  const down = keywords.filter(k => k.change < 0).sort((a, b) => a.change - b.change).slice(0, 3);
  const today = new Date(now).toISOString().slice(0, 10);
  const in7 = new Date(now + 7 * 86400_000).toISOString().slice(0, 10);
  const next = content.filter(c => c.status !== 'published' && c.publishDate && c.publishDate >= today && c.publishDate <= in7);
  const overdue = content.filter(c => c.overdue).length;
  const lines = [`${t.weekly}${company ? ' · ' + company : ''}`, '',
    `${t.avg}: ${summary.avgPosition ?? '—'}`, `${t.top3}: ${nf(summary.top3)} · ${t.top10}: ${nf(summary.top10)} / ${nf(summary.total)}`,
    `${t.moved}: ${nf(summary.improved)} / ${nf(summary.declined)}`];
  if (impr) lines.push(`${t.clicks}: ${nf(clicks)} / ${nf(impr)}`);
  lines.push('', t.up + ':', ...(up.length ? up.map(k => `• ${k.phrase}: ${k.position} (▲${k.change})`) : [`• ${t.none}`]));
  lines.push('', t.down + ':', ...(down.length ? down.map(k => `• ${k.phrase}: ${k.position} (▼${-k.change})`) : [`• ${t.none}`]));
  lines.push('', t.next + ':', ...(next.length ? next.slice(0, 7).map(c => `• ${c.publishDate} — ${c.title}`) : [`• ${t.none}`]));
  if (overdue) lines.push('', t.overdue.replace('{n}', overdue));
  const decayPages = decay && !decay.error && Array.isArray(decay.pages) ? decay.pages : [];
  if (decayPages.length) lines.push('', `${t.decayWeekly}: ${t.pages.replace('{n}', decayPages.length)}`, ...decayPages.slice(0, 3).map(x => `• ${shortUrl(x.page)}: ${nf(x.prev.clicks)} → ${nf(x.cur.clicks)} (−${x.dropPct}%)`));
  if (opportunities[0]) lines.push('', `${t.opps}: ${opportunities[0].phrase} (+${nf(opportunities[0].gain)})`);
  return lines.join('\n');
}
const shortUrl = u => String(u || '').replace(/^https?:\/\/(www\.)?/, '').slice(0, 90);
const pct = (p, c) => (p ? Math.round(((c - p) / p) * 100) : 0);

/**
 * Pages that lost at least `threshold`% of clicks (see content-decay.mjs).
 * `skip` — pages already reported recently; returns { text, pages } with the pages included.
 */
export function decayAlertText(decay, { lang = 'ru', threshold = 30, company = '', skip = new Set() } = {}) {
  const t = tr(lang);
  if (!decay || decay.error || !Array.isArray(decay.pages)) return { text: '', pages: [] };
  const nf = n => Number(n || 0).toLocaleString(lang === 'en' ? 'en-US' : lang);
  const pages = decay.pages.filter(x => x.dropPct >= threshold && !skip.has(x.page));
  if (!pages.length) return { text: '', pages: [] };
  const dm = iso => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;
  const range = r => (r ? `${dm(r.startDate)}–${dm(r.endDate)}` : '');
  const lines = [`${t.decay}${company ? ' · ' + company : ''}`];
  if (decay.current && decay.previous) lines.push(t.decayPeriod.replace('{a}', range(decay.previous)).replace('{b}', range(decay.current)));
  if (decay.totals?.prev?.clicks) {
    const { prev, cur } = decay.totals;
    const d = pct(prev.clicks, cur.clicks);
    lines.push(t.site.replace('{p}', nf(prev.clicks)).replace('{c}', nf(cur.clicks)).replace('{d}', (d > 0 ? '+' : '') + d + '%'));
  }
  lines.push('');
  for (const x of pages.slice(0, 8)) {
    lines.push(`• ${shortUrl(x.page)}: ${nf(x.prev.clicks)} → ${nf(x.cur.clicks)} ${t.clicksWord} (−${x.dropPct}%) — ${t['c_' + x.cause] || ''}`);
    if (x.queries?.[0]) lines.push(`   ↳ ${x.queries[0].query}: ${nf(x.queries[0].prevClicks)} → ${nf(x.queries[0].clicks)}`);
  }
  if (pages.length > 8) lines.push('', t.decayMore.replace('{n}', pages.length - 8));
  return { text: lines.join('\n'), pages: pages.map(x => x.page) };
}

/** Keep alerted pages for `days` so the daily sync does not repeat the same alert. */
export function decayMemory(previous = {}, sentPages = [], now = Date.now(), days = 7) {
  const out = {};
  for (const [page, at] of Object.entries(previous || {})) if (now - at < days * 86400_000) out[page] = at;
  for (const page of sentPages) out[page] = now;
  return out;
}

/** Telegram text for competitors that moved above you (see serpOvertakes). */
export function overtakeAlertText(events, { lang = 'ru', company = '' } = {}) {
  const t = tr(lang);
  if (!Array.isArray(events) || !events.length) return '';
  const lines = [`${t.overtake}${company ? ' · ' + company : ''}`, ''];
  for (const e of events.slice(0, 10)) {
    const own = e.ownNow ? (e.ownBefore && e.ownBefore !== e.ownNow ? `${e.ownBefore} → ${e.ownNow}` : String(e.ownNow)) : e.ownBefore ? `${e.ownBefore} → ${t.ovOut}` : t.ovOut;
    lines.push(t.ovLine.replace('{k}', e.phrase).replace('{c}', e.competitor).replace('{b}', e.before ?? t.ovOut).replace('{n}', e.now).replace('{o}', own));
  }
  if (events.length > 10) lines.push('', t.ovMore.replace('{n}', events.length - 10));
  return lines.join('\n');
}

export const testText = lang => tr(lang).test;

/** Is it time for the weekly digest (local server time)? */
export function weeklyDue(state, now = Date.now()) {
  if (!state.enabled || !state.weekly || !state.chatId) return false;
  const d = new Date(now);
  if (d.getDay() !== state.weeklyDay || d.getHours() < state.weeklyHour) return false;
  return now - (state.lastWeeklyAt || 0) > 6 * 86400_000;
}
