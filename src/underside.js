// The underside of a fill that a bend folds: the part of it that is turned over. Written with the rest in one path, it runs the
// other way round and cancels what it lies on, as SVG counts how often an outline goes round a point, so what is under the
// fill would show there. Written again as a path of its own, it paints the fold whole.
//
// Most of a fold cancels nothing: laid three deep, a fill still goes round once. So what is written again is only the part
// round the places that would show what is under them, found by looking at the squares a fold is found in (holesIn).
//
// It is cut from the outline before that is bent, and bent as any other is. Of its sums, + − × ÷ and Math.min, max and round,
// and the edges src/outline.js finds, every engine gives the same.
import { booleanOp, commandsOf, edgesOf } from "./outline.js";
import { inUnits, UNIT } from "./shared-paths.js";

/** the box round points, [left, top, right, bottom] */
const boxRound = (points) =>
  points.reduce(
    (b, [x, y]) => [
      Math.min(b[0], x),
      Math.min(b[1], y),
      Math.max(b[2], x),
      Math.max(b[3], y),
    ],
    [Infinity, Infinity, -Infinity, -Infinity],
  );
const meet = (p, q) =>
  p[0] <= q[2] && q[0] <= p[2] && p[1] <= q[3] && q[1] <= p[3];
const isIn = ([x, y], [left, top, right, bottom]) =>
  x >= left && x <= right && y >= top && y <= bottom;
/** to a thousandth of the drawing's units */
const fine = (n) => Math.round(n * 1000) / 1000;

/** how far apart the points tried lie where they are moved to, and how far round one nothing may be painted for it to count: more
 *  than the 0.15 a bent path may lie from the true one */
const APART = 0.5,
  ROUND = 0.17;
/** the most points tried along a square's side */
const MOST = 16;
/** how many lines an arc is followed in */
const PARTS = 8;
/** how many lines may be passed for the work of moving one point */
const PASSED = 8;

/** closed lines, each [from, to]: how often they go round a point, and whether any meets a box. `count` is told the work */
function windingOf(lines, count) {
  const [, top, , bottom] = boxRound(lines.flat()),
    rows = Array.from({ length: Math.min(256, lines.length) }, () => []),
    rowAt = (y) =>
      Math.min(
        rows.length - 1,
        Math.floor(((y - top) / (bottom - top || 1)) * rows.length),
      );
  for (const [a, b] of lines) {
    const last = rowAt(Math.max(a[1], b[1]));
    for (let r = rowAt(Math.min(a[1], b[1])); r <= last; r++)
      rows[r].push([a, b]);
  }
  /** whether any of the lines meets a box */
  const pass = ([x0, y0, x1, y1]) => {
    if (y1 < top || y0 > bottom) return false;
    const last = rowAt(y1);
    for (let r = Math.max(0, rowAt(y0)); r <= last; r++) {
      count(1 + rows[r].length / PASSED);
      for (const [a, b] of rows[r])
        if (
          (a[0] < b[0] ? a[0] <= x1 && x0 <= b[0] : b[0] <= x1 && x0 <= a[0]) &&
          (a[1] < b[1] ? a[1] <= y1 && y0 <= b[1] : b[1] <= y1 && y0 <= a[1])
        )
          return true;
    }
    return false;
  };
  const turns = ([x, y]) => {
    if (!(y >= top && y <= bottom)) return 0;
    const row = rows[rowAt(y)];
    count(1 + row.length / PASSED);
    let times = 0;
    for (const [a, b] of row)
      if (
        a[1] <= y !== b[1] <= y &&
        a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]) > x
      )
        times += b[1] > a[1] ? 1 : -1;
    return times;
  };
  return { turns, pass };
}
/** edges as straight lines, each [from, to] */
const straight = (edges) =>
  edges.flatMap(({ a, b, arc }) => {
    if (!arc) return [[a, b]];
    // an arc is at most a quarter turn, so the points between its ends, moved out to the circle, lie along it
    const points = Array.from({ length: PARTS + 1 }, (_, k) => {
      if (k === 0) return a;
      if (k === PARTS) return b;
      const [x, y] = [0, 1].map(
          (i) => a[i] + ((b[i] - a[i]) * k) / PARTS - [arc.cx, arc.cy][i],
        ),
        out = arc.r / Math.sqrt(x * x + y * y);
      return [arc.cx + x * out, arc.cy + y * out];
    });
    return points.slice(1).map((p, k) => [points[k], p]);
  });

