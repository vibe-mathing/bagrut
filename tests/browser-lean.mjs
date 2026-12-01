import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as geo from '../../website/assets/js/geo.js';
import { REASONS, PROBLEMS } from '../../website/assets/js/data.js';
import { bearingPlan } from '../assets/js/bearing-proof.js';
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
const school = (stage, n) => geo.prepareProblem({
  ...structuredClone(PROBLEMS[stage].find(p => p.n === n)),
  schoolGeometry: true, allowed: Object.keys(REASONS)
}, stage);
const crossing = school('L01', 1);
const rows = [
  {text:'∢AOC=40', reason:'given', refs:[]},
  {text:'∢AOC=∢BOD', reason:'vert_angles', refs:[]},
  {text:'∢BOD=40', reason:'algebra', refs:[1,2]}
];
const checks = geo.checkProof(crossing, rows).results;
const verticals = bearingPlan(geo, crossing, rows, checks, 2, crossing.goal);
assert.deepEqual(verticals.rows, [0,1,2]);
assert.match(verticals.source, /rayAngle/);
assert.doesNotMatch(verticals.source, /\b(?:axiom|sorry|admit)\b/);
assert.equal(bearingPlan(geo,{...crossing,config:[]},rows,checks,2,crossing.goal),null);
const wrong = [...rows.slice(0,2), {...rows[2], text:'∢BOD=41'}];
assert.equal(bearingPlan(geo,crossing,wrong,geo.checkProof(crossing,wrong).results,2,crossing.goal),null);
const halfAngle = school('L01', 8);
const goalRow = {text:'∢BOD = 66°',reason:'algebra',refs:[1,2,4,5]};
const studentRows = [
  ...halfAngle.solution.slice(0,2),
  {text:'∢COE = 33°',reason:'algebra',refs:[1,2]},
  {text:'∢DOB = ∢COA',reason:'vert_angles',refs:[]},
  {text:'∢COA = ∢AOE + ∢COE',reason:'angle_add',refs:[]},
  goalRow, {...goalRow}
];
const submitted = geo.checkProof(halfAngle,studentRows);
assert.equal(submitted.solvedAt,5);
const [first,repeat] = planPart(geo,halfAngle,studentRows,submitted.results)[0];
assert(first.source);
assert.equal(first.source,repeat.source);
assert.deepEqual(first.rows,[0,1,3,4,5]);
assert.deepEqual(repeat.rows,[0,1,3,4,6]);
const missingVerticals = [...studentRows.slice(0,5),{...goalRow,refs:[1,2,5]}];
assert.equal(geo.checkProof(halfAngle,missingVerticals).solvedAt,-1);
const congruence = school('L02', 2);
const kiteRows = [
  {text:'AB=AD',reason:'given',refs:[]}, {text:'CB=CD',reason:'given',refs:[]},
  {text:'AC=AC',reason:'common_side',refs:[]}, {text:'ABC≅ADC',reason:'SSS',refs:[1,2,3]},
  {text:'∢BAC=∢DAC',reason:'cpct_angle',refs:[4]}
];
assert.match(planRow(geo,congruence,kiteRows,4).source,/cosineOfSides/);
const height = school('L11', 10);
const area = planRow(geo,height,[
  {text:'AB ⊥ AC',reason:'given',refs:[]},
  {text:'S△ABC = AB*AC/2',reason:'tri_area',refs:[1]}
],1);
assert.match(area.source,/perpendicularFact := \(perpSwap h0\)/);
const bisected = school('L03',7);
const altitude = [
  {text:'AB=AC',reason:'given',refs:[]},
  {text:'∢BAD=∢DAC',reason:'given',refs:[]},
  {text:'AD ⊥ BC',reason:'iso_median',refs:[1,2]}
];
assert.match(planRow(geo,bisected,altitude,2).source,/oppositeFromSAS/);
const trigonometry = school('L11',11);
const ratios = [
  {text:'∢ACB=90°',reason:'given',refs:[]},
  {text:'sin∢BAC=BC/AB',reason:'sin_def',refs:[1]}
];
assert.match(planRow(geo,trigonometry,ratios,1).source,/rightRatios/);
assert.equal(planRow(geo,trigonometry,[ratios[0],{...ratios[1],refs:[]}],1),null);
console.log('Browser Lean goal, scope, notation, citation and kernel-audit controls passed.');
