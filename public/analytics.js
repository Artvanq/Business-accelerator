const $ = s => document.querySelector(s);
const dialog = $('#analytics-dialog');
const statusEl = $('#analytics-status');
const kpisEl = $('#analytics-kpis');
const cashChartEl = $('#analytics-cashflow-chart');
const pipeChartEl = $('#analytics-pipeline-chart');
const topClientsEl = $('#analytics-top-clients');

function money(amount, currency = 'USD') {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${Math.round(amount || 0)} ${currency}`;
  }
}

function renderCashFlowSvg(series, currency) {
  const maxVal = Math.max(100, ...series.flatMap(d => [d.income, d.expense]));
  const w = 640;
  const h = 210;
  const padL = 16;
  const padB = 28;
  const chartH = h - padB - 18;
  const groupW = (w - padL * 2) / series.length;
  const barW = Math.min(26, groupW * 0.34);

  const bars = series.map((d, idx) => {
    const x = padL + idx * groupW + groupW / 2;
    const incH = Math.round((d.income / maxVal) * chartH);
    const expH = Math.round((d.expense / maxVal) * chartH);
    return `
      <g>
        <rect x="${x - barW - 2}" y="${18 + chartH - incH}" width="${barW}" height="${Math.max(2, incH)}" rx="4" fill="var(--up)">
          <title>${d.month} Income: ${money(d.income, currency)}</title>
        </rect>
        <rect x="${x + 2}" y="${18 + chartH - expH}" width="${barW}" height="${Math.max(2, expH)}" rx="4" fill="var(--down)">
          <title>${d.month} Expense: ${money(d.expense, currency)}</title>
        </rect>
        <text x="${x}" y="${h - 8}" text-anchor="middle" fill="var(--muted)" font-size="11">${d.month.slice(2)}</text>
      </g>`;
  }).join('');

  cashChartEl.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" class="analytics-svg" role="img" aria-label="Monthly Cash Flow Chart">
      <line x1="${padL}" y1="${18 + chartH}" x2="${w - padL}" y2="${18 + chartH}" stroke="var(--border)" stroke-width="1"/>
      ${bars}
    </svg>
    <div class="chart-legend">
      <span><i style="background:var(--up)"></i> Income</span>
      <span><i style="background:var(--down)"></i> Expenses</span>
    </div>
  `;
}

function renderPipelineBars(stages, currency) {
  const maxRaw = Math.max(1, ...stages.map(s => s.raw));
  pipeChartEl.replaceChildren();
  for (const s of stages) {
    const row = document.createElement('div');
    row.className = 'pipe-bar-row';
    const pct = Math.round((s.raw / maxRaw) * 100);
    row.innerHTML = `
      <div class="pipe-bar-head">
        <strong></strong>
        <span></span>
      </div>
      <div class="pipe-bar-track"><div class="pipe-bar-fill" style="width:${pct}%"></div></div>
    `;
    row.querySelector('strong').textContent = `${s.label} (${s.count}) · ${s.weight}% prob`;
    row.querySelector('span').textContent = `${money(s.raw, currency)} → Forecast: ${money(s.weighted, currency)}`;
    pipeChartEl.append(row);
  }
}

async function loadAnalytics() {
  statusEl.textContent = 'Loading executive analytics…';
  try {
    const res = await fetch('/api/analytics');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load analytics');
    const cur = data.currency || 'USD';

    kpisEl.innerHTML = '';
    const cards = [
      { label: 'Weighted Pipeline Forecast', val: money(data.totalWeightedForecast, cur), cls: 'up' },
      { label: 'CRM Win Rate', val: `${data.winRate}%`, cls: data.winRate >= 25 ? 'up' : '' },
      { label: 'Avg Won Deal Size', val: money(data.avgDealSize, cur), cls: '' },
    ];
    for (const c of cards) {
      const div = document.createElement('div');
      div.className = 'fin-kpi-card';
      div.innerHTML = `<small></small><strong class="${c.cls}"></strong>`;
      div.querySelector('small').textContent = c.label;
      div.querySelector('strong').textContent = c.val;
      kpisEl.append(div);
    }

    renderCashFlowSvg(data.monthlyCashFlow, cur);
    renderPipelineBars(data.pipelineForecast, cur);

    topClientsEl.replaceChildren();
    if (!data.topClients.length) {
      const li = document.createElement('li');
      li.className = 'muted';
      li.textContent = 'No paid invoices yet to rank top clients.';
      topClientsEl.append(li);
    } else {
      for (const tc of data.topClients) {
        const li = document.createElement('li');
        li.className = 'fin-row';
        li.innerHTML = `<strong></strong><strong class="up"></strong>`;
        li.firstChild.textContent = tc.client;
        li.lastChild.textContent = money(tc.total, cur);
        topClientsEl.append(li);
      }
    }

    const r = data.runway || { monthlyMrr: 0, grossMonthlyBurn: 0 };
    const cashInput = $('#sim-cash');
    const addMrrInput = $('#sim-add-mrr');
    const outEl = $('#sim-runway-out');
    const recalcRunway = () => {
      if (!outEl) return;
      const cash = Number(cashInput?.value || 0);
      const simMrr = r.monthlyMrr + Number(addMrrInput?.value || 0);
      const netBurn = r.grossMonthlyBurn - simMrr;
      const runwayText = netBurn <= 0
        ? '∞ Cash-Flow Positive!'
        : `${Math.round((cash / netBurn) * 10) / 10} months`;
      outEl.textContent = `MRR: ${money(simMrr, cur)} · Gross Burn: ${money(r.grossMonthlyBurn, cur)}/mo · Net Burn: ${money(Math.max(0, netBurn), cur)}/mo · Runway: ${runwayText}`;
    };
    if (cashInput) cashInput.oninput = recalcRunway;
    if (addMrrInput) addMrrInput.oninput = recalcRunway;
    recalcRunway();

    statusEl.textContent = '';
  } catch (err) {
    statusEl.textContent = err.message;
  }
}

$('#open-analytics').onclick = async () => {
  dialog.showModal();
  await loadAnalytics();
};
$('#close-analytics').onclick = () => dialog.close();
