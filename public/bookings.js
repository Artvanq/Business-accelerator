const $ = s => document.querySelector(s);
const dialog = $('#bookings-dialog');
const statusEl = $('#bookings-status');
const typesListEl = $('#booking-types-list');
const listEl = $('#bookings-list');
const createForm = $('#booking-type-form');

let state = { eventTypes: [], bookings: [] };

async function api(path, method = 'GET', input) {
  const res = await fetch('/api/' + path, {
    method,
    ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function renderBookings() {
  typesListEl.replaceChildren();
  if (!state.eventTypes.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No booking pages yet. Create a meeting type above to get a Calendly-style public link!';
    typesListEl.append(p);
  } else {
    for (const et of state.eventTypes) {
      const row = document.createElement('div');
      row.className = 'fin-row';
      const url = `${location.origin}/book/${et.slug}`;
      const left = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = `${et.title} (${et.durationMin} min)`;
      const sub = document.createElement('div');
      sub.className = 'fin-sub';
      sub.textContent = `/book/${et.slug} · ${et.location}`;
      left.append(title, sub);

      const right = document.createElement('div');
      right.className = 'fin-actions';

      const openLink = document.createElement('a');
      openLink.href = `/book/${et.slug}`;
      openLink.target = '_blank';
      openLink.rel = 'noopener';
      openLink.className = 'btn-export';
      openLink.textContent = '🌐 Open';
      right.append(openLink);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.textContent = '📋 Copy Link';
      copyBtn.onclick = async () => {
        try { await navigator.clipboard.writeText(url); window.showToast?.('Booking link copied!'); }
        catch { prompt('Booking link:', url); }
      };
      right.append(copyBtn);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.textContent = '🗑';
      delBtn.onclick = async () => {
        try { await api('bookings/types/' + et.id, 'DELETE'); await loadBookings(); }
        catch (err) { statusEl.textContent = err.message; }
      };
      right.append(delBtn);

      row.append(left, right);
      typesListEl.append(row);
    }
  }

  listEl.replaceChildren();
  if (!state.bookings.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No upcoming bookings yet.';
    listEl.append(p);
  } else {
    for (const b of state.bookings) {
      const row = document.createElement('div');
      row.className = 'fin-row';
      const left = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = `${b.date} ${b.time} UTC · ${b.eventTitle} — ${b.guestName}`;
      const sub = document.createElement('div');
      sub.className = 'fin-sub';
      sub.textContent = [b.guestEmail, b.location, b.notes].filter(Boolean).join(' · ');
      left.append(title, sub);

      const right = document.createElement('div');
      right.className = 'fin-actions';

      const badge = document.createElement('span');
      badge.className = 'badge ' + (b.status === 'confirmed' ? 'done' : 'fin-cancelled');
      badge.textContent = b.status;
      right.append(badge);

      const icsLink = document.createElement('a');
      icsLink.href = `/api/bookings/${b.id}/ics`;
      icsLink.className = 'btn-export';
      icsLink.textContent = '📅 .ics';
      right.append(icsLink);

      if (b.status !== 'cancelled') {
        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.onclick = async () => {
          try { await api(`bookings/${b.id}/cancel`, 'POST', {}); await loadBookings(); }
          catch (err) { statusEl.textContent = err.message; }
        };
        right.append(cancelBtn);
      }

      row.append(left, right);
      listEl.append(row);
    }
  }
}

async function loadBookings() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('bookings');
    renderBookings();
    statusEl.textContent = '';
  } catch (err) { statusEl.textContent = err.message; }
}

$('#open-bookings').onclick = async () => {
  dialog.showModal();
  await loadBookings();
};
$('#close-bookings').onclick = () => dialog.close();

createForm.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Creating booking page…';
  try {
    await api('bookings/types', 'POST', {
      title: createForm.elements.title.value.trim(),
      slug: createForm.elements.slug.value.trim(),
      durationMin: Number(createForm.elements.durationMin.value || 30),
      location: createForm.elements.location.value.trim(),
      description: createForm.elements.description.value.trim(),
    });
    createForm.reset();
    createForm.elements.durationMin.value = 30;
    await loadBookings();
  } catch (err) { statusEl.textContent = err.message; }
};
