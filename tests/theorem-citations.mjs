import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {citationAudit} from '../assets/js/citation-audit.js';
import {checkExamProof} from '../assets/js/exam-proof.js';
const geo=await import(process.env.LEANGAME_WEBSITE
  ? pathToFileURL(resolve(process.env.LEANGAME_WEBSITE,'assets/js/geo.js'))
  : new URL('../../website/assets/js/geo.js',import.meta.url));
const quad={A:[0,0],B:[4,0],C:[5,3],D:[1,3]};
function problem(givens,goal,points=quad) {
  return geo.prepareProblem({points,config:[],segments:[],givens:givens.map(claim=>({claim})),goal},'L11');
}
const rows=['AB∥DC','AB=DC'].map(text=>({text,reason:'given',refs:[]}));
rows.push({text:'ABCD מקבילית',reason:'par_eq_pg',refs:[2,1]});
const ps=[problem(['AB∥DC'],'ABCD מקבילית'),problem(['AB∥DC','AB=DC','AD=BC'],'ABCD מקבילית')];
const audit=(problems,proof)=>{
  const res=checkExamProof(geo,problems,proof);
  return citationAudit(geo,problems,proof,res.checks);
};
const good=audit(ps,rows);
assert.equal(good.states(new Map())[1][2],'pending');
const cache=new Map(good.jobs.map(j=>[j.source,'verified']));
assert.equal(good.states(cache)[0][2],'invalid','later given cannot establish an earlier goal');
assert.equal(good.states(cache)[1][2],'verified');
assert.equal(audit(ps,[rows[0],{...rows[1],text:'AD=BC'},rows[2]]).states(cache)[1][2],'invalid');
for (const refs of [[],[1],[1,3],[1,0],[1,4]]) {
  assert.equal(audit(ps,[...rows.slice(0,2),{...rows[2],refs}]).states(cache)[1][2],'invalid',String(refs));
}
const chain=[...rows,{text:'AB=DC',reason:'para_sides',refs:[3]}];
const multi=audit(ps,chain);
const last=multi.parts[1][3].source;
assert(last);
assert.equal(multi.states(new Map([[last,'verified']]))[1][3],'pending','a valid implication cannot certify an unproved premise');
assert.equal(multi.states(new Map([[last,'verified'],[multi.parts[1][2].source,'unproved']]))[1][3],'unproved');
console.log('Citation scope, wrong pair, missing, future, self, edited, and dependent rows passed.');
