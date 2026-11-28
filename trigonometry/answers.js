// Arithmetic entered by a student or supplied as an exact answer by an author.
// Trig functions use radians. The explicit d variants use degrees.
const rad = x => x * Math.PI / 180;
const deg = x => x * 180 / Math.PI;
const tangent = x => Math.abs(Math.cos(x)) <= Number.EPSILON ? NaN : Math.tan(x);
const functions = {
  sqrt: Math.sqrt, abs: Math.abs, ln: Math.log, exp: Math.exp,
  sin: Math.sin, cos: Math.cos, tan: tangent,
  asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sind: x => Math.sin(rad(x)), cosd: x => Math.cos(rad(x)), tand: x => tangent(rad(x)),
  asind: x => deg(Math.asin(x)), acosd: x => deg(Math.acos(x)), atand: x => deg(Math.atan(x)), rad, deg,
};

export function numberValue(source) {
  if (typeof source === 'number') return Number.isFinite(source) ? source : NaN;
  const s = String(source).trim().toLowerCase().replace(/[−–]/g, '-').replace(/[×·⋅]/g, '*')
    .replace(/÷/g, '/').replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/²/g, '^2')
    .replace(/³/g, '^3').replace(/,/g, '.').replace(/[°º]$/, '');
  if (!s.length || s.length > 180) return NaN;
  const tokens = s.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[a-z]+|[^\s]/g) || [];
  let i = 0;
  function atom() {
    const token = tokens[i++];
    if (token === '(') {
      const result = sum();
      if (tokens[i++] !== ')') throw new Error();
      return result;
    }
    if (token === 'pi') return Math.PI;
    if (token === 'e') return Math.E;
    if (Object.hasOwn(functions, token)) {
      const result = functions[token](atom());
      if (!Number.isFinite(result)) throw new Error();
      return result;
    }
    if (token && /^(?:\d|\.\d)/.test(token)) return Number(token);
    throw new Error();
  }
  function power() {
    let x = atom();
    if (tokens[i] === '^') { i++; x **= unary(); }
    if (!Number.isFinite(x)) throw new Error();
    return x;
  }
  function unary() {
    if (tokens[i] === '-') { i++; return -unary(); }
    if (tokens[i] === '+') { i++; return unary(); }
    return power();
  }
  function product() {
    let x = unary();
    while (i < tokens.length) {
      const op = tokens[i];
      if (op === '*' || op === '/') { i++; const y = unary(); x = op === '*' ? x * y : x / y; }
      else if (op === '(' || op === 'pi' || op === 'e' || Object.hasOwn(functions, op)) x *= unary();
      else break;
      if (!Number.isFinite(x)) throw new Error();
    }
    return x;
  }
  function sum() {
    let x = product();
    while (tokens[i] === '+' || tokens[i] === '-') {
      const op = tokens[i++], y = product();
      x = op === '+' ? x + y : x - y;
    }
    return x;
  }
  try {
    const result = sum();
    return i === tokens.length && Number.isFinite(result) ? result : NaN;
  } catch { return NaN; }
}

export function checkStep(step, answer) {
  if (step.options) return answer === step.options[step.correct];
  const v = numberValue(answer);
  if (!Number.isFinite(v)) return false;
  if (step.range) {
    const { lo, hi, openLo, openHi } = step.range;
    return (openLo ? v > lo : v >= lo) && (openHi ? v < hi : v <= hi);
  }
  const x = numberValue(step.value);
  if (!Number.isFinite(x)) return false;
  const epsilon = 8 * Number.EPSILON * Math.max(1, Math.abs(x), Math.abs(v));
  if (Math.abs(x - v) <= epsilon) return true;
  if (!Number.isInteger(step.min)) return false;
  const decimal = String(answer).trim().match(/^[+−-]?(?:\d+(?:[.,](\d+))?|[.,](\d+))[°º]?$/);
  if (!decimal) return false;
  const places = (decimal[1] || decimal[2] || '').length;
  return places >= step.min && Math.abs(x - v) <= 10 ** -places + epsilon;
}
