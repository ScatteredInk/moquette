// Outlines that a drawing parts round: the edges of one, how it pushes the points round it out of the way, and the same
// outline a little smaller, to be cut out of the drawing.
//
// - `outlineOf(commands, matrix)` reads path commands into an outline;
// - `pushFrom(outline, { strength, reach })` gives its push, a function of a point, and what the push reaches;
// - `inset(outline, by)` gives the path commands of the outline moved inwards, by 0 as it is.
//
// Everything is in page units. Its sums are + − × ÷ and Math.sqrt, abs, min, max, ceil and round, and those of sums.js,
// which every engine rounds alike: it takes no turn or length from geometry.js or outline.js.

import { arctangent, cosine, length, sine } from "./sums.js";

/** how far a curve, or an arc of no circle, may lie from the straight lines it is taken as */
const NEAR = 1 / 20;
/** the longest step along an arc in finding the hull */
const ARC_STEP = 3;
/** crossings of a ray no farther apart than this are one */
const ONE = 0.0001;
/** how many rays say whether an outline is seen whole, from its centre and from each end of its middle line, and how many
 * find how near its edges come to those ends */
const FROM_CENTRE = 180,
  FROM_ENDS = 60,
  NEAREST = 64;
/** how far a corner may lie from the arc that ends there */
const OFF_ARC = 1 / 200;
/** how much the outline is rounded with the distance from it, so that its corners leave no creases */
const ROUNDING = 2;
/** the least reach, as a share of the outline's longer side: with less, a push can fold what it moves */
const LEAST_REACH = 1 / 10;
/** how many times as far as its sides the point of a sharp corner is moved inwards, at the most */
const MITRE = 20;
/** past this many points, an outline is looked at once between each two to find how often it goes round what it holds */
const MANY = 40;

// A shape's corners can come from Math's sine and cosine, whose last bits differ between engines. Rounded to a 2³³rd they
// are the same in all of them
const FINE = 8589934592;
const settle = (n) => Math.round(n * FINE) / FINE;

const TURN = 2 * Math.PI;
const raysOf = (count) =>
  Array.from({ length: count }, (_, i) => [
    cosine((i * TURN) / count),
    sine((i * TURN) / count),
  ]);
const RAYS = {
  centre: raysOf(FROM_CENTRE),
  ends: raysOf(FROM_ENDS),
  nearest: raysOf(NEAREST),
};

/* ── reading ──
   An edge is `{ a, b, arc }`, from `a` to `b`: `arc` is null for a line, or the circle it runs along, `{ x, y, r, large,
   sweep }`, a sweep of 1 being clockwise on the page. A loop is a list of edges, closed */

/** the circle of an arc as SVG draws it: a radius too short to reach is lengthened */
function circleOf([ax, ay], [bx, by], radius, large, sweep) {
  const [dx, dy] = [bx - ax, by - ay],
    half = (dx * dx + dy * dy) / 4,
    r = Math.max(radius, Math.sqrt(half)),
    off =
      ((large === sweep ? -1 : 1) *
        Math.sqrt(Math.max(0, r * r - half) / half)) /
      2;
  return {
    x: (ax + bx) / 2 - off * dy,
    y: (ay + by) / 2 + off * dx,
    r,
    large,
    sweep,
  };
}

/** the points of an edge after its first, the last one its end, an arc's in steps of `apart` or less */
function along({ a, b, arc }, apart) {
  if (!arc) return [b];
  const { x, y, r, sweep } = arc,
    from = arctangent(a[1] - y, a[0] - x);
  let turn = arctangent(b[1] - y, b[0] - x) - from;
  if (sweep && turn <= 0) turn += TURN;
  if (!sweep && turn >= 0) turn -= TURN;
  // an eighth of a turn at the most, so that a small arc keeps its form
  const steps = Math.ceil(
    Math.max((Math.abs(turn) * r) / apart, (Math.abs(turn) * 8) / TURN, 1),
  );
  return Array.from({ length: steps }, (_, i) => {
    if (i === steps - 1) return b;
    const angle = from + (turn * (i + 1)) / steps;
    return [x + r * cosine(angle), y + r * sine(angle)];
  });
}