/** a point of a square, by its corners, `u` of the way across and `v` down */
const inSquare = ([a, b, c, d], u, v) => [
  (a[0] * (1 - u) + b[0] * u) * (1 - v) + (d[0] * (1 - u) + c[0] * u) * v,
  (a[1] * (1 - u) + b[1] * u) * (1 - v) + (d[1] * (1 - u) + c[1] * u) * v,
];
const apart = ([a, b], [c, d]) => Math.max(Math.abs(a - c), Math.abs(b - d));

/**
 * The blocks of squares, each [left, top, right, bottom] by its corners, round the parts of a fill that its bent path leaves
 * open: a point the fill holds is moved to where the path goes round 0 times, and so are the points `ROUND` from there. A hole
 * narrower than that is no wider than the edges of a fill are smoothed. A block has a square to spare on every side, so that its
 * edge lies where the path paints
 * @param {{ holds: (point: number[]) => boolean, meets: (square: number[][]) => boolean }} fill  whether the fill, before it is
 *   bent, holds a point, and any of a square, by its corners
 * @param {Array<Array<number[]>>} bent  the lines of its bent path
 * @param {number[] | null} seen  the box of what shows, or null where a hole anywhere counts
 * @param {Places} places
 * @param {number[]} box  the box round the fill
 * @param {boolean} both  whether to look at the squares that aren't turned over too
 */
function holesIn(fill, { bent, seen, box }, places, both, count) {
  const [i0, j0, i1, j1] = places.squaresIn(box),
    wide = i1 - i0,
    { turns, pass } = windingOf(bent, count),
    open = new Set();
  /** whether the path goes round none of the points about one it doesn't go round */
  const isOpen = ([x, y]) =>
    [
      [ROUND, 0],
      [-ROUND, 0],
      [0, ROUND],
      [0, -ROUND],
    ].every(([dx, dy]) => turns([x + dx, y + dy]) === 0);
  const hasHole = (i, j) => {
    const corners = (of) => [
        of(i, j),
        of(i + 1, j),
        of(i + 1, j + 1),
        of(i, j + 1),
      ],
      to = corners(places.to),
      from = corners(places.at),
      long = Math.max(...to.map((p, k) => apart(p, to[(k + 1) % 4]))),
      reached = boxRound(to);
    if (!Number.isFinite(long) || (seen && !meet(reached, seen))) return false;
    if (!fill.meets(from)) return false;
    // where no line comes, the whole of the square is as any point of it
    const near = [-ROUND, -ROUND, ROUND, ROUND].map((by, k) => reached[k] + by),
      n = pass(near) ? Math.min(MOST, Math.floor(long / APART) + 1) : 1;
    for (let k = 0; k < n * n; k++) {
      const u = ((k % n) + 0.5) / n,
        v = (Math.floor(k / n) + 0.5) / n;
      const at = inSquare(to, u, v);
      if (seen && !isIn(at, seen)) continue;
      // in this order as few lines are passed as can be
      if (turns(at) === 0 && fill.holds(inSquare(from, u, v)) && isOpen(at))
        return true;
    }
    return false;
  };
  for (let j = j0; j < j1; j++)
    for (let i = i0; i < i1; i++)
      if ((both || places.isTurned(i, j)) && hasHole(i, j))
        open.add((j - j0) * wide + i - i0);
  // squares beside each other are one block, and so are blocks that meet
  const blocks = [];
  for (const first of open) {
    const block = [Infinity, Infinity, -Infinity, -Infinity],
      left = [first];
    open.delete(first);
    while (left.length) {
      const at = left.pop(),
        [i, j] = [at % wide, Math.floor(at / wide)];
      block[0] = Math.min(block[0], i0 + i - 1);
      block[1] = Math.min(block[1], j0 + j - 1);
      block[2] = Math.max(block[2], i0 + i + 2);
      block[3] = Math.max(block[3], j0 + j + 2);
      for (let y = Math.max(0, j - 1); y <= j + 1; y++)
        for (let x = Math.max(0, i - 1); x <= Math.min(wide - 1, i + 1); x++)
          if (open.delete(y * wide + x)) left.push(y * wide + x);
    }
    let k = 0;
    while (k < blocks.length)
      if (meet(blocks[k], block)) {
        const [other] = blocks.splice(k, 1);
        for (const n of [0, 1]) {
          block[n] = Math.min(block[n], other[n]);
          block[n + 2] = Math.max(block[n + 2], other[n + 2]);
        }
        k = 0;
      } else k++;
    blocks.push(block);
  }
  return blocks;
}

