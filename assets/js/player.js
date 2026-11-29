// Solve a bagrut part right on the page, with LEANgame's own checker (geo.js), diagram (diagram.js)
// and messages (i18n.js), loaded from the LEANgame site. On GitHub Pages both sites share the origin
// vibe-mathing.github.io; locally, serve the LEANgame folder so ../website/ is next to ../bagrut/.
import { esc, L, rowClaim, playableReason } from './shell.js';
import { showDiagram } from './figures.js';

const BASE = location.hostname.endsWith('github.io')
  ? `${location.origin}/LEANgame/assets/js/`
  : new URL('../website/assets/js/', location.href).href;

let mods = null;
export async function leangame() {
  if (!mods) {
    mods = Promise.all(['geo.js', 'diagram.js', 'i18n.js', 'data.js', 'diagram-variables.js'].map((f) => import(BASE + f)))
      .then(([geo, diagram, i18n, data, variables]) => ({ geo, diagram, i18n, data, variables }));
  }
  return mods;
}

const W = {
  givens: { he: 'נתון', en: 'Given' },
  goal: { he: 'צריך להוכיח', en: 'To prove' },
  names: { he: 'סימונים', en: 'Names' },
  claim: { he: 'טענה', en: 'Claim' },
  reason: { he: 'נימוק', en: 'Reason' },
  refs: { he: 'שורות', en: 'Rows' },
  pick: { he: 'בחרו נימוק', en: 'Pick a reason' },
  endpoints: { he: 'שמות קצות הקטע, למשל AB', en: 'Segment endpoints, e.g. AB' },
  add: { he: 'שורה נוספת', en: 'Add a row' },
  check: { he: 'בדיקה', en: 'Check' },
  model: { he: 'הצגת הפתרון שלנו', en: 'Show our solution' },
  clear: { he: 'ניקוי', en: 'Clear' },
  solved: { he: 'פתרתם את הסעיף! כל השורות נכונות.', en: 'Solved! Every row is right.' },
  blocked: { he: 'הגעתם לטענה הנדרשת, אבל יש שורה שגויה לפניה.', en: 'You reached the goal, but a row before it is wrong.' },
  hint: { he: 'כתבו טענה (למשל ∢ABC = 40° או AB = AC), בחרו נימוק, ורשמו את מספרי השורות שהוא נשען עליהן.', en: 'Write a claim (say ∢ABC = 40° or AB = AC), pick a reason, and list the rows it relies on.' },
  loadErr: { he: 'הבודק של LEANgame לא נטען.', en: 'LEANgame\'s checker did not load.' },
};

function prepare(geo, data, record) {
  const p = geo.prepareProblem(JSON.parse(record.data), record.stage || 'L11');
  p.allowed = Object.keys(data.REASONS);
  return p;
}

// LEANgame's address: the full player and the teacher editor live there.
export const LEANGAME = location.hostname.endsWith('github.io')
  ? `${location.origin}/LEANgame/`
  : new URL('../website/', location.href).href;

// Play the part in LEANgame's own player: its "try it" draft (sessionStorage, same origin and tab).
export function playInLeangame(record) {
  sessionStorage.setItem('lg.tqDraft', JSON.stringify({ stage: record.stage || 'L11', problem: JSON.parse(record.data), back: location.href }));
  location.href = `${LEANGAME}#/tq/draft`;
}

// Open the part's words and drawing in LEANgame's teacher editor (staff only there): the editor
// restores its "new question" draft from localStorage.
export function openInEditor(record) {
  const src = JSON.parse(record.source || '{}');
  const draft = { key: 'new', id: null, baseUpdatedAt: null, step: 1, text: src.text || '', drawing: src.drawing || { pts: [], segs: [], circs: [] }, review: null, reviewFor: '', checked: {}, status: 'draft', at: Date.now() };
  localStorage.setItem('lg.authorDraft.new', JSON.stringify(draft));
  location.href = `${LEANGAME}#/author`;
}