/** a cubic curve as points after its first, the lines between them no farther than `NEAR` from it */
function alongCurve(p, q, r, s) {
  const bend = (i, u, v, w) => u[i] - 2 * v[i] + w[i],
    most = Math.max(
      length(bend(0, p, q, r), bend(1, p, q, r)),
      length(bend(0, q, r, s), bend(1, q, r, s)),
    ),
    steps = Math.max(1, Math.ceil(Math.sqrt((0.75 * most) / NEAR)));
  return Array.from({ length: steps }, (_, i) => {
    if (i === steps - 1) return s;
    const t = (i + 1) / steps,
      u = 1 - t;
    return [0, 1].map(
      (k) =>
        u * u * u * p[k] +
        3 * u * u * t * q[k] +
        3 * u * t * t * r[k] +
        t * t * t * s[k],
    );
  });
}

/** the loops of path commands under a matrix */
function loopsOf(commands, m) {
  const [a, b, c, d, e, f] = m.map(settle),
    at = ([x, y]) => [a * x + c * y + e, b * x + d * y + f],
    // whether an arc of a circle is one on the page too
    square = a * a + b * b,
    circular =
      Math.abs(a * c + b * d) <= 1e-6 * square &&
      Math.abs(c * c + d * d - square) <= 1e-6 * square,
    size = Math.sqrt(circular ? square : square + c * c + d * d),
    mirrored = a * d - b * c < 0,
    loops = [];
  let loop = [],
    // where the last command ended, as given, and on the page there and where the loop began
    last = null,
    from = null,
    start = null;
  const add = (to, arcFrom = () => null) => {
    if (from[0] !== to[0] || from[1] !== to[1])
      loop.push({ a: from, b: to, arc: arcFrom() });
    from = to;
  };
  const close = () => {
    if (from) add(start);
    if (loop.length > 1) loops.push(loop);
    loop = [];
  };
  for (const [letter, ...given] of commands) {
    if (letter === "Z") {
      close();
      continue;
    }
    const n = given.map(settle),
      end = n.slice(-2),
      to = at(end);
    if (letter === "M") {
      close();
      from = start = to;
    } else if (letter === "L") add(to);
    else if (letter === "A") {
      const [radius, large, sweep] = n;
      if (circular)
        add(to, () =>
          circleOf(
            from,
            to,
            radius * size,
            large,
            mirrored ? 1 - sweep : sweep,
          ),
        );
      else if (last[0] !== end[0] || last[1] !== end[1]) {
        const arc = circleOf(last, end, radius, large, sweep),
          // the longest step whose middle is `NEAR` the line across it on the page
          apart = Math.sqrt((8 * NEAR * arc.r) / size);
        for (const p of along({ a: last, b: end, arc }, apart)) add(at(p));
      }
    } else {
      const points = [];
      for (let k = 0; k < n.length; k += 2) points.push(at([n[k], n[k + 1]]));
      const towards = (p) =>
          [0, 1].map((k) => p[k] + (2 * (points[0][k] - p[k])) / 3),
        [q, r] = letter === "C" ? points : [towards(from), towards(to)];
      for (const p of alongCurve(from, q, r, to)) add(p);
    }
    last = end;
  }
  close();
  return loops;
}

const pointsOf = (loop) => loop.flatMap((edge) => along(edge, ARC_STEP));
/** twice the area of a closed line of points: above 0 when it runs clockwise on the page */
export const twiceArea = (points) =>
  points.reduce((sum, [x, y], i) => {
    const [u, v] = points[(i + 1) % points.length];
    return sum + x * v - u * y;
  }, 0);

