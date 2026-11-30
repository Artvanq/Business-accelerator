const get = selector => document.querySelector(selector);
const dialog = get('#outreach-dialog');
const listView = get('#outreach-list-view');
const list = get('#outreach-items');
const summary = get('#outreach-summary');
const stageFilter = get('#outreach-stage-filter');
const form = get('#outreach-form');
const fields = form.elements;
const status = get('#outreach-status');
const pitchBox = get('#outreach-pitch-box');
const pitchText = get('#outreach-pitch-text');
const pitchButton = get('#outreach-pitch');
const taskButton = get('#outreach-task');
const deleteButton = get('#outreach-delete');
const discoveryForm = get('#outreach-discovery');
const discoveryResult = get('#outreach-discovery-result');
const queueStatus = get('#outreach-queue-status');
const webmailStatus = get('#outreach-webmail-status');
const browserPanel = get('#outreach-browser');
const browserFill = get('#outreach-browser-fill');
const browserSubmit = get('#outreach-browser-submit');
const browserResult = get('#outreach-browser-result');
const verifyButton = get('#outreach-verify');

let stages = [];
let types = [];
let items = [];
let editing;

async function request(path, method = 'GET', data) {
  const response = await fetch('/api/outreach' + path, {
    method,
    ...(data && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function labelFor(pairs, key) {
  return pairs.find(([id]) => id === key)?.[1] ?? key;
}

function renderList() {
  const selected = stageFilter.value;
  const visible = selected ? items.filter(item => item.stage === selected) : items;
  const liveCount = items.filter(item => item.stage === 'live').length;
  const pitchedCount = items.filter(item => ['pitched', 'negotiating'].includes(item.stage)).length;
  summary.textContent = items.length
    ? `${items.length} prospect(s) · ${pitchedCount} active outreach · ${liveCount} live backlink(s) · ${items.filter(item => item.stage === 'missing').length} missing`
    : 'No outreach prospects yet. Add an industry directory, blog, or partner site.';
  list.replaceChildren();
  for (const item of visible) {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    const info = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = item.domain;
    const meta = document.createElement('span');
    meta.textContent = [labelFor(types, item.type), item.contactEmail || item.contactName, item.liveUrl || item.url].filter(Boolean).join(' · ');
    info.append(title, meta);
    const badge = document.createElement('span');
    badge.className = 'badge ' + (item.stage === 'live' ? 'done' : ['declined', 'missing'].includes(item.stage) ? 'revision' : 'review');
    badge.textContent = labelFor(stages, item.stage);
    button.append(info, badge);
    button.onclick = () => openForm(item);
    li.append(button);
    list.append(li);
  }
}

function renderQueueStatus(data) {
  queueStatus.replaceChildren();
  const blocked = data.items.find(item => item.id === data.captcha);
  if (blocked) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = (blocked.browser?.state.startsWith('login') ? 'Войти в Chrome · ' : 'Пройти CAPTCHA · ') + blocked.domain;
    button.onclick = () => openForm(blocked);
    queueStatus.append('Очередь приостановлена. ', button);
  } else if (data.discovery.browserError) {
    queueStatus.textContent = data.discovery.browserError;
  } else if (data.discovery.browserEnabled) {
    queueStatus.textContent = 'Очередь Chrome включена для каталогов и страниц ресурсов.';
  }
  if (!data.discovery.webmailProvider && data.discovery.mailStatus) {
    queueStatus.append(queueStatus.textContent ? ' · ' : '', 'IMAP: ' + data.discovery.mailStatus);
  }
  const mail = data.discovery.webmailStatus;
  const chromeMail = data.discovery.chromeGmail;
  const messages = {
    login: 'Почта требует входа, кода или CAPTCHA. Нажмите «Открыть почту в Chrome» и завершите вход в этой вкладке.',
    review: 'Chrome не распознал папку входящих. Откройте почту и перейдите во «Входящие».',
    error: 'Не удалось прочитать почту в Chrome. Откройте вкладку и проверьте состояние входа.',
    ready: mail?.matched ? `Найдено подтверждений: ${mail.matched}. Ссылки добавлены в очередь проверки.` : 'Почта доступна в Chrome.',
  };
  if (chromeMail) {
    const bridgeMessages = {
      ready: chromeMail.matched
        ? `Обычный Chrome передал ссылок на проверку: ${chromeMail.matched}.`
        : 'Gmail подключён в вашем обычном Chrome.',
      login: 'Проверьте вход во вкладке, открытой расширением Business OS в обычном Chrome.',
      review: 'Откройте нужный Gmail в обычном Chrome и нажмите значок Business OS для повторной проверки.',
    };
    webmailStatus.textContent = bridgeMessages[chromeMail.state] || '';
  } else {
    webmailStatus.textContent = data.discovery.webmailProvider && mail
      ? [messages[mail.state], mail.state !== 'ready' && mail.url].filter(Boolean).join(' · ')
      : '';
  }
}

function showList() {
  editing = undefined;
  form.hidden = true;
  listView.hidden = false;
  pitchBox.hidden = true;
  status.textContent = '';
  renderList();
}

function openForm(item) {
  const sameItem = editing?.id === item?.id;
  const sender = sameItem ? [fields.browserName.value, fields.browserEmail.value] : ['', ''];
  editing = item;
  form.reset();
  [fields.browserName.value, fields.browserEmail.value] = sender;
  get('#outreach-form-title').textContent = item ? item.domain : 'New outreach prospect';
  for (const key of ['domain', 'type', 'stage', 'contactName', 'contactEmail', 'anchorText', 'url', 'targetPage', 'liveUrl', 'notes']) {
    fields[key].value = item?.[key] ?? (key === 'stage' ? 'prospect' : key === 'type' ? 'guest_post' : '');
  }
  if (!fields.liveUrl.value && item?.mailCandidate) fields.liveUrl.value = item.mailCandidate.url;
  pitchBox.hidden = true;
  pitchText.value = '';
  pitchButton.hidden = !item;
  taskButton.hidden = !item;
  deleteButton.hidden = !item;
  verifyButton.hidden = !item?.targetPage;
  browserPanel.hidden = !item?.url || !item?.targetPage;
  const state = item?.browser?.state;
  browserFill.disabled = ['submitted', 'submitting', 'unknown', 'captcha_after_submit', 'login_after_submit', 'rejected'].includes(state);
  browserSubmit.disabled = !['filled', 'captcha', 'review', 'unknown', 'captcha_after_submit', 'login_after_submit'].includes(state);
  browserSubmit.textContent = ['unknown', 'captcha_after_submit', 'login_after_submit'].includes(state) ? 'Проверить ответ в Chrome' : 'Отправить заявку в Chrome';
  const browserMessages = {
    filled: 'Поля заполнены. Проверьте форму в Chrome перед отправкой.',
    captcha: 'Пройдите CAPTCHA в открытой вкладке Chrome, затем продолжите здесь.',
    review: 'Открыта вкладка Chrome. Проверьте форму и требования площадки.',
    submitted: 'Площадка подтвердила приём заявки. Ожидается публикация или письмо.',
    submitting: 'Результат отправки неизвестен. Проверьте сайт или почту.',
    unknown: 'Площадка не подтвердила приём заявки. Агент проверит почту.',
    rejected: 'Площадка отклонила заявку.',
    captcha_after_submit: 'После отправки появилась CAPTCHA. Пройдите её в открытой вкладке и нажмите «Проверить ответ в Chrome».',
    login: 'Площадка требует входа. Войдите в открытой вкладке Chrome и снова нажмите «Открыть и заполнить в Chrome».',
    login_after_submit: 'Площадка запросила вход после отправки. Войдите и нажмите «Проверить ответ в Chrome».',
  };
  browserResult.textContent = [browserMessages[state], ['review', 'rejected', 'unknown'].includes(state) && item?.browser?.reason, item?.browser?.url].filter(Boolean).join(' · ');
  listView.hidden = true;
  form.hidden = false;
  const verified = item?.verification;
  const verificationMessages = {
    found: 'Ссылка найдена',
    missing: item?.stage === 'live' ? 'Целевая ссылка не найдена при последней проверке' : 'Целевая ссылка не найдена',
    captcha: 'Для проверки откройте вкладку Chrome и пройдите CAPTCHA',
    login: 'Для проверки ссылки войдите в открытой вкладке Chrome',
    review: 'Chrome открыл другой сайт. Проверьте URL публикации',
  };
  status.textContent = verified ? [verificationMessages[verified.state], verified.url].filter(Boolean).join(' · ')
    : item?.mailCandidate ? 'Получен URL из письма. Ожидается проверка в Chrome.' : '';
}

verifyButton.onclick = async () => {
  const current = editing;
  const url = fields.liveUrl.value.trim();
  if (!current || !url) {
    status.textContent = 'Укажите URL опубликованной страницы в поле Live backlink URL.';
    fields.liveUrl.focus();
    return;
  }
  verifyButton.disabled = true;
  status.textContent = 'Проверяю ссылку в Chrome…';
  try {
    const updated = await request('/' + current.id + '/verify', 'POST', { url });
    items = items.map(item => item.id === updated.id ? updated : item);
    if (editing?.id === current.id && dialog.open) {
      openForm(updated);
      if (!updated.liveUrl) fields.liveUrl.value = url;
    }
  } catch (error) {
    if (editing?.id === current.id && dialog.open) status.textContent = error.message;
  } finally {
    verifyButton.disabled = false;
  }
};

async function browserAction(action) {
  const current = editing;
  if (!current || !fields.browserEmail.reportValidity()) return;
  browserFill.disabled = browserSubmit.disabled = true;
  browserResult.textContent = 'Работаю в Chrome…';
  try {
    const updated = await request('/' + current.id + '/browser', 'POST', {
      action, name: fields.browserName.value, email: fields.browserEmail.value,
    });
    items = items.map(item => item.id === updated.id ? updated : item);
    if (editing?.id === current.id && dialog.open) openForm(updated);
  } catch (error) {
    if (editing?.id !== current.id || !dialog.open) return;
    await load();
    const latest = items.find(item => item.id === current.id);
    if (latest) openForm(latest);
    browserResult.textContent = error.message;
  }
}

browserFill.onclick = () => browserAction('fill');
browserSubmit.onclick = () => browserAction(['unknown', 'captcha_after_submit', 'login_after_submit'].includes(editing?.browser?.state) ? 'response' : 'submit');

async function load() {
  status.textContent = 'Loading…';
  try {
    const data = await request('');
    stages = data.stages;
    types = data.types;
    items = data.items;
    discoveryForm.elements.topic.value = data.discovery.topic;
    discoveryForm.elements.targetPage.value = data.discovery.targetPage;
    discoveryForm.elements.enabled.checked = data.discovery.enabled;
    discoveryForm.elements.browserEnabled.checked = data.discovery.browserEnabled === true;
    discoveryForm.elements.monitorLinks.checked = data.discovery.monitorLinks === true;
    discoveryForm.elements.webmailProvider.value = data.discovery.webmailProvider || '';
    discoveryForm.elements.senderName.value = data.discovery.browserSender?.name ?? '';
    discoveryForm.elements.senderEmail.value = data.discovery.browserSender?.email ?? '';
    renderQueueStatus(data);
    discoveryResult.textContent = data.discovery.lastError || (data.discovery.lastAttempt
      ? `Новых площадок за последний поиск: ${data.discovery.lastAdded ?? 0}`
      : '');
    stageFilter.replaceChildren(new Option('All stages', ''));
    fields.stage.replaceChildren();
    for (const [key, label] of stages) {
      stageFilter.add(new Option(label, key));
      fields.stage.add(new Option(label, key));
    }
    fields.type.replaceChildren();
    for (const [key, label] of types) fields.type.add(new Option(label, key));
    showList();
    return true;
  } catch {
    status.textContent = 'Could not load outreach prospects.';
    return false;
  }
}

window.addEventListener('outreach:attention', async event => {
  const { type, id } = event.detail;
  if (!dialog.open) dialog.showModal();
  if (!await load() || !dialog.open) return;
  if (type === 'chrome-mail') {
    webmailStatus.scrollIntoView({ block: 'nearest' });
    return;
  }
  if (type === 'mail') {
    try {
      await request('/webmail/open', 'POST', {});
      if (dialog.open) await load();
      window.dispatchEvent(new CustomEvent('business-os:refresh'));
    } catch (error) {
      if (dialog.open) webmailStatus.textContent = error.message;
    }
    return;
  }
  const item = items.find(prospect => prospect.id === id);
  if (!item) return;
  openForm(item);
  const verification = type === 'verification';
  if (verification && item.verification?.requestedUrl) fields.liveUrl.value = item.verification.requestedUrl;
  try {
    await request('/' + item.id + '/focus', 'POST', { verification });
  } catch {
    if (editing?.id !== item.id || !dialog.open) return;
    if (verification) status.textContent = 'Вкладка закрыта. Нажмите «Проверить URL публикации в Chrome», чтобы открыть её снова.';
    else if (['captcha', 'login'].includes(item.browser?.state)) browserResult.textContent = 'Вкладка закрыта. Нажмите «Открыть и заполнить в Chrome».';
    else browserResult.textContent = 'Исходная вкладка закрыта. Проверьте ответ площадки или почту по этой заявке.';
  }
});

get('#open-outreach').onclick = () => {
  dialog.showModal();
  void load();
};
get('#close-outreach').onclick = () => dialog.close();
get('#new-outreach').onclick = () => openForm();
get('#outreach-back').onclick = showList;
stageFilter.onchange = renderList;

discoveryForm.onsubmit = async event => {
  event.preventDefault();
  const { topic, targetPage, enabled, browserEnabled, monitorLinks, senderName, senderEmail, webmailProvider } = discoveryForm.elements;
  const button = event.submitter?.id;
  const run = button === 'run-outreach-discovery';
  const mailAction = button === 'outreach-webmail-open' ? 'open' : button === 'outreach-webmail-check' ? 'check' : '';
  const buttons = [...discoveryForm.querySelectorAll('button')];
  buttons.forEach(button => { button.disabled = true; });
  discoveryResult.textContent = run ? 'Ищу площадки…' : mailAction ? 'Подключаюсь к почте в Chrome…' : '';
  try {
    await request('/discovery', 'PUT', {
      topic: topic.value, targetPage: targetPage.value, enabled: enabled.checked,
      browserEnabled: browserEnabled.checked,
      monitorLinks: monitorLinks.checked,
      webmailProvider: webmailProvider.value,
      browserSender: { name: senderName.value, email: senderEmail.value },
    });
    if (run) await request('/discovery/run', 'POST');
    if (mailAction) await request('/webmail/' + mailAction, 'POST', {});
    await load();
    if (!run) discoveryResult.textContent = mailAction ? '' : 'Настройки сохранены.';
  } catch (error) {
    discoveryResult.textContent = error.message;
  } finally {
    buttons.forEach(button => { button.disabled = false; });
  }
};

setInterval(async () => {
  if (!dialog.open || listView.hidden) return;
  try {
    const data = await request('');
    if (!dialog.open || listView.hidden) return;
    items = data.items;
    renderList();
    renderQueueStatus(data);
  } catch {
    queueStatus.textContent = 'Не удалось обновить состояние очереди Chrome.';
  }
}, 5000);

form.onsubmit = async event => {
  event.preventDefault();
  status.textContent = 'Saving…';
  const payload = Object.fromEntries(new FormData(form));
  delete payload.browserName;
  delete payload.browserEmail;
  if (editing) payload.version = editing.version;
  try {
    const saved = editing
      ? await request('/' + editing.id, 'PUT', payload)
      : await request('', 'POST', payload);
    items = editing ? items.map(item => item.id === saved.id ? saved : item) : [saved, ...items];
    openForm(saved);
    status.textContent = 'Saved.';
  } catch (error) {
    status.textContent = error.message;
  }
};

pitchButton.onclick = async () => {
  if (!editing) return;
  status.textContent = 'Generating pitch…';
  try {
    const { pitch } = await request('/' + editing.id + '/pitch', 'POST');
    pitchText.value = pitch;
    pitchBox.hidden = false;
    status.textContent = 'Pitch generated. Review and personalize before sending.';
  } catch (error) {
    status.textContent = error.message;
  }
};

taskButton.onclick = () => {
  if (!editing) return;
  const current = editing;
  dialog.close();
  document.dispatchEvent(new CustomEvent('outreach:task', { detail: current }));
};

deleteButton.onclick = async () => {
  if (!editing || !window.confirm('Delete prospect ' + editing.domain + '?')) return;
  try {
    await request('/' + editing.id, 'DELETE');
    items = items.filter(item => item.id !== editing.id);
    showList();
  } catch (error) {
    status.textContent = error.message;
  }
};
