// Check shorthand within one part. Only the student's last line of each
// expansion is available by row number or counted towards an exam goal.
function checkPartRows(geo, problem, rows, findTrigSubstitution) {
  const ordinary = geo.checkProof(problem, rows).results;
  const needsShortcut = (row, i) => !ordinary[i].ok && /sin|cos|tan/i.test(row.text) &&
    (!row.reason || ['sin_def', 'cos_def', 'tan_def', 'algebra'].includes(row.reason));
  if (!findTrigSubstitution || !rows.some(needsShortcut)) return ordinary;

  const expanded = [], ends = [], owners = [], plans = new Map();
  rows.forEach((row, i) => {
    // An unavailable citation still points to a future row, even after expansion.
    const refs = (row.refs || []).map(n => ends[n - 1] ?? expanded.length + 1);
    let plan;
    if (needsShortcut(row, i)) {
      const view = geo.withConstructions(problem, expanded);
      plan = findTrigSubstitution(view, expanded, expanded.length, row.text, row.reason, refs);
    }
    const steps = plan?.rows || [{ ...row, refs }];
    if (plan) {
      // A later shortcut can reuse a side or definition checked for an earlier
      // line. Show those premises too, with no internal row numbers in the UI.
      const priorRefs = new Set(steps.flatMap(step => step.refs).filter(n => n <= expanded.length));
      plans.set(i, [...Array.from(priorRefs, n => expanded[n - 1]), ...steps]);
    }
    for (const step of steps) {
      expanded.push(step);
      owners.push(i + 1);
    }
    ends.push(expanded.length);
  });
  if (!plans.size) return ordinary;
  const checked = geo.checkProof(problem, expanded).results;
  return ends.map((end, i) => {
    const r = { ...checked[end - 1], n: i + 1 };
    if (r.ok && plans.has(i)) r.trigSteps = plans.get(i);
    if (r.msg?.vars) {
      const vars = { ...r.msg.vars };
      if (['refBad', 'notBuiltYet', 'notTransversal', 'cpctSideNotCorr', 'cpctAngleNotCorr'].includes(r.msg.key)) vars.n = owners[vars.n - 1];
      if (r.msg.key === 'algebraFail') vars.rows = (rows[i].refs || []).join(', ');
      r.msg = { ...r.msg, vars };
    }
    return r;
  });
}

// All citations use the student's one row numbering. Each goal keeps its own
// diagram hypotheses, givens, named quantities and rounding requirements.
export function checkExamProof(geo, problems, rows, focus = 0, findTrigSubstitution) {
  const earlier = rows.map(() => false);
  const checks = problems.map(problem => {
    const view = geo.withConstructions(problem, rows);
    const givens = new Set(view.givensParsed.filter(Boolean).map(geo.claimKey));
    const scoped = rows.map((row, i) => {
      if (!earlier[i] || row.cons || row.reason === 'given') return row;
      const parsed = geo.parseClaim(row.text, view);
      // A result established earlier may be cited directly in a part that
      // explicitly carries that result forward as an assumption.
      return parsed.ok && givens.has(geo.claimKey(parsed.claim)) ? { ...row, reason: 'given', refs: [] } : row;
    });
    const results = checkPartRows(geo, problem, scoped, findTrigSubstitution);
    results.forEach((r, i) => { if (r.ok && !r.rounded) earlier[i] = true; });
    return results;
  });
  const results = rows.map((_, i) => checks[focus][i].ok ? checks[focus][i] :
    checks.find(context => context[i].ok)?.[i] || checks[focus][i]);
  const firstError = results.findIndex(r => !r.ok);
  const proved = checks.map((context, part) => {
    const prefix = firstError < 0 ? context : context.slice(0, firstError);
    return [problems[part].goal, ...(problems[part].additionalGoals || [])].every((_, goal) =>
      prefix.some(r => r.ok && (goal ? r.goalMatches?.includes(goal) : r.goal)));
  });
  return { results, proved, checks, valid: firstError === -1 };
}

export function examModel(parts) {
  const rows = [];
  for (const part of parts) {
    const offset = rows.length;
    for (const row of JSON.parse(part.record.solution)) {
      rows.push({ ...row, refs: (row.refs || []).map(n => offset + n) });
    }
  }
  return rows;
}

// The opening drawing is the reference frame. Compatible details from later
// parts add points and lines to it. A part with a different diagram or scale
// can be shown in the same figure without mixing two coordinate systems.
export function examDrawing(opening, problems) {
  const points = { ...opening.points }, segments = new Set(opening.segments);
  const config = [...opening.config], labels = { ...opening.labelOffset };
  const circles = new Set(config.filter(c => c.type === 'circle').map(c => [c.o, ...c.on].join(',')));
  const compatible = problems.map(p => {
    const shared = Object.keys(p.points).filter(n => points[n]);
    if (!shared.length || shared.some(n => Math.hypot(points[n][0] - p.points[n][0], points[n][1] - p.points[n][1]) > 1e-5)) return false;
    Object.assign(points, p.points);
    for (const [name, offset] of Object.entries(p.labelOffset || {})) labels[name] ??= offset;
    for (const line of p.segments) if (!segments.has([...line].reverse().join(''))) segments.add(line);
    for (const c of p.config.filter(c => c.type === 'circle')) {
      const key = [c.o, ...c.on].join(',');
      if (!circles.has(key)) { circles.add(key); config.push(c); }
    }
    return true;
  });
  return { shared: { points, segments: [...segments], config, labelOffset: labels }, compatible };
}