/** the corners of the smallest outline without hollows round some points, clockwise */
function hullOf(points) {
  const sorted = points.slice().sort(([x, y], [u, v]) => x - u || y - v),
    half = (list) => {
      const out = [];
      for (const p of list) {
        while (out.length > 1) {
          const [q, r] = out.slice(-2);
          if ((r[0] - q[0]) * (p[1] - q[1]) > (r[1] - q[1]) * (p[0] - q[0]))
            break;
          out.pop();
        }
        out.push(p);
      }
      return out.slice(0, -1);
    };
  return [...half(sorted), ...half(sorted.reverse())];
}
/** the centre of area of a closed line of points */
function centreOf(points) {
  const [ox, oy] = points[0],
    area = twiceArea(points);
  let [x, y] = [0, 0];
  points.forEach(([px, py], i) => {
    const [qx, qy] = points[(i + 1) % points.length],
      part = (px - ox) * (qy - oy) - (qx - ox) * (py - oy);
    x += (px + qx - 2 * ox) * part;
    y += (py + qy - 2 * oy) * part;
  });
  return [ox + x / (3 * area), oy + y / (3 * area)];
}

/** how often closed lines of points go round a point, clockwise ones above 0 */
function windingAt(lines, x, y) {
  let n = 0;
  for (const points of lines)
    points.forEach(([ax, ay], i) => {
      const [bx, by] = points[(i + 1) % points.length];
      if (ay <= y === by <= y) return;
      const side = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
      if (by > ay ? side > 0 : side < 0) n += by > ay ? 1 : -1;
    });
  return n;
}
/** a straight edge in pieces, cut where the other straight ones cross it */
function splitWhereCrossed({ a, b }, loops) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]],
    at = [];
  for (const { a: c, b: d, arc } of loops.flat()) {
    if (arc) continue;
    const [ex, ey] = [d[0] - c[0], d[1] - c[1]],
      cross = dx * ey - dy * ex;
    if (cross === 0) continue;
    const [px, py] = [c[0] - a[0], c[1] - a[1]],
      t = (px * ey - py * ex) / cross,
      u = (px * dy - py * dx) / cross;
    if (t > 1e-6 && t < 1 - 1e-6 && u > -1e-6 && u < 1 + 1e-6) at.push(t);
  }
  const points = [
    a,
    ...at
      .sort((t, u) => t - u)
      .filter((t, i, all) => i === 0 || t - all[i - 1] > 1e-6)
      .map((t) => [a[0] + dx * t, a[1] + dy * t]),
    b,
  ];
  return points.slice(1).map((to, i) => ({ a: points[i], b: to, arc: null }));
}
/**
 * How often an outline goes round the places it holds, each number once; and for each edge, on which side of it the outline
 * holds more, as `within`: 1 on the right hand, facing along it, -1 on the left, 0 for neither
 */
function sidesOf(loops) {
  const lines = loops.map(pointsOf),
    found = new Set(),
    off = 0.001;
  // edges that cross hold different places along them; where there are many, each is short
  const tried =
    lines.reduce((n, points) => n + points.length, 0) > MANY
      ? [0.5]
      : [0.5, 0.05, 0.2, 0.35, 0.65, 0.8, 0.95];
  for (const loop of loops)
    for (let k = 0; k < loop.length; k++) {
      const edge = loop[k],
        points = [edge.a, ...along(edge, ARC_STEP)],
        sides = [];
      for (let i = 1; i < points.length; i++) {
        const [ax, ay] = points[i - 1],
          [dx, dy] = [points[i][0] - ax, points[i][1] - ay],
          long = length(dx, dy);
        for (const t of tried) {
          const [x, y] = [ax + dx * t, ay + dy * t],
            [right, left] = [1, -1].map((way) =>
              windingAt(
                lines,
                x - (way * off * dy) / long,
                y + (way * off * dx) / long,
              ),
            );
          for (const n of [right, left]) if (n) found.add(n);
          sides.push(Math.abs(right) - Math.abs(left));
        }
      }
      if (!edge.arc && sides.some((n) => n > 0) && sides.some((n) => n < 0)) {
        const pieces = splitWhereCrossed(edge, loops);
        if (pieces.length > 1) {
          loop.splice(k, 1, ...pieces);
          k--;
          continue;
        }
      }
      const side = sides[edge.arc ? Math.floor(sides.length / 2) : 0];
      edge.within = side > 0 ? 1 : side < 0 ? -1 : 0;
    }
  return [...found].sort((a, b) => a - b);
}

