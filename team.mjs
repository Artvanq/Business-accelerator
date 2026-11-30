import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export const memberStatuses = {
  active: 'Full-time / Active',
  contractor: 'Contractor',
  part_time: 'Part-time',
  away: 'Away / Paused',
};

export function teamStore(folder) {
  const file = new URL('team.json', folder);
  const temporary = new URL('team.json.tmp', folder);
  let members;
  try {
    members = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(members)) members = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    members = [];
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    members = next;
  }

  return {
    list: () => members,
    find: id => members.find(m => m.id === id),
    upsert(input, previous) {
      const name = typeof input?.name === 'string' ? input.name.trim() : '';
      const role = typeof input?.role === 'string' ? input.role.trim().slice(0, 120) : '';
      const department = typeof input?.department === 'string' ? input.department.trim().slice(0, 80) : 'Operations';
      const email = typeof input?.email === 'string' ? input.email.trim().slice(0, 200) : '';
      const status = typeof input?.status === 'string' && Object.hasOwn(memberStatuses, input.status) ? input.status : 'active';
      const hourlyCost = Number(input?.hourlyCost ?? 0);
      const weeklyHours = Math.min(80, Math.max(0, Number(input?.weeklyHours ?? 40)));
      const currency = typeof input?.currency === 'string' && /^[A-Za-z]{3}$/.test(input.currency.trim())
        ? input.currency.trim().toUpperCase()
        : 'USD';

      if (!name || name.length > 140) throw new Error('Enter member name (up to 140 chars)');
      if (!Number.isFinite(hourlyCost) || hourlyCost < 0 || hourlyCost > 1e6) throw new Error('Invalid hourly cost');

      const now = Date.now();
      const member = {
        id: previous?.id ?? randomUUID(),
        name,
        role: role || 'Team Member',
        department: department || 'Operations',
        email,
        status,
        hourlyCost: Math.round(hourlyCost * 100) / 100,
        weeklyHours,
        currency,
        monthlyEstCost: Math.round(hourlyCost * weeklyHours * 4.33 * 100) / 100,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      save(previous ? members.map(m => m.id === member.id ? member : m) : [member, ...members]);
      return member;
    },
    remove(id) {
      if (!members.some(m => m.id === id)) return false;
      save(members.filter(m => m.id !== id));
      return true;
    },
    summary() {
      const active = members.filter(m => m.status !== 'away');
      const totalWeeklyHours = active.reduce((s, m) => s + (m.weeklyHours || 0), 0);
      const monthlyBurnByCurrency = {};
      for (const m of active) {
        if (m.monthlyEstCost > 0) {
          monthlyBurnByCurrency[m.currency] = Math.round(((monthlyBurnByCurrency[m.currency] ?? 0) + m.monthlyEstCost) * 100) / 100;
        }
      }
      return { total: members.length, active: active.length, totalWeeklyHours, monthlyBurnByCurrency };
    },
  };
}
