import { L, lang, esc, md } from './shell.js';

const pair = (he, en) => ({ he, en });
const math = value => '$' + value + '$';

export function proofHints(record, theorems) {
  const problem = JSON.parse(record.data);
  if (problem.hints?.length) return problem.hints;
  const rows = JSON.parse(record.solution);
  const hints = [];
  for (const row of rows) {
    if (row.reason === 'given') continue;
    const facts = (row.refs || []).map(n => rows[n - 1]?.text).filter(Boolean).slice(0, 2).map(math);
    const theorem = theorems.get(row.reason);
    let hint;
    if (row.reason === 'algebra' && facts.length) {
      hint = pair(`השתמשו ב־${facts.join(' וב־')}. איזו הצבה או פעולה חשבונית תקדם אתכם אל המבוקש?`,
        `Use ${facts.join(' and ')}. Which substitution or arithmetic operation brings you closer to the goal?`);
    } else if (row.cons) {
      const points = (row.cons.args || []).join(', ');
      hint = pair(`נסו בניית עזר בעזרת ${points}. בדקו מה הבנייה מוסיפה לשרטוט.`, `Try an auxiliary construction using ${points}. What does it add to the diagram?`);
    } else if (theorem) {
      const objects = [...new Set((row.text || '').match(/[∢△]?[A-Z]{2,4}/g) || [])].slice(0, 3).map(math).join(', ');
      const he = facts.length ? ` בדקו כיצד ${facts.join(' ו־')} מספקים את הנתונים הדרושים.` : objects ? ` בדקו כיצד הוא חל על ${objects}.` : '';
      const en = facts.length ? ` Check how ${facts.join(' and ')} supply the premises.` : objects ? ` Consider how it applies to ${objects}.` : '';
      hint = pair(`היעזרו בנימוק „${theorem.name}”.${he}`, `Use the reason “${theorem.nameEn || theorem.name}”.${en}`);
    }
    if (hint && !hints.some(h => h.he === hint.he)) hints.push(hint);
    if (hints.length === 12) break;
  }
  if (!hints.length) hints.push(pair('קראו את הנתונים וחפשו איזה מהם כבר מבטא את הטענה המבוקשת. אפשר לצטט אותו בנימוק „נתון”.', 'Check which of the givens already states the required claim. It can be entered with the reason “Given”.'));
  if (problem.conclusion && hints.length < 12) hints.push(pair('חזרו לשאלה המסכמת. השתמשו בתוצאה שהוכחתם כדי לבדוק את התשובה שבחרתם או את הדוגמאות שנתתם.', 'Return to the final question. Use the result you proved to test your choice or your examples.'));
  return hints;
}

