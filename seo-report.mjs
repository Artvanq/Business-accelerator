// Printable SEO / promotion report (RU / UK / EN / DE). Open in a browser and print to PDF.
const T = {
  ru: { title: 'Отчёт по продвижению', generated: 'Сформирован', overview: 'Ключевые показатели', avgPos: 'Средняя позиция', top3: 'В ТОП-3', top10: 'В ТОП-10', tracked: 'Ключей', improved: 'Выросли', declined: 'Упали', clicks: 'Клики (GSC)', impressions: 'Показы (GSC)', estClicks: 'Оценка кликов/мес',
    keywords: 'Позиции ключевых слов', kw: 'Ключ', pos: 'Позиция', chg: 'Изм.', best: 'Лучшая', vol: 'Частота', page: 'Страница', winners: 'Главный рост', losers: 'Главные падения', none: 'Нет данных',
    opps: 'Точки роста', striking: 'Близко к ТОП-3', lowctr: 'Низкий CTR — переписать title/description', gain: '+кликов/мес', content: 'Контент', published: 'Опубликовано за месяц', upcoming: 'Запланировано', print: '🖨 Печать / сохранить в PDF', source: 'Источник позиций: Google Search Console и ручные замеры', notRanking: 'вне ТОП-100', synced: 'Последняя синхронизация с Search Console', decay: 'Страницы, теряющие трафик', decayHint: 'Клики за последний период против предыдущего такой же длины', clicksShort: 'Клики', cause: 'Вероятная причина', c_rankings: 'упали позиции', c_demand: 'меньше спроса', c_ctr: 'упал CTR', c_lost: 'выпала из выдачи', c_mixed: 'несколько причин', site: 'Весь сайт', changes: 'Изменения на сайте за 90 дней', wholeSite: 'весь сайт', serpTitle: 'Конкуренты в выдаче Google', serpSite: 'Сайт', serpVis: 'Видимость', serpAvg: 'Ср. позиция', serpTop10: 'В ТОП-10', serpYou: 'вы', serpAhead: 'Где конкуренты выше', serpNote: 'Проверено ключей: {n} · {d}', serpOut: 'нет в ТОП-{d}' },
  uk: { title: 'Звіт із просування', generated: 'Сформовано', overview: 'Ключові показники', avgPos: 'Середня позиція', top3: 'У ТОП-3', top10: 'У ТОП-10', tracked: 'Ключів', improved: 'Зросли', declined: 'Впали', clicks: 'Кліки (GSC)', impressions: 'Покази (GSC)', estClicks: 'Оцінка кліків/міс',
    keywords: 'Позиції ключових слів', kw: 'Ключ', pos: 'Позиція', chg: 'Зм.', best: 'Найкраща', vol: 'Частота', page: 'Сторінка', winners: 'Найбільше зростання', losers: 'Найбільші падіння', none: 'Немає даних',
    opps: 'Точки зростання', striking: 'Близько до ТОП-3', lowctr: 'Низький CTR — переписати title/description', gain: '+кліків/міс', content: 'Контент', published: 'Опубліковано за місяць', upcoming: 'Заплановано', print: '🖨 Друк / зберегти в PDF', source: 'Джерело позицій: Google Search Console та ручні заміри', notRanking: 'поза ТОП-100', synced: 'Остання синхронізація з Search Console', decay: 'Сторінки, що втрачають трафік', decayHint: 'Кліки за останній період проти попереднього такої ж довжини', clicksShort: 'Кліки', cause: 'Ймовірна причина', c_rankings: 'впали позиції', c_demand: 'менше попиту', c_ctr: 'впав CTR', c_lost: 'випала з видачі', c_mixed: 'кілька причин', site: 'Увесь сайт', changes: 'Зміни на сайті за 90 днів', wholeSite: 'увесь сайт', serpTitle: 'Конкуренти у видачі Google', serpSite: 'Сайт', serpVis: 'Видимість', serpAvg: 'Сер. позиція', serpTop10: 'У ТОП-10', serpYou: 'ви', serpAhead: 'Де конкуренти вище', serpNote: 'Перевірено ключів: {n} · {d}', serpOut: 'немає в ТОП-{d}' },
  en: { title: 'Promotion report', generated: 'Generated', overview: 'Key metrics', avgPos: 'Avg. position', top3: 'In TOP-3', top10: 'In TOP-10', tracked: 'Keywords', improved: 'Improved', declined: 'Declined', clicks: 'Clicks (GSC)', impressions: 'Impressions (GSC)', estClicks: 'Est. clicks/mo',
    keywords: 'Keyword rankings', kw: 'Keyword', pos: 'Position', chg: 'Chg.', best: 'Best', vol: 'Volume', page: 'Page', winners: 'Top gains', losers: 'Top drops', none: 'No data',
    opps: 'Growth opportunities', striking: 'Close to TOP-3', lowctr: 'Low CTR — rewrite title/description', gain: '+clicks/mo', content: 'Content', published: 'Published this month', upcoming: 'Scheduled', print: '🖨 Print / save as PDF', source: 'Ranking source: Google Search Console and manual checks', notRanking: 'not in TOP-100', synced: 'Last Search Console sync', decay: 'Pages losing traffic', decayHint: 'Clicks in the latest period vs the previous period of the same length', clicksShort: 'Clicks', cause: 'Likely cause', c_rankings: 'rankings dropped', c_demand: 'lower demand', c_ctr: 'CTR dropped', c_lost: 'dropped out of search', c_mixed: 'several causes', site: 'Whole site', changes: 'Site changes in the last 90 days', wholeSite: 'whole site', serpTitle: 'Competitors in Google results', serpSite: 'Site', serpVis: 'Visibility', serpAvg: 'Avg. position', serpTop10: 'In TOP-10', serpYou: 'you', serpAhead: 'Where competitors rank higher', serpNote: 'Keywords checked: {n} · {d}', serpOut: 'not in TOP-{d}' },
  de: { title: 'Marketing-Bericht', generated: 'Erstellt', overview: 'Kennzahlen', avgPos: 'Ø Position', top3: 'In TOP-3', top10: 'In TOP-10', tracked: 'Keywords', improved: 'Gestiegen', declined: 'Gefallen', clicks: 'Klicks (GSC)', impressions: 'Impressionen (GSC)', estClicks: 'Geschätzte Klicks/Monat',
    keywords: 'Keyword-Rankings', kw: 'Keyword', pos: 'Position', chg: 'Änd.', best: 'Beste', vol: 'Volumen', page: 'Seite', winners: 'Größte Gewinne', losers: 'Größte Verluste', none: 'Keine Daten',
    opps: 'Wachstumschancen', striking: 'Nah an TOP-3', lowctr: 'Niedrige CTR — Title/Description überarbeiten', gain: '+Klicks/Monat', content: 'Content', published: 'Diesen Monat veröffentlicht', upcoming: 'Geplant', print: '🖨 Drucken / als PDF speichern', source: 'Ranking-Quelle: Google Search Console und manuelle Prüfungen', notRanking: 'nicht in TOP-100', synced: 'Letzte Search-Console-Synchronisierung', decay: 'Seiten mit Traffic-Verlust', decayHint: 'Klicks im letzten Zeitraum gegenüber dem vorherigen gleich langen Zeitraum', clicksShort: 'Klicks', cause: 'Wahrscheinliche Ursache', c_rankings: 'Rankings gefallen', c_demand: 'weniger Nachfrage', c_ctr: 'CTR gesunken', c_lost: 'aus der Suche verschwunden', c_mixed: 'mehrere Ursachen', site: 'Gesamte Website', changes: 'Änderungen an der Website (90 Tage)', wholeSite: 'gesamte Website', serpTitle: 'Wettbewerber in den Google-Ergebnissen', serpSite: 'Website', serpVis: 'Sichtbarkeit', serpAvg: 'Ø Position', serpTop10: 'In TOP-10', serpYou: 'Sie', serpAhead: 'Wo Wettbewerber vorn liegen', serpNote: 'Geprüfte Keywords: {n} · {d}', serpOut: 'nicht in TOP-{d}' },
};
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const locale = l => (l === 'uk' ? 'uk-UA' : l === 'ru' ? 'ru-RU' : l === 'de' ? 'de-DE' : 'en-GB');

