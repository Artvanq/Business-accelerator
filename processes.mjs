import { randomUUID } from 'node:crypto';
import { contractSections, workflows } from './automation.mjs';
import { record } from './task-flow.mjs';

export const processTemplates = [
  { title: 'Content campaign', steps: [
    { area: 'research', title: 'Collect ideas and sources' },
    { area: 'strategy', title: 'Approve the campaign goal and audience' },
    { area: 'social', title: 'Prepare and approve the post' },
    { area: 'ops', title: 'Review campaign results' },
  ] },
  { title: 'From quote to contract', steps: [
    { area: 'ops', title: 'Clarify client requirements' },
    { area: 'deals', title: 'Prepare and approve the quote' },
    { area: 'deals', title: 'Prepare the contract and get it signed', documentKind: 'contract' },
  ] },
  { title: 'SEO content preparation', steps: [
    { area: 'research', title: 'Collect search queries and sources' },
    { area: 'seo', title: 'Prepare an SEO brief for the content' },
    { area: 'ops', title: 'Review the content against the brief' },
  ] },
];

export function createProcess(input, now, profile, deal) {
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title || title.length > 120 || !Array.isArray(input.steps) || input.steps.length < 2 || input.steps.length > 8) {
    throw new Error('Enter a process name and 2 to 8 steps');
  }
  const due = input.due ? Date.parse(input.due) : now;
  if (!Number.isFinite(due)) throw new Error('Enter a valid start time');
  const processId = input.runId ?? randomUUID();
  const tasks = [];
  const defaults = { social: { audience: profile?.audience }, seo: { url: profile?.website }, research: { context: profile?.summary },
    deals: { company: profile?.company, client: deal?.client, currency: deal?.currency } };
  for (const step of input.steps) {
    const label = typeof step?.title === 'string' ? step.title.trim() : '';
    if (!label || label.length > 160 || typeof step?.area !== 'string' || !Object.hasOwn(workflows, step.area)) {
      throw new Error('Each step must have a title and an area');
    }
    const { area } = step;
    const contract = area === 'deals' && step.documentKind === 'contract';
    const template = (contract ? contractSections : workflows[area].sections).join('\n\n');
    const previous = tasks.at(-1);
    const task = {
      id: randomUUID(), title: label, area, due, repeat: 0, status: 'scheduled', template, draft: template, inputs: defaults[area] ?? {},
      ...(deal && { dealId: deal.id }), ...(contract && { documentKind: 'contract' }),
      process: { id: processId, title, step: tasks.length + 1, total: input.steps.length, ...(previous && { dependsOn: previous.id, previousTitle: previous.title }) },
    };
    record(task, previous ? 'step_waiting' : 'scheduled', now);
    tasks.push(task);
  }
  return tasks;
}

export function releaseProcessSteps(tasks, now) {
  const byId = new Map(tasks.map(task => [task.id, task]));
  let changed = false;
  const next = tasks.map(task => {
    if (task.status !== 'scheduled' || !task.process?.dependsOn || task.process.releasedAt !== undefined) return task;
    const prior = byId.get(task.process.dependsOn);
    if (prior && !['done', 'cancelled'].includes(prior.status)) return task;
    const updated = { ...task };
    if (prior?.status === 'done') {
      updated.due = Math.max(now, task.due);
      updated.process = { ...task.process, releasedAt: now, handoff: prior.draft };
      record(updated, 'step_released', now, prior.title);
    } else {
      updated.status = 'cancelled';
      record(updated, 'cancelled', now, 'The previous step was cancelled or is missing');
    }
    changed = true;
    byId.set(updated.id, updated);
    return updated;
  });
  return changed ? next : tasks;
}
