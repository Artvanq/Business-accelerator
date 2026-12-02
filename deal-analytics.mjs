import { stages } from './deals.mjs';

const day = 86_400_000;
const funnel = ['lead', 'qualified', 'proposal', 'negotiation', 'won'];

export function dealAnalytics(deals, days, now = Date.now()) {
  if (![0, 7, 30, 90, 365].includes(days)) throw new Error('Invalid report period');
  const since = days ? now - days * day : -Infinity;
  const cohort = deals.filter(deal => deal.createdAt >= since && deal.createdAt <= now);
  const stagesSummary = Object.fromEntries(Object.keys(stages).map(key => [key, {
    stage: key, label: stages[key], reached: 0, current: 0, advanced: 0, duration: 0, samples: 0,
  }]));
  const wonAmounts = new Map();
  const lossReasons = new Map();
  const stale = [];
  let closeDays = 0;
  let closedSamples = 0;
  for (const deal of cohort) {
    if (!Object.hasOwn(stages, deal.stage)) continue;
    const history = (deal.history ?? []).filter(event => Object.hasOwn(stages, event.stage) && Number.isFinite(event.at) && event.at <= now);
    const last = history.at(-1);
    const reached = new Set([deal.stage, ...history.map(event => event.stage)]);
    const visitDays = new Map();
    for (const [index, event] of history.entries()) {
      const next = history[index + 1];
      if (!next || next.at < event.at || ['won', 'lost'].includes(event.stage)) continue;
      visitDays.set(event.stage, (visitDays.get(event.stage) ?? 0) + (next.at - event.at) / day);
    }
    for (const stage of reached) stagesSummary[stage].reached++;
    stagesSummary[deal.stage].current++;
    for (const [index, stage] of funnel.entries()) {
      const first = history.findIndex(event => event.stage === stage);
      if (first >= 0 && history.slice(first + 1).some(event => event.stage === funnel[index + 1])) stagesSummary[stage].advanced++;
    }
    for (const [stage, duration] of visitDays) {
      stagesSummary[stage].duration += duration;
      stagesSummary[stage].samples++;
    }
    if (['won', 'lost'].includes(deal.stage)) {
      if (deal.stage === 'lost') {
        const reason = deal.lossReason || 'Not recorded';
        lossReasons.set(reason, (lossReasons.get(reason) ?? 0) + 1);
      }
      if (last?.stage === deal.stage && last.at >= deal.createdAt) {
        closeDays += (last.at - deal.createdAt) / day;
        closedSamples++;
      }
      if (deal.stage === 'won' && Number.isFinite(deal.amount)) {
        wonAmounts.set(deal.currency, (wonAmounts.get(deal.currency) ?? 0) + deal.amount);
      }
    } else if (last?.stage === deal.stage && now - last.at >= 7 * day) {
      stale.push({ id: deal.id, title: deal.title, stage: deal.stage, days: Math.floor((now - last.at) / day) });
    }
  }
  const won = stagesSummary.won.current;
  const lost = stagesSummary.lost.current;
  return {
    total: cohort.length, won, lost, open: cohort.length - won - lost,
    winRate: won + lost ? won / (won + lost) : null,
    averageDaysToClose: closedSamples ? closeDays / closedSamples : null,
    wonAmounts: [...wonAmounts].map(([currency, amount]) => ({ currency, amount })),
    lossReasons: [...lossReasons].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count),
    stages: Object.values(stagesSummary).map(({ duration, samples, ...row }) => ({
      ...row, averageDays: samples ? duration / samples : null,
      conversion: funnel.indexOf(row.stage) >= 0 && funnel.indexOf(row.stage) < funnel.length - 1 && row.reached ? row.advanced / row.reached : null,
    })),
    stale: stale.sort((a, b) => b.days - a.days),
  };
}
