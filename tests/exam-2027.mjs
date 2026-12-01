import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {papers2027,reviewType,reviewNote,sampleId,examGuide} from '../topics/exam-2027.js';
const catalog=JSON.parse(readFileSync(new URL('../topics/catalog.json',import.meta.url)));
const ids=new Set(catalog.papers.flatMap(p=>p.questions.map(q=>p.id+'-q'+q.number)));
assert.deepEqual(Object.values(papers2027).map(p=>p.time),[90,135,135,210,120,225,150]);
for(const unit of [3,4,5]) assert.equal(Object.values(papers2027).filter(p=>p.unit===unit).reduce((a,p)=>a+p.weight,0),100);
for(const [code,p] of Object.entries(papers2027)){
  assert(ids.has(sampleId(code)));
  assert.equal(reviewType(sampleId(code)),'sample');
  for(const lang of ['he','en']){
    globalThis.document={documentElement:{lang}};
    const card=examGuide(p.unit,code);
    for(const text of [code,p.regular[lang==='en'?1:0],p.adapted[lang==='en'?1:0],sampleId(code)]) assert(card.includes(text),text);
  }
}
assert.equal(reviewType('035172-2022-8-q3'),''); // Earlier grade permits tilings.
assert.equal(reviewType('035381-2021-2-q5'),'note');
assert.equal(reviewType('035571-2023-6-q2'),'note');
assert.equal(reviewType('035472-2025-1-q1'),''); // Four-unit arithmetic sequences remain in scope.
assert(reviewNote('035471-2022-6-q1').includes('code=035472'));
const counts={};
for(const id of ids){const type=reviewType(id);if(type)counts[type]=(counts[type]||0)+1;}
console.log(ids.size+' archive entries checked. '+JSON.stringify(counts));
