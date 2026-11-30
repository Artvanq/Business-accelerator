export const workflows = {
  social: {
    sections: ['Platform and audience', 'Key message', 'Post text', 'Call to action'],
    example: { platform: 'Telegram', audience: 'Returning customers', message: 'December bookings are open', action: 'Book a consultation', url: 'https://example.com/contact' },
    run({ title }, data) {
      const url = data.url ? new URL(data.url) : null;
      if (url && !['http:', 'https:'].includes(url.protocol)) throw new Error('Enter an HTTP or HTTPS link');
      if (url && data.platform) {
        url.searchParams.set('utm_source', data.platform.toLowerCase());
        url.searchParams.set('utm_medium', 'social');
        if (data.campaign) url.searchParams.set('utm_campaign', data.campaign);
      }
      return ['Post for ' + (data.platform || 'the selected platform'), data.audience && 'Audience: ' + data.audience,
        [title, data.message, data.action, url?.href].filter(Boolean).join('\n\n')];
    },
  },
  seo: {
    sections: ['Page and search query', 'What to check', 'Article topics and link sources', 'How to measure results'],
    example: { keyword: 'Office renovation', url: 'https://example.com/services' },
    run({ title }, data) {
      const topic = data.keyword || title;
      if (data.mode === 'article') {
        return [
          '# ' + title,
          'Primary keyword: ' + topic + (data.url ? '\nTarget URL: ' + data.url : ''),
          '## Introduction\nExplain why ' + topic + ' matters and what the reader will learn.',
          '## Key considerations\n- Cost, timeline, and common pitfalls\n- How to evaluate options objectively',
          '## Step-by-step guide\n1. Define goals and requirements.\n2. Compare approaches and benchmarks.\n3. Measure outcomes after implementation.',
          '## Frequently asked questions\n- What should you check before starting?\n- How long does it take to see results?',
          '## Next steps\nAdd a clear call to action linking to ' + (data.url || 'your landing page') + '.',
        ];
      }
      if (typeof data.auditFindings === 'string' && data.auditFindings.trim()) {
        return [title, data.url,
          data.auditFindings.trim().split('\n').map(action => '- [ ] ' + action).join('\n'),
          ({ ru: 'Повторите HTML-аудит обновлённой страницы и проверьте выбранные пункты.', uk: 'Повторіть HTML-аудит оновленої сторінки й перевірте вибрані пункти.',
            de: 'Führen Sie das HTML-Audit für die aktualisierte Seite erneut aus und prüfen Sie die ausgewählten Punkte.' })[data.lang]
            ?? 'Rerun the HTML audit on the updated page and verify the selected items.'];
      }
      return ['SEO plan: ' + topic, data.url,
        'Check the title, H1, indexing, canonical and internal links.',
        'Article topics:\n- ' + topic + ': cost and timelines\n- How to choose a provider: ' + topic,
        'Find link sources: ' + search(topic + ' industry directory association'),
        'Metrics: impressions, clicks, rankings and visits to the landing page.'];
    },
  },
  research: {
    sections: ['Question for search or AI agent', 'Sources', 'Facts and conclusions', 'What to verify manually'],
    example: { question: 'What solutions do competitors use?', context: 'Global market', domains: ['census.gov'] },
    run({ title }, data) {
      const question = data.question || title;
      const domains = Array.isArray(data.domains) ? data.domains.slice(0, 10) : [];
      if (data.mode === 'competitors') {
        const competitors = Array.isArray(data.competitors) ? data.competitors.filter(c => typeof c === 'string' && c.trim()).slice(0, 10) : [];
        return [
          'Competitor analysis: ' + title,
          data.context && 'Market context: ' + data.context,
          competitors.length ? 'Competitors:\n' + competitors.map(name => '- ' + name + ': ' + search(name + ' pricing reviews')).join('\n') : 'Add competitors array to generate search links.',
          'Compare for each competitor:\n- Positioning and target audience\n- Pricing tiers and packaging\n- Acquisition channels (SEO, social, ads, partnerships)\n- Key strengths and customer complaints',
          'Agent task: verify pricing and feature claims from primary websites and note dates.',
        ];
      }
      return ['Question: ' + question, data.context && 'Context: ' + data.context,
        'Search: ' + search(question), ...domains.map(domain => search(question + ' site:' + domain)),
        'Agent task: find primary sources and include dates and links. Note any discrepancies and data gaps.'];
    },
  },
  strategy: {
    sections: ['Goal and deadline', 'Baseline data', 'Action plan', 'Metrics and risks'],
    example: { mode: 'business_plan', metric: 'Monthly recurring revenue', baseline: 10000, target: 25000, horizon: '12 months' },
    run({ title }, data) {
      if (data.mode === 'business_plan') {
        return [
          'Business Plan: ' + title,
          data.horizon && 'Planning horizon: ' + data.horizon,
          '1. Executive summary\nCore value proposition, target market, and 12-month goal.',
          '2. Market & ideal customer profile\nCustomer pain points, market size, and positioning.',
          '3. Go-to-market & growth channels\nSEO, social media, outbound/partnerships, and conversion funnel.',
          '4. Revenue model & pricing\nOffer tiers, expected average deal value, and retention levers.',
          '5. Operational milestones\nQ1: Foundation · Q2: Acquisition scale · Q3: Optimization · Q4: Expansion.',
          '6. Risks & mitigations\nList top 3 assumptions to validate within 30 days.',
        ];
      }
      if (data.mode === 'swot') {
        const list = items => Array.isArray(items) && items.length ? items.map(i => '- ' + i).join('\n') : '- [add items]';
        return [
          'SWOT Analysis: ' + title,
          'Strengths\n' + list(data.strengths),
          'Weaknesses\n' + list(data.weaknesses),
          'Opportunities\n' + list(data.opportunities),
          'Threats\n' + list(data.threats),
          'Priority actions\n1. Leverage top strength on biggest opportunity.\n2. Mitigate top weakness before scaling.',
        ];
      }
      if (data.mode === 'financial_model') {
        const currency = typeof data.currency === 'string' && /^[A-Za-z]{3}$/.test(data.currency) ? data.currency.toUpperCase() : 'USD';
        const money = new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 0 });
        const price = Number(data.price);
        const variableCost = Number(data.variableCost ?? 0);
        const fixedMonthly = Number(data.fixedMonthly ?? 0);
        const units = Number(data.monthlyUnits ?? 0);
        const hasNumbers = Number.isFinite(price) && price > 0 && Number.isFinite(variableCost) && variableCost >= 0 && Number.isFinite(fixedMonthly) && fixedMonthly >= 0;
        const margin = hasNumbers ? price - variableCost : null;
        const breakEven = hasNumbers && margin > 0 ? Math.ceil(fixedMonthly / margin) : null;
        const monthlyRevenue = hasNumbers && Number.isFinite(units) && units > 0 ? price * units : null;
        const monthlyProfit = monthlyRevenue !== null ? monthlyRevenue - variableCost * units - fixedMonthly : null;
        return [
          'Financial Model: ' + title,
          hasNumbers && 'Unit price: ' + money.format(price) + ' · Variable cost: ' + money.format(variableCost) + ' · Contribution margin: ' + money.format(margin),
          hasNumbers && 'Fixed monthly costs: ' + money.format(fixedMonthly) + (breakEven !== null ? ' · Break-even: ' + breakEven + ' units/month' : ' · Margin must exceed 0 to break even'),
          monthlyRevenue !== null && 'Projected monthly (' + units + ' units): Revenue ' + money.format(monthlyRevenue) + ' · Net ' + money.format(monthlyProfit) + ' · Annualized net ' + money.format(monthlyProfit * 12),
          !hasNumbers && 'Provide price, variableCost, fixedMonthly, and monthlyUnits in inputs to calculate unit economics and break-even.',
          'Sensitivity checks: test -20% conversion, +20% acquisition cost, and 60-day cash buffer.',
        ];
      }
      const change = Number.isFinite(data.baseline) && Number.isFinite(data.target) ? data.target - data.baseline : null;
      return [title, data.horizon && 'Horizon: ' + data.horizon, data.metric && 'Metric: ' + data.metric,
        change !== null && 'Current value: ' + data.baseline + ' · Target: ' + data.target + ' · Difference: ' + change,
        '1. Confirm the baseline figures.\n2. Choose an initiative and assign an owner.\n3. Review progress against the target weekly.', 'Risks and assumptions:'];
    },
  },
  deals: {
    sections: ['Client and scope of work', 'Quantities, prices and quote total', 'Timeline and payment terms', 'Contract terms and open questions'],
    example: { client: 'Client name', currency: 'USD', items: [{ name: 'Consultation', quantity: 2, rate: 100 }], terms: 'Payment within 14 days' },
    run({ title }, data) {
      const currency = data.currency || 'USD';
      const money = new Intl.NumberFormat('en', { style: 'currency', currency });
      const scale = 10 ** money.resolvedOptions().maximumFractionDigits;
      const items = data.items ?? [];
      if (!Array.isArray(items) || items.length > 30) throw new Error('A quote can have up to 30 items');
      let total = 0;
      const lines = items.map(item => {
        if (!item?.name || !Number.isFinite(item.quantity) || !Number.isFinite(item.rate) || item.quantity <= 0 || item.rate < 0) {
          throw new Error('Each item must have a name, quantity and price');
        }
        const amount = Math.round(item.quantity * item.rate * scale);
        if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(total + amount)) throw new Error('The quote total is too large');
        total += amount;
        return item.name + ' × ' + item.quantity + ' = ' + money.format(amount / scale);
      });
      return ['Quote: ' + title, data.company && 'Contractor: ' + data.company, data.client && 'Client: ' + data.client, ...lines,
        lines.length ? 'Items total: ' + money.format(total / scale) : 'Add items to calculate the total.',
        data.terms && 'Terms: ' + data.terms, 'To agree: scope, timeline, acceptance and payment terms.'];
    },
  },
  ops: {
    sections: ['Problem', 'Proposed improvement', 'Owner and deadline', 'Expected result'],
    example: { issue: 'Leads pile up without a reply', owner: 'Manager', metric: 'First response time', target: 'Under 2 hours' },
    run({ title }, data) {
      return [title, data.issue && 'Problem: ' + data.issue, data.owner && 'Owner: ' + data.owner,
        data.metric && 'Metric: ' + data.metric, data.target && 'Target: ' + data.target,
        '1. Record the baseline metric.\n2. Make one change to the process.\n3. Compare the metric before and after.'];
    },
  },
};

function search(query) {
  return 'https://www.google.com/search?q=' + encodeURIComponent(query);
}

export function prepare(task) {
  const workflow = workflows[task.area];
  const draft = (task.documentKind === 'contract' ? contractDraft(task) : workflow.run(task, task.inputs)).filter(Boolean).join('\n\n');
  if (draft.length > 8000) throw new Error('The result exceeds 8,000 characters. Shorten the input data.');
  return draft;
}

export const contractSections = ['Parties', 'Subject of the contract', 'Scope and timeline', 'Price and payment terms', 'Acceptance and signatures'];

function contractDraft({ title, inputs }) {
  return [
    title,
    'Parties\nContractor: ' + (inputs.company || '[specify]') + '\nCustomer: ' + (inputs.client || '[specify]'),
    'Subject of the contract\n' + (inputs.scope || '[describe the work]'),
    'Scope and timeline\n' + (inputs.timeline || '[specify stages and deadlines]'),
    'Price and payment terms\n' + (inputs.terms || '[specify price and payment terms]'),
    'Acceptance and signatures\n' + (inputs.acceptance || '[agree on acceptance procedure and party details]'),
  ];
}
