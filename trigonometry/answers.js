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

import { checkSketch } from './sketch.js';

function coordinates(answer, count) {
  if (typeof answer !== 'string') return null;
  let source = answer.trim();
  // Remove tuple delimiters while retaining parentheses inside numeric expressions.
  if(source.startsWith('(') && source.endsWith(')') && source.includes(',')) {
    let depth=0, wraps=true;
    for(let i=0;i<source.length-1;i++){
      if(source[i]==='(')depth++;
      if(source[i]===')')depth--;
      if(depth===0){wraps=false;break;}
    }
    if(wraps)source=source.slice(1,-1);
  }
  if(count===6)source=source.replace(/^\s*\((.+)\)\s*[,;]\s*\((.+)\)\s*$/,'$1,$2');
  const pieces = source.split(/[,;]/);
  if (pieces.length !== count || !pieces.every(x=>x.trim())) return null;
  const v=pieces.map(numberValue);
  return v.every(Number.isFinite) ? v : null;
}
const near=(a,b)=>Number.isFinite(a) && Number.isFinite(b) && Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(a),Math.abs(b));
const vec=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function pyramidBase(answer) {
  const six=coordinates(answer,6);if(!six)return false;
  const f=[-4,-2,0],g=[-2,-4,0],h=six.slice(0,3),i=six.slice(3);
  const n=cross(vec(g,f),vec(h,f)), length=Math.hypot(...n);
  if(!length || Math.abs(dot(n,vec(i,f)))>1e-8*length*Math.max(1,Math.hypot(...vec(i,f))))return false;
  const sides=[f,g,h,i],turns=sides.map((a,k)=>dot(n,cross(vec(sides[(k+1)%4],a),vec(sides[(k+2)%4],a))));
  if(turns.some(t=>near(t,0)))return false;
  // Non-adjacent edges must not cross, also for a concave quadrilateral.
  const side=(a,b,c)=>Math.sign(dot(n,cross(vec(b,a),vec(c,a))));
  const crosses=(a,b,c,d)=>side(a,b,c)*side(a,b,d)<0 && side(c,d,a)*side(c,d,b)<0;
  if(crosses(f,g,h,i)||crosses(g,h,i,f))return false;
  return near(Math.abs(dot(f,cross(g,h))+dot(f,cross(h,i)))/6,16);
}
function apex(answer){
  const p=coordinates(answer,3);
  return p && near(p[1],3.5) && near(p[2]-p[0],2) && !near(p[0],-1.5) ? p : null;
}
export function checkStep(step, answer, answers=[]) {
  if (step.sketch) return checkSketch(step.sketch, answer);
  if(step.multiple) {
    const n=numberValue(answer);
    return Number.isSafeInteger(n) && n>step.multiple.above && n%step.multiple.of===0;
  }
  if(step.spatial) {
    if(step.spatial==='volumeBase')return pyramidBase(answer);
    if(step.spatial==='apex')return !!apex(answer);
    const s=apex(answers[step.from]);
    if(!s)return false;
    if(step.spatial==='reflection'){
      const p=coordinates(answer,3);
      return !!p && p.every((v,i)=>near(v,[-3-s[0],3.5,1-s[2]][i]));
    }
    if(step.spatial==='apexAngle'){
      const as=vec(s,[0,2,-1]),ab=[-3,0,3];
      const cosine=dot(as,ab)/(Math.hypot(...as)*Math.hypot(...ab));
      return checkStep({value:Math.acos(Math.max(-1,Math.min(1,cosine)))*180/Math.PI,min:2},answer);
    }
    return false;
  }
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