// Pick a mathematical operation mentioned by the worked part. Choice distractors
// never supply a method, and neither the selected option nor a final value is shown.
const functionMethods = [
  [/ערך מוחלט|\|f\(x\)\|/, 'חלקו את התחום לפי סימן הביטוי שבתוך הערך המוחלט וכתבו אותו בכל קטע בנפרד.', 'Split the domain by the sign of the expression inside the absolute value and write it separately on each interval.'],
  [/סקיצ|סקיצת|שרטוט.*גרף/, 'סמנו תחילה נקודות ידועות בגרף. עברו ביניהן לפי סימן הפונקציה וכיוון השינוי בכל קטע.', 'Mark known points on the graph, then connect them using the sign of the function and its direction of change on each interval.'],
  [/ישר.*חותך|נקודות משותפות|y\s*=\s*k/, 'העבירו ישר אופקי בגבהים שונים וספרו כמה ענפים הוא פוגש. בדקו בנפרד את הגבהים של נקודות הקיצון.', 'Move a horizontal line up the graph and count the branches it meets. Check the heights of the extrema separately.'],
  [/זוגי|זוגיות|סימטרי/, 'הציבו ‎−x במקום x והשוו בין הביטוי שהתקבל לבין f(x) ו־‎−f(x).', 'Substitute −x for x and compare the result with f(x) and −f(x).'],
  [/אסימפטוט|גבול/, 'בדקו לאן שואף הביטוי בקצות תחום ההגדרה ובקרבת נקודה שבה המכנה מתאפס.', 'Examine the limit at the ends of the domain and near any zero of the denominator.'],
  [/הגדרה|מוגדרת/, 'כתבו את התנאים לקיום כל חלק של הביטוי. תחום ההגדרה הוא החיתוך שלהם.', 'Write the conditions under which each part of the expression exists and intersect them.'],
  [/פיתול|קעיר|קעור/, 'חפשו היכן הנגזרת השנייה מחליפה סימן ובדקו שהנקודה שייכת לתחום.', 'Look for a change of sign of the second derivative at a point of the domain.'],
  [/קיצון|מינימום|מקסימום|עלייה|ירידה|עולה|יורדת/, 'מצאו נקודות חשודות בעזרת הנגזרת ובדקו את סימנה בכל קטע. בקטע סגור בדקו גם את הקצוות.', 'Find candidates using the derivative, then test its sign on each interval. Include the endpoints of a closed interval.'],
  [/משיק|שיפוע|נגזר|גוזר/, 'כתבו את הנגזרת בנקודה הרלוונטית. ערכה שווה לשיפוע המשיק שם.', 'Evaluate the derivative at the point of interest. Its value is the tangent slope there.'],
  [/אינטגרל|אינטגרצ|הכלוא|הכלואה/, 'קבעו את גבולות האינטגרציה ואת הסימן של ההפרש בין הגרפים בכל קטע.', 'Determine the bounds of integration and the sign of the difference between the graphs on each interval.'],
  [/מחזור/, 'בדקו מהי ההזזה הקטנה ביותר של x שמחזירה את אותו ביטוי בכל התחום.', 'Find the smallest positive shift of x that reproduces the expression throughout its domain.'],
  [/אפסים|ציר x|ציר ה־?x/, 'השוו את הביטוי לאפס. בפתרון משוואה טריגונומטרית שמרו את כל הפתרונות בתחום הנתון.', 'Set the expression equal to zero. Keep all trigonometric solutions in the specified interval.'],
];
const otherMethods = [
  [/cis|ארגומנט|צורה קוטבית|ייצוג קוטבי|רדיוס השורשים|רדיוס הופכי|שורשי היחידה|שורשים ברדיוס/i, 'כתבו את המספר בצורה קוטבית. בחזקה מעלים את הרדיוס בחזקה וכופלים את הזווית. בהוצאת שורש הביאו בחשבון גם סיבובים שלמים.', 'Write the complex number in polar form. For a power, raise the modulus and multiply the argument. For roots, include full turns in the argument.'],
  [/מרוכב|ממשי|מדומה|[zw]\s*=.*i|מישור גאוס/, 'כתבו את המספר בעזרת חלק ממשי וחלק מדומה. בשוויון בין מספרים מרוכבים משווים כל אחד מהחלקים בנפרד.', 'Write the real and imaginary parts. For an equality of complex numbers, compare each part separately.'],
  [/מקדם.*[uvwλ]|מקדמי|נפרש על ידי|מכפלת האורכים|מכפלות.*אפס|ההטלה/, 'כתבו את הווקטורים בבסיס הנתון. השוו מקדמים בשוויון וקטורי, או השתמשו במכפלה סקלרית לתנאי של ניצבות.', 'Express the vectors in the given basis. Compare coefficients for a vector equality, or use a dot product for an orthogonality condition.'],
  [/משוואת.*מישור|המישור מכיל|משוואת המישור/, 'מצאו נורמל למישור ונקודה שנמצאת בו. המכפלה הסקלרית של הנורמל בווקטור מהנקודה לכל נקודה במישור מתאפסת.', 'Find a normal and a point on the plane. The normal has zero dot product with the vector from that point to any other point on the plane.'],
  [/שווה צלעות|שווה־צלעות/, 'השתמשו בשוויון בין שלוש הצלעות ובסכום הזוויות כדי לקשור בין האורכים או הזוויות במשולש.', 'Use the equality of the three sides and the angle sum to relate the sides or angles of the triangle.'],
  [/אמצע|מרכז המלבן|מרכז הריבוע/, 'מצאו איזה קטע נחצה לשני חלקים שווים. בקואורדינטות אפשר לקבל את האמצע מממוצע הקואורדינטות של הקצוות.', 'Identify the segment split into equal halves. In coordinates, average the coordinates of its endpoints to find the midpoint.'],
  [/נפח/, 'זהו את הבסיס ואת הגובה המאונך לו. בחרו את נוסחת הנפח המתאימה לגוף.', 'Identify the base and the perpendicular height, then choose the volume formula for this solid.'],
  [/מכפלה סקלרית|מכפלתם הסקלרית|נורמל/, 'בחרו וקטורי כיוון, או נורמל למישור כשצריך. מכפלה סקלרית קושרת בין הרכיבים, האורכים והזווית.', 'Choose direction vectors or a plane normal as needed. The dot product relates components, lengths and angles.'],
  [/היטל|זווית.*מישור|זווית.*פאה|זווית.*בסיס|זווית.*אלכסון/, 'סמנו את ההיטל המאונך. זהו את הזווית המבוקשת בחתך מישורי לפני שתבחרו יחס טריגונומטרי.', 'Draw the perpendicular projection and identify the required angle in a plane section before choosing a trigonometric ratio.'],
  [/משפט הקוסינוסים/, 'רשמו את משפט הקוסינוסים כך שהצלע שמול הזווית תעמוד לבדה באגף אחד.', 'Write the cosine rule with the side opposite the angle isolated on one side.'],
  [/משפט הסינוסים/, 'התאימו לכל צלע את הזווית שמולה. חפשו זוג אחד שבו שתי המידות ידועות.', 'Pair each side with its opposite angle and look for a pair with both measures known.'],
  [/פיתגורס|אלכסון.*(?:מלבן|ריבוע)|משולש ישר|היתר|הניצב/, 'בודדו משולש ישר־זווית וסמנו את היתר. רשמו קשר בין הצלעות הידועות לצלע המבוקשת.', 'Isolate a right triangle, identify its hypotenuse and relate the known sides to the required length.'],
  [/וקטור|וקטורים|פרמטרי/, 'כתבו וקטור בין שתי נקודות כהפרש וקטורי המקום שלהן. השוו רכיבים באותה מערכת צירים.', 'Write a vector between two points as the difference of their position vectors. Compare components in the same basis.'],
  [/שטח/, 'פרקו את הצורה למשולשים. חפשו בסיס וגובה מתאימים, או שתי צלעות ואת הזווית שביניהן.', 'Split the figure into triangles. Look for a base and its height, or two sides and the included angle.'],
  [/דמיונ|דומים|יחס/, 'התאימו גדלים מאותו סוג וכתבו את היחס באותו סדר בשני האגפים.', 'Match corresponding quantities and use the same order on both sides of the ratio.'],
  [/סדר[הת]|איבר/, 'כתבו ביטוי לאיבר בעזרת האינדקס שלו והציבו את הקשר בין האיברים הנתונים.', 'Express a term in terms of its index, then apply the given relationship between terms.'],
  [/סינוס|קוסינוס|טנגנס|sin|cos|tan/i, 'כתבו את הקשר הטריגונומטרי עם הזווית והגדלים הנתונים לפני הצבת ערכים.', 'Write the trigonometric relation for the given angle and quantities before substituting values.'],
];

