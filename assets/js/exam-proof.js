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
  // Bind bare line equations to the line the student was answering about
  // before checking the same rows in other parts' mathematical contexts.
  rows = rows.map(row => {
    if (!/^\s*[xy]\s*=/i.test(row.text)) return row;
    const variable = row.text.trim()[0];
    const line = row.lineName ?? (Object.hasOwn(problems[focus].names || {}, variable) ? '' : geo.requestedLine(problems[focus]));
    return line ? { ...row, text: line + ': ' + row.text } : row;
  });
  const earlier = rows.map(() => new Map());
  const checks = problems.map((source, part) => {
    const problem = Object.assign(Object.create(source), { examMode: true, allowImplicitLine: false });
    const view = geo.withConstructions(problem, rows);
    const givens = new Set(view.givensParsed.filter(Boolean).map(geo.claimKey));
    const ordinary = checkPartRows(geo, problem, rows, findTrigSubstitution);
    const carried = new Map();
    const scoped = rows.map((row, i) => {
      if (ordinary[i].ok || row.cons || row.reason === 'given' || !earlier[i].size) return row;
      const origin = earlier[i].get(geo.expandNames(row.text, view));
      if (origin === undefined || !givens.has(geo.claimKey(ordinary[i].parsed?.claim))) return row;
      carried.set(i, origin);
      return { ...row, reason: 'given', refs: [] };
    });
    const results = carried.size ? checkPartRows(geo, problem, scoped, findTrigSubstitution) : ordinary;
    results.forEach((r, i) => {
      if (!r.ok || r.rounded) return;
      if (carried.has(i)) r.carriedFrom = carried.get(i);
      else if (!rows[i].cons && rows[i].reason !== 'given') {
        const text = geo.expandNames(rows[i].text, view);
        if (!earlier[i].has(text)) earlier[i].set(text, part);
      }
    });
    return results;
  });
  // A combined solution can span parts. Its individual ticks and citations
  // must still use the verdict from the selected part.
  const valid = rows.every((_, i) => checks.some(context => context[i].ok));
  const proved = checks.map((context, part) => {
    return [problems[part].goal, ...(problems[part].additionalGoals || [])].every((_, goal) =>
      context.some(r => r.ok && (goal ? r.goalMatches?.includes(goal) : r.goal)));
  });
  return { results: checks[focus], proved, checks, valid };
}

export function citationNumbers(text, limit) {
  const source = text.trim();
  if (!source) return [];
  const values = new Set();
  for (const token of source.replace(/\s*[-–—־]\s*/g, '-').split(/\s*[,;،]\s*|\s+/)) {
    const match = token.match(/^(\d+)(?:-(\d+))?$/);
    if (!match) return [0];
    const first = Number(match[1]), last = Number(match[2] ?? first);
    if (first < 1 || last < first || last > limit) return [0];
    for (let n = first; n <= last; n++) values.add(n);
  }
  return [...values];
}

export function examModel(parts) {
  const rows = [];
  const givens = new Map();
  for (const part of parts) {
    const numbers = [];
    for (const row of JSON.parse(part.record.solution)) {
      const given = row.reason === 'given' && !row.cons && !row.refs?.length;
      if (given && givens.has(row.text)) {
        numbers.push(givens.get(row.text));
        continue;
      }
      rows.push({ ...row, refs: (row.refs || []).map(n => numbers[n - 1]) });
      numbers.push(rows.length);
      if (given) givens.set(row.text, rows.length);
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
