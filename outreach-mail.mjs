import { ImapFlow } from 'imapflow';
import PostalMime from 'postal-mime';
import { publicationsFromMail } from './chrome-gmail/match.mjs';
export { publicationsFromMail };

export async function publicationFromMessage(source, prospects, receivedAt) {
  const mail = await PostalMime.parse(source, { maxNestingDepth: 12, maxHeadersSize: 64_000 });
  return publicationsFromMail(mail, prospects, receivedAt);
}

export async function scanOutreachMailbox(config, prospects, onCandidate) {
  const client = new ImapFlow({
    host: config.host, port: config.port, secure: true,
    auth: { user: config.user, pass: config.password },
    logger: false, disableAutoIdle: true, connectionTimeout: 10_000, greetingTimeout: 10_000,
    socketTimeout: 20_000, maxLiteralSize: 300_000, maxResponseSize: 350_000,
  });
  client.on('error', () => {});
  try {
    await client.connect();
    const lock = await client.getMailboxLock(config.mailbox, { readOnly: true });
    try {
      const total = client.mailbox.exists;
      if (!total) return;
      const range = `${Math.max(1, total - 59)}:${total}`;
      for await (const message of client.fetch(range, { internalDate: true, source: { start: 0, maxLength: 250_000 } })) {
        if (!message.source || message.source.length >= 250_000 || !message.internalDate) continue;
        const receivedAt = new Date(message.internalDate).getTime();
        let candidates;
        try { candidates = await publicationFromMessage(message.source, prospects, receivedAt); }
        catch { continue; }
        for (const candidate of candidates) onCandidate(candidate);
      }
    } finally { lock.release(); }
  } finally { client.close(); }
}
