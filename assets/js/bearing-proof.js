// A ray is described by a bearing in degrees. Its smaller angle with another ray
// is min(|a-b|, 360-|a-b|). Free line bearings range over the entire half-turn.
// The drawing chooses their order and the side of each line, never a measured angle.
function directions(problem, vertex) {
  const rays = Object.keys(problem.points)
    .filter((p) => p !== vertex)
    .sort();
  if (!rays.length || !/^[A-Z]+$/.test(rays.join('')) || rays.some((p) => p.length !== 1)) return null;
  const [ox, oy] = problem.points[vertex];
  const turns = rays.map((p) => {
    const [x, y] = problem.points[p];
    return (Math.atan2(y - oy, x - ox) * 180) / Math.PI;
  });
  const lines = [],
    byRay = new Map();
  for (const [i, p] of rays.entries()) {
    const [x, y] = problem.points[p];
    if (Math.hypot(x - ox, y - oy) < 1e-8) return null;
    const whole = (turns[i] - turns[0] + 360) % 360;
    const reversed = whole > 180 - 1e-8 && whole < 360 - 1e-8;
    let half = whole % 180;
    if (Math.min(half, 180 - half) < 1e-8) half = 0;
    let line = lines.find((l) => Math.abs(l.half - half) < 1e-8);
    if (line) {
      // Never identify lines just because an approximate drawing aligns them.
      const stated = problem.config.some(
        (c) =>
          c.type === 'between' &&
          [c.a, c.o, c.b].sort().join('') === [p, vertex, line.first].sort().join('') &&
          (c.o === vertex) === (reversed !== line.reversed)
      );
      if (!stated) return null;
    } else {
      line = { first: p, reversed, half, variable: half === 0 ? '0' : 'd' + p };
      lines.push(line);
    }
    byRay.set(p, {
      value: reversed ? '(' + line.variable + ' + 180)' : line.variable,
      order: half + (reversed ? 180 : 0)
    });
  }
  const free = lines
    .sort((a, b) => a.half - b.half)
    .slice(1)
    .map((l) => l.variable);
  const bounds = ['0', ...free, '180'];
  const order = bounds.slice(1).map((b, i) => '(ord' + i + ' : ' + bounds[i] + ' ≤ ' + b + ')');
  return {
    byRay,
    params: [...(free.length ? ['(' + free.join(' ') + ' : ℝ)'] : []), ...order],
    bounds: order.map((_, i) => 'ord' + i).join(', ')
  };
}

const safeRules = new Set([
  'given',
  'algebra',
  'vert_angles',
  'adj_angles',
  'straight_angle',
  'angle_add',
  'perp_def',
  'bisector_def',
  'common_angle'
]);

