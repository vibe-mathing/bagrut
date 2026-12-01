import { planeClaim, at, length } from './plane-claims.js';
import { bearingPlan } from './bearing-proof.js';

// A certificate for one goal contains only the selected part's givens, its
// positional hypotheses and the transitive citations of its witness row.
const solveEq =
  'by first | rfl | assumption | exact Eq.symm (by assumption) | (simp_all only [lenSymmetry] <;> first | assumption | symm <;> assumption)';
const finish =
  '  try simp only [areaFirst, areaLast, cosFlip, lenSymmetry] at *\n  all_goals first | assumption | (symm <;> assumption) | (simp_all <;> done) | nlinarith';
const eqSides = (x, y) => x + ' = ' + y;
const eqLen = (a, b, c, d) => eqSides(length(a, b), length(c, d));
const names = (...xs) => xs.map((s) => 'p' + s).join(' ');
const segment = /^len p[A-Z] p[A-Z]$/;
const scalar = /^\d+(?:\.\d+)?$/;
function substitutions(refs) {
  const substitutions = new Map(),
    known = new Map();
  refs.forEach(({ terms }, i) => {
    let [x, y] = terms,
      reverse = false;
    if (!segment.test(x) || (segment.test(y) && x < y)) {
      [x, y] = [y, x];
      reverse = true;
    }
    if (!segment.test(x) || y.includes(x)) return;
    if (scalar.test(y)) known.set(x, Number(y));
    if (!substitutions.has(x) || scalar.test(y))
      substitutions.set(x, { y, term: (reverse ? '← ' : '') + 'h' + i });
  });
  const rules = [],
    blocked = new Set();
  function visit(x, path) {
    if (path.has(x)) return false;
    const rule = substitutions.get(x);
    if (!rule) return true;
    if (blocked.has(x)) return false;
    const next = new Set([...path, x]);
    const valid = (rule.y.match(/len p[A-Z] p[A-Z]/g) || []).every((v) => visit(v, next));
    if (!valid) blocked.add(x);
    return valid;
  }
  for (const [x, r] of substitutions) if (visit(x, new Set())) rules.push(r.term);
  return { rules, known };
}
function pythagoreanValues(refs, known) {
  const values = [];
  const sq = /^\((len p[A-Z] p[A-Z]) \^ 2\)$/;
  const sum = /^\(\((len p[A-Z] p[A-Z]) \^ 2\) \+ \((len p[A-Z] p[A-Z]) \^ 2\)\)$/;
  for (const r of refs) {
    const left = r.terms.find((t) => sq.test(t)),
      right = r.terms.find((t) => sum.test(t));
    if (!left || !right) continue;
    const sides = [left.match(sq)[1], ...right.match(sum).slice(1)];
    const unknown = sides.filter((x) => !known.has(x));
    if (unknown.length !== 1) continue;
    const k = sides.indexOf(unknown[0]),
      [c, a, b] = sides.map((s) => known.get(s));
    const estimate = Math.sqrt(k === 0 ? a * a + b * b : k === 1 ? c * c - b * b : c * c - a * a);
    if (!Number.isFinite(estimate)) continue;
    // A candidate rational root is only a hint. Lean must prove every digit
    // from the cited equations before the candidate can appear in the proof.
    const value = Number(estimate.toFixed(7));
    if (Math.abs(estimate - value) < 1e-10 && scalar.test(String(value))) values.push([unknown[0], value]);
  }
  return values;
}
function genuineConvex(points, quad) {
  const vertices = [...quad].map((x) => points[x]);
  const crosses = vertices.map(([x, y], i) => {
    const [u, v] = vertices[(i + 1) % 4],
      [a, b] = vertices[(i + 2) % 4];
    return (u - x) * (b - y) - (v - y) * (a - x);
  });
  return crosses.every((k) => k > 1e-6) || crosses.every((k) => k < -1e-6);
}
function sharedVertex(segs) {
  if (!segs) return null;
  const [s, t] = segs,
    o = [...s].find((x) => t.includes(x));
  if (!o) return null;
  const a = s.replace(o, ''),
    b = t.replace(o, '');
  return a === b ? null : [o, a, b];
}
function rotation(tri, order) {
  return order.map((i) => tri[i]).join('') + order.map((i) => tri[i + 3]).join('');
}
const orders = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0]
];
function rowStep(problem, row, c, refs, givens) {
  const diagram = problem.config || [],
    facts = [];
  const fact = (prop) => {
    let i = facts.indexOf(prop);
    if (i < 0) {
      i = facts.length;
      facts.push(prop);
    }
    return 'd' + i;
  };
  const code = [],
    have = (prop, proof = solveEq) => {
      const h = 'u' + code.length;
      code.push('  have ' + h + ' : ' + prop + ' := ' + proof);
      return h;
    };
  const done = () => ({ facts, code: code.join('\n') + '\n' + finish });
  const bad = () => ({ invalid: true });
  const exact = (term) => ({ facts, code: code.join('\n') + '\n  exact ' + term });
  function sasSide(a,v,b,d,w,e) {
    if (!distinct(a,v) || !distinct(b,v)) return null;
    const positivity = [a,b].map(x=>'(by simpa only [lenSymmetry] using '+fact('0 < '+length(x,v))+')');
    const equalities = [[a,v,d,w],[b,v,e,w]].map(xs=>
      '(by simpa only [lenSymmetry] using '+have(eqLen(...xs))+')');
    const angle = '(by first | rfl | assumption | (symm <;> assumption) | (simp_all only [cosFlip] <;> first | rfl | assumption | symm <;> assumption))';
    return have(eqLen(a,b,d,e),'by simpa only [lenSymmetry] using (oppositeFromSAS '+
      names(a,v,b,d,w,e)+' '+[...positivity,...equalities,angle].join(' ')+')');
  }
  function radii(o, a, b) {
    const i = diagram.findIndex(
      (d) => d.type === 'circle' && d.o === o && d.on.includes(a) && d.on.includes(b)
    );
    if (i < 0) return null;
    const first = fact(length(o, a) + ' = rad' + i),
      second = fact(length(o, b) + ' = rad' + i);
    return first + '.trans ' + second + '.symm';
  }
  function distinct(a, b) {
    const u = problem.points[a],
      v = problem.points[b];
    if (!u || !v || Math.hypot(u[0] - v[0], u[1] - v[1]) < 1e-7) return null;
    return fact('p' + a + ' ≠ p' + b);
  }
  const given = givens.find(
    (g) => g.c?.key === c.key && (row.reason === 'given' || g.also?.includes(row.reason))
  );
  if (given && !refs.length) {
    fact(given.c.prop);
    return done();
  }
  if (row.reason === 'given') return bad();
  if(row.reason==='circle_3pts' && c.kind==='circumMember') {
    const [a,b,d]=c.triangle, x=c.point;
    const circles=diagram.filter(k=>k.type==='circle' && [...c.triangle+x].every(p=>k.on.includes(p)));
    const ci=refs.findIndex(r=>r.kind==='cyclic' && r.quad===[...c.triangle+x].sort().join(''));
    const ui=refs.findIndex(r=>r.kind==='uniqueCircle' && r.triangle===c.triangle);
    const cyclic=ci>=0 && (refs.length===1 || (refs.length===2 && ui>=0));
    if(!cyclic && (refs.length || !circles.length)) return null;
    const turn=triangleDet(a,b,d);
    if(!turn) return null;
    code.push('  intro center hb hc');
    const o=cyclic?'m':'p'+circles[0].o;
    if(cyclic) code.push('  obtain ⟨m, hm1, hm2, hm3⟩ := h'+ci);
    else for(const v of [b,d,x]) have('len '+o+' p'+a+' = len '+o+' p'+v,
      'by simpa only [lenSymmetry] using ('+radii(circles[0].o,a,v)+')');
    const radiusTo=()=>'(by first | rfl | assumption | (symm <;> assumption) | linarith only ['+
      (cyclic?'hm1,hm2,hm3':'u1,u2,u3')+'])';
    const unique=ui>=0?'h'+ui+'.unique ⟨hb,hc⟩ ⟨'+radiusTo()+','+radiusTo()+'⟩':
      'centerUnique '+names(a,b,d)+' center '+o+' '+turn+' hb hc '+radiusTo()+' '+radiusTo();
    code.push('  have he : center = '+o+' := '+unique,
      '  rw [he]','  '+(cyclic?'linarith only [hm1,hm2,hm3]':'exact u3.symm'));
    return {facts,code:code.join('\n')};
  }
  function triangleDet(a,b,c) {
    const triple=[a,b,c].sort().join('');
    if(problem.pendingCollinear?.some(row=>[...row].sort().join('')===triple)) return null;
    const [u,v,w]=[a,b,c].map(k=>problem.points[k]);
    const det=(v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0]);
    return Math.abs(det)>1e-7?fact(at('turn',a,b,c)+' ≠ 0'):null;
  }
  if (row.reason === 'triangle_area_two_angles' && c.kind === 'eq' && c.triangles.length === 1) {
    const triangle = c.triangles[0];
    const square = /\(len p([A-Z]) p([A-Z]) \^ 2\)/.exec(c.prop);
    const opposite = /\/ \(\d+ \* sine p([A-Z]) p[A-Z] p([A-Z])\)/.exec(c.prop);
    const side = square || opposite;
    if (!side || ![side[1], side[2]].every(x => triangle.includes(x))) return bad();
    const [a,b] = side.slice(1), v = [...triangle].find(x => x !== a && x !== b);
    const turn = triangleDet(a,v,b);
    if (!turn) return bad();
    const positive = (x,y) => fact('0 < '+at('len',x,y));
    const sides=[positive(a,v),positive(v,b),positive(a,b)].join(' ');
    const lemma='areaTwoAngles '+names(a,v,b)+' '+turn+' '+sides;
    const proof=['  have hx := '+lemma];
    if (c.cosines.length) proof.push('  have ht := sineSumAtEnds '+names(a,v,b)+' '+sides);
    proof.push('  simp only [areaFirst, areaLast, lenSymmetry, sineFlip, cosFlip] at *');
    if (c.cosines.length) proof.push('  try rw [show _ = _ from ht]','  try simp only [mul_comm, add_comm] at ht ⊢','  try rw [ht]');
    if(refs.length)proof.push('  try simp only ['+refs.map((_,i)=>'h'+i).join(',')+'] at hx ⊢');
    proof.push('  first | exact hx | exact hx.symm | (ring_nf at * <;> assumption)');
    return {facts,code:proof.join('\n')};
  }
  if(row.reason==='circle_3pts' && c.kind==='uniqueCircle' && !refs.length) {
    const det=triangleDet(...c.triangle);
    return det?exact('uniqueCircumcircle '+names(...c.triangle)+' '+det):null;
  }
  if(row.reason==='right_inscribed_diameter' && c.kind==='eq' && refs.length===1 && refs[0].kind==='right') {
    const [a,v,b]=refs[0].ang;
    for(const circle of diagram.filter(q=>q.type==='circle' && [a,v,b].every(x=>q.on.includes(x)))) {
      const o=circle.o;
      const x=circle.on.find(k=>c.terms.includes(length(a,b)) && c.terms.some(t=>t==='(2 * '+length(o,k)+')' || t==='('+length(o,k)+' * 2)'));
      if(!x) continue;
      const det=triangleDet(a,v,b);
      if(!det) return null;
      const eq=k=>'(by simpa only [lenSymmetry] using ('+radii(o,a,k)+'))';
      code.push('  have hd := rightDiameter '+names(a,v,b,o)+' '+det+' h0 '+eq(v)+' '+eq(b),
        '  have hx : len p'+o+' p'+a+' = len p'+o+' p'+x+' := '+eq(x),
        '  simp only [lenSymmetry] at *','  linarith only [hd,hx]');
      return {facts,code:code.join('\n')};
    }
    return null;
  }
  if (row.reason === 'algebra' && c.kind === 'eq' && refs.every((r) => r.terms)) {
    const sign = (t) =>
      t.startsWith('len ')
        ? '(' + t.replace(/^len /, 'lenNonneg ') + ')'
        : /^\d+(?:\.\d+)?$/.test(t)
          ? '(by norm_num : (0:ℝ) ≤ ' + t + ')'
          : null;
    const signs = c.terms.map(sign);
    const { rules: usable, known } = substitutions(refs);
    refs.forEach((r,i) => {
      if (r.kind === 'sixty' || r.kind === 'oneTwenty') usable.push('h' + i);
      if (r.kind === 'acuteValue') usable.push('h' + i + '.1');
    });
    if (problem.schoolGeometry && refs.some(r => r.trig?.length || r.kind === 'acuteValue')) {
      const equations = [...refs.map(r=>r.prop), c.prop];
      const denominators = new Set(equations.flatMap(eq => [...eq.matchAll(/\/ (len p[A-Z] p[A-Z])/g)].map(m=>m[1])));
      const sideFacts = [...denominators].map(s => {
        const [a,b]=s.match(/p[A-Z]/g).map(x=>x[1]);
        return distinct(a,b) && fact('0 < '+s);
      }).filter(Boolean);
      const values = refs.flatMap((r,i) => {
        if (r.kind === 'acuteValue') return ['h'+i+'.1'];
        if (r.kind === 'sixty' || r.kind === 'oneTwenty') return ['h'+i];
        const numeric = x=>/^\(?-?\d+(?:\.\d+)?(?: \/ \d+)?\)?$/.test(x);
        if (numeric(r.terms[1])) return ['h'+i];
        if (numeric(r.terms[0])) return ['← h'+i];
        return [];
      });
      const rewrite = values.length ? '    try simp only ['+values.join(', ')+'] at *\n' : '';
      code.push('  first\n  | (\n'+rewrite+'    field_simp ['+sideFacts.map(h=>h+".ne'").join(', ')+'] at * <;> nlinarith)\n  | skip');
    }
    const subst = usable.length
      ? ' | (simp only [' + usable.join(', ') + '] at * <;> norm_num at * <;> nlinarith)'
      : '';
    const calculation =
      'first | assumption | (symm <;> assumption)' +
      subst +
      ' | (simp_all <;> norm_num at * <;> done) | (simp_all only [lenSymmetry] <;> norm_num at * <;> nlinarith) | nlinarith';
    const square = signs.every(Boolean)
      ? ' | (apply (sq_eq_sq₀ ' + signs.join(' ') + ').mp <;> ' + calculation + ')'
      : '';
    const roots = pythagoreanValues(refs, known);
    const numericRules = refs.flatMap((r, i) =>
      r.terms
        .map((t, j) => (segment.test(t) && scalar.test(r.terms[1 - j]) ? (j ? '← ' : '') + 'h' + i : null))
        .filter(Boolean)
    );
    const simplifyNumbers =
      'simp only [' + numericRules.join(', ') + '] at * <;> norm_num at * <;> nlinarith';
    const supplemental = roots.length
      ? ' | (\n' +
        roots
          .map(
            ([side, val], i) =>
              '    have root' +
              i +
              ' : ' +
              side +
              ' = ' +
              val +
              ' := by\n      apply (sq_eq_sq₀ (' +
              side.replace(/^len /, 'lenNonneg ') +
              ') (by norm_num : (0:ℝ) ≤ ' +
              val +
              ')).mp\n      ' +
              simplifyNumbers
          )
          .join('\n') +
        '\n    ' +
        calculation +
        ')'
      : '';
    return { facts, code: (code.length ? code.join('\n')+'\n  all_goals ' : '  ') + 'first | (' + calculation + ')' + square + supplemental };
  }
  const ratioDefinition = {sin_def:'sine',cos_def:'cosine',tan_def:'tangent'}[row.reason];
  if (problem.schoolGeometry && ratioDefinition && c.trig?.length === 1 && refs.length === 1 && refs[0].kind === 'right') {
    const {fn,angle} = c.trig[0], [a,v,b] = angle;
    const [x,r,y] = refs[0].ang;
    if (fn !== ratioDefinition || v === r || !angle.includes(r) || ![a,v,b].every(p=>refs[0].ang.includes(p))) return null;
    const o = a === r ? b : a;
    if (!distinct(r,v) || !distinct(o,v)) return null;
    const hr = x === v && y === o ? 'h0' : '(rightReverse h0)';
    const hp = (i,j) => '(by simpa only [lenSymmetry] using '+fact('0 < '+length(i,j))+')';
    const theorem = '(rightRatios '+names(r,v,o)+' '+hr+' '+hp(r,v)+' '+hp(o,v)+')';
    const component = {sine:'.1',cosine:'.2.1',tangent:'.2.2'}[fn];
    code.push('  have ratio := '+theorem+component,
      '  simp only [sineFlip,cosFlip,tanFlip,lenSymmetry] at ratio ⊢',
      '  first | exact ratio | exact ratio.symm');
    return {facts,code:code.join('\n')};
  }
  if (problem.schoolGeometry && row.reason === 'tri_area' && !refs.length && c.triangles?.length === 1 && c.trig?.length === 1) {
    const {fn,angle} = c.trig[0], [a,v,b] = angle;
    if (fn !== 'sine' || ![a,v,b].every(x=>c.triangles[0].includes(x)) || !distinct(a,v) || !distinct(b,v)) return null;
    code.push('  have area := areaSine '+names(a,v,b)+' '+
      [a,b].map(x=>'(by simpa only [lenSymmetry] using '+fact('0 < '+length(x,v))+')').join(' '),
      '  simp only [areaFirst,areaLast,lenSymmetry,sineFlip] at area ⊢',
      '  nlinarith only [area]');
    return {facts,code:code.join('\n')};
  }
  if (row.reason === 'common_side' && c.segs && !refs.length) return exact('rfl');
  if (row.reason === 'common_angle' && c.kind === 'angles' && !refs.length)
    return c.angles[0] === c.angles[1] ? exact('rfl') : null;
  if (row.reason === 'segment_add' && c.kind === 'eq' && !refs.length) {
    const seen = new Set(row.text.toUpperCase().match(/[A-Z]/g));
    const d = diagram.find(
      (x) => x.type === 'between' && seen.size === 3 && [x.a, x.o, x.b].every((p) => seen.has(p))
    );
    if (!d) return null;
    const h = fact(at('between', d.a, d.o, d.b));
    code.push('  have theoremFact := segmentAdd ' + names(d.a, d.o, d.b) + ' ' + h);
    return done();
  }
  if (row.reason === 'law_cosines' && c.cosines?.length === 1 && !refs.length) {
    const [a, v, b] = c.cosines[0];
    if (!distinct(a, v) || !distinct(b, v)) return bad();
    const ha = fact('0 < ' + length(a, v)),
      hb = fact('0 < ' + length(b, v));
    code.push(
      '  have theoremFact := cosineLaw ' +
        names(a, v, b) +
        ' (by simpa only [lenSymmetry] using ' +
        ha +
        ') (by simpa only [lenSymmetry] using ' +
        hb +
        ')'
    );
    return done();
  }
  if (row.reason === 'para_sides' && c.segs && refs.length === 1 && ['pg', 'rect'].includes(refs[0].kind)) {
    code.push(
      '  obtain ⟨oppA, oppB⟩ := oppositeSides ' +
        names(...refs[0].quad) +
        ' ' +
        (refs[0].kind === 'rect' ? 'h0.1' : 'h0')
    );
    return done();
  }
  if (
    row.reason === 'quad_area' &&
    c.quads?.length === 1 &&
    refs.length === 1 &&
    refs[0].kind === 'rect' &&
    c.quads[0] === refs[0].quad
  ) {
    code.push(
      '  obtain ⟨oppA, oppB⟩ := oppositeSides ' + names(...refs[0].quad) + ' h0.1',
      '  have theoremFact := rectArea ' + names(...refs[0].quad) + ' h0',
      '  simp only [lenSymmetry] at oppA oppB theoremFact ⊢',
      '  simp only [oppA, oppB] at theoremFact ⊢'
    );
    return done();
  }
  if (
    row.reason === 'tri_area' &&
    c.triangles?.length === 1 &&
    refs.length === 1 &&
    refs[0].kind === 'perp'
  ) {
    const vertices = c.triangles[0],
      lines = refs[0].lines;
    for (const [base, alt] of [lines, [...lines].reverse()]) {
      const [b, d] = base;
      if (![b, d].every((x) => vertices.includes(x))) continue;
      const a = [...vertices].find((x) => !base.includes(x));
      if (!alt.includes(a)) continue;
      const h = alt.replace(a, '');
      const onEnd = base.includes(h);
      if (
        !onEnd &&
        !diagram.some(
          (k) => k.type === 'between' && [k.a, k.o, k.b].sort().join('') === [b, d, h].sort().join('')
        )
      )
        continue;
      const incidence = onEnd ? '(by unfold turn; ring)' : fact(at('turn', b, d, h) + ' = 0');
      code.push(
        '  have perpendicularFact := ' + orient(h + a + base, lines.join(''), 'h0'),
        '  have theoremFact := heightArea ' + names(a, b, d, h) + ' ' + incidence + ' perpendicularFact.2.2'
      );
      return done();
    }
    return null;
  }
  if (row.reason === 'tangent_radius' && c.kind === 'right' && !refs.length) {
    const [a, v, b] = c.ang;
    const t = diagram.find(
      (x) => x.type === 'tangent' && x.t === v && [a, b].sort().join('') === [x.o, x.p].sort().join('')
    );
    if (!t) return null;
    const given = fact(at('tangentAt', t.p, t.t, t.o));
    const proof = '(radiusAtTangent ' + names(t.p, t.t, t.o) + ' ' + given + ')';
    return exact(t.o === a ? proof : 'rightReverse ' + proof);
  }
  if (row.reason === 'perp_def' && refs.length === 1) {
    if (c.kind === 'right' && refs[0].kind === 'perp') {
      const [a, v, b] = c.ang,
        raw = refs[0].lines.join(''),
        wanted = v + a + v + b;
      if (
        !refs[0].lines.every((line) => line.includes(v)) ||
        [...new Set(raw)].sort().join('') !== [a, v, b].sort().join('')
      )
        return null;
      return exact('perpRight ' + orient(wanted, raw, 'h0'));
    }
    if (c.kind === 'perp' && refs[0].kind === 'right') {
      const [a, v, b] = refs[0].ang,
        raw = v + a + v + b;
      if (
        !c.lines.every((line) => line.includes(v)) ||
        [...new Set(c.lines.join(''))].sort().join('') !== [a, v, b].sort().join('')
      )
        return null;
      const ha = distinct(v, a),
        hb = distinct(v, b);
      if (!ha || !hb) return null;
      code.push('  have theoremFact := rightPerp h0 ' + ha + ' ' + hb);
      return exact(orient(c.lines.join(''), raw));
    }
  }
  if (row.reason === 'radii' && c.segs) {
    const vs = sharedVertex(c.segs);
    if (!vs || refs.length) return bad();
    const proof = radii(...vs);
    return proof ? exact(proof) : bad();
  }
  if (row.reason === 'midpoint_def' && c.segs && !refs.length) {
    const vs = sharedVertex(c.segs);
    if (!vs) return bad();
    const [m, a, b] = vs;
    if (!diagram.some((d) => d.type === 'midpoint' && d.m === m && [a, b].every((x) => d.a.includes(x))))
      return bad();
    const h = fact(at('middle', m, a, b));
    code.push('  have midpointFact := midpointSides ' + names(m, a, b) + ' ' + h);
    return done();
  }
  if (row.reason === 'pythagoras' && c.kind === 'eq') {
    if (refs.length !== 1 || refs[0].kind !== 'right') return bad();
    const [a, v, b] = refs[0].ang;
    const sides = new Set(c.prop.match(/len p[A-Z] p[A-Z]/g));
    if (sides.size !== 3 || ![length(a, v), length(b, v), length(a, b)].every((s) => sides.has(s)))
      return null;
    code.push('  have theoremFact := pyth ' + names(a, v, b) + ' h0');
    // Only the theorem may justify this row. The right angle itself is not an
    // arithmetic premise that can establish an unrelated equation.
    return done();
  }
  if (row.reason === 'pyth_conv' && c.kind === 'right') {
    if (refs.length !== 1 || refs[0].kind !== 'eq') return bad();
    const [a, v, b] = c.ang;
    code.push('  apply pythBack ' + names(a, v, b));
    return done();
  }
  if (row.reason === 'equi_angles' && c.kind === 'sixty' && refs.every((r) => r.segs || r.kind === 'equi')) {
    if (!refs.length) return bad();
    const [a, o, b] = c.ang,
      ne = distinct(o, a);
    if (!ne) return bad();
    const positive = fact('0 < ' + length(o, a));
    refs.forEach((r, i) => {
      if (r.kind === 'equi') code.push('  obtain ⟨eqA' + i + ', eqB' + i + '⟩ := h' + i);
    });
    const h = have(eqLen(o, a, o, b)),
      k = have(eqLen(o, a, a, b));
    code.push(
      '  have theoremFact := equilateralCos ' +
        names(o, a, b) +
        ' (by simpa only [lenSymmetry] using ' +
        h +
        ') (by simpa only [lenSymmetry] using ' +
        k +
        ') (by simpa only [lenSymmetry] using ' +
        positive +
        ')'
    );
    return done();
  }
  if (row.reason === 'iso_base' && c.kind === 'angles') {
    if (refs.length !== 1 || !refs[0].segs) return bad();
    const vs = sharedVertex(refs[0].segs);
    if (!vs) return bad();
    const [o, a, b] = vs;
    if (
      c.angles
        .map((s) => s[1])
        .sort()
        .join('') !== [a, b].sort().join('') ||
      !c.angles.every((s) => [...s].sort().join('') === [o, a, b].sort().join(''))
    )
      return null;
    const h = have(eqLen(o, a, o, b));
    code.push(
      '  have theoremFact := baseCos ' + names(o, a, b) + ' (by simpa only [lenSymmetry] using ' + h + ')'
    );
    return done();
  }
  if (row.reason === 'iso_median' && c.kind === 'perp') {
    const bisected = problem.schoolGeometry && refs.length === 2 &&
      refs.some(x=>x.segs) && refs.some(x=>x.kind === 'angles');
    if (refs.length !== 2 || (!bisected && !refs.every((x) => x.segs))) return bad();
    for (const [om, ab] of [c.lines, [...c.lines].reverse()]) {
      for (const [o, m] of [om, [...om].reverse().join('')]) {
        const [a, b] = ab;
        const mid = diagram.some(
          (d) =>
            (d.type === 'between' && d.o === m && [d.a, d.b].sort().join('') === ab) ||
            (d.type === 'midpoint' && d.m === m && [...d.a].sort().join('') === ab)
        );
        if (!mid) continue;
        const omNe = distinct(o, m),
          abNe = distinct(a, b);
        if (!omNe || !abNe) continue;
        const h = bisected ? sasSide(m,o,a,m,o,b) : have(eqLen(m, a, m, b)),
          k = have(eqLen(o, a, o, b));
        if (!h) return null;
        code.push(
          '  have theoremFact := isoAltitude ' +
            names(o, m, a, b) +
            ' (by simpa only [lenSymmetry] using ' +
            h +
            ') (by simpa only [lenSymmetry] using ' +
            k +
            ') ' +
            omNe +
            ' ' +
            abNe
        );
        return exact(orient(c.lines.join(''), o + m + a + b));
      }
    }
    return bad();
  }
  if (row.reason === 'quad_test' && c.kind === 'kite') {
    if (refs.length !== 2 || !refs.every((x) => x.segs)) return bad();
    const [a, b, d, e] = c.quad;
    if (!genuineConvex(problem.points, c.quad)) return bad();
    const convex = fact(at('convex', ...c.quad));
    const h = have(eqLen(a, b, a, e)),
      k = have(eqLen(d, b, d, e));
    return exact(
      '⟨' +
        convex +
        ', by simpa only [lenSymmetry] using ' +
        h +
        ', by simpa only [lenSymmetry] using ' +
        k +
        '⟩'
    );
  }
  if (
    ['quad_props', 'kite_sides'].includes(row.reason) &&
    c.segs &&
    refs.length === 1 &&
    refs[0].kind === 'kite'
  ) {
    code.push('  obtain ⟨_, sidesA, sidesC⟩ := h0');
    return done();
  }
  if (problem.schoolGeometry && row.reason === 'SAS' && c.kind === 'cong') {
    const angle = refs.find(r=>r.kind === 'angles');
    if (refs.length !== 3 || !angle || refs.filter(r=>r.segs).length !== 2) return null;
    const canonical = s => [s,[...s].reverse().join('')].sort()[0];
    const match = orders.map(o=>rotation(c.tri,o)).find(t=>
      [canonical(t.slice(0,3)),canonical(t.slice(3))].sort().join('/') ===
      angle.angles.map(canonical).sort().join('/'));
    if (!match || !sasSide(...match)) return null;
  }
  if ((row.reason === 'SSS' || (problem.schoolGeometry && row.reason === 'SAS')) && c.kind === 'cong') {
    if (row.reason === 'SSS' && (refs.length !== 3 || !refs.every((x) => x.segs))) return bad();
    const [a, b, k, d, e, f] = c.tri;
    const hs = [
      [a, b, d, e],
      [b, k, e, f],
      [a, k, d, f]
    ].map((s) => have(eqLen(...s)));
    return exact('⟨' + hs.map((h) => 'by simpa only [lenSymmetry] using ' + h).join(', ') + '⟩');
  }
  if (row.reason === 'cpct_side' && c.segs && refs.length === 1 && refs[0].kind === 'cong') {
    code.push('  obtain ⟨side1, side2, side3⟩ := h0');
    return done();
  }
  if (row.reason === 'cpct_angle' && c.kind === 'angles' && refs.length === 1 && refs[0].kind === 'cong') {
    const rotations = orders.map((o) => rotation(refs[0].tri, o));
    const sameAngle = (a, b) => a === b || a === [...b].reverse().join('');
    const order = rotations.find((t) =>
      [c.angles, [...c.angles].reverse()].some(
        ([a, b]) => sameAngle(a, t.slice(0, 3)) && sameAngle(b, t.slice(3))
      )
    );
    if (!order) return null;
    const [a, v, b, d, w, e] = order;
    code.push('  obtain ⟨side1, side2, side3⟩ := h0');
    const sides = [[v, a, w, d], [v, b, w, e], [a, b, d, e]].map(
      ends => '(by simpa only [lenSymmetry] using ' + have(eqLen(...ends)) + ')'
    );
    code.push('  have corresponding := cosineOfSides ' + names(...order) + ' ' + sides.join(' '));
    return done();
  }
  if (row.reason === 'tangents_eq' && c.segs && !refs.length) {
    const vs = sharedVertex(c.segs);
    if (!vs) return bad();
    const [p, a, b] = vs;
    for (const t of diagram.filter((d) => d.type === 'tangent' && d.p === p && d.t === a)) {
      if (!diagram.some((d) => d.type === 'tangent' && d.p === p && d.t === b && d.o === t.o)) continue;
      const hr = radii(t.o, a, b);
      if (!hr) continue;
      const ra = '(radiusAtTangent ' + names(p, a, t.o) + ' ' + fact(at('tangentAt', p, a, t.o)) + ')';
      const rb = '(radiusAtTangent ' + names(p, b, t.o) + ' ' + fact(at('tangentAt', p, b, t.o)) + ')';
      const h = have(eqLen(t.o, a, t.o, b), hr);
      code.push(
        '  have theoremFact := tangents ' +
          names(p, t.o, a, b) +
          ' ' +
          ra +
          ' ' +
          rb +
          ' (by simpa only [lenSymmetry] using ' +
          h +
          ')'
      );
      return done();
    }
    return bad();
  }
  return null;
}
function orient(wanted, raw, term = 'theoremFact') {
  let [u, v] = [raw.slice(0, 2), raw.slice(2)];
  if (!(u.includes(wanted[0]) && u.includes(wanted[1]))) {
    [u, v] = [v, u];
    term = '(perpSwap ' + term + ')';
  }
  if (u[0] !== wanted[0]) term = '(perpReverse ' + term + ')';
  if (v[0] !== wanted[2]) term = '(perpSwap (perpReverse (perpSwap ' + term + ')))';
  return term;
}

