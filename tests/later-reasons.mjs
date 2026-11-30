import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as geo from '../../website/assets/js/geo.js';
import { REASONS } from '../../website/assets/js/data.js';
import { playable } from '../../website/assets/js/qparse.js';
import { findTrigSubstitution } from '../../website/assets/js/trig-substitution.js';
import { applyLean } from '../../website/assets/js/lean-service.js';
import { checkExamProof } from '../assets/js/exam-proof.js';

const read = file => JSON.parse(readFileSync(new URL('../data/' + file, import.meta.url)));
const row = (text, reason, refs = []) => ({text,reason,refs});
const question = id => read('q/' + id + '.json');
function contexts(q, full = false) {
  return q.parts.map(({record}) => {
    const p = geo.prepareProblem(full ? playable(record, 'draft') : JSON.parse(record.data), record.stage);
    p.allowed = Object.keys(REASONS);
    return p;
  });
}
const localTick = r => r.ok && r.carriedFrom == null;
for (const full of [false, true]) {
  const check = (p, rows, focus) => full ? geo.checkProof(p[focus], rows).results : checkExamProof(geo,p,rows,focus,findTrigSubstitution).results;
  const q = question('035581-2019-8-q4'), p = contexts(q,full);
  for (const focus of [3,4]) {
    const r = check(p, [row('∢ACB = 90°','semicircle'),row('∢CBD = 90°','semicircle',[1])],focus);
    assert.equal(localTick(r[0]),true,'AB is a given diameter');
    assert.equal(localTick(r[1]),false,'AB does not establish CD as a diameter');
    assert.equal(r[1].msg.key,'diameterNeedsProof');
  }
  const worked = JSON.parse(q.parts[4].record.solution);
  assert.equal(localTick(check(p,[...worked,row('∢CAD = 90°','semicircle',[worked.length])],4).at(-1)),true);
  const circular = [row('∢CBD = 90°','semicircle')];
  const local = geo.checkProof(p[3],circular);
  applyLean(local,{rows:[{ok:true,goal:true}]},circular,p[3]);
  assert.equal(local.results[0].ok,false,'a verdict using full drawing hypotheses cannot override this part');
  const bisectors = contexts(question('035581-2019-6-q5'),full);
  for (const focus of [0,1]) {
    const rows = [row('ABCD מעוין','given'),row('∢BAC = ∢CAD','tangents_bisect'),
      row('∢BAM = ∢MAD','rh_diag_bisect',[1]),row('∢BAM = ∢MAD','tangents_bisect'),row('∢BAC = ∢CAD','rh_diag_bisect',[1])];
    assert.deepEqual(check(bisectors,rows,focus).map(localTick),[true,false,false,true,true]);
    if (!full) {
      assert.equal(checkExamProof(geo,bisectors,rows.slice(3,4),1).proved[1],false);
      assert.equal(checkExamProof(geo,bisectors,[rows[0],rows[3],rows[4]],1).proved[1],true);
    }
  }
  const circles = contexts(question('035571-2026-1-q5'),full);
  assert.deepEqual(check(circles,[row('PO = PB','radii'),row('PC = PB','radii')],1).map(localTick),[false,true]);
  for (const [id,lastEarly,claim] of [
    ['035371-2026-6-q4',1,'AB + BD = AD'], ['035371-2025-8-q3',2,'DG + GE = DE'],
    ['035481-2021-8-q5',0,'BD + DC = BC'], ['035371-2025-6-q3',0,'BD + DC = BC'],
    ['035471-2024-8-q4',1,'AE + EC = AC'],
  ]) {
    const parts = contexts(question(id),full), rows = [row(claim,'segment_add')];
    assert.equal(localTick(check(parts,rows,lastEarly)[0]),false,id);
    assert.equal(localTick(check(parts,rows,lastEarly+1)[0]),true,id);
  }
}

// Replay every later worked proof in each earlier context, including its original
// citations. A row imported from an earlier part is usable, with its origin shown.
let pairs = 0, tested = 0, carried = 0;
for (const entry of read('index.json').questions.filter(q => !q.sameAs)) {
  const q = question(entry.id), parts = contexts(q), full = contexts(q,true);
  for (let j = 1; j < q.parts.length; j++) {
    const rows = JSON.parse(q.parts[j].record.solution);
    for (let i = 0; i < j; i++) {
      const all = checkExamProof(geo,parts,rows,i,findTrigSubstitution);
      const prefix = checkExamProof(geo,parts.slice(0,i+1),rows,i,findTrigSubstitution);
      const separate = geo.checkProof(full[i],rows).results;
      assert.deepEqual(all.results.map(localTick),prefix.results.map(localTick),entry.id);
      for (const [k,r] of rows.entries()) {
        if (r.cons || r.reason === 'given') continue;
        const here = all.results[k], where = entry.id + '/' + q.parts[i].label + ' ' + r.text;
        if (here.carriedFrom != null) {
          assert(here.carriedFrom < i && localTick(all.checks[here.carriedFrom][k]),where);
          carried++;
        }
        if (r.refs.some(n => !all.results[n-1]?.ok)) assert(!localTick(here),where);
        if (r.refs.some(n => !separate[n-1]?.ok)) assert(!separate[k].ok,where);
        tested++;
      }
      pairs++;
    }
  }
}
console.log(pairs+' pairs of exam parts, '+tested+' worked rows, '+carried+' earlier-part results identified');
