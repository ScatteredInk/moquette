// Edges: a bend pulls in what lies beyond a region, so what it holds is drawn on past the sides that are open. The region
// keeps its size, and what is drawn inside it is as it was.
//
// How far each side is open is `by`, [left, top, right, bottom], in the units of the region's cell.
//
// Its sums are + − × ÷ and Math.sqrt, abs, min, max, floor, ceil and round, which every engine rounds alike.

import { apply, mul, translate } from "./geometry.js";
import { boxOf, pathCommands } from "./bend.js";

/** points are tried in rings round the region, `RING` of its shorter side deep and `STEP` apart, `RINGS` of them at most */
const RING = 1 / 4,
  STEP = 1 / 48,
  RINGS = 8;
/** how far neighbouring pieces overlap, in page units: a row's cells by a half, and a shape's outline by a quarter */
const OVERLAP = 0.75;
/** how far a shape's own half-unit outline can reach at a sharp corner, as bend.js counts it */
const OUTLINE = 1.5;

/** a cell with what lies past its open sides */
export const outward = (cell, by) =>
  by
    ? {
        ...cell,
        w: cell.w + by[0] + by[2],
        h: cell.h + by[1] + by[3],
        m: mul(cell.m, translate(-by[0], -by[1])),
      }
    : cell;

/** a page point in a cell's units */
const intoCell = ([a, b, c, d, e, f]) => {
  const det = a * d - b * c;
  return (x, y) => [
    (d * (x - e) - c * (y - f)) / det,
    (a * (y - f) - b * (x - e)) / det,
  ];
};

// a frame's matrix can come from Math's sine and hypotenuse, whose last bits differ between engines: rounded, how far its
// sides are open is the same in all of them, and so is how many cells or rings that takes
const FINE = 1048576;
const settle = (n) => Math.round(n * FINE) / FINE;

/** how far the sides of a frame laid over an open cell are open, so that it covers all the cell does; null when none is */
export function passedOn(cell, by, frame) {
  if (!by) return null;
  const wide = outward(cell, by),
    into = intoCell(frame.m),
    points = [
      [0, 0],
      [wide.w, 0],
      [wide.w, wide.h],
      [0, wide.h],
    ].map(([x, y]) => into(...apply(wide.m, x, y))),
    xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const past = [
    -Math.min(...xs),
    -Math.min(...ys),
    Math.max(...xs) - frame.w,
    Math.max(...ys) - frame.h,
  ].map((n) => Math.max(0, settle(n)));
  return past.every(Number.isFinite) ? past : null;
}

/**
 * How far the frame of a wedge laid over an open cell is open: at its far end by as much as the cell is there, at its two
 * sides by as much as the wedge is wider there, and not behind its point; null when it isn't
 */
export function wedgePast(cell, by, frame) {
  const far = passedOn(cell, by, frame)?.[2];
  if (!far) return null;
  const side = settle((far * frame.h) / (2 * frame.w));
  return [0, side, far, side];
}

/** how far apart those are in a frame, in its units */
const apartIn = ({ scale }) =>
  RING / Math.max(1, Math.floor(RING / Math.max(STEP, 1 / scale)));
/**
 * Lengths past the sides of a region, `long` and `high`, in the frame's units, each made larger until the points reachOf tries
 * there lie where they do with the region not open. What a tine drags comes to a tip narrower than they are apart
 */
export function wholeSteps(frame, [long, high], past) {
  const apart = apartIn(frame),
    // no more than a whole number, for how many there are to be rounded up from
    to = (n, from) =>
      Math.ceil((from + n) / apart - 1e-6) * apart - from - 1e-9;
  return past.map((n, i) => (n > 0 ? to(n, [0, 0, long, high][i]) : 0));
}

/**
 * What the moves bring into a region, open by `by` already, from past its sides. Points are tried in rings outward until
 * none of a ring lands in the region and points have landed all over it; in a small region they are a page unit apart. `tried` is told how many each ring takes.
 *
 * Returns `past`, how far each side is open to the farthest of them, with a step and a page unit more for what lies between
 * points; and `shows(box, reach)`, whether anything in a box on the page, `reach` page units round it included, can land in
 * the region
 */
