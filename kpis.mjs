import { randomUUID } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const kpiCategories = [
  ['revenue', 'Revenue & Finance'],
  ['marketing', 'Marketing & Social'],
  ['seo', 'SEO & Traffic'],
  ['sales', 'Sales & CRM'],
  ['ops', 'Operations & Quality'],
];

const validCategories = new Set(kpiCategories.map(([key]) => key));

function text(value, max, label, required = false) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new Error('Specify ' + label);
    return '';
  }
  if (typeof value !== 'string') throw new Error('Invalid value for ' + label);
  const trimmed = value.trim();
  if (required && !trimmed) throw new Error('Specify ' + label);
  if (trimmed.length > max) throw new Error(label + ' must be up to ' + max + ' characters');
  return trimmed;
}

function finiteNumber(value, label) {
  const num = typeof value === 'number' ? value : (typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN);
  if (!Number.isFinite(num)) throw new Error('Enter a valid number for ' + label);
  return num;
}

export function kpiProgress(kpi) {
  const span = kpi.target - kpi.baseline;
  if (span === 0) return kpi.current === kpi.target ? 100 : 0;
  const raw = ((kpi.current - kpi.baseline) / span) * 100;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

export function kpiStatus(kpi, now = Date.now()) {
  const progress = kpiProgress(kpi);
  if (progress >= 100) return 'achieved';
  if (kpi.deadline && Date.parse(kpi.deadline + 'T23:59:59Z') < now) return 'at_risk';
  if (progress < 40) return 'at_risk';
  return 'on_track';
}

export function kpisStore(folder) {
  const file = fileURLToPath(new URL('kpis.json', folder));
  let items;
  try {
    items = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    items = [];
  }

  function save(next) {
    writeFileSync(file + '.tmp', JSON.stringify(next, null, 2));
    renameSync(file + '.tmp', file);
    items = next;
  }

  return {
    list(now = Date.now()) {
      return [...items]
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map(item => ({ ...item, progress: kpiProgress(item), status: kpiStatus(item, now) }));
    },
    find(id) {
      return items.find(item => item.id === id);
    },
    update(input, previous, now = Date.now()) {
      const name = text(input.name, 160, 'KPI name', true);
      const category = validCategories.has(input.category) ? input.category : 'revenue';
      const unit = text(input.unit, 32, 'unit');
      const baseline = finiteNumber(input.baseline ?? 0, 'baseline');
      const current = finiteNumber(input.current ?? baseline, 'current value');
      const target = finiteNumber(input.target, 'target value');
      const owner = text(input.owner, 120, 'owner');
      const deadline = text(input.deadline, 10, 'deadline');
      if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
        throw new Error('Deadline must be in YYYY-MM-DD format');
      }
      const notes = text(input.notes, 2000, 'notes');
      const history = [...(previous?.history ?? [])];
      if (!previous || previous.current !== current) {
        history.push({ at: now, value: current });
      }
      const record = {
        id: previous?.id ?? randomUUID(),
        name,
        category,
        unit,
        baseline,
        current,
        target,
        owner,
        deadline,
        notes,
        history: history.slice(-50),
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
        version: (previous?.version ?? 0) + 1,
      };
      const next = previous
        ? items.map(item => item.id === previous.id ? record : item)
        : [...items, record];
      save(next);
      return { ...record, progress: kpiProgress(record), status: kpiStatus(record, now) };
    },
    remove(id) {
      const exists = items.some(item => item.id === id);
      if (!exists) return false;
      save(items.filter(item => item.id !== id));
      return true;
    },
  };
}
