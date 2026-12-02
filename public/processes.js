const get = selector => document.querySelector(selector);
const dialog = get('#process-dialog');
const form = get('#process-form');
const fields = form.elements;
const overview = get('#process-overview');
const status = get('#process-status');
const stepList = get('#process-steps');
const addStep = get('#add-process-step');
let templates = [];
let runId;

const areas = {
  social: 'Social media', seo: 'SEO & marketing', research: 'Research & AI agents',
  strategy: 'Strategy & business plans', deals: 'Quote', contract: 'Contract', ops: 'Operations & improvements',
};
const states = { done: 'Completed', review: 'In review', revision: 'Needs changes', approved: 'Approved', scheduled: 'Scheduled', cancelled: 'Cancelled' };

async function request(path, data) {
  const response = await fetch('/api/' + path, data && {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function element(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function button(text, action) {
  const node = element('button', text);
  node.type = 'button';
  node.onclick = action;
  return node;
}

function displayRuns(tasks) {
  const target = get('#process-runs');
  target.replaceChildren();
  const groups = new Map();
  for (const task of tasks) {
    if (!task.process) continue;
    if (!groups.has(task.process.id)) groups.set(task.process.id, []);
    groups.get(task.process.id).push(task);
  }
  if (!groups.size) target.append(element('p', 'No processes yet.'));
  for (const tasks of [...groups.values()].reverse()) {
    tasks.sort((a, b) => a.process.step - b.process.step);
    const section = element('section');
    const completed = tasks.filter(task => task.status === 'done').length;
    section.append(element('h3', tasks[0].process.title));
    section.append(element('p', 'Steps completed: ' + completed + ' of ' + tasks.length));
    const list = element('ol');
    for (const task of tasks) {
      const waiting = task.status === 'scheduled' && task.process.dependsOn && task.process.releasedAt === undefined;
      const item = element('li');
      item.append(button(task.title + ' · ' + (waiting ? 'Waiting for previous step' : states[task.status]), () => {
        dialog.close();
        document.dispatchEvent(new CustomEvent('process:task', { detail: task }));
      }));
      list.append(item);
    }
    section.append(list);
    target.append(section);
  }
}

async function showOverview() {
  form.hidden = true;
  overview.hidden = false;
  get('#new-process').disabled = true;
  status.textContent = 'Loading processes…';
  try {
    const [data, tasks, { deals }] = await Promise.all([request('processes'), request('tasks'), request('deals')]);
    templates = data.templates;
    fields.template.replaceChildren(new Option('Custom process', ''), ...templates.map((template, index) => new Option(template.title, String(index))));
    fields.dealId.replaceChildren(new Option('No deal', ''), ...deals.map(deal => new Option(deal.title + ' · ' + deal.client, deal.id)));
    displayRuns(tasks);
    status.textContent = '';
    get('#new-process').disabled = false;
  } catch (error) { status.textContent = error.message; }
}

function updateControls() {
  const rows = [...stepList.children];
  addStep.disabled = rows.length >= 8;
  rows.forEach((row, index) => {
    row.querySelector('legend').textContent = 'Step ' + (index + 1);
    row.querySelector('[data-up]').disabled = index === 0;
    row.querySelector('[data-remove]').disabled = rows.length <= 2;
  });
}

function appendStep(step = { area: 'ops', title: '' }) {
  const row = element('fieldset');
  const title = element('input');
  title.maxLength = 160;
  title.required = true;
  title.value = step.title;
  const titleLabel = element('label', 'Step name');
  titleLabel.append(title);
  const area = element('select');
  area.append(...Object.entries(areas).map(([value, label]) => new Option(label, value)));
  area.value = step.documentKind === 'contract' ? 'contract' : step.area;
  const areaLabel = element('label', 'Area');
  areaLabel.append(area);
  const controls = element('div');
  controls.className = 'process-step-actions';
  const up = button('Move up', () => { stepList.insertBefore(row, row.previousElementSibling); updateControls(); });
  up.dataset.up = '';
  const remove = button('Remove', () => { row.remove(); updateControls(); });
  remove.dataset.remove = '';
  controls.append(up, remove);
  row.append(element('legend'), titleLabel, areaLabel, controls);
  stepList.append(row);
  updateControls();
}

function setTemplate() {
  const template = fields.template.value === '' ? undefined : templates[Number(fields.template.value)];
  fields.title.value = template?.title ?? '';
  stepList.replaceChildren();
  for (const step of template?.steps ?? [undefined, undefined]) appendStep(step);
}

get('#open-processes').onclick = () => { dialog.showModal(); void showOverview(); };
get('#close-processes').onclick = () => dialog.close();
get('#reload-processes').onclick = get('#back-processes').onclick = showOverview;
get('#new-process').onclick = () => {
  form.reset();
  runId = crypto.randomUUID();
  setTemplate();
  overview.hidden = true;
  form.hidden = false;
};
fields.template.onchange = setTemplate;
addStep.onclick = () => appendStep();
form.onsubmit = async event => {
  event.preventDefault();
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  status.textContent = '';
  try {
    const steps = [...stepList.children].map(row => {
      const area = row.querySelector('select').value;
      return { title: row.querySelector('input').value, area: area === 'contract' ? 'deals' : area, ...(area === 'contract' && { documentKind: 'contract' }) };
    });
    await request('processes', { runId, title: fields.title.value, due: fields.due.value ? new Date(fields.due.value).toISOString() : '', dealId: fields.dealId.value, steps });
    await Promise.all([showOverview(), window.bizRefreshTasks?.()]);
  } catch (error) {
    status.textContent = error.message;
  } finally { submit.disabled = false; }
};
