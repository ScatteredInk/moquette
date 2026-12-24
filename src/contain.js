// A contained image's place: the largest rectangle of the image's proportions, upright, that no edge of an outline enters.
//
// How large a rectangle about a point can be is found exactly, from the point's distance to every edge, measured in
// rectangles. That distance changes no faster than the point moves, so a cell of the outline's box can be left out when
// its middle's rectangle, grown by the cell's reach, isn't larger than the largest found. The cells left are split and
// examined in turn, always in the same order, and after the points are rounded to 6 decimal places the working uses only
// + − × ÷ and square roots, so the rectangle is the same in every JavaScript engine. A curve is taken as the lines close
// to it that outline.js joins, so it can pass the rectangle's edge by 1/1000 of the shape's box.

import { booleanOp, edgesOf } from "./outline.js";
import { placeShape } from "./shapes.js";

// a rectangle about the middle of the outline's box is taken when it is at least this much of the largest possible
const CENTRED = 0.99;
// elsewhere, the rectangle found is at least this much of the largest possible
const CLOSE = 0.999;
// the most places examined
const MAX_PLACES = 20000;
// a rectangle whose longer side is a step of the outline's 6-place grid or less is none
const LEAST = 1e-6;

/**
 * The largest scale at which the rectangle [2a, 2b] about (x, y) touches an edge: the least, over the edge's points, of
 * the larger of |dx| / a and |dy| / b. It is at an end of the edge, or where the edge crosses a diagonal of the
 * rectangle: an arc is at most a quarter turn, so it turns back on neither axis.
 */
function reachOf({ a: p, b: q, arc }, x, y, a, b) {
  let least = Math.min(
    Math.max(Math.abs(p[0] - x) / a, Math.abs(p[1] - y) / b),
    Math.max(Math.abs(q[0] - x) / a, Math.abs(q[1] - y) / b),
  );
  // the point (x, y) + t (a, ±b) on a diagonal is at the scale |t|
  const at = (t) => {
    if (Math.abs(t) < least) least = Math.abs(t);
  };
  for (const down of [b, -b]) {
    if (!arc) {
      const ex = q[0] - p[0],
        ey = q[1] - p[1],
        den = a * ey - down * ex;
      if (den === 0) continue;
      const u = (a * (y - p[1]) - down * (x - p[0])) / den;
      if (u > 0 && u < 1) at(((p[0] - x) * ey - (p[1] - y) * ex) / den);
      continue;
    }
    const { cx, cy, r, ccw } = arc,
      fx = x - cx,
      fy = y - cy;
    const A = a * a + b * b,
      B = fx * a + fy * down,
      D = B * B - A * (fx * fx + fy * fy - r * r);
    if (D < 0) continue;
    const root = Math.sqrt(D),
      way = ccw ? 1 : -1;
    for (const t of [(-B - root) / A, (-B + root) / A]) {
      // on the arc, between its ends
      const dx = fx + t * a,
        dy = fy + t * down;
      if (
        way * ((p[0] - cx) * dy - (p[1] - cy) * dx) >= 0 &&
        way * (dx * (q[1] - cy) - dy * (q[0] - cx)) >= 0
      )
        at(t);
    }
  }
  return least;
}

/** whether a point is inside the area the edges bound: whether they wind round it, counted along a ray towards +x */
function isInside(edges, x, y) {
  let turns = 0;
  for (const { a: p, b: q, arc } of edges) {
    if (p[1] <= y === q[1] <= y) continue;
    let at;
    if (arc) {
      const dy = y - arc.cy,
        half = Math.sqrt(Math.max(0, arc.r * arc.r - dy * dy));
      at = arc.cx + ((p[0] + q[0]) / 2 >= arc.cx ? half : -half);
    } else at = p[0] + ((y - p[1]) * (q[0] - p[0])) / (q[1] - p[1]);
    if (at > x) turns += q[1] > p[1] ? 1 : -1;
  }
  return turns !== 0;
}

/**
 * The largest rectangle `width` : `height`, upright, inside a shape's outline, holes left out; it can touch the outline.
 * It is centred on the outline's bounding box when a rectangle there is within 1% of the largest possible, and otherwise
 * the largest the search finds, within 0.1% of the largest possible. At the most places it may examine, both are
 * measured against the largest found.
 * @param {Array<Array<string|number>>} cmds  the shape's path commands
 * @param {number} width
 * @param {number} height
 * @returns {[number, number, number, number] | null} [x, y, width, height] in the shape's box; null when none fits
 */
export function largestInside(cmds, width, height) {
  const longer = Math.max(width, height),
    a = width / longer / 2,
    b = height / longer / 2;
  if (!(a > 0 && b > 0)) return null;
  const { placed, centres } = placeShape(cmds);
  // the area the shape fills: overlapping pieces joined, with no edge left inside it
  const edges = booleanOp(edgesOf(placed, centres), [], (inside) => inside);
  if (!edges.length) return null;
  // every edge is monotone in x and in y, so its ends give its box
  const boxes = edges.map(({ a: p, b: q }) => [
    Math.min(p[0], q[0]),
    Math.min(p[1], q[1]),
    Math.max(p[0], q[0]),
    Math.max(p[1], q[1]),
  ]);
  const [x0, y0] = [0, 1].map((i) => Math.min(...boxes.map((e) => e[i]))),
    [x1, y1] = [2, 3].map((i) => Math.max(...boxes.map((e) => e[i])));
  let places = 0;
  // the scale of the largest rectangle about a point; below 0, outside the area, how far it is from it
  const examine = (x, y) => {
    places++;
    let least = Infinity;
    edges.forEach((e, i) => {
      const [ex0, ey0, ex1, ey1] = boxes[i];
      const far = Math.max(
        (ex0 - x) / a,
        (x - ex1) / a,
        (ey0 - y) / b,
        (y - ey1) / b,
      );
      if (far < least) least = Math.min(least, reachOf(e, x, y, a, b));
    });
    return isInside(edges, x, y) ? least : -least;
  };
  const middle = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, scale: 0 };
  middle.scale = examine(middle.x, middle.y);
  // no better place than the middle is looked for unless it is better by enough
  const enough = Math.max(middle.scale / CENTRED, LEAST);
  let best = null;
  let cells = [{ ...middle, hx: (x1 - x0) / 2, hy: (y1 - y0) / 2 }];
  // each round splits the cells that may hold a larger rectangle into nine; the middle one keeps its place
  while (cells.length && places < MAX_PLACES) {
    const next = [];
    for (const { x, y, scale, hx, hy } of cells) {
      const most = scale + Math.max(hx / a, hy / b);
      if (best ? most * CLOSE <= best.scale : most <= enough) continue;
      const w = hx / 3,
        h = hy / 3;
      next.push({ x, y, scale, hx: w, hy: h });
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          if ((i === 0 && j === 0) || places >= MAX_PLACES) continue;
          const cell = {
            x: x + 2 * w * i,
            y: y + 2 * h * j,
            scale: 0,
            hx: w,
            hy: h,
          };
          cell.scale = examine(cell.x, cell.y);
          if (cell.scale > (best ? best.scale : enough)) best = cell;
          next.push(cell);
        }
    }
    cells = next;
  }
  const { x, y, scale } = best ?? middle;
  if (scale <= LEAST) return null;
  return [x - a * scale, y - b * scale, 2 * a * scale, 2 * b * scale];
}
