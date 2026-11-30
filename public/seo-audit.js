const get = selector => document.querySelector(selector);
const form = get('#seo-audit-form');
const dialog = get('#seo-audit-dialog');
const status = get('#seo-audit-status');
const results = get('#seo-audit-results');
const plan = get('#seo-audit-plan');
const findings = get('#seo-audit-findings');
const taskButton = get('#seo-audit-task');
const maxBytes = 1_000_000;
let lastAudit;
let verifyingTask = false;
let auditVersion = 0;

/* ---- i18n (RU / UK / EN / DE) ---- */
const AUDIT_L10N = {
  ru: { Issue: 'Исправить', Review: 'Проверить', found: 'Найдено замечаний: {n}.', none: 'По выполненным проверкам замечаний нет.', verifyHint: 'Загрузите или вставьте обновлённый HTML страницы.', taskTitle: 'Исправить замечания SEO-аудита', rerun: 'Повторите HTML-аудит обновлённой страницы и проверьте выбранные пункты.',
    facts: { 'Title': 'Title', 'Meta description': 'Meta description', 'Canonical': 'Canonical', 'H1 headings': 'Заголовки H1', 'Images': 'Изображения', 'Links with href': 'Ссылки', 'JSON-LD blocks': 'Блоки JSON-LD' },
    title_missing: 'Добавьте информативный тег title.', title_dup: 'Оставьте один тег title и удалите дубли.', desc_missing: 'Добавьте meta description с кратким описанием страницы.', desc_dup: 'Оставьте один meta description и удалите дубли.', canon_dup: 'Оставьте нужный canonical и удалите дубли.', canon_empty: 'Укажите адрес в ссылке canonical.', canon_rel: 'Используйте абсолютный canonical-адрес (http/https).', canon_proto: 'Canonical должен использовать HTTP(S) и не содержать #фрагмент.', canon_bad: 'Замените некорректный canonical-адрес.', noindex: 'В meta-теге {x} стоит запрет индексации. Проверьте, что это сделано намеренно.', h1_missing: 'Добавьте информативный заголовок H1.', h1_multi: 'Найдено несколько H1. Проверьте, как подан главный заголовок.', alt: 'Изображений без атрибута alt: {n}. Опишите значимые изображения, у декоративных оставьте пустой alt.', jsonld: 'Исправьте блоки JSON-LD ({n}): они должны содержать корректный JSON-объект или массив.',
    e_url: 'Введите адрес страницы, начиная с https:// или http://.', e_src: 'Чтобы проверить обратную ссылку, укажите адрес страницы-источника.', e_both: 'Выберите файл или вставьте HTML — что-то одно.', e_size: 'HTML больше 1 МБ.', e_html: 'Вставьте HTML-разметку или загрузите HTML-файл.',
    bl_count: 'Подходящих ссылок в HTML: {n}.', bl_none: 'Подходящей ссылки в HTML нет.', bl_noanchor: 'Без анкора', bl_norel: 'Без rel', bl_loading: 'Загружаю проверки…', bl_empty: 'Сохранённых проверок пока нет.', bl_fail: 'Не удалось загрузить проверки ссылок.', bl_saved: 'Сохранено · {x}',
    changes: { first: 'Первая проверка', found: 'Появилась после отсутствия', missing: 'Пропала', changed: 'Изменились параметры ссылки', same: 'Без изменений' } },
  uk: { Issue: 'Виправити', Review: 'Перевірити', found: 'Знайдено зауважень: {n}.', none: 'За виконаними перевірками зауважень немає.', verifyHint: 'Завантажте або вставте оновлений HTML сторінки.', taskTitle: 'Виправити зауваження SEO-аудиту', rerun: 'Повторіть HTML-аудит оновленої сторінки й перевірте вибрані пункти.',
    facts: { 'Title': 'Title', 'Meta description': 'Meta description', 'Canonical': 'Canonical', 'H1 headings': 'Заголовки H1', 'Images': 'Зображення', 'Links with href': 'Посилання', 'JSON-LD blocks': 'Блоки JSON-LD' },
    title_missing: 'Додайте інформативний тег title.', title_dup: 'Залиште один тег title і видаліть дублі.', desc_missing: 'Додайте meta description з коротким описом сторінки.', desc_dup: 'Залиште один meta description і видаліть дублі.', canon_dup: 'Залиште потрібний canonical і видаліть дублі.', canon_empty: 'Вкажіть адресу в посиланні canonical.', canon_rel: 'Використовуйте абсолютну canonical-адресу (http/https).', canon_proto: 'Canonical має використовувати HTTP(S) і не містити #фрагмент.', canon_bad: 'Замініть некоректну canonical-адресу.', noindex: 'У meta-тезі {x} стоїть заборона індексації. Перевірте, що це зроблено навмисно.', h1_missing: 'Додайте інформативний заголовок H1.', h1_multi: 'Знайдено кілька H1. Перевірте, як подано головний заголовок.', alt: 'Зображень без атрибута alt: {n}. Опишіть значущі зображення, у декоративних залиште порожній alt.', jsonld: 'Виправте блоки JSON-LD ({n}): вони мають містити коректний JSON-об’єкт або масив.',
    e_url: 'Введіть адресу сторінки, що починається з https:// або http://.', e_src: 'Щоб перевірити зворотне посилання, вкажіть адресу сторінки-джерела.', e_both: 'Виберіть файл або вставте HTML — щось одне.', e_size: 'HTML більший за 1 МБ.', e_html: 'Вставте HTML-розмітку або завантажте HTML-файл.',
    bl_count: 'Відповідних посилань у HTML: {n}.', bl_none: 'Відповідного посилання в HTML немає.', bl_noanchor: 'Без анкора', bl_norel: 'Без rel', bl_loading: 'Завантажую перевірки…', bl_empty: 'Збережених перевірок поки немає.', bl_fail: 'Не вдалося завантажити перевірки посилань.', bl_saved: 'Збережено · {x}',
    changes: { first: 'Перша перевірка', found: 'З’явилося після відсутності', missing: 'Зникло', changed: 'Змінилися параметри посилання', same: 'Без змін' } },
  en: { Issue: 'Fix', Review: 'Review', found: '{n} findings.', none: 'No findings in the checks included here.', verifyHint: 'Upload or paste the updated page HTML.', taskTitle: 'Address HTML audit findings', rerun: 'Rerun the HTML audit on the updated page and verify the selected items.',
    facts: { 'Title': 'Title', 'Meta description': 'Meta description', 'Canonical': 'Canonical', 'H1 headings': 'H1 headings', 'Images': 'Images', 'Links with href': 'Links with href', 'JSON-LD blocks': 'JSON-LD blocks' },
    title_missing: 'Add a descriptive page title.', title_dup: 'Keep one title element and remove the duplicates.', desc_missing: 'Add a meta description that summarizes the page.', desc_dup: 'Keep one meta description and remove the duplicates.', canon_dup: 'Keep the intended canonical link and remove the duplicates.', canon_empty: 'Set the URL on the canonical link.', canon_rel: 'Use an absolute HTTP(S) canonical URL.', canon_proto: 'The canonical URL must use HTTP(S) and should omit fragments.', canon_bad: 'Replace the invalid canonical URL.', noindex: 'An indexing exclusion is present in a {x} meta tag. Check whether this is intentional.', h1_missing: 'Add a descriptive H1 for the page.', h1_multi: 'Multiple H1 headings were found. Review how the main heading is presented.', alt: '{n} image(s) have no alt attribute. Describe meaningful images and use an empty alt for decorative images.', jsonld: 'Repair {n} JSON-LD block(s) so they contain valid JSON objects or arrays.',
    e_url: 'Enter a page URL starting with https:// or http://.', e_src: 'Enter the source page URL to check a backlink.', e_both: 'Choose a file or paste HTML.', e_size: 'The HTML exceeds 1 MB.', e_html: 'Enter HTML markup or upload an HTML file.',
    bl_count: '{n} matching link(s) in the supplied HTML.', bl_none: 'No matching link in the supplied HTML.', bl_noanchor: 'No anchor text', bl_norel: 'No rel attributes', bl_loading: 'Loading checks…', bl_empty: 'No saved checks yet.', bl_fail: 'Could not load the backlink checks.', bl_saved: 'Saved · {x}',
    changes: { first: 'First check', found: 'Found after missing', missing: 'Missing after being present', changed: 'Link details changed', same: 'Unchanged' } },
  de: { Issue: 'Beheben', Review: 'Prüfen', found: 'Gefundene Hinweise: {n}.', none: 'Bei den durchgeführten Prüfungen keine Hinweise.', verifyHint: 'Laden Sie das aktualisierte HTML der Seite hoch oder fügen Sie es ein.', taskTitle: 'Hinweise aus dem SEO-Audit beheben', rerun: 'Führen Sie das HTML-Audit für die aktualisierte Seite erneut aus und prüfen Sie die ausgewählten Punkte.',
    facts: { 'Title': 'Title', 'Meta description': 'Meta-Description', 'Canonical': 'Canonical', 'H1 headings': 'H1-Überschriften', 'Images': 'Bilder', 'Links with href': 'Links', 'JSON-LD blocks': 'JSON-LD-Blöcke' },
    title_missing: 'Fügen Sie einen aussagekräftigen Title hinzu.', title_dup: 'Behalten Sie ein Title-Element und entfernen Sie die Duplikate.', desc_missing: 'Fügen Sie eine Meta-Description hinzu, die die Seite zusammenfasst.', desc_dup: 'Behalten Sie eine Meta-Description und entfernen Sie die Duplikate.', canon_dup: 'Behalten Sie den gewünschten Canonical-Link und entfernen Sie die Duplikate.', canon_empty: 'Tragen Sie die URL im Canonical-Link ein.', canon_rel: 'Verwenden Sie eine absolute HTTP(S)-Canonical-URL.', canon_proto: 'Die Canonical-URL muss HTTP(S) verwenden und sollte kein #Fragment enthalten.', canon_bad: 'Ersetzen Sie die ungültige Canonical-URL.', noindex: 'Im Meta-Tag {x} ist ein Indexierungsausschluss gesetzt. Prüfen Sie, ob das beabsichtigt ist.', h1_missing: 'Fügen Sie eine aussagekräftige H1 hinzu.', h1_multi: 'Mehrere H1-Überschriften gefunden. Prüfen Sie, wie die Hauptüberschrift dargestellt wird.', alt: '{n} Bild(er) ohne alt-Attribut. Beschreiben Sie wichtige Bilder, dekorative erhalten ein leeres alt.', jsonld: 'Reparieren Sie {n} JSON-LD-Block/Blöcke, damit sie gültige JSON-Objekte oder Arrays enthalten.',
    e_url: 'Geben Sie eine Seiten-URL ein, die mit https:// oder http:// beginnt.', e_src: 'Geben Sie die URL der Quellseite ein, um einen Backlink zu prüfen.', e_both: 'Wählen Sie eine Datei oder fügen Sie HTML ein — nicht beides.', e_size: 'Das HTML ist größer als 1 MB.', e_html: 'Fügen Sie HTML-Markup ein oder laden Sie eine HTML-Datei hoch.',
    bl_count: 'Passende Links im HTML: {n}.', bl_none: 'Kein passender Link im HTML.', bl_noanchor: 'Kein Ankertext', bl_norel: 'Keine rel-Attribute', bl_loading: 'Prüfungen werden geladen…', bl_empty: 'Noch keine gespeicherten Prüfungen.', bl_fail: 'Backlink-Prüfungen konnten nicht geladen werden.', bl_saved: 'Gespeichert · {x}',
    changes: { first: 'Erste Prüfung', found: 'Nach Fehlen gefunden', missing: 'Fehlt jetzt', changed: 'Link-Details geändert', same: 'Unverändert' } },
};
const auditLang = () => AUDIT_L10N[window.BIZ_LANG] ? window.BIZ_LANG : 'ru';
const at = (key, vars = {}) => String(AUDIT_L10N[auditLang()][key] ?? AUDIT_L10N.en[key] ?? key).replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? '');
// Checks keep their original English text as a stable key; it is translated only for display.
const AUDIT_MESSAGES = [
  [/^Add a descriptive page title\.$/, 'title_missing'], [/^Keep one title element/, 'title_dup'],
  [/^Add a meta description/, 'desc_missing'], [/^Keep one meta description/, 'desc_dup'],
  [/^Keep the intended canonical/, 'canon_dup'], [/^Set the URL on the canonical/, 'canon_empty'],
  [/^Use an absolute HTTP\(S\) canonical/, 'canon_rel'], [/^The canonical URL must use HTTP/, 'canon_proto'],
  [/^Replace the invalid canonical/, 'canon_bad'], [/^An indexing exclusion is present in a (\S+) meta tag/, 'noindex', 'x'],
  [/^Add a descriptive H1/, 'h1_missing'], [/^Multiple H1 headings/, 'h1_multi'],
  [/^(\d+) image\(s\) have no alt/, 'alt', 'n'], [/^Repair (\d+) JSON-LD/, 'jsonld', 'n'],
  [/^Enter a page URL starting/, 'e_url'], [/^Enter the source page URL/, 'e_src'], [/^Choose a file or paste HTML/, 'e_both'],
  [/^The HTML exceeds 1 MB/, 'e_size'], [/^Enter HTML markup/, 'e_html'],
];
function auditText(message) {
  for (const [re, key, param] of AUDIT_MESSAGES) {
    const m = String(message).match(re);
    if (m) return at(key, param ? { [param]: m[1] } : {});
  }
  return message;
}
const findingLine = item => at(item.level) + ' · ' + auditText(item.message);

function pageUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch {}
  throw new Error('Enter a page URL starting with https:// or http://.');
}

function parseHtml(html) {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content;
}

function auditHtml(fragment, url = '') {
  const query = selector => [...fragment.querySelectorAll(selector)];
  const findings = [];
  const facts = [];
  const flag = (level, message) => findings.push({ level, message });
  const text = value => value?.trim().replace(/\s+/gu, ' ') || '';
  const titles = query('title:not(svg title)');
  const title = text(titles[0]?.textContent);
  const descriptions = query('meta[name="description" i]');
  const description = text(descriptions[0]?.getAttribute('content'));
  const canonicals = query('link[rel~="canonical" i]');
  const canonical = text(canonicals[0]?.getAttribute('href'));
  const headings = query('h1');
  const images = query('img');
  const links = query('a[href], area[href]');
  const jsonLd = query('script[type="application/ld+json" i]');
  facts.push(['Title', title], ['Meta description', description], ['Canonical', canonical],
    ['H1 headings', headings.length], ['Images', images.length], ['Links with href', links.length], ['JSON-LD blocks', jsonLd.length]);

  if (!title) flag('Issue', 'Add a descriptive page title.');
  if (titles.length > 1) flag('Issue', 'Keep one title element and remove the duplicates.');
  if (!description) flag('Review', 'Add a meta description that summarizes the page.');
  if (descriptions.length > 1) flag('Review', 'Keep one meta description and remove the duplicates.');
  if (canonicals.length > 1) flag('Issue', 'Keep the intended canonical link and remove the duplicates.');
  if (canonicals.length && !canonical) flag('Issue', 'Set the URL on the canonical link.');
  if (canonical) {
    try {
      if (!/^https?:\/\//i.test(canonical)) flag('Review', 'Use an absolute HTTP(S) canonical URL.');
      const resolved = new URL(canonical, url || 'https://example.invalid');
      if (!['http:', 'https:'].includes(resolved.protocol) || resolved.hash) flag('Issue', 'The canonical URL must use HTTP(S) and should omit fragments.');
    } catch { flag('Issue', 'Replace the invalid canonical URL.'); }
  }
  const robots = query('meta[name="robots" i], meta[name="googlebot" i]');
  for (const element of robots) {
    const content = element.getAttribute('content') ?? '';
    if (content.toLowerCase().split(/[,\s]+/).some(token => token === 'noindex' || token === 'none')) {
      flag('Issue', 'An indexing exclusion is present in a ' + element.getAttribute('name').toLowerCase() + ' meta tag. Check whether this is intentional.');
    }
  }
  if (!headings.some(element => text(element.textContent))) flag('Review', 'Add a descriptive H1 for the page.');
  if (headings.length > 1) flag('Review', 'Multiple H1 headings were found. Review how the main heading is presented.');
  const missingAlt = images.filter(image => !image.hasAttribute('alt')).length;
  if (missingAlt) flag('Review', missingAlt + ' image(s) have no alt attribute. Describe meaningful images and use an empty alt for decorative images.');
  const invalidJson = jsonLd.filter(script => {
    try { const value = JSON.parse(script.textContent); return !value || typeof value !== 'object'; }
    catch { return true; }
  }).length;
  if (invalidJson) flag('Issue', 'Repair ' + invalidJson + ' JSON-LD block(s) so they contain valid JSON objects or arrays.');
  findings.sort((a, b) => Number(b.level === 'Issue') - Number(a.level === 'Issue'));
  return { facts, findings };
}

function inspectBacklink(fragment, source, target) {
  const targetUrl = new URL(target);
  targetUrl.hash = '';
  let base = source;
  const baseHref = fragment.querySelector('base[href]')?.getAttribute('href');
  if (baseHref) {
    try { base = new URL(baseHref, source).href; } catch {}
  }
  const samples = [];
  let count = 0;
  for (const link of fragment.querySelectorAll('a[href]')) {
    try {
      const url = new URL(link.getAttribute('href'), base);
      url.hash = '';
      if (url.href !== targetUrl.href) continue;
      count++;
      if (samples.length === 20) continue;
      const anchor = (link.textContent.trim() || link.querySelector('img[alt]')?.getAttribute('alt') || '').replace(/\s+/gu, ' ').slice(0, 240);
      const rel = [...new Set((link.getAttribute('rel') ?? '').toLowerCase().trim().split(/\s+/u))]
        .filter(value => /^[a-z0-9_-]{1,40}$/.test(value)).slice(0, 12).sort();
      samples.push({ anchor, rel });
    } catch {}
  }
  return { source, target: targetUrl.href, samples, count };
}

const backlinkResult = get('#backlink-result');
const history = get('#backlink-history');
const backlinkStatus = get('#backlink-status');
const saveBacklink = get('#backlink-save');
const changes = { first: 'First check', found: 'Found after missing', missing: 'Missing after being present', changed: 'Link details changed', same: 'Unchanged' };
const historyDate = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

function showBacklink(result) {
  backlinkResult.hidden = !result;
  backlinkStatus.textContent = '';
  saveBacklink.disabled = false;
  if (!result) return;
  get('#backlink-count').textContent = result.count ? at('bl_count', { n: result.count }) : at('bl_none');
  const list = get('#backlink-samples');
  list.replaceChildren();
  for (const { anchor, rel } of result.samples) {
    const item = document.createElement('li');
    item.textContent = (anchor || at('bl_noanchor')) + ' · ' + (rel.length ? rel.join(', ') : at('bl_norel'));
    list.append(item);
  }
}

async function loadBacklinkHistory() {
  const state = get('#backlink-history-status');
  const list = get('#backlink-history-items');
  state.textContent = at('bl_loading');
  list.replaceChildren();
  try {
    const response = await fetch('/api/backlinks');
    if (!response.ok) throw new Error();
    const checks = await response.json();
    for (const check of checks) {
      const item = document.createElement('li');
      item.textContent = [historyDate.format(check.at), check.source + ' → ' + check.target,
        check.count + ' matching link(s)', changes[check.change]].join(' · ');
      list.append(item);
    }
    state.textContent = checks.length ? '' : at('bl_empty');
  } catch { state.textContent = at('bl_fail'); }
}

history.ontoggle = () => { if (history.open) void loadBacklinkHistory(); };
saveBacklink.onclick = async () => {
  const check = lastAudit?.backlink;
  if (!check) return;
  saveBacklink.disabled = true;
  try {
    const response = await fetch('/api/backlinks', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(check),
    });
    const saved = await response.json();
    if (!response.ok) throw new Error(saved.error);
    if (lastAudit?.backlink === check) backlinkStatus.textContent = at('bl_saved', { x: AUDIT_L10N[auditLang()].changes[saved.change] ?? changes[saved.change] });
    if (history.open) void loadBacklinkHistory();
  } catch (error) {
    if (lastAudit?.backlink === check) {
      backlinkStatus.textContent = error.message;
      saveBacklink.disabled = false;
    }
  }
};

