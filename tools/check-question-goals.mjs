// Check the distributed records through both players, including incomplete but valid proofs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkProof, prepareProblem } from '../../website/assets/js/geo.js';
import { playable } from '../../website/assets/js/qparse.js';
import { REASONS } from '../../website/assets/js/data.js';
import { acceptsConclusion } from '../../website/assets/js/proof-conclusion.js';

const read = file => JSON.parse(fs.readFileSync(new URL('../data/' + file, import.meta.url), 'utf8'));
const index = read('index.json').questions;
const bank = new Map(index.map(q => [q.id,q]));
let parts = 0, multiple = 0, conclusions = 0, omissions = 0;
const issues = [];
for (const item of index) {
  const question = read('q/' + item.id + '.json');
  if (question.sameAs) {
    assert(bank.has(question.sameAs) && !bank.get(question.sameAs).sameAs, item.id);
    continue;
  }
  for (const [i,part] of question.parts.entries()) {
    const where = item.id + '/' + part.label;
    const rec = part.record, data = JSON.parse(rec.data), rows = JSON.parse(rec.solution);
    parts++;
    const draft = playable(rec, 'draft');
    for (const source of [data,draft]) {
      const p = prepareProblem(source, rec.stage);
      p.allowed = Object.keys(REASONS);
      const proof = checkProof(p, rows);
      if (proof.solvedAt < 0 || proof.results.some(r => !r.ok)) {
        issues.push(where + ' ' + (source === draft ? 'full player' : 'Bagrut') + ' ' +
          proof.results.filter(r => !r.ok).map(r => r.n + ' ' + JSON.stringify(r.msg)).join(' / '));
        continue;
      }
      if (source === data && p.additionalGoals?.length) {
        multiple++;
        for (let g = 0; g <= p.additionalGoals.length; g++) {
          // Remove every witness for this target, and rows relying on a removed citation.
          const keep = new Map(), partial = [];
          for (const [n,row] of rows.entries()) {
            const verdict = proof.results[n];
            if ((g === 0 ? verdict.goal : verdict.goalMatches?.includes(g)) || row.refs.some(ref => !keep.has(ref))) continue;
            partial.push({ ...row, refs: row.refs.map(ref => keep.get(ref)) });
            keep.set(n + 1, partial.length);
          }
          assert.equal(checkProof(p, partial).solvedAt, -1, where + ' accepted a missing target ' + g);
          omissions++;
        }
      }
    }
    if (data.conclusion) {
      conclusions++;
      const s = data.conclusion;
      assert.deepEqual(draft.conclusion, s);
      assert(!acceptsConclusion(s, []), where);
      if (s.options) s.options.forEach((v,n) => assert.equal(acceptsConclusion(s,[v]), n === s.correct, where));
      else {
        for (const values of s.solutions || [s.example]) assert(acceptsConclusion(s,values), where);
        assert(!acceptsConclusion(s, s.fields.map(() => '')), where);
      }
    }
    if (item.id === '035571-2026-8-q4' && i === 0)
      assert.deepEqual(new Set([data.goal, ...data.additionalGoals]), new Set(['∢AEB = 60°','∢BEC = 60°','∢CED = 60°']));
    if (item.id === '035172-2023-8-q3' && i === 0) {
      for (const pair of [['15/2','19/2',12,5],[1,16,3,14]]) assert(acceptsConclusion(data.conclusion, pair));
      for (const pair of [[5,12,12,5],[0,17,1,16],[1,16,3,15]]) assert(!acceptsConclusion(data.conclusion, pair));
    }
  }
}
assert.deepEqual(issues, []);
console.log(`${parts} parts, ${multiple} with multiple proof goals, ${omissions} omitted targets rejected, ${conclusions} final responses`);
