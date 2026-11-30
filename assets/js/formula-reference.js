import { L, esc } from './shell.js';

const workedExamples = {
  triangle_area_two_angles: [
    { he: 'חורף 2022, שאלה 5ג ו־5ד(1)', en: 'Winter 2022, question 5(c) and (d)(1)', url: 'https://files.geva.co.il/geva_website/uploads/2022/04/571_winter_january22_answers.pdf#page=14' },
    { he: 'חורף נבצרים 2022, שאלה 5ב', en: 'Winter 2022 make-up, question 5(b)', url: 'https://files.geva.co.il/geva_website/uploads/2022/04/571_winterNIVZARIM_february22_answers.pdf#page=12' },
  ],
};

function mathKey(value) {
  return value.toLowerCase().normalize('NFKC')
    .replace(/alpha|beta|gamma|theta|pi/g, name => ({alpha:'α', beta:'β', gamma:'γ', theta:'θ', pi:'π'})[name])
    .replace(/[\s·*^()]/g, '');
}

export function formulaReference(rows) {
  const heading = L({he:'טריגונומטריה ונוסחאות גיאומטריות', en:'Trigonometry and geometry formulas'});
  return `<details class="outline formula-reference"><summary>${esc(heading)} (${rows.length})</summary>
    <div class="reasons">${rows.map(row => {
      const search = [row.title.he, row.title.en, row.condition.he, row.condition.en, row.formula, row.equivalent || ''].join(' ').toLowerCase();
      const source = row.status === 'formulaSheet'
        ? L({he:'נוסחאון 5 יח״ל, עמ׳ 2', en:'5-unit formula sheet, p. 2'})
        : L({he:'תוכנית הלימודים', en:'Curriculum source'});
      return `<article class="formula-card" id="th-formula-${esc(row.id)}" data-text="${esc(search)}" data-math="${esc(mathKey([row.formula, row.equivalent || ''].join('|')))}">
        <h3>${esc(L(row.title))}</h3>
        ${[row.formula, row.equivalent].filter(Boolean).map(s => `<p><bdi dir="ltr">${esc(s)}</bdi></p>`).join('')}
        <p>${esc(L(row.condition))}</p><a href="${esc(row.source)}">${esc(source)}</a>
        ${workedExamples[row.id] ? `<details><summary>${esc(L({he:'דוגמאות מפתרונות הבגרות של עפר ילין', en:'Examples from Ofer Yellin’s worked exam solutions'}))}</summary><ul>${workedExamples[row.id].map(ex => `<li><a href="${esc(ex.url)}">${esc(L(ex))}</a></li>`).join('')}</ul></details>` : ''}
      </article>`;
    }).join('')}</div></details>`;
}

export function bindFormulaReference(app, focus) {
  const group = app.querySelector('.formula-reference');
  const cards = [...group.querySelectorAll('.formula-card')];
  if (cards.some(card => card.id === 'th-' + focus)) group.open = true;
  const search = app.querySelector('.search');
  let previousOpen = group.open;
  let filtering = false;
  search.addEventListener('input', () => {
    const query = search.value.trim().toLowerCase();
    if (!filtering) previousOpen = group.open;
    filtering = !!query;
    const math = mathKey(query);
    const theoremNumber = /^\d+[א-זa-g]?$/.test(query);
    for (const card of cards) {
      card.hidden = theoremNumber || (!!query && !(card.dataset.text.includes(query) || (math && card.dataset.math.includes(math))));
    }
    group.hidden = cards.every(card => card.hidden);
    group.open = filtering ? !group.hidden : previousOpen;
  });
}
