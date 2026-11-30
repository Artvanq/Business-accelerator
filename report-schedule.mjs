// Scheduled delivery of the SEO report to clients: email (SMTP) and Telegram (RU / UK / EN / DE).
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { sendMail, validEmail } from './smtp.mjs';
import { validChatId } from './alerts.mjs';

export const smtpProfileName = 'Email (SMTP)';
const DEFAULTS = {
  enabled: false, frequency: 'monthly', weekday: 1, monthDay: 1, hour: 9, lang: 'ru',
  clientIds: [], emails: [], telegramChats: [], subject: '', message: '', lastSentAt: 0, lastAttemptAt: 0, history: [],
};
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const list = (value, max) => [...new Set((Array.isArray(value) ? value : String(value ?? '').split(/[\s,;]+/))
  .map(x => String(x).trim()).filter(Boolean))].slice(0, max);

export function reportScheduleStore(folder) {
  const file = new URL('report-schedule.json', folder);
  const temporary = new URL('report-schedule.json.tmp', folder);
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
      const int = (v, min, max, d) => (Number.isInteger(Number(v)) && v !== '' && v !== null && Number(v) >= min && Number(v) <= max ? Number(v) : d);
      const emails = input?.emails !== undefined ? list(input.emails, 20) : state.emails;
      const bad = emails.find(e => !validEmail(e));
      if (bad) throw new Error(`Invalid email: ${bad.slice(0, 80)}`);
      const telegramChats = input?.telegramChats !== undefined ? list(input.telegramChats, 10) : state.telegramChats;
      const badChat = telegramChats.find(c => !validChatId(c));
      if (badChat) throw new Error(`Invalid Telegram chat ID: ${badChat.slice(0, 40)}`);
      const clientIds = input?.clientIds !== undefined ? list(input.clientIds, 50).filter(id => uuid.test(id)) : state.clientIds;
      const next = {
        ...state,
        enabled: typeof input?.enabled === 'boolean' ? input.enabled : state.enabled,
        frequency: ['weekly', 'monthly'].includes(input?.frequency) ? input.frequency : state.frequency,
        weekday: int(input?.weekday, 0, 6, state.weekday),
        monthDay: int(input?.monthDay, 1, 28, state.monthDay),
        hour: int(input?.hour, 0, 23, state.hour),
        lang: ['ru', 'uk', 'en', 'de'].includes(input?.lang) ? input.lang : state.lang,
        subject: typeof input?.subject === 'string' ? input.subject.replace(/[\r\n]+/g, ' ').trim().slice(0, 200) : state.subject,
        message: typeof input?.message === 'string' ? input.message.trim().slice(0, 2000) : state.message,
        clientIds, emails, telegramChats,
      };
      if (next.enabled && !next.clientIds.length && !next.emails.length && !next.telegramChats.length) throw new Error('Add at least one recipient');
      save(next);
      return next;
    },
    /** Remember an attempt before sending so a crash or slow SMTP cannot cause a double send. */
    markAttempt(now = Date.now()) { save({ ...state, lastAttemptAt: now }); },
    record(entry) {
      const okCount = entry.results.filter(r => r.ok).length;
      save({ ...state, lastSentAt: okCount ? entry.at : state.lastSentAt, history: [entry, ...state.history].slice(0, 20) });
    },
  };
}

/** Is it time to send (server local time)? Uses the last attempt so failures retry on the next period, not every second. */
export function reportDue(state, now = Date.now()) {
  if (!state.enabled) return false;
  const d = new Date(now);
  if (d.getHours() < state.hour) return false;
  const last = Math.max(state.lastSentAt || 0, state.lastAttemptAt || 0);
  if (state.frequency === 'weekly') return d.getDay() === state.weekday && now - last > 6 * 86400_000;
  return d.getDate() === state.monthDay && now - last > 20 * 86400_000;
}

