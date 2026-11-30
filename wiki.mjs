import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export const wikiCategories = {
  sop: 'SOP / Process',
  sales: 'Sales Playbook',
  marketing: 'Marketing Guide',
  meetings: 'Meeting Notes',
  policy: 'Company Policy',
  template: 'Templates',
};

export const wikiTemplates = [
  {
    key: 'client-onboarding',
    title: 'Client Onboarding SOP',
    category: 'sop',
    tags: ['onboarding', 'clients', 'delivery'],
    content: `# Client Onboarding Checklist\n\n## 1. Contract & Payment\n- [ ] Confirm signed contract in Business OS\n- [ ] Send deposit invoice and verify payment\n\n## 2. Kickoff\n- [ ] Send welcome email & intake form\n- [ ] Schedule 30-min kickoff call\n- [ ] Create recurring delivery tasks & assign deadlines\n\n## 3. First 7 Days\n- [ ] Share project roadmap and first milestone date\n- [ ] Confirm communication channel & weekly reporting day`,
  },
  {
    key: 'discovery-call',
    title: 'Sales Discovery Call Script',
    category: 'sales',
    tags: ['sales', 'discovery', 'qualification'],
    content: `# Discovery Call Framework (20 min)\n\n## 1. Context & Goal\n- What triggered you to look for a solution right now?\n- What does success look like in 90 days?\n\n## 2. Bottlenecks & Cost of Inaction\n- What is currently blocking growth or costing the most time?\n- What have you tried before?\n\n## 3. Budget, Timeline & Decision\n- When do you want to launch?\n- Who else is involved in approving the proposal?\n\n## 4. Next Step\n- Book proposal review call before hanging up and log deal in CRM.`,
  },
  {
    key: 'weekly-ceo-review',
    title: 'Weekly CEO Operations Review',
    category: 'meetings',
    tags: ['weekly', 'ceo', 'kpis'],
    content: `# Weekly Executive Review\n\n## Pipeline & Cash Flow\n- Review open deals stuck 7+ days in CRM\n- Check unpaid & overdue invoices in Finance\n- Verify net profit margin vs monthly target\n\n## Delivery & Marketing\n- Clear tasks in "Needs attention" queue\n- Approve next week's social & SEO drafts\n\n## Top 3 Priorities for Next Week\n1. \n2. \n3. `,
  },
];

export function wikiStore(folder) {
  const file = new URL('wiki.json', folder);
  const temporary = new URL('wiki.json.tmp', folder);
  let docs;
  try {
    docs = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(docs)) docs = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    docs = [];
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    docs = next;
  }

  return {
    list: () => [...docs].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (b.updatedAt || 0) - (a.updatedAt || 0)),
    find: id => docs.find(d => d.id === id),
    upsert(input, previous) {
      const title = typeof input?.title === 'string' ? input.title.trim() : '';
      const category = typeof input?.category === 'string' && Object.hasOwn(wikiCategories, input.category) ? input.category : 'sop';
      const content = typeof input?.content === 'string' ? input.content : '';
      const pinned = Boolean(input?.pinned ?? previous?.pinned ?? false);
      const rawTags = Array.isArray(input?.tags)
        ? input.tags
        : (typeof input?.tags === 'string' ? input.tags.split(',') : []);
      const tags = [...new Set(rawTags.map(t => String(t).trim().toLowerCase()).filter(Boolean))].slice(0, 12);

      if (!title || title.length > 160) throw new Error('Enter a document title (up to 160 chars)');
      if (content.length > 50000) throw new Error('Document content exceeds 50,000 characters');

      const now = Date.now();
      const doc = {
        id: previous?.id ?? randomUUID(),
        title,
        category,
        tags,
        content,
        pinned,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      save(previous ? docs.map(d => d.id === doc.id ? doc : d) : [doc, ...docs]);
      return doc;
    },
    remove(id) {
      const exists = docs.some(d => d.id === id);
      if (!exists) return false;
      save(docs.filter(d => d.id !== id));
      return true;
    },
  };
}
