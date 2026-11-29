// From bagrut/: node tools/check-drawings.mjs
import fs from 'node:fs';
import { answerDecimals, parseClaim, prepareProblem } from '../../website/assets/js/geo.js';
import { angDeg, claimErrors, drawingScale, solveDrawing } from '../../website/assets/js/qparse.js';

const data = new URL('../data/', import.meta.url);
const read = name => JSON.parse(fs.readFileSync(new URL(name, data), 'utf8'));
const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const errors = [];
let openings = 0, parts = 0, givens = 0, marks = 0;

// Length covered along AB, as a fraction of AB. Longer segments and adjacent subsegments
// count too. An angle needs the start of each ray. A tick needs the entire marked segment.
function covered(p, a, b) {
  const [x, y] = p.points[a], [bx, by] = p.points[b];
  const dx = bx - x, dy = by - y, length2 = dx * dx + dy * dy;
  const intervals = [];
  for (const seg of p.segments) {
    const offsets = [...seg].map(n => [p.points[n][0] - x, p.points[n][1] - y]);
    if (offsets.some(([u, v]) => Math.abs(u * dy - v * dx) > length2 * 1e-6)) continue;
    const [lo, hi] = offsets.map(([u, v]) => (u * dx + v * dy) / length2).sort((a, b) => a - b);
    intervals.push([lo, hi]);
  }
  let end = 0;
  for (const [lo, hi] of intervals.sort((a, b) => a[0] - b[0])) {
    if (lo > end + 1e-6) break;
    end = Math.max(end, hi);
  }
  return end;
}

function geometry(drawing, report) {
  const points = solveDrawing(drawing), names = Object.keys(points);
  if (names.length !== drawing.pts.length) report('Repeated point name');
  for (const [i, n] of names.entries()) {
    if (!points[n].every(Number.isFinite)) report('Invalid coordinates for ' + n);
    if (names.slice(0, i).some(m => distance(points[n], points[m]) < 1e-9)) report('Coincident points at ' + n);
  }
  for (const [a, b] of [...drawing.segs, ...drawing.circs.map(c => [c.o, c.r])]) {
    if (!points[a] || !points[b] || a === b) report('Invalid segment or circle radius ' + a + b);
  }
  return points;
}

function checkIllustration(drawing, decor, points, report) {
  const has = name => Object.hasOwn(points, name);
  const polygon = names => names.length >= 3 && [...names].every(has) && new Set(names).size === names.length;
  for (const { through } of decor.circles || []) {
    if (through.length !== 3 || !through.every(has) ||
        Math.abs(Math.sin(angDeg(points, ...through) * Math.PI / 180)) < 1e-8) report('Invalid three-point circle');
  }
  for (const { center, diameter, side } of decor.semicircles || []) {
    if (diameter.length !== 2 || ![center, side, ...diameter].every(has)) { report('Unknown semicircle point'); continue; }
    const [a, b] = [...diameter].map(n => points[n]), r = distance(a, b) / 2;
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (!drawing.circs.some(c => c.o === center && Math.abs(distance(points[center], points[c.r]) - r) < 1e-5 * r) ||
        distance(points[center], mid) > 1e-5 * r ||
        Math.abs(Math.sin(angDeg(points, side, ...diameter) * Math.PI / 180)) < 1e-7) report('Incorrect semicircle diameter or side');
  }
  for (const { center, through } of decor.disks || []) {
    if (!has(center) || !has(through) || !drawing.circs.some(c => c.o === center &&
        Math.abs(distance(points[center], points[through]) / distance(points[center], points[c.r]) - 1) < 1e-5)) report('Invalid shaded disk');
  }
  for (const rings of decor.regions || []) {
    if (!rings.length || !rings.every(polygon)) report('Invalid shaded polygon');
  }
  if (decor.tiles) {
    const { outline, across, down } = decor.tiles;
    if (!polygon(outline) || outline.length !== 4 || ![across, down].every(n => Number.isInteger(n) && n > 0)) report('Invalid tile grid');
  }
}