function resetAudit() {
  auditVersion++;
  form.reset();
  form.querySelector('[type="submit"]').disabled = false;
  lastAudit = undefined;
  results.hidden = true;
  showBacklink();
  status.textContent = '';
}

get('#open-seo-audit').onclick = () => {
  if (verifyingTask) resetAudit();
  verifyingTask = false;
  dialog.showModal();
};
document.addEventListener('seo:verify-audit', event => {
  resetAudit();
  verifyingTask = true;
  form.elements.pageUrl.value = event.detail.url || '';
  status.textContent = at('verifyHint');
  dialog.dataset.dialogMode = 'modal';
  try { dialog.showModal(); } finally { delete dialog.dataset.dialogMode; }
});
get('#close-seo-audit').onclick = () => dialog.close();
form.onsubmit = async event => {
  event.preventDefault();
  const version = ++auditVersion;
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  results.hidden = true;
  showBacklink();
  lastAudit = undefined;
  status.textContent = '';
  try {
    const url = pageUrl(form.elements.pageUrl.value.trim());
    const target = pageUrl(form.elements.backlinkTarget.value.trim());
    if (target && !url) throw new Error('Enter the source page URL to check a backlink.');
    const file = form.elements.htmlFile.files[0];
    const pasted = form.elements.htmlText.value;
    if (file && pasted.trim()) throw new Error('Choose a file or paste HTML.');
    if (file?.size > maxBytes || new Blob([pasted]).size > maxBytes) throw new Error('The HTML exceeds 1 MB.');
    const html = file ? await file.text() : pasted;
    if (version !== auditVersion) return;
    if (!html.trim() || !/<[a-z][^>]*>/i.test(html)) throw new Error('Enter HTML markup or upload an HTML file.');
    const fragment = parseHtml(html);
    const audit = auditHtml(fragment, url);
    const backlink = target ? inspectBacklink(fragment, url, target) : undefined;
    lastAudit = { ...audit, url, backlink };
    showBacklink(backlink);
    renderAuditResult();
    results.hidden = false;
  } catch (error) {
    if (version === auditVersion) status.textContent = auditText(error.message);
  } finally {
    if (version === auditVersion) submit.disabled = false;
  }
};

