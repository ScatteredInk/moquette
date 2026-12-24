// Outlines: joining and cutting areas bounded by lines, circular arcs and curves, for shapes built from other shapes.
//
// An area is a set of edges, each a line or a circular arc, with the area on its left: (-dy, dx) of its direction. A curve
// is a chain of lines close to it, each knowing which part of the curve it stands for. The edges of an area and of a part
// are split at the points of the 6-place grid they pass through: their ends, and where they cross. The pieces make a planar
// graph, whose faces are traced and given winding numbers face by face, and a piece is kept where the result is inside on
// one side of it and outside on the other, turned so that the result is on its left. The pieces kept are linked into closed
// outlines. Every point is rounded to 6 decimal places, and after that the working uses only + − × ÷ and square roots,
// which every JavaScript engine rounds alike, so an outline is the same in every engine.

import { apply, cubicOf } from "./geometry.js";

/** a number rounded to 6 decimal places, never -0 */
export const round6 = (n) => {
  const r = Math.round(n * 1e6) / 1e6;
  return r === 0 ? 0 : r;
};

// lengths and products below this are taken as 0
const EPS = 1e-9;
// lines and circles this close are one; a quarter-turn point this close to an arc's end is that end; pieces between the
// same two points whose middles are this close are one edge: two steps of the 6-place grid
const TOL = 2e-6;
const TOL2 = TOL * TOL;

const keyOf = (p) => `${p[0]},${p[1]}`;
const same = (p, q) => p[0] === q[0] && p[1] === q[1];
const dist2 = (p, q) => {
  const dx = p[0] - q[0],
    dy = p[1] - q[1];
  return dx * dx + dy * dy;
};
const cross = (ax, ay, bx, by) => ax * by - ay * bx;

/**
 * An angle as a number from 0 up to 4 that grows with it, without trigonometry: 0 along +x, 1 along +y, 2 along -x, 3
 * along -y
 */
function pseudoAngle(dx, dy) {
  const s = Math.abs(dx) + Math.abs(dy);
  if (s === 0) return 0;
  const p = dy / s;
  if (dx >= 0) return dy >= 0 ? p : 4 + p;
  return 2 - p;
}
const mod4 = (a) => {
  const m = a % 4;
  return m < 0 ? m + 4 : m;
};

/* ── edges ──
   { a, b, arc, curve } with a and b points [x, y]; arc is null for a line, else { cx, cy, r, ccw }, ccw true when the
   centre is on the left of the direction of travel (SVG's sweep flag 1). Arcs are at most a quarter turn, within one
   quadrant of their centre, so each is monotone in x and in y. A line that stands for a piece of a curve has `curve`:
   { cubic, from, to, start, end }, the whole curve's four points, the piece's ends along it (from 0 to 1) and the line's
   ends as made. */

const line = (a, b) => ({ a, b, arc: null });
const reversed = (e) => ({
  a: e.b,
  b: e.a,
  arc: e.arc && { ...e.arc, ccw: !e.arc.ccw },
  curve: e.curve && {
    cubic: e.curve.cubic,
    from: e.curve.to,
    to: e.curve.from,
    start: e.curve.end,
    end: e.curve.start,
  },
});

/* ── curves ──
   A curve is joined and cut as lines between points along it, and the lines left of it in an outline are written as one
   curve again (commandsOf). */

// how far a line may run from the piece of a curve it stands for, in the unit box: a corner lies on two such lines, so with
// its rounding it is within 1/1000 of both curves
const FLAT = 0.0009;
// a curve that needs more lines than this is halved, so that only its pieces near the box take many
const LINES = 8;
// and at most this many times, for numbers too large to tell its points apart
const HALVINGS = 40;

/** A cubic curve's two halves, [x0, y0, … x3, y3] each: the same points whichever way the curve runs */
function halves(c) {
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const [p0, p1, p2, p3] = [0, 2, 4, 6].map((i) => [c[i], c[i + 1]]);
  const a = mid(p0, p1),
    b = mid(p1, p2),
    d = mid(p2, p3),
    ab = mid(a, b),
    bd = mid(b, d),
    m = mid(ab, bd);
  return [[p0, a, ab, m].flat(), [m, bd, d, p3].flat()];
}

/** The point i steps of n along a cubic curve: to the last digit the same as n - i steps along the curve run backwards */
const pointOf = (c, i, n) => {
  const t = i / n,
    u = (n - i) / n;
  return [0, 1].map(
    (o) =>
      u * u * u * c[o] +
      t * t * t * c[o + 6] +
      3 * (u * t) * (u * c[o + 2] + t * c[o + 4]),
  );
};

/**
 * A cubic curve as lines, each within FLAT of its piece of the curve, measured at the same place along both. A piece wholly
 * farther than `reach` from the box's centre along an axis is one line: an area clipped to the box is the same with it.
 */
function curveEdges(cubic, reach) {
  const out = [];
  let start = [cubic[0], cubic[1]];
  const walk = (c, from, to, left) => {
    const xs = [c[0], c[2], c[4], c[6]],
      ys = [c[1], c[3], c[5], c[7]];
    const outside = [xs, ys].some(
      (n) => Math.min(...n) > reach || Math.max(...n) < -reach,
    );
    // over n equal steps, a curve strays from its lines by at most an eighth of its second derivative, which is largest at
    // an end, over n²
    const bend = (i) => {
      const x = c[i] + c[i + 4] - 2 * c[i + 2],
        y = c[i + 1] + c[i + 5] - 2 * c[i + 3];
      return 0.75 * Math.sqrt(x * x + y * y);
    };
    const n =
      outside || !left
        ? 1
        : Math.max(1, Math.ceil(Math.sqrt(Math.max(bend(0), bend(2)) / FLAT)));
    if (n > LINES) {
      const [a, b] = halves(c),
        half = (from + to) / 2;
      walk(a, from, half, left - 1);
      walk(b, half, to, left - 1);
      return;
    }
    const at = (i) => from + ((to - from) * i) / n;
    for (let i = 1; i <= n; i++) {
      const end = pointOf(c, i, n).map(round6);
      if (!same(start, end))
        out.push({
          ...line(start, end),
          curve: { cubic, from: at(i - 1), to: at(i), start, end },
        });
      start = end;
    }
  };
  walk(cubic, 0, 1, HALVINGS);
  return out;
}

