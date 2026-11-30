const dialog = document.querySelector('#growth-dialog');
const form = document.querySelector('#growth-form');
const fields = form.elements;
const status = document.querySelector('#growth-status');
const leadStatus = document.querySelector('#growth-lead-status');
const auditStatus = document.querySelector('#growth-audit-status');
const leads = document.querySelector('#growth-leads');
const audits = document.querySelector('#growth-audits');

for (const name of ['leadDays', 'auditDays']) {
  for (const days of [1, 3, 7, 14, 30]) fields[name].add(new Option(String(days), String(days)));
}

async function request(path = '', method = 'GET', data) {
  const response = await fetch('/api/growth' + path, { method,
    ...(data && { body: JSON.stringify(data), headers: { 'Content-Type': 'application/json' } }) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function render(state, populate = false) {
  if (populate) {
    for (const name of ['query', 'location', 'country', 'language', 'leadDays', 'auditDays']) fields[name].value = state.config[name];
    for (const name of ['leadsEnabled', 'auditEnabled']) fields[name].checked = state.config[name];
    fields.auditPaths.value = (state.config.auditPaths || []).join('\n');
  }
  const stamp = at => new Date(at).toLocaleString();
  const leadJob = state.jobs.leads;
  leadStatus.textContent = !state.searchReady ? 'Подключите Serper или DataForSEO в настройках поискового провайдера.'
    : state.running.includes('leads') ? 'Ищу компании…'
    : leadJob?.error || (leadJob ? `Последний поиск: ${stamp(leadJob.at)} · новых: ${leadJob.added ?? 0}` : '');
  const auditJob = state.jobs.audit;
  auditStatus.textContent = !state.website ? 'Укажите сайт в профиле бизнеса.'
    : state.running.includes('audit') ? `Проверяю ${state.website}…`
    : [state.website, auditJob && `последний запуск: ${stamp(auditJob.at)}`, auditJob?.error].filter(Boolean).join(' · ');
  leads.replaceChildren(...state.leads.slice(0, 100).map(item => {
    const row = document.createElement('li');
    const link = document.createElement('a');
    link.href = item.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = item.title;
    row.append(link, ' · ' + item.domain + ' · ' + item.location);
    return row;
  }));
  audits.replaceChildren(...state.audits.slice(0, 10).map((report, index) => {
    const details = document.createElement('details');
    details.open = index === 0;
    const summary = document.createElement('summary');
    summary.textContent = stamp(report.at);
    details.append(summary);
    const pages = document.createElement('ul');
    for (const page of report.pages) {
      const row = document.createElement('li');
      const label = document.createElement('strong');
      label.textContent = page.url;
      const result = page.error || [page.status && 'HTTP ' + page.status, page.loadMs && page.loadMs + ' мс',
        ...(page.findings.length ? page.findings : ['Замечаний по проверенным параметрам нет'])].filter(Boolean).join(' · ');
      row.append(label, ' · ' + result);
      pages.append(row);
    }
    details.append(pages);
    return details;
  }));
}

document.querySelector('#open-growth').onclick = async () => {
  if (!dialog.open) dialog.showModal();
  status.textContent = 'Загружаю…';
  try { render(await request(), true); status.textContent = ''; }
  catch (error) { status.textContent = error.message; }
};
document.querySelector('#close-growth').onclick = () => dialog.close();

form.onsubmit = async event => {
  event.preventDefault();
  const buttons = [...form.querySelectorAll('button')];
  buttons.forEach(button => { button.disabled = true; });
  const kind = event.submitter?.value;
  status.textContent = kind ? 'Выполняю проверку…' : 'Сохраняю…';
  try {
    const data = Object.fromEntries(new FormData(form));
    for (const name of ['leadDays', 'auditDays']) data[name] = Number(data[name]);
    for (const name of ['leadsEnabled', 'auditEnabled']) data[name] = fields[name].checked;
    render(await request('', 'PUT', data), true);
    if (kind) render(await request('/run', 'POST', { kind }));
    status.textContent = kind ? 'Запуск завершён.' : 'Расписание сохранено.';
  } catch (error) { status.textContent = error.message; }
  finally { buttons.forEach(button => { button.disabled = false; }); }
};

setInterval(async () => {
  if (!dialog.open) return;
  try { render(await request()); } catch {}
}, 10_000);