function renderAuditResult() {
  const audit = lastAudit;
  if (!audit) return;
  const facts = get('#seo-audit-facts');
  facts.replaceChildren();
  for (const [key, value] of audit.facts) {
    const term = document.createElement('dt');
    const data = document.createElement('dd');
    term.textContent = AUDIT_L10N[auditLang()].facts[key] ?? key;
    data.textContent = value === '' ? '—' : String(value).slice(0, 500);
    facts.append(term, data);
  }
  findings.replaceChildren();
  for (const [index, item] of audit.findings.entries()) {
    const entry = document.createElement('li');
    const description = findingLine(item);
    if (verifyingTask) {
      entry.textContent = description;
    } else {
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = String(index);
      checkbox.checked = true;
      label.append(checkbox, description);
      entry.append(label);
    }
    findings.append(entry);
  }
  status.textContent = audit.findings.length ? at('found', { n: audit.findings.length }) : at('none');
  plan.hidden = !audit.findings.length;
  taskButton.hidden = verifyingTask;
  taskButton.disabled = !audit.findings.length;
}
window.addEventListener('biz:lang', () => {
  if (!results.hidden) renderAuditResult();
  if (lastAudit?.backlink) showBacklink(lastAudit.backlink);
});

findings.onchange = () => {
  taskButton.disabled = !findings.querySelector('input:checked');
};

taskButton.onclick = () => {
  if (!lastAudit || verifyingTask) return;
  const selected = [...findings.querySelectorAll('input:checked')]
    .map(input => lastAudit.findings[Number(input.value)]);
  if (!selected.length) return;
  const auditFindings = selected.map(findingLine).join('\n');
  dialog.close();
  document.dispatchEvent(new CustomEvent('seo:audit-task', { detail: { url: lastAudit.url, auditFindings: auditFindings.slice(0, 6000), title: at('taskTitle'), lang: auditLang() } }));
};
