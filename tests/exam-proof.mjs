import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as geo from '../../website/assets/js/geo.js';
import { REASONS } from '../../website/assets/js/data.js';
import { findTrigSubstitution } from '../../website/assets/js/trig-substitution.js';
import { checkExamProof, examModel } from '../assets/js/exam-proof.js';
import './given-scope.mjs';

const dir = new URL('../data/q/', import.meta.url);
const row = (text, reason, refs = []) => ({ text, reason, refs });
function prepare({ record }) {
  const p = geo.prepareProblem(JSON.parse(record.data), record.stage);
  p.allowed = Object.keys(REASONS);
  return p;
}
const summer = JSON.parse(fs.readFileSync(new URL('035571-2026-6-q4.json', dir)));
const summerParts = summer.parts.map(prepare);
for (const claim of ['EK ∥ BC', 'BC ∥ EK']) {
  const rows = [row(claim, 'given'), row('MK = ME', 'given')];
  for (const focus of [0, 1, 0]) {
    const result = checkExamProof(geo, summerParts, rows, focus);
    assert.equal(result.results[0].ok, focus === 1, claim + ' as a given in ' + summer.parts[focus].label);
    if (!focus) assert.equal(result.results[0].msg.key, 'notGiven');
    assert.equal(result.results[1].ok, true);
    assert.deepEqual(result.proved, [false, false, false, false]);
  }
}
let questions = 0, parts = 0;
for (const file of fs.readdirSync(dir)) {
  const q = JSON.parse(fs.readFileSync(new URL(file, dir)));
  if (q.sameAs) continue;
  const problems = q.parts.map(prepare);
  const rows = examModel(q.parts);
  const result = checkExamProof(geo, problems, rows, 0, findTrigSubstitution);
  assert.ok(result.valid && result.proved.every(Boolean), q.id + ': ' +
    JSON.stringify(rows.flatMap((_, i) => result.checks.some(part => part[i].ok) ? [] : [i + 1])) + ', goals ' + result.proved);
  questions++;
  parts += q.parts.length;
}
const simple = (givens, goal) => geo.prepareProblem({
  points: { A: [0,0], B: [3,0], C: [0,4] }, segments: ['AB','AC','BC'], config: [],
  givens: givens.map(claim => ({ claim })), goal
}, 'L01');
const pair = [simple(['AB = 2AC','AC = 3'], 'AB = 6'), simple(['AB = 6','BC = 4'], 'AB + BC = 10')];
const proof = [row('AB = 2AC','given'),row('AC = 3','given'),row('AB = 6','algebra',[1,2]),row('BC = 4','given'),row('AB + BC = 10','algebra',[3,4])];
const accepted = rows => checkExamProof(geo, pair, rows).proved;
assert.deepEqual(accepted([]), [false, false]);
assert.deepEqual(accepted([row('AB = 6','given')]), [false, false]);
assert.deepEqual(accepted(proof.slice(0,3)), [true, false]);
assert.deepEqual(accepted(proof), [true, true]);
const laterProof = [row('AB = 6','given'),row('BC = 4','given'),row('AB + BC = 10','algebra',[1,2])];
for (const focus of [0, 1]) {
  const result = checkExamProof(geo, pair, laterProof, focus);
  assert.deepEqual(result.results.map(r => r.ok), Array(3).fill(focus === 1));
  assert.deepEqual(result.proved, [false, true]);
}
assert.deepEqual(accepted([...proof.slice(0,2), row('AB = 6','algebra',[1])]), [false,false]);
console.log(`${questions} questions, ${parts} proof goals and scoped-citation controls passed.`);
