// Wrap: a strip of pattern rolled round a point. Along the strip becomes round, clockwise, and up it becomes outward, each
// ring larger than the last in the same proportion. A step along is a turn about the point and a step up a scaling about it,
// so angles are kept and equal cells stay equal.
//
// The strip's bottom edge is the inner circle. In the strip's own units, those of the region's shorter side, x runs from 0 to
// `round` and y from 0 at the bottom edge, below 0 upward.
//
// Its sums are + − × ÷, Math.sqrt, abs, min, max, floor and round, and those of sums.js, which every engine rounds alike.

import { apply, mul, scale, translate } from "./geometry.js";
import { arctangent, cosine, exponential, length, sine } from "./sums.js";

const TURN = 2 * Math.PI,
  SQRT3 = Math.sqrt(3);
/** how near the bottom edge, in page units, is on it: coordinates are written to a hundredth */
export const EDGE = 0.05;
/** the tallest strip, in squares of the region's shorter side: only a place too far off to draw from asks for more */
const TALLEST = 100000;

/** how much larger the rolled picture is than the strip, at a height */
export const scaleAt = ({ round, inner }, y) =>
  (TURN * inner * exponential((-TURN * y) / round)) / round;

/** the move: a point of the strip to one of the region, in the units of both. What lies on the bottom edge goes to `at` */
export function rolling({ at: [ax, ay], round, inner, from }, edge) {
  const start = (from * Math.PI) / 180,
    turn = TURN / round;
  return ([x, y]) => {
    if (y >= -edge) return [ax, ay];
    const r = inner * exponential(-turn * y),
      angle = start + turn * x;
    return [ax + r * cosine(angle), ay + r * sine(angle)];
  };
}

/**
 * The strip a region needs: `tall`, how many squares tall it is, whole ones until the farthest of the region's corners is
 * passed; `below`, how many of those are nearer than anything that shows; and the heights of places half as far out again as
 * that corner, or as the inner circle where that is farther, `unseen`, and twice as far, `farthest`. The box is the region, and `corners`, where they are given, those of
 * the picture it is seen in
 */
export function stripFor(
  { at: [ax, ay], round, inner },
  [x0, y0, x1, y1],
  corners,
) {
  const far = Math.min(
      length(Math.max(ax - x0, x1 - ax, 0), Math.max(ay - y0, y1 - ay, 0)),
      ...(corners.length
        ? [Math.max(...corners.map(([x, y]) => length(x - ax, y - ay)))]
        : []),
    ),
    near = length(Math.max(x0 - ax, ax - x1, 0), Math.max(y0 - ay, ay - y1, 0)),
    each = exponential(TURN / round);
  let tall = 1,
    below = 0;
  for (let r = inner * each; r < far && tall < TALLEST; r *= each) {
    tall++;
    if (r < near) below++;
  }
  // how high a distance out is has to be found, as there is no logarithm that every engine rounds alike
  const heightOf = (r) => {
    let [low, high] = [0, tall + round];
    for (let i = 0; i < 40; i++) {
      const half = (low + high) / 2;
      if (inner * exponential((TURN * half) / round) < r) low = half;
      else high = half;
    }
    return -high;
  };
  const most = Math.max(far, inner);
  return {
    tall,
    below,
    unseen: heightOf(1.5 * most),
    farthest: heightOf(2 * most),
  };
}