export function reachOf(frame, moves, cell, by, tried) {
  // in the frame's units: `side`, a cell's units in one of them, and `unit`, a page unit
  const side = frame.side ?? Math.min(cell.w, cell.h),
    unit = 1 / frame.scale,
    [left, top, right, bottom] = (by ?? [0, 0, 0, 0]).map((n) => n / side),
    [x0, y0, x1, y1] = [-left, -top, frame.w + right, frame.h + bottom],
    apart = apartIn(frame),
    layers = Math.round(RING / apart),
    past = [0, 0, 0, 0],
    // whether the last ring there is still lands in the region, by the side it lies past: what is farther out may too
    farther = [false, false, false, false],
    // the region and the rings are laid out in tiles: by the tile, the least distance from the region a point of it lands at
    tiles = new Map(),
    tileOf = (x, y) => Math.floor(x / RING) * 1048576 + Math.floor(y / RING);
  // the region in tiles too, and which of them a point has landed in
  const wide = Math.ceil((x1 - x0) / RING),
    high = Math.ceil((y1 - y0) / RING),
    reached = new Set();
  /** how far from the region a point lands, not a finite number when it can't be moved */
  const landsOff = (x, y) => {
    let to = [x, y];
    try {
      for (const move of moves) to = move(to);
    } catch {
      return Number.NaN;
    }
    const off = Math.max(x0 - to[0], to[0] - x1, y0 - to[1], to[1] - y1);
    if (off <= 0)
      reached.add(
        Math.min(wide - 1, Math.floor((to[0] - x0) / RING)) * high +
          Math.min(high - 1, Math.floor((to[1] - y0) / RING)),
      );
    return off;
  };
  /** tries a point: whether it lands in the region. One of the region's own that can't be moved is refused where it is drawn */
  const lands = (x, y, own = false) => {
    let off = landsOff(x, y);
    if (own && !Number.isFinite(off * frame.scale)) off = -Infinity;
    const tile = tileOf(x, y);
    if (off < (tiles.get(tile) ?? Infinity)) tiles.set(tile, off);
    return off < unit / 4;
  };
  const columns = Math.ceil((x1 - x0) / apart),
    rows = Math.ceil((y1 - y0) / apart);
  for (let i = 0; i <= columns; i++)
    for (let j = 0; j <= rows; j++)
      lands(x0 + (i * (x1 - x0)) / columns, y0 + (j * (y1 - y0)) / rows, true);
  tried((columns + 1) * (rows + 1));
  let far = 0;
  for (let ring = 0; ring < RINGS; ring++) {
    let any = false,
      points = 0;
    const at = (x, y) => {
      points++;
      if (!lands(x, y)) return;
      any = true;
      past[0] = Math.max(past[0], x0 - x);
      past[1] = Math.max(past[1], y0 - y);
      past[2] = Math.max(past[2], x - x1);
      past[3] = Math.max(past[3], y - y1);
      if (ring < RINGS - 1) return;
      const inner = ring * RING;
      if (x < x0 - inner) farther[0] = true;
      if (y < y0 - inner) farther[1] = true;
      if (x > x1 + inner) farther[2] = true;
      if (y > y1 + inner) farther[3] = true;
    };
    for (let k = 1; k <= layers; k++) {
      far = ring * RING + k * apart;
      const [l, t, r, b] = [x0 - far, y0 - far, x1 + far, y1 + far],
        across = Math.ceil((r - l) / apart),
        down = Math.ceil((b - t) / apart);
      for (let i = 0; i < across; i++) {
        const x = (i * (r - l)) / across;
        at(l + x, t);
        at(r - x, b);
      }
      for (let i = 0; i < down; i++) {
        const y = (i * (b - t)) / down;
        at(l, b - y);
        at(r, t + y);
      }
    }
    tried(points);
    // what lands in a part of the region that nothing has reached yet comes from farther out, if from anywhere
    if (!any && reached.size === wide * high) break;
  }

  // distances in the frame are the page's only where it isn't sheared
  const [a, b, c, d] = frame.onPage,
    sheared = Math.abs(a * c + b * d) > 1e-6 * Math.abs(a * d - b * c);
  const margin = apart + unit;
  const shows = ([left, top, right, bottom], reach) => {
    // nothing is left out where nothing was found
    if (sheared || !reached.size) return true;
    const corners = [
        [left, top],
        [right, top],
        [right, bottom],
        [left, bottom],
      ].map(([x, y]) => apply(frame.fromPage, x, y)),
      xs = corners.map((p) => p[0]),
      ys = corners.map((p) => p[1]),
      box = [
        Math.min(...xs) - margin,
        Math.min(...ys) - margin,
        Math.max(...xs) + margin,
        Math.max(...ys) + margin,
      ];
    // beyond the rings nothing is measured: what lies there can show where the last still did, and so can a line wider than a
    // shape's outline
    const beyond = [
      box[0] < x0 - far,
      box[1] < y0 - far,
      box[2] > x1 + far,
      box[3] > y1 + far,
    ];
    if (beyond.some((out, i) => out && (reach > OUTLINE || farther[i])))
      return true;
    const least = (reach + 1) * unit;
    const [i0, j0] = [Math.max(box[0], x0 - far), Math.max(box[1], y0 - far)],
      [i1, j1] = [Math.min(box[2], x1 + far), Math.min(box[3], y1 + far)];
    for (let x = Math.floor(i0 / RING); x <= Math.floor(i1 / RING); x++)
      for (let y = Math.floor(j0 / RING); y <= Math.floor(j1 / RING); y++)
        if (tiles.get(tileOf(x * RING, y * RING)) < least) return true;
    return false;
  };
  return {
    past: past.map(
      (n, i) => (n + apart + unit + (by ? by[i] / side : 0)) * side,
    ),
    shows,
  };
}

