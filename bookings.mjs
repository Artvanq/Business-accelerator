import { randomUUID } from 'node:crypto';
import { errorMapScript, fill, fmtDate, publicText } from './public-i18n.mjs';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

const validSlot = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function esc(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || ('meet-' + randomUUID().slice(0, 6));
}

export function bookingsStore(folder) {
  const file = new URL('bookings.json', folder);
  const temporary = new URL('bookings.json.tmp', folder);
  let state;
  try {
    state = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(state.eventTypes)) state.eventTypes = [];
    if (!Array.isArray(state.bookings)) state.bookings = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    state = { eventTypes: [], bookings: [] };
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    state = next;
  }

  return {
    listEventTypes: () => state.eventTypes,
    findEventType: id => state.eventTypes.find(e => e.id === id),
    findEventTypeBySlug: slug => state.eventTypes.find(e => e.slug === slug),
    listBookings: () => state.bookings,
    findBooking: id => state.bookings.find(b => b.id === id),

    upsertEventType(input, previous) {
      const title = typeof input?.title === 'string' ? input.title.trim() : '';
      const durationMin = Math.min(240, Math.max(10, Number(input?.durationMin) || 30));
      const description = typeof input?.description === 'string' ? input.description.trim().slice(0, 800) : '';
      const location = typeof input?.location === 'string' && input.location.trim()
        ? input.location.trim().slice(0, 200)
        : 'Google Meet / Zoom';
      const slots = Array.isArray(input?.slots) && input.slots.length
        ? [...new Set(input.slots.filter(s => typeof s === 'string' && validSlot.test(s)))].slice(0, 20)
        : ['09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00'];
      const slug = typeof input?.slug === 'string' && input.slug.trim() ? slugify(input.slug) : (previous?.slug ?? slugify(title));

      if (!title || title.length > 140) throw new Error('Enter meeting type title (up to 140 chars)');
      if (!slots.length) throw new Error('Enter at least one valid time slot (HH:MM)');
      if (state.eventTypes.some(e => e.slug === slug && e.id !== previous?.id)) {
        throw new Error('A booking page with this slug already exists');
      }

      const now = Date.now();
      const et = {
        id: previous?.id ?? randomUUID(),
        title,
        slug,
        durationMin,
        description,
        location,
        slots,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      const eventTypes = previous ? state.eventTypes.map(e => e.id === et.id ? et : e) : [et, ...state.eventTypes];
      save({ ...state, eventTypes });
      return et;
    },
    removeEventType(id) {
      if (!state.eventTypes.some(e => e.id === id)) return false;
      save({ ...state, eventTypes: state.eventTypes.filter(e => e.id !== id) });
      return true;
    },

    createBooking(eventType, input) {
      const guestName = typeof input?.guestName === 'string' ? input.guestName.trim() : '';
      const guestEmail = typeof input?.guestEmail === 'string' ? input.guestEmail.trim() : '';
      const date = typeof input?.date === 'string' ? input.date.trim() : '';
      const time = typeof input?.time === 'string' ? input.time.trim() : '';
      const notes = typeof input?.notes === 'string' ? input.notes.trim().slice(0, 1500) : '';

      if (!guestName || guestName.length > 160) throw new Error('Enter your name');
      if (!/^[^\s@]+@[^\s@]+$/.test(guestEmail) || guestEmail.length > 200) throw new Error('Enter a valid email');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Select a valid date (YYYY-MM-DD)');
      if (!validSlot.test(time) || !eventType.slots.includes(time)) throw new Error('Select an available time slot');

      const startMs = Date.parse(`${date}T${time}:00Z`);
      if (!Number.isFinite(startMs) || new Date(startMs).toISOString().slice(0, 10) !== date) {
        throw new Error('Select a valid date (YYYY-MM-DD)');
      }
      if (startMs <= Date.now()) throw new Error('Select a future time slot');

      const endMs = startMs + eventType.durationMin * 60_000;
      const clash = state.bookings.some(b => {
        if (b.status === 'cancelled') return false;
        const existingStart = Date.parse(`${b.date}T${b.time}:00Z`);
        const existingEnd = existingStart + (b.durationMin || 30) * 60_000;
        return existingStart < endMs && startMs < existingEnd;
      });
      if (clash) throw new Error('This time slot is already booked. Please choose another time.');

      const booking = {
        id: randomUUID(),
        eventTypeId: eventType.id,
        eventTitle: eventType.title,
        durationMin: eventType.durationMin,
        location: eventType.location,
        guestName,
        guestEmail,
        date,
        time,
        startMs,
        notes,
        status: 'confirmed',
        createdAt: Date.now(),
      };
      save({ ...state, bookings: [booking, ...state.bookings] });
      return booking;
    },
    cancelBooking(id) {
      const existing = state.bookings.find(b => b.id === id);
      if (!existing) return null;
      const updated = { ...existing, status: 'cancelled' };
      save({ ...state, bookings: state.bookings.map(b => b.id === id ? updated : b) });
      return updated;
    },
  };
}