/** how far along its curve, from 0 to 1, a point of an edge lies */
function placeOn({ from, to, start, end }, p) {
  const dx = end[0] - start[0],
    dy = end[1] - start[1],
    t = ((p[0] - start[0]) * dx + (p[1] - start[1]) * dy) / (dx * dx + dy * dy);
  return from + (to - from) * Math.min(1, Math.max(0, t));
}

/**
 * The piece of a cubic curve between two places along it, either way, as a command from the point a to the point b. The
 * points that pull it move as its ends do, so it runs no farther from the curve than they lie
 */
function curveCommand(cubic, from, to, a, b) {
  // the curve's blossom: at (t, t, t) its point at t, and the piece's four points at the mixtures of `from` and `to`
  const at = (r, s, t) =>
    [0, 1].map((o) => {
      const mix = (p, q, w) => p * (1 - w) + q * w;
      const [p0, p1, p2, p3] = [0, 2, 4, 6].map((i) => cubic[i + o]);
      const u = mix(p1, p2, r);
      return mix(mix(mix(p0, p1, r), u, s), mix(u, mix(p2, p3, r), s), t);
    });
  const pulled = (p, end, q) => [0, 1].map((o) => round6(p[o] + q[o] - end[o]));
  return [
    "C",
    ...pulled(at(from, from, to), at(from, from, from), a),
    ...pulled(at(from, to, to), at(to, to, to), b),
    ...b,
  ];
}

/**
 * The centre and radius of the SVG arc from s to e, as SVG finds them; a radius too small to reach is grown, as SVG grows
 * it. An arc within rounding of a half turn has its centre at the chord's middle.
 * @returns {[number, number, number] | null} [cx, cy, r], or null when s and e are the same point
 */
export function arcCentre(s, e, r, large, sweep) {
  const dx = e[0] - s[0],
    dy = e[1] - s[1],
    l2 = dx * dx + dy * dy;
  if (l2 === 0) return null;
  const h2 = l2 / 4,
    mx = (s[0] + e[0]) / 2,
    my = (s[1] + e[1]) / 2;
  // within what moving the ends by TOL can change, a half turn: rounded ends can't place its centre more closely
  if (r * r - h2 <= 4 * r * TOL) return [mx, my, Math.max(r, Math.sqrt(h2))];
  const off = Math.sqrt(r * r - h2) / Math.sqrt(l2),
    side = sweep !== large ? 1 : -1;
  return [mx - side * off * dy, my + side * off * dx, r];
}

// the quarter-turn points of a circle, by pseudo-angle
const QUARTER = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

/** an arc from s to e round a centre, as edges of at most a quarter turn; none when s and e are the same point */
function arcEdges(s, e, [cx, cy, r], sweep) {
  if (same(s, e)) return [];
  const ccw = sweep === 1,
    a0 = pseudoAngle(s[0] - cx, s[1] - cy),
    a1 = pseudoAngle(e[0] - cx, e[1] - cy);
  const span = ccw ? mod4(a1 - a0) : mod4(a0 - a1);
  // the quarter-turn points the arc passes, in order
  const points = [];
  if (ccw) for (let q = Math.floor(a0) + 1; q < a0 + span; q++) points.push(q);
  else for (let q = Math.ceil(a0) - 1; q > a0 - span; q--) points.push(q);
  const arc = { cx, cy, r, ccw },
    out = [];
  let from = s;
  for (const q of points) {
    const [ux, uy] = QUARTER[mod4(q)];
    const p = [round6(cx + ux * r), round6(cy + uy * r)];
    // a quarter-turn point within TOL of an end is that end
    if (dist2(p, from) < TOL2 || dist2(p, e) < TOL2) continue;
    out.push({ a: from, b: p, arc });
    from = p;
  }
  out.push({ a: from, b: e, arc });
  return out;
}

/**
 * Shape commands (['M', x, y], ['L', x, y], ['A', r, large, sweep, x, y], ['C', …], ['Q', …], ['Z']) as edges. Each
 * subpath is closed, as filling closes it. `centres`, when given, holds each arc's centre by its command's place, so a centre
 * needn't be found again from rounded ends. Curves are followed closely within `reach` of the box's centre along each axis.
 * @param {Array<Array<string|number>>} cmds
 * @param {Array<[number, number] | null>} [centres]
 * @param {number} [reach]
 */
export function edgesOf(cmds, centres, reach = Infinity) {
  const out = [];
  let start = null,
    at = null;
  const close = () => {
    if (start && at && !same(start, at)) out.push(line(at, start));
    at = start;
  };
  cmds.forEach((c, i) => {
    if (c[0] === "M") {
      close();
      start = at = [c[1], c[2]];
    } else if (c[0] === "Z") close();
    else if (c[0] === "L") {
      const p = [c[1], c[2]];
      if (!same(p, at)) out.push(line(at, p));
      at = p;
    } else if (c[0] === "A") {
      const p = [c[4], c[5]],
        given = centres?.[i];
      const centre = given
        ? [given[0], given[1], c[1]]
        : arcCentre(at, p, c[1], c[2], c[3]);
      if (centre) out.push(...arcEdges(at, p, centre, c[3]));
      at = p;
    } else {
      out.push(...curveEdges(cubicOf(...at, c), reach));
      at = c.slice(-2);
    }
  });
  close();
  return out;
}

/**
 * The centre of each arc of shape commands, by the command's place (null for other commands), as `edgesOf` takes them
 * @param {Array<Array<string|number>>} cmds
 */
