import { randomUUID } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';

const numeric = value => typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 1e12;
const clean = (value, max) => typeof value === 'string' && value.trim().length <= max ? value.trim() : '';
const day = 86_400_000;
const sources = new Set(['open_deals', 'won_deals_30d', 'completed_tasks_30d', 'search_clicks_28d']);

function parseSource(value) {
  if (value == null || value === '') return '';
  if (!sources.has(value)) throw new Error('Choose a valid measurement source.');
  return value;
}

export function goalMeasurements(deals, tasks, property, now = Date.now()) {
  const since = now - 30 * day;
  const inWindow = at => Number.isFinite(at) && at > since && at <= now;
  const reports = [];
  for (const task of tasks) {
    const entry = task.searchReport;
    if (entry?.state !== 'ready' || entry.days !== 28 || !property ||
        entry.report?.property !== property || !numeric(entry.report.totals?.clicks) ||
        typeof entry.report.endDate !== 'string') continue;
    reports.push(entry.report);
  }
  const latest = reports.sort((a, b) => b.endDate.localeCompare(a.endDate))[0];
  return {
    open_deals: { value: deals.filter(deal => !['won', 'lost'].includes(deal.stage)).length },
    won_deals_30d: { value: deals.filter(deal => deal.stage === 'won' && deal.history?.at(-1)?.stage === 'won' && inWindow(deal.history.at(-1).at)).length },
    completed_tasks_30d: { value: tasks.filter(task => task.status === 'done' && task.history?.some(event => event.type === 'done' && inWindow(event.at))).length },
    ...(latest && { search_clicks_28d: {
      value: latest.totals.clicks, snapshot: latest.property + ' · ' + latest.endDate,
      note: latest.property + ' · ' + latest.startDate + ' to ' + latest.endDate,
    } }),
  };
}

export function goalStore(folder) {
  const file = new URL('goals.json', folder);
  const temp = new URL('goals.json.tmp', folder);
  let goals;
  try { goals = JSON.parse(readFileSync(file, 'utf8')); } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    goals = [];
  }

  function save(next) {
    writeFileSync(temp, JSON.stringify(next, null, 2), { mode: 0o600 });
    renameSync(temp, file);
    goals = next;
  }

  return {
    list: () => goals,
    add(input) {
      const title = clean(input.title, 120);
      const unit = clean(input.unit, 30);
      const { baseline, target, due } = input;
      const date = typeof due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(due) ? Date.parse(due) : NaN;
      if (!title || !numeric(baseline) || !numeric(target) || baseline === target ||
          !Number.isFinite(date) || new Date(date).toISOString().slice(0, 10) !== due) {
        throw new Error('Enter a name, different baseline and target values, and a valid deadline.');
      }
      const source = parseSource(input.source);
      const goal = { id: randomUUID(), title, unit, baseline, target, due, ...(source && { source }), createdAt: Date.now(), observations: [] };
      save([...goals, goal]);
      return goal;
    },
    observe(id, input) {
      const goal = goals.find(item => item.id === id);
      if (!goal) return undefined;
      if (!numeric(input.value)) throw new Error('Enter a valid measured value.');
      if (typeof input.note === 'string' && input.note.trim().length > 500) throw new Error('Notes must be at most 500 characters.');
      const updated = { ...goal, observations: [...goal.observations, { at: Date.now(), value: input.value, note: clean(input.note, 500) }] };
      save(goals.map(item => item.id === id ? updated : item));
      return updated;
    },
    setSource(id, input) {
      const goal = goals.find(item => item.id === id);
      if (!goal) return undefined;
      const source = parseSource(input.source);
      if ((goal.source ?? '') === source) return goal;
      const updated = { ...goal, source: source || undefined };
      save(goals.map(item => item.id === id ? updated : item));
      return updated;
    },
    collect(measurements, now = Date.now()) {
      let changed = false;
      const next = goals.map(goal => {
        if (!goal.source || !Object.hasOwn(measurements, goal.source)) return goal;
        const measurement = measurements[goal.source];
        if (!numeric(measurement.value)) return goal;
        const previous = goal.observations.findLast(item => item.source === goal.source);
        if (previous && (now - previous.at < day || (measurement.snapshot && previous.snapshot === measurement.snapshot))) return goal;
        changed = true;
        return { ...goal, observations: [...goal.observations, { ...measurement, source: goal.source, at: now }] };
      });
      if (changed) save(next);
    },
  };
}
