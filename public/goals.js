const get = selector => document.querySelector(selector);
const dialog = get('#goals-dialog');
const form = get('#goal-form');
const status = get('#goals-status');
const list = get('#goals-list');
const addGoal = form.querySelector('[type="submit"]');
const number = new Intl.NumberFormat('en', { maximumFractionDigits: 4 });
const timestamp = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });
const calendar = new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit' });
const sources = {
  '': 'Manual', open_deals: 'CRM · Open deals', won_deals_30d: 'CRM · Deals won in 30 days',
  completed_tasks_30d: 'Tasks · Completed in 30 days', search_clicks_28d: 'Search Console · Clicks in the latest saved 28-day report',
};
let goals = [];

function sourceOptions(select, value = '') {
  select.replaceChildren(...Object.entries(sources).map(([key, label]) => new Option(label, key)));
  select.value = value;
}
sourceOptions(get('#goal-source'));

async function request(path = '', payload) {
  const response = await fetch('/api/goals' + path, payload && {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function render() {
  const today = calendar.format(new Date());
  list.replaceChildren();
  if (!goals.length) list.append(element('p', 'No goals yet.'));
  for (const goal of goals) {
    const section = element('section');
    section.append(element('h3', goal.title));
    const current = goal.observations.at(-1)?.value ?? goal.baseline;
    const ratio = (current - goal.baseline) / (goal.target - goal.baseline);
    const percentage = Math.max(0, Math.min(100, ratio * 100));
    const achieved = ratio >= 1;
    const state = achieved ? 'Achieved' : goal.due < today ? 'Overdue' : 'In progress';
    const measurement = value => number.format(value) + (goal.unit ? ' ' + goal.unit : '');
    section.append(element('p', state + ' · ' + measurement(current) + ' / ' + measurement(goal.target) + ' · Due ' + goal.due));
    const progress = element('progress');
    progress.max = 100;
    progress.value = percentage;
    progress.setAttribute('aria-label', 'Progress for ' + goal.title);
    section.append(progress, element('p', 'Baseline ' + measurement(goal.baseline) + ' · ' + number.format(percentage) + '% of target progress'));
    if (goal.source && !goal.observations.some(item => item.source === goal.source)) {
      section.append(element('p', goal.source === 'search_clicks_28d'
        ? 'Waiting for a saved 28-day Search Console report for the configured property.'
        : 'Waiting for the first scheduled measurement.'));
    }
    const sourceField = element('label', 'Measurement source');
    const select = element('select');
    sourceOptions(select, goal.source);
    sourceField.append(select);
    select.onchange = async () => {
      select.disabled = true;
      try {
        const updated = await request('/' + goal.id + '/source', { source: select.value });
        goals = goals.map(item => item.id === goal.id ? updated : item);
        render();
        status.textContent = 'Measurement source saved.';
      } catch (error) { select.value = goal.source ?? ''; status.textContent = error.message; }
      finally { select.disabled = false; }
    };
    section.append(sourceField);
    const input = element('form');
    input.className = 'goal-fields';
    const value = element('input');
    value.type = 'number';
    value.step = 'any';
    value.required = true;
    const valueLabel = element('label', 'Measured value');
    valueLabel.append(value);
    const note = element('input');
    note.maxLength = 500;
    const noteLabel = element('label', 'Note (optional)');
    noteLabel.append(note);
    const submit = element('button', 'Save measurement');
    submit.type = 'submit';
    input.append(valueLabel, noteLabel, submit);
    input.onsubmit = async event => {
      event.preventDefault();
      submit.disabled = true;
      try {
        const updated = await request('/' + goal.id + '/observations', { value: value.valueAsNumber, note: note.value });
        goals = goals.map(item => item.id === goal.id ? updated : item);
        render();
        status.textContent = 'Measurement saved.';
      } catch (error) { status.textContent = error.message; }
      finally { submit.disabled = false; }
    };
    section.append(input);
    if (goal.observations.length) {
      const details = element('details');
      const history = element('ol');
      for (const item of [...goal.observations].reverse()) {
        history.append(element('li', [timestamp.format(item.at), measurement(item.value), sources[item.source ?? ''], item.note].filter(Boolean).join(' · ')));
      }
      details.append(element('summary', 'Measurement history'), history);
      section.append(details);
    }
    list.append(section);
  }
}

const refreshGoals = get('#refresh-goals');
async function reloadGoals() {
  addGoal.disabled = true;
  refreshGoals.disabled = true;
  status.textContent = 'Loading goals…';
  try { goals = await request(); render(); status.textContent = ''; }
  catch (error) { status.textContent = error.message; }
  finally { addGoal.disabled = false; refreshGoals.disabled = false; }
}
get('#open-goals').onclick = () => { dialog.showModal(); if (!refreshGoals.disabled) void reloadGoals(); };
refreshGoals.onclick = reloadGoals;
get('#close-goals').onclick = () => dialog.close();
form.onsubmit = async event => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form));
  values.baseline = form.elements.baseline.valueAsNumber;
  values.target = form.elements.target.valueAsNumber;
  addGoal.disabled = true;
  try {
    goals = [...goals, await request('', values)];
    form.reset();
    render();
    status.textContent = 'Goal added.';
  } catch (error) { status.textContent = error.message; }
  finally { addGoal.disabled = false; }
};