export function centresOf(cmds) {
  let start = null,
    at = null;
  return cmds.map((c) => {
    if (c[0] === "M") start = at = [c[1], c[2]];
    else if (c[0] === "Z") at = start;
    else if (c[0] !== "A") at = c.slice(-2);
    else {
      const p = [c[4], c[5]],
        centre = arcCentre(at, p, c[1], c[2], c[3]);
      at = p;
      return centre && [centre[0], centre[1]];
    }
    return null;
  });
}

/* ── crossings ──
   Splitting is snap rounding on the 6-place grid: every end of an edge and every point where two edges cross is rounded to
   a grid point, and every edge that passes through a grid point's cell is split there. Points in one cell are one point,
   and an edge that passes that close to a point passes through it, so the pieces meet only at their ends. */

// a cell of the grid is G wide; an edge passing within NEAR of a grid point passes through its cell (half its diagonal,
// and a little more for rounding)
const G = 1e-6;
const NEAR = 0.75 * G;

// whether a point on an arc's circle lies on the arc: between its ends, turning the arc's way round the centre
function onArc(e, p) {
  const { cx, cy, ccw } = e.arc,
    ax = e.a[0] - cx,
    ay = e.a[1] - cy,
    px = p[0] - cx,
    py = p[1] - cy,
    bx = e.b[0] - cx,
    by = e.b[1] - cy;
  const s = ccw ? 1 : -1;
  return s * cross(ax, ay, px, py) > 0 && s * cross(px, py, bx, by) > 0;
}
// an edge's bounding box, grown by a cell: [x0, y0, x1, y1]
const grownBox = ({ a, b }) => [
  Math.min(a[0], b[0]) - 2 * G,
  Math.min(a[1], b[1]) - 2 * G,
  Math.max(a[0], b[0]) + 2 * G,
  Math.max(a[1], b[1]) + 2 * G,
];
const boxesMeet = (p, q) =>
  p[2] >= q[0] && q[2] >= p[0] && p[3] >= q[1] && q[3] >= p[1];
// what an edge takes to join, in edges tried against each other
const BASE = 20;
/**
 * Which of `others` each box meets, as their places in order: boxes in order of their left sides, so each is tried only
 * against those that begin before it ends. Boxes no wider than `widest` that begin further left end before it begins.
 * `count`, when given, is told the work: for each box, how many it meets, a sixteenth of how
 * many it is tried against, and BASE more for the edge itself.
 */
function meeting(boxes, others, count) {
  const order = others
      .map((_, i) => i)
      .sort((i, j) => others[i][0] - others[j][0]),
    widest = others.reduce((w, b) => Math.max(w, b[2] - b[0]), 0);
  return boxes.map((box) => {
    let low = 0;
    for (let high = order.length; low < high; ) {
      const mid = (low + high) >> 1;
      if (others[order[mid]][0] < box[0] - widest) low = mid + 1;
      else high = mid;
    }
    const found = [],
      first = low;
    for (; low < order.length && others[order[low]][0] <= box[2]; low++)
      if (boxesMeet(box, others[order[low]])) found.push(order[low]);
    count?.(BASE + found.length + (low - first) / 16);
    return found.sort((i, j) => i - j);
  });
}
// arcs on circles within TOL in centre and radius are on one circle: they don't cross, and the ends of each split the other
const sameCircle = (e, f) =>
  Math.abs(e.arc.cx - f.arc.cx) < TOL &&
  Math.abs(e.arc.cy - f.arc.cy) < TOL &&
  Math.abs(e.arc.r - f.arc.r) < TOL;

// whether an edge passes through a grid point's cell, short of its ends
function passes(e, p) {
  if (same(p, e.a) || same(p, e.b)) return false;
  if (e.arc) {
    const d = Math.sqrt(dist2(p, [e.arc.cx, e.arc.cy]));
    return Math.abs(d - e.arc.r) <= NEAR && onArc(e, p);
  }
  const dx = e.b[0] - e.a[0],
    dy = e.b[1] - e.a[1],
    l2 = dx * dx + dy * dy,
    t = ((p[0] - e.a[0]) * dx + (p[1] - e.a[1]) * dy) / l2;
  if (t <= 0 || t >= 1) return false;
  const c = cross(dx, dy, p[0] - e.a[0], p[1] - e.a[1]);
  return c * c <= NEAR * NEAR * l2;
}

/**
 * Where two edges cross, unrounded, or touch: lines and circles that miss each other by less than TOL touch at the point
 * between them, so that two crossings too close to tell apart are one touch, never none. Edges along the same line or circle give none: their ends split each other.
 */
