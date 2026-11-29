import { planPart, planRow, accepted } from './plane-proof.js';
import { L } from './shell.js';
const libraries = new Map();
async function proofLibrary(core) {
  const file = core ? 'Incidence.lean' : 'Geometry.lean';
  if (!libraries.has(file))
    libraries.set(
      file,
      fetch(new URL('../../lean/' + file, import.meta.url))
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
    const plans = problems.map((problem, i) => planPart(geo, problem, rows, res.checks[i]));
    const jobs = plans.flatMap((goals, part) =>
      goals
        .flat()
        .filter((p) => p.source)
        .map((job) => ({ ...job, part }))
    );
    const current = () => host.isConnected && version === token;
    function outcomes() {
      return plans.map((goals, part) =>
        goals.every((attempts, j) => {
          const local = res.checks[part].some((r) => r.ok && (j ? r.goalMatches?.includes(j) : r.goal));
          if (!attempts.length) return local;
          return attempts.some((a) => a.legacy || cache.get(a.source) === 'verified');
        })
      );
    }
    apply(outcomes());
    if (!explicit) return;
    const last = rows.length - 1;
    const interim =
      last >= 0 &&
      !jobs.some((j) => j.part === focus && j.witness === last) &&
      planRow(geo, problems[focus], rows, last);
    if (interim?.source) jobs.push({ ...interim, part: focus, intermediate: true });
    if (!jobs.length) {
      if (interim?.invalid || plans[focus].flat().some((p) => p.invalid))
        show(
          'rejected',
          message('האסמכתאות אינן מוכיחות את הטענה המבוקשת.', 'The cited rows do not establish the goal.')
        );
      else if (res.proved[focus])
        show(
          'browser',
          message('הסעיף נבדק בבודק הבגרות המובנה.', 'This part was checked by the exam checker.')
        );
      return;
    }
    const megabytes = jobs.some((job) => !job.core) ? 300 : 50;
    show(
      'checking',
      message(
        'Lean בודק את ההוכחה במכשיר. גודל ההורדה בטעינה ראשונה הוא עד כ־' + megabytes + ' מ״ב…',
        'Lean is checking the proof on this device. The first download is up to about ' + megabytes + ' MB…'
      )
    );
    let unavailable = false;
    try {
      const { runLean } = await import('./browser-lean.js');
      for (const job of jobs) {
        if (!current()) return;
        if (cache.has(job.source)) continue;
        const lib = await proofLibrary(job.core);
        const result = await runLean(job.core ? lib + '\n' + job.source : moduleFor(lib, job.source));
        if (!current()) return;
        if (
          !accepted(result) &&
          (!result.errors?.length ||
            result.errors.some((e) =>
              /unknown module prefix|failed to load|out of memory|heartbeat|timeout|maximum recursion depth/i.test(
                e
              )
            ))
        ) {
          unavailable = true;
          continue;
        }
        cache.set(job.source, accepted(result) ? 'verified' : 'unproved');
      }
    } catch {
      unavailable = true;
    }
    if (!current()) return;
    const completed = outcomes();
    apply(completed);
    const elements = host.querySelectorAll('.g-row');
    for (const job of jobs.filter((j) => j.part === focus && cache.get(j.source) === 'unproved')) {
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
        const el = elements[n];
        if (!el) continue;
        el.dataset.state = 'ok';
        el.dataset.scoped = 'true';
        el.querySelector('.g-status').textContent = '✓';
        el.querySelector('.g-msg').textContent = message('אומת ב־Lean', 'Verified by Lean');
      }
    }
    if (unavailable) {
      show(
        'unavailable',
        message('Lean לא השלים את הבדיקה. ההוכחה נשמרה. ', 'Lean could not finish. Your draft is saved. ')
      );
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = message('בדיקה חוזרת', 'Retry check');
      retry.onclick = () => {
        if (current()) void check(rows, res, true, focus, apply);
      };
      status.append(retry);
    } else if (
      completed[focus] &&
      jobs.some((job) => job.part === focus && !job.intermediate && cache.get(job.source) === 'verified')
    ) {
      show(
        'verified',
        message('✓ Lean אימת את ההוכחה ליעד במכשיר.', '✓ Lean verified the proof of the goal on this device.')
      );
    } else if (interim?.source && cache.get(interim.source) === 'verified')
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
        message('הסעיף נבדק בבודק הבגרות המובנה.', 'This part was checked by the exam checker.')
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
