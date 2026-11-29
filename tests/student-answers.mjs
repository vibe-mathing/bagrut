import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as geo from '../../website/assets/js/geo.js';
import { REASONS } from '../../website/assets/js/data.js';
import { acceptsConclusion } from '../../website/assets/js/proof-conclusion.js';
import { citationNumbers, checkExamProof } from '../assets/js/exam-proof.js';
import { partVerdicts, checkStep } from '../trigonometry/answers.js';

const read = path => JSON.parse(fs.readFileSync(new URL(path,import.meta.url)));
const bank = file => read('../trigonometry/activities/'+file+'.json');
function exercise(id, i) {
  const record = read('../data/q/'+id+'.json').parts[i].record;
  const p = geo.prepareProblem(JSON.parse(record.data),record.stage);
  p.allowed = Object.keys(REASONS);
  const rows = JSON.parse(record.solution);
  return {rows, check: proof => checkExamProof(geo,[p],proof)};
}
const ships = exercise('035371-2022-6-q4',3);
for (const [text,credit] of [['BC/3 > BD/5',true],['BC/3 < BD/5',false],['BC/3 > BD/4',false]]) {
  const rows = structuredClone(ships.rows);
  rows.at(-1).text = text;
  assert.equal(ships.check(rows).proved[0],credit,text);
}
const ribbon = exercise('035172-2022-1-q3',3);
for (const [text,refs,ok] of [['0.78·20 = 15.6',[7],true],['0.78·20 = 15.6',[1],false],
  ['1·15.6 = 15.6',[7],false],['0.78·20 = 15.7',[7],false]]) {
  const result = ribbon.check([...ribbon.rows.slice(0,-1),{text,reason:'algebra',refs}]);
  assert.equal(result.proved[0],ok,text);
}
const { playable } = await import('../../website/assets/js/qparse.js');
const stored = read('../data/q/035172-2022-1-q3.json').parts[3].record;
const full = geo.prepareProblem(playable(stored,'draft'),stored.stage);
full.examMode = true;
const priceRows = [...ribbon.rows.slice(0,-1),{text:'0.78·20 = 15.6',reason:'algebra',refs:[7]}];
assert.equal(geo.checkProof(full,priceRows.slice(0,-1)).solvedAt,-1);
assert.equal(geo.checkProof(full,priceRows).solvedAt,7);
const independent = [{text:'1=2',reason:'algebra',refs:[]},
  ...ribbon.rows.map(r=>({...r,refs:r.refs.map(n=>n+1)}))];
assert.equal(ribbon.check(independent).results[0].ok,false);
assert(ribbon.check(independent).proved[0]);
independent.at(-1).refs.push(1);
assert.equal(ribbon.check(independent).proved[0],false);
assert.deepEqual(citationNumbers('1, 3–5',7),[1,3,4,5]);
for (const bad of ['1,,3','1-1000000','3-1','1abc3']) assert.deepEqual(citationNumbers(bad,7),[0]);
const area={fields:['x','y','z','w'],perimeter:34};
assert(acceptsConclusion(area,['17-5','5','7','10']));
assert(!acceptsConclusion(area,['17-5','5','5','12']));
const right=exercise('035571-2024-6-q5',0);
const direct=[right.rows[0],right.rows[1],right.rows[3],
  {text:'AP = k*sinβ/sin(α + β)',reason:'algebra',refs:[1,2,3]}];
assert(right.check(direct).proved[0]);
assert(!right.check([...direct.slice(0,-1),{...direct.at(-1),refs:[1,2]}]).proved[0]);
const ap=geo.prepareProblem(JSON.parse(read('../data/q/035571-2024-6-q5.json').parts[0].record.data),'L11');
const exams=right.check(direct);
assert.equal(geo.expressionWitness(ap,exams.checks[0],direct),4);
assert.equal(geo.expressionWitness(ap,right.check(right.rows).checks[0],right.rows),null);
const noEvidence=[...direct.slice(0,-1),{...direct.at(-1),refs:[1,2]}];
assert.equal(geo.expressionWitness(ap,right.check(noEvidence).checks[0],noEvidence),null);
const sub=right.check([...right.rows,{text:'AP = k*sinβ/sin(α + β)',reason:'algebra',refs:right.rows.map((_,i)=>i+1)}]);
assert(sub.results.at(-1).ok);
assert(!right.check([...right.rows,{text:'AP = k*sinβ/sin(α - β)',reason:'algebra',refs:right.rows.map((_,i)=>i+1)}]).results.at(-1).ok);
const sets=bank('other')['035582-2024-8-q3'].parts[3];
assert(partVerdicts(sets,['67.5','16','22.5','-16']).every(Boolean));
assert(!partVerdicts(sets,['67.5','-16','22.5','16']).every(Boolean));
const spatial=bank('spatial-vectors')['035582-2018-6-q2'].parts[1].steps;
assert(checkStep(spatial[0],'(4,4,3)+s(-8,2,-6)'));
assert(!checkStep(spatial[0],'(4,4,3)+s(0,0,0)'));
assert(checkStep(spatial[1],'(2,a,0)+t(4,-2a,4)'));
assert(!checkStep(spatial[1],'(2,a,0)+t(4,2a,4)'));
assert(!checkStep(spatial[1],'(2,a,1)+t(4,-2a,4)'));
const sides=bank('worked-exams')['035571-2022-1-q1ג'].parts[1].steps;
for (const side of sides.slice(0,2)) assert(!checkStep(side,'0',[],'pi/2+1e-10'));
console.log('Exam credit, units of price, supporting rows, algebraic notation, unordered paired answers and affine lines passed.');