function checkPart(part, report) {
  const drawing = JSON.parse(part.record.source).drawing;
  const authored = geometry(drawing, report);
  const p = prepareProblem(JSON.parse(part.record.data), part.stage);
  if (Object.keys(authored).length !== Object.keys(p.points).length ||
      Object.keys(authored).some(n => !p.points[n] || distance(authored[n], p.points[n]) > 1e-8)) report('The rendered points differ from the source');
  if (JSON.stringify(drawing.segs.map(pair => pair.join(''))) !== JSON.stringify(p.segments)) report('The rendered segments differ from the source');
  const scale = drawingScale(p.givensParsed, p.points).scale ?? 1;
  function matches(c) {
    const errs = c && claimErrors(c, p.points, scale);
    return errs && errs.every(e => Number.isFinite(e.v) && Math.abs(e.v) <= e.tol + 1e-9);
  }
  for (const [i, c] of p.givensParsed.entries()) {
    givens++;
    if (!matches(c)) report('Given disagrees with the drawing: ' + p.givens[i].claim);
  }
  for (const [i, goal] of [p.goal, ...(p.additionalGoals || [])].entries()) {
    if (matches(i ? p.otherGoalsParsed[i - 1] : p.goalParsed)) continue;
    // Measure a rounded answer in its stated last digit, including a dimensionless ratio.
    const m = goal.match(/^(.+?)\s*=\s*(-?\d+(?:\.\d+)?)\s*(°?)$/);
    const decimals = answerDecimals(goal);
    const within = m && p.rounding && decimals !== null && decimals >= p.rounding.min && ['>', '<'].every(op => {
      const bound = Number(m[2]) + (op === '>' ? -1 : 1) * (10 ** -decimals + 1e-12);
      return matches(parseClaim(`${m[1]} ${op} ${bound}${m[3]}`, p).claim);
    });
    if (!within) report('Goal disagrees with the drawing: ' + goal);
  }
  for (const c of p.config) {
    if (c.type === 'tangent' && Math.abs(angDeg(p.points, c.o, c.t, c.p) - 90) > 0.1) report('Invalid tangency at ' + c.t);
    if (c.type === 'between' && Math.abs(angDeg(p.points, c.a, c.o, c.b) - 180) > 0.1) report('Incorrect point order at ' + c.o);
    if (c.type === 'circle') {
      const r = distance(p.points[c.o], p.points[c.on[0]]);
      if (c.on.some(n => Math.abs(distance(p.points[c.o], p.points[n]) - r) > 1e-5 * r)) report('Incorrect incidence on circle ' + c.o);
    }
  }
  const groups = new Map();
  for (const mark of p.marks) {
    marks++;
    let value;
    if (mark.seg) {
      const [a, b] = mark.seg;
      if (covered(p, a, b) < 1 - 1e-6) report('Mark on an undrawn segment: ' + mark.seg);
      value = mark.type === 'par' ? Math.atan2(p.points[b][1]-p.points[a][1], p.points[b][0]-p.points[a][0]) : distance(p.points[a], p.points[b]);
    } else if (mark.ang) {
      const [a, v, b] = mark.ang;
      if (covered(p, v, a) <= 0 || covered(p, v, b) <= 0) report('Mark on an undrawn angle: ' + mark.ang);
      value = angDeg(p.points, a, v, b);
      if (mark.type === 'right' && Math.abs(value - 90) > 0.1) report('Incorrect right angle: ' + mark.ang);
      if (mark.label?.endsWith('°') && Math.abs(value - parseFloat(mark.label)) > 0.15) report('Incorrect angle label: ' + mark.ang);
    }
    if (!mark.n) continue;
    const key = mark.type + mark.n;
    if (!groups.has(key)) groups.set(key, value);
    const first = groups.get(key);
    const difference = mark.type === 'par' ? Math.abs(Math.sin(value - first)) : mark.type === 'tick' ? Math.abs(value / first - 1) : Math.abs(value - first);
    if (difference > (mark.type === 'arc' ? 0.1 : 0.001)) report('Inconsistent matching marks: ' + key);
  }
}

for (const entry of read('index.json').questions.filter(q => !q.sameAs)) {
  const q = read('q/' + encodeURIComponent(entry.id) + '.json');
  const report = issue => errors.push(q.id + ' · ' + issue);
  openings++;
  const points = geometry(q.figure.drawing, report);
  checkIllustration(q.figure.drawing, q.figure.decor || {}, points, report);
  for (const part of q.parts) {
    parts++;
    checkPart(part, issue => report(part.label + ' · ' + issue));
  }
}
console.log(`${openings} opening drawings, ${parts} part drawings, ${givens} givens and ${marks} marks; ${errors.length} errors`);
errors.forEach(error => console.error(error));
process.exitCode = errors.length ? 1 : 0;