function crossings(e, f) {
  const onLine = (l, p) => {
    const dx = l.b[0] - l.a[0],
      dy = l.b[1] - l.a[1],
      t = ((p[0] - l.a[0]) * dx + (p[1] - l.a[1]) * dy) / (dx * dx + dy * dy);
    return t >= 0 && t <= 1;
  };
  // on an edge, or within TOL of an end, where its rounded end may be off its circle
  const on = (g, p) =>
    dist2(p, g.a) <= TOL2 ||
    dist2(p, g.b) <= TOL2 ||
    (g.arc ? onArc(g, p) : onLine(g, p));
  if (!e.arc && !f.arc) {
    const d1x = e.b[0] - e.a[0],
      d1y = e.b[1] - e.a[1],
      d2x = f.b[0] - f.a[0],
      d2y = f.b[1] - f.a[1];
    const den = cross(d1x, d1y, d2x, d2y),
      wx = f.a[0] - e.a[0],
      wy = f.a[1] - e.a[1];
    const l1 = Math.sqrt(d1x * d1x + d1y * d1y),
      l2 = Math.sqrt(d2x * d2x + d2y * d2y);
    if (Math.abs(den) <= EPS * l1 * l2) return [];
    const t = cross(wx, wy, d2x, d2y) / den,
      u = cross(wx, wy, d1x, d1y) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) return [];
    return [[e.a[0] + t * d1x, e.a[1] + t * d1y]];
  }
  if (e.arc && f.arc) {
    if (sameCircle(e, f)) return [];
    const { cx: x1, cy: y1, r: r1 } = e.arc,
      { cx: x2, cy: y2, r: r2 } = f.arc;
    const dx = x2 - x1,
      dy = y2 - y1,
      d2 = dx * dx + dy * dy;
    if (d2 < TOL2) return [];
    const d = Math.sqrt(d2),
      a = (r1 * r1 - r2 * r2 + d2) / (2 * d),
      h2 = r1 * r1 - a * a;
    // circles that miss each other by less than TOL touch
    if (-h2 > 2 * Math.min(r1, r2) * TOL) return [];
    const h = h2 > 0 ? Math.sqrt(h2) : 0,
      bx = x1 + (a * dx) / d,
      by = y1 + (a * dy) / d;
    const pts = [[bx - (h * dy) / d, by + (h * dx) / d]];
    if (h > 0) pts.push([bx + (h * dy) / d, by - (h * dx) / d]);
    return pts.filter((p) => on(e, p) && on(f, p));
  }
  // a line and an arc
  const [l, c] = e.arc ? [f, e] : [e, f];
  const { cx, cy, r } = c.arc,
    dx = l.b[0] - l.a[0],
    dy = l.b[1] - l.a[1],
    fx = l.a[0] - cx,
    fy = l.a[1] - cy;
  const A = dx * dx + dy * dy,
    B = 2 * (fx * dx + fy * dy),
    C = fx * fx + fy * fy - r * r;
  // -disc / 4A is the square of the line's distance from the centre, less r²: about 2r times how far it misses
  let disc = B * B - 4 * A * C;
  if (disc < 0) {
    if (-disc / (4 * A) > 2 * r * TOL) return [];
    disc = 0;
  }
  const sq = Math.sqrt(disc),
    ts = sq > 0 ? [(-B - sq) / (2 * A), (-B + sq) / (2 * A)] : [-B / (2 * A)];
  return ts
    .map((t) => [l.a[0] + t * dx, l.a[1] + t * dy])
    .filter((p) => on(l, p) && on(c, p));
}

// where a point falls along an edge, for ordering the points an edge is split at
function along(e, p) {
  if (!e.arc)
    return (
      (p[0] - e.a[0]) * (e.b[0] - e.a[0]) + (p[1] - e.a[1]) * (e.b[1] - e.a[1])
    );
  const { cx, cy, ccw } = e.arc,
    a0 = pseudoAngle(e.a[0] - cx, e.a[1] - cy),
    a = pseudoAngle(p[0] - cx, p[1] - cy);
  // an arc is at most a quarter turn, so a point just short of its start, by rounding, counts as before it
  const t = ccw ? mod4(a - a0) : mod4(a0 - a);
  return t > 2 ? t - 4 : t;
}

/**
 * Every edge split at every grid point whose cell it passes through: the ends of edges and the points where they cross.
 * A crossing that rounding carried past an edge's end is that end: the two points are one, the first of them in x then y,
 * and a piece whose ends become one is dropped.
 */
function split(edges, count) {
  const points = new Map(),
    merges = [];
  const add = (p) => {
    const q = [round6(p[0]), round6(p[1])],
      k = keyOf(q);
    if (!points.has(k)) points.set(k, q);
    return points.get(k);
  };
  for (const e of edges) {
    add(e.a);
    add(e.b);
  }
  const cut = edges.map(() => []),
    boxes = edges.map(grownBox);
  meeting(boxes, boxes, count).forEach((met, i) => {
    for (const j of met) {
      if (j <= i) continue;
      const e = edges[i],
        f = edges[j];
      for (const m of crossings(e, f)) {
        const p = add(m);
        // rounding may carry a crossing near an edge's end past it: the crossing is then that end
        for (const [g, n] of [
          [e, i],
          [f, j],
        ])
          if (within(g, p)) cut[n].push(p);
          else if (!same(p, g.a) && !same(p, g.b))
            merges.push([p, dist2(p, g.a) < dist2(p, g.b) ? g.a : g.b]);
      }
    }
  });
  const all = [...points.values()],
    near = meeting(
      boxes,
      all.map((p) => [...p, ...p]),
      count,
    );
  edges.forEach((e, i) => {
    for (const n of near[i]) if (passes(e, all[n])) cut[i].push(all[n]);
    // on one circle with another arc, it is split at that arc's ends
    if (e.arc) {
      count?.(edges.length / 16);
      for (const f of edges)
        if (f !== e && f.arc && sameCircle(e, f))
          for (const p of [f.a, f.b]) if (within(e, p)) cut[i].push(p);
    }
  });
  // a crossing and the end it was carried past are one point
  const parent = new Map(all.map((p) => [keyOf(p), keyOf(p)]));
  const find = (k) => {
    while (parent.get(k) !== k) k = parent.get(k);
    return k;
  };
  const first = (p, q) =>
    p[0] < q[0] || (p[0] === q[0] && p[1] < q[1]) ? p : q;
  const join = (p, q) => {
    const a = find(keyOf(p)),
      b = find(keyOf(q));
    if (a === b) return;
    const [keep, drop] =
      first(points.get(a), points.get(b)) === points.get(a) ? [a, b] : [b, a];
    parent.set(drop, keep);
  };
  for (const [p, q] of merges) join(p, q);
  const at = (p) => points.get(find(keyOf(p)));
  const out = [];
  edges.forEach((e, i) => {
    const pts = cut[i]
      .map((p) => [along(e, p), p])
      .sort((u, v) => u[0] - v[0])
      .map(([, p]) => p);
    let from = e.a;
    for (const p of [...pts, e.b]) {
      if (same(p, from)) continue;
      const a = at(from),
        b = at(p);
      if (!same(a, b)) out.push({ ...e, a, b });
      from = p;
    }
  });
  return out;
}

