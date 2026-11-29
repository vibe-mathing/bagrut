import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { guidedHints, proofHints } from '../assets/js/hints.js';

const json = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
const theorems = new Map(json('data/theorems.json').map(t => [t.id, t]));
const check = (hints, where) => {
  assert.ok(hints.length > 0 && hints.length <= 12, where);
  for (const hint of hints) assert.ok(hint.he.trim() && hint.en.trim(), where);
};
let proofs = 0, activities = 0;
for (const q of json('data/index.json').questions.filter(q => !q.sameAs)) {
  for (const part of json('data/q/' + q.id + '.json').parts) {
    check(proofHints(part.record, theorems), q.id + '/' + part.label);
    proofs++;
  }
}
const banks = new Map();
for (const q of json('trigonometry/inventory.json').questions.filter(q => q.activity && !q.sameAs)) {
  if (!banks.has(q.activity)) banks.set(q.activity, json('trigonometry/activities/' + q.activity + '.json'));
  for (const part of banks.get(q.activity)[q.id].parts) {
    check(guidedHints(part, q.topic), q.id + '/' + part.label);
    activities++;
  }
}
check(proofHints({ data: '{}', solution: '[{"text":"AB=1","reason":"given"}]' }, theorems), 'given-only proof');
const part = json('data/q/035571-2026-8-q1ד.json').parts[1];
assert.match(proofHints(part.record, theorems)[0].he, /פיתגורס/);
const numeric = { steps: [{ask:'SO',value:'10'}], solution: {he:'במשולש SOC היתר הוא SC. מתקבל SO = 10.',en:'SC is the hypotenuse of triangle SOC. Thus SO = 10.'} };
const hints = guidedHints(numeric, 'spatial');
assert.match(hints[0].he, /SC/);
assert.ok(hints.every(h => !(h.he + h.en).includes('10')));
console.log(`${proofs} proof parts and ${activities} distinct guided parts have bilingual hints.`);
