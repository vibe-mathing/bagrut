import { planPart, planRow, accepted } from './plane-proof.js';
import { citationAudit } from './citation-audit.js';
import { L } from './shell.js';
const libraries = new Map();
async function proofLibrary(core) {
  const file = core ? 'Incidence.lean' : 'Geometry.lean';
  if (!libraries.has(file))
    libraries.set(
      file,
      fetch(new URL('../../lean/' + file, import.meta.url), {signal:globalThis.AbortSignal?.timeout?.(45000)})
        .then((r) => {
          if (!r.ok) throw new Error('Geometry unavailable');
          return r.text();
        })
        .catch((e) => {
          libraries.delete(file);
          throw e;
        })
    );
  return libraries.get(file);
}
// Do not re-elaborate unrelated lemmas in every student proof. Every selected
// declaration includes all earlier declarations it references.
function moduleFor(source, body) {
  const end = source.indexOf('end ExamPlane');
  const module = source.slice(0, end),
    matches = [...module.matchAll(/^theorem (\w+) /gm)];
  let needed = body;
  const selected = [];
  for (let i = matches.length - 1; i >= 0; i--) {
    const declaration = module.slice(matches[i].index, matches[i + 1]?.index ?? end);
    if (new RegExp('\\b' + matches[i][1] + '\\b').test(needed)) {
      selected.unshift(declaration);
      needed += '\n' + declaration;
    }
  }
  return module.slice(0, matches[0].index) + selected.join('\n') + source.slice(end) + '\n\n' + body;
}
const message = (he, en) => L({ he, en });
export function examLean(geo, problems, host) {
  const cache = new Map();
  const inFlight = new Map();
  async function verify(job, runLean) {
    if (cache.has(job.source)) return cache.get(job.source);
    if (!inFlight.has(job.source)) {
      const checking = proofLibrary(job.core).then(async lib => {
        const result = await runLean(job.core ? lib + '\n' + job.source : moduleFor(lib, job.source));
        const proved = accepted(result);
        if (!proved && (!result.errors?.length || result.errors.some(e =>
          /unknown module prefix|failed to load|out of memory|heartbeat|timeout|maximum recursion depth/i.test(e)))) return null;
        const verdict = proved ? 'verified' : 'unproved';
        cache.set(job.source, verdict);
        return verdict;
      }).finally(() => inFlight.delete(job.source));
      inFlight.set(job.source, checking);
    }
    return inFlight.get(job.source);
  }
  let version = 0;
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.className = 'exam-lean-status';
  host.append(status);
  function reset() {
    version++;
    status.textContent = '';
    delete status.dataset.leanState;
  }
  function show(state, text) {
    status.dataset.leanState = state;
    status.textContent = text;
  }
  async function check(rows, res, explicit, focus, apply) {
    reset();
    const token = version;
    // Older regular-player tabs pass a limited geometry API. Load the full
    // published module before making a decision about the submitted rows.
    if (!geo.citationWitness) {
      try {
        const site = location.hostname.endsWith('github.io') ? 'LEANgame' : 'website';
        geo = await import(new URL('../../../'+site+'/assets/js/geo.js',import.meta.url));
      } catch { /* A stale or offline tab can retain its draft for a retry. */ }
      if (version !== token || !host.isConnected) return;
      if (!geo.citationWitness) {
        apply(problems.map(()=>false),rows.map(()=>'pending'));
        for(const row of host.querySelectorAll('.g-row[data-state="ok"]')) {
          row.dataset.state='pending';
          row.dataset.scoped='false';
          row.querySelector('.g-status').textContent='…';
        }
        show('unavailable',message('יש לרענן את העמוד כדי לטעון את בודק האסמכתאות. הטיוטה נשמרה.', 'Reload the page to load the citation checker. Your draft is saved.'));
        return;
      }
    }
    const school = !!problems[focus]?.schoolGeometry;
    const fallbackMessage = () => school
      ? message('הפתרון התקבל בבודק המשחק. אין עדיין תעודת Lean ליעד הזה.', 'The game checker accepted the proof. No Lean certificate is available for this goal yet.')
      : message('הסעיף נבדק בבודק הבגרות המובנה.', 'This part was checked by the exam checker.');
    const plans = problems.map((problem, i) => planPart(geo, problem, rows, res.checks[i]));
    const required = problems.map(problem => new Map(rows.flatMap((row,i) => {
      const plan=row.reason==='triangle_area_two_angles' && planRow(geo,problem,rows,i);
      return plan?.source ? [[i,plan]] : [];
    })));
    const audit = citationAudit(geo,problems,rows,res.checks);
    const jobs = [...audit.jobs,...plans.flatMap((goals, part) =>
      goals
        .flat()
        .filter((p) => p.source && !audit.parts[part][p.witness]?.listed)
        .map((job) => ({ ...job, part }))
    )];
    const current = () => host.isConnected && version === token;
    const permissions = new Map();
    function certified(part, i) {
      if (!permissions.has(part)) {
        const allowed = [];
        for (const [index, row] of rows.entries()) {
          const plan = required[part].get(index);
          const verified = !required[part].has(index) ||
            (res.checks[part][index].ok && plan?.source && cache.get(plan.source) === 'verified');
          allowed.push(verified && (row.refs || []).every(n => n > 0 && n <= index && allowed[n - 1]));
        }
        permissions.set(part, allowed);
      }
      return permissions.get(part)[i];
    }
    function paintRequired() {
      if (!required[focus].size) return;
      const elements=host.querySelectorAll('.g-row');
      rows.forEach((row,i)=>{
        const el=elements[i];
        if(!el || !res.checks[focus][i]?.ok) return;
        if(certified(focus,i)) {
          if(required[focus].has(i)){
            el.dataset.state='ok'; el.dataset.scoped='true';
            el.querySelector('.g-status').textContent='✓';
            el.querySelector('.g-msg').textContent=message('ההצבה אומתה ב־Lean','Substitution verified by Lean');
          }
        } else {
          el.dataset.state=''; el.dataset.scoped='false';
          el.querySelector('.g-status').textContent='…';
          el.querySelector('.g-msg').textContent=message('דרוש אימות ההצבה ב־Lean','The substitution needs Lean verification');
        }
      });
    }
    function outcomes() {
      const states = audit.states(cache);
      return plans.map((goals, part) =>
        goals.every((attempts, j) => {
          const problem = problems[part];
          return res.checks[part].some((r,i) => {
            if ((required[part].size && !certified(part,i)) || !r.ok || !(j ? r.goalMatches?.includes(j) : r.goal)) return false;
            if (!['local','verified'].includes(states[part][i])) return false;
            if (audit.parts[part][i].listed) {
              const target = j ? problem.additionalGoals[j-1] : problem.goal;
              const targetKey = geo.exactFact(geo,geo.parseClaim(target,problem).claim,problem);
              return targetKey !== null && targetKey === geo.exactFact(geo,r.parsed?.claim,problem);
            }
            if (!attempts.length) return true;
            const matching = attempts.filter(a => a.witness === i);
            if (school && matching.some(a => a.source))
              return matching.some(a => cache.get(a.source) === 'verified');
            return matching.some(a => a.legacy || cache.get(a.source) === 'verified');
          });
        })
      );
    }
    function update() {
      paintRequired();
      const states = audit.states(cache)[focus].map((s,i) =>
        required[focus].size && ['local','verified'].includes(s) && !certified(focus,i) ? 'pending' : s);
      // The dependencies can finish before the goal's own proof. Keep that
      // row pending until its submitted calculation has a kernel verdict too.
      if (school) for (const attempts of plans[focus]) {
        for (const attempt of attempts) {
          const i = attempt.witness;
          if (attempt.source && !audit.parts[focus][i].listed && states[i] === 'local')
            states[i] = cache.get(attempt.source) || 'pending';
        }
      }
      const elements = host.querySelectorAll('.g-row');
      for (const [i,state] of states.entries()) {
        if (!elements[i] || !res.checks[focus][i]?.ok || state === 'local') continue;
        if (state === 'verified' && audit.parts[focus][i].given) continue;
        const el = elements[i], verified = state === 'verified';
        el.dataset.state = verified ? 'ok' : state === 'unproved' || state === 'invalid' ? 'bad' : 'pending';
        el.dataset.scoped = String(verified);
        el.querySelector('.g-status').textContent = verified ? '✓' : el.dataset.state === 'bad' ? '✗' : '…';
        el.querySelector('.g-msg').textContent = verified ? message('אומת ב־Lean','Verified by Lean')
          : state === 'unsupported' ? message('אין עדיין תעודת Lean לשורה או לאחת האסמכתאות שלה.','A Lean certificate is unavailable for this row or one of its citations.')
          : state === 'pending' ? message('ממתין לאימות האסמכתאות ב־Lean.','Waiting for Lean to verify the citations.')
          : message('האסמכתאות אינן מוכיחות את הטענה.','The cited rows do not establish the claim.');
      }
      apply(outcomes(),states);
    }
    update();
    if (!explicit) return;
    const last = rows.length - 1;
    const interim =
      last >= 0 &&
      !audit.parts[focus][last]?.listed &&
      !jobs.some((j) => j.part === focus && j.witness === last) &&
      planRow(geo, problems[focus], rows, last);
    if (interim?.source) jobs.push({ ...interim, part: focus, intermediate: true });
    for (const [i,plan] of required[focus]) {
      if(plan?.source && !jobs.some(j=>j.source===plan.source))jobs.push({...plan,part:focus,witness:i,intermediate:true});
    }
    if (!jobs.length) {
      if (interim?.invalid || plans[focus].flat().some((p) => p.invalid))
        show(
          'rejected',
          message('האסמכתאות אינן מוכיחות את הטענה המבוקשת.', 'The cited rows do not establish the goal.')
        );
      else if (outcomes()[focus])
        show(
          'browser',
          fallbackMessage()
        );
      else if (rows.length && (school || audit.parts[focus].some(e=>e.listed)))
        show('browser', message('אין עדיין תעודת Lean לשורה הזאת.', 'No Lean certificate is available for this row yet.'));
      return;
    }
    const megabytes = jobs.some((job) => !job.core) ? 300 : 50;
    const checkingGoal = school && res.proved?.[focus];
    show(
      'checking',
      message(
        (checkingGoal ? 'הגעת ליעד. מש״ל יופיע כש־Lean יאמת את ההוכחה.' : 'Lean בודק את ההוכחה במכשיר.') +
          ' גודל ההורדה בטעינה ראשונה הוא עד כ־' + megabytes + ' מ״ב…',
        (checkingGoal ? 'You reached the goal. QED will appear once Lean verifies your proof.' : 'Lean is checking the proof on this device.') +
          ' The first download is up to about ' + megabytes + ' MB…'
      )
    );
    let unavailable = false, needsBrowser = false, needsWebView = false;
    try {
      const { runLean } = await import('./browser-lean.js?v=android-in-app-2');
      for (const job of jobs) {
        if (!current()) return;
        if (cache.has(job.source)) continue;
        if (school && Number.isInteger(job.witness)) {
          const row = job.witness + 1;
          const prefix = message('Lean בודק את שורה '+row+' ואת ההפניות שלה. ', 'Lean is checking row '+row+' and its citations. ');
          show('checking',prefix + (checkingGoal
            ? message('הגעת ליעד. מש״ל יופיע בסיום האימות.', 'You reached the goal. QED will appear when verification finishes.')
            : message('אפשר להמשיך לכתוב בהוכחה.', 'You can continue working on the proof.')));
        }
        const verdict = await verify(job, runLean);
        if (!current()) return;
        if (!verdict) {
          unavailable = true;
          continue;
        }
        permissions.clear();
        if (school) update();
      }
    } catch (error) {
      unavailable = true;
      needsBrowser = error?.message === 'school-proof-needs-browser';
      needsWebView = error?.message === 'android-webview-needs-update';
    }
    if (!current()) return;
    permissions.clear();
    const completed = outcomes();
    const elements = host.querySelectorAll('.g-row');
    const auditedStates = audit.states(cache)[focus];
    for (const job of jobs.filter((j) => j.part === focus && cache.get(j.source) === 'unproved' && auditedStates[j.witness] !== 'verified')) {
      const el = elements[job.witness];
      if (!el) continue;
      el.dataset.state = 'bad';
      el.dataset.scoped = 'false';
      el.querySelector('.g-status').textContent = '✗';
      el.querySelector('.g-msg').textContent = message(
        'הטענה לא הוכחה ב־Lean מהאסמכתאות שנבחרו.',
        'Lean could not prove this claim from the selected citations.'
      );
    }
    for (const job of jobs.filter((j) => j.part === focus && cache.get(j.source) === 'verified')) {
      for (const n of job.rows) {
        if (!['local','verified'].includes(auditedStates[n])) continue;
        const el = elements[n];
        if (!el) continue;
        if(required[focus].size && !certified(focus,n))continue;
        el.dataset.state = 'ok';
        el.dataset.scoped = 'true';
        el.querySelector('.g-status').textContent = '✓';
        el.querySelector('.g-msg').textContent = message('אומת ב־Lean', 'Verified by Lean');
      }
    }
    update();
    if (unavailable) {
      if (needsBrowser) {
        show('unavailable',message('כדי ש־Lean יאמת את השורות במכשיר הזה, לחצו על ״המשך עם ההוכחה שלי בדפדפן״. השורות וההפניות יועתקו מהטבלה.',
          'To verify these rows on this device, choose “Continue with my proof in the browser”. Your claims and citations will be copied.'));
        return;
      }
      show(
        'unavailable',
        needsWebView
          ? message('הטיוטה נשמרה. כדי לבדוק אותה כאן, עדכנו את Android System WebView בחנות Play ופתחו שוב את האפליקציה.', 'Your draft is saved. Update Android System WebView in the Play Store and reopen the app to check it here.')
          : message('Lean לא השלים את הבדיקה. ההוכחה נשמרה. ', 'Lean could not finish. Your draft is saved. ')
      );
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = message('בדיקה חוזרת', 'Retry check');
      retry.onclick = () => {
        if (current()) void check(rows, res, true, focus, apply);
      };
      status.append(retry);
    } else if (completed[focus] && audit.parts[focus].some((entry,i) => entry.listed && auditedStates[i] === 'verified' && res.checks[focus][i]?.goal) && plans[focus].length === 1) {
      show('verified',message('✓ Lean אימת את השימוש במשפט ואת האסמכתאות ליעד.', '✓ Lean verified the theorem application and its citations for the goal.'));
    } else if (school && completed[focus] &&
      plans[focus].some(goal => !goal.some(a => a.source && cache.get(a.source) === 'verified'))) {
      const verifiedGoals = plans[focus].filter(goal => goal.some(a => a.source && cache.get(a.source) === 'verified')).length;
      show('browser', verifiedGoals
        ? message('Lean אימת ' + verifiedGoals + ' מתוך ' + plans[focus].length + ' יעדים. בודק המשחק קיבל את הפתרון.',
          'Lean verified ' + verifiedGoals + ' of ' + plans[focus].length + ' goals. The game checker accepted the proof.')
        : fallbackMessage());
    } else if (
      completed[focus] &&
      jobs.some((job) => job.part === focus && !job.intermediate && cache.get(job.source) === 'verified')
    ) {
      show(
        'verified',
        message('✓ Lean אימת את ההוכחה ליעד במכשיר.', '✓ Lean verified the proof of the goal on this device.')
      );
    } else if (audit.parts[focus][last]?.listed && auditedStates[last] === 'verified')
      show('row-verified',message('✓ Lean אימת את האסמכתאות לשורה '+(last+1)+'.','✓ Lean verified the citations for row '+(last+1)+'.'));
    else if (interim?.source && cache.get(interim.source) === 'verified' && !audit.parts[focus][last]?.listed)
      show(
        'row-verified',
        message('✓ Lean אימת את שורה ' + (last + 1) + '.', '✓ Lean verified row ' + (last + 1) + '.')
      );
    else if (
      interim?.invalid ||
      plans[focus].flat().some((p) => p.invalid) ||
      jobs.some((job) => job.part === focus && cache.get(job.source) === 'unproved')
    )
      show(
        'rejected',
        message(
          'Lean לא הצליח להוכיח את הטענה מהשורות ומהאסמכתאות שהוזנו.',
          'Lean could not prove the claim from the submitted rows and citations.'
        )
      );
    else if (completed[focus])
      show(
        'browser',
        fallbackMessage()
      );
    else
      show(
        'in-progress',
        message('טרם הוכחו כל היעדים של הסעיף.', 'Some goals in this part still need a proof.')
      );
  }
  return { check, reset };
}
export { moduleFor };