// Certificates use the exact cited subproof. Geometric and algebraic equalities
// are proved in Lean under positional constraints and the exercise's own givens.
export function bearingPlan(geo, p, rows, checks, index, target) {
  if (!p.schoolGeometry || p.stage !== 'L01' || p.pendingCollinear?.length || !checks?.[index]?.ok)
    return null;
  const parse = (text) => geo.parseClaim(text, p)?.claim;
  const targetClaim = parse(target);
  const vertex =
    targetClaim?.type === 'perp'
      ? targetClaim.a.find((x) => targetClaim.b.includes(x))
      : [...(targetClaim?.L?.terms || []), ...(targetClaim?.R?.terms || [])].find((x) => x.t.kind === 'ang')
          ?.t.p[1];
  if (!vertex || !p.points[vertex]) return null;
  const context = directions(p, vertex);
  if (!context) return null;

  const angles = new Map();
  function angle(a, v, b) {
    if (v !== vertex || !context.byRay.has(a) || !context.byRay.has(b)) return null;
    const ends = [a, b].sort();
    const [x, y] = ends.map((k) => context.byRay.get(k));
    const term = '(rayAngle ' + x.value + ' ' + y.value + ')';
    if (!angles.has(term)) {
      const absRule = x.order >= y.order ? 'abs_of_nonneg' : 'abs_of_nonpos';
      const minRule = Math.abs(x.order - y.order) <= 180 ? 'min_eq_left' : 'min_eq_right';
      const delta =
        x.order >= y.order ? '(' + x.value + ' - ' + y.value + ')' : '(' + y.value + ' - ' + x.value + ')';
      const size = minRule === 'min_eq_left' ? delta : '(360 - ' + delta + ')';
      angles.set(
        term,
        '  have ang' +
          angles.size +
          ' : ' +
          term +
          ' = ' +
          size +
          ' := by\n' +
          '    unfold rayAngle\n    rw [' +
          absRule +
          ' (by linarith only [' +
          context.bounds +
          ']), ' +
          minRule +
          ' (by linarith only [' +
          context.bounds +
          '])] <;> ring'
      );
    }
    return term;
  }
  function side(s) {
    const parts = [];
    if (!Number.isSafeInteger(s.k)) return null;
    if (s.k) parts.push('(' + s.k + ')');
    for (const { t, c } of s.terms) {
      if (t.kind !== 'ang' || !Number.isSafeInteger(c)) return null;
      const term = angle(...t.p);
      if (!term) return null;
      parts.push(c === 1 ? term : '((' + c + ') * ' + term + ')');
    }
    return '(' + (parts.join(' + ') || '0') + ')';
  }
  function sides(c) {
    if (c?.type === 'perp' && c.a.includes(vertex) && c.b.includes(vertex)) {
      const t = angle(
        c.a.find((x) => x !== vertex),
        vertex,
        c.b.find((x) => x !== vertex)
      );
      return t ? [t, '(90)'] : null;
    }
    if (c?.type !== 'eq' || c.of !== 'ang') return null;
    const ss = [side(c.L), side(c.R)];
    return ss.every(Boolean) ? ss : null;
  }

  const statement = sides(targetClaim);
  if (!statement) return null;
  const givens = p.givens.map((g) => sides(parse(g.claim)));
  const used = new Map(),
    premises = new Set();
  function visit(i) {
    if (used.has(i)) return true;
    const r = rows[i];
    if (!checks[i]?.ok || !r || r.cons || !safeRules.has(r.reason)) return false;
    const ss = sides(parse(r.text));
    if (!ss) return false;
    const refs = r.refs || [];
    if (!refs.every((n) => Number.isInteger(n) && n >= 1 && n <= i && visit(n - 1))) return false;
    const facts = refs.map((n) => used.get(n - 1).name);
    if (r.reason === 'given' || r.reason === 'bisector_def') {
      const k = givens.findIndex(
        (g) => g && (g.join('=') === ss.join('=') || [g[1], g[0]].join('=') === ss.join('='))
      );
      if (k < 0 || refs.length) return false;
      premises.add(k);
      facts.push('g' + k);
    }
    // Internal Lean names follow the cited subproof. A repeated conclusion with
    // identical premises therefore reuses its certificate at either row number.
    used.set(i, { name: 's' + (used.size + 1), prop: ss.join(' = '), facts });
    return true;
  }
  if (!visit(index)) return null;
  const binders = [
    ...context.params,
    ...[...premises].map((k) => '(g' + k + ' : ' + givens[k].join(' = ') + ')')
  ];
  const lemmas = [...angles.values()];
  const names = lemmas.map((_, i) => 'ang' + i);
  const steps = [...used.values()].map(
    (r) =>
      '  have ' +
      r.name +
      ' : ' +
      r.prop +
      ' := by linarith only [' +
      [...r.facts, ...names].join(', ') +
      ']'
  );
  const source = [
    'private noncomputable def rayAngle (x y : ℝ) : ℝ := min |x-y| (360-|x-y|)',
    'theorem examGoal ' + binders.join(' ') + ' : ' + statement.join(' = ') + ' := by',
    ...lemmas,
    ...steps,
    '  linarith only [' + used.get(index).name + ', ' + names.join(', ') + ']',
    '#print axioms examGoal'
  ].join('\n');
  return { source, core: false, rows: [...used.keys()], witness: index };
}
