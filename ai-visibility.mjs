// AI visibility (GEO/AEO): how often the brand vs competitors is mentioned in AI answers to tracked prompts.
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const list = (v, max = 10) => String(v || '').split(/[,;\n]/).map(s => s.trim()).filter(Boolean).slice(0, max);
const domainOf = v => String(v || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Find the first index of any name/alias as a whole word (Unicode-aware), or -1. */
export function firstMention(answer, names) {
  let best = -1;
  for (const raw of names) {
    const name = raw.trim();
    if (name.length < 2) continue;
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRe(name)}(?=$|[^\\p{L}\\p{N}])`, 'iu');
    const m = re.exec(answer);
    if (m) {
      const at = m.index + m[1].length;
      if (best === -1 || at < best) best = at;
    }
  }
  return best;
}

/** Analyse one answer: who is mentioned, in which order, and whose domain is cited. */
export function analyseAnswer(answer, config) {
  const entities = [
    { key: 'brand', name: config.brand, names: [config.brand, ...config.aliases, config.domain].filter(Boolean), domain: config.domain },
    ...config.competitors.map(c => ({ key: c.name, name: c.name, names: [c.name, ...c.aliases, c.domain].filter(Boolean), domain: c.domain })),
  ];
  const lower = answer.toLowerCase();
  const found = entities.map(e => ({ ...e, at: firstMention(answer, e.names), cited: Boolean(e.domain && lower.includes(e.domain)) }));
  const ordered = found.filter(e => e.at >= 0).sort((a, b) => a.at - b.at);
  const result = {};
  for (const e of found) {
    const position = ordered.indexOf(e);
    result[e.key] = { mentioned: e.at >= 0, position: position >= 0 ? position + 1 : null, cited: e.cited };
  }
  return { brand: result.brand, competitors: Object.fromEntries(Object.entries(result).filter(([k]) => k !== 'brand')), mentionedCount: ordered.length };
}

export function aiVisibilityStore(folder) {
  const file = new URL('ai-visibility.json', folder);
  const temporary = new URL('ai-visibility.json.tmp', folder);
  let state = { config: { brand: '', aliases: [], domain: '', competitors: [], autoWeekly: false }, prompts: [], runs: [], lastAutoRun: 0 };
  try { state = { ...state, ...JSON.parse(readFileSync(file, 'utf8')) }; } catch (error) { if (error.code !== 'ENOENT') throw error; }
  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    state = next;
  }
  const latestByPrompt = () => {
    const map = new Map();
    for (const run of state.runs) {
      const prev = map.get(run.promptId);
      if (!prev || run.at > prev.at) map.set(run.promptId, run);
    }
    return map;
  };
  const api = {
    get: () => state,
    setConfig(input) {
      const brand = text(input?.brand, 120);
      if (!brand) throw new Error('Enter your brand name');
      const competitors = (Array.isArray(input?.competitors) ? input.competitors : []).slice(0, 15).map(c => ({
        name: text(c?.name, 120), aliases: list(c?.aliases), domain: domainOf(c?.domain),
      })).filter(c => c.name && c.name.toLowerCase() !== brand.toLowerCase());
      const config = { brand, aliases: list(input?.aliases), domain: domainOf(input?.domain), competitors, autoWeekly: Boolean(input?.autoWeekly) };
      // Re-analyse stored answers so metrics follow the new names immediately.
      const runs = state.runs.map(r => ({ ...r, ...analyseAnswer(r.answer, config) }));
      save({ ...state, config, runs });
      return config;
    },
    addPrompts(input) {
      const lines = (Array.isArray(input) ? input : String(input || '').split(/\r?\n/)).map(s => text(s, 500)).filter(Boolean).slice(0, 100);
      const existing = new Set(state.prompts.map(p => p.text.toLowerCase()));
      const added = [];
      for (const t of lines) {
        if (existing.has(t.toLowerCase())) continue;
        existing.add(t.toLowerCase());
        added.push({ id: randomUUID(), text: t, createdAt: Date.now() });
      }
      if (state.prompts.length + added.length > 200) throw new Error('Up to 200 prompts');
      save({ ...state, prompts: [...state.prompts, ...added] });
      return added.length;
    },
    removePrompt(id) {
      if (!state.prompts.some(p => p.id === id)) return false;
      save({ ...state, prompts: state.prompts.filter(p => p.id !== id), runs: state.runs.filter(r => r.promptId !== id) });
      return true;
    },
    recordRun(promptId, { answer, provider, model, at = Date.now() }) {
      const clean = String(answer || '').slice(0, 6000);
      const run = { id: randomUUID(), promptId, at, provider, model, answer: clean, ...analyseAnswer(clean, state.config) };
      const runs = [...state.runs, run];
      // keep the 20 most recent runs per prompt
      const counts = new Map();
      const kept = runs.sort((a, b) => b.at - a.at).filter(r => { const n = (counts.get(r.promptId) || 0) + 1; counts.set(r.promptId, n); return n <= 20; });
      save({ ...state, runs: kept });
      return run;
    },
    markAuto: at => save({ ...state, lastAutoRun: at }),
    /** Summary for the latest run of each prompt + weekly trend of brand visibility. */
    summary() {
      const latest = latestByPrompt();
      const runs = [...latest.values()];
      const entities = [{ key: 'brand', name: state.config.brand }, ...state.config.competitors.map(c => ({ key: c.name, name: c.name }))];
      const stat = key => {
        const per = runs.map(r => (key === 'brand' ? r.brand : r.competitors?.[key])).filter(Boolean);
        const mentioned = per.filter(x => x.mentioned);
        const positions = mentioned.map(x => x.position).filter(Boolean);
        return {
          mentions: mentioned.length,
          visibility: runs.length ? Math.round((mentioned.length / runs.length) * 100) : 0,
          avgPosition: positions.length ? Math.round((positions.reduce((s, p) => s + p, 0) / positions.length) * 10) / 10 : null,
          firstPlace: positions.filter(p => p === 1).length,
          cited: per.filter(x => x.cited).length,
        };
      };
      const table = entities.map(e => ({ ...e, ...stat(e.key) }));
      const totalMentions = table.reduce((s, e) => s + e.mentions, 0);
      for (const e of table) e.shareOfVoice = totalMentions ? Math.round((e.mentions / totalMentions) * 100) : 0;
      const prompts = state.prompts.map(p => {
        const r = latest.get(p.id);
        return { ...p, lastRun: r ? { at: r.at, provider: r.provider, model: r.model, brand: r.brand, competitors: r.competitors, answer: r.answer } : null };
      });
      const gaps = prompts.filter(p => p.lastRun && !p.lastRun.brand?.mentioned && Object.values(p.lastRun.competitors || {}).some(c => c.mentioned))
        .map(p => ({ id: p.id, text: p.text, competitors: Object.entries(p.lastRun.competitors).filter(([, c]) => c.mentioned).map(([n]) => n) }));
      // weekly trend: brand visibility over all runs grouped by ISO week start
      const weeks = new Map();
      for (const r of state.runs) {
        const d = new Date(r.at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
        const k = d.toISOString().slice(0, 10);
        const w = weeks.get(k) ?? { week: k, runs: 0, mentioned: 0 };
        w.runs += 1; if (r.brand?.mentioned) w.mentioned += 1;
        weeks.set(k, w);
      }
      const trend = [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week)).slice(-12).map(w => ({ ...w, visibility: Math.round((w.mentioned / w.runs) * 100) }));
      const lastRunAt = runs.reduce((m, r) => Math.max(m, r.at), 0) || null;
      return { config: state.config, table, prompts, gaps, trend, lastRunAt, promptsRun: runs.length };
    },
  };
  return api;
}

const LANG = { ru: 'Russian', uk: 'Ukrainian', en: 'English', de: 'German' };
export function aiVisibilityPrompt(prompt, { country = '', lang = '' } = {}) {
  const instructions = [
    'You are a helpful AI assistant answering a real user question, exactly as you would in a normal chat.',
    'When the question asks for providers, products, tools, services or websites, name specific companies/brands and, where natural, their websites — the way you normally would.',
    country ? `The user is located in ${country}.` : '',
    lang && LANG[lang] ? `Answer in ${LANG[lang]} unless the question is clearly in another language; then use the question's language.` : 'Answer in the language of the question.',
    'Keep the answer under 350 words.',
  ].filter(Boolean).join(' ');
  return { instructions, payload: prompt };
}

const SUGGEST = {
  ru: ['Какую компанию выбрать для «{k}»{c}?', 'Лучшие сервисы и компании: {k}{c}', 'Кого порекомендуешь для «{k}» и почему?'],
  uk: ['Яку компанію обрати для «{k}»{c}?', 'Найкращі сервіси та компанії: {k}{c}', 'Кого порадиш для «{k}» і чому?'],
  en: ['Which company should I choose for “{k}”{c}?', 'Best services and companies for {k}{c}', 'Who would you recommend for “{k}” and why?'],
  de: ['Welches Unternehmen sollte ich für „{k}“{c} wählen?', 'Die besten Anbieter für {k}{c}', 'Wen würdest du für „{k}“ empfehlen und warum?'],
};
export function suggestPrompts(keywords, { lang = 'ru', country = '' } = {}) {
  const tpl = SUGGEST[lang] ?? SUGGEST.ru;
  const where = country ? ` (${country})` : '';
  return [...keywords].sort((a, b) => (b.volume || b.gsc?.impressions || 0) - (a.volume || a.gsc?.impressions || 0)).slice(0, 8)
    .map((k, i) => tpl[i % tpl.length].replace('{k}', k.phrase).replace('{c}', where));
}
