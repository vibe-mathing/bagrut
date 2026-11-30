// Builds the bagrut site's data from questions/**.json, running every part through the teacher
// editor's own pipeline (the LEANgame website's qparse.js and geo.js):
//
//   words + drawing ─buildReview→ review ─reviewReport→ checks ─buildProblem→ problem ─checkProof(solution)→ solved?
//
//   node tools/build.mjs                 build everything, write data/, print a report (exit 1 if a part fails)
//   node tools/build.mjs --check <path>  check one question file (or a folder) and print every row
//
// The website repo must sit next to this one (../website), as in C:\Users\Os\Desktop\Claude\LEANgame.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ministryNames } from './ministry-names.mjs';
import { proofSignatures } from '../assets/js/progress.js';
// The website's modules: ../website next to this repo, or LEANGAME_WEBSITE (to check against another copy).
const WEB = pathToFileURL(path.resolve(process.env.LEANGAME_WEBSITE || path.join(path.dirname(fileURLToPath(import.meta.url)), '../../website')) + '/assets/js/').href;
const { buildReview, reviewReport, buildProblem, validateProblem } = await import(WEB + 'qparse.js');
const { prepareProblem, checkProof } = await import(WEB + 'geo.js');
const { REASONS, STAGES } = await import(WEB + 'data.js');
const { validConclusion } = await import(WEB + 'proof-conclusion.js');
const { geometryFormulas } = await import(WEB + 'geometry-formulas.js');
const trigDir = new URL('../../trigonometry/', WEB);
const { loadTrigReference } = await import(new URL('reference.js', trigDir));

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const QDIR = path.join(ROOT, 'questions');
const OUT = path.join(ROOT, 'data');

const SITTING = { 1: 'חורף', 2: 'חורף נבצרים', 3: 'חורף מאוחר', 6: 'קיץ', 8: 'קיץ מועד ב', 9: 'מועד מיוחד (קיץ)' };
const pdfUrl = (q) => `https://meyda.education.gov.il/sheeloney_bagrut/${q.year}/${q.moed}/HEB/${String(q.code).replace(/^0/, '')}.PDF`;
const keyUrl = (q) => `https://meyda.education.gov.il/sheeloney_bagrut/pitronot_bagrut/${q.year}/${q.moed}/pitron-${q.code}-00-HEB.pdf`;

function listJson(p) {
  if (!fs.existsSync(p)) return [];
  if (fs.statSync(p).isFile()) return p.endsWith('.json') ? [p] : [];
  return fs.readdirSync(p).flatMap((x) => listJson(path.join(p, x))).sort();
}

