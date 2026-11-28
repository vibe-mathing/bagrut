import { esc, L, lang } from '../assets/js/shell.js';

const w = (he, en) => L({ he, en });
const topics = {
  plane: ['טריגונומטריה במישור', 'Plane trigonometry'], spatial: ['טריגונומטריה במרחב', 'Spatial trigonometry'],
  functions: ['פונקציות טריגונומטריות', 'Trigonometric functions'], other: ['שימושים נוספים', 'Other applications'],
};
const sittings = {
  1: ['חורף', 'Winter'], 2: ['חורף נבצרים', 'Winter make-up'], 3: ['חורף מאוחר', 'Late winter'],
  6: ['קיץ', 'Summer'], 8: ['קיץ מועד ב', 'Summer B'], 9: ['קיץ מועד מיוחד', 'Special summer sitting'],
};
let inventory;

export async function renderTrigonometry(app) {
  inventory ||= fetch(new URL('./inventory.json', import.meta.url)).then(response => {
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  }).catch(error => { inventory = null; throw error; });
  const { papers, questions } = await inventory;
  if (location.hash.split('?')[0] !== '#/trigonometry') return;
  const levelLabel = n => w(`${n} יח״ל`, `${n} units`);
  const practice = (location.pathname.startsWith('/bagrut/') && !location.hostname.endsWith('github.io') ? '../website/' : 'https://vibe-mathing.github.io/LEANgame/') + '#/hs/trigonometry';
  document.title = w('טריגונומטריה בבגרות', 'Bagrut trigonometry');
  const years = [...new Set(papers.map(p => p.year))].sort((a, b) => b - a);
  const playable = questions.filter(q => q.playId).length;
  const written = questions.filter(q => !q.playId && q.worked).length;
  const ordered = [...questions].sort((a, b) => b.year - a.year || b.moed - a.moed || a.code.localeCompare(b.code) || String(a.number).localeCompare(String(b.number), 'he', { numeric: true }));
  const params = new URLSearchParams(location.hash.split('?')[1]);
  function select(key, label, options) {
    return `<label>${esc(label)} <select name="${key}"><option value="">${w('הכול', 'All')}</option>${options.map(([id, title]) => `<option value="${esc(id)}"${String(id) === params.get(key) ? ' selected' : ''}>${esc(title)}</option>`).join('')}</select></label>`;
  }
  app.innerHTML = `<section class="hero"><div class="wrap"><p class="crumbs"><a href="#/">${w('בגרות', 'Bagrut')}</a></p>
    <h1>${w('טריגונומטריה בבגרות', 'Trigonometry in Bagrut exams')}</h1>
    <p class="lede">${w(`אותרו ${questions.length} שאלות בסריקה של ${papers.length} שאלונים. ל־${playable} מהן יש תרגול במשחק ול־${written} נוספות יש פתרון כתוב. אפשר לפתוח כל שאלה בעמוד המתאים בשאלון המקורי.`, `A review of ${papers.length} papers identified ${questions.length} question entries. ${playable} open in the proof game and ${written} more have a worked solution. Every entry links to its page in the original paper.`)}</p>
    <a href="${practice}">${w('לתרגול יסודות הטריגונומטריה', 'Practise trigonometry fundamentals')}</a>
  </div></section><section class="section"><div class="wrap">
    <form class="trig-filters">
      ${select('level', w('יחידות לימוד', 'Study level'), [3, 4, 5].map(n => [n, levelLabel(n)]))}
      ${select('year', w('שנה', 'Year'), years.map(n => [n, n]))}
      ${select('topic', w('נושא', 'Topic'), Object.entries(topics).map(([id, title]) => [id, w(...title)]))}
      ${select('mode', w('סוג תרגול', 'Practice mode'), [['play', w('פתרון במשחק', 'Playable')], ['worked', w('פתרון כתוב בלבד', 'Worked solution only')], ['source', w('שאלון מקורי בלבד', 'Source paper only')]])}
    </form><p id="trig-count" role="status"></p><div id="trig-results" class="items"></div>
  </div></section>`;
  const form = app.querySelector('form');
  const topicName = q => w(...(topics[q.topic] || topics.other));
  function entry(q) {
    const title = typeof q.title === 'string' ? (lang() === 'he' ? q.title : q.titleEn) : L(q.title);
    const sitting = sittings[q.moed] ? w(...sittings[q.moed]) : String(q.moed);
    return `<article class="card"><div class="meta">${esc(levelLabel(q.level))} · ${esc(q.code)} · ${esc(sitting)} ${esc(q.year)} · ${w('שאלה', 'Q')} <bdi>${esc(q.number)}</bdi></div>
      <h3>${esc(title || topicName(q))}</h3>
      <p><a href="${esc(q.sourceUrl)}">${w('השאלון המקורי', 'Original paper')} · ${w('עמ׳', 'p.')} ${esc(q.page)}</a>
        ${q.playId ? ` · <a href="#/q/${encodeURIComponent(q.playId)}">${w('פתרו במשחק', 'Solve in the game')}</a>` : ''}</p>
      ${q.worked ? `<p>${esc(L(q.worked.prompt))}</p><details class="outline"><summary>${w('הצגת הפתרון', 'Show solution')}</summary>
        <ol>${L(q.worked.steps).map(s => `<li>${esc(s)}</li>`).join('')}</ol><p>${esc(L(q.worked.answer))}</p></details>` : ''}</article>`;
  }
  function filter() {
    const fields = new FormData(form);
    const matches = ordered.filter(q => ['year', 'level', 'topic'].every(k => !fields.get(k) || String(q[k]) === fields.get(k))
      && (fields.get('mode') !== 'play' || q.playId) && (fields.get('mode') !== 'worked' || q.worked && !q.playId)
      && (fields.get('mode') !== 'source' || !q.playId && !q.worked));
    app.querySelector('#trig-count').textContent = w(`${matches.length} שאלות`, `${matches.length} questions`);
    app.querySelector('#trig-results').innerHTML = matches.length ? years.map(year => {
      const list = matches.filter(q => q.year === year);
      return list.length ? `<details class="outline"${fields.get('year') || year === matches[0].year ? ' open' : ''}>
        <summary>${esc(year)} (${list.length})</summary><div class="grid">${list.map(entry).join('')}</div></details>` : '';
    }).join('') : `<p>${w('אין שאלות לבחירה הזאת. נסו שנה או נושא אחרים.', 'No questions match. Try another year or topic.')}</p>`;
  }
  form.onchange = () => {
    const selected = new URLSearchParams([...new FormData(form)].filter(([, value]) => value));
    history.replaceState(null, '', '#/trigonometry' + (selected.size ? '?' + selected : ''));
    filter();
  };
  filter();
}