/**
 * The rings that go on past a region from the one that covers it, about [cx, cy] in the cell: each `[k, radius]`, numbered
 * back from -1, until one covers what is open. `larger(radius, k)` gives ring k's radius from that of the ring inside it;
 * there are `most` at the most
 */
export function ringsPast({ cell, by, cx, cy, most }, larger) {
  const cover = ([left, top, right, bottom]) => {
    const x = Math.max(cx + left, cell.w - cx + right),
      y = Math.max(cy + top, cell.h - cy + bottom);
    return Math.sqrt(x * x + y * y);
  };
  let radius = cover([0, 0, 0, 0]);
  const far = cover(by),
    rings = [];
  for (let k = -1; radius < far && rings.length < most; k--) {
    const next = larger(radius, k);
    if (!(next > radius && next < Infinity)) break;
    radius = next;
    rings.push([k, radius]);
  }
  return rings;
}

/** whether a drawing holds something that isn't where its path data says: a reused cell, or a piece of a cut that is moved */
export const isMoved = (svg) =>
  svg.includes("<use ") || svg.includes('isolate" transform="');
/** whether a drawing's outlines and lines reach into a cell, by more than neighbouring pieces overlap */
export function reachesInto(svg, cell) {
  if (isMoved(svg)) return true;
  const into = intoCell(cell.m),
    [a, b, c, d] = cell.m,
    unit = 1 / Math.sqrt(Math.abs(a * d - b * c));
  for (const [, data, rest] of svg.matchAll(/<path d="([^"]+)"([^>]*)>/g)) {
    const inside = pathCommands(data).map(([letter, ...n]) => {
      if (letter === "Z") return [letter];
      if (letter === "A")
        return [
          letter,
          n[0] * unit,
          n[1],
          a * d < b * c ? 1 - n[2] : n[2],
          ...into(n[3], n[4]),
        ];
      const points = [];
      for (let k = 0; k < n.length; k += 2)
        points.push(...into(n[k], n[k + 1]));
      return [letter, ...points];
    });
    const pad = (Number(/stroke-width="([\d.]+)"/.exec(rest)?.[1]) || 0) / 2,
      [x0, y0, x1, y1] = boxOf(inside),
      least = (OVERLAP - pad) * unit;
    if (x1 > least && y1 > least && x0 < cell.w - least && y0 < cell.h - least)
      return true;
  }
  return false;
}

/** whether a drawing is one filled disc that covers a cell, so that nothing under it shows there */
export function discCovers(svg, cell) {
  const [, data] = /^<path d="([^"]+)" fill="#[^"]+"[^>]*>$/.exec(svg) ?? [],
    commands = data ? pathCommands(data) : [],
    arcs = commands.filter(([letter]) => letter === "A"),
    [left, top, right, bottom] = boxOf(commands),
    r = (right - left) / 2,
    near = (a, b) => Math.abs(a - b) < 0.05;
  if (
    arcs.length < 2 ||
    !commands.every(([letter]) => "MAZ".includes(letter)) ||
    !arcs.every(([, radius]) => near(radius, r)) ||
    !near(bottom - top, 2 * r)
  )
    return false;
  const [x, y] = [left + r, top + r];
  return [
    [0, 0],
    [cell.w, 0],
    [cell.w, cell.h],
    [0, cell.h],
  ].every((p) => {
    const [px, py] = apply(cell.m, ...p),
      [dx, dy] = [px - x, py - y];
    return dx * dx + dy * dy < (r + 0.05) * (r + 0.05);
  });
}