const T = {
  ru: { subject: 'SEO-отчёт · {c} · {m}', hello: 'Здравствуйте!', intro: 'Отправляем регулярный отчёт по продвижению сайта. Полная версия — во вложении: откройте файл в браузере и при желании сохраните в PDF.', avg: 'Средняя позиция', top10: 'Ключей в ТОП-10', moved: 'Выросли / упали', clicks: 'Клики из Google', decay: 'Страниц теряют трафик', bye: 'Если есть вопросы — просто ответьте на это письмо.', file: 'seo-otchet' },
  uk: { subject: 'SEO-звіт · {c} · {m}', hello: 'Вітаємо!', intro: 'Надсилаємо регулярний звіт із просування сайту. Повна версія — у вкладенні: відкрийте файл у браузері та за бажання збережіть у PDF.', avg: 'Середня позиція', top10: 'Ключів у ТОП-10', moved: 'Зросли / впали', clicks: 'Кліки з Google', decay: 'Сторінок втрачають трафік', bye: 'Якщо є запитання — просто дайте відповідь на цей лист.', file: 'seo-zvit' },
  en: { subject: 'SEO report · {c} · {m}', hello: 'Hello,', intro: 'Here is your regular website promotion report. The full version is attached: open the file in a browser and save it as PDF if you like.', avg: 'Average position', top10: 'Keywords in TOP-10', moved: 'Improved / declined', clicks: 'Clicks from Google', decay: 'Pages losing traffic', bye: 'If you have any questions, just reply to this email.', file: 'seo-report' },
  de: { subject: 'SEO-Bericht · {c} · {m}', hello: 'Guten Tag,', intro: 'anbei der regelmäßige Bericht zur Website-Vermarktung. Die vollständige Version finden Sie im Anhang: Datei im Browser öffnen und bei Bedarf als PDF speichern.', avg: 'Ø Position', top10: 'Keywords in TOP-10', moved: 'Gestiegen / gefallen', clicks: 'Klicks aus Google', decay: 'Seiten mit Traffic-Verlust', bye: 'Bei Fragen antworten Sie einfach auf diese E-Mail.', file: 'seo-bericht' },
};
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const locale = l => (l === 'uk' ? 'uk-UA' : l === 'ru' ? 'ru-RU' : l === 'de' ? 'de-DE' : 'en-GB');

/** Subject, plain text, HTML body and the attachment for one report. */
export function composeReportMessage({ state, reportHtml, business = {}, summary = {}, keywords = [], decay = null, now = Date.now() }) {
  const l = T[state.lang] ? state.lang : 'ru';
  const t = T[l];
  const nf = n => Number(n || 0).toLocaleString(locale(l));
  const company = business.company || business.website || 'Business OS';
  const month = new Date(now).toLocaleDateString(locale(l), { month: 'long', year: 'numeric' });
  const subject = (state.subject || t.subject).replace('{c}', company).replace('{m}', month).slice(0, 200);
  const clicks = keywords.reduce((s, k) => s + (k.gsc?.clicks || 0), 0);
  const decayCount = decay && !decay.error && Array.isArray(decay.pages) ? decay.pages.length : 0;
  const facts = [[t.avg, summary.avgPosition ?? '—'], [t.top10, `${nf(summary.top10)} / ${nf(summary.total)}`], [t.moved, `${nf(summary.improved)} / ${nf(summary.declined)}`],
    ...(clicks ? [[t.clicks, nf(clicks)]] : []), ...(decayCount ? [[t.decay, nf(decayCount)]] : [])];
  const message = state.message || '';
  const text = [t.hello, '', message || t.intro, '', ...facts.map(([k, v]) => `• ${k}: ${v}`), '', t.bye, '', company].join('\n');
  const intro = `<div style="font-family:Segoe UI,system-ui,sans-serif;max-width:960px;margin:0 auto 16px;padding:16px 20px;background:#eef7f6;border-radius:10px;color:#122030">
<p style="margin:0 0 8px">${esc(t.hello)}</p><p style="margin:0 0 8px;white-space:pre-line">${esc(message || t.intro)}</p>
<p style="margin:0">${facts.map(([k, v]) => `<b>${esc(k)}:</b> ${esc(v)}`).join(' &nbsp;·&nbsp; ')}</p></div>`;
  const forEmail = String(reportHtml).replace(/<button class="print"[^>]*>[\s\S]*?<\/button>/, '');
  const html = forEmail.includes('<body>') ? forEmail.replace('<body>', '<body>' + intro) : intro + forEmail;
  const filename = `${t.file}-${new Date(now).toISOString().slice(0, 10)}.html`;
  return { subject, text, html, attachment: { filename, content: reportHtml, contentType: 'text/html; charset=utf-8' }, caption: [subject, '', ...facts.map(([k, v]) => `• ${k}: ${v}`)].join('\n').slice(0, 1000) };
}