/* ── rays ──
   Edges as rays are tried against them are `{ a, b, arc, out }`: for a line `out` is the direction away from what the outline
   holds, and for an arc 1 when it bulges that way, or -1 */
function edgesFor(loop) {
  const clockwise = twiceArea(pointsOf(loop)) > 0;
  return loop.map(({ a, b, arc }) => {
    if (arc)
      return { a, b, arc, out: (arc.sweep === 1) === clockwise ? 1 : -1 };
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]],
      long = (clockwise ? 1 : -1) * length(dx, dy);
    return { a, b, arc, out: [dy / long, -dx / long] };
  });
}
/**
 * How far along a ray from a point, in a direction of length 1, it crosses edges carried `far` outwards, each given to
 * `found`: lines moved along their normals, arcs grown, and a circle of that radius at the start of each edge
 */
function crossings(edges, sx, sy, dx, dy, far, found) {
  for (const { a, b, arc, out } of edges) {
    if (arc) {
      const r = arc.r + out * far,
        [x, y] = [sx - arc.x, sy - arc.y],
        along = x * dx + y * dy,
        square = along * along - (x * x + y * y - r * r);
      if (r > 0 && square >= 0) {
        const root = Math.sqrt(square),
          [cx, cy] = [b[0] - a[0], b[1] - a[1]],
          // the point as it would be on the arc itself: on the arc's side of the line across it
          k = arc.r / r,
          [ox, oy] = [arc.x - a[0], arc.y - a[1]],
          least = -1e-9 * (cx * cx + cy * cy);
        for (const t of [root - along, -root - along]) {
          const across =
            cx * (oy + (y + t * dy) * k) - cy * (ox + (x + t * dx) * k);
          if ((arc.sweep ? -across : across) >= least) found(t);
        }
      }
    } else {
      const [ex, ey] = [b[0] - a[0], b[1] - a[1]],
        [px, py] = [a[0] + far * out[0] - sx, a[1] + far * out[1] - sy],
        cross = dx * ey - dy * ex;
      if (cross !== 0) {
        const u = (px * dy - py * dx) / cross;
        if (u >= -1e-9 && u <= 1 + 1e-9) found((px * ey - py * ex) / cross);
      }
    }
    if (far > 0) {
      const [x, y] = [sx - a[0], sy - a[1]],
        along = x * dx + y * dy,
        square = along * along - (x * x + y * y - far * far);
      if (square >= 0) found(Math.sqrt(square) - along);
    }
  }
}
/**
 * How far a ray goes to where it last crosses edges carried `far` outwards: a function of the ray and `far`. It is asked for
 * every point a push moves, so what doesn't change is worked out first, and the sums are those of `crossings` in their order
 */
