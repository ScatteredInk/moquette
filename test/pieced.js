// Shared by the tests of cuts: compares a drawing in pieces with the pixels of the one it was made from, moved as each piece is.
import assert from "node:assert/strict";
import { toPng } from "../src/index.js";
import { apply } from "../src/geometry.js";
import { frameOf, movePoint, movesOf } from "../src/moves.js";
import { piecesOf } from "../src/pieces.js";
import { pixelRows } from "./pixel.js";

const inverse = ([a, b, c, d, e, f]) => {
  const det = a * d - b * c;
  return [
    d / det,
    -b / det,
    -c / det,
    a / det,
    (c * f - d * e) / det,
    (b * e - a * f) / det,
  ];
};
const holds = ({ points, at, from, to }, [x, y]) => {
  if (at) {
    const off = Math.hypot(x - at[0], y - at[1]);
    return off >= from && off < to;
  }
  let [left, right, a] = [false, false, points.at(-1)];
  for (const b of points) {
    const side = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    if (side > 0) right = true;
    if (side < 0) left = true;
    if (left && right) return false;
    a = b;
  }
  return true;
};

/** where a point was before the cut, or null for one in no piece, of the pieces that show in a box */
const cutBackIn = (cut, frame, box) => {
  const pieces = piecesOf(cut, frame, box).map((piece) => ({
    ...piece,
    sides: piece.outlines(1),
    back: inverse(piece.move),
  }));
  return (p) => {
    // the last that holds it is drawn over the others
    const its = pieces.findLast(({ sides }) =>
      sides.every((outline) => holds(outline, p)),
    );
    return its ? apply(its.back, p[0], p[1]) : null;
  };
};

/** where a point of a drawing in pieces was before the cut, in the frame's units, or null for one in no piece */
export function cutBack(node, frame, perturbations) {
  const ctx = {
      key: "",
      pkey: "",
      idx: {},
      params: {},
      seed: "",
      perturbations,
    },
    { cuts } = movesOf([node], frame, ctx, assert.fail),
    [cut] = cuts;
  assert.equal(cuts.length, 1);
  return cutBackIn(cut, frame, [0, 0, frame.w, frame.h]);
}
/** where a point of a rolled drawing would be, had its strip not been cut before the wrap */
export function stripBack(node, wrapNode, frame, perturbations) {
  const ctx = {
      key: "",
      pkey: "",
      idx: {},
      params: {},
      seed: "",
      perturbations,
    },
    { cuts, wrap } = movesOf([node, wrapNode], frame, ctx, assert.fail),
    { at, round, inner, from } = wrap,
    turn = (2 * Math.PI) / round,
    start = (from * Math.PI) / 180,
    { scale } = frame,
    strip = {
      ...{ x: 0, y: 0, w: round, h: -1, side: 1, scale },
      onPage: [scale, 0, 0, scale, 0, 0],
      fromPage: [1 / scale, 0, 0, 1 / scale, 0, 0],
    },
    back = cutBackIn(cuts[0], strip, [0, -2 * round, round, 0]);
  assert.equal(cuts.length, 1);
  return ([x, y]) => {
    const [dx, dy] = [x - at[0], y - at[1]],
      angle = (Math.atan2(dy, dx) - start) / turn,
      r = Math.hypot(dx, dy);
    if (r < inner) return null;
    const p = back([
      ((angle % round) + round) % round,
      -Math.log(r / inner) / turn,
    ]);
    // the strip's ends meet, and what is nearer than its bottom edge is another matter
    if (!p || p[1] > 0) return null;
    const [far, to] = [inner * Math.exp(-turn * p[1]), start + turn * p[0]];
    // what comes from much nearer is larger here than it was drawn there
    if (far < 0.4 * r) return null;
    return [at[0] + far * Math.cos(to), at[1] + far * Math.sin(to)];
  };
}
/** where a point of a bent drawing was, for a node that undoes the bend */
export function bentBack(node, frame) {
  const ctx = { key: "", pkey: "", idx: {}, params: {}, seed: "" },
    { moves } = movesOf([node], frame, ctx, assert.fail),
    whole = {
      ...frame,
      onPage: [1, 0, 0, 1, 0, 0],
      fromPage: [1, 0, 0, 1, 0, 0],
    };
  return movePoint(whole, moves);
}

/**
 * the share of a drawing's pixels that differ from those of the one it was made from, where `back`, functions of a point made
 * in turn, says each came from, in patches of two by two pixels or more: a difference of a pixel's width is the edges'
 * smoothing. `zoom` is how many pixels to a unit
 */
export async function pieced(flat, cut, back, [w, h], zoom = 3) {
  const [from, to] = await Promise.all(
      [flat, cut].map(async (svg) =>
        pixelRows(await toPng(svg, { width: w * zoom })),
      ),
    ),
    frame = frameOf({ w, h, m: [1, 0, 0, 1, 0, 0] }),
    [across, down] = [w * zoom, h * zoom],
    ways = back.map((make) => make(frame)),
    differs = Array.from({ length: down }, () => new Uint8Array(across));
  let seen = 0,
    wide = 0;
  for (let y = 0; y < down; y++)
    for (let x = 0; x < across; x++) {
      let p = apply(frame.fromPage, (x + 0.5) / zoom, (y + 0.5) / zoom);
      for (const way of ways) p &&= way(p);
      if (!p) continue;
      const [u, v] = apply(frame.onPage, p[0], p[1]),
        [i, j] = [Math.floor(u * zoom), Math.floor(v * zoom)];
      if (i < 0 || j < 0 || i >= across || j >= down) continue;
      seen++;
      for (let k = 0; k < 3; k++)
        if (Math.abs(to[y][4 * x + k] - from[j][4 * i + k]) > 32)
          differs[y][x] = 1;
    }
  for (let y = 1; y < down; y++)
    for (let x = 1; x < across; x++)
      if (
        differs[y][x] &&
        differs[y - 1][x] &&
        differs[y][x - 1] &&
        differs[y - 1][x - 1]
      )
        wide++;
  assert.ok(seen > (across * down) / 10, "hardly a pixel compared");
  return wide / seen;
}