/** whether anything in a box of the strip can land in a box of the region: both in their own units */
export function landsIn(wrap, [left, top, right, bottom], [x0, y0, x1, y1]) {
  const { at, round, inner, from } = wrap,
    [ax, ay] = at,
    turn = TURN / round,
    outer = inner * exponential(-turn * top),
    least = bottom >= 0 ? 0 : inner * exponential(-turn * bottom);
  const near = length(
      Math.max(x0 - ax, ax - x1, 0),
      Math.max(y0 - ay, ay - y1, 0),
    ),
    far = length(Math.max(ax - x0, x1 - ax), Math.max(ay - y0, y1 - ay));
  if (outer < near || least > far) return false;
  if (right - left >= round) return true;
  // the box round the part of a ring: its corners, and the circle's farthest points it holds
  const start = from / 360 + left / round,
    end = from / 360 + right / round,
    turns = [start, end];
  for (let q = Math.floor(start * 4) + 1; q < end * 4; q++) turns.push(q / 4);
  const xs = [],
    ys = [];
  for (const t of turns) {
    const [c, s] = [cosine(t * TURN), sine(t * TURN)];
    for (const r of [least, outer]) {
      xs.push(ax + r * c);
      ys.push(ay + r * s);
    }
  }
  return !(
    Math.max(...xs) < x0 ||
    Math.min(...xs) > x1 ||
    Math.max(...ys) < y0 ||
    Math.min(...ys) > y1
  );
}

/** how much larger what the strip holds is drawn for lying `dy` farther down in it */
export const sizeOfStep = ({ round }, dy) => exponential((-TURN * dy) / round);
/**
 * The similarity that takes what the strip holds at one place to where the same thing at another lands, about `at`, as a
 * matrix in the region's units: `by`, how far along and down the other is
 */
export function stepOf(wrap, [dx, dy]) {
  const {
      at: [ax, ay],
      round,
    } = wrap,
    size = sizeOfStep(wrap, dy),
    angle = (TURN * dx) / round,
    c = size * cosine(angle),
    s = size * sine(angle);
  return mul(translate(ax, ay), mul([c, s, -s, c, 0, 0], translate(-ax, -ay)));
}

/* ── a lattice that goes round ── */
const common = (a, b) => (b ? common(b, a % b) : a);
/** the nodes that number what is in them anew, so that a cycle there doesn't count the lattice's cells */
const COUNTS = new Set(["repeat", "concentric", "rays", "subdivide"]);
/**
 * how many cells the cycles by column or by checker in a lattice's cell take to come round again; `named` gives a pattern, and
 * `used` a perturbation
 */
export function cellsRepeat(node, named, used = () => {}) {
  let out = 1;
  const seen = new Set();
  const walk = (x) => {
    if (!x || typeof x !== "object") return;
    if (
      x.value === "cycle" &&
      (x.by === undefined || x.by === "column" || x.by === "checker") &&
      x.values?.length
    )
      out = (out * x.values.length) / common(out, x.values.length);
    if (COUNTS.has(x.type) || x.move === "each") return;
    if (x.move === "use" && !seen.has(x)) {
      seen.add(x);
      walk(used(x.name)?.moves);
    }
    if (x.type === "ref")
      for (const [name, pattern] of named(x.name)) {
        if (seen.has(name)) continue;
        seen.add(name);
        walk(pattern);
      }
    for (const v of Object.values(x)) walk(v);
  };
  walk(node);
  return out;
}
/** the whole number nearest to `n` that is a multiple of `of`, and at least it */
export const nearestMultiple = (n, of) =>
  Math.max(of, of * Math.floor(n / of + 0.5));

/**
 * The sizes of a row that goes round a strip `long`: `sizeOf(i)` gives each, and as many are taken as come nearest to once
 * round, a multiple of `of`. They are scaled alike to fill it. Null for more than `most`
 */
export function rowRound(long, of, sizeOf, most) {
  const sizes = [];
  let sum = 0,
    best = null;
  for (;;) {
    for (let k = 0; k < of; k++) {
      const size = sizeOf(sizes.length);
      sizes.push(size);
      sum += size;
    }
    if (sizes.length > most) return null;
    if (!best || Math.abs(sum - long) < Math.abs(best.sum - long))
      best = { sum, count: sizes.length };
    if (sum >= long) break;
  }
  return sizes.slice(0, best.count).map((size) => (size * long) / best.sum);
}

/**
 * The rows of a lattice that goes round, the top one first, each a list of its cells `{ cell, idx, beyond }`. Rows are
 * numbered up from 0, which stands on the bottom edge; with `below`, more are drawn under it. `count` cells of width `w` go
 * round from `start` along the frame, whose bottom edge is at `foot`. Only rows that come between `top` and `under`, with
 * `reach` cells more, are given
 */