export function guidedHints(part, topic) {
  const hebrew = value => typeof value === 'string' ? value : value?.he || '';
  const hints = [];
  const methods = topic === 'functions' ? [...functionMethods, ...otherMethods] : otherMethods;
  for (const step of part.steps) {
    const texts = [hebrew(step.ask), hebrew(step.reason), hebrew(part.solution)];
    const strategy = texts.map(s => methods.find(([pattern]) => pattern.test(s))).find(Boolean);
    // A qualitative observation in the worked derivation can orient a numerical
    // calculation, e.g. which named side is the hypotenuse. Exclude numerical results.
    if (!step.options) {
      const first = texts[2].split(/[.;\n]/, 1)[0].trim();
      if (first.length <= 120 && /[A-Z]/.test(first) && /יתר|ניצב|אמצע|אלכסון|מאונך|מקביל|מרכז/.test(first) && !/[\d=≈√<>]/.test(first)) {
        const en = typeof part.solution === 'object' && part.solution?.en?.split(/[.;\n]/,1)[0];
        const hint = pair(first, (en && !/[\d=≈√<>]/.test(en) && en) || strategy?.[2] || 'Mark the known geometric relationships before calculating.');
        if (!hints.some(h => h.he === hint.he)) hints.push(hint);
      }
    }
    const hint = strategy ? pair(strategy[1], strategy[2]) : step.options
      ? pair('בדקו כל אפשרות בעזרת נתון אחד מהשאלה. אפשר לפסול אפשרות באמצעות מקרה שבו היא סותרת את הנתון.', 'Test each option against one given fact. A case contradicting that fact rules the option out.')
      : pair('סמנו את המבוקש בנעלם ובנו משוואה המקשרת אותו לגדלים הידועים בסעיף.', 'Name the unknown and write an equation relating it to the quantities given in this part.');
    if (!hints.some(h => h.he === hint.he)) hints.push(hint);
  }
  return hints;
}

