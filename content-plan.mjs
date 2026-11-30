import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export const contentTypes = ['article', 'post', 'video', 'newsletter', 'landing', 'case', 'other'];
export const contentChannels = ['blog', 'telegram', 'instagram', 'facebook', 'linkedin', 'youtube', 'tiktok', 'x', 'email', 'other'];
export const contentStatuses = ['idea', 'writing', 'review', 'scheduled', 'published'];

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const isoDate = value => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '');

export function contentPlanStore(folder) {
  const file = new URL('content-plan.json', folder);
  const temporary = new URL('content-plan.json.tmp', folder);
  let items;
  try {
    items = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(items)) items = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    items = [];
  }
  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    items = next;
  }
  const decorate = item => {
    const today = new Date().toISOString().slice(0, 10);
    return { ...item, overdue: Boolean(item.publishDate && item.publishDate < today && item.status !== 'published') };
  };
  const api = {
    list: () => [...items].sort((a, b) => (a.publishDate || '9999').localeCompare(b.publishDate || '9999')).map(decorate),
    find: id => items.find(i => i.id === id),
    upsert(input, previous) {
      const title = text(input?.title, 200);
      if (!title) throw new Error('Enter a title (up to 200 chars)');
      const now = Date.now();
      const status = contentStatuses.includes(input?.status) ? input.status : previous?.status ?? 'idea';
      const item = {
        id: previous?.id ?? randomUUID(),
        title,
        type: contentTypes.includes(input?.type) ? input.type : previous?.type ?? 'article',
        channel: contentChannels.includes(input?.channel) ? input.channel : previous?.channel ?? 'blog',
        status,
        publishDate: input?.publishDate === '' ? '' : isoDate(input?.publishDate) || previous?.publishDate || '',
        keyword: text(input?.keyword, 200),
        url: text(input?.url, 500),
        owner: text(input?.owner, 100),
        notes: text(input?.notes, 4000),
        autoPrepare: typeof input?.autoPrepare === 'boolean' ? input.autoPrepare : previous?.autoPrepare === true,
        taskId: previous?.taskId ?? null,
        brief: previous?.brief ?? '',
        briefSource: previous?.briefSource ?? '',
        briefAt: previous?.briefAt ?? null,
        publishedAt: status === 'published' ? previous?.publishedAt ?? now : null,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      save(previous ? items.map(i => (i.id === item.id ? item : i)) : [item, ...items]);
      return decorate(item);
    },
    linkTask(id, taskId) {
      const existing = items.find(i => i.id === id);
      if (!existing) return null;
      const item = { ...existing, taskId, status: existing.status === 'idea' ? 'writing' : existing.status, updatedAt: Date.now() };
      save(items.map(i => (i.id === id ? item : i)));
      return decorate(item);
    },
    setBrief(id, brief, source) {
      const existing = items.find(i => i.id === id);
      if (!existing) return null;
      const item = { ...existing, brief: String(brief || '').slice(0, 12000), briefSource: source, briefAt: Date.now(), updatedAt: Date.now() };
      save(items.map(i => (i.id === id ? item : i)));
      return decorate(item);
    },
    remove(id) {
      if (!items.some(i => i.id === id)) return false;
      save(items.filter(i => i.id !== id));
      return true;
    },
    summary() {
      const list = api.list();
      const counts = Object.fromEntries(contentStatuses.map(s => [s, list.filter(i => i.status === s).length]));
      const today = new Date();
      const in7 = new Date(today.getTime() + 7 * 86400_000).toISOString().slice(0, 10);
      const todayIso = today.toISOString().slice(0, 10);
      return {
        total: list.length,
        counts,
        overdue: list.filter(i => i.overdue).length,
        next7: list.filter(i => i.publishDate && i.publishDate >= todayIso && i.publishDate <= in7 && i.status !== 'published').length,
        publishedThisMonth: list.filter(i => i.status === 'published' && i.publishedAt && new Date(i.publishedAt).getMonth() === today.getMonth() && new Date(i.publishedAt).getFullYear() === today.getFullYear()).length,
      };
    },
  };
  return api;
}