// whether a point falls between an edge's ends, short of both
function within(e, p) {
  if (same(p, e.a) || same(p, e.b)) return false;
  const t = along(e, p);
  if (!e.arc) return t > 0 && t < dist2(e.a, e.b);
  return t > 0 && t < along(e, e.b);
}

/* ── which side is inside ── */

/**
 * Whether an edge is taken as straight when deciding sides: a line, or an arc so short that it strays from its chord by
 * less than a tenth of TOL, less than its ends may be off its circle
 */
function straight(e) {
  if (!e.arc) return true;
  const c2 = dist2(e.a, e.b);
  return c2 < 0.8 * TOL * e.arc.r;
}

// an edge's middle point; an arc's lies on the line halving the angle between its ends, which is at most a quarter turn
function middle(e) {
  if (straight(e)) return [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
  const { cx, cy, r } = e.arc,
    vx = e.a[0] + e.b[0] - 2 * cx,
    vy = e.a[1] + e.b[1] - 2 * cy,
    l = Math.sqrt(vx * vx + vy * vy);
  return [cx + (r * vx) / l, cy + (r * vy) / l];
}

/**
 * Each piece's group: pieces between the same two points whose middles lie within TOL of each other are one edge,
 * whichever way they run and whether lines or arcs. Gives each piece the number of its group, numbered in order.
 */
function groups(pieces) {
  const byEnds = new Map(),
    out = [];
  let n = 0;
  for (const e of pieces) {
    const k = [keyOf(e.a), keyOf(e.b)].sort().join(" ");
    if (!byEnds.has(k)) byEnds.set(k, []);
    const m = middle(e),
      found = byEnds.get(k).find((g) => dist2(g.m, m) < TOL2);
    if (found) out.push(found.id);
    else {
      byEnds.get(k).push({ m, id: n });
      out.push(n++);
    }
  }
  return out;
}

/**
 * How an edge changes the winding number of a point that moves across the line through `m` along the axis (x when
 * `axis` is 0, y when 1), from beyond `m` to `m` itself: +1 or -1 when the edge crosses that line beyond m, else 0.
 * Edges on the line's own level count by the half-open rule, so a vertex on it is counted once.
 */
function crossing(e, m, axis) {
  const u = axis,
    v = 1 - axis;
  const a = e.a,
    b = e.b,
    mv = m[v];
  const up = a[v] <= mv && mv < b[v],
    down = b[v] <= mv && mv < a[v];
  if (!up && !down) return 0;
  let x;
  if (mv === a[v]) x = a[u];
  else if (mv === b[v]) x = b[u];
  else if (straight(e))
    x = a[u] + ((mv - a[v]) * (b[u] - a[u])) / (b[v] - a[v]);
  else {
    // on a circle round the arc's centre, on the side of it the arc's ends are on, whose radius runs from the first end's
    // distance from the centre to the second's: so the piece runs from end to end, as the pieces beside it do, though
    // its rounded ends may be off the arc's own circle
    const c = [e.arc.cx, e.arc.cy],
      t = (mv - a[v]) / (b[v] - a[v]),
      ra = Math.sqrt(dist2(a, c)),
      rr = ra + (Math.sqrt(dist2(b, c)) - ra) * t,
      dv = mv - c[v],
      h2 = rr * rr - dv * dv;
    x = c[u] + (a[u] + b[u] > 2 * c[u] ? 1 : -1) * (h2 > 0 ? Math.sqrt(h2) : 0);
  }
  if (!(x > m[u])) return 0;
  return up ? 1 : -1;
}

/**
 * The point a distance d (as the crow flies) from an edge's start, along it: for an arc, on a circle round its centre
 * whose radius runs from its start's distance from the centre to its end's, as the piece is drawn between rounded ends
 */
function pointAt(e, d) {
  const len = Math.sqrt(dist2(e.a, e.b));
  if (straight(e))
    return [
      e.a[0] + ((e.b[0] - e.a[0]) * d) / len,
      e.a[1] + ((e.b[1] - e.a[1]) * d) / len,
    ];
  const { cx, cy, ccw } = e.arc,
    wx = e.a[0] - cx,
    wy = e.a[1] - cy,
    ra = Math.sqrt(wx * wx + wy * wy),
    rho = ra + ((Math.sqrt(dist2(e.b, [cx, cy])) - ra) * d) / len;
  // from the centre: x along its start's radius, h across it, the way the arc runs
  const x = (rho * rho - d * d + ra * ra) / (2 * ra),
    h2 = rho * rho - x * x,
    h = h2 > 0 ? Math.sqrt(h2) : 0,
    [tx, ty] = ccw ? [-wy, wx] : [wy, -wx];
  return [
    cx + (x * wx) / ra + (h * tx) / ra,
    cy + (x * wy) / ra + (h * ty) / ra,
  ];
}

/**
 * Edges leaving one point, sorted turning to the left (counterclockwise) round it. They are ordered by the direction they
 * leave in; two that leave in nearly one direction are ordered by where they are at half the shorter one's length,
 * counting how each curves, since pieces that meet only at their ends keep one order along their whole length, while
 * rounding can turn a direction by far more than it moves a point.
 * @param {Array<object>} list  edges, each leaving the same point
 * @returns {number[]} their places in `list`, in order
 */
function round(list) {
  const items = list.map((e, i) => {
    // an arc short enough to be taken as straight leaves along its chord: its rounded ends say more than its circle
    const flat = straight(e),
      [tx, ty] = flat
        ? [e.b[0] - e.a[0], e.b[1] - e.a[1]]
        : tangentAt(e, false);
    return {
      i,
      angle: pseudoAngle(tx, ty),
      k: flat ? 0 : curvature(e),
      len: Math.sqrt(dist2(e.a, e.b)),
    };
  });
  // measured from the middle of the widest gap between directions, so no near tie straddles the start
  const sorted = [...items].sort((p, q) => p.angle - q.angle);
  let cut = 0,
    gap = -1;
  sorted.forEach((p, n) => {
    const q = sorted[(n + 1) % sorted.length],
      g = n + 1 < sorted.length ? q.angle - p.angle : q.angle + 4 - p.angle;
    if (g > gap) {
      gap = g;
      cut = p.angle + g / 2;
    }
  });
  for (const p of items) p.angle = mod4(p.angle - cut);
  return items
    .sort((p, q) => {
      const d = p.angle - q.angle;
      if (Math.abs(d) > 1e-3) return d;
      // nearly one direction: the shorter one's far end, against the longer one at that distance; or, ending at one
      // point, their middles. A far end is a rounded point and lies off the other edge, or the other would be split there
      const e = list[p.i],
        f = list[q.i],
        v = e.a;
      let P, Q;
      if (same(e.b, f.b)) {
        P = middle(e);
        Q = middle(f);
      } else if (p.len <= q.len) {
        P = e.b;
        Q = pointAt(f, p.len);
      } else {
        P = pointAt(e, q.len);
        Q = f.b;
      }
      const [px, py] = P,
        [qx, qy] = Q;
      // the difference of two nearby directions, from -2 to 2, wherever they fall round the circle
      const turned =
        mod4(
          pseudoAngle(px - v[0], py - v[1]) -
            pseudoAngle(qx - v[0], qy - v[1]) +
            2,
        ) - 2;
      return turned !== 0 ? turned : p.k - q.k;
    })
    .map((p) => p.i);
}

/**
 * The area two areas make, as edges, or null when its pieces can't be laid out in the plane (see booleanOp).
 *
 * The pieces of both are a planar graph. Its faces are traced, each piece's two sides keeping to the left, turning at
 * each point to the next piece clockwise; a face's winding numbers follow from its neighbour's across a piece, by the
 * pieces of each area along it. Each group of connected pieces has an outer face, beside its leftmost point, whose winding
 * numbers come from a ray to the left through the other groups. So the sides of every piece agree, by construction.
 */
function combine(a, b, op, count) {
  const tagged = [];
  for (const [set, list] of [
    [0, a],
    [1, b],
  ])
    for (const e of list) {
      const p = [round6(e.a[0]), round6(e.a[1])],
        q = [round6(e.b[0]), round6(e.b[1])];
      if (!same(p, q)) tagged.push({ ...e, a: p, b: q, set });
    }
  const pieces = split(tagged, count),
    ids = groups(pieces);
  // each edge once, with the pieces of each area along it: +1 for each one its way, -1 for each against it
  const edges = [];
  pieces.forEach((e, i) => {
    if (!edges[ids[i]]) edges[ids[i]] = { e, along: [0, 0] };
    const g = edges[ids[i]];
    g.along[e.set] += same(e.a, g.e.a) ? 1 : -1;
  });
  // half-edges: 2i runs along edge i, 2i + 1 against it; each point's half-edges leaving it, turning to the left. The
  // pieces' ends are the points split made, one object for each, so a point is its own key
  const half = edges.flatMap(({ e }) => [e, reversed(e)]),
    out = new Map();
  half.forEach((h, i) => {
    const k = h.a;
    if (!out.has(k)) out.set(k, []);
    out.get(k).push(i);
  });
  const place = new Array(half.length);
  for (const [k, list] of out) {
    const order = round(list.map((i) => half[i])).map((n) => list[n]);
    out.set(k, order);
    order.forEach((i, n) => {
      place[i] = n;
    });
  }
  // the faces: after a half-edge, the next clockwise from its twin round the point it reaches
  const face = new Array(half.length).fill(-1),
    faces = [];
  for (let s = 0; s < half.length; s++) {
    if (face[s] >= 0) continue;
    const id = faces.length,
      list = [];
    for (let h = s; face[h] < 0; ) {
      face[h] = id;
      list.push(h);
      const twin = h ^ 1,
        about = out.get(half[twin].a);
      h = about[(place[twin] - 1 + about.length) % about.length];
    }
    faces.push(list);
  }
  // groups of connected points
  const root = new Map();
  const find = (k) => {
    // each step also shortens the way for the next, as a curve's points are a long chain
    while (root.get(k) !== k) {
      root.set(k, root.get(root.get(k)));
      k = root.get(k);
    }
    return k;
  };
  for (const k of out.keys()) root.set(k, k);
  for (const { e } of edges) root.set(find(e.a), find(e.b));
  // each group's outer face: the one whose outline, with the area on its left, encloses the least, wound the other way
  // round. (Its leftmost point needn't be a point of the graph: an arc between two points may bulge past both.)
  const enclosed = faces.map((list) =>
    list.reduce((sum, h) => {
      const e = half[h];
      let a = (e.a[0] * e.b[1] - e.b[0] * e.a[1]) / 2;
      if (e.arc) {
        // the sliver between the chord and the arc, as a parabola's: two thirds of chord times sagitta
        const c2 = dist2(e.a, e.b),
          sag = e.arc.r - Math.sqrt(Math.max(0, e.arc.r * e.arc.r - c2 / 4));
        a += ((e.arc.ccw ? 1 : -1) * 2 * Math.sqrt(c2) * sag) / 3;
      }
      return sum + a;
    }, 0),
  );
  const outer = new Map();
  faces.forEach((list, f) => {
    const g = find(half[list[0]].a),
      o = outer.get(g);
    if (o === undefined || enclosed[f] < enclosed[o]) outer.set(g, f);
  });
  // winding numbers: each group's outer face from a ray to the left of one of its points, through the other groups'
  // edges; then face by face across its edges
  const wind = new Array(faces.length);
  for (const [g, f0] of outer) {
    const v = half[faces[f0][0]].a,
      start = faces[f0][0];
    const w = [0, 0],
      m = [-v[0], v[1]];
    count?.(edges.length / 8);
    edges.forEach(({ e, along }) => {
      if (find(e.a) === g) return;
      const mirrored = {
        a: [-e.a[0], e.a[1]],
        b: [-e.b[0], e.b[1]],
        arc: e.arc && { ...e.arc, cx: -e.arc.cx, ccw: !e.arc.ccw },
      };
      const c = -crossing(mirrored, m, 0);
      w[0] += c * along[0];
      w[1] += c * along[1];
    });
    const queue = [face[start]];
    wind[face[start]] = w;
    while (queue.length) {
      const f = queue.shift();
      for (const h of faces[f]) {
        const across = face[h ^ 1];
        if (wind[across]) continue;
        // from the left of h to its right: less what runs along h
        const sign = h & 1 ? -1 : 1,
          { along } = edges[h >> 1];
        wind[across] = [
          wind[f][0] - sign * along[0],
          wind[f][1] - sign * along[1],
        ];
        queue.push(across);
      }
    }
  }
  // a planar graph's points, edges and faces (each group's outer face counted with it) make twice its groups
  if (out.size - edges.length + faces.length !== 2 * outer.size) return null;
  const inside = wind.map((w) => op(w[0] !== 0, w[1] !== 0));
  const result = [];
  edges.forEach(({ e }, i) => {
    const left = inside[face[2 * i]],
      right = inside[face[2 * i + 1]];
    if (left !== right) result.push(left ? e : reversed(e));
  });
  // every point has as many edges leaving as arriving, or the outline wouldn't close
  const balance = new Map();
  for (const e of result) {
    balance.set(e.a, (balance.get(e.a) ?? 0) + 1);
    balance.set(e.b, (balance.get(e.b) ?? 0) - 1);
  }
  for (const n of balance.values()) if (n !== 0) return null;
  return result;
}

// where a part is moved when its pieces and the area's can't be laid out in the plane: by a step or two of the grid
const NUDGES = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
  [2, 0],
  [0, 2],
].map(([x, y]) => [x * G, y * G]);

