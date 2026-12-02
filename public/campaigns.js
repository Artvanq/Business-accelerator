const $ = s => document.querySelector(s);
const dialog = $('#campaigns-dialog');
const statusEl = $('#campaigns-status');
const listEl = $('#campaigns-list');
const form = $('#campaign-form');

let state = { campaigns: [] };

async function api(path, method = 'GET', input) {
  const res = await fetch('/api/' + path, {
    method,
    ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function renderCampaigns() {
  listEl.replaceChildren();
  if (!state.campaigns.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No marketing campaigns yet. Create one above to generate a live UTM short link (/go/slug) with click & ROAS tracking!';
    listEl.append(p);
    return;
  }

  for (const c of state.campaigns) {
    const row = document.createElement('div');
    row.className = 'fin-row';
    const shortUrl = `${location.origin}/go/${c.slug}`;
    const left = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = c.name;
    const link = document.createElement('a');
    link.href = shortUrl;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = '/go/' + c.slug;
    const sub = document.createElement('div');
    sub.className = 'fin-sub';
    sub.textContent = [
      `Clicks: ${c.clicks}`,
      `${c.source}/${c.medium}`,
      c.spend > 0 ? `Spend: ${c.spend} ${c.currency}` : '',
      c.cpc > 0 ? `CPC: ${c.cpc}` : '',
      c.roas > 0 ? `ROAS: ${c.roas}×` : '',
    ].filter(Boolean).join(' · ');
    left.append(title, sub, link);

    const right = document.createElement('div');
    right.className = 'fin-actions';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.textContent = window.bizNavT('copyCampaignLink');
    copyBtn.onclick = async () => {
      await window.bizCopyLink(shortUrl, 'Short link copied!');
    };

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = '🗑';
    delBtn.onclick = async () => {
      try { await api('campaigns/' + c.id, 'DELETE'); await loadCampaigns(); }
      catch (err) { statusEl.textContent = err.message; }
    };

    right.append(copyBtn, delBtn);
    row.append(left, right);
    listEl.append(row);
  }
}

async function loadCampaigns() {
  statusEl.textContent = 'Loading…';
  try {
    state = await api('campaigns');
    renderCampaigns();
    statusEl.textContent = '';
  } catch (err) { statusEl.textContent = err.message; }
}

$('#open-campaigns').onclick = async () => {
  dialog.showModal();
  await loadCampaigns();
};
$('#close-campaigns').onclick = () => dialog.close();

form.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Creating campaign…';
  try {
    await api('campaigns', 'POST', {
      name: form.elements.name.value.trim(),
      slug: form.elements.slug.value.trim(),
      targetUrl: form.elements.targetUrl.value.trim(),
      source: form.elements.source.value.trim(),
      medium: form.elements.medium.value.trim(),
      spend: Number(form.elements.spend.value || 0),
      revenue: Number(form.elements.revenue.value || 0),
    });
    form.reset();
    await loadCampaigns();
  } catch (err) { statusEl.textContent = err.message; }
};
