// The bagrut site: levels → papers → questions, a question page with every part and its proof, and
// the list of theorems. Data comes from tools/build.mjs: data/index.json, data/q/<id>.json and
// data/theorems.json. Questions are in Hebrew (our own wording of the Ministry's papers).
import { L, esc, topbar, footer, lang, rowMethodLabel, rowClaim } from './shell.js';
import { partSolved, questionSolved, markPart, restoreProofHistory, nextLink, solvedBadge } from './progress.js';
import { proofHints, mountHints, mountExerciseView } from './hints.js';
import { examGuide, reviewNote, writingNote } from '../../topics/exam-2027.js';
import { formulaReference, bindFormulaReference } from './formula-reference.js';

const T = {
  eyebrow: { he: 'vibe-mathing · בגרות', en: 'vibe-mathing · bagrut' },
  title: { he: 'שאלות הבגרות במתמטיקה', en: 'Mathematics Bagrut questions' },
  topics: { he: 'שאלות לפי נושא', en: 'Questions by topic' },
  lede: {
    he: 'מצאו שאלות מבחינות 2017–2026 לפי נושא, רמת לימוד ומועד. אפשר לקרוא את השאלה בשאלון המקורי ולתרגל באתר שאלות גאומטריה וטריגונומטריה.',
    en: 'Find questions from the 2017–2026 exams by topic, study level and sitting. Read the original exam page or practise selected geometry and trigonometry questions online.',
  },
  levels: { he: 'מסלולי הבגרות לפי יחידות לימוד', en: 'Bagrut pathways by study level' },
  units: { he: '{n} יח"ל', en: '{n} units' },
  qs: { he: 'שאלות', en: 'questions' },
  parts: { he: 'סעיפים', en: 'parts' },
  thms: { he: 'משפטים', en: 'theorems' },
  thmsTitle: { he: 'כל המשפטים', en: 'All the theorems' },
  thmsLede: { he: 'חפשו לפי מספר ברשימת המורים, סעיף בנספח משרד החינוך או שם של משפט, זהות או נוסחה. ליד משפטי הגאומטריה מופיעות שאלות הבגרות שבהן השתמשו בהם.', en: 'Search by teacher-list number, Ministry appendix item or the name of a theorem, identity or formula. Geometry theorems link to the exam questions that use them.' },
  home: { he: 'בית', en: 'Home' },
  trig: { he: 'טריגונומטריה בבגרות', en: 'Bagrut trigonometry' },
  search: { he: 'חיפוש משפט…', en: 'Search theorems…' },
  usedIn: { he: 'מופיע ב-{n} שאלות', en: 'used in {n} questions' },
  notUsed: { he: 'עוד לא בשאלות', en: 'not used yet' },
  basic: { he: 'בסיס', en: 'Basics' },
  newCur: { he: 'תוכנית חדשה', en: 'new curriculum' },
  oldCur: { he: 'תוכנית קודמת', en: 'previous curriculum' },
  question: { he: 'שאלה', en: 'Question' },
  original: { he: 'השאלון המקורי באתר משרד החינוך, עמ\' {p}', en: 'The original paper on the Ministry\'s site, p. {p}' },
  key: { he: 'הצעת הפתרון של המשרד', en: 'The Ministry\'s answer key' },
  part: { he: 'סעיף', en: 'Part' },
  answer: { he: 'תשובה', en: 'Answer' },
  showAnswer: { he: 'הצגת התשובה', en: 'Show the answer' },
  solution: { he: 'הפתרון', en: 'The solution' },
  proof: { he: 'ההוכחה בטבלה', en: 'The proof as a table' },
  claim: { he: 'טענה', en: 'Claim' },
  reason: { he: 'נימוק', en: 'Reason' },
  refs: { he: 'שורות', en: 'Rows' },
  play: { he: 'פתרו בעצמכם', en: 'Solve it yourself' },
  inGame: { he: 'פתרון במשחק הרגיל', en: 'Solve in LEANgame' },
  inEditor: { he: 'בעורך השאלות', en: 'In the question editor' },
  editorTip: { he: 'פותח את המילים והשרטוט בעורך של LEANgame (למורים ולמנהלים)', en: 'Opens the words and the drawing in LEANgame\'s editor (teachers and admins)' },
  same: { he: 'השאלה הזאת זהה לשאלה בשאלון אחר באותו מועד:', en: 'This question is the same as one in another paper of the same sitting:' },
  notSolved: { he: 'עדיין בבנייה', en: 'Still being built' },
  gap: { he: 'חסר בעורך:', en: 'Missing in the editor:' },
  noData: { he: 'עוד אין כאן שאלות.', en: 'No questions here yet.' },
  loadErr: { he: 'הנתונים לא נטענו.', en: 'The data did not load.' },
  wording: {
    he: 'השאלות מנוסחות מחדש בידינו: אותם נתונים, מספרים וסעיפים, במילים שלנו. הנוסח המקורי והשרטוט המקורי נמצאים בשאלון של משרד החינוך, שהקישור אליו מופיע בכל שאלה.',
    en: 'We reworded the questions: the same data, numbers and parts, in our own words. The original wording and figure are in the Ministry\'s paper, linked from every question.',
  },
};
const fmt = (o, vars) => L(o).replace(/\{(\w+)\}/g, (_, k) => vars[k]);