/**
 * The area two areas make, as edges: `a` and `b` are lists of edges, each filled by the nonzero rule, and `op` says
 * whether a point is in the result from whether it is in `a` and in `b`. Where points of the two lie so close together,
 * a step of the grid apart, that their pieces can't be laid out in the plane, `b` is moved by a step or two of the grid
 * and the area made again; drawn at any size, that is far less than the rounding of path data. `count`, when given, is told
 * the work as it is done, a number that is the same in every engine; it can throw to stop it.
 * @throws {Error} if no such area closes, which would draw a wrong outline
 */
export function booleanOp(a, b, op, count) {
  const made = combine(a, b, op, count);
  if (made) return made;
  for (const [dx, dy] of NUDGES) {
    const moved = b.map((e) => ({
      ...e,
      a: [round6(e.a[0] + dx), round6(e.a[1] + dy)],
      b: [round6(e.b[0] + dx), round6(e.b[1] + dy)],
      arc: e.arc && { ...e.arc, cx: e.arc.cx + dx, cy: e.arc.cy + dy },
    }));
    const again = combine(a, moved, op, count);
    if (again) return again;
  }
  throw new Error(
    "moquette couldn't close a built shape's outline; this is a bug in moquette, please report it with the look",
  );
}

/* ── outlines ── */

