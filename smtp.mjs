// Minimal SMTP client (no dependencies): implicit TLS (465) or STARTTLS (587/25), AUTH PLAIN/LOGIN,
// MIME message with an HTML body and attachments. Used to email the scheduled SEO report.
import net from 'node:net';
import tls from 'node:tls';
import { randomBytes } from 'node:crypto';
import { hostname } from 'node:os';

export const emailPattern = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,63}$/;
export const validEmail = value => typeof value === 'string' && value.length <= 254 && emailPattern.test(value.trim());
const noBreaks = value => String(value ?? '').replace(/[\r\n]+/g, ' ');
const b64 = value => Buffer.from(value).toString('base64');
const wrap = value => value.replace(/.{1,76}/g, '$&\r\n');
const encodeWord = value => (/^[\x20-\x7e]*$/.test(value) ? value : `=?UTF-8?B?${b64(value)}?=`);
const isLocalHost = host => ['localhost', '127.0.0.1', '::1'].includes(String(host).toLowerCase());

/** Build an RFC 5322 / MIME message. */
export function buildMessage({ from, fromName = '', to, subject, html, text = '', attachments = [], date = new Date(), domain = 'localhost' }) {
  const boundary = 'bos-' + randomBytes(12).toString('hex');
  const alt = 'alt-' + randomBytes(12).toString('hex');
  const headers = [
    `From: ${fromName ? encodeWord(noBreaks(fromName)) + ' ' : ''}<${from}>`,
    `To: ${to.join(', ')}`,
    `Subject: ${encodeWord(noBreaks(subject))}`,
    `Date: ${date.toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${randomBytes(16).toString('hex')}@${domain}>`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
  ];
  const parts = [
    `--${boundary}\r\nContent-Type: multipart/alternative; boundary="${alt}"\r\n\r\n` +
    `--${alt}\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap(b64(text || ' '))}` +
    `--${alt}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap(b64(html || ''))}` +
    `--${alt}--\r\n`,
    ...attachments.map(a => {
      const name = noBreaks(a.filename).replace(/"/g, '');
      return `--${boundary}\r\nContent-Type: ${a.contentType || 'application/octet-stream'}; name="${encodeWord(name)}"\r\n` +
        `Content-Disposition: attachment; filename="${encodeWord(name)}"; filename*=UTF-8''${encodeURIComponent(name)}\r\n` +
        `Content-Transfer-Encoding: base64\r\n\r\n${wrap(b64(a.content))}`;
    }),
  ];
  return headers.join('\r\n') + '\r\n\r\n' + parts.join('') + `--${boundary}--\r\n`;
}

/** Line reader for SMTP replies (handles multi-line "250-" responses). */
function replies(socket) {
  let buffer = '';
  let waiting = null;
  const queue = [];
  let lines = [];
  let failure = null;
  const onData = chunk => {
    buffer += chunk.toString('utf8');
    let index;
    while ((index = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, index).replace(/\r$/, '');
      buffer = buffer.slice(index + 1);
      lines.push(line);
      if (/^\d{3}(?: |$)/.test(line)) {
        const reply = { code: Number(line.slice(0, 3)), lines };
        lines = [];
        if (waiting) { const w = waiting; waiting = null; w.resolve(reply); } else queue.push(reply);
      }
    }
  };
  const onError = error => { failure = error; if (waiting) { const w = waiting; waiting = null; w.reject(error); } };
  socket.on('data', onData);
  socket.on('error', onError);
  socket.on('close', () => onError(new Error('SMTP connection closed')));
  return {
    next: () => (queue.length ? Promise.resolve(queue.shift()) : failure ? Promise.reject(failure) : new Promise((resolve, reject) => { waiting = { resolve, reject }; })),
    detach: () => { socket.off('data', onData); socket.off('error', onError); socket.removeAllListeners('close'); },
  };
}

export async function sendMail({ host, port = 587, secure, user = '', pass = '', from, fromName = '', to, subject, html, text, attachments = [], timeoutMs = 20000, tlsOptions = {} }) {
  if (!host || typeof host !== 'string') throw new Error('SMTP host is not set');
  if (!validEmail(from)) throw new Error('Sender address (from) is not a valid email');
  const recipients = [...new Set((Array.isArray(to) ? to : [to]).map(x => String(x || '').trim()).filter(Boolean))];
  if (!recipients.length || !recipients.every(validEmail)) throw new Error('Check recipient email addresses');
  const implicit = secure ?? Number(port) === 465;
  const domain = hostname().replace(/[^A-Za-z0-9.-]/g, '') || 'localhost';
  let socket = implicit
    ? tls.connect({ host, port: Number(port), servername: host, ...tlsOptions })
    : net.connect({ host, port: Number(port) });
  socket.setTimeout(timeoutMs, () => socket.destroy(new Error('SMTP timeout')));
  let reader = replies(socket);
  const expect = async (codes, step) => {
    const reply = await reader.next();
    if (!codes.includes(reply.code)) throw new Error(`SMTP ${step} failed: ${reply.lines.at(-1)?.slice(0, 200) || reply.code}`);
    return reply;
  };
  const send = (line, codes, step) => { socket.write(line + '\r\n'); return expect(codes, step); };
  try {
    await expect([220], 'greeting');
    let ehlo = await send(`EHLO ${domain}`, [250], 'EHLO');
    let encrypted = implicit;
    if (!implicit && ehlo.lines.some(l => /^250[- ]STARTTLS/i.test(l))) {
      await send('STARTTLS', [220], 'STARTTLS');
      reader.detach();
      socket = await new Promise((resolve, reject) => {
        const secured = tls.connect({ socket, servername: host, ...tlsOptions }, () => resolve(secured));
        secured.once('error', reject);
      });
      socket.setTimeout(timeoutMs, () => socket.destroy(new Error('SMTP timeout')));
      reader = replies(socket);
      encrypted = true;
      ehlo = await send(`EHLO ${domain}`, [250], 'EHLO');
    }
    if (user) {
      if (!encrypted && !isLocalHost(host)) throw new Error('The SMTP server does not offer encryption — refusing to send the password in plain text');
      const auth = ehlo.lines.find(l => /^250[- ]AUTH/i.test(l)) || '';
      if (/\bPLAIN\b/i.test(auth) || !/\bLOGIN\b/i.test(auth)) {
        await send('AUTH PLAIN ' + b64(`\0${user}\0${pass}`), [235], 'authentication');
      } else {
        await send('AUTH LOGIN', [334], 'authentication');
        await send(b64(user), [334], 'authentication');
        await send(b64(pass), [235], 'authentication');
      }
    }
    await send(`MAIL FROM:<${from}>`, [250], 'MAIL FROM');
    for (const rcpt of recipients) await send(`RCPT TO:<${rcpt}>`, [250, 251], 'RCPT TO');
    await send('DATA', [354], 'DATA');
    const message = buildMessage({ from, fromName, to: recipients, subject, html, text, attachments, domain });
    socket.write(message.replace(/\r\n\./g, '\r\n..') + '\r\n.\r\n');
    const accepted = await expect([250], 'message');
    socket.write('QUIT\r\n');
    return { accepted: recipients, response: accepted.lines.at(-1) };
  } finally {
    setTimeout(() => socket.destroy(), 200).unref();
  }
}
