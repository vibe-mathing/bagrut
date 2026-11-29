// Presentation for the Bagrut diagrams. Regions, axes and unnamed circles belong to the
// illustration. Only the geometry in the student's problem is available to the proof checker.
const NS = 'http://www.w3.org/2000/svg';
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function element(tag, attrs) {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

function circumcircle(a, b, c) {
  const [x, y] = a;
  const u = b[0] - x, v = b[1] - y, w = c[0] - x, z = c[1] - y;
  const det = 2 * (u * z - v * w);
  if (Math.abs(det) < 1e-8) return null;
  const p = u * u + v * v, q = w * w + z * z;
  const center = [x + (p * z - q * v) / det, y + (u * q - w * p) / det];
  return { center, radius: distance(center, a) };
}

function intersects(a, b, gap = 1) {
  return a.x < b.x + b.width + gap && a.x + a.width + gap > b.x
    && a.y < b.y + b.height + gap && a.y + a.height + gap > b.y;
}

// Keep the editor's placement whenever possible. Only a colliding label moves, staying
// near its own vertex and trying the editor's preferred direction first.
function placeLabels(svg, points, marks) {
  const occupied = [...svg.querySelectorAll('.figure-axis-label')].map(el => el.getBBox());
  const dots = Object.values(points).map(([x, y]) => ({ x: x - 3.4, y: y - 3.4, width: 6.8, height: 6.8 }));
  const bounds = svg.viewBox.baseVal;
  const allowed = b => b.x >= bounds.x && b.y >= bounds.y && b.x + b.width <= bounds.x + bounds.width
    && b.y + b.height <= bounds.y + bounds.height && ![...occupied, ...dots].some(o => intersects(b, o));
  const captions = marks.filter(m => m.label && ['arc', 'len', 'area'].includes(m.type));
  svg.querySelectorAll('.dg-marks .dg-mlabel').forEach((el, i) => {
    const rect = el.getBBox(), vertex = points[captions[i]?.ang?.[1]];
    if (vertex && !allowed(rect)) {
      const x = +el.getAttribute('x'), y = +el.getAttribute('y');
      const length = distance(vertex, [x, y]);
      for (const offset of [9, -9, 18, -18, 27, 36]) {
        const dx = offset * (x - vertex[0]) / length, dy = offset * (y - vertex[1]) / length;
        if (!allowed({ x: rect.x + dx, y: rect.y + dy, width: rect.width, height: rect.height })) continue;
        el.setAttribute('x', x + dx); el.setAttribute('y', y + dy);
        break;
      }
    }
    occupied.push(el.getBBox());
  });
  const labels = [...svg.querySelectorAll('.dg-label')];
  for (const el of labels) {
    const [x, y] = points[el.textContent];
    const px = +el.getAttribute('x'), py = +el.getAttribute('y');
    const rect = el.getBBox();
    if (allowed(rect)) { occupied.push(rect); continue; }
    const dir = Math.atan2(py - y, px - x);
    let placed = false;
    for (const radius of [20, 25, 31, 38, 46]) {
      for (const step of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8]) {
        const angle = dir + step * Math.PI / 8;
        const nx = x + radius * Math.cos(angle), ny = y + radius * Math.sin(angle);
        const box = { x: rect.x + nx - px, y: rect.y + ny - py, width: rect.width, height: rect.height };
        if (!allowed(box)) continue;
        el.setAttribute('x', nx); el.setAttribute('y', ny);
        occupied.push(box); placed = true; break;
      }
      if (placed) break;
    }
    if (!placed) occupied.push(rect);
  }
}