// the direction an edge leaves its start, and arrives at its end
function tangentAt(e, end) {
  if (!e.arc) return [e.b[0] - e.a[0], e.b[1] - e.a[1]];
  const p = end ? e.b : e.a,
    vx = e.arc.cx - p[0],
    vy = e.arc.cy - p[1];
  // turned a quarter turn from the centre's direction: the centre is on the left of travel when ccw
  return e.arc.ccw ? [vy, -vx] : [-vy, vx];
}
/** the direction of a curve at its start or its end: towards the nearest of its points that isn't there */
function curveHeading(c, end) {
  const points = [0, 2, 4, 6].map((i) => [c[i], c[i + 1]]);
  if (end) points.reverse();
  const [p] = points,
    q = points.find((o) => !same(o, p));
  return end ? [p[0] - q[0], p[1] - q[1]] : [q[0] - p[0], q[1] - p[1]];
}
/**
 * The points on the page a stroke along shape commands reaches at its mitred corners, under the matrix `m`, `half` its
 * width to each side. A corner sharper than SVG's mitre limit of 4 is cut off, within `half` of the outline
 */
export function mitreTips(cmds, m, half) {
  const tips = [];
  // the direction an edge leaves its start or arrives at its end, on the page: at the ends of a curve the curve's own, as
  // the lines that stand for it are a few degrees off, which moves the tip of a sharp corner
  const heading = (e, end) => {
    const [x, y] =
        e.curve && (end ? e.curve.to === 1 : e.curve.from === 0)
          ? curveHeading(e.curve.cubic, end)
          : tangentAt(e, end),
      dx = m[0] * x + m[2] * y,
      dy = m[1] * x + m[3] * y,
      l = Math.hypot(dx, dy);
    return [dx / l, dy / l];
  };
  // each subpath by itself, round which its edges run; after a Z the next begins where that one did
  const subpaths = [];
  for (const c of cmds) {
    if (c[0] === "M") subpaths.push([c]);
    else if (c[0] === "Z") subpaths.push([subpaths.at(-1)[0]]);
    else subpaths.at(-1).push(c);
  }
  for (const edges of subpaths.map((path) => edgesOf(path)))
    edges.forEach((e, i) => {
      const next = edges[(i + 1) % edges.length];
      // the lines of one curve meet in no corner
      if (e.curve && continues(e, next)) return;
      const [ux, uy] = heading(e, true),
        [vx, vy] = heading(next, false);
      // how far the tip is from the corner, in half widths: 1 along a line, more the sharper the corner
      const reach = Math.sqrt(2 / (1 + ux * vx + uy * vy)),
        ox = ux - vx,
        oy = uy - vy,
        l = Math.hypot(ox, oy);
      if (!(reach <= 4 && l > EPS)) return;
      const [x, y] = apply(m, e.b[0], e.b[1]),
        k = (half * reach) / l;
      tips.push([x + ox * k, y + oy * k]);
    });
  return tips;
}
const curvature = (e) => (!e.arc ? 0 : (e.arc.ccw ? 1 : -1) / e.arc.r);