function farthestOn(edges) {
  const lines = edges
      .filter(({ arc }) => !arc)
      .map(({ a, b, out }) => ({
        ax: a[0],
        ay: a[1],
        ex: b[0] - a[0],
        ey: b[1] - a[1],
        ox: out[0],
        oy: out[1],
      })),
    arcs = edges.filter(({ arc }) => arc),
    starts = edges.map(({ a }) => ({ x: a[0], y: a[1] }));
  return (sx, sy, dx, dy, far) => {
    let most = 0;
    for (let i = 0; i < lines.length; i++) {
      const { ax, ay, ex, ey, ox, oy } = lines[i],
        cross = dx * ey - dy * ex;
      if (cross === 0) continue;
      const px = ax + far * ox - sx,
        py = ay + far * oy - sy,
        u = (px * dy - py * dx) / cross;
      if (u >= -1e-9 && u <= 1 + 1e-9) {
        const t = (px * ey - py * ex) / cross;
        if (t > most) most = t;
      }
    }
    if (arcs.length)
      crossings(arcs, sx, sy, dx, dy, far, (t) => {
        if (t > most) most = t;
      });
    if (far > 0)
      for (let i = 0; i < starts.length; i++) {
        const x = sx - starts[i].x,
          y = sy - starts[i].y,
          along = x * dx + y * dy,
          square = along * along - (x * x + y * y - far * far);
        if (square >= 0) {
          const t = Math.sqrt(square) - along;
          if (t > most) most = t;
        }
      }
    return most;
  };
}
/** whether each ray from a point crosses edges once */
const seenWhole = (edges, [x, y], rays) =>
  rays.every(([dx, dy]) => {
    const all = [];
    crossings(edges, x, y, dx, dy, 0, (t) => {
      if (t > 0) all.push(t);
    });
    return all.length > 0 && Math.max(...all) - Math.min(...all) <= ONE;
  });

/** how far an outline reaches along a direction of length 1, from the least to the most */
function extentOf(loops, points, dx, dy) {
  let [least, most] = [Infinity, -Infinity];
  const add = (x, y) => {
    const n = x * dx + y * dy;
    least = Math.min(least, n);
    most = Math.max(most, n);
  };
  for (const [x, y] of points) add(x, y);
  // an arc's farthest points can lie between those it is stepped at
  for (const { a, b, arc } of loops.flat())
    if (arc)
      for (const way of [-1, 1]) {
        const x = arc.x + way * dx * arc.r,
          y = arc.y + way * dy * arc.r,
          across = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
        if (arc.sweep ? across < 0 : across > 0) add(x, y);
      }
  return [least, most];
}

/**
 * Path commands under a matrix as an outline that a drawing can part round, or null for one under a unit across, which it
 * doesn't. How wide and how high it is, is measured along the shape's own sides, as the matrix turns them. An arc is one of a circle; one that isn't on the page, and a curve, are taken as straight lines.
 *
 * One that is seen whole from its centre, that of the smallest outline without hollows round it, is parted round as it is;
 * any other, such as a crescent, a ring or one of several pieces, round that smallest outline, from its centre alone.
 * @param {Array<Array<string | number>>} commands  M, L, A, C, Q and Z, as a shape's
 * @param {number[]} matrix  from the commands' units to the page's
 * @returns {null | { box: number[], windings: number[], loops: object[][], edges: object[], ends: Array<[number, number]>,
 *   least: number, far: number, long: number }}  `box`, the outline's own; `windings`, how often it goes round what it holds, each number
 *   once; `loops`, its own edges; and what the push reads: the `edges` parted round, the `ends` of the line in the middle
 *   that points are moved away from, one when it is a point, the `least` distance from them to the edges, the `far`-thest
 *   the outline is from that line, and how `long` its longer side is
 */
