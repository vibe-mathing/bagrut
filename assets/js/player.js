// Solve a bagrut part right on the page, with LEANgame's own checker (geo.js), diagram (diagram.js)
// and messages (i18n.js), loaded from the LEANgame site. On GitHub Pages both sites share the origin
// vibe-mathing.github.io; locally, serve the LEANgame folder so ../website/ is next to ../bagrut/.
import { esc, L, rowMethodLabel, rowClaim, playableReason } from './shell.js';
import { showDiagram } from './figures.js';
import { citationNumbers, checkExamProof, examDrawing, examModel } from './exam-proof.js';
import { examLean } from './exam-lean.js';

const BASE = location.hostname.endsWith('github.io')
  ? `${location.origin}/LEANgame/assets/js/`
  : new URL('../website/assets/js/', location.href).href;

let mods = null;
export async function leangame() {
  if (!mods) {
    mods = Promise.all(['geo.js', 'diagram.js', 'i18n.js', 'data.js', 'diagram-variables.js', 'trig-substitution.js','sheet-formulas.js'].map((f) => import(BASE + f)))
      .then(([geo, diagram, i18n, data, variables, trig, sheet]) => ({ geo, diagram, i18n, data, variables, trig, sheet }));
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
  trigSteps: { he: 'איך נבדק היחס?', en: 'How was the ratio checked?' },
  trigEvidence: { he: 'בדקו שהזווית הישרה ידועה ושבחרתם את הצלעות המתאימות לזווית. להזנת ערך צריך לדעת גם את שני האורכים.', en: 'Check that the right angle is established and that the sides match your angle. A numerical value also needs both side lengths.' },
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
export function playInLeangame(record, bagrut, hints) {
  sessionStorage.setItem('lg.tqDraft', JSON.stringify({ stage: record.stage || 'L11', problem: JSON.parse(record.data), back: location.href, bagrut, hints }));
  const url = new URL(LEANGAME);
  if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && new URLSearchParams(location.search).has('localaccounts')) url.searchParams.set('localaccounts', '');
  url.hash = '/tq/draft';
  location.href = url.href;
}

// Open the part's words and drawing in LEANgame's teacher editor (staff only there): the editor
// restores its "new question" draft from localStorage.
export async function openInEditor(record) {
  const src = JSON.parse(record.source || '{}');
  const problem = JSON.parse(record.data);
  const { buildReview } = await import(BASE + 'qparse.js');
  const review = buildReview(src.drawing, src.text);
  Object.assign(review, {
    title: record.title, intro: problem.intro.he, text: src.text, stage: record.stage,
    goal: { claim: problem.goal }, additionalGoals: problem.additionalGoals, conclusion: problem.conclusion,
    axisLines: problem.axisLines, appliedPrice: problem.appliedPrice, pendingCollinear: problem.pendingCollinear, statedCircleMembers: true,
    names: problem.names, rounding: problem.rounding, mixedUnits: problem.mixedUnits,
  });
  const draft = { key: 'new', id: null, baseUpdatedAt: null, step: 2, text: src.text, drawing: src.drawing, review, reviewFor: JSON.stringify([src.text, src.drawing]), checked: {}, status: 'draft', at: Date.now() };
  localStorage.setItem('lg.authorDraft.new', JSON.stringify(draft));
  location.href = `${LEANGAME}#/author`;
}

async function openingDiagram(drawing) {
  const { solveDrawing, drawingConfig, labelOffsets } = await import(BASE + 'qparse.js');
  const points = solveDrawing(drawing);
  return {
    points, segments: drawing.segs.map(pair => pair.join('')), config: drawingConfig(drawing, points),
    labelOffset: labelOffsets(points, drawing.segs, drawing.circs), marks: [],
  };
}

export async function mountPlayer(host, question, labels, onProved) {
  let M;
  try { M = await leangame(); } catch (e) { host.innerHTML = `<p class="note">${esc(L(W.loadErr))}</p>`; return; }
  const { geo, diagram, i18n, data } = M;
  const problems = question.parts.map(part => prepare(geo, data, part.record));
  const sheetChoices = [...M.sheet.sheetByReason].filter(([, formula]) =>
    !question.level || formula.units.includes(Number(question.level)));
  const allowedFormulas = new Set(sheetChoices.map(([id]) => id));
  for (const problem of problems) {
    problem.allowed = problem.allowed.filter(id => !M.sheet.sheetByReason.has(id) || allowedFormulas.has(id));
  }
  const opening = question.figure?.drawing ? await openingDiagram(question.figure.drawing) : problems[0];
  if (!host.isConnected) return;
  const { shared, compatible } = examDrawing(opening, problems);
  const draftKey = 'bagrut.exam.' + question.id;
  let draft;
  try { draft = JSON.parse(localStorage.getItem(draftKey)); } catch { /* Storage is optional. */ }
  let focus = Number.isInteger(draft?.focus) && problems[draft.focus] ? draft.focus : 0;
  let p = problems[focus];
  const R = data.REASONS;
  const model = examModel(question.parts);
  const stages = [...new Set(Object.values(R).map((r) => r.stage))];
  const options = stages.map((s) => {
    const list = Object.entries(R).filter(([id, r]) => r.stage === s && playableReason(id, r) && !M.sheet.sheetByReason.has(id));
    if (!list.length) return '';
    return `<optgroup label="${esc(s || 'בסיס')}">${list.map(([id, r]) =>
      `<option value="${esc(id)}" title="${esc(labels[id]?.name || L(r.name))}">${r.listNumbers?.length ? esc(r.listNumbers.join(', ')+' · ') : ''}${esc(labels[id]?.short || L(r.short))}</option>`
    ).join('')}</optgroup>`;
  }).join('') + `<optgroup label="${esc(L({he:'נוסחאון · טריגונומטריה וגאומטריה',en:'Formula sheet · Trigonometry and geometry'}))}">${sheetChoices.map(([id,r])=>
    `<option value="${esc(id)}" title="${esc(r.formula)}">${esc(L(r.title))}</option>`).join('')}</optgroup>`;
  const msg = (m) => {
    if (!m) return '';
    const vars = { ...(m.vars || {}) };
    if (vars.rid && R[vars.rid]) vars.r = labels[vars.rid]?.name || L(R[vars.rid].name);
    return i18n.rich(i18n.t('err.' + m.key, vars));
  };
  host.innerHTML = `<div class="game">
    <div class="g-task"></div>
    <div class="g-head"><span>#</span><span>${esc(L(W.claim))}</span><span>${esc(L(W.reason))}</span><span>${esc(L(W.refs))}</span><span></span></div>
    <div class="g-rows"></div>
    <div class="exam-conclusions"></div>
    <div class="g-actions">
      <button class="btn-ghost" type="button" data-a="add">+ ${esc(L(W.add))}</button>
      <button class="btn-ghost play-btn" type="button" data-a="check">${esc(L(W.check))}</button>
      <button class="btn-ghost" type="button" data-a="model">${esc(L(W.model))}</button>
      <button class="btn-ghost" type="button" data-a="clear">${esc(L(W.clear))}</button>
    </div>
    <div class="g-result" aria-live="polite"></div>
  </div>`;
  const page = host.closest('.qpage');
  const figure = page.querySelector('#fig');
  const display = view => {
    if (!compatible[focus]) return { ...p, ...view, consSig: focus + '/' + view.consSig };
    return { ...p, ...view, ...shared, points: { ...shared.points, ...view.points },
      segments: [...new Set([...shared.segments, ...view.segments])],
      consSig: focus + '/' + view.consSig };
  };
  const dg = showDiagram(figure, diagram, display(p), question.figure?.decor);
  dg.el.setAttribute('aria-label', question.title || L({ he: 'שרטוט השאלה', en: 'Question diagram' }));
  const variables = M.variables.mountDiagramVariables(figure, dg, p, {
    scope: 'bagrut.exam.' + question.id,
    onChange() {
      for (const el of rowsEl.children) {
        const old = el.proofEntry, input = el.querySelector('[data-f="claim"]');
        if (old?.notation && input.value === old.notation) input.value = variables.display(old);
      }
      if (rowsEl.querySelector('.g-row:not([data-state=""])')) check();
    },
  });
  let currentView = p;
  const rowsEl = host.querySelector('.g-rows');
  const result = host.querySelector('.g-result');

  const rowHTML = (n, r = {}) => `<div class="g-row" data-state="">
    <button type="button" class="g-n" data-cite-row="${n}" disabled title="${esc(L({he:'ציטוט השורה',en:'Cite row'}))}">${n}</button>
    <input class="g-claim" data-f="claim" dir="ltr" spellcheck="false" autocomplete="off" value="${esc(rowClaim(r))}" aria-label="${esc(L(W.claim))} ${n}">
    <select data-f="reason" aria-label="${esc(L(W.reason))} ${n}"><option value="">${esc(L(W.pick))}</option>${options}</select>
    <input class="g-cite" data-f="refs" dir="ltr" value="${esc(r.refsText ?? (r.refs || []).join(', '))}" aria-label="${esc(L(W.refs))} ${n}">
    <span class="g-status-wrap"><span class="g-status"></span></span>
    <div class="g-msg"></div><small data-formula-example hidden dir="ltr"></small></div>`;
  const setConstructionInput = (el) => {
    const segment = el.querySelector('[data-f="reason"]').value === 'cons_segment';
    el.querySelector('[data-f="claim"]').placeholder = segment ? L(W.endpoints) : '';
    el.querySelector('[data-f="refs"]').disabled = segment;
    const example = M.sheet.sheetExample(el.querySelector('[data-f="reason"]').value,p);
    const hint = el.querySelector('[data-formula-example]');
    hint.hidden = !example;
    hint.textContent = example;
  };
  const setRows = (rows) => {
    rows = geo.restoreReasonRows(rows, [p, ...problems.filter(other => other && other !== p)]);
    rowsEl.innerHTML = rows.map((r, i) => rowHTML(i + 1, r.notation ? { ...r, text: variables.display(r) } : r)).join('');
    rowsEl.querySelectorAll('.g-row').forEach((el, i) => {
      el.lineName = rows[i].lineName;
      el.querySelector('select').value = rows[i].reason || '';
      setConstructionInput(el);
    });
    currentView = p;
    dg.sync(display(p));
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
    const refsText = el.querySelector('[data-f="refs"]').value;
    const refs = citationNumbers(refsText, rowsEl.children.length);
    const lineName = /^\s*[xy]\s*=/i.test(text) ? (el.lineName ??= geo.requestedLine(p)) : undefined;
    return variables.proofRow({ text, reason, refs, refsText, lineName });
  });
  let showingModel = false;
  let studentRows = [];
  let studentAnswers = [];
  const conclusions = [];
  if (problems.some(problem => problem.conclusion)) {
    const { mountConclusion } = await import(BASE + 'proof-conclusion.js');
    problems.forEach((problem, i) => {
      if (!problem.conclusion) return;
      const box = document.createElement('div');
      host.querySelector('.exam-conclusions').append(box);
      conclusions[i] = mountConclusion(box, problem.conclusion, () => { save(); check(); });
      conclusions[i].write(draft?.answers?.[i]);
    });
  }
  function save() {
    if (showingModel) return;
    const state = { rows: readRows(), focus, answers: conclusions.map(c => c?.read()) };
    try { localStorage.setItem(draftKey, JSON.stringify(state)); } catch { /* Keep the current proof in memory. */ }
  }
  function showCitations(el, refs = []) {
    el.querySelector('.g-reference-list')?.remove();
    if (!refs.length || refs.includes(0)) return;
    const group = document.createElement('span');
    group.className = 'g-reference-list';
    group.setAttribute('aria-label', L(W.refs));
    for (const n of refs) {
      const chip = document.createElement('bdi');
      chip.textContent = n;
      group.append(chip);
    }
    el.querySelector('.g-msg').append(group);
  }
  let editingRow;
  const updateCitationButtons = () => {
    [...rowsEl.children].forEach((el,i) => {
      el.querySelector('[data-cite-row]').disabled = !editingRow || !rowsEl.contains(editingRow) ||
        i >= Array.prototype.indexOf.call(rowsEl.children, editingRow) || el.dataset.scoped !== 'true' ||
        editingRow.querySelector('[data-f="refs"]').disabled;
    });
  };
  rowsEl.addEventListener('focusin', event => {
    if (!event.target.matches('[data-f]')) return;
    editingRow = event.target.closest('.g-row');
    updateCitationButtons();
  });
  rowsEl.addEventListener('click', event => {
    const button = event.target.closest('[data-cite-row]');
    if (!button || button.disabled || !editingRow) return;
    const input = editingRow.querySelector('[data-f="refs"]');
    const refs = new Set(citationNumbers(input.value, rowsEl.children.length).filter(Boolean));
    const n = Number(button.dataset.citeRow);
    if (refs.has(n)) refs.delete(n); else refs.add(n);
    input.value = [...refs].sort((a,b) => a-b).join(', ');
    input.focus();
    check();
  });
  const lean = examLean(geo, problems, host);
  const check = (explicit = false) => {
    let rows = readRows();
    while (rows.length && !rows.at(-1).text.trim() && !rows.at(-1).reason) rows.pop();
    let view = geo.withConstructions(p, rows);
    const cited = M.variables.citeVariableGivens(view, rows);
    if (cited !== rows) {
      rows = cited;
      setRows(rows);
      view = geo.withConstructions(p, rows);
    }
    dg.sync(display(view));
    const checkRows = () => checkExamProof(geo, problems, rows, focus, M.trig.findTrigSubstitution);
    let res = checkRows();
    rows.forEach((row, i) => {
      if (showingModel || res.results[i].ok || row.refs.length || (row.reason && row.reason !== 'equi_angles')) return;
      const claim = res.results[i].parsed?.claim;
      if (!claim) return;
      const a = geo.autoReason(view, res.results, claim, i);
      if (a?.reason !== 'equi_angles') return;
      Object.assign(row, a);
      rowsEl.children[i].querySelector('[data-f="reason"]').value = a.reason;
      rowsEl.children[i].querySelector('[data-f="refs"]').value = a.refs.join(', ');
      res = checkRows();
    });
    currentView = view;
    variables.update(Object.assign(Object.create(view), { consSig: focus + '/' + view.consSig }), res.results);
    rowsEl.querySelectorAll('.g-row').forEach((el, i) => {
      const r = res.results[i];
      el.proofEntry = rows[i];
      el.dataset.scoped = String(!!r?.ok);
      const feedback = el.querySelector('.g-msg');
      const status = el.querySelector('.g-status');
      if (r?.carriedFrom != null) {
        const label = question.parts[r.carriedFrom].label;
        el.dataset.state = 'other';
        status.textContent = '—';
        feedback.textContent = L({he:`התוצאה הוכחה בסעיף ${label} ואפשר לצטט אותה כאן.`, en:`This result was proved in part ${label} and can be cited here.`});
        return;
      }
      // Keep an earlier part's verified work readable in the combined table.
      // The worked solution displays all parts, including later ones.
      if (r && !r.ok) {
        const other = res.checks.findIndex((part, j) => (showingModel || j < focus) && part[i].ok);
        if (other >= 0) {
          const label = question.parts[other].label;
          el.dataset.state = 'other';
          status.textContent = '—';
          feedback.textContent = L({he:`השורה תקפה בסעיף ${label}.`, en:`This row is valid in part ${label}.`});
          showCitations(el, rows[i].refs);
          return;
        }
      }
      el.dataset.state = !r ? '' : r.ok ? 'ok' : 'bad';
      status.textContent = !r ? '' : r.ok ? '✓' : '✗';
      feedback.innerHTML = r && !r.ok ? msg(r.msg) : rowMethodLabel(r?.rounded ? 'rounded' : r?.numeric ? 'numeric' : '');
      if (r?.msg?.key === 'notGiven') {
        const label = question.parts[focus].label;
        feedback.textContent = L({he:`הטענה אינה נתון בסעיף ${label}.`, en:`This claim is not a given in part ${label}.`});
      }
      showCitations(el, rows[i]?.refs);
      if (r && !r.ok && rows[i]?.refs?.includes(0)) {
        feedback.textContent = L({he:'מספור לא תקין. הזינו מספרי שורות קודמות, למשל 1, 3–5.', en:'Invalid row numbers. Enter earlier rows, for example 1, 3–5.'});
      }
      const claim = r?.parsed?.claim;
      if (r?.msg?.key === 'noReason' && !rows[i].refs.length && claim?.type === 'eq' &&
          [claim.left, claim.right].some(t => t?.kind === 'trig') &&
          [claim.left, claim.right].some(t => t?.kind === 'num' || t?.kind === 'mono')) feedback.textContent = L(W.trigEvidence);
      if (r?.trigSteps) {
        const steps = r.trigSteps.map(s => `<li>${i18n.mathSpan(s.text)} · ${esc(labels[s.reason]?.short || L(R[s.reason].short))}</li>`).join('');
        feedback.insertAdjacentHTML('beforeend', `<details class="g-trig-steps"><summary>${esc(L(W.trigSteps))}</summary><ul>${steps}</ul></details>`);
      }
    });
    updateCitationButtons();
    const available = host.querySelector('.g-available');
    available.replaceChildren();
    res.results.forEach((r,i) => {
      if (!r.ok || r.rounded || !r.parsed?.claim) return;
      const link = document.createElement('button');
      link.dataset.row = String(i);
      link.type = 'button';
      link.textContent = (i+1) + ' · ' + rows[i].text;
      link.onclick = () => rowsEl.children[i].querySelector('[data-f="claim"]').focus();
      available.append(link);
    });
    if (showingModel) { lean.reset(); result.replaceChildren(); return; }
    save();
    void lean.check(rows, res, explicit === true, focus, (checked, states) => {
      updateCitationButtons();
      for (const link of available.children) link.hidden = !['local','verified'].includes(states[Number(link.dataset.row)]);
      const proved = checked.map((done,i) => conclusions[i] ? conclusions[i].check(done, done && geo.expressionWitness(problems[i],res.checks[i],rows)) && done : done);
      result.innerHTML = proved.every(Boolean) ? `<div class="g-solved"><b>${esc(L({he:'פתרתם את כל השאלה!',en:'You solved the whole question!'}))}</b></div>` : '';
      onProved(proved);
    });
  };
  function showFocus() {
    page.querySelectorAll('[data-focus]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.focus) === focus)));
    const lineName = geo.requestedLine(p);
    const names = Object.entries(p.names || {}).map(([k,v]) => k + ' = ' + v).join(', ');
    host.querySelector('.g-task').innerHTML = `<div><b>${esc(L(W.givens))} · ${esc(question.parts[focus].label)}</b> ${p.givens.map(g => i18n.mathSpan(g.claim)).join(', ') || '—'}</div>
      ${names ? `<div><b>${esc(L(W.names))}</b> ${i18n.mathSpan(names)}</div>` : ''}
      ${lineName ? '<div>' + esc(L({he:'ישר למשוואה',en:'Line for the equation'})) + ' <bdi>' + esc(lineName) + '</bdi></div>' : ''}
      ${p.appliedPrice ? '<button type="button" data-price>' + esc(L(p.appliedPrice.label)) + ' (₪)</button>' : ''}
      <details><summary>${esc(L({he:'נתונים ותוצאות זמינים לפי שורה',en:'Available facts by row'}))}</summary><div class="g-available"></div></details>`;
    const price = host.querySelector('[data-price]');
    if (price) price.onclick = () => {
      let el = [...rowsEl.children].find(el => !el.querySelector('[data-f="claim"]').value.trim());
      if (!el) { host.querySelector('[data-a="add"]').click(); el = rowsEl.lastElementChild; }
      const field = el.querySelector('[data-f="claim"]');
      field.value = L({he:'מחיר',en:'Price'}) + ': ';
      el.querySelector('select').value = 'algebra';
      field.dispatchEvent(new Event('input',{bubbles:true}));
      field.focus();
    };
  }
  page.querySelectorAll('[data-focus]').forEach(button => {
    button.onclick = () => {
      page.querySelector('.exam-workspace').open = true;
      focus = Number(button.dataset.focus);
      p = problems[focus];
      showFocus();
      check();
    };
    button.disabled = false;
  });
  showFocus();
  setRows(Array.isArray(draft?.rows) && draft.rows.length ? draft.rows : [{}, {}, {}]);
  check(!!draft?.rows?.some(row => geo.isCurriculumReason(row.reason)));
  rowsEl.addEventListener('input', (event) => {
    lean.reset();
    const row = event.target.closest('.g-row');
    if (event.target.dataset.f === 'claim') row.lineName = geo.requestedLine(p);
    const wasConstruction = row.querySelector('[data-f="refs"]').disabled;
    if (event.target.dataset.f === 'reason') setConstructionInput(row);
    if (wasConstruction || row.querySelector('[data-f="refs"]').disabled) {
      currentView = geo.withConstructions(p, readRows());
      dg.sync(display(currentView));
    }
    variables.update(currentView);
    for (const el of rowsEl.querySelectorAll('.g-row[data-state]:not([data-state=""])')) {
      if (el.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING) continue;
      el.dataset.state = '';
      el.dataset.scoped = 'false';
      el.querySelector('[data-cite-row]').disabled = true;
      el.querySelector('.g-status').textContent = '';
      el.querySelector('.g-msg').textContent = '';
    }
    showCitations(row, citationNumbers(row.querySelector('[data-f="refs"]').value,rowsEl.children.length));
    updateCitationButtons();
    host.querySelector('.g-available').replaceChildren();
    result.textContent = '';
    save();
  });
  host.querySelector('[data-a="add"]').onclick = () => rowsEl.insertAdjacentHTML('beforeend', rowHTML(rowsEl.children.length + 1));
  host.querySelector('[data-a="check"]').onclick = () => check(true);
  const modelButton = host.querySelector('[data-a="model"]');
  modelButton.onclick = () => {
    if (showingModel) {
      showingModel = false;
      modelButton.textContent = L(W.model);
      conclusions.forEach((c,i) => c.write(studentAnswers[i]));
      setRows(studentRows);
      check();
    } else {
      studentRows = readRows();
      studentAnswers = conclusions.map(c => c?.read());
      showingModel = true;
      conclusions.forEach(c => c.model());
      modelButton.textContent = L({ he: 'חזרה להוכחה שלי', en: 'Back to my proof' });
      setRows(model);
      check();
    }
  };
  host.querySelector('[data-a="clear"]').onclick = () => { showingModel = false; modelButton.textContent = L(W.model); conclusions.forEach(c => c.write()); setRows([{}, {}, {}]); check(); };
  host.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.g-row input')) { e.preventDefault(); check(true); } });
}
