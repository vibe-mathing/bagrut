import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as geo from '../../website/assets/js/geo.js';
import { REASONS } from '../../website/assets/js/data.js';
import { playable } from '../../website/assets/js/qparse.js';
import { checkExamProof } from '../assets/js/exam-proof.js';

const read = file => JSON.parse(readFileSync(new URL('../data/' + file, import.meta.url)));
const index = read('index.json').questions;
const canonical = new Map(index.filter(q => !q.sameAs).map(q => [q.id, q]));
const counts = {questions: canonical.size, aliases: 0, parts: 0, laterRejected: 0, ownAccepted: 0};
// First available part in the exam itself. These expectations do not come
// from the editor records, so copying a premise into an earlier record fails.
const fromPaper = {
  '035172-2023-8-q3': [['BC = 5', 'ב'], ['BD = 13', 'ד']],
  '035481-2025-1-q4': [['OCFB דלתון', 'ב'], ['S△AOB = 4S△CFB', 'ד']],
  '035481-2026-8-q5': [['ACDE ריבוע', 'ב'], ['S△ABC = 25', 'ב']],
  '035571-2026-6-q4': [['EK ∥ BC', 'ב'], ['BC ∥ EK', 'ב'], ['OM ∥ AC', 'ג']],
};
for (const id of Object.keys(fromPaper)) assert(canonical.has(id), id);

for (const entry of index) {
  const question = read('q/' + entry.id + '.json');
  if (entry.sameAs) {
    assert.equal(question.sameAs, entry.sameAs);
    assert(canonical.has(entry.sameAs), entry.id);
    counts.aliases++;
    continue;
  }
  const data = question.parts.map(part => JSON.parse(part.record.data));
  const prepare = (p, i) => {
    const problem = geo.prepareProblem(p, question.parts[i].record.stage);
    problem.allowed = Object.keys(REASONS);
    return problem;
  };
  const embedded = data.map(prepare);
  const full = question.parts.map((part, i) => prepare(playable(part.record, 'draft'), i));
  const givens = data.map(p => p.givens.map(g => g.claim));
  const written = question.parts.map(({record}) =>
    JSON.parse(record.solution).filter(row => row.reason === 'given').map(row => row.text));
  const examples = (fromPaper[entry.id] || []).map(([text, label]) => {
    const first = question.parts.findIndex(part => part.label === label);
    assert(first >= 0, entry.id + '/' + label);
    return {text, first};
  });
  for (const [i, problem] of embedded.entries()) {
    counts.parts++;
    const candidates = [...new Set([...givens.slice(i).flat(), ...written.slice(i).flat(), ...examples.map(e => e.text)])];
    const rows = candidates.map(text => ({text, reason: 'given', refs: []}));
    const table = checkExamProof(geo, embedded, rows, i).results;
    const separate = geo.checkProof(full[i], rows).results;
    const own = new Set(problem.givensParsed.map(geo.claimKey));
    for (const [n, text] of candidates.entries()) {
      const parsed = geo.parseClaim(text, problem);
      const expected = parsed.ok && own.has(geo.claimKey(parsed.claim));
      const where = entry.id + '/' + question.parts[i].label + ': ' + text;
      assert.equal(table[n].ok, expected, 'shared table ' + where);
      assert.equal(separate[n].ok, expected, 'full player ' + where);
      const example = examples.find(e => e.text === text);
      if (example && i <= example.first) assert.equal(expected, i === example.first, 'exam source ' + where);
      if (givens[i].includes(text)) {
        assert(expected, 'stated given ' + where);
        counts.ownAccepted++;
      } else if (!expected && givens.slice(i + 1).some(part => part.includes(text))) counts.laterRejected++;
    }
  }
}
console.log('Whole-bank Given checks in both players:', counts);
