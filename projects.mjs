import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export const projectStatuses = {
  planning: 'Planning',
  active: 'Active',
  on_hold: 'On Hold',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export function projectsStore(folder) {
  const file = new URL('projects.json', folder);
  const temporary = new URL('projects.json.tmp', folder);
  let projects;
  try {
    projects = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(projects)) projects = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    projects = [];
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    projects = next;
  }

  function decorate(p) {
    const ms = Array.isArray(p.milestones) ? p.milestones : [];
    const doneCount = ms.filter(m => m.done).length;
    const progressPct = ms.length ? Math.round((doneCount / ms.length) * 100) : (p.status === 'completed' ? 100 : 0);
    const budgetUsedPct = p.budget > 0 ? Math.round((p.spent / p.budget) * 100) : 0;
    return { ...p, doneMilestones: doneCount, totalMilestones: ms.length, progressPct, budgetUsedPct };
  }

  return {
    list: () => projects.map(decorate),
    find: id => projects.find(p => p.id === id),
    create(input) {
      const name = typeof input?.name === 'string' ? input.name.trim() : '';
      const client = typeof input?.client === 'string' ? input.client.trim().slice(0, 160) : '';
      const status = typeof input?.status === 'string' && Object.hasOwn(projectStatuses, input.status) ? input.status : 'active';
      const budget = Number(input?.budget ?? 0);
      const spent = Number(input?.spent ?? 0);
      const currency = typeof input?.currency === 'string' && /^[A-Za-z]{3}$/.test(input.currency.trim())
        ? input.currency.trim().toUpperCase()
        : 'USD';
      const dueDate = typeof input?.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.dueDate.trim())
        ? input.dueDate.trim()
        : '';
      const rawMilestones = Array.isArray(input?.milestones)
        ? input.milestones
        : (typeof input?.milestones === 'string' ? input.milestones.split(/\r?\n/) : []);
      const milestones = rawMilestones
        .map(m => typeof m === 'string' ? { id: randomUUID(), title: m.trim().slice(0, 140), done: false } : m)
        .filter(m => m && m.title)
        .slice(0, 30);

      if (!name || name.length > 160) throw new Error('Enter project name (up to 160 chars)');
      if (!Number.isFinite(budget) || budget < 0 || budget > 1e12) throw new Error('Invalid budget');
      if (!Number.isFinite(spent) || spent < 0 || spent > 1e12) throw new Error('Invalid spent amount');

      const now = Date.now();
      const project = {
        id: randomUUID(),
        name,
        client,
        status,
        budget: Math.round(budget * 100) / 100,
        spent: Math.round(spent * 100) / 100,
        currency,
        dueDate,
        milestones,
        createdAt: now,
        updatedAt: now,
      };
      save([project, ...projects]);
      return decorate(project);
    },
    toggleMilestone(projectId, milestoneId) {
      const p = projects.find(x => x.id === projectId);
      if (!p) return null;
      const milestones = (p.milestones || []).map(m => m.id === milestoneId ? { ...m, done: !m.done } : m);
      const updated = { ...p, milestones, updatedAt: Date.now() };
      save(projects.map(x => x.id === projectId ? updated : x));
      return decorate(updated);
    },
    addMilestone(projectId, title) {
      const p = projects.find(x => x.id === projectId);
      if (!p) return null;
      const clean = String(title || '').trim().slice(0, 140);
      if (!clean) throw new Error('Enter milestone title');
      const milestones = [...(p.milestones || []), { id: randomUUID(), title: clean, done: false }];
      const updated = { ...p, milestones, updatedAt: Date.now() };
      save(projects.map(x => x.id === projectId ? updated : x));
      return decorate(updated);
    },
    updateStatus(projectId, status) {
      const p = projects.find(x => x.id === projectId);
      if (!p) return null;
      if (!Object.hasOwn(projectStatuses, status)) throw new Error('Invalid project status');
      const updated = { ...p, status, updatedAt: Date.now() };
      save(projects.map(x => x.id === projectId ? updated : x));
      return decorate(updated);
    },
    remove(id) {
      if (!projects.some(p => p.id === id)) return false;
      save(projects.filter(p => p.id !== id));
      return true;
    },
  };
}
