import { numberValue } from './numbers.js';
export { numberValue } from './numbers.js';
import { checkSketch } from './sketch.js';
const school = globalThis.location?.hostname.endsWith('github.io') ? '/LEANgame/' : '../../website/';
const { equivalentExpression } = await import(new URL(school+'assets/js/parameter-formula.js',import.meta.url));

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
export function numericUnit(step) {
  const ask = step.ask?.he ?? step.ask ?? '';
  if (step.unit) return step.unit;
  if (/במעלות|degrees|(?:acosd|asind|atand)\(/i.test(ask + ' ' + step.value)) return 'deg';
  if (/ברדיאנים|radians/i.test(ask)) return 'rad';
  return '';
}

function inputNumber(step, answer) {
  let source = String(answer ?? '').trim();
  const ask = step.ask?.he ?? step.ask ?? '';
  const name = step.quantityName || ask.match(/^(?:אורך\s+)?([A-Z]{2}|[A-Za-zα-ω])(?:\s+(?:במעלות|ברדיאנים))?$/)?.[1];
  if (source.includes('=')) {
    const sides = source.split('=');
    const label = sides[0].trim();
    const reversed = /^[A-Z]{2}$/.test(name || '') && label === [...name].reverse().join('');
    if (sides.length !== 2 || (!reversed && label !== name)) return { error:'name' };
    source = sides[1].trim();
  }
  const unit = numericUnit(step);
  const suffix = source.match(/\s*(°|º|degrees?|מעלות|rad(?:ians?)?|רדיאנים|cm|ס["״”]?מ|mm|מ["״”]?מ|מטר(?:ים)?|m)\s*$/i);
  if (suffix) {
    const u = suffix[1].toLowerCase(), actual = /^(?:°|º|deg|מעלות)/.test(u) ? 'deg'
      : /^(?:rad|רדיאנ)/.test(u) ? 'rad' : /^(?:cm|ס)/.test(u) ? 'cm' : /^(?:mm|מ["״”]?מ)/.test(u) ? 'mm' : 'm';
    if (actual !== unit) return { error:'unit' };
    source = source.slice(0,suffix.index).trim();
  }
  const value = numberValue(source,unit);
  return Number.isFinite(value) ? { value, source } : { error:'syntax' };
}

export function answerIssue(step, answer) {
  if (step.expression) return 'expression';
  if (step.sketch || step.options || step.spatial) return '';
  return inputNumber(step, answer).error || 'value';
}

// Each interchangeable block is a complete answer (e.g. an angle and its
// coefficient). Pick one assignment for the entire pair to preserve linkage.
export function partVerdicts(part, answers = [], parameter) {
  const grade = (source, target) => checkStep(part.steps[target], answers[source], answers, parameter);
  const verdicts = part.steps.map((_, i) => grade(i,i));
  if (part.unordered) {
    const [a,b] = part.unordered;
    const original = [...a,...b].filter(i => verdicts[i]).length;
    const swapped = [...a.map((i,k) => grade(i,b[k])), ...b.map((i,k) => grade(i,a[k]))];
    if (swapped.filter(Boolean).length > original) [...a,...b].forEach((i,k) => { verdicts[i] = swapped[k]; });
  }
  return verdicts;
}

// Coordinates of these two lines are affine in the problem parameter a.
// Compare both coefficients symbolically, including the membership of the base
// point. The nonzero x direction fixes the scale of the candidate direction.
function affineCoordinate(text) {
  const s = text.replace(/\s/g,'').replace(/[−–]/g,'-');
  if (!s.includes('a')) {
    const v = numberValue(s);
    return Number.isFinite(v) ? [v,0] : null;
  }
  const terms = s.match(/[+-]?[^+-]+/g);
  if (!terms || terms.join('') !== s) return null;
  let constant = 0, slope = 0;
  for (const term of terms) {
    if (!term.includes('a')) { constant += numberValue(term); continue; }
    const m = term.match(/^([+-]?)(?:(\d+(?:\.\d+)?(?:\/\d+)?)\*?)?a(?:\/(\d+))?$/);
    if (!m) return null;
    slope += (m[1] === '-' ? -1 : 1) * numberValue(m[2] || 1) / Number(m[3] || 1);
  }
  return [constant,slope].every(Number.isFinite) ? [constant,slope] : null;
}

function onParametricLine(kind, answer) {
  const match = String(answer).trim().match(/^(?:\(\s*x\s*,\s*y\s*,\s*z\s*\)\s*=\s*)?\(([^()]+)\)\s*\+\s*([a-zλμ])\s*\*?\s*\(([^()]+)\)$/);
  if (!match || match[2] === 'a') return false;
  const vector = text => text.split(',').map(affineCoordinate);
  const p = vector(match[1]), v = vector(match[3]);
  if ([p,v].some(t => t.length !== 3 || !t.every(Boolean))) return false;
  const base = kind === 'NK' ? [0,5,0] : [4,0,2];
  const dir = kind === 'NK' ? [[4,0],[-1,0],[3,0]] : [[-2,0],[0,1],[-2,0]];
  const parallel = (w, nonzero) => {
    const scale = w[0].map(x => x / dir[0][0]);
    // a is a positive length. A linear scale must never vanish for a > 0.
    if (nonzero && (scale.every(x=>x === 0) || scale[0]*scale[1] < 0)) return false;
    const magnitude = nonzero ? Math.max(...w.flat().map(Math.abs)) : 1;
    if (!magnitude) return false;
    return w.every(([c,m],i) => near(c/magnitude,scale[0]*dir[i][0]/magnitude) &&
      near(m/magnitude,(scale[0]*dir[i][1]+scale[1]*dir[i][0])/magnitude) && scale[1]*dir[i][1] === 0);
  };
  return parallel(p.map(([c,m],i) => [c-base[i],m]),false) && parallel(v,true);
}

export function checkStep(step, answer, answers=[], parameter) {
  if (step.expression) return equivalentExpression(step.expression,answer);
  if (step.sketch) return checkSketch(step.sketch, answer, parameter);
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
  if (step.line) return onParametricLine(step.line,answer);
  if (step.counterSide) {
    const x = numberValue(parameter ?? 0);
    const side = (step.counterSide === 'left' ? 1 : -1) * Math.cos(x);
    const value = numberValue(answer);
    return Number.isFinite(side) && Math.abs(side) > 1e-12 &&
      Number.isFinite(value) && Math.abs(value-side) <= 1e-8*Math.abs(side);
  }
  if (step.options) return answer === step.options[step.correct];
  const {value:v, source} = inputNumber(step,answer);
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
  const decimal = source.match(/^[+−-]?(?:\d+(?:[.,](\d+))?|[.,](\d+))[°º]?$/);
  if (!decimal) return false;
  const places = (decimal[1] || decimal[2] || '').length;
  return places >= step.min && Math.abs(x - v) <= 10 ** -places + epsilon;
}
