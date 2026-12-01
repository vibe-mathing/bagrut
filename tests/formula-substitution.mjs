import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as geo from '../../website/assets/js/geo.js';
import {REASONS} from '../../website/assets/js/data.js';
import {sheetRows,sheetReasonId,sheetExample} from '../../website/assets/js/sheet-formulas.js';
import {planRow} from '../assets/js/plane-proof.js';
import {checkExamProof} from '../assets/js/exam-proof.js';
const reason='triangle_area_two_angles';
async function exam(id,label) {
  const q=JSON.parse(await readFile(new URL('../data/q/'+id+'.json',import.meta.url),'utf8'));
  const part=q.parts.find(p=>p.label===label);
  const problem=geo.prepareProblem(JSON.parse(part.record.data),part.record.stage);
  problem.allowed=Object.keys(REASONS);
  return problem;
}
const jan=await exam('035581-2022-1-q5','ג');
const menuRows=sheetRows.map(r=>sheetReasonId(r.id)).map(reason=>({text:sheetExample(reason,jan),reason,refs:[]}));
assert.equal(menuRows.length,26);
assert(checkExamProof(geo,[jan],menuRows).results.every(row=>row.ok));
const claim='S△AFD=AD²*sin∢FAD*sin∢ADF/(2*sin∢AFD)';
function check(problem,rows) {
  return checkExamProof(geo,[problem],rows).results.at(-1).ok;
}
for (const [text,valid] of [[claim,true],[claim.replace('sin∢AFD)','sin(∢FAD+∢ADF))'),true],
  [claim.replace('/(2','/(3'),false],[claim.replace('sin∢AFD)','sin∢ADF)'),false]]) {
  const rows=[{text,reason,refs:[]}];
  assert.equal(check(jan,rows),valid,text);
  const plan=planRow(geo,jan,rows,0);
  assert.match(plan.source,/areaTwoAngles pA pF pD/);
  assert.deepEqual(plan.rows,[0]);
  assert(!plan.source.includes('sorry'));
}
const summer=await exam('035571-2023-6-q4','ה');
const numeric=[{text:'AB=4',reason:'given',refs:[]},
  {text:'S△ABF=4^2*sin∢BAF*sin∢ABF/(2*sin∢AFB)',reason,refs:[1]}];
assert(check(summer,numeric));
assert.deepEqual(planRow(geo,summer,numeric,1).rows,[0,1]);
assert(!check(summer,[numeric[0],{...numeric[1],refs:[]}]));
assert(!check(summer,[numeric[0],{...numeric[1],text:numeric[1].text.replace('4^2','5^2')}]));
console.log('Exam proof rows, cited side values and Lean plans passed for January 2022 and summer 2023.');