export function outlineOf(commands, matrix) {
  const loops = loopsOf(commands, matrix),
    points = loops.flatMap(pointsOf);
  if (!points.length) return null;
  // the way the shape's own width runs, and across it
  const [mx, my] = matrix.map(settle),
    wider = length(mx, my) || 1,
    [ux, uy] = [mx / wider, my / wider],
    [wide, high] = [
      [ux, uy],
      [-uy, ux],
    ].map(([dx, dy]) => {
      const [from, to] = extentOf(loops, points, dx, dy);
      return to - from;
    });
  if (!(wide >= 1 && high >= 1)) return null;
  const hull = hullOf(points);
  if (!(twiceArea(hull) > 1e-6 * wide * high)) return null;
  const centre = centreOf(hull),
    own = loops.length === 1 ? edgesFor(loops[0]) : [],
    edges = seenWhole(own, centre, RAYS.centre)
      ? own
      : edgesFor(
          hull.map((a, i) => ({
            a,
            b: hull[(i + 1) % hull.length],
            arc: null,
          })),
        ),
    // the line in the middle runs along the longer side, as much longer than a point as that side is than the other. Moved
    // away from a line, what is under it would be left in a hollow
    half = (wide - high) / 2,
    line = [-1, 1].map((way) =>
      half > 0
        ? [centre[0] + way * half * ux, centre[1] + way * half * uy]
        : [centre[0] - way * half * uy, centre[1] + way * half * ux],
    ),
    ends =
      edges === own &&
      Math.abs(half) > 1e-6 * wide &&
      line.every((p) => seenWhole(edges, p, RAYS.ends))
        ? line
        : [centre];
  let near = Infinity;
  const farthest = farthestOn(edges);
  for (const [x, y] of ends)
    for (const [c, s] of RAYS.nearest) {
      const [dx, dy] = [c * ux - s * uy, c * uy + s * ux];
      near = Math.min(near, farthest(x, y, dx, dy, 0));
    }
  let far = 0;
  for (const p of points) {
    const s = nearestOn(ends, p[0], p[1]);
    far = Math.max(far, length(p[0] - s[0], p[1] - s[1]));
  }
  const [left, right] = extentOf(loops, points, 1, 0),
    [top, bottom] = extentOf(loops, points, 0, 1);
  return {
    box: [left, top, right, bottom],
    windings: sidesOf(loops),
    loops,
    edges,
    ends,
    least: near,
    // an arc lies at most this much past the points it is stepped at
    far: far + 0.3,
    long: Math.max(wide, high),
  };
}

/** the nearest point of the line between two ends, or the one end there is */
function nearestOn([p, q], x, y) {
  if (!q) return p;
  const [dx, dy] = [q[0] - p[0], q[1] - p[1]],
    t = Math.min(
      1,
      Math.max(0, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy)),
    );
  return [p[0] + dx * t, p[1] + dy * t];
}

/* ── the push ── */
/**
 * Where a point goes that is `t` times as far from the middle as the outline is, in the same measure. `inner` is the share of
 * what the outline holds that isn't pushed out, and from `end` on nothing moves. What is squeezed is squeezed most at the
 * outline, and never to nothing
 */
function faded(t, inner, end) {
  if (t >= end) return t;
  if (t < inner) return t / inner;
  const k = (end - inner) / (end - 1),
    v = (end - t) / (end - inner);
  return end - ((end - 1) * k * v) / (1 + (k - 1) * v);
}

/**
 * The push of an outline: a function of a point, [x, y], that moves what the outline holds out past its edge, and what lies
 * round it out of the way.
 * @param {object} outline  outlineOf's
 * @param {{ strength: number, reach: number }} opts  `strength`, above 0 to 1, how much of what the outline holds is pushed
 *   out, counted from its edge inwards; and `reach`, how far past the outline anything moves, in page units, but never less than a tenth of
 *   its longer side
 * @returns {{ move: (point: [number, number]) => [number, number], reach: number, ends: Array<[number, number]>, radius: number }}
 *   `move` gives a point it leaves where it is as it was given; `reach`, the one used; and nothing farther than `radius` from
 *   the line between the `ends` moves
 */
