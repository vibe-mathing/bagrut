import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkActivities } from './check-activities.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const read = file => JSON.parse(readFileSync(path.join(dir, file), 'utf8'));
const { papers, questions } = read('inventory.json');
const bank = new Map(read('../data/index.json').questions.map(q => [q.id, q]));
const paperId = p => [p.code, p.year, p.moed].join('-');
const sources = new Map(papers.map(p => [paperId(p), p]));
assert.equal(sources.size, papers.length, 'Duplicate source paper');
assert.equal(new Set(questions.map(q => q.id)).size, questions.length, 'Duplicate question ID');

for (const p of papers) {
  assert([3, 4, 5].includes(p.level));
  assert.match(p.code, /^0\d{5}$/);
  assert.equal(p.sourceUrl, `https://meyda.education.gov.il/sheeloney_bagrut/${p.year}/${p.moed}/HEB/${Number(p.code)}.PDF`);
  assert.equal(typeof p.hasKey, 'boolean');
}

for (const q of questions) {
  const p = sources.get(paperId(q));
  assert(p, q.id);
  assert.equal(q.level, p.level, q.id);
  assert.equal(q.id, `${paperId(q)}-q${q.number}`);
  assert(Number.isInteger(q.page) && q.page > 0, q.id);
  assert.equal(q.sourceUrl, `${p.sourceUrl}#page=${q.page}`, q.id);
  assert(q.title && q.titleEn, q.id);
  assert(['plane', 'spatial', 'functions', 'other'].includes(q.topic), q.id);
  if (q.playId) {
    const canonical = bank.get(q.playId);
    assert(canonical?.solved && canonical.parts > 0 && !canonical.sameAs, q.playId);
    const origin = bank.get(q.id);
    assert.equal(origin?.sameAs || origin?.id, q.playId, q.id);
    const source = read(`../data/q/${q.id}.json`);
    assert.equal(source.page, q.page, q.id);
    assert.equal(source.pdf.url, p.sourceUrl, q.id);
  }
  if (q.worked) {
    for (const lang of ['he', 'en']) {
      assert(q.worked.prompt[lang] && q.worked.answer[lang], q.id);
      assert(q.worked.steps[lang]?.length && q.worked.steps[lang].every(Boolean), q.id);
    }
  }
}

// The private source archive is available in the shared project checkout.
// A standalone public checkout can still check all published links and player targets.
const archive = path.resolve(dir, '../../high school/מבחני בגרות');
if (existsSync(archive)) {
  const scanned = new Set();
  for (const level of ['3', '4', '5']) {
    for (const code of readdirSync(path.join(archive, level), { withFileTypes: true })) {
      if (!code.isDirectory()) continue;
      const files = new Set(readdirSync(path.join(archive, level, code.name)));
      for (const file of files) {
        const match = /^(\d{4})-(\d+)_([\w-]+)\.pdf$/.exec(file);
        if (!match || file.endsWith('_answers.pdf')) continue;
        const id = [code.name, match[1], match[2]].join('-');
        const p = sources.get(id);
        assert(p, `Missing source paper ${id}`);
        assert.equal(p.level, Number(level), id);
        assert.equal(p.hasKey, files.has(file.replace('.pdf', '_answers.pdf')), id);
        scanned.add(id);
      }
    }
  }
  assert.deepEqual(scanned, new Set(sources.keys()), 'Source inventory differs from archive');
}

const indexed = new Set(questions.map(q => q.id));
for (const q of bank.values()) {
  if (q.type.includes('טריגונומטריה')) assert(indexed.has(q.id), `Missing bank question ${q.id}`);
}
const activities = checkActivities(questions);
console.log(`${papers.length} papers, ${questions.length} occurrences, ${questions.filter(q => q.playId).length} proof game links, ${activities.occurrences} activity links (${activities.distinct} unique, ${activities.parts} parts, ${activities.steps} steps), ${questions.filter(q => q.worked).length} bilingual worked solutions`);
