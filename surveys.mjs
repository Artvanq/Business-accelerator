import { randomUUID } from 'node:crypto';
import { errorMapScript, fill, fmtDate, publicText } from './public-i18n.mjs';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

function esc(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || ('nps-' + randomUUID().slice(0, 6));
}

export function surveysStore(folder) {
  const file = new URL('surveys.json', folder);
  const temporary = new URL('surveys.json.tmp', folder);
  let state;
  try {
    state = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(state.surveys)) state.surveys = [];
    if (!Array.isArray(state.responses)) state.responses = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    state = { surveys: [], responses: [] };
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    state = next;
  }

  return {
    list: () => state.surveys,
    responses: () => state.responses.slice(0, 60),
    find: id => state.surveys.find(s => s.id === id),
    findBySlug: slug => state.surveys.find(s => s.slug === slug),
    create(input) {
      const title = typeof input?.title === 'string' ? input.title.trim() : '';
      const question = typeof input?.question === 'string' && input.question.trim()
        ? input.question.trim().slice(0, 300)
        : 'How likely are you to recommend us to a friend or colleague?';
      const slug = typeof input?.slug === 'string' && input.slug.trim() ? slugify(input.slug) : slugify(title);

      if (!title || title.length > 140) throw new Error('Enter survey title (up to 140 chars)');
      if (state.surveys.some(s => s.slug === slug)) throw new Error('A survey with this slug already exists');

      const survey = { id: randomUUID(), title, slug, question, responsesCount: 0, createdAt: Date.now() };
      save({ ...state, surveys: [survey, ...state.surveys] });
      return survey;
    },
    recordResponse(survey, input) {
      const score = Number(input?.score);
      if (!Number.isInteger(score) || score < 0 || score > 10) throw new Error('Score must be an integer between 0 and 10');
      const client = String(input?.client || 'Anonymous').trim().slice(0, 140) || 'Anonymous';
      const comment = String(input?.comment || '').trim().slice(0, 2000);
      const segment = score >= 9 ? 'promoter' : (score >= 7 ? 'passive' : 'detractor');
      const entry = {
        id: randomUUID(),
        surveyId: survey.id,
        surveyTitle: survey.title,
        client,
        score,
        segment,
        comment,
        at: Date.now(),
      };
      const surveys = state.surveys.map(s => s.id === survey.id ? { ...s, responsesCount: (s.responsesCount || 0) + 1 } : s);
      save({ surveys, responses: [entry, ...state.responses].slice(0, 300) });
      return entry;
    },
    remove(id) {
      if (!state.surveys.some(s => s.id === id)) return false;
      save({ ...state, surveys: state.surveys.filter(s => s.id !== id) });
      return true;
    },
    npsSummary() {
      const list = state.responses;
      const total = list.length;
      if (!total) return { total: 0, nps: 0, avgScore: 0, promoters: 0, passives: 0, detractors: 0 };
      const promoters = list.filter(r => r.score >= 9).length;
      const passives = list.filter(r => r.score >= 7 && r.score <= 8).length;
      const detractors = list.filter(r => r.score <= 6).length;
      const nps = Math.round(((promoters - detractors) / total) * 100);
      const avgScore = Math.round((list.reduce((s, r) => s + r.score, 0) / total) * 10) / 10;
      return { total, nps, avgScore, promoters, passives, detractors };
    },
  };
}

export function renderPublicSurveyHtml(survey, business = {}) {
  const brand = esc(business.company || 'Business OS');
  const buttons = Array.from({ length: 11 }, (_, n) =>
    `<button type="button" class="score-btn" data-score="${n}">${n}</button>`
  ).join('');
  const { lang, t: T } = publicText(business);
  const t = T.survey;
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(survey.title)} — ${brand}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #09121c; color: #e6f0f7; margin: 0; padding: 36px 16px; }
    .card { max-width: 580px; margin: 0 auto; background: #0f1c2b; border: 1px solid rgba(112,224,193,0.18); border-radius: 16px; padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,0.35); }
    small { color: #70e0c1; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 700; font-size: 11px; }
    h1 { margin: 6px 0 8px; font-size: 22px; }
    .scale { display: grid; grid-template-columns: repeat(11, 1fr); gap: 6px; margin: 18px 0 6px; }
    .score-btn { padding: 10px 0; border-radius: 8px; border: 1px solid rgba(112,224,193,0.22); background: #09121c; color: #fff; font-weight: 700; cursor: pointer; }
    .score-btn.active { background: #40c9b3; color: #041d1a; border-color: #70e0c1; }
    .labels { display: flex; justify-content: space-between; font-size: 11px; color: #8ea6bc; margin-bottom: 16px; }
    label { display: block; margin-bottom: 12px; font-size: 13px; color: #c7d7e6; font-weight: 600; }
    input, textarea { width: 100%; box-sizing: border-box; margin-top: 6px; padding: 10px 12px; border-radius: 10px; border: 1px solid rgba(112,224,193,0.2); background: #09121c; color: #fff; font-size: 14px; font-family: inherit; }
    button.submit { width: 100%; padding: 12px; border: 0; border-radius: 10px; background: #40c9b3; color: #041d1a; font-weight: 700; font-size: 15px; cursor: pointer; }
    .ok { padding: 18px; border-radius: 12px; background: rgba(87,214,160,0.14); border: 1px solid #57d6a0; color: #d1fae5; margin-top: 12px; }
    .err { color: #ff7085; font-size: 13px; margin-top: 8px; }
  </style>
</head>
<body>
  <main class="card">
    <small>${brand} · ${esc(t.pulse)}</small>
    <h1>${esc(survey.question === T.defaultQuestion ? t.question : survey.question)}</h1>
    <form id="nps-form">
      <div class="scale" id="scale">${buttons}</div>
      <div class="labels"><span>${esc(t.low)}</span><span>${esc(t.high)}</span></div>
      <input type="hidden" name="score" id="score-val" value="">
      <label>${esc(t.who)}<input name="client" maxlength="140" placeholder="${esc(t.whoPh)}"></label>
      <label>${esc(t.comment)}<textarea name="comment" rows="3" maxlength="2000"></textarea></label>
      <button type="submit" class="submit">${esc(t.submit)}</button>
      <p id="err" class="err"></p>
    </form>
    <div id="ok" class="ok" hidden>${esc(t.thanks)}</div>
  </main>
  <script>
    ${errorMapScript(T)}
    const scoreInput = document.getElementById('score-val');
    document.querySelectorAll('.score-btn').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.score-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        scoreInput.value = btn.dataset.score;
      };
    });
    const f = document.getElementById('nps-form');
    f.onsubmit = async e => {
      e.preventDefault();
      const err = document.getElementById('err');
      err.textContent = '';
      if (scoreInput.value === '') { err.textContent = ${JSON.stringify(t.pick)}; return; }
      try {
        const res = await fetch('/api/public/surveys/${esc(survey.slug)}/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            score: Number(scoreInput.value),
            client: f.elements.client.value,
            comment: f.elements.comment.value,
          }),
        });
        const out = await res.json();
        if (!res.ok) throw new Error(tErr(out.error) || ${JSON.stringify(t.failed)});
        f.hidden = true;
        document.getElementById('ok').hidden = false;
      } catch (ex) { err.textContent = ex.message; }
    };
  </script>
</body>
</html>`;
}
