import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkStep } from '../trigonometry/answers.js';

const read = name => JSON.parse(readFileSync(new URL('../trigonometry/activities/' + name + '.json', import.meta.url)));
const functions = read('functions');
const vectors = read('spatial-vectors');
const other = read('other');

const sketch = functions['035482-2017-6-q3'].parts[2].steps[0];
const refs = sketch.sketch.layers;
const jitter = refs.map(layer => ({ holes: layer.holes, paths: layer.paths.map(path =>
  path.map(([x,y]) => [x, Math.min(1,Math.max(0,y+0.007))])) }));
assert(checkStep(sketch, JSON.stringify(jitter)), 'a hand-drawn approximation');
assert(!checkStep(sketch, JSON.stringify([{ paths: refs[0].paths[0].map(p=>[p]), holes: [] }])), 'isolated dots');
assert(!checkStep(sketch, JSON.stringify([{ paths: [[[0,0.5],[1,0.5]]], holes: [] }])), 'unrelated curve');
const banks = [functions,read('functions-571'),other,read('worked-exams')];
const sketches = banks.flatMap(bank=>Object.values(bank).flatMap(v=>(v.parts || []).flatMap(p=>p.steps.filter(s=>s.sketch))));
const withHole = sketches.find(s=>s.sketch.layers.some(l=>l.holes.length));
assert(!checkStep(withHole, JSON.stringify(withHole.sketch.layers.map(l=>({...l,holes:[]})))), 'removable discontinuity');
const paired = sketches.find(s=>s.sketch.layers.length===2);
assert(!checkStep(paired, JSON.stringify(paired.sketch.layers.slice(0,1))), 'second curve required');

const regular = other['035582-2020-6-q3'].parts[2].steps.find(s=>s.multiple);
for (const sides of [9,12,27,99]) assert(checkStep(regular,String(sides)));
for (const sides of [6,8,10.5]) assert(!checkStep(regular,String(sides)));
const [,,apex,angle,reflection] = vectors['035582-2021-1-q2'].parts[1].steps;
const answers = ['', '', '(1.5,3.5,3.5)'];
assert(checkStep(apex, answers[2]));
assert(!checkStep(apex, '(-1.5,3.5,0.5)'));
assert(checkStep(angle, 'acosd(9/sqrt(24.75*18))', answers));
assert(checkStep(reflection, '(-4.5,3.5,-2.5)', answers));
assert(!checkStep(reflection, '(-3,3.5,-1)', answers));
const base = Object.values(vectors).flatMap(v=>(v.parts || []).flatMap(p=>p.steps)).find(s=>s.spatial==='volumeBase');
assert(checkStep(base,'(2,0,4), (0,2,4)'));
assert(checkStep(base,'(0,2,4), (-2,4,4)'));
assert(!checkStep(base,'(0,2,4), (0,2,4)'));
assert(!checkStep(base,'(2,0,4), (0,2,5)'));
console.log(sketches.length + ' source sketches and open mathematical examples checked.');