export function renderBookingIcs(booking, business = {}) {
  const start = new Date(booking.startMs || Date.now());
  const end = new Date(start.getTime() + (booking.durationMin || 30) * 60_000);
  const fmt = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const org = (business.company || 'Business OS').replace(/[\r\n]/g, ' ');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Business OS//Booking Scheduler//EN',
    'BEGIN:VEVENT',
    `UID:${booking.id}@business-os`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${booking.eventTitle} — ${booking.guestName}`,
    `LOCATION:${booking.location || 'Online'}`,
    `DESCRIPTION:Booked with ${org}\\nGuest: ${booking.guestName} (${booking.guestEmail})\\n${(booking.notes || '').replace(/\r?\n/g, '\\n')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function renderPublicBookingHtml(eventType, business = {}) {
  const brand = esc(business.company || 'Business OS');
  const today = new Date().toISOString().slice(0, 10);
  const slotOptions = eventType.slots.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
  const { lang, t: T } = publicText(business);
  const t = T.book;
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(fill(t.title, { x: eventType.title }))} — ${brand}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #09121c; color: #e6f0f7; margin: 0; padding: 36px 16px; }
    .card { max-width: 540px; margin: 0 auto; background: #0f1c2b; border: 1px solid rgba(112,224,193,0.18); border-radius: 16px; padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,0.35); }
    small { color: #70e0c1; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 700; font-size: 11px; }
    h1 { margin: 6px 0 6px; font-size: 24px; }
    .meta { color: #9db4c8; font-size: 13px; margin-bottom: 18px; }
    label { display: block; margin-bottom: 14px; font-size: 13px; color: #c7d7e6; font-weight: 600; }
    input, select, textarea { width: 100%; box-sizing: border-box; margin-top: 6px; padding: 10px 12px; border-radius: 10px; border: 1px solid rgba(112,224,193,0.2); background: #09121c; color: #fff; font-size: 14px; font-family: inherit; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    button { width: 100%; padding: 12px; border: 0; border-radius: 10px; background: #40c9b3; color: #041d1a; font-weight: 700; font-size: 15px; cursor: pointer; }
    button:hover { background: #70e0c1; }
    .ok { padding: 18px; border-radius: 12px; background: rgba(87,214,160,0.14); border: 1px solid #57d6a0; color: #d1fae5; margin-top: 12px; }
    .ok a { color: #70e0c1; font-weight: 700; }
    .err { color: #ff7085; font-size: 13px; margin-top: 8px; }
  </style>
</head>
<body>
  <main class="card">
    <small>${brand}</small>
    <h1>${esc(eventType.title)}</h1>
    <div class="meta">⏱ ${esc(fill(t.minutes, { n: eventType.durationMin }))} · 📍 ${esc(eventType.location)}${eventType.description ? '<br>' + esc(eventType.description) : ''}</div>
    <form id="book-form">
      <div class="row">
        <label>${esc(t.date)}<input name="date" type="date" min="${today}" value="${today}" required></label>
        <label>${esc(t.time)}<select name="time" required>${slotOptions}</select></label>
      </div>
      <label>${esc(t.name)}<input name="guestName" maxlength="160" required></label>
      <label>${esc(t.email)}<input name="guestEmail" type="email" maxlength="200" required></label>
      <label>${esc(t.agenda)}<textarea name="notes" rows="3" maxlength="1500"></textarea></label>
      <button type="submit">${esc(t.submit)}</button>
      <p id="err" class="err"></p>
    </form>
    <div id="ok" class="ok" hidden></div>
  </main>
  <script>
    ${errorMapScript(T)}
    const TXT = ${JSON.stringify({ confirmed: t.confirmed, ics: t.ics, locale: lang }).replace(/</g, '\\u003c')};
    const f = document.getElementById('book-form');
    const err = document.getElementById('err');
    const ok = document.getElementById('ok');
    f.onsubmit = async e => {
      e.preventDefault();
      err.textContent = '';
      try {
        const res = await fetch('/api/public/book/${esc(eventType.slug)}', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.fromEntries(new FormData(f))),
        });
        const out = await res.json();
        if (!res.ok) throw new Error(tErr(out.error) || ${JSON.stringify(t.failed)});
        f.hidden = true;
        ok.hidden = false;
        // Built with textContent: nothing from the response is parsed as HTML.
        const when = new Date(out.booking.date + 'T12:00:00Z').toLocaleDateString(TXT.locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
        const strong = document.createElement('strong');
        strong.textContent = TXT.confirmed.replace('{d}', when).replace('{t}', String(out.booking.time) + ' UTC');
        const link = document.createElement('a');
        link.href = '/api/bookings/' + encodeURIComponent(out.booking.id) + '/ics';
        link.textContent = TXT.ics;
        ok.replaceChildren(strong, document.createElement('br'), document.createElement('br'), link);
      } catch (e) { err.textContent = e.message; }
    };
  </script>
</body>
</html>`;
}
