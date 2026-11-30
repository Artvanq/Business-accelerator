export function publicationUrl(value) {
  if (typeof value !== 'string' || value.length > 1000) return '';
  let url;
  try { url = new URL(value); } catch { return ''; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.pathname === '/' ||
      /(?:^|\/)(?:login|signin|sign-in|logout|confirm|activate|verify|unsubscribe|reset|account|submit)(?:\/|\.|$)/i.test(url.pathname)) return '';
  const parameters = [...url.searchParams];
  if (parameters.length && (parameters.length !== 1 || !/^(?:id|listing_id|p)$/.test(parameters[0][0]) || !/^\d+$/.test(parameters[0][1]))) return '';
  url.hash = '';
  return url.href;
}

export function publicationsFromMail(mail, prospects, receivedAt) {
  const sender = mail.from?.address?.trim().toLowerCase();
  if (!sender || !Number.isFinite(receivedAt)) return [];
  const content = (mail.text || '').split(/^\s*(?:On .+ wrote:|-----Original Message-----|>)/im)[0];
  const html = (mail.html || '').split(/<blockquote\b/i)[0];
  const body = content || html.replace(/<[^>]*>/g, ' ');
  const summary = (mail.subject || '') + '\n' + body;
  if (!/(?:\b(?:approved|published|accepted|is live|now live|listing is active)\b|опубликован|размещён|размещен|одобрен|опублікован|розміщен|genehmigt|veröffentlicht|freigeschaltet)/i.test(summary) ||
      /(?:\bnot (?:yet )?(?:approved|published|accepted|live)\b|\bpending (?:approval|review)\b|\bonce (?:it is |it's )?(?:approved|published)\b|nicht (?:genehmigt|veröffentlicht|freigeschaltet)|не (?:опубликован|одобрен|размещён|размещен))/i.test(summary)) return [];

  const urls = new Set();
  const rawLinks = [
    ...Array.from(content.matchAll(/https:\/\/[^\s<>"']+/gi), match => match[0]),
    ...Array.from(html.matchAll(/<a\b[^>]*\s+href\s*=\s*(["'])(https:\/\/[^"'<>]+)\1/gi), match => match[2]),
    ...(mail.links || []),
  ];
  for (const raw of rawLinks) {
    if (typeof raw !== 'string') continue;
    const url = publicationUrl(raw.replace(/[,.!;)\]]+$/, ''));
    if (url) urls.add(url);
  }
  const candidates = [];
  for (const prospect of prospects) {
    if (receivedAt < (prospect.browser.submittedAt ?? prospect.browser.at ?? prospect.updatedAt) ||
        (sender !== prospect.contactEmail?.toLowerCase() && sender.split('@').at(-1)?.replace(/^www\./, '') !== prospect.domain)) continue;
    const matches = [...urls].filter(url => new URL(url).hostname.toLowerCase().replace(/^www\./, '') === prospect.domain &&
      url !== prospect.url && url !== prospect.targetPage);
    if (matches.length === 1) candidates.push({ id: prospect.id, url: matches[0] });
  }
  return candidates.length === 1 ? candidates : [];
}
