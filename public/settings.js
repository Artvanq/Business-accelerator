const dialog = document.querySelector('#settings-dialog');
const form = document.querySelector('#settings-form');
const fields = form.elements;
const status = document.querySelector('#settings-status');
const stored = document.querySelector('#stored-keys');
const keyFields = document.querySelector('#key-fields');
const aiOverview = document.querySelector('#ai-providers-overview');
const aiDefaultSelect = document.querySelector('#ai-default-provider');
const aiModelPreset = document.querySelector('#ai-model-preset');
const aiModelCustom = document.querySelector('#ai-model-custom');
const aiStrictCheck = document.querySelector('#ai-strict-mode');
const aiSavePrefsBtn = document.querySelector('#ai-save-prefs');
const aiPrefsStatus = document.querySelector('#ai-prefs-status');
const submit = form.querySelector('[type="submit"]');
let profiles = [];
let aiPrefs = { defaultProvider: '', model: '', strict: false };
let aiProvidersList = [];

const MODEL_PRESETS = {
  '': [['', 'По умолчанию (авто)']],
  'gemini-cli': [
    ['', 'По умолчанию (подписка Gemini)'],
    ['gemini-2.5-pro', 'gemini-2.5-pro (макс. качество)'],
    ['gemini-2.5-flash', 'gemini-2.5-flash (быстрая)'],
    ['gemini-2.5-flash-lite', 'gemini-2.5-flash-lite (сверхбыстрая)'],
  ],
  'claude-cli': [
    ['', 'По умолчанию (подписка Claude)'],
    ['sonnet', 'sonnet (баланс)'],
    ['opus', 'opus (макс. качество)'],
    ['haiku', 'haiku (быстрая)'],
  ],
  'codex-cli': [
    ['', 'По умолчанию (подписка Codex)'],
    ['gpt-5', 'gpt-5'],
    ['gpt-5-mini', 'gpt-5-mini'],
    ['o3', 'o3'],
    ['o4-mini', 'o4-mini'],
  ],
  gemini: [
    ['', 'gemini-2.5-flash (по умолчанию)'],
    ['gemini-2.5-pro', 'gemini-2.5-pro'],
    ['gemini-2.5-flash', 'gemini-2.5-flash'],
  ],
  openai: [
    ['', 'gpt-4.1-mini (по умолчанию)'],
    ['gpt-4.1', 'gpt-4.1'],
    ['gpt-5', 'gpt-5'],
    ['o4-mini', 'o4-mini'],
  ],
  anthropic: [
    ['', 'claude-sonnet-4-20250514 (по умолчанию)'],
    ['claude-sonnet-4-20250514', 'claude-sonnet-4-20250514'],
    ['claude-3-7-sonnet-latest', 'claude-3-7-sonnet-latest'],
    ['claude-3-5-haiku-latest', 'claude-3-5-haiku-latest'],
  ],
};

function populateModelPresets(providerId, selectedModel = '') {
  if (!aiModelPreset) return;
  const presets = MODEL_PRESETS[providerId] || MODEL_PRESETS[''];
  aiModelPreset.replaceChildren();
  for (const [val, label] of presets) {
    aiModelPreset.add(new Option(label, val));
  }
  const hasPreset = presets.some(([val]) => val === selectedModel);
  if (hasPreset) {
    aiModelPreset.value = selectedModel;
    if (aiModelCustom) aiModelCustom.value = '';
  } else {
    aiModelPreset.value = '';
    if (aiModelCustom) aiModelCustom.value = selectedModel || '';
  }
}

function renderAiChips() {
  if (!aiOverview) return;
  aiOverview.replaceChildren();
  for (const p of aiProvidersList) {
    const chip = document.createElement('button');
    chip.type = 'button';
    const isActive = aiPrefs.defaultProvider === p.id;
    chip.className = 'ai-prov-chip ' + (p.configured ? 'ready' : 'idle') + (isActive ? ' selected' : '');
    chip.textContent = (isActive ? '★ ' : p.configured ? '● ' : '○ ') + p.label;
    chip.title = 'Нажмите, чтобы выбрать как основной ИИ-провайдер';
    chip.onclick = () => {
      if (aiDefaultSelect) aiDefaultSelect.value = p.id;
      if (aiStrictCheck) aiStrictCheck.checked = true;
      populateModelPresets(p.id, '');
      if (aiPrefsStatus) aiPrefsStatus.textContent = 'Нажмите «Сохранить выбор ИИ», чтобы применить.';
    };
    aiOverview.append(chip);
  }
}

async function renderAiOverview() {
  try {
    const data = await request('GET', undefined, '/api/ai/preferences');
    aiProvidersList = Array.isArray(data?.providers) ? data.providers : [];
    aiPrefs = data?.preferences || { defaultProvider: '', model: '', strict: false };
    if (aiDefaultSelect) aiDefaultSelect.value = aiPrefs.defaultProvider || '';
    if (aiStrictCheck) {
      aiStrictCheck.checked = Boolean(aiPrefs.strict);
      aiStrictCheck.disabled = !aiPrefs.defaultProvider;
    }
    populateModelPresets(aiPrefs.defaultProvider || '', aiPrefs.model || '');
    renderAiChips();
  } catch {
    if (aiOverview) aiOverview.replaceChildren();
  }
}

aiDefaultSelect?.addEventListener('change', () => {
  const val = aiDefaultSelect.value;
  if (aiStrictCheck) {
    aiStrictCheck.disabled = !val;
    aiStrictCheck.checked = Boolean(val);
  }
  populateModelPresets(val, '');
  if (aiPrefsStatus) aiPrefsStatus.textContent = '';
});

aiModelPreset?.addEventListener('change', () => {
  if (aiModelPreset.value && aiModelCustom) aiModelCustom.value = '';
});

aiModelCustom?.addEventListener('input', () => {
  if (aiModelCustom.value.trim() && aiModelPreset) aiModelPreset.value = '';
});

aiSavePrefsBtn?.addEventListener('click', async () => {
  if (!aiSavePrefsBtn) return;
  aiSavePrefsBtn.disabled = true;
  if (aiPrefsStatus) aiPrefsStatus.textContent = 'Сохраняю…';
  try {
    const defaultProvider = aiDefaultSelect?.value || '';
    const model = (aiModelCustom?.value.trim() || aiModelPreset?.value || '');
    const strict = Boolean(defaultProvider && aiStrictCheck?.checked);
    const data = await request('PUT', { defaultProvider, model, strict }, '/api/ai/preferences');
    aiPrefs = data.preferences;
    aiProvidersList = Array.isArray(data.providers) ? data.providers : aiProvidersList;
    renderAiChips();
    const chosen = aiProvidersList.find(p => p.id === aiPrefs.defaultProvider);
    const label = chosen ? `${chosen.label}${aiPrefs.model ? ' · ' + aiPrefs.model : ''}${aiPrefs.strict ? ' (только он)' : ''}` : 'Авто (все доступные)';
    if (aiPrefsStatus) aiPrefsStatus.textContent = 'Сохранено: ' + label;
    window.dispatchEvent(new CustomEvent('biz:ai-prefs-changed', { detail: { preferences: aiPrefs, providers: aiProvidersList } }));
    document.querySelector('#btn-refresh-telemetry')?.click();
  } catch (err) {
    if (aiPrefsStatus) aiPrefsStatus.textContent = err.message || 'Ошибка сохранения';
  } finally {
    aiSavePrefsBtn.disabled = false;
  }
});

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