function incidenceProgram(steps, statement, number, facts, radii) {
  const meaning = (s) =>
    s
      .replace(/\bp([A-Z])\b/g, (_, x) => String(x.charCodeAt(0) - 64))
      .replace(
        /\b(len|kite|congruent|convex)\b/g,
        (s) =>
          ({
            len: 'coreLen model',
            kite: 'coreKite model',
            congruent: 'coreCong model',
            convex: 'model.convex'
          })[s]
      );
  const params =
    '{V : Type} (model : SchoolFigure V)' + (radii.length ? ' (' + radii.join(' ') + ' : V)' : '');
  const args = ['model', ...radii].join(' ');
  const declarations = [],
    composition = [];
  // Normalizing the two ends of a segment is definitional equality for these
  // fixed point labels. All actual lengths remain universally quantified.
  const choose = (proofs) =>
    'first ' + proofs.flatMap((h) => ['| exact ' + h, '| exact Eq.symm ' + h]).join(' ');
  for (const [n, { claim, row, step }] of steps) {
    const bind = [
      ...step.facts.map((f, i) => '(d' + i + ' : ' + meaning(f) + ')'),
      ...row.refs.map((k, i) => '(h' + i + ' : ' + meaning(steps.get(k - 1).claim.prop) + ')')
    ].join(' ');
    let body;
    switch (row.reason) {
      case 'given':
        body = choose(['d0']);
        break;
      case 'common_side':
        body = 'rfl';
        break;
      case 'radii':
        body = 'exact d0.trans d1.symm';
        break;
      case 'quad_test':
        body = 'refine ⟨d0, ?_, ?_⟩\n  all_goals ' + choose(['h0', 'h1']);
        break;
      case 'SSS':
        body = 'refine ⟨?_, ?_, ?_⟩\n  all_goals ' + choose(['h0', 'h1', 'h2']);
        break;
      case 'cpct_side':
        body = choose(['h0.1', 'h0.2.1', 'h0.2.2']);
        break;
      default:
        body = choose(['h0.2.1', 'h0.2.2']);
        break;
    }
    declarations.push(
      'private theorem row' +
        n +
        ' ' +
        params +
        ' ' +
        bind +
        ' : ' +
        meaning(claim.prop) +
        ' := by\n  ' +
        body
    );
    const evidence = [...step.facts.map((f) => 'f' + facts.indexOf(f)), ...row.refs.map((k) => 's' + k)];
    composition.push('  have s' + (n + 1) + ' := row' + n + ' ' + [args, ...evidence].join(' '));
  }
  const bind = facts.map((f, i) => '(f' + i + ' : ' + meaning(f) + ')').join(' ');
  declarations.push(
    'theorem examGoal ' +
      params +
      ' ' +
      bind +
      ' : ' +
      meaning(statement.prop) +
      ' := by\n' +
      composition.join('\n') +
      '\n  ' +
      choose(['s' + (number + 1)]),
    '#print axioms examGoal'
  );
  return declarations.join('\n\n');
}

