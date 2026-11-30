import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

function billableAmount(entry, durationSec) {
  return entry.billable ? Math.round((durationSec / 3600) * entry.hourlyRate * 100) / 100 : 0;
}

export function timetrackerStore(folder) {
  const file = new URL('timelogs.json', folder);
  const temporary = new URL('timelogs.json.tmp', folder);
  let state;
  try {
    state = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(state.entries)) state.entries = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    state = { active: null, entries: [] };
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    state = next;
  }

  function validateMeta(input) {
    const description = typeof input?.description === 'string' ? input.description.trim() : '';
    const client = typeof input?.client === 'string' ? input.client.trim().slice(0, 160) : '';
    const taskId = typeof input?.taskId === 'string' && input.taskId.trim() ? input.taskId.trim() : undefined;
    const dealId = typeof input?.dealId === 'string' && input.dealId.trim() ? input.dealId.trim() : undefined;
    const billable = input?.billable !== false;
    const hourlyRate = Number(input?.hourlyRate ?? 0);
    const currency = typeof input?.currency === 'string' && /^[A-Za-z]{3}$/.test(input.currency.trim())
      ? input.currency.trim().toUpperCase()
      : 'USD';

    if (description.length > 200) throw new Error('Description must be up to 200 characters');
    if (!Number.isFinite(hourlyRate) || hourlyRate < 0 || hourlyRate > 1e6) throw new Error('Invalid hourly rate');
    return { description: description || 'Focus work session', client, taskId, dealId, billable, hourlyRate, currency };
  }

  return {
    getState: () => ({ active: state.active, entries: state.entries }),
    start(input = {}) {
      if (state.active) throw new Error('A timer is already running. Stop it first.');
      const meta = validateMeta(input);
      const active = { id: randomUUID(), ...meta, startedAt: Date.now() };
      save({ ...state, active });
      return active;
    },
    stop(input = {}) {
      if (!state.active) throw new Error('No active timer');
      const now = Date.now();
      const durationSec = Math.max(1, Math.round((now - state.active.startedAt) / 1000));
      const hours = Math.round((durationSec / 3600) * 1000) / 1000;
      const merged = {
        ...state.active,
        ...(typeof input?.description === 'string' && input.description.trim() ? { description: input.description.trim().slice(0, 200) } : {}),
        ...(typeof input?.client === 'string' && input.client.trim() ? { client: input.client.trim().slice(0, 160) } : {}),
      };
      const amount = billableAmount(merged, durationSec);
      const entry = {
        ...merged,
        endedAt: now,
        durationSec,
        hours,
        amount,
        billed: false,
      };
      save({ active: null, entries: [entry, ...state.entries] });
      return entry;
    },
    addManual(input) {
      const meta = validateMeta(input);
      const minutes = Number(input?.minutes ?? 0);
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 24 * 60 * 7) {
        throw new Error('Minutes must be between 1 and 10080');
      }
      const durationSec = Math.round(minutes * 60);
      const hours = Math.round((durationSec / 3600) * 1000) / 1000;
      const amount = billableAmount(meta, durationSec);
      const now = Date.now();
      const entry = {
        id: randomUUID(),
        ...meta,
        startedAt: now - durationSec * 1000,
        endedAt: now,
        durationSec,
        hours,
        amount,
        billed: false,
      };
      save({ ...state, entries: [entry, ...state.entries] });
      return entry;
    },
    markBilled(ids, invoiceId) {
      const set = new Set(Array.isArray(ids) ? ids : []);
      if (!set.size) return 0;
      let count = 0;
      const entries = state.entries.map(e => {
        if (set.has(e.id) && !e.billed) {
          count++;
          return { ...e, billed: true, invoiceId };
        }
        return e;
      });
      save({ ...state, entries });
      return count;
    },
    remove(id) {
      const exists = state.entries.some(e => e.id === id);
      if (!exists) return false;
      save({ ...state, entries: state.entries.filter(e => e.id !== id) });
      return true;
    },
    summary() {
      let totalSec = 0;
      let billableSec = 0;
      let unbilledCount = 0;
      const unbilledByCurrency = {};
      for (const e of state.entries) {
        totalSec += e.durationSec || 0;
        if (e.billable) {
          billableSec += e.durationSec || 0;
          if (!e.billed && e.amount > 0) {
            unbilledCount++;
            unbilledByCurrency[e.currency || 'USD'] = Math.round(((unbilledByCurrency[e.currency || 'USD'] ?? 0) + e.amount) * 100) / 100;
          }
        }
      }
      return {
        running: Boolean(state.active),
        active: state.active,
        totalHours: Math.round((totalSec / 3600) * 100) / 100,
        billableHours: Math.round((billableSec / 3600) * 100) / 100,
        unbilledCount,
        unbilledByCurrency,
        entriesCount: state.entries.length,
      };
    },
  };
}