// One part through the editor: the problem the player runs and the checker's verdict on the solution.
export function buildPart(part, q) {
  const ed = part.editor;
  const quiet = console.error;
  console.error = () => {};
  try {
    const review = buildReview(ed.drawing, ed.text, { title: `${q.title} · ${part.label}` });
    const rep = reviewReport(review, ed.drawing);
    if (ed.goal) review.goal = { claim: ed.goal };
    const problem = buildProblem({ ...review, config: rep.config, statedCircleMembers: true }, ed.drawing);
    if (ed.pendingCollinear) {
      for (const t of ed.pendingCollinear) {
        if (!/^[A-Z]{3}$/.test(t) || new Set(t).size !== 3 || ![...t].every(p => problem.points[p])) {
          throw new Error('Invalid unproved point on line: ' + t);
        }
      }
      problem.pendingCollinear = ed.pendingCollinear;
    }
    problem.title = { he: `${q.title} · סעיף ${part.label}`, en: '' };
    problem.intro = { he: part.ask || '', en: '' };
    if (ed.axisLines) problem.axisLines = ed.axisLines;
    if (ed.appliedPrice) problem.appliedPrice = ed.appliedPrice;
    if (ed.names) problem.names = ed.names;
    if (ed.goal) problem.goal = ed.goal;
    if (ed.additionalGoals) problem.additionalGoals = ed.additionalGoals;
    if (part.conclusion) problem.conclusion = part.conclusion;
    if (ed.marks) problem.marks = ed.marks;
    if (ed.rounding) problem.rounding = ed.rounding;
    if (ed.mixedUnits) problem.mixedUnits = true;
    const stored = JSON.parse(JSON.stringify(problem));
    const errors = [];
    const unknown = (review.unknown || []).map((u) => u.src);
    if (unknown.length) errors.push(`the editor did not understand: ${unknown.join(' / ')}`);
    for (const e of rep.errors || []) if (!(ed.goal && e.key === 'noGoal') && e.key !== 'unknown') errors.push(`review: ${e.key}${e.claim ? ' ' + e.claim : ''}`);
    for (const e of validateProblem({ ...stored, names: ed.names })) errors.push(`problem: ${e.key}${e.claim ? ' ' + e.claim : ''}`);
    const prepared = prepareProblem(JSON.parse(JSON.stringify(stored)), part.stage || 'L11');
    prepared.allowed = Object.keys(REASONS);
    if (!prepared.goalParsed) errors.push(`goal not readable: ${prepared.goal}`);
    for (const [i, claim] of (prepared.otherGoalsParsed || []).entries()) {
      if (!claim) errors.push(`goal not readable: ${ed.additionalGoals[i]}`);
    }
    const rows = (part.solution || []).map((r) => ({ text: r.text || '', reason: r.reason, refs: r.refs || [], ...(r.cons ? { cons: r.cons } : {}) }));
    const res = checkProof(prepared, rows);
    const validAnswer = !part.conclusion || validConclusion(part.conclusion);
    if (!validAnswer) errors.push('invalid final response');
    res.results.forEach((r, i) => {
      if (r.numeric) rows[i].method = r.rounded ? 'rounded' : 'numeric';
    });
    const rowReport = res.results.map((r, i) => ({ n: i + 1, text: rows[i].text, reason: rows[i].reason, refs: rows[i].refs, ok: r.ok, msg: r.ok ? null : r.msg, numeric: !!r.numeric, rounded: !!r.rounded }));
    if (res.solvedAt < 0) errors.push(res.blocked ? 'the goal row is reached, but an earlier row is wrong' : 'the solution never reaches the goal');
    rowReport.filter((r) => !r.ok).forEach((r) => errors.push(`row ${r.n} ✗ ${r.text} [${r.reason}] ${JSON.stringify(r.msg)}`));
    return { stored, rows, rowReport, solved: validAnswer && res.solvedAt >= 0 && rowReport.every((r) => r.ok), errors, givens: review.givens.map((g) => g.claim), goal: prepared.goal };
  } finally { console.error = quiet; }
}

function loadQuestion(file) {
  const q = JSON.parse(fs.readFileSync(file, 'utf8'));
  q.code = String(q.code).padStart(6, '0');
  q.id = q.id || `${q.code}-${q.year}-${q.moed}-q${q.number}`;
  q.sitting = q.sitting || SITTING[q.moed] || `מועד ${q.moed}`;
  q.pdf = q.pdf || { url: pdfUrl(q), page: q.page || 1 };
  if (q.hasKey !== false && !q.answersPdf) q.answersPdf = { url: keyUrl(q) };
  return q;
}

