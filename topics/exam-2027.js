import { L } from '../assets/js/shell.js';

const w = (he,en) => L({he,en});
const ministry = 'https://meyda.education.gov.il/files/Pop/0files/matmatika/Chativa-Elyona/';
const rulesUrl = ministry+'mafmar/exams-time.pdf';
const scopeUrl = ministry+'mafmar/Topics-not-be-taught-in-Tashpaz.pdf';
const gradingUrl = ministry+'ekronot-anhayot-bdika-bagrut.pdf';
export const papers2027 = {
  '035172': {unit:3, weight:25, time:90, example:'1', regular:['צבירה, 20 נקודות לשאלה','Cumulative scoring, 20 points per question'], adapted:['צבירה, 25 נקודות לשאלה','Cumulative scoring, 25 points per question'], scope:['בי׳ עובדים בשלושת האשכולות. כל נושאי השאלון נכללים השנה.','Grade 10 covers all three clusters. This year includes all the topics of this paper.'], sample:['קריאת גרף מרחק וזמן','Reading a distance–time graph']},
  '035371': {unit:3, weight:35, time:135, example:'3', regular:['צבירה, 22 נקודות לשאלה','Cumulative scoring, 22 points per question'], adapted:['צבירה, 27 נקודות לשאלה','Cumulative scoring, 27 points per question'], scope:['י׳–י״א. הוחרגו חיתוך שלושה מאורעות, ריצופים, טריגונומטריה במצולעים משוכללים מעל ארבע צלעות, רבעונים ועשירונים.','Grades 10–11. Exclusions cover intersections of three events, tilings, trigonometry in regular polygons with more than four sides, quartiles and deciles.'], sample:['דמיון משולשים בתמרור','Similar triangles in a road sign']},
  '035372': {unit:3, weight:40, time:135, example:'1', regular:['4 שאלות, לפחות אחת מכל פרק, 27 נקודות לשאלה','4 questions, at least one per chapter, 27 points each'], adapted:['3 שאלות, לפחות אחת מכל פרק, 36 נקודות לשאלה','3 questions, at least one per chapter, 36 points each'], scope:['י״ב. מתרגלים גאומטריה אנליטית, תכנון ליניארי, מודל ריבועי, התפלגות נורמלית וגופים במרחב. כל נושאי השאלון נכללים השנה.','Grade 12 includes coordinate geometry, linear programming, quadratic models, normal distributions and solids. All paper topics are included this year.'], sample:['תחום אפשרי בתכנון ייצור','A feasible region in production planning']},
  '035471': {unit:4, weight:65, time:210, example:'4', regular:['5 שאלות, לפחות אחת מכל פרק, 20 נקודות לשאלה','5 questions, at least one per chapter, 20 points each'], adapted:['4 שאלות, לפחות אחת מפרק ג׳, 25 נקודות לשאלה','4 questions, at least one from III, 25 points each'], scope:['י׳–י״א. תרגלו הסתברות וסטטיסטיקה, גאומטריה משולבת וחדו״א. בפרק הגאומטריה משלבים שניים מבין גאומטריה במישור, אנליטית וטריגונומטריה, בלי פרמטרים. בין ההחרגות השנה גם משפט חוצה הזווית, שני משיקים מנקודה והסתברות תלת־שלבית.','Grades 10–11 cover probability and statistics, integrated geometry and calculus. Geometry combines two of plane geometry, coordinates and trigonometry, without parameters. Exclusions include the angle-bisector theorem, two tangents from a point and three-stage probability.'], sample:['משולש שווה שוקיים במערכת צירים','An isosceles triangle in coordinates']},
  '035472': {unit:4, weight:35, time:120, example:'1', regular:['3 שאלות, לפחות אחת מכל פרק, 33.3 נקודות לשאלה','3 questions, at least one per chapter, 33.3 points each'], adapted:['3 שאלות בבחירה חופשית, 35 נקודות לשאלה','Any 3 questions, 35 points each'], scope:['י״ב. תרגלו סדרות, וקטורים ומרחב, גדילה ודעיכה וחדו״א מעריכי ולוגריתמי. בדיקת השערות, שילוב מרכז כובד או משפט הסינוסים במרחב ושימוש בפרמטר באינטגרציה הוחרגו השנה.','Grade 12 includes sequences, vectors and space, growth and decay, and exponential and logarithmic calculus. Exclusions include hypothesis testing, use of the centroid or sine rule in spatial geometry, and parameters in integration.'], sample:['סדרה חשבונית בייצור יומי','An arithmetic sequence in daily production']},
  '035571': {unit:5, weight:60, time:225, example:'2', regular:['5 שאלות, לפחות אחת מא׳ או ב׳, אחת מג׳ ואחת מד׳, 20 נקודות לשאלה','5 questions, at least one from I or II, one from III and one from IV, 20 points each'], adapted:['4 שאלות, לפחות אחת מד׳, 25 נקודות לשאלה','4 questions, at least one from IV, 25 points each'], scope:['בשני מסלולי המענה, אם בוחרים בפרק א׳ עונים על שניים מארבעת הסעיפים. בי״א מתרגלים בין השאר סדרות הנדסיות ואינדוקציה. סדרות חשבוניות, אינדוקציה בהתחלקות, נפח גוף סיבוב ואינטגרלים של פונקציות שורש הוחרגו השנה.','In either format, choosing chapter I means answering two of its four parts. Grade 11 includes geometric sequences and induction. Exclusions include arithmetic sequences, divisibility induction, solids of revolution and integrals of root functions.'], sample:['הוכחת מנה קבועה בסדרה','Proving that a sequence has a constant ratio']},
  '035572': {unit:5, weight:40, time:150, example:'3', regular:['3 שאלות, לפחות אחת מכל פרק, 33.3 נקודות לשאלה','3 questions, at least one per chapter, 33.3 points each'], adapted:['3 שאלות בבחירה חופשית, 35 נקודות לשאלה','Any 3 questions, 35 points each'], scope:['י״ב. תרגלו גאומטריה אנליטית, וקטורים, מרוכבים וחדו״א מעריכי ולוגריתמי. בין ההחרגות שילוב מרוכבים עם סדרה חשבונית, שילוב אינטגרל של שורש או פונקציה טריגונומטרית, ויישומי מרחב בגליל, חרוט וכדור.','Grade 12 includes analytic geometry, vectors, complex numbers and exponential and logarithmic calculus. Exclusions include combining complex numbers with arithmetic sequences, integrating root or trigonometric functions within a problem, and spatial applications involving cylinders, cones and spheres.'], sample:['פתרונות משוואה במישור המרוכב','Solving an equation in the complex plane']},
};

