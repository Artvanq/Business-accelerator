const get = selector => document.querySelector(selector);
const dialog = get('#seo-dialog');
const form = get('#seo-form');
const status = get('#seo-status');
const connect = get('#seo-connect');
const results = get('#seo-results');
const amount = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 2 });
const labels = { clicks: 'Clicks', impressions: 'Impressions', ctr: 'CTR', position: 'Average position' };

function format(key, value) {
  return value == null ? '—' : (key === 'ctr' ? percent : amount).format(value);
}

get('#open-seo').onclick = () => dialog.showModal();
get('#close-seo').onclick = () => dialog.close();
get('#schedule-seo-report').onclick = () => {
  document.dispatchEvent(new CustomEvent('seo:schedule', { detail: { days: Number(form.elements.days.value) } }));
};
connect.onclick = () => document.dispatchEvent(new CustomEvent('settings:open-profile', { detail: 'Google Search Console' }));
form.onsubmit = async event => {
  event.preventDefault();
  const submit = form.querySelector('button');
  submit.disabled = true;
  connect.hidden = true;
  status.textContent = 'Loading report…';
  try {
    const response = await fetch('/api/search-console', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ days: Number(form.elements.days.value) }),
    });
    const report = await response.json();
    if (report.code === 'search_console_not_configured') {
      status.textContent = window.bizNavT('seoMissing');
      connect.hidden = false;
      return;
    }
    if (!response.ok) throw new Error(report.error);
    get('#seo-period').textContent = [report.property, report.startDate + ' — ' + report.endDate, 'Google Search Console time (PT)'].join(' · ');
    const totals = get('#seo-totals');
    totals.replaceChildren();
    for (const [key, label] of Object.entries(labels)) {
      const term = document.createElement('dt');
      const value = document.createElement('dd');
      term.textContent = label;
      value.textContent = format(key, report.totals[key]);
      totals.append(term, value);
    }
    const table = get('#seo-queries');
    table.replaceChildren();
    for (const item of report.queries) {
      const row = document.createElement('tr');
      for (const value of [item.query, ...Object.keys(labels).map(key => format(key, item[key]))]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      table.append(row);
    }
    get('#seo-empty').hidden = report.queries.length > 0;
    results.hidden = false;
    status.textContent = '';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
};