function candidate(geo, problem, rows, statement, number, parsed, givens) {
  const steps = new Map(),
    scope = new Set(),
    pointVars = new Set();
  let invalid = false;
  function visit(n) {
    if (steps.has(n)) return true;
    const row = rows[n],
      claim = parsed[n];
    if (!claim || row.cons) return false;
    if (row.refs.some((k) => !Number.isInteger(k) || k <= 0 || k > n)) {
      invalid = true;
      return true;
    }
    const refs = row.refs.map((k) => parsed[k - 1]);
    if (refs.some((r) => !r)) return false;
    const step = rowStep(problem, row, claim, refs, givens);
    if (!step) return false;
    if (step.invalid) {
      invalid = true;
      return true;
    }
    for (const k of row.refs) if (!visit(k - 1)) return false;
    for (const f of step.facts) scope.add(f);
    steps.set(n, { claim, row, step });
    return true;
  }
  if (!visit(number)) return null;
  if (invalid) return { invalid: true };
  const facts = [...scope],
    proof = [],
    local = [];
  for (const [n, { claim, row, step }] of steps) {
    for (const match of [claim.prop, step.code, ...step.facts].join(' ').matchAll(/\bp([A-Z])\b/g))
      pointVars.add(match[0]);
    const ds = step.facts.map((f, i) => '(d' + i + ' : ' + f + ')');
    const hs = row.refs.map((k, i) => '(h' + i + ' : ' + parsed[k - 1].prop + ')');
    local.push({ n, ds, hs, body: step.code, prop: claim.prop });
    proof.push({
      n,
      args: [...step.facts.map((f) => 'f' + facts.indexOf(f)), ...row.refs.map((k) => 's' + k)]
    });
  }
  for (const match of statement.prop.matchAll(/\bp[A-Z]\b/g)) pointVars.add(match[0]);
  const points = [...pointVars].sort(),
    raw = [statement.prop, ...facts, ...local.map((x) => x.body)].join(' ');
  const radii = [...new Set(raw.match(/\brad\d+\b/g) || [])].sort();
  const params = [
    ...(points.length ? ['(' + points.join(' ') + ' : Pt)'] : []),
    ...(radii.length ? ['(' + radii.join(' ') + ' : ℝ)'] : [])
  ].join(' ');
  const args = [...points, ...radii].join(' ');
  const declarations = local.map(
    ({ n, ds, hs, body, prop }) =>
      'private theorem row' + n + ' ' + [params, ...ds, ...hs].join(' ') + ' : ' + prop + ' := by\n' + body
  );
  const composed = proof.map(
    ({ n, args: pr }) => '  have s' + (n + 1) + ' := row' + n + ' ' + [args, ...pr].join(' ')
  );
  const binders = facts.map((f, i) => '(f' + i + ' : ' + f + ')').join(' ');
  const bridge =
    'private theorem targetFromRow ' +
    params +
    ' (w : ' +
    parsed[number].prop +
    ') : ' +
    statement.prop +
    ' := by first | exact w | exact Eq.symm w | (simp_all only [lenSymmetry,cosFlip] <;> first | assumption | nlinarith only [w])';
  const final =
    bridge +
    '\n\ntheorem examGoal ' +
    params +
    ' ' +
    binders +
    ' : ' +
    statement.prop +
    ' := by\n' +
    composed.join('\n') +
    '\n  exact targetFromRow ' +
    args +
    ' s' +
    (number + 1);
  const pure = [...steps.values()].every(
    ({ claim, row }) =>
      (claim.segs || ['kite', 'cong'].includes(claim.kind)) &&
      ['given', 'radii', 'common_side', 'quad_test', 'quad_props', 'kite_sides', 'SSS', 'cpct_side'].includes(
        row.reason
      )
  );
  return {
    source: pure
      ? incidenceProgram(steps, statement, number, facts, radii)
      : [...declarations, final, '#print axioms examGoal'].join('\n\n'),
    core: pure,
    rows: [...steps.keys()]
  };
}

