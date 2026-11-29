import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkStep, numberValue } from './answers.js';

const indexUrl = new URL('./inventory.json', import.meta.url);
const folder = new URL('./activities/', import.meta.url);
const read = url => JSON.parse(readFileSync(url, 'utf8'));
const hasText = value => typeof value === 'string' ? !!value.trim()
  : ['he', 'en'].every(lang => typeof value?.[lang] === 'string' && value[lang].trim());

export function checkActivities(questions, write = false) {
  const indexed = new Map(questions.map(q => [q.id, q]));
  const entries = new Map();
  for (const file of readdirSync(folder)) {
    assert.match(file, /^[a-z0-9-]+\.json$/);
    const bank = read(new URL(file, folder));
    for (const [id, exercise] of Object.entries(bank)) {
      assert(!entries.has(id), 'Duplicate activity ' + id);
      const q = indexed.get(id);
      assert(q && !q.playId, 'Unexpected activity ' + id);
      const slug = file.slice(0, -5);
      if (write) q.activity = slug;
      assert.equal(q.activity, slug, id);
      entries.set(id, exercise);
    }
  }
  for (const q of questions) {
    if (!q.playId) assert(entries.has(q.id), 'Missing playable activity ' + q.id);
    if (q.activity) assert(entries.has(q.id), 'Missing activity destination ' + q.id);
  }
  let parts = 0, steps = 0, aliases = 0;
  for (const [id, exercise] of entries) {
    if (exercise.sameAs) {
      assert.deepEqual(Object.keys(exercise), ['sameAs'], id);
      const original = entries.get(exercise.sameAs);
      if (write) indexed.get(id).sameAs = exercise.sameAs;
      assert.equal(indexed.get(id).sameAs, exercise.sameAs, id);
      assert(original?.parts && !original.sameAs, 'Broken activity alias ' + id);
      assert.equal(indexed.get(exercise.sameAs).topic, indexed.get(id).topic, id);
      aliases++;
      continue;
    }
    assert(hasText(exercise.intro) && exercise.parts?.length, id);
    for (const part of exercise.parts) {
      const where = id + ' / ' + part.label;
      assert(part.label && hasText(part.prompt) && hasText(part.solution) && part.steps?.length, where);
      if (part.figure) {
        assert.match(part.figure.file, /^[a-z0-9-]+\.svg$/, where);
        assert(hasText(part.figure.alt) && existsSync(new URL('./figures/' + part.figure.file, import.meta.url)), where);
      }
      parts++;
      for (const step of part.steps) {
        assert(hasText(step.ask), where);
        assert.equal(['options', 'value', 'range'].filter(k => Object.hasOwn(step, k)).length, 1, where);
        assert(!checkStep(step, '') && !checkStep(step, undefined), where);
        if (step.options) {
          assert(step.options.length >= 2 && step.options.every(x => typeof x === 'string' && x.trim()), where);
          assert.equal(new Set(step.options).size, step.options.length, where);
          assert(Number.isInteger(step.correct) && step.correct >= 0 && step.correct < step.options.length, where);
          step.options.forEach((opt, i) => assert.equal(checkStep(step, opt), i === step.correct, where));
        } else if (step.range) {
          const { lo, hi, openLo, openHi } = step.range;
          assert(Number.isFinite(lo) && Number.isFinite(hi) && hi > lo, where);
          assert(checkStep(step, (hi + lo) / 2), where);
          assert.equal(checkStep(step, lo), !openLo, where);
          assert.equal(checkStep(step, hi), !openHi, where);
          assert(!checkStep(step, hi + 1), where);
        } else {
          const x = numberValue(step.value);
          assert(Number.isFinite(x), where + ' invalid numeric answer ' + step.value);
          assert(checkStep(step, step.value) && checkStep(step, String(x)), where);
          assert(!checkStep(step, String(x + Math.max(10, Math.abs(x)))), where);
          if (step.min != null) {
            assert(Number.isInteger(step.min) && step.min >= 0 && step.min <= 12, where);
            assert(checkStep(step, x.toFixed(step.min)), where);
          }
        }
        steps++;
      }
    }
  }
  return { occurrences: entries.size, distinct: entries.size - aliases, parts, steps };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const inventory = read(indexUrl);
  const write = process.argv.includes('--write');
  const stats = checkActivities(inventory.questions, write);
  if (write) {
    // Keep one record per line for review alongside the source inventory.
    const lines = rows => rows.map(row => JSON.stringify(row)).join(',\n');
    writeFileSync(fileURLToPath(indexUrl), '{\n"papers":[\n' + lines(inventory.papers) +
      '\n],\n"questions":[\n' + lines(inventory.questions) + '\n]\n}\n');
  }
  console.log(stats);
}
