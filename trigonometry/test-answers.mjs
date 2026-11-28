import assert from 'node:assert/strict';
import { checkStep, numberValue } from './answers.js';

for (const [source, result] of [
  ['−2²', -4], ['(-2)^2', 4], ['2^3^2', 512], ['2^-3', 0.125], ['1/2(3+1)', 2],
  ['2π', 2 * Math.PI], ['√(9)', 3], ['1,25', 1.25], ['1e-3', 0.001],
  ['cos(pi)', -1], ['sind(30)', 0.5], ['atand(1)', 45], ['abs(-4)', 4],
]) assert(Math.abs(numberValue(source) - result) < 1e-12, source);
for (const invalid of ['', '   ', '1/0', '1/(1/0)', '1+', '2 3', '2)', 'x', '2**3',
  'sqrt(-1)', 'tand(90)', 'tan(pi/2)', 'Math.sin(2)', 'constructor', 'Infinity']) {
  assert(Number.isNaN(numberValue(invalid)), invalid);
}
const rounded = { value: 'sqrt(2)', min: 2 };
for (const answer of ['√2', '1.41', '1.42', '1.414', '1.415']) assert(checkStep(rounded, answer), answer);
for (const answer of ['1.4', '1.40', '1.410', '1.420', '']) assert(!checkStep(rounded, answer), answer);
assert(checkStep({ value: '1/3' }, '(2+1)/9'));
assert(!checkStep({ value: 1 }, '1.01'));
console.log('Numeric expression, rounding and invalid-input cases passed.');