const reasons = {
  arithmetic: ['הסעיפים העוסקים בסדרה חשבונית הוחרגו מ־035571 בתשפ״ז.','Parts involving arithmetic sequences are outside 035571 for 2026–27.'],
  divisibility: ['אינדוקציה בבעיות התחלקות הוחרגה מ־035571 בתשפ״ז.','Induction in divisibility problems is outside 035571 for 2026–27.'],
  revolution: ['חישוב נפח גוף סיבוב הוחרג מ־035571 בתשפ״ז.','Volumes of solids of revolution are outside 035571 for 2026–27.'],
  incircle: ['הסעיף על מעגל חסום בטרפז עוסק במרובע חוסם מעגל, שהוחרג מ־035571 בתשפ״ז.','The part on a circle inscribed in a trapezoid uses a circumscribed quadrilateral, outside 035571 for 2026–27.'],
  complex: ['השילוב של סדרה חשבונית עם מספרים מרוכבים הוחרג מ־035572 בתשפ״ז.','Combining arithmetic sequences with complex numbers is outside 035572 for 2026–27.'],
  tangents: ['הסעיפים המשתמשים בשני משיקים מאותה נקודה הם להעשרה בהכנה ל־035471 בתשפ״ז.','Parts using two tangents from the same point are extension work for 035471 in 2026–27.'],
  three: ['סעיף א׳ מתרגל הטלה אחת. סעיפים ב׳–ג׳ דורשים חיתוך שלושה מאורעות, שהוחרג מ־035371 בתשפ״ז.','Part A uses one roll. Parts B and C require the intersection of three events, outside 035371 for 2026–27.'],
  moved: ['סדרות נלמדות כיום לקראת 035472 ב־4 יח״ל. אפשר לתרגל כאן את נושא הסדרות לקראת השאלון השני.','At 4 units, sequences now belong to 035472. Use this sequence question to prepare for the second paper.'],
};
// These notes apply to the identified archived questions and their named parts.
const reviews = {
  arithmetic: ['035571-2022-1-q2','035571-2022-2-q1א','035571-2023-6-q2','035571-2023-8-q2','035571-2024-1-q2',
    '035581-2018-1-q2','035581-2019-1-q2','035581-2019-8-q2','035581-2020-1-q2','035581-2021-6-q2','035581-2021-8-q2','035581-2021-9-q2','035581-2022-1-q2','035581-2023-6-q2','035581-2023-8-q2','035581-2024-1-q2','035581-2026-1-q2','035581-2021-9-pilot-q2','035581-2021-6-pilot-q2','035581-2021-8-pilot-q2'],
  divisibility: ['035571-2022-6-q1א','035581-2020-6-pilot-q1א','035581-2021-1-pilot-q1ב'],
  revolution: ['035581-2019-6-q8'], incircle: ['035581-2021-2-q5'],
  complex: ['035582-2017-1-q3','035582-2018-1-q3'],
  tangents: ['035481-2018-8-q2','035481-2023-8-q4','035481-2024-6-q4','035481-2025-1-q4','035481-2026-8-q4'],
  three: ['035381-2021-2-q5'],
  moved: ['035471-2022-1-q1','035471-2022-2-q3','035471-2022-6-q1','035471-2022-8-q1','035471-2023-1-q1',
    '035481-2020-6-pilot-q3','035481-2020-8-pilot-q3','035481-2021-1-pilot-q3','035481-2021-9-pilot-q3','035481-2021-6-pilot-q3','035481-2021-8-pilot-q3'],
};
const annotations = new Map(Object.entries(reviews).flatMap(([reason,ids]) => ids.map(id => [id,reason])));
export const sampleId = code => code+'-2026-6-q'+papers2027[code].example;
const samples = new Set(Object.keys(papers2027).map(sampleId));
export function reviewType(id) {
  return samples.has(id) ? 'sample' : annotations.has(id) ? 'note' : '';
}
export function reviewNote(id) {
  const reason = annotations.get(id);
  if (!reason) return '';
  const link = reason === 'moved' ? ' <a href="'+archiveHref('035472')+'">'+w('לשאלון 035472','Open paper 035472')+'</a>' : '';
  return '<p class="note exam-scope">'+w(...reasons[reason])+link+'</p>';
}
const archiveHref = (code) => '#/topics?level='+papers2027[code].unit+'&amp;code='+code+'&amp;curriculum=new';