export function renderSeoReportHtml({ lang = 'ru', business = {}, summary = {}, keywords = [], opportunities = [], content = [], syncMeta = {}, annotations = [], serp = null, now = Date.now() }) {
  const l = T[lang] ? lang : 'ru';
  const t = T[l];
  const num = n => Number(n || 0).toLocaleString(locale(l));
  const date = ms => new Date(ms).toLocaleDateString(locale(l), { day: '2-digit', month: 'long', year: 'numeric' });
  const gscClicks = keywords.reduce((s, k) => s + (k.gsc?.clicks || 0), 0);
  const gscImpr = keywords.reduce((s, k) => s + (k.gsc?.impressions || 0), 0);
  const tiles = [[t.tracked, num(summary.total)], [t.avgPos, summary.avgPosition ?? '—'], [t.top3, num(summary.top3)], [t.top10, num(summary.top10)],
    [t.improved, num(summary.improved)], [t.declined, num(summary.declined)],
    ...(gscImpr ? [[t.clicks, num(gscClicks)], [t.impressions, num(gscImpr)]] : [[t.estClicks, num(summary.estClicks)]])];
  const pos = k => (k.position > 0 ? k.position : k.position === 0 ? t.notRanking : '—');
  const chg = c => (c > 0 ? `<span class="up">▲${c}</span>` : c < 0 ? `<span class="down">▼${-c}</span>` : c === 0 ? '±0' : '');
  const sorted = [...keywords].sort((a, b) => (a.position > 0 ? a.position : 999) - (b.position > 0 ? b.position : 999));
  const movers = (list, dir) => list.filter(k => dir > 0 ? k.change > 0 : k.change < 0).sort((a, b) => dir > 0 ? b.change - a.change : a.change - b.change).slice(0, 5);
  const moverList = (items) => items.length ? `<ul>${items.map(k => `<li><b>${esc(k.phrase)}</b> — ${pos(k)} ${chg(k.change)}</li>`).join('')}</ul>` : `<p class="muted">${t.none}</p>`;
  const month = new Date(now).getMonth(), year = new Date(now).getFullYear();
  const published = content.filter(c => c.status === 'published' && c.publishedAt && new Date(c.publishedAt).getMonth() === month && new Date(c.publishedAt).getFullYear() === year);
  const decay = syncMeta.decay && !syncMeta.decay.error ? syncMeta.decay : {};
  const decayPages = (decay.pages || []).slice(0, 10);
  const since90 = new Date(now - 90 * 86400_000).toISOString().slice(0, 10);
  const changes = annotations.filter(a => a.date >= since90).slice(0, 20);
  const todayIso = new Date(now).toISOString().slice(0, 10);
  const upcoming = content.filter(c => c.status !== 'published' && c.publishDate && c.publishDate >= todayIso).slice(0, 10);
  return `<!doctype html><html lang="${l}"><head><meta charset="utf-8"><title>${esc(t.title)} · ${esc(business.company || 'Business OS')}</title>
<style>
body{font-family:"Segoe UI",system-ui,sans-serif;color:#122030;margin:0;background:#f2f5f9}
.page{max-width:960px;margin:24px auto;background:#fff;padding:36px 44px;border-radius:12px;box-shadow:0 2px 12px rgba(0,0,0,.06)}
h1{margin:0;font-size:26px}h2{font-size:17px;margin:28px 0 10px;border-bottom:2px solid #088276;padding-bottom:6px}
.muted{color:#56697c}.meta{color:#56697c;font-size:13px;margin-top:4px}
.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.tile{border:1px solid #d5dfe9;border-radius:10px;padding:10px 12px}
.tile span{display:block;font-size:12px;color:#56697c}.tile b{font-size:22px}
table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid #e3eaf1}th{color:#56697c;font-size:12px}
td.n{font-variant-numeric:tabular-nums;white-space:nowrap}.up{color:#057a4b;font-weight:600}.down{color:#cc2b45;font-weight:600}
.two{display:grid;grid-template-columns:1fr 1fr;gap:20px}ul{margin:0;padding-left:18px}li{margin:4px 0}
.url{color:#56697c;font-size:11.5px;word-break:break-all}.print{position:fixed;top:16px;right:16px;padding:10px 16px;border:0;border-radius:8px;background:#088276;color:#fff;font-size:14px;cursor:pointer}
@media print{body{background:#fff}.page{box-shadow:none;margin:0;max-width:none;padding:0}.print{display:none}h2{break-after:avoid}tr{break-inside:avoid}}
</style></head><body><button class="print" onclick="print()">${t.print}</button><div class="page">
<h1>${esc(t.title)}${business.company ? ' · ' + esc(business.company) : ''}</h1>
<div class="meta">${t.generated}: ${date(now)}${business.website ? ' · ' + esc(business.website) : ''}${syncMeta.lastSync ? ` · ${t.synced}: ${date(syncMeta.lastSync)}` : ''}</div>
<h2>${t.overview}</h2><div class="tiles">${tiles.map(([k, v]) => `<div class="tile"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>
<div class="two"><div><h2>${t.winners}</h2>${moverList(movers(keywords, 1))}</div><div><h2>${t.losers}</h2>${moverList(movers(keywords, -1))}</div></div>
<h2>${t.keywords}</h2>${sorted.length ? `<table><thead><tr><th>${t.kw}</th><th>${t.pos}</th><th>${t.chg}</th><th>${t.best}</th><th>${t.vol}</th>${gscImpr ? `<th>${t.clicks}</th><th>${t.impressions}</th>` : ''}</tr></thead><tbody>
${sorted.map(k => `<tr><td><b>${esc(k.phrase)}</b>${k.url ? `<div class="url">${esc(k.url)}</div>` : ''}</td><td class="n">${pos(k)}</td><td class="n">${chg(k.change)}</td><td class="n">${k.best ?? '—'}</td><td class="n">${num(k.volume)}</td>${gscImpr ? `<td class="n">${num(k.gsc?.clicks)}</td><td class="n">${num(k.gsc?.impressions)}</td>` : ''}</tr>`).join('')}
</tbody></table>` : `<p class="muted">${t.none}</p>`}
${opportunities.length ? `<h2>${t.opps}</h2><table><thead><tr><th>${t.kw}</th><th></th><th>${t.pos}</th><th>${t.gain}</th></tr></thead><tbody>
${opportunities.slice(0, 10).map(o => `<tr><td><b>${esc(o.phrase)}</b>${o.url ? `<div class="url">${esc(o.url)}</div>` : ''}</td><td>${o.type === 'lowctr' ? t.lowctr : t.striking}</td><td class="n">${o.position}</td><td class="n up">+${num(o.gain)}</td></tr>`).join('')}
</tbody></table>` : ''}
${decayPages.length ? `<h2>${t.decay}</h2><p class="meta">${t.decayHint}: ${esc(decay.previous?.startDate)} – ${esc(decay.previous?.endDate)} → ${esc(decay.current?.startDate)} – ${esc(decay.current?.endDate)}${decay.totals ? ` · ${t.site}: ${num(decay.totals.prev.clicks)} → ${num(decay.totals.cur.clicks)}` : ''}</p>
<table><thead><tr><th>${t.page}</th><th>${t.clicksShort}</th><th>${t.pos}</th><th>${t.cause}</th></tr></thead><tbody>
${decayPages.map(x => `<tr><td><div class="url">${esc(x.page)}</div></td><td class="n">${num(x.prev.clicks)} → ${num(x.cur.clicks)} <span class="down">−${x.dropPct}%</span></td><td class="n">${x.prev.position ?? '—'} → ${x.cur.position ?? '—'}</td><td>${esc(t['c_' + x.cause] || '')}</td></tr>`).join('')}
</tbody></table>` : ''}
${changes.length ? `<h2>${t.changes}</h2><ul>${changes.map(a => `<li><b>${esc(a.date)}</b> — ${esc(a.text)} <span class="url">${a.url ? esc(a.url) : t.wholeSite}</span></li>`).join('')}</ul>` : ''}
${serp?.analysis?.checked ? `<h2>${t.serpTitle}</h2><p class="meta">${t.serpNote.replace('{n}', num(serp.analysis.checked)).replace('{d}', serp.lastRunAt ? date(serp.lastRunAt) : '')}</p>
<table><thead><tr><th>${t.serpSite}</th><th>${t.serpVis}</th><th>${t.serpAvg}</th><th>${t.top3}</th><th>${t.serpTop10}</th></tr></thead><tbody>
${[...serp.analysis.table].sort((a, b) => b.visibility - a.visibility).map(x => `<tr><td><b>${esc(x.key === 'you' ? (x.domain || '') + ' (' + t.serpYou + ')' : x.name)}</b>${x.key === 'you' ? '' : `<div class="url">${esc(x.domain)}</div>`}</td><td class="n">${x.visibility}%</td><td class="n">${x.avgPosition ?? '—'}</td><td class="n">${num(x.top3)}</td><td class="n">${num(x.top10)}</td></tr>`).join('')}
</tbody></table>
${serp.analysis.outranked.length ? `<h2>${t.serpAhead}</h2><table><thead><tr><th>${t.kw}</th><th>${t.serpYou}</th><th></th></tr></thead><tbody>
${serp.analysis.outranked.slice(0, 10).map(r => `<tr><td><b>${esc(r.phrase)}</b></td><td class="n">${r.cells[0].position ?? t.serpOut.replace('{d}', serp.depth)}</td><td>${r.ahead.map(a => esc((serp.analysis.players.find(p => p.key === a.key)?.name || a.key) + ': ' + a.position)).join(' · ')}</td></tr>`).join('')}
</tbody></table>` : ''}` : ''}
<h2>${t.content}</h2><div class="two"><div><b>${t.published}: ${published.length}</b>${published.length ? `<ul>${published.map(c => `<li>${esc(c.title)}${c.url ? ` — <span class="url">${esc(c.url)}</span>` : ''}</li>`).join('')}</ul>` : ''}</div>
<div><b>${t.upcoming}: ${upcoming.length}</b>${upcoming.length ? `<ul>${upcoming.map(c => `<li>${esc(c.publishDate)} — ${esc(c.title)}</li>`).join('')}</ul>` : ''}</div></div>
<p class="meta" style="margin-top:28px">${t.source}</p>
</div></body></html>`;
}