export function smtpConfig(settings) {
  const profile = settings.list().find(item => item.name === smtpProfileName);
  const p = profile?.parameters || {};
  const host = typeof p.host === 'string' ? p.host.trim() : '';
  const from = typeof p.from === 'string' ? p.from.trim() : '';
  const port = Number(p.port) || 587;
  if (!host || !/^[A-Za-z0-9.-]{1,253}$/.test(host) || !validEmail(from) || port < 1 || port > 65535) return null;
  return { host, port, from, fromName: typeof p.from_name === 'string' ? p.from_name.trim().slice(0, 100) : '', user: typeof p.user === 'string' ? p.user.trim() : '',
    secure: p.secure === true || p.secure === 'true' ? true : p.secure === false || p.secure === 'false' ? false : undefined, hasPassword: profile.keys.includes('PASSWORD') };
}

export async function sendTelegramDocument(token, chatId, { filename, content, caption }) {
  try {
    const form = new FormData();
    form.append('chat_id', chatId);
    form.append('caption', caption);
    form.append('document', new Blob([content], { type: 'text/html' }), filename);
    const response = await fetch('https://api.telegram.org/bot' + token + '/sendDocument', { method: 'POST', body: form, redirect: 'error', signal: AbortSignal.timeout(30000) });
    const data = await response.json().catch(() => ({}));
    if (response.ok && data.ok === true) return { ok: true };
    return { ok: false, error: `Telegram ${response.status}${data.description ? ': ' + String(data.description).slice(0, 120) : ''}` };
  } catch {
    return { ok: false, error: 'Telegram did not respond' };
  }
}

/**
 * Send one report to every recipient. Each recipient is sent separately so clients never see each other's addresses.
 * deps: { smtp (config with password) | null, botToken | '', sendMailImpl, sendTelegramImpl }
 */
export async function deliverReport({ state, clients = [], message, deps }) {
  const byId = new Map(clients.map(c => [c.id, c]));
  const emails = new Map();
  for (const id of state.clientIds) {
    const c = byId.get(id);
    if (c && validEmail(c.email)) emails.set(c.email.trim().toLowerCase(), { to: c.email.trim(), name: c.company || c.name });
  }
  for (const e of state.emails) emails.set(e.toLowerCase(), { to: e, name: '' });
  const results = [];
  for (const { to, name } of emails.values()) {
    if (!deps.smtp) { results.push({ channel: 'email', to, name, ok: false, error: 'SMTP is not configured' }); continue; }
    try {
      await (deps.sendMailImpl || sendMail)({ ...deps.smtp, to: [to], subject: message.subject, html: message.html, text: message.text, attachments: [message.attachment] });
      results.push({ channel: 'email', to, name, ok: true });
    } catch (error) {
      results.push({ channel: 'email', to, name, ok: false, error: String(error.message || error).slice(0, 200) });
    }
  }
  for (const chat of state.telegramChats) {
    if (!deps.botToken) { results.push({ channel: 'telegram', to: chat, ok: false, error: 'Telegram bot is not configured' }); continue; }
    const r = await (deps.sendTelegramImpl || sendTelegramDocument)(deps.botToken, chat, { ...message.attachment, caption: message.caption });
    results.push({ channel: 'telegram', to: chat, ...r });
  }
  return results;
}
