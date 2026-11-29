import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as geo from '../../website/assets/js/geo.js';
import { REASONS } from '../../website/assets/js/data.js';
import { findTrigSubstitution } from '../../website/assets/js/trig-substitution.js';
import { checkExamProof, examModel } from '../assets/js/exam-proof.js';

const dir = new URL('../data/q/', import.meta.url);
let questions = 0, parts = 0;
for (const file of fs.readdirSync(dir)) {
  const q = JSON.parse(fs.readFileSync(new URL(file, dir)));
  if (q.sameAs) continue;
  const problems = q.parts.map(({ record }) => {
    const p = geo.prepareProblem(JSON.parse(record.data), record.stage);
    p.allowed = Object.keys(REASONS);
    return p;
  });
  const rows = examModel(q.parts);
  const result = checkExamProof(geo, problems, rows, 0, findTrigSubstitution);
  assert.ok(result.valid && result.proved.every(Boolean), q.id + ': ' +
    JSON.stringify(result.results.flatMap((r, i) => r.ok ? [] : [i + 1])) + ', goals ' + result.proved);
  questions++;
  parts += q.parts.length;
}
const simple = (givens, goal) => geo.prepareProblem({
  points: { A: [0,0], B: [3,0], C: [0,4] }, segments: ['AB','AC','BC'], config: [],
  givens: givens.map(claim => ({ claim })), goal
}, 'L01');
const pair = [simple(['AB = 2AC','AC = 3'], 'AB = 6'), simple(['AB = 6','BC = 4'], 'AB + BC = 10')];
const row = (text, reason, refs = []) => ({ text, reason, refs });
const proof = [row('AB = 2AC','given'),row('AC = 3','given'),row('AB = 6','algebra',[1,2]),row('BC = 4','given'),row('AB + BC = 10','algebra',[3,4])];
const accepted = rows => checkExamProof(geo, pair, rows).proved;
assert.deepEqual(accepted([]), [false, false]);
assert.deepEqual(accepted([row('AB = 6','given')]), [false, false]);
assert.deepEqual(accepted(proof.slice(0,3)), [true, false]);
assert.deepEqual(accepted(proof), [true, true]);
assert.deepEqual(accepted([row('AB = 6','given'),row('BC = 4','given'),row('AB + BC = 10','algebra',[1,2])]), [false,true]);
assert.deepEqual(accepted([...proof.slice(0,2), row('AB = 6','algebra',[1])]), [false,false]);
console.log(`${questions} questions, ${parts} proof goals and scoped-citation controls passed.`);
