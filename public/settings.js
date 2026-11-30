const dialog = document.querySelector('#settings-dialog');
const form = document.querySelector('#settings-form');
const fields = form.elements;
const status = document.querySelector('#settings-status');
const stored = document.querySelector('#stored-keys');
const keyFields = document.querySelector('#key-fields');
const aiOverview = document.querySelector('#ai-providers-overview');
const submit = form.querySelector('[type="submit"]');
let profiles = [];

async function renderAiOverview() {
  if (!aiOverview) return;
  try {
    const data = await request('GET', undefined, '/api/ai/providers');
    const list = Array.isArray(data?.providers) ? data.providers : [];
    aiOverview.replaceChildren();
    for (const p of list) {
      const chip = document.createElement('span');
      chip.className = 'ai-prov-chip ' + (p.configured ? 'ready' : 'idle');
      chip.textContent = (p.configured ? '● ' : '○ ') + p.label;
      aiOverview.append(chip);
    }
  } catch {
    aiOverview.replaceChildren();
  }
}

async function request(method, data, path = '/api/settings') {
  const response = await fetch(path, {
    method,
    ...(data && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function showProfile(name = '') {
  fields.profile.replaceChildren(new Option('New profile', ''));
  for (const profile of profiles) fields.profile.add(new Option(profile.name, profile.name));
  fields.profile.value = name;
  const profile = profiles.find(item => item.name === name);
  fields.integration.value = profile?.name ?? '';
  fields.integration.readOnly = Boolean(profile);
  fields.parameters.value = JSON.stringify(profile?.parameters ?? {}, null, 2);
  stored.replaceChildren();
  keyFields.replaceChildren();
  for (const name of profile?.keys ?? []) {
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = name;
    label.append(checkbox, name + ' saved. Delete on save');
    stored.append(label);
  }
}

document.querySelector('#open-settings').onclick = async () => {
  showProfile();
  submit.disabled = true;
  status.textContent = 'Loading settings…';
  dialog.showModal();
  try {
    profiles = await request('GET');
    showProfile(profiles[0]?.name);
    void renderAiOverview();
    status.textContent = '';
    submit.disabled = false;
  } catch {
    status.textContent = 'Could not load settings. Make sure the server is running and up to date.';
  }
};

const business = document.querySelector('#business-dialog');
const businessForm = document.querySelector('#business-form');
const businessStatus = document.querySelector('#business-status');
const businessSave = businessForm.querySelector('[type="submit"]');
document.querySelector('#open-business').onclick = async () => {
  businessForm.reset();
  businessSave.disabled = true;
  businessStatus.textContent = 'Loading…';
  business.showModal();
  try {
    const profile = await request('GET', undefined, '/api/business');
    for (const field of businessForm.querySelectorAll('[name]')) field.value = profile[field.name] ?? '';
    businessStatus.textContent = '';
    businessSave.disabled = false;
  } catch {
    businessStatus.textContent = 'Could not load the profile.';
  }
};
document.querySelector('#close-business').onclick = () => business.close();
businessForm.onsubmit = async event => {
  event.preventDefault();
  businessSave.disabled = true;
  try {
    await request('PUT', Object.fromEntries(new FormData(businessForm)), '/api/business');
    businessStatus.textContent = 'Profile saved.';
  } catch (error) {
    businessStatus.textContent = error.message;
  } finally {
    businessSave.disabled = false;
  }
};

fields.profile.onchange = () => { showProfile(fields.profile.value); status.textContent = ''; };
document.querySelector('#close-settings').onclick = () => dialog.close();
dialog.addEventListener('close', () => keyFields.replaceChildren());
document.querySelector('#add-key').onclick = () => {
  const row = document.createElement('div');
  row.className = 'key-row';
  row.innerHTML = `
    <label>Key name<input data-key required pattern="[a-zA-Z][a-zA-Z0-9_.\\-]{0,63}" placeholder="API_KEY"></label>
    <label>Value<input type="password" data-value autocomplete="new-password" maxlength="24000"></label>
    <label>Or upload a text file<input type="file" data-file></label>
    <button type="button">Remove field</button>`;
  row.querySelector('button').onclick = () => row.remove();
  keyFields.append(row);
  row.querySelector('[data-key]').focus();
};

form.onsubmit = async event => {
  event.preventDefault();
  submit.disabled = true;
  status.textContent = '';
  try {
    let parameters;
    try { parameters = JSON.parse(fields.parameters.value); }
    catch { throw new Error('Fix the JSON syntax in the parameters.'); }
    const name = fields.integration.value.trim();
    if (!fields.profile.value && profiles.some(profile => profile.name === name)) {
      throw new Error('This profile already exists. Select it from the list.');
    }
    const updates = Object.create(null);
    const remove = [...stored.querySelectorAll('input:checked')].map(input => input.value);
    for (const row of keyFields.children) {
      const key = row.querySelector('[data-key]').value;
      const file = row.querySelector('[data-file]').files[0];
      const text = row.querySelector('[data-value]').value;
      if (Object.hasOwn(updates, key) || remove.includes(key)) throw new Error('Choose one action for key ' + key);
      if (file && text) throw new Error('For key ' + key + ', choose a file or enter a value.');
      if (file?.size > 24000) throw new Error('The key file must be no larger than 24,000 bytes.');
      updates[key] = file ? await file.text() : text;
    }
    profiles = await request('PUT', { name, parameters, updates, remove });
    showProfile(name);
    void renderAiOverview();
    status.textContent = 'Settings saved.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
};
