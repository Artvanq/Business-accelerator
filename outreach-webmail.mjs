export const webmailProviders = {
  gmail: { url: 'https://mail.google.com/mail/u/0/#inbox', hosts: ['mail.google.com'], login: ['accounts.google.com'] },
  outlook: { url: 'https://outlook.live.com/mail/0/inbox/', hosts: ['outlook.live.com'], login: ['login.live.com', 'login.microsoftonline.com'] },
  microsoft365: { url: 'https://outlook.office.com/mail/inbox', hosts: ['outlook.office.com', 'outlook.office365.com'], login: ['login.microsoftonline.com', 'login.live.com'] },
};

// Runs in the webmail tab. Read the rendered message and click only a selected inbox row.
export function inspectWebmail(provider, config, action, selected) {
  const gmail = provider === 'gmail';
  const url = location.origin + location.pathname;
  const visible = node => node.getClientRects().length > 0;
  if (config.login.includes(location.hostname)) return { state: 'login', url };
  if (!config.hosts.includes(location.hostname)) return { state: 'review', url };
  if ([...document.querySelectorAll('input[autocomplete="one-time-code"], input[type="password"], iframe[src*="captcha"], .g-recaptcha, .h-captcha, .cf-turnstile')].some(visible)) {
    return { state: 'login', url };
  }
  const subjectSelector = gmail ? 'h2.hP' : '[data-testid="message-subject"], [role="heading"]';
  const bodySelector = gmail ? '.a3s' : '[data-testid="message-body"], [aria-label="Message body"], [id^="UniqueMessageBody"]';
  const inboxRows = gmail ? 'tr.zA' : '[data-convid], [data-item-id][role="option"], [role="listbox"] [role="option"]';
  const approvalWords = /(?:approved|published|is live|now live|опубликован|размещён|размещен|одобрен|опублікован|розміщен|genehmigt|veröffentlicht)/i;
  const text = node => node?.innerText?.trim() || node?.textContent?.trim() || '';
  if (action === 'message') {
    const headings = [...document.querySelectorAll(subjectSelector)].filter(visible);
    if (!headings.some(heading => text(heading) === selected.subject)) return { state: 'loading', url };
    const messages = [];
    for (const body of [...document.querySelectorAll(bodySelector)].filter(visible).slice(-8)) {
      const container = gmail ? body.closest('.adn') : body.closest('[data-testid="message"], [role="article"]') || body.parentElement?.parentElement;
      if (!container) continue;
      const meta = container.querySelector(gmail ? '.gD[email]' : '[data-email-address], [email], [title*="@"]');
      const address = meta?.getAttribute('email') || meta?.getAttribute('data-email-address') || meta?.getAttribute('title') || '';
      const sender = address.match(/[\w.+%-]+@[\w.-]+\.[a-z]{2,}/i)?.[0];
      const stamp = container.querySelector(gmail ? '.g3[title], time[datetime]' : 'time[datetime], [data-testid="message-date"][title]');
      const receivedAt = Date.parse(stamp?.getAttribute('datetime') || stamp?.getAttribute('title') || '');
      if (!sender || !Number.isFinite(receivedAt)) continue;
      const quoted = 'blockquote, .gmail_quote, [data-testid="quoted-message"]';
      const copy = body.cloneNode(true);
      for (const node of copy.querySelectorAll(quoted)) node.remove();
      const links = [...body.querySelectorAll('a[href]')].filter(link => visible(link) && !link.closest(quoted))
        .slice(0, 40).map(link => link.href);
      messages.push({ subject: selected.subject, from: { address: sender }, text: text(copy).slice(0, 30_000), links, receivedAt });
    }
    return messages.length ? { state: 'messages', messages, url } : { state: 'loading', url };
  }
  const rows = [...document.querySelectorAll(inboxRows)].filter(visible).slice(0, 60);
  const candidates = [];
  for (const [index, row] of rows.entries()) {
    const subjectNode = row.querySelector(gmail ? '.bog' : '[data-testid="message-subject"], [data-testid="mail-list-item-subject"], [title]');
    const subject = text(subjectNode);
    if (!subject || !approvalWords.test(subject + ' ' + text(row).slice(0, 1200))) continue;
    if (action === 'open' && index === selected.index && subject === selected.subject) {
      subjectNode.click();
      return { state: 'opened', url };
    }
    candidates.push({ index, subject });
  }
  const inbox = rows.length || (gmail ? document.querySelector('input[name="q"]') : document.querySelector('[role="listbox"], input[aria-label*="Search" i]'));
  return inbox ? { state: 'inbox', candidates, url } : { state: 'loading', url };
}
