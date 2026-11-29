import assert from 'node:assert/strict';
import * as geo from '../../website/assets/js/geo.js';
import { findTrigSubstitution } from '../../website/assets/js/trig-substitution.js';
import { checkExamProof } from '../assets/js/exam-proof.js';

const angle = '∢ACB = 90°';
const row = (text, reason = null, refs = []) => ({ text, reason, refs });
function problem(givens, goal, extra = {}) {
  return geo.prepareProblem({
    points: { A: [0,0], C: [12,0], B: [12,5] }, segments: ['AB','AC','BC'], config: [],
    givens: givens.map(claim => ({claim})), goal, ...extra
  }, 'L11');
}
const check = (parts, rows, focus = 0) => checkExamProof(geo, parts, rows, focus, findTrigSubstitution);
for (const [fn, name, sides, value, lengths, wrong] of [
  ['sin', 'BAC', 'BC/AB', '5/13', ['BC = 5', 'AB = 13'], '12/13'],
  ['cos', 'BAC', 'AC/AB', '12/13', ['AC = 12', 'AB = 13'], '5/13'],
  ['tan', 'ABC', 'AC/BC', '2.4', ['AC = 12', 'BC = 5'], '5/12']
]) {
  const term = fn + '(' + name + ')';
  const goal = term + ' = ' + value;
  const part = problem([angle, ...lengths], goal);
  const definition = term + ' = ' + sides;
  const rows = [row(definition), row(goal, 'algebra', [1])];
  const res = check([part], rows);
  assert.deepEqual(res.proved, [true]);
  assert.deepEqual(res.results.map(r => [r.n, r.ok]), [[1,true],[2,true]]);
  assert.ok(res.results[1].trigSteps.some(s => s.reason === fn + '_def'));
  assert.deepEqual(rows[1].refs, [1]);
  assert.equal(check([part], [row(goal, fn + '_def')]).valid, true);
  assert.equal(check([part], [row(term + ' = ' + wrong)]).valid, false);
  assert.equal(check([part], [row(goal, 'given')]).valid, false);
  assert.equal(check([part], [row(goal, null, [2])]).valid, false);
  assert.equal(check([part], [row(term + ' = ' + sides.split('/').reverse().join('/'))]).valid, false);
  assert.equal(check([problem(lengths,goal)], [row(definition)]).valid, false);
  assert.equal(check([problem([angle],goal)], [row(definition)]).valid, true);
  assert.equal(check([problem([angle,lengths[0]],goal)], [row(goal)]).valid, false);
}

const known = problem([angle, 'AB = 13', 'BC = 5'], 'cos(ABC) = 5/13', {rounding:{min:2}});
const missing = problem([angle, 'AB = 13'], known.goal);
const decimal = row('cos(ABC) = 0.38');
assert.deepEqual(check([known], [decimal]).proved, [true]);
assert.deepEqual(check([known], [row('cos(ABC) = 0.4')]).proved, [false]);
assert.deepEqual(check([missing, known], [row(known.goal)], 1).proved, [false, true]);
assert.deepEqual(check([known, missing], [row(known.goal)]).proved, [true, false]);

const needsProof = problem([angle, 'BC = 5', 'AC = 2.4BC'], 'tan(ABC) = 12/5');
const prefix = [row('BC = 5','given'), row('AC = 2.4BC','given'), row('AC = 12','algebra',[1,2])];
assert.ok(check([needsProof], [...prefix, row(needsProof.goal, null, [3])]).valid);
assert.equal(check([needsProof], [row(needsProof.goal), ...prefix]).results[0].ok, false);
assert.equal(check([needsProof], [...prefix.slice(0,2), row('AC = 12','given'), row(needsProof.goal)]).results[3].ok, false);
const blocked = check([known], [row(known.goal), row('AB = 20','given'), row('BC = 20','algebra',[2])]);
assert.equal(blocked.results[2].msg.vars.n, 2);
const badCitation = check([known], [row(known.goal), row('AB = 3','algebra',[1])]);
assert.equal(badCitation.results[1].msg.vars.rows, '1');
const alsoGoal = problem([angle, 'AB = 13', 'BC = 5'], known.goal, { additionalGoals: [angle] });
assert.deepEqual(check([alsoGoal], [row(known.goal)]).proved, [false]);
assert.deepEqual(check([alsoGoal], [row(known.goal), row(angle,'given')]).proved, [true]);
console.log('Embedded trig: all three ratios and values, visible citations, part scope, rounding, dependency edits and goal credit passed.');
