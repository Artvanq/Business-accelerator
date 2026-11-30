const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => htmlEntities[character]);
const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' });

export function quoteSnapshot(task, profile, deal) {
  const versions = (task.history ?? []).filter(event => event.type === 'approved');
  return {
    number: task.id.slice(0, 8).toUpperCase(),
    version: versions.length,
    approvedAt: versions.at(-1)?.at,
    title: task.title,
    kind: task.documentKind === 'contract' ? 'contract' : 'quote',
    company: typeof task.inputs?.company === 'string' ? task.inputs.company : profile?.company,
    client: typeof task.inputs?.client === 'string' ? task.inputs.client : deal?.client,
    draft: task.draft,
  };
}

export function renderQuote(quote) {
  const label = quote.kind === 'contract' ? 'Contract' : 'Quote';
  const rows = [
    ['Number', quote.number + (quote.version ? ' / ' + quote.version : '')],
    ['Approval date (UTC)', quote.approvedAt ? dateFormat.format(quote.approvedAt) : ''],
    ['Contractor', quote.company],
    ['Client', quote.client],
  ].filter(([, value]) => value);
  const metadata = rows.map(([key, value]) => '<div><dt>' + escapeHtml(key) + '</dt><dd>' + escapeHtml(value) + '</dd></div>').join('');
  return `<!doctype html>
<html lang='en'>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${label} · ${escapeHtml(quote.title)}</title>
<style>
@page { margin: 18mm; }
* { box-sizing: border-box; }
body { margin: 0; font: 16px/1.55 system-ui, sans-serif; color: #172434; }
main { max-width: 800px; margin: 32px auto; padding: 0 24px; }
header { border-top: 4px solid #17624f; padding-top: 18px; }
h1 { font-size: 2rem; line-height: 1.2; margin: 8px 0 0; overflow-wrap: anywhere; }
header p, dt { color: #465866; margin: 0; }
dl { display: grid; grid-template-columns: repeat(auto-fit,minmax(180px,1fr)); gap: 12px; margin: 24px 0; padding: 16px 0; border-block: 1px solid #b9c5cb; }
dl div { break-inside: avoid; }
dd { margin: 2px 0 0; overflow-wrap: anywhere; }
article { white-space: pre-wrap; overflow-wrap: anywhere; }
aside { margin-bottom: 18px; color: #465866; }
@media print { main { max-width: none; margin: 0; padding: 0; } aside { display: none; } }
</style>
<main>
<aside>To save as PDF, open your browser’s print menu.</aside>
<header><p>${label}</p><h1>${escapeHtml(quote.title)}</h1></header>
<dl>${metadata}</dl>
<article>${escapeHtml(quote.draft)}</article>
</main>
</html>`;
}
