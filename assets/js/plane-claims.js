// Translate the exact school notation used by the supported Euclidean proofs.
// All point identifiers come from the authored figure; no text is Lean source.
const name = (a) => 'p' + a;
export const at = (f, ...p) => f + ' ' + p.map(name).join(' ');
export const length = (a, b) => at('len', ...[a, b].sort());
const ends = (a, b) => [a, b].sort().join('');
const angle = (s) => ends(s[0], s[2])[0] + s[1] + ends(s[0], s[2])[1];
const equal = (a, b) => [a, b].sort().join('=');
function expressionKey(s) {
  if (!s.startsWith('(') || !s.endsWith(')')) return s;
  const inner = s.slice(1, -1);
  let depth = 0;
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] === '(') depth++;
    if (inner[i] === ')') depth--;
    if (depth || !' +-*^/'.includes(inner[i]) || inner[i] === ' ' || inner[i - 1] !== ' ') continue;
    const op = inner[i],
      pair = [expressionKey(inner.slice(0, i).trim()), expressionKey(inner.slice(i + 1).trim())];
    if (op === '+' || op === '*') pair.sort();
    return '(' + pair.join(op) + ')';
  }
  return s;
}
function equation(source, allowed, school, areaFormula = false) {
  const halves = source.split('=');
  if (halves.length !== 2 || !halves.every(Boolean)) return null;
  const triangles = [],
    quads = [],
    cosines = [], trig = [];
  function side(s) {
    const tokens = s.match(/(?:COS|SIN|TAN)[∠∢][A-Z]{3}|S△[A-Z]{3}|S□[A-Z]{4}|[A-Z]{2}|\d+(?:\.\d+)?|./gu) || [];
    let i = 0;
    function atom() {
      const t = tokens[i++];
      let v;
      const fn = {COS:'cosine',SIN:'sine',TAN:'tangent'}[t?.slice(0,3)];
      if (fn && fn !== 'cosine' && !school && !areaFormula) throw 0;
      if (t?.startsWith('S△') || t?.startsWith('S□') || fn) {
        const letters = t.slice(fn ? 4 : 2);
        if (![...letters].every((x) => allowed.has(x)) || new Set(letters).size !== letters.length) throw 0;
        if (t.startsWith('S△')) {
          const tri = [...letters].sort().join('');
          triangles.push(tri);
          v = at('area3', ...tri);
        } else if (t.startsWith('S□')) {
          quads.push(letters);
          v = at('area4', ...letters);
        } else {
          const a = angle(letters);
          if (fn === 'cosine') cosines.push(a);
          trig.push({fn, angle:a});
          v = at(fn, ...a);
        }
      } else if (/^[A-Z]{2}$/.test(t || '') && [...t].every((p) => allowed.has(p)) && t[0] !== t[1])
        v = length(...t);
      else if (/^\d{1,7}(?:\.\d{1,7})?$/.test(t || '')) v = t;
      else if (t === '(') {
        v = sum();
        if (tokens[i++] !== ')') throw 0;
      } else throw 0;
      if (tokens[i] === '^') {
        if (tokens[++i] !== '2') throw 0;
        i++;
        v = '(' + v + ' ^ 2)';
      }
      return v;
    }
    function product() {
      let v = atom();
      while (
        ['*', '/'].includes(tokens[i]) ||
        (/^\d/.test(tokens[i - 1]) && /^[A-Z]{2}$/.test(tokens[i] || ''))
      ) {
        const op = ['*', '/'].includes(tokens[i]) ? tokens[i++] : '*',
          right = atom();
        // Lean defines division by zero. Only translate denominators which are
        // defined in school mathematics without an extra nonzero premise.
        if (
          op === '/' &&
          !(/^\d+(?:\.\d+)?$/.test(right) && Number(right) > 0) &&
          !/^\(?len p[A-Z] p[A-Z](?: \^ 2\))?$/.test(right) &&
          !(areaFormula && /^\(\d+ \* (?:sine p[A-Z] p[A-Z] p[A-Z]|\(\(sine .+ \* cosine .+\) \+ \(cosine .+ \* sine .+\)\))\)$/.test(right))
        )
          throw 0;
        v = '(' + v + ' ' + op + ' ' + right + ')';
      }
      return v;
    }
    function sum() {
      const minus = tokens[i] === '-';
      if (minus) i++;
      let v = product();
      if (minus) v = '(-' + v + ')';
      while (tokens[i] === '+' || tokens[i] === '-') {
        const op = tokens[i++];
        v = '(' + v + ' ' + op + ' ' + product() + ')';
      }
      return v;
    }
    const value = sum();
    if (i !== tokens.length) throw 0;
    return value;
  }
  try {
    const [l, r] = halves.map(side);
    return {
      kind: 'eq',
      prop: l + ' = ' + r,
      key: equal(expressionKey(l), expressionKey(r)),
      terms: [l, r],
      triangles,
      quads,
      cosines,
      trig,
      segs: halves.every((x) => /^[A-Z]{2}$/.test(x)) ? halves : null
    };
  } catch {
    return null;
  }
}
export function planeClaim(geo, problem, text, areaFormula = false) {
  if (typeof text !== 'string' || text.length > 250) return null;
  const pts = new Set(Object.keys(problem.points).filter((x) => /^[A-Z]$/.test(x)));
  let raw = text
    .trim()
    .replace(/\s/g, '')
    .replace(/[·×]/g, '*')
    .replace(/[−–]/g, '-')
    .replace(/²/g, '^2')
    .toUpperCase();
  if (areaFormula) {
    raw = raw.replace(/(SIN|COS)\(([∢∠][A-Z]{3})\)/g,'$1$2')
      .replace(/SIN\(([∢∠][A-Z]{3})\+([∢∠][A-Z]{3})\)/g,'(SIN$1*COS$2+COS$1*SIN$2)');
  }
  const pair = raw.split('=');
  if (pair.length === 2) {
    const angles = pair.map((x) => /^[∢∠]([A-Z]{3})$/.exec(x)?.[1]);
    if (angles.some(Boolean)) {
      if (angles.filter(Boolean).some((s) => new Set(s).size !== 3 || ![...s].every((x) => pts.has(x))))
        return null;
      if (angles.every(Boolean)) {
        const [a, b] = angles.map(angle);
        return {
          kind: 'angles',
          angles: [a, b],
          prop: at('cosine', ...a) + ' = ' + at('cosine', ...b),
          key: 'ang' + equal(a, b)
        };
      }
      const t = angle(angles.find(Boolean)),
        other = pair[angles[0] ? 1 : 0].replace(/°$/, '');
      if (other === '90') return { kind: 'right', ang: t, prop: at('rightAt', ...t), key: 'right' + t };
      if (other === '60' || (problem.schoolGeometry && other === '120')) {
        const kind = other === '60' ? 'sixty' : 'oneTwenty';
        const terms = [at('cosine', ...t), other === '60' ? '1/2' : '-(1/2)'];
        return { kind, ang: t, terms, prop: terms.join(' = '), key: kind + t };
      }
      if (problem.schoolGeometry && (other === '30' || other === '45')) {
        const fn = other === '30' ? 'sine' : 'tangent';
        const terms = [at(fn,...t), other === '30' ? '1/2' : '1'];
        return {kind:'acuteValue',ang:t,terms,prop:'(' + terms.join(' = ') +
          ' ∧ 0 < ' + at('cosine',...t) + ')',key:'degrees' + other + t};
      }
      return null;
    }
    return equation(raw, pts, problem.schoolGeometry, areaFormula);
  }
  const c = geo.parseClaim(text, problem)?.claim;
  if (c?.diameter) {
    const {a,b,o}=c.diameter;
    return equation(a+b+'=2*'+o+a,pts,problem.schoolGeometry);
  }
  if(c?.type==='listed' && c.kind==='member') {
    const [a,b,d]=[...c.vertices].sort(), x=c.point;
    const radial=p=>'len center p'+p;
    return {kind:'circumMember',triangle:a+b+d,point:x,key:'circumMember'+a+b+d+x,
      prop:'(∀ center : Pt, '+radial(a)+' = '+radial(b)+' → '+radial(a)+' = '+radial(d)+' → '+radial(x)+' = '+radial(a)+')'};
  }
  if(c?.type==='listed' && c.kind==='unique') {
    const triangle=[...c.vertices].sort().join(''),[a,b,d]=triangle;
    return {kind:'uniqueCircle',triangle,key:'uniqueCircle'+triangle,prop:'(∃! center : Pt, len center p'+a+' = len center p'+b+' ∧ len center p'+a+' = len center p'+d+')'};
  }
  if(c?.type==='quad' && c.kind==='cyclic') {
    const quad=[...c.P].sort().join(''),[a,b,d,e]=quad;
    return {kind:'cyclic',quad,key:'cyclic'+quad,prop:'(∃ center : Pt, '+[b,d,e].map(x=>'len center p'+a+' = len center p'+x).join(' ∧ ')+')'};
  }
  if (c?.type === 'equi' && c.P.every((x) => pts.has(x))) {
    const [a, b, d] = [...c.P].sort();
    return {
      kind: 'equi',
      triangle: a + b + d,
      prop: '(' + length(a, b) + ' = ' + length(a, d) + ' ∧ ' + length(a, b) + ' = ' + length(b, d) + ')',
      key: 'equi' + a + b + d
    };
  }
  if (c?.type === 'perp' && [...c.a, ...c.b].every((x) => pts.has(x))) {
    const lines = [ends(...c.a), ends(...c.b)].sort();
    return {
      kind: 'perp',
      lines,
      prop: at('perpendicular', ...lines.join('')),
      key: 'perp' + lines.join('/')
    };
  }
  if (c?.type === 'quad' && c.kind === 'kite' && c.P.every((x) => pts.has(x))) {
    const [a, b, c1, d] = c.P;
    const v = [a + b + c1 + d, a + d + c1 + b, c1 + d + a + b, c1 + b + a + d].sort()[0];
    return { kind: 'kite', quad: v, prop: at('kite', ...v), key: 'kite' + v };
  }
  if (
    c?.type === 'quad' &&
    ['rect', 'rectangle', 'pg', 'parallelogram'].includes(c.kind) &&
    c.P.every((x) => pts.has(x))
  ) {
    const kind = ['rect', 'rectangle'].includes(c.kind) ? 'rect' : 'pg',
      quad = c.P.join('');
    return { kind, quad, prop: at(kind, ...quad), key: kind + quad };
  }
  if (c?.type === 'cong' && [...c.P, ...c.Q].every((x) => pts.has(x))) {
    const correspondence = c.P.map((p, i) => [p, c.Q[i]]).sort();
    const swapped = correspondence.map(([a, b]) => [b, a]).sort();
    const tri = [correspondence, swapped]
      .map((p) => p.map((x) => x[0]).join('') + p.map((x) => x[1]).join(''))
      .sort()[0];
    return { kind: 'cong', tri, prop: at('congruent', ...tri), key: 'cong' + tri };
  }
  return null;
}