/**
 * Edges with the area on their left, linked into closed outlines. At a point where several outlines meet, each takes the
 * edge that turns most to its left, so pieces that touch at a point stay separate.
 */
function loops(edges) {
  const from = new Map();
  edges.forEach((e, i) => {
    const k = keyOf(e.a);
    if (!from.has(k)) from.set(k, []);
    from.get(k).push(i);
  });
  const used = edges.map(() => false),
    out = [];
  for (let s = 0; s < edges.length; s++) {
    if (used[s]) continue;
    const loop = [];
    let i = s;
    while (i !== undefined && !used[i]) {
      used[i] = true;
      loop.push(edges[i]);
      // the next edge clockwise from this one's way back, round the point it reaches
      const e = edges[i],
        next = (from.get(keyOf(e.b)) || []).filter((j) => !used[j] || j === s),
        order = round([reversed(e), ...next.map((j) => edges[j])]),
        at = order.indexOf(0),
        best =
          next.length > 0
            ? next[order[(at - 1 + order.length) % order.length] - 1]
            : undefined;
      if (best === s) break;
      i = best;
    }
    out.push(loop);
  }
  return out;
}

// whether two edges in turn continue as one: a line along the same line, an arc along the same circle and way, or parts of
// one curve that follow each other along it
function continues(e, f) {
  if (e.curve || f.curve) {
    const [p, q] = [e.curve, f.curve];
    return (
      p?.cubic === q?.cubic &&
      (p.to === q.from || (p.from === q.from && p.to === q.to))
    );
  }
  if (!e.arc !== !f.arc) return false;
  if (!e.arc) {
    const d1x = e.b[0] - e.a[0],
      d1y = e.b[1] - e.a[1],
      d2x = f.b[0] - f.a[0],
      d2y = f.b[1] - f.a[1];
    return (
      Math.abs(cross(d1x, d1y, d2x, d2y)) <=
        EPS * Math.sqrt((d1x * d1x + d1y * d1y) * (d2x * d2x + d2y * d2y)) &&
      d1x * d2x + d1y * d2y > 0
    );
  }
  return e.arc.ccw === f.arc.ccw && sameCircle(e, f);
}
// how far round its circle an arc from a to b turns, as a pseudo-angle
function turnOf(arc, a, b) {
  const a0 = pseudoAngle(a[0] - arc.cx, a[1] - arc.cy),
    a1 = pseudoAngle(b[0] - arc.cx, b[1] - arc.cy);
  return arc.ccw ? mod4(a1 - a0) : mod4(a0 - a1);
}

/**
 * Edges with the area on their left as shape commands: one closed subpath per outline. Lines along one line are joined,
 * and arcs along one circle up to three eighths of a turn each, so that no arc is near a half turn, whose centre the rounded
 * ends would place poorly; the lines that stand for a curve are written as that curve. The commands carry each arc's centre
 * as `centres`, by the command's place, for `edgesOf`.
 */
export function commandsOf(edges) {
  const out = [],
    centres = [];
  for (const found of loops(edges)) {
    // each outline starts from its leftmost point (the topmost of those), so an area gives the same commands however its
    // parts were written
    let first = 0;
    found.forEach((e, i) => {
      const f = found[first].a;
      if (e.a[0] < f[0] || (e.a[0] === f[0] && e.a[1] < f[1])) first = i;
    });
    const loop = [...found.slice(first), ...found.slice(0, first)];
    // not from the middle of a curve, which would be written in two
    while (loop[0].curve && continues(loop[loop.length - 1], loop[0]))
      loop.unshift(loop.pop());
    // join edges that continue one another
    const runs = [];
    for (const e of loop) {
      const last = runs[runs.length - 1];
      if (
        last &&
        continues(last, e) &&
        (!e.arc || turnOf(e.arc, last.a, e.b) <= 1.5)
      )
        runs[runs.length - 1] = e.curve
          ? { ...e, a: last.a, from: last.from }
          : { ...last, b: e.b };
      else runs.push(e.curve ? { ...e, from: placeOn(e.curve, e.a) } : e);
    }
    out.push(["M", runs[0].a[0], runs[0].a[1]]);
    centres.push(null);
    for (const e of runs)
      if (e.arc) {
        out.push(["A", round6(e.arc.r), 0, e.arc.ccw ? 1 : 0, e.b[0], e.b[1]]);
        centres.push([e.arc.cx, e.arc.cy]);
      } else if (e.curve) {
        const to = placeOn(e.curve, e.b);
        out.push(curveCommand(e.curve.cubic, e.from, to, e.a, e.b));
        centres.push(null);
      } else {
        out.push(["L", e.b[0], e.b[1]]);
        centres.push(null);
      }
    // the closing line is Z's own
    if (out[out.length - 1][0] === "L") {
      out.pop();
      centres.pop();
    }
    out.push(["Z"]);
    centres.push(null);
  }
  Object.defineProperty(out, "centres", { value: centres });
  return out;
}

/** the unit box, [-.5, .5]², as edges with its inside on their left */
export const BOX = edgesOf([
  ["M", -0.5, -0.5],
  ["L", 0.5, -0.5],
  ["L", 0.5, 0.5],
  ["L", -0.5, 0.5],
  ["Z"],
]);
