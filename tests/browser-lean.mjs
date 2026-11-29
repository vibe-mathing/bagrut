import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as geo from '../../website/assets/js/geo.js';
import { REASONS } from '../../website/assets/js/data.js';
import { checkExamProof } from '../assets/js/exam-proof.js';
import { planPart, planRow, accepted } from '../assets/js/plane-proof.js';

function fixture(id, part) {
  const question = JSON.parse(fs.readFileSync(new URL('../data/q/' + id + '.json', import.meta.url)));
  const { record } = question.parts[part];
  const problem = geo.prepareProblem(JSON.parse(record.data), record.stage);
  problem.allowed = Object.keys(REASONS);
  return { problem, rows: JSON.parse(record.solution) };
}
const kite = fixture('035581-2018-6-q5', 2);
function goals(rows) {
  return planPart(geo, kite.problem, rows, checkExamProof(geo, [kite.problem], rows).results)[0];
}
const proof = goals(kite.rows)[0];
assert.equal(proof.core, true);
assert.match(proof.source, /coreKite model/);
assert.deepEqual(proof.rows, [0, 1, 2]);
assert.equal(goals([...kite.rows.slice(0, 2), { ...kite.rows[2], refs: [1] }])[0].invalid, true);
assert.equal(
  goals([...kite.rows.slice(0, 2), { ...kite.rows[2], reason: 'given', refs: [] }])[0].invalid,
  true
);
assert.equal(goals([...kite.rows.slice(0, 2), { ...kite.rows[2], refs: [2, 3] }])[0].invalid, true);
const algebra = fixture('035571-2026-8-q1ד', 1);
const shortened = algebra.rows.slice(0, 5);
assert.deepEqual(planRow(geo, algebra.problem, shortened, 4).rows, [2, 3, 4]);
shortened[4] = { ...shortened[4], text: 'CB=CA²', refs: [4] };
const missing = planRow(geo, algebra.problem, shortened, 4);
assert.deepEqual(missing.rows, [3, 4]);
assert.doesNotMatch(missing.source, /len pA pB = 1/);
shortened[4] = { ...shortened[4], text: 'AC²=BC / (AB-AB)' };
assert.equal(planRow(geo, algebra.problem, shortened, 4), null);
const audit = (output, errors = [], exitCode = 0) => accepted({ output, errors, exitCode });
assert(audit("'_private.0.examGoal' depends on axioms: [propext, Classical.choice, Quot.sound]"));
assert(!audit("'_private.0.examGoal' depends on axioms: [sorryAx]"));
assert(!audit("'another' does not depend on any axioms"));
assert(!audit("'examGoal' depends on axioms: [unverifiedRule]"));
assert(!audit("'examGoal' does not depend on any axioms", ['error: unsolved goals'], 1));
console.log('Browser Lean goal, scope, notation, citation and kernel-audit controls passed.');
