import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as geo from '../../website/assets/js/geo.js';
import {REASONS} from '../../website/assets/js/data.js';
import {examModel,checkExamProof} from '../assets/js/exam-proof.js';
import {citationAudit} from '../assets/js/citation-audit.js';
const samples=[
  ['035481-2021-6-q4','ב','△ABE ≅ △DCF'],
  ['035581-2019-8-q4','א(1)','△ACB ≅ △AFB'],
  ['035471-2026-8-q4',null,'△DAB ≅ △DAC'],
  ['035471-2023-8-q4',null,'OABC מלבן'],
  ['035581-2022-1-q4',null,'GB = 4GA'],
  ['035481-2022-2-q4',null,'√3AB = 2BD'],
  ['035581-2023-8-q4',null,'32S△CEB = 25S△DCE'],
];
for(const [id,label,text] of samples){
  const q=JSON.parse(fs.readFileSync(new URL('../data/q/'+id+'.json',import.meta.url)));
  const problems=q.parts.map(({record})=>{const p=geo.prepareProblem(JSON.parse(record.data),record.stage);p.allowed=Object.keys(REASONS);return p;});
  const rows=examModel(q.parts),i=rows.findIndex(r=>r.text===text && geo.isCurriculumReason(r.reason));
  assert(i>=0,id);
  function check(table){
    const {checks}=checkExamProof(geo,problems,table);
    const audit=citationAudit(geo,problems,table,checks);
    return audit.states(new Map(audit.jobs.map(j=>[j.source,'verified'])));
  }
  const states=check(rows),part=label?q.parts.findIndex(p=>p.label===label):states.findIndex(s=>s[i]==='verified');
  assert(part>=0 && states[part][i]==='verified',id+' has an untranslated dependency');
  const missing=rows.map((r,j)=>j===i?{...r,refs:[]}:r);
  assert.notEqual(check(missing)[part][i],'verified',id+' accepted missing citations');
}
console.log('Actual proofs have scoped certificates for right-triangle congruence, coordinates, division, radicals and area ratios.');