export async function mountFigure(host, figure) {
  const [{ diagram }, { solveDrawing, drawingConfig, labelOffsets }] = await Promise.all([leangame(), import(BASE + 'qparse.js')]);
  const { drawing } = figure;
  const points = solveDrawing(drawing);
  showDiagram(host, diagram, {
    points, segments: drawing.segs.map(pair => pair.join('')), config: drawingConfig(drawing, points),
    labelOffset: labelOffsets(points, drawing.segs, drawing.circs), marks: [],
  }, figure.decor);
}

export async function mountPlayer(host, record, labels = {}, decor = {}) {
  let M;
  try { M = await leangame(); } catch (e) { host.innerHTML = `<p class="note">${esc(L(W.loadErr))}</p>`; return; }
  const { geo, diagram, i18n, data } = M;
  const p = prepare(geo, data, record);
  const R = data.REASONS;
  const model = JSON.parse(record.solution || '[]');
  const stages = [...new Set(Object.values(R).map((r) => r.stage))];
  const options = stages.map((s) => {
    const list = Object.entries(R).filter(([id, r]) => r.stage === s && playableReason(id, r));
    if (!list.length) return '';
    return `<optgroup label="${esc(s || 'בסיס')}">${list.map(([id, r]) =>
      `<option value="${esc(id)}" title="${esc(labels[id]?.name || L(r.name))}">${esc(labels[id]?.short || L(r.short))}</option>`
    ).join('')}</optgroup>`;
  }).join('');
  const msg = (m) => {
    if (!m) return '';
    const vars = { ...(m.vars || {}) };
    if (vars.rid && R[vars.rid]) vars.r = labels[vars.rid]?.name || L(R[vars.rid].name);
    return i18n.rich(i18n.t('err.' + m.key, vars));
  };
  const names = p.names ? Object.entries(p.names).map(([k, v]) => `${k} = ${v}`).join(', ') : '';

  host.innerHTML = `<div class="game">
    <div class="g-top">
      <div class="g-fig"></div>
      <div class="g-task">
        <div><b>${esc(L(W.givens))}</b> ${p.givens.map((g) => i18n.mathSpan(g.claim)).join(', ') || '—'}</div>
        <div><b>${esc(L(W.goal))}</b> ${i18n.mathSpan(p.goal)}</div>
        ${names ? `<div><b>${esc(L(W.names))}</b> ${i18n.mathSpan(names)}</div>` : ''}
        <p class="g-hint">${esc(L(W.hint))}</p>
      </div>
    </div>
    <div class="g-head"><span>#</span><span>${esc(L(W.claim))}</span><span>${esc(L(W.reason))}</span><span>${esc(L(W.refs))}</span><span></span></div>
    <div class="g-rows"></div>
    <div class="g-actions">
      <button class="btn-ghost" type="button" data-a="add">+ ${esc(L(W.add))}</button>
      <button class="btn-ghost play-btn" type="button" data-a="check">${esc(L(W.check))}</button>
      <button class="btn-ghost" type="button" data-a="model">${esc(L(W.model))}</button>
      <button class="btn-ghost" type="button" data-a="clear">${esc(L(W.clear))}</button>
    </div>
    <div class="g-result" aria-live="polite"></div>
  </div>`;
  const dg = showDiagram(host.querySelector('.g-fig'), diagram, p, decor);
  const variables = M.variables.mountDiagramVariables(host.querySelector('.g-top'), dg, p, {
    scope: location.hash + '/' + host.id,
    onChange() {
      for (const el of rowsEl.children) {
        const old = el.proofEntry, input = el.querySelector('[data-f="claim"]');
        if (old?.notation && input.value === old.notation) input.value = variables.display(old);
      }
      if (rowsEl.querySelector('.g-row[data-state="ok"], .g-row[data-state="bad"]')) check();
    },
  });
  let currentView = p;
  const rowsEl = host.querySelector('.g-rows');
  const result = host.querySelector('.g-result');

  const rowHTML = (n, r = {}) => `<div class="g-row" data-state="">
    <span class="g-n">${n}</span>
    <input class="g-claim" data-f="claim" dir="ltr" spellcheck="false" autocomplete="off" value="${esc(rowClaim(r))}" aria-label="${esc(L(W.claim))} ${n}">
    <select data-f="reason" aria-label="${esc(L(W.reason))} ${n}"><option value="">${esc(L(W.pick))}</option>${options}</select>
    <input class="g-cite" data-f="refs" dir="ltr" inputmode="numeric" value="${esc((r.refs || []).join(', '))}" aria-label="${esc(L(W.refs))} ${n}">
    <span class="g-status-wrap"><span class="g-status"></span></span>
    <div class="g-msg"></div></div>`;
  const setConstructionInput = (el) => {
    const segment = el.querySelector('[data-f="reason"]').value === 'cons_segment';
    el.querySelector('[data-f="claim"]').placeholder = segment ? L(W.endpoints) : '';
    el.querySelector('[data-f="refs"]').disabled = segment;
  };
  const setRows = (rows) => {
    rowsEl.innerHTML = rows.map((r, i) => rowHTML(i + 1, r.notation ? { ...r, text: variables.display(r) } : r)).join('');
    rowsEl.querySelectorAll('.g-row').forEach((el, i) => {
      el.querySelector('select').value = rows[i].reason || '';
      setConstructionInput(el);
    });
    currentView = p;
    dg.sync(p);
    variables.update(p);
    result.innerHTML = '';
  };
  const readRows = () => [...rowsEl.querySelectorAll('.g-row')].map((el) => {
    const text = el.querySelector('[data-f="claim"]').value;
    const reason = el.querySelector('[data-f="reason"]').value || null;
    if (reason === 'cons_segment') {
      const ends = text.trim().match(/^([A-Z])\s*([A-Z])$/i);
      return { text, reason, refs: [], cons: { kind: reason, args: ends ? ends.slice(1).map(x => x.toUpperCase()) : [], news: [] } };
    }
    const refs = el.querySelector('[data-f="refs"]').value.split(/[^0-9]+/).filter(Boolean).map(Number);
    return variables.proofRow({ text, reason, refs });
  });
  const check = () => {
    let rows = readRows();
    while (rows.length && !rows.at(-1).text.trim() && !rows.at(-1).reason) rows.pop();
    let view = geo.withConstructions(p, rows);
    const cited = M.variables.citeVariableGivens(view, rows);
    if (cited !== rows) {
      rows = cited;
      setRows(rows);
      view = geo.withConstructions(p, rows);
    }
    dg.sync(view);
    const res = geo.checkProof(view, rows);
    currentView = view;
    variables.update(view, res.results);
    rowsEl.querySelectorAll('.g-row').forEach((el, i) => {
      const r = res.results[i];
      el.proofEntry = rows[i];
      el.dataset.state = !r ? '' : r.ok ? 'ok' : 'bad';
      el.querySelector('.g-status').textContent = !r ? '' : r.ok ? '✓' : '✗';
      el.querySelector('.g-msg').innerHTML = r && !r.ok ? msg(r.msg) : '';
    });
    result.innerHTML = res.solvedAt >= 0 ? `<div class="g-solved"><b>${esc(L(W.solved))}</b></div>` : res.blocked ? `<p class="note">${esc(L(W.blocked))}</p>` : '';
  };
  setRows([{}, {}, {}]);
  rowsEl.addEventListener('input', (event) => {
    const row = event.target.closest('.g-row');
    const wasConstruction = row.querySelector('[data-f="refs"]').disabled;
    if (event.target.dataset.f === 'reason') setConstructionInput(row);
    if (wasConstruction || row.querySelector('[data-f="refs"]').disabled) {
      currentView = geo.withConstructions(p, readRows());
      dg.sync(currentView);
    }
    variables.update(currentView);
    for (const el of rowsEl.querySelectorAll('.g-row[data-state]:not([data-state=""])')) {
      el.dataset.state = '';
      el.querySelector('.g-status').textContent = '';
      el.querySelector('.g-msg').textContent = '';
    }
    result.textContent = '';
  });
  host.querySelector('[data-a="add"]').onclick = () => rowsEl.insertAdjacentHTML('beforeend', rowHTML(rowsEl.children.length + 1));
  host.querySelector('[data-a="check"]').onclick = check;
  host.querySelector('[data-a="model"]').onclick = () => { setRows(model); check(); };
  host.querySelector('[data-a="clear"]').onclick = () => setRows([{}, {}, {}]);
  host.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.g-row input')) { e.preventDefault(); check(); } });
}
