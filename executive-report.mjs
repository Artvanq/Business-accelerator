function esc(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function money(amount, currency = 'USD') {
  try { return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount); }
  catch { return `${Math.round(amount || 0)} ${currency}`; }
}

export function renderExecutiveReportHtml(ctx) {
  const biz = ctx.business || {};
  const cur = biz.currency || 'USD';
  const company = esc(biz.company || 'Business OS');
  const finBucket = ctx.finance?.byCurrency?.[cur] || Object.values(ctx.finance?.byCurrency || {})[0] || { income: 0, expense: 0, net: 0, margin: 0 };
  const mrrVal = ctx.mrr?.mrrByCurrency?.[cur] || Object.values(ctx.mrr?.mrrByCurrency || {})[0] || 0;
  const arrVal = ctx.mrr?.arrByCurrency?.[cur] || Object.values(ctx.mrr?.arrByCurrency || {})[0] || 0;
  const burnVal = ctx.team?.monthlyBurnByCurrency?.[cur] || Object.values(ctx.team?.monthlyBurnByCurrency || {})[0] || 0;
  const openDeals = (ctx.deals || []).filter(d => !['won', 'lost'].includes(d.stage));
  const wonDeals = (ctx.deals || []).filter(d => d.stage === 'won');
  const pipeSum = openDeals.reduce((s, d) => s + (Number(d.amount) || 0), 0);
  const okrList = ctx.okrs || [];
  const avgOkr = okrList.length ? Math.round(okrList.reduce((s, o) => s + (o.progressPct || 0), 0) / okrList.length) : 0;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Executive Board Report — ${company}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; max-width: 900px; margin: 28px auto; padding: 0 24px; line-height: 1.5; }
    header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #0f172a; padding-bottom: 14px; margin-bottom: 22px; }
    h1 { margin: 0; font-size: 26px; }
    .sub { color: #64748b; font-size: 13px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 22px; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; background: #f8fafc; }
    .kpi small { display: block; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; }
    .kpi strong { font-size: 20px; }
    .up { color: #059669; }
    .down { color: #dc2626; }
    h2 { font-size: 16px; margin: 22px 0 10px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 14px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
    th { background: #f8fafc; color: #475569; font-size: 11px; text-transform: uppercase; }
    .actions { text-align: right; margin-top: 24px; }
    .actions button { padding: 10px 18px; border: 0; border-radius: 8px; background: #0f172a; color: #fff; font-weight: 600; cursor: pointer; }
    @media print { .actions { display: none; } body { margin: 0; } }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>Executive Board Report</h1>
      <div class="sub">${company}${biz.industry ? ' · ' + esc(biz.industry) : ''}</div>
    </div>
    <div class="sub">Generated ${new Date().toISOString().slice(0, 10)}</div>
  </header>

  <section class="grid">
    <div class="kpi"><small>Total Revenue</small><strong class="up">${esc(money(finBucket.income, cur))}</strong></div>
    <div class="kpi"><small>Net Profit (${finBucket.margin}%)</small><strong class="${finBucket.net >= 0 ? 'up' : 'down'}">${esc(money(finBucket.net, cur))}</strong></div>
    <div class="kpi"><small>Active MRR / ARR</small><strong>${esc(money(mrrVal, cur))} / ${esc(money(arrVal, cur))}</strong></div>
    <div class="kpi"><small>Open CRM Pipeline</small><strong>${esc(money(pipeSum, cur))} (${openDeals.length})</strong></div>
  </section>

  <h2>1. Operations, Delivery &amp; Customer Health</h2>
  <table>
    <thead><tr><th>Metric</th><th>Current Value</th><th>Notes</th></tr></thead>
    <tbody>
      <tr><td>Won Deals</td><td>${wonDeals.length}</td><td>Open pipeline: ${openDeals.length} deal(s)</td></tr>
      <tr><td>Unpaid Invoices</td><td>${ctx.finance?.unpaidCount ?? 0}</td><td>Overdue: ${ctx.finance?.overdueCount ?? 0}</td></tr>
      <tr><td>Delivery Projects</td><td>${(ctx.projects || []).length}</td><td>Active clients in 360° directory: ${(ctx.clients || []).length}</td></tr>
      <tr><td>Support Helpdesk</td><td>${ctx.tickets?.open ?? 0} open</td><td>SLA breached: ${ctx.tickets?.breached ?? 0}</td></tr>
      <tr><td>Customer NPS</td><td>${ctx.nps?.nps ?? 0} (avg ${ctx.nps?.avgScore ?? 0}/10)</td><td>Total responses: ${ctx.nps?.total ?? 0}</td></tr>
      <tr><td>Team Capacity &amp; Burn</td><td>${ctx.team?.totalWeeklyHours ?? 0} h/wk</td><td>Est. payroll: ${esc(money(burnVal, cur))}/mo</td></tr>
      <tr><td>Quarterly OKRs</td><td>${avgOkr}% avg progress</td><td>${okrList.length} objective(s) tracked</td></tr>
    </tbody>
  </table>

  ${okrList.length ? `<h2>2. Strategic OKRs</h2><table><thead><tr><th>Quarter</th><th>Objective</th><th>Owner</th><th>Progress</th></tr></thead><tbody>${okrList.map(o => `<tr><td>${esc(o.quarter)}</td><td>${esc(o.title)}</td><td>${esc(o.owner)}</td><td><strong>${o.progressPct}%</strong></td></tr>`).join('')}</tbody></table>` : ''}

  ${(ctx.projects || []).length ? `<h2>3. Active Delivery Projects</h2><table><thead><tr><th>Project</th><th>Client</th><th>Status</th><th>Progress</th></tr></thead><tbody>${ctx.projects.slice(0, 10).map(p => `<tr><td>${esc(p.name)}</td><td>${esc(p.client || '—')}</td><td>${esc(p.status)}</td><td><strong>${p.progressPct}%</strong></td></tr>`).join('')}</tbody></table>` : ''}

  <div class="actions"><button onclick="window.print()">🖨 Print / Save as PDF</button></div>
</body>
</html>`;
}
