import { esc, L } from '../assets/js/shell.js';

import { examGuide, reviewType, reviewNote, writingNote } from './exam-2027.js';

const w = (he, en) => L({ he, en });
const sits = { 1: ['חורף', 'Winter'], 2: ['חורף נבצרים', 'Winter make-up'], 3: ['חורף מאוחר', 'Late winter'],
  6: ['קיץ א׳', 'Summer A'], 8: ['קיץ ב׳', 'Summer B'], 9: ['קיץ מיוחד', 'Special summer sitting'] };
const curricula = { new: ['תוכנית חדשה', 'New curriculum'], old: ['תוכנית קודמת', 'Previous curriculum'], pilot: ['בחינת ניסוי', 'Pilot exam'] };
const clusters = { society: ['חברה ומדע', 'Society and science'], spatial: ['התמצאות במישור ובמרחב', 'Orientation in the plane and in space'], financial: ['פיננסי־כלכלי', 'Finance and economics'] };
const families = [
  ['גאומטריה וטריגונומטריה', 'Geometry and trigonometry', ['geo','similar','trig','analytic','solid','views','path','vector']],
  ['פונקציות וחדו״א', 'Functions and calculus', ['pre','read','quadratic','diff','int','opt','logs','exp']],
  ['אלגברה', 'Algebra', ['alg','seq','ind','complex','word','finance','lp']],
  ['סטטיסטיקה והסתברות', 'Statistics and probability', ['stat','prob','norm','reg']],
];
const curriculumUrl = 'https://meyda.education.gov.il/files/Pop/0files/matmatika/Chativa-Elyona/new-curriculum/newcurriculum.pdf';
const ministryTopics = 'https://meyda.education.gov.il/files/Pop/0files/matmatika/Chativa-Elyona/new-curriculum/bagrut-questions-new.pdf';
const perPage = 30;
let catalog;
function load() {
  return catalog ||= fetch(new URL('catalog.json', import.meta.url)).then(async response => {
    if (!response.ok) throw new Error('Exam catalog: ' + response.status);
    const { papers, topics, chapters } = await response.json();
    papers.sort((a,b) => b.year-a.year || b.moed-a.moed || a.level-b.level || a.id.localeCompare(b.id));
    const entries = papers.flatMap(paper => paper.questions.map(question => ({
      ...question, paper, id: paper.id + '-q' + question.number,
    })));
    return { papers, topics, chapters, entries };
  }).catch(error => { catalog = null; throw error; });
}
const num = n => n.toLocaleString('en-US');
const units = n => w(n+' יח״ל', n+' units');
const paperLabel = p => [p.code, w(...sits[p.moed])+' '+p.year, w(...curricula[p.curriculum])].join(' · ');
const qLabel = q => w('שאלה ', 'Question ')+q.number;
const base = '#/topics';
function href(params, id = '') {
  return base + (id ? '/' + encodeURIComponent(id) : '') + (params.size ? '?' + params : '');
}
function select(name, label, options, params, all = w('הכול','All')) {
  const item = ([id,title]) => `<option value="${esc(id)}"${params.get(name) === String(id) ? ' selected' : ''}>${esc(title)}</option>`;
  return `<label>${esc(label)}<select name="${name}"><option value="">${esc(all)}</option>${options.map(o =>
    Array.isArray(o[1]) ? `<optgroup label="${esc(o[0])}">${o[1].map(item).join('')}</optgroup>` : item(o)).join('')}</select></label>`;
}
function matches(q, params) {
  for (const key of ['level','year','moed','code','curriculum']) {
    if (params.get(key) && params.get(key) !== String(q.paper[key])) return false;
  }
  return (!params.get('topic') || q.topics.includes(params.get('topic')))
    && (!params.get('cluster') || q.cluster===params.get('cluster'))
    && (!params.get('chapter') || q.chapter===params.get('chapter'))
    && (!params.get('focus') || reviewType(q.id) === params.get('focus'))
    && (!params.get('mode') || !!q.practice);
}
function tags(q, topics) {
  return q.topics.map(t => `<span class="badge">${esc(L(topics[t]))}</span>`).join(' ');
}
function pageNumber(params, total) {
  const n = Number(params.get('page'));
  return Number.isSafeInteger(n) && n > 0 ? Math.min(n, Math.max(total,1)) : 1;
}
function pager(params, page, pages) {
  if (pages < 2) return '';
  const step = (n,label) => {
    const next = new URLSearchParams(params);
    if (n===1) next.delete('page'); else next.set('page',n);
    return `<a href="${esc(href(next))}">${esc(label)}</a>`;
  };
  return `<nav class="catalog-pager" aria-label="${w('עמודי תוצאות','Results pages')}">
    ${page>1 ? step(page-1,w('הקודם','Previous')) : ''}<span>${w('עמוד','Page')} ${page} / ${pages}</span>
    ${page<pages ? step(page+1,w('הבא','Next')) : ''}</nav>`;
}
function listing(app, {papers,topics,chapters,entries}, params) {
  const title = w('שאלות הבגרות לפי נושא','Bagrut questions by topic');
  document.title = title;
  const numbers = new Set(entries.map(q => q.paper.id + '-' + parseInt(q.number,10))).size;
  const distinct = k => [...new Set(papers.map(p => p[k]))];
  const options = dict => Object.entries(dict).map(([id,v])=>[id,w(...v)]);
  const topicsByFamily = families.map(([he,en,keys])=>[w(he,en),keys.map(k=>[k,L(topics[k])])]);
  const extra = ['code','curriculum','moed','mode','cluster','chapter','focus'].some(k=>params.has(k));
  app.innerHTML = `<section class="section"><div class="wrap catalog">
    <p class="crumbs"><a href="#/">${w('בגרות','Bagrut')}</a></p><h1>${title}</h1>
    <p class="lede">${w(`${num(numbers)} שאלות מתוך ${papers.length} שאלונים, 2017–2026. בחרו נושא כדי לפתוח את השאלה בעמוד המקורי שלה.`,`Browse ${num(numbers)} questions from ${papers.length} exam papers, 2017–2026. Choose a topic to read a question on its original page.`)}</p>
    <form class="catalog-filters">
      <div class="trig-filters">
        ${select('topic',w('נושא','Topic'),topicsByFamily,params,w('כל הנושאים','All topics'))}
        ${select('level',w('יחידות לימוד','Study level'),[3,4,5].map(n=>[n,units(n)]),params)}
        ${select('year',w('שנת הבחינה','Exam year'),distinct('year').sort((a,b)=>b-a).map(n=>[n,n]),params)}
      </div>
      <details${extra?' open':''}><summary>${w('סינון לפי שאלון, מועד, פרק ואשכול','Filter by paper, sitting, chapter and cluster')}</summary><div class="trig-filters">
        ${select('curriculum',w('תוכנית לימודים','Curriculum'),options(curricula),params)}
        ${select('code',w('סמל שאלון','Paper code'),distinct('code').sort().map(x=>[x,x]),params)}
        ${select('moed',w('מועד','Sitting'),options(sits),params)}
        ${select('cluster',w('אשכול בתוכנית החדשה ובניסוי של 3 יח״ל','Cluster in the 3-unit new and pilot curricula'),options(clusters),params)}
        ${select('chapter',w('פרק בשאלון','Exam chapter'),Object.entries(chapters).map(([id,v])=>[id,L(v)]),params)}
        ${select('focus',w('הכנה לתשפ״ז','2026–27 preparation'),[['sample',w('שאלות לדוגמה שנבחרו לפי המיקוד','Selected examples for this year')],['note',w('שאלות עם הערת מיקוד','Questions with a scope note')]],params)}
        ${select('mode',w('תרגול','Practice'),[['play',w('עם תרגול באתר','With interactive practice')]],params)}
      </div></details>
    </form><div id="catalog-results"></div>
    <details class="outline"><summary>${w('מקורות ואופן המיון','Sources and classification')}</summary>
      <p>${w('המיון באתר מבוסס על נושאי משרד החינוך ועל תוכן השאלה. הנושא הראשון הוא המרכזי. שאלות משולבות מופיעות בכל נושא שנדרש לפתרון. סעיפי בחירה עצמאיים בשאלות הקצרות מופיעים בנפרד.', 'The site classifies questions by their content using Ministry curriculum topics. The first topic is the main one. Mixed questions appear under each relevant topic. Independent short-question choices are listed separately.')}</p>
      <p><a href="${curriculumUrl}">${w('מבנה תוכנית הלימודים','Ministry curriculum structure')}</a> · <a href="${ministryTopics}">${w('אוסף משרד החינוך לפי נושאים','Ministry collection by topic')}</a></p>
    </details></div></section>`;
  const form=app.querySelector('form');
  function results(fields) {
    const found=entries.filter(q=>matches(q,fields));
    const pages=Math.ceil(found.length/perPage), page=pageNumber(fields,pages);
    const cards=found.slice((page-1)*perPage,page*perPage).map(q=>`<article class="catalog-row">
      <div class="meta">${esc(units(q.paper.level))} · <bdi>${esc(paperLabel(q.paper))}</bdi> · <bdi>${esc(qLabel(q))}</bdi></div>
      <h3><a href="${esc(href(fields,q.id))}"><bdi lang="he">${esc(q.title)}</bdi></a></h3>
      <div class="meta">${tags(q,topics)} ${q.practice ? `<a href="#/${esc(q.practice)}">${w('תרגול באתר','Practise online')}</a>` : ''}</div>${reviewNote(q.id)}</article>`).join('');
    const filters=[...fields.keys()].some(k=>k!=='page');
    app.querySelector('#catalog-results').innerHTML=`${fields.get('code') || fields.get('level') ? examGuide(fields.get('level'),fields.get('code'),false) : `<p>${w('להנחיות תשפ״ז בחרו מסלול','Choose a level for 2026–27 exam guidance')} · ${[3,4,5].map(n=>`<a href="#/level/${n}">${units(n)}</a>`).join(' · ')}</p>`}<div class="catalog-results-head"><h2 role="status">${w('שאלות וסעיפי בחירה','Questions and independent parts')} (${num(found.length)})</h2>
      ${filters ? `<a href="${base}">${w('ניקוי הסינון','Clear filters')}</a>` : ''}</div>
      ${cards || `<p class="empty">${w('לא נמצאו שאלות. אפשר להסיר מסנן כדי להרחיב את החיפוש.','No matching questions. Clear a filter to broaden the search.')}</p>`}
      ${pager(fields,page,pages)}`;
  }
  form.onchange=()=>{
    const fields=new URLSearchParams([...new FormData(form)].filter(([,value])=>value));
    history.replaceState(null,'',href(fields));
    results(fields);
  };
  results(params);
}
function reader(app, data, q, params) {
  const p=q.paper, source=q.sourceUrl || p.sourceUrl;
  const isDrive=source.startsWith('https://drive.google.com/');
  const sourcePage=source.split('#')[0]+'#page='+q.page;
  const embedded=isDrive ? source.replace(/\/view(?:\?.*)?$/, '/preview')+'#page='+q.page : sourcePage+'&view=FitH';
  const label=w('עמוד '+q.page+' בשאלון','Paper page '+q.page);
  const title=qLabel(q)+' · '+p.code;
  document.title=title+' · '+q.title;
  const found=data.entries.filter(x=>matches(x,params)), index=found.indexOf(q);
  const adjacent=(i,text)=>{
    if(index<0 || !found[i])return '';
    const fields=new URLSearchParams(params),page=Math.floor(i/perPage)+1;
    if(page>1)fields.set('page',page);else fields.delete('page');
    return `<a href="${esc(href(fields,found[i].id))}">${text}</a>`;
  };
  app.innerHTML=`<section class="section"><div class="wrap catalog">
    <p class="crumbs"><a href="${esc(href(params))}">${w('חזרה לרשימת השאלות','Back to the question list')}</a></p>
    <div class="meta">${esc(units(p.level))} · <bdi>${esc(paperLabel(p))}</bdi> · <bdi>${esc(qLabel(q))}</bdi></div>
    <h1 lang="he" dir="auto">${esc(q.title)}</h1><div class="meta">${tags(q,data.topics)}</div>
    <p>${q.cluster ? esc(w('אשכול ','Cluster · ')+w(...clusters[q.cluster])) : esc(w('פרק הבחינה · ','Exam chapter · ')+L(data.chapters[q.chapter]))}</p>
    ${reviewNote(q.id)}${writingNote(p.level,q.topics)}
    <p><a href="#/level/${p.level}">${w('מבנה הבחינה והמיקוד לתשפ״ז','2026–27 exam structure and scope')} · ${units(p.level)}</a></p>
    <div class="catalog-actions">${q.practice ? `<a class="catalog-primary" href="#/${esc(q.practice)}">${w('פתרו באתר','Practise online')}</a>` : ''}
      <a href="${esc(sourcePage)}" target="_blank" rel="noopener">${w('פתיחת השאלון בחלון חדש','Open paper in a new tab')} ↗</a>
      ${p.answerUrl ? `<a href="${esc(p.answerUrl)}" target="_blank" rel="noopener">${w('הצעת הפתרון של משרד החינוך','Ministry answer key')} ↗</a>` : ''}
      ${p.arabicUrl ? `<a href="${esc(p.arabicUrl)}#page=${q.arabicPage}" target="_blank" rel="noopener">${w('השאלה בערבית','Arabic version')} ↗</a>` : ''}</div>
    <h2>${esc(label)}${p.language==='ar' ? w(' · בערבית',' · Arabic') : ''}</h2>
    <iframe class="catalog-paper" title="${esc(title+' · '+label)}" src="${esc(embedded)}"></iframe>
    <nav class="catalog-pager">${adjacent(index-1,w('לשאלה הקודמת','Previous question'))}${adjacent(index+1,w('לשאלה הבאה','Next question'))}</nav>
  </div></section>`;
}
export async function renderTopics(app) {
  const hash=location.hash;
  const data=await load();
  if(location.hash!==hash)return;
  const [path,query]=hash.split('?'), params=new URLSearchParams(query);
  const id=decodeURIComponent(path.slice(base.length+1));
  if(!id)return listing(app,data,params);
  const q=data.entries.find(entry=>entry.id===id);
  if(q)return reader(app,data,q,params);
  app.innerHTML=`<section class="section"><div class="wrap"><h1>${w('השאלה לא נמצאה','Question not found')}</h1>
    <a href="${base}">${w('לכל השאלות','Browse all questions')}</a></div></section>`;
}