const shared = () => location.hostname.endsWith('github.io') ? new URL('/LEANgame/assets/js/', location.origin) : new URL('../website/assets/js/', location.href);
let modules;
let activeWait;
let style;
function waitStyle() {
  if (style) return style;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('../css/hint-wait.css', shared()).href;
  style = new Promise((resolve,reject) => {
    link.onload = resolve;
    link.onerror = () => { link.remove(); style = null; reject(new Error('Hint stylesheet unavailable')); };
  });
  document.head.append(link);
  return style;
}
function loadTools() {
  const base = shared();
  return modules ||= Promise.all(['tools.js', 'data.js', 'i18n.js'].map(file => import(new URL(file, base).href)))
    .catch(error => { modules = null; throw error; });
}

// One listener keeps the current exercise selector in sync across question and language changes.
let observingView = false;
export async function mountExerciseView() {
  const [tools, , i18n] = await loadTools();
  function sync() {
    const host = document.querySelector('[data-exercise-view]');
    if (!host) return;
    host.hidden = !tools.realAdmin();
    if (host.hidden) return;
    if (i18n.getLang() !== lang()) i18n.setLang(lang());
    const select = host.querySelector('select');
    if (!select.options.length) select.innerHTML = tools.exerciseViewOptions();
    select.value = tools.viewAs() || '';
    select.onchange = () => tools.setViewAs(select.value);
  }
  if (!observingView) {
    tools.onToolsChange(sync);
    observingView = true;
  }
  sync();
}

export function mountHints(host, hints, id, part) {
  if (!hints.length) return;
  const key = 'lg.bagrut.hints.' + id + '/' + part;
  function previous() {
    try { return Math.min(hints.length, Math.max(0, Number(localStorage.getItem(key)) || 0)); } catch { return 0; }
  }
  let count = previous();
  host.innerHTML = `<button type="button" class="btn-ghost" data-hint-button>${L(pair('רמז','Hint'))}</button><div data-hint-text aria-live="polite"></div>`;
  const button = host.querySelector('button'), output = host.querySelector('[data-hint-text]');
  function render() {
    button.disabled = count >= hints.length;
    output.innerHTML = hints.slice(0,count).map((hint,i) => `<p><b>${L(pair('רמז','Hint'))} ${i+1}</b> · ${md(L(hint).replace(/\$/g,''))}</p>`).join('');
  }
  render();
  button.onclick = async () => {
    if (button.disabled || (activeWait && !activeWait.signal.aborted)) return;
    button.disabled = true;
    const controller = new AbortController();
    activeWait = controller;
    const cancel = () => controller.abort();
    window.addEventListener('hashchange', cancel, { once: true });
    window.addEventListener('pagehide', cancel, { once: true });
    try {
      const [[tools, data, i18n]] = await Promise.all([loadTools(), waitStyle()]);
      await tools.toolsReady;
      if (!host.isConnected || controller.signal.aborted) return;
      if (i18n.getLang() !== lang()) i18n.setLang(lang());
      const isSolved = (stage, n) => { try { return !!JSON.parse(localStorage.getItem('lg.progress'))?.[data.progressKey(stage,n)]?.solved; } catch { return false; } };
      if (!tools.toolOpen('hint', isSolved)) { output.insertAdjacentHTML('beforeend', `<p>${esc(tools.toolLockText('hint'))}</p>`); return; }
      const saved = Math.max(count,previous());
      if (saved > count) { count = saved; render(); return; }
      if (await tools.hintWait({ seconds: tools.hintSeconds(count), signal: controller.signal }) && host.isConnected) {
        count++;
        try { localStorage.setItem(key,String(Math.max(count, previous()))); } catch { /* Available until the page closes. */ }
        render();
      }
    } catch {
      if (host.isConnected) output.textContent = L(pair('טעינת הרמז נכשלה. אפשר לנסות שוב.', 'The hint could not load. Try again.'));
    } finally {
      if (activeWait === controller) activeWait = null;
      button.disabled = count >= hints.length;
      window.removeEventListener('hashchange', cancel);
      window.removeEventListener('pagehide', cancel);
    }
  };
}