export function pushFrom(
  { edges, ends, least, far, long },
  { strength, reach },
) {
  const inner = 1 - strength,
    used = Math.max(reach, LEAST_REACH * long),
    radius = far + used,
    farthest = farthestOn(edges);
  const move = (p) => {
    const [sx, sy] = nearestOn(ends, p[0], p[1]);
    let [dx, dy] = [p[0] - sx, p[1] - sy];
    const off = length(dx, dy);
    if (off >= radius) return p;
    if (off < 1e-9) {
      if (inner > 0) return p;
      [dx, dy] = [0, -1];
    } else {
      dx /= off;
      dy /= off;
    }
    // as far as a round outline would carry the point past its edge, the edges it is parted round are rounded
    const carried = least * faded(off / least, 0, 1 + used / least) - least,
      round = ROUNDING * Math.min(Math.max(carried, 0), used),
      edge = farthest(sx, sy, dx, dy, round) - round,
      t = off / edge,
      end = 1 + used / edge;
    if (t >= end) return p;
    const to = edge * faded(t, inner, end);
    return [sx + dx * to, sy + dy * to];
  };
  return { move, reach: used, ends, radius };
}

/* ── the cut ── */
/** where two edges that meet do once each is moved: `by` along its normal, on the side the outline holds more */
function corner(first, second, by) {
  if (by === 0) return second.a;
  // the normal of an edge at one of its ends, towards what the outline holds
  const normal = ({ a, b, arc, within }, [x, y]) => {
    if (arc) {
      // facing along a clockwise arc, its centre is on the right
      const way = (arc.sweep ? 1 : -1) * within;
      return [(way * (arc.x - x)) / arc.r, (way * (arc.y - y)) / arc.r];
    }
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]],
      // an edge can come to nothing as those beside it are left out
      long = length(dx, dy) || 1;
    return [(-within * dy) / long, (within * dx) / long];
  };
  const p = second.a,
    [ux, uy] = normal(first, p),
    [vx, vy] = normal(second, p),
    cross = ux * vy - uy * vx;
  // hardly a corner: moved along both
  if (Math.abs(cross) < 1e-3) {
    if (ux * vx + uy * vy > 0 || first.within === 0 || second.within === 0)
      return [p[0] + by * (ux || vx), p[1] + by * (uy || vy)];
    return p;
  }
  const [x, y] = [
      (first.within ? vy : 0) - (second.within ? uy : 0),
      (second.within ? ux : 0) - (first.within ? vx : 0),
    ],
    k = by / cross,
    long = length(x * k, y * k),
    kept = Math.min(1, (MITRE * by) / long);
  const met = [p[0] + x * k * kept, p[1] + y * k * kept];
  return kept === 1 && (first.arc || second.arc)
    ? onBoth(first, second, by, met)
    : met;
}
/**
 * Where two edges, moved, meet, from where the tangents at their corner do once moved: an arc leaves its tangent. The place
 * given where they don't meet near it
 */
function onBoth(first, second, by, met) {
  // how far short of its place a moved edge is at a point, and the direction in which it is made up
  const short = ({ a, b, arc, within }, [x, y]) => {
    const side = within || 1,
      to = within ? by : 0;
    if (arc) {
      const [dx, dy] = [arc.x - x, arc.y - y],
        far = length(dx, dy) || 1,
        way = (arc.sweep ? 1 : -1) * side;
      return [to - way * (arc.r - far), (way * dx) / far, (way * dy) / far];
    }
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]],
      long = length(dx, dy),
      [nx, ny] = [(-side * dy) / long, (side * dx) / long];
    return [to - (x - a[0]) * nx - (y - a[1]) * ny, nx, ny];
  };
  let [x, y] = met;
  for (let i = 0; i < 8; i++) {
    const [e, ex, ey] = short(first, [x, y]),
      [f, fx, fy] = short(second, [x, y]);
    if (Math.abs(e) + Math.abs(f) < 1e-6) return [x, y];
    const cross = ex * fy - ey * fx;
    if (Math.abs(cross) < 1e-3) return met;
    x += (e * fy - f * ey) / cross;
    y += (f * ex - e * fx) / cross;
    if (length(x - met[0], y - met[1]) > MITRE * by) return met;
  }
  return met;
}
/**
 * The commands of an arc round a centre between two points: a line first to where the circle begins, or last from where it
 * ends, if a corner lies off it; an arc of near half its circle is two, as its ends' rounding would flatten it
 */