/**
 * Where a bend turns a drawing over, on the page: the `lines` round those places, and the squares they were found in
 * (backwardPlaces, src/folds.js), with those a box meets, [left, top, right, bottom], the last two past the last
 * @typedef {{
 *   lines: Array<Array<number[]>>,
 *   at: (i: number, j: number) => number[],
 *   to: (i: number, j: number) => number[],
 *   isTurned: (i: number, j: number) => boolean,
 *   squaresIn: (box: number[]) => number[],
 * }} Places
 */

/** whether a line round what is turned over comes to a box */
export const comesTo = ({ lines }, box) =>
  lines.some((line) =>
    line.some((p, i) => meet(boxRound([p, line.at(i - 1)]), box)),
  );
/**
 * The parts of a fill to paint over it, each as path data: of the part that is turned over, what lies round the holes in the
 * fill's own path and, with `both`, the same of the rest. There are none where it has no holes, as where the fill lies
 * wholly on one side of the fold: one that is turned over whole cancels nothing.
 *
 * A hole ends where the edge of what lies over it runs, which the fill's own path ends at too, and two edges smoothed side by
 * side show a line between them. An outline in the fill's colour covers it. A fill without one takes `both`: what lies over
 * the hole the other way up runs on across that edge.
 * @param {{ commands: Array<Array<string | number>>, box: number[], bent: Array<Array<number[]>>, seen: number[] | null }} fill
 *   its outline before it is bent, the box round that, its bent path as short lines, each [from, to], and the box of what shows,
 *   or null where it may show anywhere
 * @param {Places} places  where the bend turns it over
 * @param {[number, number]} at  a point the data is measured from
 * @param {boolean} both
 * @param {(work: number) => void} count  is told the work, which it may stop by throwing
 * @returns {string[]}
 * @throws {Error} if a part can't be cut out
 */
export function partsOver(
  { commands, box, bent, seen },
  places,
  [left, top],
  both,
  count,
) {
  count(places.lines.reduce((n, line) => n + line.length, 0));
  // a line that runs past the fill without meeting it has all of it on one side
  if (!comesTo(places, box)) return [];
  const from = commands[0].slice(1),
    edges = edgesOf(inUnits(commands)),
    { turns, pass } = windingOf(straight(edges), count),
    unitsOf = ([x, y]) => [(x - from[0]) / UNIT, (y - from[1]) / UNIT],
    holds = (point) => turns(unitsOf(point)) !== 0,
    // where its outline doesn't come, a square is held whole or not at all
    meets = (square) => pass(boxRound(square.map(unitsOf))) || holds(square[0]),
    blocks = holesIn(
      { holds, meets },
      { bent, seen, box },
      places,
      both,
      count,
    );
  if (!blocks.length) return [];
  const areaIn = (lines) =>
      edgesOf(
        inUnits(
          lines.flatMap((line) => [
            ...line.map(([x, y], i) => [i ? "L" : "M", x, y]),
            ["Z"],
          ]),
          from,
        ),
      ),
    round = areaIn(places.lines.filter((line) => meet(boxRound(line), box))),
    near = booleanOp(
      edges,
      areaIn(
        blocks.map(([i0, j0, i1, j1]) => [
          places.at(i0, j0),
          places.at(i1, j0),
          places.at(i1, j1),
          places.at(i0, j1),
        ]),
      ),
      (fill, block) => fill && block,
      count,
    ),
    cut = [booleanOp(near, round, (fill, over) => fill && over, count)];
  if (both)
    cut.push(booleanOp(near, round, (fill, over) => fill && !over, count));
  const onPage = (points) =>
    points.map((v, i) => fine(v * UNIT + from[i % 2] - (i % 2 ? top : left)));
  const dataOf = (area) =>
    commandsOf(area)
      .map(([letter, ...n]) =>
        letter === "A"
          ? `A${[fine(n[0] * UNIT), fine(n[0] * UNIT), 0, n[1], n[2], ...onPage(n.slice(3))].join(" ")}`
          : `${letter}${onPage(n).join(" ")}`,
      )
      .join("");
  return cut.filter((area) => area.length).map(dataOf);
}
