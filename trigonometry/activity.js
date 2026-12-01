import { esc, L, md } from '../assets/js/shell.js';
import { reviewNote, writingNote } from '../topics/exam-2027.js';
import { answerIssue, numericUnit, partVerdicts } from './answers.js';
import { markPart, partSolved, nextLink } from '../assets/js/progress.js';
import { guidedHints, mountHints } from '../assets/js/hints.js';
import { mountSketch } from './sketch.js';

const w = (he, en) => L({ he, en });
const banks = new Map();
async function loadBank(file) {
  if (!/^[a-z0-9-]+$/.test(file)) throw new Error('Invalid activity collection');
  if (!banks.has(file)) banks.set(file, fetch(new URL(`./activities/${file}.json`, import.meta.url)).then(r => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  }).catch(error => { banks.delete(file); throw error; }));
  return banks.get(file);
}
function orderedOptions(options, key) {
  let seed = 2166136261;
  for (const c of key) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  const list = [...options];
  for (let i = list.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export async function restoreGuidedHistory(questions) {
  for (const q of questions.filter(q => q.activity && !q.sameAs)) {
    let draft;
    try { draft = JSON.parse(localStorage.getItem('bagrut.trig.' + q.id)); } catch { continue; }
    if (!Array.isArray(draft?.answers) || !Array.isArray(draft.checked) || !draft.checked.some(Boolean)) continue;
    const parts = (await loadBank(q.activity))[q.id].parts;
    parts.forEach((part,i) => {
      if (!partSolved(q.id,i) && draft.checked[i] && partVerdicts(part,draft.answers?.[i],draft.parameters?.[i]).every((ok,j) => ok || (part.parameter === 'counterexample' && part.steps[j].options && !draft.answers?.[i]?.[j]))) markPart(q.id,i,parts.length);
    });
  }
}

export async function renderActivity(app, q, questions, returnHref, route, nextHref) {
  const data = await loadBank(q.activity);
  const item = data[q.id];
  const target = item?.sameAs && questions.find(x => x.id === item.sameAs);
  const exercise = target ? (await loadBank(target.activity))[target.id] : item;
  if (!exercise?.parts?.length) throw new Error('Missing activity ' + q.id);
  if (location.hash !== route) return;
  const key = 'bagrut.trig.' + (target?.id || q.id);
  let draft;
  try { draft = JSON.parse(localStorage.getItem(key)); } catch { /* Storage is optional. */ }
  if (!draft || typeof draft !== 'object' || !Array.isArray(draft.answers) || !Array.isArray(draft.checked)) draft = { answers: [], checked: [] };
  draft.parameters ??= [];
  const save = () => { try { localStorage.setItem(key, JSON.stringify(draft)); } catch { /* Can play offline or privately. */ } };
  const title = L({ he: q.title, en: q.titleEn });
  document.title = `${title} · ${q.code} · ${q.year}`;
  const prose = value => md(L(value));
  const figures = [...new Map(exercise.parts.filter(p => p.figure).map(p => [p.figure.file, p.figure])).values()];
  const paper = new URL(q.sourceUrl, location.href);
  paper.hash = 'page=' + (Number(q.page) || 1);
  app.innerHTML = `<section class="section" data-trig-activity="${esc(q.id)}"><div class="wrap qpage">
    <p class="crumbs"><a href="${esc(returnHref)}">${w('טריגונומטריה בבגרות', 'Bagrut trigonometry')}</a> › <bdi>${esc(q.code)}</bdi></p>
    <label class="exercise-view" data-exercise-view hidden>${w('תצוגת תרגילים', 'Exercise view')} <select></select></label>
    <h1>${esc(title)}</h1><p class="source">${esc(q.year)} · ${w('שאלה', 'Question')} <bdi>${esc(q.number)}</bdi> ·
      <a href="${esc(paper.href)}" target="_blank" rel="noopener">${w('השאלון והשרטוט המקורי', 'Original exam and diagram')} · ${w('עמ׳', 'p.')} ${esc(q.page)}</a></p>
    ${reviewNote(q.id)}${writingNote(q.level,['plane','spatial'].includes(q.topic) ? ['trig'] : [])}
    <p class="lede" dir="auto">${prose(exercise.intro)}</p>
    <h2>${w('צריך למצוא או להוכיח', 'Find or prove')}</h2>
    <ol class="exam-goals">${exercise.parts.map((part,i) => `<li data-goal="${i}"><button type="button" data-jump="${i}"><bdi>${esc(part.label)}</bdi> <span class="goal-text">${prose(part.prompt)}</span></button><span class="goal-status"></span></li>`).join('')}</ol>
    ${figures.length ? `<figure class="exam-figures">${figures.map(fig => `<img class="trig-figure" src="${esc(new URL('./figures/' + encodeURIComponent(fig.file), import.meta.url).href)}" width="592" height="330" alt="${esc(L(fig.alt))}">`).join('')}</figure>` :
      `<details class="outline paper-figure"><summary>${w('הצגת עמוד השאלה מהשאלון','View the original exam page')}</summary>
      <a href="${esc(paper)}" target="_blank" rel="noopener">${w('פתיחה בשאלון המקורי','Open the original paper')} ↗</a></details>`}
    <details class="outline"><summary>${w('איך מזינים תשובה מספרית?', 'How do I enter a number?')}</summary>
      <p>${w('אפשר להקליד ביטוי מדויק, למשל', 'Enter an exact expression such as')} <bdi dir="ltr">3/4, π/3, sqrt(2)</bdi>.
      ${w('ברדיאנים משתמשים למשל ב־', 'For radians use')}<bdi dir="ltr">sin(pi/6)</bdi>.
      ${w('במעלות משתמשים ב־', 'For degrees use')}<bdi dir="ltr">sind(30), cosd(60), atand(1)</bdi>.</p></details>
    <p role="status" data-progress></p>
    <form class="exam-answers" novalidate>
    ${exercise.parts.map((part, p) => `<section data-part="${p}" aria-label="${esc(part.label)}"><bdi class="part-id">${esc(part.label)}</bdi>
      ${part.parameter ? '<label>' + (part.parameter === 'family' ? w('הערך שלכם ל־a (גדול מ־1)', 'Your a (greater than 1)') : w('בחרו x לדוגמה נגדית (רדיאנים)', 'Choose x for a counterexample (radians)')) +
        ' <input type="text" dir="ltr" data-parameter maxlength="180" value="' + esc(draft.parameters[p] ?? (part.parameter === 'family' ? '2' : '0')) + '"></label>' : ''}
      ${part.steps.map((step, s) => {
        const answer = draft.answers[p]?.[s] ?? '';
        const id = `trig-${p}-${s}`;
        const fields = step.sketch ? `<div data-sketch></div><input type="hidden" name="${id}" value="${esc(answer)}">` : step.options && !step.line ? orderedOptions(step.options, q.id + ':' + id).map(opt => `<label class="trig-option">
          <input type="radio" name="${id}" value="${esc(opt)}"${answer === opt ? ' checked' : ''}> <span dir="auto">${prose(opt)}</span></label>`).join('')
          : `<input class="trig-number" type="text" name="${id}" aria-labelledby="${id}-label" dir="ltr" autocomplete="off" maxlength="180" value="${esc(answer)}">
            ${step.line ? '<details><summary>'+w('בחירה מתוך דוגמאות','Choose from examples')+'</summary>'+orderedOptions(step.options,q.id+id).map(opt=>'<button type="button" data-line-option="'+esc(opt)+'"><bdi>'+esc(opt)+'</bdi></button>').join(' ')+'</details>' : ''}
            <small>${step.expression ? w('כתבו ביטוי באמצעות','Enter an expression using')+' <bdi>'+esc(step.expression.parameters.join(', '))+'</bdi>' : step.line ? w('כתבו נקודה ווקטור כיוון, למשל (x,y,z)+t(u,v,w).','Enter a point and direction as (x,y,z)+t(u,v,w).') : step.spatial === 'volumeBase' ? w('הזינו שתי נקודות לפי הסדר (x,y,z), (x,y,z).','Enter two points in order as (x,y,z), (x,y,z).')
              : ['apex','reflection'].includes(step.spatial) ? w('הזינו נקודה בצורת (x,y,z).','Enter a point as (x,y,z).')
              : Number.isInteger(step.min) ? w(`ערך מדויק או עיגול ל־${step.min} ספרות לפחות אחרי הנקודה`, `Exact value or at least ${step.min} decimal places`) : w('ערך מדויק. אפשר להזין שברים, π ושורשים.', 'Exact value. Fractions, π and square roots are accepted.')}</small>`;
        const method = step.expression ? w('בדיקת ביטויים אלגברית בדפדפן','Browser · algebraic expression check') : step.sketch ? w('בדיקת השרטוט בדפדפן','Browser · sketch check') : step.line ? w('בדיקת ישר בדפדפן','Browser · line check') : step.options ? w('בדיקת הבחירה בדפדפן', 'Browser · choice check')
          : Number.isInteger(step.min) ? w('בדיקה מספרית ועיגול בדפדפן', 'Browser · numeric and rounding check')
          : w('בדיקה מספרית בדפדפן', 'Browser · numeric check');
        return `<fieldset class="trig-step" data-step="${s}"><legend id="${id}-label" dir="auto">${prose(step.ask)}${part.parameter === 'counterexample' && step.options ? w(' (הרחבה לבחירה)', ' (optional extension)') : ''}</legend>${fields}${numericUnit(step) ? '<small class="answer-unit">' + esc(({deg:w('מעלות','Degrees'),rad:w('רדיאנים','Radians'),cm:w('ס״מ','cm')})[numericUnit(step)] || numericUnit(step)) + '</small> ' : ''}<small class="row-method">${method}</small><div data-feedback></div></fieldset>`;
      }).join('')}<p data-result role="status"></p><div class="part-hints" data-hints="${p}"></div></section>`).join('')}
    <button type="submit" class="btn-ghost">${w('בדיקת התשובות', 'Check answers')}</button></form>
    <details class="outline"><summary>${w('פתרון לדוגמה', 'Worked solution')}</summary>${exercise.parts.map(part => `<p dir="auto"><bdi>${esc(part.label)}</bdi> ${prose(part.solution)}</p>`).join('')}</details>
    ${nextLink(nextHref)}<a href="${esc(returnHref)}">${w('חזרה לשאלות הטריגונומטריה', 'Back to trigonometry questions')}</a></div></section>`;
  const forms = [...app.querySelectorAll('[data-part]')];
  const answers = app.querySelector('.exam-answers');
  function drawSketch(host) {
    const section = host.closest('[data-part]'), field = host.closest('[data-step]');
    const p = Number(section.dataset.part);
    host.replaceChildren();
    mountSketch(host, exercise.parts[p].steps[Number(field.dataset.step)].sketch,
      field.querySelector('input[type=hidden]'), w, draft.parameters[p]);
  }
  answers.querySelectorAll('[data-sketch]').forEach(drawSketch);
  answers.querySelectorAll('[data-line-option]').forEach(button => { button.onclick = () => {
    const field = button.closest('[data-step]').querySelector('input');
    field.value = button.dataset.lineOption;
    field.dispatchEvent(new Event('input',{bubbles:true}));
  }; });
  const paperPanel = app.querySelector('.paper-figure');
  if (paperPanel) paperPanel.ontoggle = () => {
    if (!paperPanel.open || paperPanel.querySelector('iframe')) return;
    const frame = document.createElement('iframe');
    frame.src = paper;
    frame.title = w('עמוד השאלה מהשאלון המקורי','Original exam page');
    paperPanel.append(frame);
  };
  app.querySelectorAll('[data-jump]').forEach(b => { b.onclick = () => forms[Number(b.dataset.jump)].querySelector('input')?.focus(); });
  app.querySelectorAll('[data-hints]').forEach(host => {
    const i = Number(host.dataset.hints);
    mountHints(host, guidedHints(exercise.parts[i], q.topic), target?.id || q.id, i);
  });
  function feedback(form, p) {
    const part = exercise.parts[p];
    const verdicts = partVerdicts(part,draft.answers[p],draft.parameters[p]);
    let good = 0, required = 0;
    [...form.querySelectorAll('[data-step]')].forEach((field, s) => {
      const answer = draft.answers[p]?.[s];
      const optionalBlank = part.parameter === 'counterexample' && part.steps[s].options && !answer;
      const ok = verdicts[s] || optionalBlank;
      if (!optionalBlank) { required++; if (ok) good++; }
      const checked = draft.checked[p];
      field.querySelector('[data-feedback]').innerHTML = !checked || optionalBlank ? '' : ok
        ? `✓ ${w('נכון', 'Correct')}${part.steps[s].reason ? ' · '+prose(part.steps[s].reason) : ''}`
        : ({ name:w('בדקו את שם הגודל לפני סימן השוויון.', 'Check the quantity named before the equals sign.'),
             unit:w('היחידה שכתבתם אינה מתאימה לגודל המבוקש.', 'The unit does not match the requested quantity.'),
             syntax:w('לא ניתן לקרוא את הביטוי. בדקו את הסימנים והסוגריים.', 'Check the notation and parentheses.'),
             expression:w('בדקו את הביטוי, את שמות המשתנים ואת תחום ההגדרה.', 'Check the expression, the parameter names and the domain.'),
             value:w('בדקו את הערך ואת דיוק העיגול המבוקש.', 'Check the value and the requested rounding precision.')
           }[answerIssue(part.steps[s],answer)] || w('בדקו שוב את התשובה לשלב הזה.', 'Check your answer to this step.'));
      field.dataset.verdict = !checked || optionalBlank ? '' : ok ? 'correct' : 'retry';
    });
    const complete = !!draft.checked[p] && good === required;
    if (complete && !partSolved(target?.id || q.id, p)) markPart(target?.id || q.id, p, forms.length);
    const goal = app.querySelector(`[data-goal="${p}"]`);
    const earned = partSolved(target?.id || q.id,p);
    goal.classList.toggle('is-proved',earned);
    goal.querySelector('.goal-status').textContent = earned ? '✓ ' + w('הושלם','Completed') : '';
    form.dataset.complete = String(complete);
    form.querySelector('[data-result]').textContent = !draft.checked[p] ? '' : complete
      ? w('✓ הסעיף הושלם', '✓ Part completed') : w(`${good} מתוך ${required} נכונים`, `${good} of ${required} correct`);
    const count = app.querySelectorAll('.exam-goals .is-proved').length;
    app.querySelector('[data-progress]').textContent = w(`הושלמו ${count} מתוך ${forms.length} סעיפים`, `${count} of ${forms.length} parts completed`);
  }
  function read(p) {
    const values = new FormData(answers);
    draft.answers[p] = exercise.parts[p].steps.map((_, s) => values.get(`trig-${p}-${s}`) ?? '');
  }
  answers.oninput = e => {
    const p = Number(e.target.closest('[data-part]').dataset.part);
    if (e.target.matches('[data-parameter]')) {
      draft.parameters[p] = e.target.value;
      const host = forms[p].querySelector('[data-sketch]');
      if (host) {
        host.parentElement.querySelector('input[type=hidden]').value = '';
        drawSketch(host);
      }
    }
    read(p); draft.checked[p] = false; save(); feedback(forms[p], p);
  };
  answers.onsubmit = e => {
    e.preventDefault();
    forms.forEach((form,p) => {
      read(p);
      draft.checked[p] = draft.answers[p].some(value => value.trim());
      feedback(form,p);
    });
    save();
  };
  forms.forEach(feedback);
}