const PAPER = {
  '035571': { level: 5, cur: 'new', he: 'שאלון ראשון' }, '035581': { level: 5, cur: 'old', he: 'שאלון ראשון' },
  '035471': { level: 4, cur: 'new', he: 'שאלון ראשון' }, '035481': { level: 4, cur: 'old', he: 'שאלון ראשון' },
  '035172': { level: 3, cur: 'new', he: 'שאלון ראשון' }, '035371': { level: 3, cur: 'new', he: 'שאלון שני' },
  '035182': { level: 3, cur: 'old', he: 'שאלון ראשון' }, '035381': { level: 3, cur: 'old', he: 'שאלון שני' },
};

let INDEX = null;
let THEOREMS = null, OTHER_REASONS = null;
const QCACHE = new Map();
async function get(p) {
  const r = await fetch('data/' + p, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${p}: ${r.status}`);
  return r.json();
}
const loadIndex = async () => {
  if (!INDEX) { INDEX = await get('index.json'); restoreProofHistory(INDEX.questions); }
  return INDEX;
};
const loadTheorems = async () => (THEOREMS ||= await get('theorems.json'));
async function loadQ(id) {
  if (!QCACHE.has(id)) QCACHE.set(id, await get(`q/${encodeURIComponent(id)}.json`));
  return QCACHE.get(id);
}

// Typeset $…$ with KaTeX (loaded with defer, so it may arrive after the first render).
function typeset(el) {
  const run = () => window.renderMathInElement(el, { delimiters: [{ left: '$', right: '$', display: false }], throwOnError: false, strict: 'ignore' });
  if (window.renderMathInElement) run(); else window.addEventListener('load', run, { once: true });
}
// A claim from the checker's notation, left to right.
const claimHTML = (s) => `<span class="mathx" dir="ltr">${esc(s).replace(/\*/g, '·')}</span>`;

const qLabel = (q) => `${q.sitting} ${q.year} · ${L(T.question)} ${q.number}`;
const qHref = (id) => `#/q/${encodeURIComponent(id)}`;
let refreshProgress = null;
const paperQuestions = (idx, code) => idx.questions.filter(q => q.code === code).sort((a, b) =>
  b.year - a.year || b.moed - a.moed || String(a.number).localeCompare(String(b.number), 'he', { numeric: true }));

function shell(active) {
  topbar(document.getElementById('topbar'), {
    root: './',
    nav: [
      { href: '#/', label: T.home, active: active === 'home' },
      { href: '#/topics', label: T.topics, active: active === 'topics' },
      ...[5, 4, 3].map((n) => ({ href: `#/level/${n}`, label: { he: `${n} יח"ל`, en: `${n} units` }, active: active === `level${n}` })),
      { href: '#/theorems', label: T.thmsTitle, active: active === 'theorems' },
      { href: '#/trigonometry', label: T.trig, active: active === 'trigonometry' },
    ],
    onChange: route,
  });
  footer(document.getElementById('footer'));
}

// ---------------------------------------------------------------- pages

async function pageHome(app) {
  shell('home');
  const idx = await loadIndex();
  const th = await loadTheorems();
  const full = idx.questions.filter((q) => !q.sameAs);
  const parts = full.reduce((s, q) => s + q.parts, 0);
  const byLevel = (n) => full.filter((q) => q.level === n);
  app.innerHTML = `
    <section class="hero"><div class="wrap">
      <p class="eyebrow">${esc(L(T.eyebrow))}</p>
      <h1>${esc(L(T.title))}</h1>
      <p class="lede">${esc(L(T.lede))}</p>
      <a class="catalog-primary" href="#/topics">${esc(L(T.topics))}</a>
      <div class="stats">
        <div class="stat"><b>${full.length}</b><span>${esc(L({ he: 'שאלות בטבלת הוכחה', en: 'proof-table questions' }))}</span></div>
        <div class="stat"><b>${parts}</b><span>${esc(L(T.parts))}</span></div>
        <div class="stat"><b>${new Set(th.map(r => r.number ?? r.id)).size}</b><span>${esc(L(T.thms))}</span></div>
      </div>
    </div></section>
    <section class="section"><div class="wrap">
      <div class="section-head"><h2>${esc(L(T.levels))}</h2></div>
      <div class="grid">
        ${[5, 4, 3].map((n) => `<a class="card big" href="#/level/${n}">
          <span class="badge stage">${esc(fmt(T.units, { n }))}</span>
          <h3 style="font-size:1.5rem;margin-top:10px">${esc(fmt(T.units, { n }))}</h3>
          <p>${byLevel(n).length} ${esc(L({he:'שאלות בארכיון הגאומטריה',en:'questions in the geometry archive'}))}</p></a>`).join('')}
        <a class="card big" href="#/trigonometry"><h3>${esc(L(T.trig))}</h3><p>${esc(L({he:'אתרו שאלות לפי רמה, שנה ונושא.',en:'Find questions by level, year and topic.'}))}</p></a>
        <a class="card big" href="#/theorems"><span class="badge k-thm">${esc(L(T.thms))}</span>
          <h3 style="font-size:1.5rem;margin-top:10px">${esc(L(T.thmsTitle))}</h3><p>${esc(L(T.thmsLede))}</p></a>
      </div>
      <p class="note">${esc(L(T.wording))}</p>
    </div></section>`;
}

async function pageLevel(app, n) {
  shell(`level${n}`);
  const idx = await loadIndex();
  const codes = Object.keys(PAPER).filter((c) => PAPER[c].level === n);
  const blocks = codes.map((c) => {
    const qs = paperQuestions(idx, c);
    if (!qs.length) return '';
    const cur = PAPER[c].cur === 'new' ? T.newCur : T.oldCur;
    return `<h2 class="group-title">${esc(c)} · ${esc(L({he:PAPER[c].he,en:PAPER[c].he === 'שאלון שני' ? 'Second paper' : 'First paper'}))} · ${esc(L(cur))}</h2>
      <div class="items">${qs.map((q) => `<a class="item qrow${questionSolved(q.sameAs || q.id) ? ' is-solved' : ''}" href="${qHref(q.id)}">
        <span class="qlabel">${esc(qLabel(q))}</span>
        <span class="qtitle">${esc(q.title || '')}</span>
        ${questionSolved(q.sameAs || q.id) ? solvedBadge() : ''}
        <span class="badge">${esc(q.type || '')}</span>
        ${q.sameAs ? `<span class="badge k-note">= ${esc(q.sameAs)}</span>` : q.solved ? '' : `<span class="badge k-note">${esc(L(T.notSolved))}</span>`}
      </a>`).join('')}</div>`;
  }).join('');
  app.innerHTML = `<section class="section"><div class="wrap">
    <p class="crumbs"><a href="#/">${esc(L(T.home))}</a></p>
    <h1>${esc(fmt(T.units, { n }))}</h1>
    <p><a class="catalog-primary" href="#/topics?level=${n}">${esc(L({he:'לשאלות בכל הנושאים',en:'Browse questions across all topics'}))}</a></p>
    ${examGuide(n)}
    <h2>${esc(L({he:'תרגול גאומטריה מבחינות עבר',en:'Geometry practice from past exams'}))}</h2>
    ${blocks || `<p class="empty">${esc(L(T.noData))}</p>`}
  </div></section>`;
  refreshProgress = () => pageLevel(app,n);
}

async function pageQuestion(app, id, params) {
  shell('');
  const idx = await loadIndex();
  const entry = idx.questions.find(item => item.id === id);
  const q = await loadQ(entry?.sameAs || id);
  const order = Object.keys(PAPER).filter(c => PAPER[c].level === q.level).flatMap(c => paperQuestions(idx, c));
  const seen = new Set(order.slice(0, order.findIndex(v => v.id === id) + 1).map(v => v.sameAs || v.id));
  const next = order.find(v => !seen.has(v.sameAs || v.id));
  const nextHref = params.has('trig')
    ? await (await import('../../trigonometry/page.js')).nextTrigHref(params.get('trig'), params)
    : next && qHref(next.id);
  const th = [...await loadTheorems(), ...(OTHER_REASONS ||= await get('proof-reasons.json'))];
  const theoremMap = new Map(th.map(t => [t.id, t]));
  const hints = (q.parts || []).map(p => p.record ? proofHints(p.record, theoremMap) : []);
  const labels = Object.fromEntries(th.map((x) => [x.id, {
    citable: !!(x.number || x.ministry), name: L({ he: x.name, en: x.nameEn }), short: L({ he: x.short, en: x.shortEn || x.nameEn }),
  }]));
  const selected = entry || q;
  document.title = `${qLabel(selected)} · ${selected.code} · בגרות`;
  if (q.sameAs) {
    app.innerHTML = `<section class="section"><div class="wrap"><h1>${esc(qLabel(q))}</h1>
      <p>${esc(L(T.same))} <a href="${qHref(q.sameAs)}">${esc(q.sameAs)}</a></p></div></section>`;
    return;
  }
  const pdf = q.pdf ? `<a href="${esc(q.pdf.url)}#page=${q.pdf.page || 1}" target="_blank" rel="noopener">${esc(fmt(T.original, { p: q.pdf.page || 1 }))} ↗</a>` : '';
  const key = q.answersPdf && q.hasKey !== false ? ` · <a href="${esc(q.answersPdf.url)}" target="_blank" rel="noopener">${esc(L(T.key))} ↗</a>` : '';
  app.innerHTML = `<section class="section"><div class="wrap qpage">
    <p class="crumbs"><a href="#/">${esc(L(T.home))}</a> › <a href="#/level/${q.level}">${esc(fmt(T.units, { n: q.level }))}</a> › ${esc(selected.code)}</p>
    <h1>${esc(qLabel(selected))}<span class="qsub">${esc(q.title || '')}</span></h1>
    <label class="exercise-view" data-exercise-view hidden>${esc(L({ he: 'תצוגת תרגילים', en: 'Exercise view' }))} <select></select></label>
    <span data-question-earned></span>
    ${nextLink(nextHref)}
    <div class="meta"><span class="badge">${esc(selected.code)}</span><span class="badge">${esc(L(PAPER[selected.code] && PAPER[selected.code].cur === 'new' ? T.newCur : T.oldCur))}</span><span class="badge k-thm">${esc(q.type || '')}</span></div>
    <p class="source">${entry?.sameAs ? `<a href="#/topics/${encodeURIComponent(entry.id)}">${esc(L({he:'השאלה בשאלון שנבחר',en:'Question in the selected paper'}))}</a> · ` : ''}${pdf}${key}</p>
    ${reviewNote(id) || reviewNote(q.id)}${writingNote(q.level,['geo'])}
    <div class="qtop">
      <div class="qintro"><p>${esc(q.intro || '')}</p>
        <h2>${esc(L({ he: 'מה מבקשים בכל סעיף', en: 'What to find or prove' }))}</h2>
        <ol class="exam-goals">${q.parts.map((part,i) => `<li data-goal="${i}"><button type="button" data-focus="${i}" aria-controls="exam-player" aria-pressed="${i === 0}" disabled>
          <bdi>${esc(part.label)}</bdi> <span class="goal-text">${esc(part.ask)}</span></button><span class="goal-status"></span>
          <div class="goal-actions">
            ${part.record ? `<button class="btn-ghost play-btn" type="button" data-lg="${i}" aria-label="${esc(L(T.inGame))} · ${esc(L(T.part))} ${esc(part.label)}">${esc(L(T.inGame))}</button>` : ''}
            <div class="part-hints" data-hints="${i}"></div>
          </div></li>`).join('')}</ol>
        <p class="exam-count" role="status"></p>
      </div>
      <div class="figure card" id="fig"></div>
    </div>
    <details class="aside exam-workspace"><summary>${esc(L({ he: 'פתרון כל הסעיפים בטבלה אחת', en: 'Solve all parts in one table' }))}</summary>
      <div class="player" id="exam-player"></div>
    </details>
    <details class="outline exam-solutions"><summary>${esc(L(T.solution))}</summary>
    <div class="parts">${(q.parts || []).map((p, i) => `<article class="part" id="part-${i}">
      <div class="part-head"><span class="part-id">${esc(p.label)}</span><h3>${esc(p.ask || '')}</h3></div>
      ${p.gap ? `<p class="note">${esc(L(T.gap))} ${esc(p.gap)}</p>` : ''}
      <details class="outline"><summary>${esc(L(T.showAnswer))}</summary><div class="ans">${esc(p.answer || '')}</div></details>
      <details class="outline"><summary>${esc(L(T.solution))}</summary>
        <div class="explain">${esc(p.explain || '')}</div>
        ${p.record ? `<h4>${esc(L(T.proof))}</h4>${proofTable(JSON.parse(p.record.solution), labels)}` : ''}
      </details>
      ${p.record ? `<div class="g-actions">
        <button class="btn-ghost" type="button" data-ed="${i}" title="${esc(L(T.editorTip))}">${esc(L(T.inEditor))} ↗</button></div>
        ` : ''}
    </article>`).join('')}</div></details>${nextLink(nextHref)}
  </div></section>`;
  typeset(app);
  const paintProgress = () => {
    app.querySelector('[data-question-earned]').innerHTML = questionSolved(q.id, q.parts.length) ? solvedBadge() : '';
    const goals = app.querySelectorAll('.exam-goals > li');
    let count = 0;
    goals.forEach((goal, i) => {
      const done = partSolved(q.id, i);
      goal.classList.toggle('is-proved', done);
      goal.querySelector('.goal-status').textContent = done ? '✓ ' + L({ he: 'הוכח', en: 'Proved' }) : '';
      if (done) count++;
    });
    app.querySelector('.exam-count').textContent = L({ he: `הוכחו ${count} מתוך ${goals.length}`, en: `${count} of ${goals.length} proved` });
  };
  paintProgress();
  app.querySelectorAll('[data-hints]').forEach(host => {
    const i = Number(host.dataset.hints);
    mountHints(host, hints[i], q.id, i);
  });
  refreshProgress = paintProgress;
  app.querySelectorAll('[data-lg]').forEach((b) => {
    b.onclick = async () => {
      const i = +b.dataset.lg;
      (await import('./player.js')).playInLeangame(q.parts[i].record, { id: q.id, part: i, total: q.parts.length, next: nextHref || '' }, hints[i]);
    };
  });
  app.querySelectorAll('[data-ed]').forEach((b) => {
    b.onclick = async () => (await import('./player.js')).openInEditor(q.parts[+b.dataset.ed].record);
  });
  const host = app.querySelector('#exam-player');
  const player = await import('./player.js');
  if (host.isConnected) await player.mountPlayer(host, q, labels, proved => {
    if (!host.isConnected) return;
    proved.forEach((done, i) => { if (done && !partSolved(q.id, i)) markPart(q.id, i, q.parts.length); });
    paintProgress();
  });
}

function proofTable(rows, labels) {
  return `<table class="proof"><thead><tr><th>#</th><th>${esc(L(T.claim))}</th><th>${esc(L(T.reason))}</th><th>${esc(L(T.refs))}</th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr><td class="n">${i + 1}</td><td>${claimHTML(rowClaim(r))}</td>
      <td>${labels[r.reason]?.citable ? `<a href="#/theorems/${esc(r.reason)}" title="${esc(labels[r.reason]?.name || r.reason)}">${esc(labels[r.reason]?.short || r.reason)}</a>` : esc(labels[r.reason]?.short || r.reason || '')} ${rowMethodLabel(r.method)}</td>
      <td class="n" dir="ltr">${(r.refs || []).join(', ')}</td></tr>`).join('')}
  </tbody></table>`;
}

async function pageTheorems(app, focus) {
  shell('theorems');
  const [th, idx, formulas] = await Promise.all([loadTheorems(), loadIndex(), get('trigonometry-theorems.json')]);
  const byId = Object.fromEntries(idx.questions.map((q) => [q.id, q]));
  app.innerHTML = `<section class="section"><div class="wrap">
    <p class="crumbs"><a href="#/">${esc(L(T.home))}</a></p>
    <h1>${esc(L(T.thmsTitle))}</h1><p class="lede">${esc(L(T.thmsLede))}</p>
    <p><a href="${location.hostname.endsWith('github.io')?'../LEANgame/':'../website/'}geometry/theorems.html?lang=${lang()}">${esc(L({he:'רשימת המשפטים בגיאומטריה ל־5 יח״ל',en:'Five-unit geometry theorem list'}))}</a></p>
    <div class="toolbar"><input class="search" type="search" placeholder="${esc(L(T.search))}" aria-label="${esc(L(T.search))}"></div>
    ${formulaReference(formulas)}
    <div class="reasons">${th.map((x) => {
        const name = L({ he: x.name, en: x.nameEn });
        const statement = L({ he: x.statement, en: x.statementEn });
        const source = x.ministry && {he: 'נספח 3, סעיף ' + x.ministry.section, en: 'Appendix 3, item ' + x.ministry.section};
        const search = [x.name, x.short, x.statement, x.nameEn, x.shortEn, x.statementEn, source?.he, source?.en, ...(x.aliases || [])].join(' ').toLowerCase().replaceAll(',', '');
        const label = x.number ? String(x.number) + (lang() === 'en' && x.part ? String.fromCharCode(97 + 'אבגדהוז'.indexOf(x.part)) : x.part) : L(source);
        return `<div class="reason" id="th-${esc(x.id)}" ${x.number ? `data-number="${x.number}" data-part="${esc(x.part)}"` : ''} data-text="${esc(search)}">
        <div class="top"><span class="name"><bdi>${esc(label)}</bdi> · ${esc(name)}</span>
          <span class="count">${x.used.length ? esc(fmt(T.usedIn, { n: x.used.length })) : esc(L(T.notUsed))}</span></div>
        ${statement.replace(/\.$/, '') === name ? '' : `<p class="st">${esc(statement)}</p>`}
        ${source ? `<a href="${esc(x.ministry.url)}">${esc(L({he:'משרד החינוך',en:'Ministry curriculum'}))} · ${esc(L(source))}</a>` : ''}
        ${x.used.length ? `<details class="outline"><summary>${esc(fmt(T.usedIn, { n: x.used.length }))}</summary><div class="used">${x.used.map((id) => `<a href="${qHref(id)}">${esc(byId[id] ? `${byId[id].code} · ${qLabel(byId[id])}` : id)}</a>`).join('')}</div></details>` : ''}
      </div>`;
      }).join('')}</div>
  </div></section>`;
  typeset(app);
  bindFormulaReference(app, focus);
  const input = app.querySelector('.search');
  input.oninput = () => {
    const v = input.value.trim().toLowerCase().replaceAll(',', '');
    const number = /^(?:משפט\s*|theorem\s*)?(\d+)([א-זa-g]?)$/i.exec(v);
    const part = number?.[2]?.replace(/[a-g]/, ch => 'אבגדהוז'[ch.charCodeAt(0) - 97]);
    app.querySelectorAll('.reason').forEach(el => {
      el.hidden = number
        ? el.dataset.number !== number[1] || (!!part && el.dataset.part !== part)
        : !el.dataset.text.includes(v);
    });
  };
  if (focus) {
    const el = document.getElementById(`th-${focus}`);
    if (el) { el.classList.add('hit'); el.scrollIntoView({ block: 'center' }); }
  }
}

// ---------------------------------------------------------------- router

async function route() {
  refreshProgress = null;
  const app = document.getElementById('app');
  const [a, b] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  document.title = lang() === 'he' ? 'vibe-mathing · בגרות' : 'vibe-mathing · bagrut';
  try {
    if (a === 'level' && b) await pageLevel(app, +b);
    else if (a === 'q' && b) {
      const [path, query] = location.hash.slice(4).split('?');
      await pageQuestion(app, decodeURIComponent(path), new URLSearchParams(query));
    }
    else if (a === 'theorems') await pageTheorems(app, b);
    else if (a.split('?')[0] === 'topics') {
      shell('topics');
      const hash = location.hash;
      const { renderTopics } = await import('../../topics/page.js');
      if (hash === location.hash) await renderTopics(app);
    }
    else if (a.split('?')[0] === 'trigonometry') {
      shell('trigonometry');
      await loadIndex();
      await (await import('../../trigonometry/page.js')).renderTrigonometry(app);
      if (!location.hash.split('?')[0].slice('#/trigonometry'.length)) refreshProgress = route;
    }
    else await pageHome(app);
  } catch (e) {
    console.error(e);
    app.innerHTML = `<section class="section"><div class="wrap"><p class="empty">${esc(L(T.loadErr))}</p></div></section>`;
  }
  if (app.querySelector('[data-exercise-view]')) void mountExerciseView().catch(console.error);
  if (!(a === 'theorems' && b)) window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
window.addEventListener('pageshow', e => { if (e.persisted) refreshProgress?.(); });
window.addEventListener('storage', e => { if (e.key?.startsWith('bagrut.solved.')) refreshProgress?.(); });
route();