export function* roundRows(
  kind,
  { frame, foot, start, count, w, aspect, offset, below, top, under, reach },
) {
  const hex = kind === "hex",
    tri = kind === "tri",
    h = hex ? (2 * w) / SQRT3 : tri ? (w * SQRT3) / 2 : w * aspect,
    pitch = hex ? 0.75 * h : h,
    pad = reach * Math.max(w, h),
    lowest = below > 0 ? -Math.ceil(below / pitch - 1e-9) : 0,
    first = Math.max(lowest, Math.floor((foot - under - pad - h) / pitch)),
    last = Math.ceil((foot - top + pad) / pitch);
  const at = (x, y, width, extra = null) => ({
    w: width,
    h,
    m: mul(frame.m, extra ? mul(translate(x, y), extra) : translate(x, y)),
  });
  for (let j = last; j >= first; j--) {
    const y = foot - h - j * pitch,
      row = [];
    if (y + h + pad < top || y - pad > under) continue;
    if (tri)
      for (let i = 0; i < 2 * count; i++) {
        const up = (((i + j) % 2) + 2) % 2 === 0,
          x = start + (i * w) / 2;
        row.push({
          cell: {
            ...(up ? at(x, y, w) : at(x, y + h, w, scale(1, -1))),
            c: [w / 2, (h * 2) / 3],
          },
          idx: { i, j, p: up ? 0 : 1 },
          beyond: j < 0,
        });
      }
    else {
      const shift = hex
        ? j & 1
          ? w / 2
          : 0
        : ((((offset * j) % 1) + 1) % 1) * w;
      for (let i = 0; i < count; i++)
        row.push({
          cell: at(start + shift + i * w, y, w),
          idx: { i, j },
          beyond: j < 0,
        });
    }
    yield row;
  }
}
/** how many rows roundRows gives, or a few more */
export const rowsRound = (
  kind,
  { w, aspect, below, top, under, foot, reach },
) => {
  const pitch = kind === "hex" || kind === "tri" ? (w * SQRT3) / 2 : w * aspect;
  return (Math.min(foot + below, under) - top) / pitch + 2 * reach + 2;
};

/**
 * A row's cells carried past both ends of a strip open there, over what lies `from` to `to` along it: a turn of the row is
 * `turn`, and a cell of the next has the number of the one a turn before it. `spanOf` gives how far along a cell reaches
 */
export function* carried(row, turn, [from, to], spanOf) {
  const spans = row.map((one) => spanOf(one.cell)),
    least = Math.min(...spans.map(([, end]) => Math.ceil((from - end) / turn))),
    most = Math.max(...spans.map(([start]) => Math.floor((to - start) / turn)));
  for (let k = least; k <= most; k++)
    for (const [i, one] of row.entries()) {
      const [start, end] = spans[i];
      if (end + k * turn < from || start + k * turn > to) continue;
      const m = one.cell.m;
      yield k === 0
        ? one
        : {
            ...one,
            cell: {
              ...one.cell,
              m: [...m.slice(0, 4), m[4] + k * turn, m[5]],
            },
          };
    }
}

