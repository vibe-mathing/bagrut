import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { formulaReference } from '../assets/js/formula-reference.js';

const directory = process.env.LEANGAME_WEBSITE
  ? pathToFileURL(path.resolve(process.env.LEANGAME_WEBSITE, 'trigonometry') + path.sep)
  : new URL('../../website/trigonometry/', import.meta.url);
const json = async url => JSON.parse(await readFile(url, 'utf8'));
const { loadTrigReference } = await import(new URL('reference.js', directory));
const { geometryFormulas } = await import(new URL('../assets/js/geometry-formulas.js', directory));
const school = [...await loadTrigReference(file => json(new URL(file, directory))), ...geometryFormulas];
const published = await json(new URL('../data/trigonometry-theorems.json', import.meta.url));
assert.deepEqual(published, school, 'Rebuild the Bagrut catalog after the school reference changes.');
const byId = new Map(school.map(row => [row.id, row]));
assert.equal(byId.size, school.length, 'Formula links must have unique IDs.');

// Trigonometry and Geometry, five-unit Ministry formula sheet, p. 2, in print order.
const printed = [
  'sin_neg', 'cos_neg', 'supp_sin', 'supp_cos', 'cofunction_sin', 'cofunction_cos',
  'sin_two_mul', 'cos_two_mul_difference', 'cos_two_mul', 'cos_two_mul_eq_one_sub',
  'sin_add', 'sin_sub', 'cos_add', 'cos_sub',
  'sin_sub_sin', 'sin_add_sin', 'cos_sub_cos', 'cos_add_cos',
  'law_sines_2r', 'law_cosines', 'area_sine', 'triangle_area_two_angles',
  'circle_area', 'circle_circumference', 'arc_length_radians', 'sector_area_radians',
];
for (const id of printed) assert(byId.get(id)?.units.includes(5), id);
const area = byId.get('triangle_area_two_angles');
assert.equal(area.formula, 'S = a² · sin β · sin γ / (2 · sin α)');
assert.equal(area.equivalent, 'S = a² · sin β · sin γ / (2 · sin(β + γ))');
assert.match(area.source, /5-MATH-Formula_NEW\.pdf#page=2$/);
for (const lang of ['he', 'en']) {
  globalThis.document = { documentElement: { lang } };
  const html = formulaReference(published);
  for (const row of published) {
    assert(row.title[lang] && row.condition[lang] && row.formula && row.source, row.id);
    assert(html.includes('id="th-formula-' + row.id + '"'), row.id);
  }
}
console.log(`${school.length} searchable references, including all ${printed.length} formula-sheet entries.`);
