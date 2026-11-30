export function record(task, type, at = Date.now(), note) {
  task.history = [...(task.history ?? []), { type, at, ...(note && { note }) }];
}

export function decision(task, action, note) {
  if (!['approve', 'revise', 'resubmit'].includes(action)) throw new Error('Unknown action');
  const allowed = { approve: ['review'], revise: ['review', 'approved'], resubmit: ['revision'] };
  if (!allowed[action].includes(task.status)) return false;
  if (action === 'revise' && !note) throw new Error('Specify what needs to be fixed');
  if (action === 'approve' && !task.draft.trim()) throw new Error('Add content before approving');
  task.status = { approve: 'approved', revise: 'revision', resubmit: 'review' }[action];
  record(task, task.status, Date.now(), note);
  return true;
}