/* ── what can't go round ── */
/** where a circle's arc, a curve or a line crosses an upright line, as shares of the way along it, found by halving */
function crossings(pointAt, x, pieces) {
  const found = [];
  let from = pointAt(0)[0] - x;
  for (let k = 1; k <= pieces; k++) {
    const to = pointAt(k / pieces)[0] - x;
    if (from < 0 !== to < 0) {
      let [a, b] = [(k - 1) / pieces, k / pieces];
      for (let i = 0; i < 40; i++) {
        const m = (a + b) / 2;
        if (pointAt(m)[0] - x < 0 === from < 0) a = m;
        else b = m;
      }
      found.push((a + b) / 2);
    }
    from = to;
  }
  return found;
}
const mid = (a, b, t) =>
  t === 1 ? b : [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** the part of a curve between two shares of the way along it, by its points */
function curvePart(points, a, b) {
  const split = (ps, t) => {
    const [left, right] = [[], []];
    let row = ps;
    while (row.length) {
      left.push(row[0]);
      right.unshift(row[row.length - 1]);
      row = row.slice(1).map((p, i) => mid(row[i], p, t));
    }
    return [left, right];
  };
  const rest = a > 0 ? split(points, a)[1] : points;
  return b < 1 ? split(rest, (b - a) / (1 - a))[0] : rest;
}
/** an arc from one point to another: the point at a share of the way along it, and the part between two shares, as a command */
function arcParts([x, y], [radius, large, sweep, ex, ey]) {
  const [dx, dy] = [ex - x, ey - y],
    half = (dx * dx + dy * dy) / 4;
  if (!(half > 0)) return null;
  const r = Math.max(radius, Math.sqrt(half)),
    off =
      ((large === sweep ? -1 : 1) *
        Math.sqrt(Math.max(0, r * r - half) / half)) /
      2,
    [cx, cy] = [(x + ex) / 2 - off * dy, (y + ey) / 2 + off * dx],
    start = arctangent(y - cy, x - cx),
    way = sweep ? 1 : -1;
  let turn = way * (arctangent(ey - cy, ex - cx) - start);
  while (turn < 0) turn += TURN;
  while (turn > TURN) turn -= TURN;
  const pointAt = (t) =>
    t === 0
      ? [x, y]
      : t === 1
        ? [ex, ey]
        : [
            cx + r * cosine(start + way * turn * t),
            cy + r * sine(start + way * turn * t),
          ];
  return {
    pointAt,
    partOf: (a, b) => [
      "A",
      r,
      (b - a) * turn > Math.PI ? 1 : 0,
      sweep,
      ...pointAt(b),
    ],
  };
}

/** what a path command draws from a point: the point at a share of the way along it, the part of it between two shares, as a
 *  command, and in how many pieces it is looked through; or null when it draws nothing */
function drawnBy([letter, ...n], from) {
  if (letter === "L") {
    const to = n;
    if (to[0] === from[0] && to[1] === from[1]) return null;
    return {
      pointAt: (t) => mid(from, to, t),
      partOf: (_, b) => ["L", ...mid(from, to, b)],
      pieces: 1,
    };
  }
  if (letter === "A") {
    const arc = arcParts(from, n);
    return arc && { ...arc, pieces: 16 };
  }
  const points = [from];
  for (let i = 0; i < n.length; i += 2) points.push([n[i], n[i + 1]]);
  return {
    pointAt: (t) => curvePart(points, 0, t).at(-1),
    partOf: (a, b) => [letter, ...curvePart(points, a, b).slice(1).flat()],
    pieces: 16,
  };
}
/** the lines of path commands, each `{ start, commands }`, what follows its "M", with the line that a "Z" draws */
function linesOf(commands) {
  const lines = [];
  let here = [0, 0];
  for (const command of commands) {
    const line = lines[lines.length - 1];
    if (command[0] === "M") {
      here = command.slice(1);
      lines.push({ start: here, commands: [] });
    } else if (command[0] === "Z") {
      line.commands.push(["L", ...line.start]);
      here = line.start;
    } else {
      line.commands.push(command);
      here = command.slice(-2);
    }
  }
  return lines;
}

/** the parts of lines on one side of an upright line, or with `down` a level one: `above`, those past it */
function cutLines(lines, limit, above, down) {
  const k = down ? 1 : 0,
    out = [];
  for (const { start, commands } of lines) {
    let here = start,
      inside = here[k] - limit < 0 !== above,
      now = inside ? { start, commands: [] } : null;
    if (now) out.push(now);
    for (const command of commands) {
      const drawn = drawnBy(command, here);
      if (!drawn) continue;
      const { pointAt, partOf, pieces } = drawn,
        along = down ? (t) => pointAt(t).slice().reverse() : pointAt,
        cuts = [0, ...crossings(along, limit, pieces), 1];
      for (let i = 1; i < cuts.length; i++) {
        const [a, b] = [cuts[i - 1], cuts[i]];
        if (i > 1) {
          inside = !inside;
          if (inside) {
            now = { start: pointAt(a), commands: [] };
            out.push(now);
          }
        }
        if (inside) now.commands.push(cuts.length > 2 ? partOf(a, b) : command);
      }
      here = command.slice(-2);
    }
  }
  return out.filter(({ commands }) => commands.length);
}
/**
 * The same of a shape's outline, whose parts are joined along the cut: from where one leaves to where the next comes in, so
 * that what is filled is as it was and no more of the cut is gone along than bounds it
 */
function cutShape(lines, limit, above, down) {
  const k = down ? 0 : 1,
    whole = [],
    parts = [];
  for (const line of lines) {
    const closed = {
        start: line.start,
        commands: [...line.commands, ["L", ...line.start]],
      },
      cut = cutLines([closed], limit, above, down);
    if (!cut.length) continue;
    const isIn = line.start[down ? 1 : 0] - limit < 0 !== above;
    if (!isIn) parts.push(...cut);
    else if (cut.length === 1) whole.push(line);
    else {
      // it is begun inside, so what is drawn last leads into what is drawn first
      const [first, ...rest] = cut,
        last = rest.pop();
      parts.push(...rest, {
        start: last.start,
        commands: [...last.commands, ...first.commands],
      });
    }
  }
  const ends = parts
    .flatMap((part) => [
      { part, at: part.start[k], comes: true },
      { part, at: part.commands[part.commands.length - 1].at(k - 2) },
    ])
    .sort((p, q) => p.at - q.at);
  const waiting = [],
    next = new Map();
  for (const end of ends) {
    const other = waiting[waiting.length - 1];
    if (!other || Boolean(other.comes) === Boolean(end.comes)) {
      waiting.push(end);
      continue;
    }
    waiting.pop();
    if (end.comes) next.set(other.part, end.part);
    else next.set(end.part, other.part);
  }
  const seen = new Set();
  for (const part of parts) {
    if (seen.has(part)) continue;
    const joined = { start: part.start, commands: [] };
    for (let p = part; p && !seen.has(p); p = next.get(p)) {
      seen.add(p);
      if (p !== part) joined.commands.push(["L", ...p.start]);
      joined.commands.push(...p.commands);
    }
    whole.push(joined);
  }
  return whole;
}

/** path commands cut to a box, [left, top, right, bottom], any side of which may be infinitely far: lines, or a shape to
 *  fill (`filled`), which stays one */
export function cutTo(commands, [left, top, right, bottom], filled) {
  const cut = filled ? cutShape : cutLines;
  let lines = linesOf(commands);
  for (const [limit, above, down] of [
    [left, true, false],
    [right, false, false],
    [top, true, true],
    [bottom, false, true],
  ])
    if (Number.isFinite(limit)) lines = cut(lines, limit, above, down);
  return lines.flatMap(({ start, commands }) => [
    ["M", ...start],
    ...commands,
    ...(filled ? [["Z"]] : []),
  ]);
}

/** path commands stretched about the middle of their box, so that each side of it moves out by `by` */
export function stretched(commands, [left, top, right, bottom], by) {
  const [w, h] = [right - left, bottom - top];
  if (!(w > 0 && h > 0)) return commands;
  const kx = 1 + (2 * by) / w,
    ky = 1 + (2 * by) / h,
    [cx, cy] = [(left + right) / 2, (top + bottom) / 2],
    m = mul(translate(cx, cy), mul(scale(kx, ky), translate(-cx, -cy)));
  return commands.map(([letter, ...n]) => {
    if (letter === "Z") return [letter];
    if (letter === "A")
      return [
        letter,
        (n[0] * (kx + ky)) / 2,
        n[1],
        n[2],
        ...apply(m, n[3], n[4]),
      ];
    const points = [];
    for (let i = 0; i < n.length; i += 2)
      points.push(...apply(m, n[i], n[i + 1]));
    return [letter, ...points];
  });
}
