import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = async path => JSON.parse(await readFile(new URL('../' + path, import.meta.url), 'utf8'));
const [catalog, archive, proofs] = await Promise.all([
  read('topics/catalog.json'), read('trigonometry/inventory.json'), read('data/index.json'),
]);
const activityIds = new Set(archive.questions.filter(q => q.activity).map(q => q.id));
const proofIds = new Set(proofs.questions.map(q => q.id));
const paperIds = new Set();
const indexed = new Map();
for (const p of catalog.papers) {
  assert(!paperIds.has(p.id), p.id);
  paperIds.add(p.id);
  const numbered = new Set();
  for (const q of p.questions) {
    const id = p.id + '-q' + q.number;
    assert(!indexed.has(id), id);
    indexed.set(id,q);
    numbered.add(parseInt(q.number,10));
    assert(q.title && q.topics.length && q.topics.every(t => catalog.topics[t]?.he && catalog.topics[t]?.en), id);
    assert.equal(new Set(q.topics).size,q.topics.length,id);
    assert(Number.isInteger(q.page) && q.page > 0, id);
    assert(new URL(q.sourceUrl || p.sourceUrl).protocol === 'https:', id);
    if (p.arabicUrl) assert(q.arabicPage > 0, id);
    if (p.level === 3 && p.curriculum !== 'old') assert(['society','spatial','financial'].includes(q.cluster), id);
    else assert(catalog.chapters[q.chapter]?.he && catalog.chapters[q.chapter]?.en, id);
    if (q.practice) {
      const [route, target] = q.practice.split('/');
      assert(route === 'q' ? proofIds.has(target) : route === 'trigonometry' && activityIds.has(target), id);
    }
  }
  assert.deepEqual([...numbered],Array.from({length:numbered.size},(_,i)=>i+1),p.id);
}
for (const p of archive.papers) assert(paperIds.has([p.code,p.year,p.moed].join('-')));
for (const q of archive.questions) {
  const item = indexed.get(q.id);
  assert(item?.practice && item.topics.includes('trig'),q.id);
  assert.equal(item.page,q.page,q.id);
}
for (const q of proofs.questions) assert.equal(indexed.get(q.id)?.practice,'q/' + q.id,q.id);
console.log(`${paperIds.size} exam papers, ${indexed.size} question entries and all existing practice links checked.`);