function paperCard(code, archive) {
  const p = papers2027[code];
  return '<details class="outline" data-exam-paper="'+code+'"><summary><bdi>'+code+'</bdi> · '+p.weight+'% · '+w(p.time+' דקות',p.time+' minutes')+'</summary>'+
    '<p>'+w(...p.scope)+'</p><p><b>'+w('מענה רגיל','Standard format')+'</b> · '+w(...p.regular)+'</p>'+
    '<p><b>'+w('מענה מותאם למי שאושרה לו התאמה','Approved adapted format')+'</b> · '+w(...p.adapted)+'</p>'+
    '<p><a href="#/topics/'+sampleId(code)+'?level='+p.unit+'&amp;code='+code+'">'+w('תרגול מקיץ 2026','Summer 2026 practice')+' · '+w(...p.sample)+'</a>'+
    (archive ? ' · <a href="'+archiveHref(code)+'">'+w('כל שאלות העבר בשאלון','All archived questions for this paper')+'</a>' : '')+'</p></details>';
}
export function examGuide(unit,code,archive=true) {
  const choices = Object.keys(papers2027).filter(k => (!unit || papers2027[k].unit === Number(unit)) && (!code || k===code));
  if (!choices.length) return '';
  return '<section class="exam-guide"><h2>'+w('הכנה לבגרות תשפ״ז','Preparing for the 2026–27 Bagrut')+'</h2>'+
    (choices.includes('035172') ? '<p>'+w('ב־3 יח״ל רכיב כיתה י׳ הוא הערכה בית־ספרית 035173 במשקל 25%. שאלון 035172 הוא החלופה החיצונית לאותו רכיב.','At 3 units the grade 10 school assessment 035173 counts for 25%. Paper 035172 is the external alternative for the same component.')+'</p>' : '')+
    choices.map(k=>paperCard(k,archive)).join('')+
    '<p><a href="'+rulesUrl+'">'+w('חוקי המענה והזמנים','Answer rules and durations')+'</a> · <a href="'+scopeUrl+'">'+w('המיקוד המלא לפי שאלון','Full list of exclusions by paper')+'</a> · <a href="'+ministry+'mafmar/hozer-mafmar-tashpaz.pdf">'+w('חוזר המפמ״ר','Ministry mathematics circular')+'</a></p></section>';
}
export function writingNote(unit,topics) {
  const text = topics.includes('prob') ? w('הגדירו את המאורעות וכתבו על איזו קבוצה או תוצאה מתבססת כל הסתברות.','Define the events and identify the population or outcomes used for each probability.') :
    topics.includes('complex') ? w('במשוואה במרוכבים הציגו את דרך הפתרון גם כשכל המקדמים ממשיים.','Show the method for a complex equation even when all coefficients are real.') :
    topics.includes('int') ? w('בשטח המחושב באינטגרל הציגו פונקציה קדומה, גבולות והצבה.','For an area calculated by integration, show the antiderivative, bounds and evaluation.') :
    topics.some(t=>['geo','similar','trig','analytic'].includes(t)) ? (Number(unit)===3 ?
      w('הראו את החישוב, ציינו יחידות כשמתאים ונמקו בקצרה. בדמיון ציינו אילו זוויות שוות ומדוע.','Show the calculation, include units where appropriate and give a short reason. For similarity identify the equal angles and explain why they are equal.') :
      w('ציינו את המשפט ואת הנתונים שמאפשרים להשתמש בו. אם הוספתם בניית עזר, שרטטו אותה במחברת.','Name the theorem and the givens that permit its use. Draw any auxiliary construction in your booklet.')) :
    w('הגדירו את המשתנים, הראו את הדרך והסבירו כיצד התוצאה עונה על השאלה.','Define your variables, show your working and explain how the result answers the question.');
  return '<details class="outline"><summary>'+w('מה לכתוב במחברת','What to show in your booklet')+'</summary><p>'+text+' <a href="'+gradingUrl+'">'+w('עקרונות בדיקת הבגרות','Ministry marking guidance')+'</a></p></details>';
}
