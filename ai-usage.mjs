const day = 86_400_000;
const tokens = value => Number.isSafeInteger(value) && value >= 0;
const price = value => Number.isFinite(value) && value >= 0 && value <= 1_000_000;

export function validRequestLimit(value) {
  return value == null || (Number.isInteger(value) && value >= 1 && value <= 100_000);
}

export function requestBudget(tasks, limit, now = Date.now()) {
  const timestamps = [];
  for (const task of tasks) {
    for (const event of task.history ?? []) {
      const wasDispatched = event.type === 'ai_dispatched' || (event.usage && !event.requestId);
      if (wasDispatched && event.at > now - day && event.at <= now) timestamps.push(event.at);
    }
  }
  const used = timestamps.length;
  const maximum = validRequestLimit(limit) ? limit ?? null : null;
  const blocked = maximum !== null && used >= maximum;
  return {
    limit: maximum, used, nextAt: blocked ? timestamps.sort((a, b) => a - b)[used - maximum] + day : null,
  };
}

export function measureUsage(data, parameters, requestedModel) {
  const model = typeof data?.model === 'string' && /^[a-zA-Z0-9_.:-]{1,120}$/.test(data.model) ? data.model : requestedModel;
  const input = data?.usage?.input_tokens;
  const output = data?.usage?.output_tokens;
  const cached = data?.usage?.input_tokens_details?.cached_tokens ?? 0;
  const measured = tokens(input) && tokens(output) && tokens(cached) && cached <= input;
  const prices = parameters?.tokenPrices;
  const rate = prices && Object.hasOwn(prices, model) ? prices[model] :
    prices && Object.hasOwn(prices, requestedModel) ? prices[requestedModel] : undefined;
  const estimatedUsd = measured && price(rate?.input) && price(rate?.output) && (!cached || price(rate?.cachedInput))
    ? ((input - cached) * rate.input + (cached ? cached * rate.cachedInput : 0) + output * rate.output) / 1_000_000 : null;
  return { model, input: measured ? input : null, cached: measured ? cached : null, output: measured ? output : null, estimatedUsd };
}

export function usageReport(tasks, days, now = Date.now()) {
  if (![7, 30, 90].includes(days)) throw new Error('Choose a valid reporting period');
  const groups = new Map();
  for (const task of tasks) {
    for (const event of task.history ?? []) {
      if (!event.usage || event.at < now - days * day || event.at > now) continue;
      const usage = event.usage;
      if (!groups.has(usage.model)) groups.set(usage.model, {
        model: usage.model, requests: 0, failed: 0, measured: 0, priced: 0, input: 0, cached: 0, output: 0, estimatedUsd: 0,
      });
      const row = groups.get(usage.model);
      row.requests++;
      if (event.type === 'ai_failed') row.failed++;
      if (usage.input !== null) {
        row.measured++;
        row.input += usage.input;
        row.cached += usage.cached;
        row.output += usage.output;
      }
      if (usage.estimatedUsd !== null) {
        row.priced++;
        row.estimatedUsd += usage.estimatedUsd;
      }
    }
  }
  return [...groups.values()].map(row => ({
    ...row, estimatedUsd: row.priced ? row.estimatedUsd : null,
  })).sort((a, b) => b.requests - a.requests || a.model.localeCompare(b.model));
}