// Each target needs its own witness. A separate, unrelated mistake does not
// cancel a sound proof, and a carried or unsupported step never becomes a Lean premise.
export function planPart(geo, problem, rows, checks) {
  const parse = (text) => planeClaim(geo, problem, text);
  const parsed = rows.map((row) => row.reason === 'triangle_area_two_angles'
    ? planeClaim(geo, problem, geo.expandNames(row.text, problem), true) : parse(row.text)),
    givens = problem.givens.map((g) => ({ ...g, c: parse(g.claim) }));
  return [problem.goal, ...(problem.additionalGoals || [])].map((goal, j) => {
    const target = parse(goal) || (rows.some(row => row.reason === 'triangle_area_two_angles') &&
      planeClaim(geo, problem, geo.expandNames(goal, problem), true));
    const attempts = [];
    rows.forEach((row, i) => {
      if (problem.schoolGeometry && problem.stage === 'L01' && matchesGoal(checks[i], j)) {
        const plan = bearingPlan(geo, problem, rows, checks, i, goal);
        if (plan) { attempts.push(plan); return; }
      }
      if (
        !target || !parsed[i] ||
        (parsed[i].key !== target.key &&
          !(checks[i]?.ok && (j ? checks[i].goalMatches?.includes(j) : checks[i].goal)))
      )
        return;
      if (
        checks[i]?.ok &&
        (checks[i].rounded || checks[i].numeric) &&
        (j ? checks[i].goalMatches?.includes(j) : checks[i].goal)
      ) {
        attempts.push({ legacy: true, witness: i });
        return;
      }
      const plan = candidate(geo, problem, rows, target, i, parsed, givens);
      if (plan) attempts.push({ ...plan, witness: i });
      else if (checks[i]?.ok && (j ? checks[i].goalMatches?.includes(j) : checks[i].goal))
        attempts.push({ legacy: true, witness: i });
    });
    return attempts;
  });
}
export function planRow(geo, problem, rows, i) {
  if (problem.schoolGeometry && problem.stage === 'L01' && rows[i]?.reason !== 'given' && geo.checkProof) {
    const plan = bearingPlan(geo, problem, rows, geo.checkProof(problem, rows).results, i, rows[i].text);
    if (plan) return plan;
  }
  const parsed = rows.map((r) => r.reason === 'triangle_area_two_angles'
    ? planeClaim(geo, problem, geo.expandNames(r.text, problem), true) : planeClaim(geo, problem, r.text)),
    claim = parsed[i];
  if (!claim || rows[i].reason === 'given') return null;
  const givens = problem.givens.map((g) => ({ ...g, c: planeClaim(geo, problem, g.claim) }));
  const plan = candidate(geo, problem, rows, claim, i, parsed, givens);
  return plan && { ...plan, witness: i };
}
function matchesGoal(check, j) {
  return check?.ok && (j ? check.goalMatches?.includes(j) : check.goal);
}
export function accepted(result) {
  if (
    !result ||
    result.exitCode !== 0 ||
    result.errors.some((e) => !e.startsWith('warning:')) ||
    /sorryAx/.test(result.output)
  )
    return false;
  const audit = result.output.match(
    /'[^'\n]*\bexamGoal' (?:depends on axioms:\s*\[([^\]]*)\]|does not depend on any axioms)/
  );
  return (
    !!audit &&
    (!audit[1] ||
      audit[1].split(',').every((s) => ['propext', 'Classical.choice', 'Quot.sound'].includes(s.trim())))
  );
}
