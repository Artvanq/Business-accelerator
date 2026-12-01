import { ImapFlow } from 'imapflow';
import PostalMime from 'postal-mime';

const CONFIRM_SUBJECT_OR_BODY_RE = /(?:best[aä]tig|aktivier|freischalt|verifizier|e-?mail\s*best|anmeldung|registrier|eintrag\s*best|confirm|verify|verification|activate|activation|validate|opt-?in|подтверд|активир)/i;
const CONFIRM_URL_RE = /(?:confirm|verify|verif|activat|aktivier|bestaetig|bestatig|freischalt|validate|optin|opt-in|doi|token=|key=|hash=|code=|auth=|register|registrier|eintrag|email|mail)/i;
const IGNORE_URL_RE = /(?:unsubscribe|abmelden|optout|opt-out|datenschutz|privacy|impressum|agb|terms|cookie|facebook\.com|instagram\.com|linkedin\.com|twitter\.com|x\.com|youtube\.com|xing\.com|google\.com\/maps|w3\.org|schemas\.|fonts\.googleapis)/i;
const CODE_RE = /(?:code|pin|otp|best[aä]tigungscode|verifizierungscode|aktivierungscode|sicherheitscode|код)[^0-9A-Za-z]{0,20}([0-9]{4,8})/i;

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function extractUrlsFromMail(mail) {
  const urls = new Map(); // href -> { href, score, label }
  const addUrl = (rawHref, label = '') => {
    const cleaned = decodeHtmlEntities(rawHref).trim().replace(/[),.;>]+$/, '');
    if (!/^https?:\/\//i.test(cleaned)) return;
    if (cleaned.length > 1200 || IGNORE_URL_RE.test(cleaned)) return;
    let parsed;
    try { parsed = new URL(cleaned); } catch { return; }
    if (parsed.username || parsed.password) return;
    const href = parsed.href;
    let score = 0;
    if (CONFIRM_URL_RE.test(href)) score += 3;
    if (CONFIRM_SUBJECT_OR_BODY_RE.test(label)) score += 4;
    if (/[?&](?:token|key|hash|code|id|t|k|c|v)=/i.test(href)) score += 2;
    if (parsed.pathname.length > 15) score += 1;
    const prev = urls.get(href);
    if (!prev || score > prev.score) {
      urls.set(href, { href, score, label: label.slice(0, 120) });
    }
  };

  const html = String(mail.html || '');
  if (html) {
    const aRe = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = aRe.exec(html)) !== null) {
      const label = (m[2] || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      addUrl(m[1], label);
    }
  }

  const text = String(mail.text || '');
  if (text) {
    const urlRe = /https?:\/\/[^\s<>"']+/gi;
    let m;
    while ((m = urlRe.exec(text)) !== null) {
      addUrl(m[0], '');
    }
  }

  return [...urls.values()]
    .filter(u => u.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

function extractCodesFromMail(mail) {
  const text = [mail.subject || '', mail.text || '', String(mail.html || '').replace(/<[^>]+>/g, ' ')].join('\n');
  const codes = new Set();
  const m = text.match(CODE_RE);
  if (m && m[1]) codes.add(m[1]);
  return [...codes];
}

function domainOfHost(str) {
  try {
    return new URL(str).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

export async function fetchRecentConfirmationMails(config, { limit = 35, maxAgeHours = 72, domainFilter = '' } = {}) {
  const client = new ImapFlow({
    host: config.host,
    port: Number(config.port) || 993,
    secure: Number(config.port) !== 143,
    auth: { user: config.user, pass: config.password },
    logger: false,
    disableAutoIdle: true,
    connectionTimeout: 12_000,
    greetingTimeout: 12_000,
    socketTimeout: 25_000,
    maxLiteralSize: 350_000,
    maxResponseSize: 400_000,
  });
  client.on('error', () => {});

  const cutoff = Date.now() - maxAgeHours * 3600_000;
  const normFilter = String(domainFilter || '').trim().toLowerCase().replace(/^www\./, '');
  const results = [];

  try {
    await client.connect();
    const lock = await client.getMailboxLock(config.mailbox || 'INBOX', { readOnly: true });
    try {
      const total = client.mailbox.exists;
      if (!total) return results;
      const start = Math.max(1, total - Math.max(5, limit) + 1);
      const range = `${start}:${total}`;
      for await (const message of client.fetch(range, { internalDate: true, source: { start: 0, maxLength: 300_000 } })) {
        if (!message.source || !message.internalDate) continue;
        const receivedAt = new Date(message.internalDate).getTime();
        if (receivedAt < cutoff) continue;
        let mail;
        try {
          mail = await PostalMime.parse(message.source, { maxNestingDepth: 12, maxHeadersSize: 64_000 });
        } catch {
          continue;
        }
        const subject = String(mail.subject || '').trim();
        const fromAddress = String(mail.from?.address || '').trim().toLowerCase();
        const fromDomain = fromAddress.includes('@') ? fromAddress.split('@')[1].replace(/^www\./, '') : '';
        const plainBody = String(mail.text || '').slice(0, 6000);
        const combined = `${subject}\n${plainBody}`;

        const urls = extractUrlsFromMail(mail);
        const codes = extractCodesFromMail(mail);

        if (normFilter) {
          const matchesDomain =
            fromDomain.includes(normFilter) ||
            subject.toLowerCase().includes(normFilter) ||
            plainBody.toLowerCase().includes(normFilter) ||
            urls.some(u => domainOfHost(u.href).includes(normFilter));
          if (!matchesDomain) continue;
        } else {
          if (!CONFIRM_SUBJECT_OR_BODY_RE.test(combined)) continue;
          if (!urls.length && !codes.length) continue;
        }

        results.push({
          receivedAt,
          subject: subject.slice(0, 200),
          from: fromAddress,
          fromDomain,
          urls,
          codes,
          snippet: plainBody.replace(/\s+/g, ' ').trim().slice(0, 400),
        });
      }
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {});
    try { client.close(); } catch {}
  }

  return results.sort((a, b) => b.receivedAt - a.receivedAt);
}

export async function approveConfirmationEmails(config, { alreadyApproved = [], maxAgeHours = 48 } = {}) {
  const seen = new Set(Array.isArray(alreadyApproved) ? alreadyApproved : []);
  const mails = await fetchRecentConfirmationMails(config, { limit: 40, maxAgeHours });
  const approved = [];
  const errors = [];

  for (const mail of mails) {
    const topLink = mail.urls[0];
    if (!topLink || seen.has(topLink.href)) continue;
    seen.add(topLink.href);
    try {
      const res = await fetch(topLink.href, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(12_000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8',
        },
      });
      approved.push({
        url: topLink.href,
        finalUrl: res.url || topLink.href,
        domain: domainOfHost(res.url || topLink.href) || mail.fromDomain,
        subject: mail.subject,
        from: mail.from,
        status: res.status,
        ok: res.ok,
        at: Date.now(),
      });
    } catch (err) {
      errors.push({
        url: topLink.href,
        domain: domainOfHost(topLink.href) || mail.fromDomain,
        subject: mail.subject,
        error: err?.message || String(err),
      });
    }
  }

  return { scanned: mails.length, approved, errors };
}
