import { L, esc } from './shell.js';

// One key per part so two tabs can finish different parts independently. The full
// LEANgame player writes the same key when it checks a Bagrut proof.
const prefix = 'bagrut.solved.';
const session = new Map();
const key = (id, part) => prefix + id + '/' + part;
function read(k) {
  try { return localStorage.getItem(k) || session.get(k); } catch { return session.get(k); }
}
export const partSolved = (id, part) => !!read(key(id, part));
export function markPart(id, part, total) {
  const k = key(id, part);
  session.set(k, String(total));
  try { localStorage.setItem(k, String(total)); } catch { /* Remain playable in this tab. */ }
}
export function questionSolved(id, total = Number(read(key(id, 0)))) {
  if (!Number.isInteger(total) || total < 1) return false;
  for (let i = 0; i < total; i++) if (!partSolved(id, i)) return false;
  return true;
}
export const solvedBadge = (part = false) => `<span class="badge earned">✓ ${L({ he: part ? 'נפתר' : 'נפתרה', en: 'Solved' })}</span>`;
export const nextLink = href => href ? `<p class="question-nav"><a class="btn-ghost" href="${esc(href)}">${L({ he: 'השאלה הבאה', en: 'Next question' })}</a></p>` : '';

// Earlier full-game drafts were saved under a hash of the serialized problem.
// The hash uses UTF-16 code units, as in LEANgame's qbank.js.
export function draftSignature(data) {
  let h = 5381;
  for (let i = 0; i < data.length; i++) h = ((h * 33) ^ data.charCodeAt(i)) >>> 0;
  return data.length + '-' + h.toString(36);
}
export function proofSignatures(data) {
  const signature = draftSignature(data);
  const problem = JSON.parse(data);
  const signatures = [signature];
  const expression = problem.conclusion?.expressionAnswer;
  if (expression?.formula) {
    if (expression.rounding) delete problem.conclusion;
    else problem.conclusion.expressionAnswer = {quantity:expression.quantity,parameters:expression.parameters};
    signatures.push(draftSignature(JSON.stringify(problem)));
  }
  if (problem.conclusion?.expressionAnswer) {
    delete problem.conclusion.expressionAnswer;
    signatures.push(draftSignature(JSON.stringify(problem)));
    if (Object.keys(problem.names || {}).length === 1 && /^S[△□]/.test(problem.names.S || '')) {
      delete problem.names;
      signatures.push(draftSignature(JSON.stringify(problem)));
    }
  }
  if (problem.axisLines || problem.appliedPrice) {
    delete problem.axisLines;
    delete problem.appliedPrice;
    signatures.push(draftSignature(JSON.stringify(problem)));
  }
  if (problem.mixedUnits) {
    delete problem.mixedUnits;
    signatures.push(draftSignature(JSON.stringify(problem)));
  }
  return signatures.length === 1 ? signature : signatures;
}
export function restoreProofHistory(questions) {
  let saved;
  try { saved = JSON.parse(localStorage.getItem('lg.tqSolved')); } catch { return; }
  if (!saved) return;
  for (const q of questions) {
    q.signatures?.forEach((entry, i) => {
      const signatures = Array.isArray(entry) ? entry : [entry];
      if (!partSolved(q.id, i) && signatures.some(sig => sig && Array.isArray(saved[sig]?.rows) && saved[sig].rows.length)) {
        markPart(q.id, i, q.parts);
      }
    });
  }
}
