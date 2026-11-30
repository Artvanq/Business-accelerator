const $ = s => document.querySelector(s);
const dialog = $('#wiki-dialog');
const statusEl = $('#wiki-status');
const searchEl = $('#wiki-search');
const catFilter = $('#wiki-cat-filter');
const templatesBar = $('#wiki-templates-bar');
const listEl = $('#wiki-list');
const viewerEl = $('#wiki-viewer');
const form = $('#wiki-form');
const delBtn = $('#wiki-delete');

let wikiState = { categories: {}, templates: [], docs: [] };
let activeDoc = null;

async function api(path, method = 'GET', input) {
  const res = await fetch('/api/' + path, {
    method,
    ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderMarkdownLite(md) {
  const lines = String(md || '').split(/\r?\n/);
  const out = [];
  let inList = false;
  const closeList = () => { if (inList) { out.push('</ul>'); inList = false; } };
  const inline = txt => esc(txt)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (/^###\s+/.test(line)) { closeList(); out.push(`<h4>${inline(line.replace(/^###\s+/, ''))}</h4>`); continue; }
    if (/^##\s+/.test(line)) { closeList(); out.push(`<h3>${inline(line.replace(/^##\s+/, ''))}</h3>`); continue; }
    if (/^#\s+/.test(line)) { closeList(); out.push(`<h2>${inline(line.replace(/^#\s+/, ''))}</h2>`); continue; }
    if (/^-\s+\[( |x|X)\]\s+/.test(line)) {
      if (!inList) { out.push('<ul class="wiki-checklist">'); inList = true; }
      const checked = /^-\s+\[(x|X)\]/.test(line);
      const label = line.replace(/^-\s+\[( |x|X)\]\s+/, '');
      out.push(`<li>${checked ? '☑' : '☐'} ${inline(label)}</li>`);
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      if (!inList) { out.push('<ul>'); inList = true; }
      out.push(`<li>${inline(line.replace(/^[-*]\s+/, ''))}</li>`);
      continue;
    }
    if (!line.trim()) { closeList(); continue; }
    closeList();
    out.push(`<p>${inline(line)}</p>`);
  }
  closeList();
  return out.join('');
}

function renderList() {
  const q = searchEl.value.trim().toLowerCase();
  const cat = catFilter.value;
  const filtered = wikiState.docs.filter(d => {
    if (cat && d.category !== cat) return false;
    if (!q) return true;
    return [d.title, d.content, ...(d.tags || [])].some(s => String(s || '').toLowerCase().includes(q));
  });
  listEl.replaceChildren();
  if (!filtered.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'No documents found.';
    listEl.append(li);
    return;
  }
  for (const doc of filtered) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wiki-list-btn' + (activeDoc?.id === doc.id ? ' active' : '');
    btn.innerHTML = `<strong></strong><small></small>`;
    btn.querySelector('strong').textContent = (doc.pinned ? '📌 ' : '') + doc.title;
    btn.querySelector('small').textContent = [wikiState.categories[doc.category] || doc.category, ...(doc.tags || []).map(t => '#' + t)].join(' · ');
    btn.onclick = () => showDoc(doc);
    li.append(btn);
    listEl.append(li);
  }
}

function showDoc(doc) {
  activeDoc = doc;
  form.hidden = true;
  viewerEl.hidden = false;
  renderList();
  if (!doc) {
    viewerEl.innerHTML = '<p class="muted">Select a document or create a new SOP / Playbook from a template.</p>';
    return;
  }
  viewerEl.innerHTML = `
    <div class="wiki-doc-head">
      <div>
        <h2>${esc((doc.pinned ? '📌 ' : '') + doc.title)}</h2>
        <div class="fin-sub">${esc(wikiState.categories[doc.category] || doc.category)} · Updated ${new Date(doc.updatedAt).toLocaleDateString()} ${(doc.tags || []).map(t => '#' + esc(t)).join(' ')}</div>
      </div>
      <div class="fin-actions">
        <button type="button" id="wiki-edit-btn" class="primary">Edit</button>
      </div>
    </div>
    <article class="wiki-body">${renderMarkdownLite(doc.content)}</article>
  `;
  viewerEl.querySelector('#wiki-edit-btn').onclick = () => openEditor(doc);
}

function openEditor(doc = null, template = null) {
  activeDoc = doc;
  const src = doc || template || {};
  form.reset();
  form.elements.category.replaceChildren(...Object.entries(wikiState.categories).map(([k, v]) => new Option(v, k)));
  form.elements.title.value = src.title || '';
  form.elements.category.value = src.category || 'sop';
  form.elements.tags.value = Array.isArray(src.tags) ? src.tags.join(', ') : '';
  form.elements.pinned.checked = Boolean(src.pinned);
  form.elements.content.value = src.content || '';
  delBtn.hidden = !doc;
  viewerEl.hidden = true;
  form.hidden = false;
  form.elements.title.focus();
}

async function loadWiki() {
  statusEl.textContent = 'Loading…';
  try {
    wikiState = await api('wiki');
    const prevCat = catFilter.value;
    catFilter.replaceChildren(new Option('All categories', ''), ...Object.entries(wikiState.categories).map(([k, v]) => new Option(v, k)));
    catFilter.value = prevCat;

    templatesBar.replaceChildren();
    if (wikiState.templates.length) {
      const label = document.createElement('small');
      label.textContent = 'Templates: ';
      templatesBar.append(label);
      for (const tpl of wikiState.templates) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tpl-chip';
        b.textContent = '＋ ' + tpl.title;
        b.onclick = () => openEditor(null, tpl);
        templatesBar.append(b);
      }
    }
    renderList();
    if (activeDoc) {
      const refreshed = wikiState.docs.find(d => d.id === activeDoc.id);
      showDoc(refreshed || null);
    } else if (wikiState.docs.length) {
      showDoc(wikiState.docs[0]);
    } else {
      showDoc(null);
    }
    statusEl.textContent = '';
  } catch (err) {
    statusEl.textContent = err.message;
  }
}

$('#open-wiki').onclick = async () => {
  dialog.showModal();
  await loadWiki();
};
$('#close-wiki').onclick = () => dialog.close();
$('#wiki-new').onclick = () => openEditor(null);
$('#wiki-cancel').onclick = () => showDoc(activeDoc);
searchEl.oninput = renderList;
catFilter.onchange = renderList;

form.onsubmit = async e => {
  e.preventDefault();
  statusEl.textContent = 'Saving…';
  try {
    const payload = {
      title: form.elements.title.value.trim(),
      category: form.elements.category.value,
      tags: form.elements.tags.value,
      pinned: form.elements.pinned.checked,
      content: form.elements.content.value,
    };
    const saved = activeDoc
      ? await api('wiki/' + activeDoc.id, 'PUT', payload)
      : await api('wiki', 'POST', payload);
    activeDoc = saved;
    await loadWiki();
    window.dispatchEvent(new CustomEvent('business-os:refresh'));
  } catch (err) {
    statusEl.textContent = err.message;
  }
};

delBtn.onclick = async () => {
  if (!activeDoc || !confirm(`Delete "${activeDoc.title}"?`)) return;
  try {
    await api('wiki/' + activeDoc.id, 'DELETE');
    activeDoc = null;
    await loadWiki();
    window.dispatchEvent(new CustomEvent('business-os:refresh'));
  } catch (err) {
    statusEl.textContent = err.message;
  }
};