function arcAlong({ x, y, large, sweep }, r, from, to) {
  const onto = (p) => {
      const off = length(p[0] - x, p[1] - y);
      return Math.abs(off - r) < OFF_ARC || off === 0
        ? p
        : [x + ((p[0] - x) * r) / off, y + ((p[1] - y) * r) / off];
    },
    [a, b] = [onto(from), onto(to)],
    chord = length(b[0] - a[0], b[1] - a[1]),
    arcs = [];
  if (chord > 1.8 * r) {
    // across the chord, on the side the arc is
    const way = sweep ? 1 : -1,
      middle = [
        x + (way * r * (b[1] - a[1])) / chord,
        y - (way * r * (b[0] - a[0])) / chord,
      ];
    arcs.push(["A", r, 0, sweep, ...middle], ["A", r, 0, sweep, ...b]);
  } else arcs.push(["A", r, large, sweep, ...b]);
  return [
    ...(a === from ? [] : [["L", ...a]]),
    ...arcs,
    ...(b === to ? [] : [["L", ...to]]),
  ];
}
/** a loop without one of its edges, those beside it carried on to where they meet, or to its middle where that is far off */
function without(edges, i) {
  const n = edges.length,
    [first, gone, second] = [edges.at(i - 1), edges[i], edges[(i + 1) % n]],
    middle = [0, 1].map((k) => (gone.a[k] + gone.b[k]) / 2),
    [dx, dy] = [first.b[0] - first.a[0], first.b[1] - first.a[1]],
    [ex, ey] = [second.b[0] - second.a[0], second.b[1] - second.a[1]],
    cross = dx * ey - dy * ex;
  let meet = middle;
  if (!first.arc && !second.arc && cross !== 0) {
    const t =
        ((second.a[0] - first.a[0]) * ey - (second.a[1] - first.a[1]) * ex) /
        cross,
      p = [first.a[0] + dx * t, first.a[1] + dy * t],
      long = length(gone.b[0] - gone.a[0], gone.b[1] - gone.a[1]);
    if (length(p[0] - middle[0], p[1] - middle[1]) <= 2 * long) meet = p;
  }
  return edges.flatMap((edge) =>
    edge === gone
      ? []
      : edge === first
        ? [{ ...edge, b: meet }]
        : edge === second
          ? [{ ...edge, a: meet }]
          : [edge],
  );
}
/**
 * An outline moved inwards along its normals, by 0 or more, as path commands on the page, M, L, A and Z, each loop running the way it did:
 * a line moved, an arc with a smaller radius or, where the outline holds what is outside its circle, a larger one. A loop too
 * small to be moved is left out
 */
export function inset({ loops }, by) {
  return loops.flatMap((loop) => {
    let edges = loop,
      corners;
    // an edge shorter than its corners are moved turns round, and is left out
    for (;;) {
      corners = edges.map((edge, i) => corner(edges.at(i - 1), edge, by));
      const turned = edges.findIndex(({ a, b }, i) => {
        const [x, y] = corners[i],
          [u, v] = corners[(i + 1) % edges.length];
        return (u - x) * (b[0] - a[0]) + (v - y) * (b[1] - a[1]) <= 0;
      });
      if (turned < 0) break;
      if (edges.length < 3) return [];
      edges = without(edges, turned);
    }
    // turned inside out, unless it crosses itself and holds as much either way
    if (
      loop.every(({ arc }) => !arc) &&
      twiceArea(corners) * twiceArea(pointsOf(loop)) < 0
    )
      return [];
    const start = corners[0];
    return [
      ["M", ...start],
      ...edges.flatMap(({ arc, within }, i) => {
        const to = corners[(i + 1) % edges.length];
        const r = arc && arc.r - (arc.sweep ? 1 : -1) * within * by;
        return r > 0 ? arcAlong(arc, r, corners[i], to) : [["L", ...to]];
      }),
      ["Z"],
    ];
  });
}
