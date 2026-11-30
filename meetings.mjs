import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export function meetingsStore(folder) {
  const file = new URL('meetings.json', folder);
  const temporary = new URL('meetings.json.tmp', folder);
  let meetings;
  try {
    meetings = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(meetings)) meetings = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    meetings = [];
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    meetings = next;
  }

  return {
    list: () => meetings,
    find: id => meetings.find(m => m.id === id),
    create(input) {
      const title = typeof input?.title === 'string' ? input.title.trim() : '';
      const date = typeof input?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.date.trim())
        ? input.date.trim()
        : new Date().toISOString().slice(0, 10);
      const client = typeof input?.client === 'string' ? input.client.trim().slice(0, 160) : '';
      const attendees = typeof input?.attendees === 'string' ? input.attendees.trim().slice(0, 300) : '';
      const summary = typeof input?.summary === 'string' ? input.summary.trim().slice(0, 6000) : '';
      const rawActions = Array.isArray(input?.actionItems)
        ? input.actionItems
        : (typeof input?.actionItems === 'string' ? input.actionItems.split(/\r?\n/) : []);
      const actionItems = rawActions
        .map(line => {
          const clean = String(line || '').replace(/^[-*•\s[\]x]+/i, '').trim().slice(0, 160);
          return clean ? { id: randomUUID(), text: clean, converted: false } : null;
        })
        .filter(Boolean)
        .slice(0, 25);

      if (!title || title.length > 160) throw new Error('Enter meeting title (up to 160 chars)');
      const now = Date.now();
      const meeting = {
        id: randomUUID(),
        title,
        date,
        client,
        attendees,
        summary,
        actionItems,
        createdAt: now,
        updatedAt: now,
      };
      save([meeting, ...meetings]);
      return meeting;
    },
    markConverted(meetingId) {
      const m = meetings.find(x => x.id === meetingId);
      if (!m) return null;
      const pending = (m.actionItems || []).filter(a => !a.converted);
      const updated = {
        ...m,
        actionItems: (m.actionItems || []).map(a => ({ ...a, converted: true })),
        updatedAt: Date.now(),
      };
      save(meetings.map(x => x.id === meetingId ? updated : x));
      return { meeting: updated, convertedItems: pending };
    },
    remove(id) {
      if (!meetings.some(m => m.id === id)) return false;
      save(meetings.filter(m => m.id !== id));
      return true;
    },
  };
}