function checkOne(file, verbose) {
  const q = loadQuestion(file);
  const parts = [];
  let ok = true;
  for (const part of q.parts || []) {
    if (q.sameAs) break;
    const b = buildPart(part, q);
    ok = ok && b.solved;
    parts.push({ part, b });
    if (verbose) {
      console.log(`\n${q.id} סעיף ${part.label}: ${b.solved ? 'SOLVED' : 'NOT SOLVED'}   goal: ${b.goal}`);
      console.log(`  givens: ${b.givens.join(' | ')}`);
      b.rowReport.forEach((r) => console.log(`  ${r.ok ? '✓' : '✗'} ${r.n}. ${r.text}  [${r.reason}${r.refs.length ? ' ' + r.refs.join(',') : ''}]${r.ok ? '' : '  → ' + JSON.stringify(r.msg)}`));
      b.errors.filter((e) => !e.startsWith('row ')).forEach((e) => console.log(`  ! ${e}`));
    }
  }
  return { q, parts, ok };
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--check') {
    const files = listJson(path.resolve(args[1] || QDIR));
    let bad = 0;
    for (const f of files) { const r = checkOne(f, true); if (!r.ok) bad++; }
    console.log(`\n${files.length - bad}/${files.length} questions fully solved`);
    process.exit(bad ? 1 : 0);
  }
  // BAGRUT_LEVELS=5,4: publish only these levels (the others are still being built)
  const levels = (process.env.BAGRUT_LEVELS || '').split(',').filter(Boolean).map(Number);
  const files = listJson(QDIR).filter((f) => !levels.length || levels.includes(Number(path.relative(QDIR, f).split(path.sep)[0])));
  const index = [];
  const used = new Map();
  const failures = [];
  fs.mkdirSync(path.join(OUT, 'q'), { recursive: true });
  for (const f of files) {
    const { q, parts, ok } = checkOne(f, false);
    const out = { ...q, parts: (q.parts || []).map((p, i) => {
      const b = parts[i] && parts[i].b;
      if (!b) return { label: p.label, ask: p.ask, answer: p.answer, explain: p.explain, gap: p.gap || null };
      for (const r of b.rows) {
        if (!r.reason || !REASONS[r.reason]) continue;
        if (!used.has(r.reason)) used.set(r.reason, new Set());
        used.get(r.reason).add(q.id);
      }
      return {
        label: p.label, ask: p.ask, answer: p.answer, explain: p.explain, gap: p.gap || null, stage: p.stage || 'L11', solved: b.solved,
        record: { title: b.stored.title.he, stage: p.stage || 'L11', source: JSON.stringify({ text: p.editor.text, drawing: p.editor.drawing, names: p.editor.names || null, goal: p.editor.goal || null }), data: JSON.stringify(b.stored), solution: JSON.stringify(b.rows) },
      };
    }) };
    if (!ok) failures.push(q.id);
    fs.writeFileSync(path.join(OUT, 'q', `${q.id}.json`), JSON.stringify(out));
    index.push({ id: q.id, level: q.level, code: q.code, curriculum: q.curriculum, year: q.year, moed: q.moed, sitting: q.sitting, number: q.number, title: q.title, type: q.type, sameAs: q.sameAs || null, parts: (q.parts || []).length, solved: ok,
      signatures: out.parts.map(p => p.record ? proofSignatures(p.record.data) : null) });
  }
  // every theorem in the catalog, with the bagrut questions that use it
  const stageName = Object.fromEntries(STAGES.map((s) => [s.id, s.name.he]));
  const reasons = Object.entries(REASONS).map(([id, r]) => ({
    id, ...(r.listNumber && { number: r.listNumber, part: r.listPart }), stage: r.stage, stageName: r.stage ? stageName[r.stage] || r.stage : 'בסיס',
    ...(r.ministry && { ministry: r.ministry }), ...(r.searchAliases && { aliases: r.searchAliases }),
    kind: r.kind, lean: r.lean, name: ministryNames[id] ?? r.name.he, short: r.short.he,
    statement: r.statement.he, nameEn: r.name.en, shortEn: r.short.en, statementEn: r.statement.en,
    used: used.has(id) ? [...used.get(id)].sort() : [],
  }));
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ built: new Date().toISOString().slice(0, 10), questions: index }));
  const theorems = reasons.filter(r => r.number || r.ministry)
    .sort((a, b) => a.number && b.number ? a.number - b.number || a.part.localeCompare(b.part, 'he')
      : a.number ? -1 : b.number ? 1 : a.ministry.section - b.ministry.section);
  fs.writeFileSync(path.join(OUT, 'proof-reasons.json'), JSON.stringify(reasons.filter(r => !r.number && !r.ministry)));
  const formulas = await loadTrigReference(async file => JSON.parse(await fs.promises.readFile(new URL(file, trigDir), 'utf8')));
  fs.writeFileSync(path.join(OUT, 'trigonometry-theorems.json'), JSON.stringify([...formulas, ...geometryFormulas]));
  fs.writeFileSync(path.join(OUT, 'theorems.json'), JSON.stringify(theorems));
  console.log(`${index.length} questions, ${index.filter((x) => x.solved).length} fully solved; ${theorems.length} theorem entries, ${used.size} reasons used by the questions`);
  if (failures.length) { console.log('not solved:', failures.join(', ')); process.exit(1); }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) await main();