let patternId = 0;
function decorate(svg, problem, decor) {
  const labels = [...svg.querySelectorAll('.dg-label')];
  const dots = [...svg.querySelectorAll('.dg-point')];
  const points = Object.fromEntries(labels.map((label, i) => [label.textContent, [dots[i].cx.baseVal.value, dots[i].cy.baseVal.value]]));
  const layer = element('g', { class: 'figure-context' });
  svg.prepend(layer);
  const fills = element('g', { fill: 'var(--muted)', 'fill-opacity': 0.28 });
  layer.append(fills);
  let left = 0, top = 0, right = 420, bottom = 320;
  const circles = problem.config.filter(c => c.type === 'circle' && c.on?.length);
  const paths = svg.querySelectorAll('.dg-lines .dg-circle');
  const drawn = circles.map(c => ({ center: points[c.o], radius: distance(points[c.o], points[c.on[0]]) }));
  for (const { through } of decor.circles || []) {
    if (!through.every(n => points[n])) continue;
    const circle = circumcircle(...through.map(n => points[n]));
    if (!circle || drawn.some(c => distance(c.center, circle.center) < 0.6 && Math.abs(c.radius - circle.radius) < 0.6)) continue;
    const { center: [cx, cy], radius: r } = circle;
    layer.append(element('circle', { class: 'dg-line figure-circumcircle', cx, cy, r }));
    left = Math.min(left, cx - r - 15); right = Math.max(right, cx + r + 15);
    top = Math.min(top, cy - r - 15); bottom = Math.max(bottom, cy + r + 15);
    drawn.push(circle);
  }
  for (const { center, diameter, side, opposite } of decor.semicircles || []) {
    const i = circles.findIndex(c => c.o === center);
    const [a, b] = [...diameter].map(n => points[n]), s = points[side];
    if (i < 0 || !a || !b || !s) continue;
    const cross = (b[0] - a[0]) * (s[1] - a[1]) - (b[1] - a[1]) * (s[0] - a[0]);
    const sweep = (cross < 0) !== !!opposite ? 1 : 0, r = distance(a, b) / 2;
    paths[i].setAttribute('d', `M${a}A${r} ${r} 0 0 ${sweep} ${b}`);
    paths[i].classList.add('figure-semicircle');
  }
  for (const rings of decor.regions || []) {
    if (rings.every(ring => [...ring].every(n => points[n]))) {
      const d = rings.map(ring => 'M' + [...ring].map(n => points[n].join(',')).join('L') + 'Z').join(' ');
      fills.append(element('path', { d, 'fill-rule': 'evenodd' }));
    }
  }
  for (const { center, through } of decor.disks || []) {
    const i = circles.findIndex(c => c.o === center && c.on.includes(through));
    if (i >= 0) fills.append(element('circle', { cx: points[center][0], cy: points[center][1], r: drawn[i].radius }));
  }
  if (decor.tiles) {
    const { outline, across, down, alternate } = decor.tiles;
    if ([...outline].every(n => points[n])) {
      const [a, b, , d] = [...outline].map(n => points[n]);
      const id = 'bagrut-tiles-' + ++patternId;
      const transform = `matrix(${(b[0]-a[0])/across} ${(b[1]-a[1])/across} ${(d[0]-a[0])/down} ${(d[1]-a[1])/down} ${a[0]} ${a[1]})`;
      const pattern = element('pattern', { id, width: 2, height: 2, patternUnits: 'userSpaceOnUse', patternTransform: transform });
      if (alternate) pattern.append(element('path', { d: 'M0 0h1v1H0z M1 1h1v1H1z' }));
      else pattern.append(element('path', { d: 'M0 2V0H2 M1 0V2 M0 1H2', fill: 'none', stroke: 'var(--ink)', 'stroke-width': 0.04 }));
      const defs = element('defs', {}); defs.append(pattern); layer.prepend(defs);
      fills.append(element('polygon', { points: [...outline].map(n => points[n].join(',')).join(' '), fill: `url(#${id})` }));
    }
  }
  if (decor.axes) {
    const names = Object.keys(points);
    const a = names[0], b = names.reduce((best, n) => distance(points[a], points[n]) > distance(points[a], points[best]) ? n : best, a);
    const scale = distance(points[a], points[b]) / distance(problem.points[a], problem.points[b]);
    const x = points[a][0] - scale * problem.points[a][0], y = points[a][1] + scale * problem.points[a][1];
    if (Number.isFinite(x) && Number.isFinite(y)) {
      left = Math.min(left, x - 24); right = Math.max(right, x + 24);
      top = Math.min(top, y - 24); bottom = Math.max(bottom, y + 24);
      const axes = element('g', { class: 'figure-axes', stroke: 'var(--muted)', 'stroke-width': 1, fill: 'none' });
      axes.append(element('path', { d: `M${left+6} ${y}H${right-12}m-5 -3 5 3 -5 3 M${x} ${bottom-6}V${top+12}m-3 5 3 -5 3 5` }));
      layer.prepend(axes);
      for (const [letter, lx, ly] of [['x',right-18,y-8], ['y',x+10,top+18]]) {
        const el = element('text', { class: 'figure-axis-label', x: lx, y: ly, fill: 'var(--muted)', 'font-size': 13, direction: 'ltr' });
        el.textContent = letter; layer.append(el);
      }
    }
  }
  svg.setAttribute('viewBox', [left, top, right-left, bottom-top].join(' '));
  dots.forEach((dot, i) => {
    const p = points[labels[i].textContent];
    const nearest = Math.min(...Object.values(points).filter(other => other !== p).map(other => distance(p, other)));
    dot.setAttribute('r', Math.min(3.4, nearest / 3));
  });
  placeLabels(svg, points, problem.marks || []);
  if (document.fonts.status === 'loading') document.fonts.ready.then(() => {
    if (svg.contains(labels[0])) placeLabels(svg, points, problem.marks || []);
  });
}

export function showDiagram(host, diagram, problem, decor = {}) {
  const dg = diagram.renderDiagram(problem, { width: 420, height: 320, animate: false });
  host.replaceChildren(dg.el);
  decorate(dg.el, problem, decor);
  return {
    el: dg.el, pick: dg.pick, setVariableLabels: dg.setVariableLabels,
    sync(view) {
      if (dg.sync(view)) decorate(dg.el, view, decor);
    },
  };
}
