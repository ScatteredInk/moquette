// Shared by the perturb tests: compares a bent drawing with the unbent one's pixels, moved.
import assert from "node:assert/strict";
import { toPng } from "../src/index.js";
import { frameOf, movePoint, movesOf } from "../src/moves.js";
import { pixelRows } from "./pixel.js";

const ZOOM = 3;
/**
 * the share of a square drawing's pixels where the bent one differs from the unbent one's moved there, in patches of two by
 * two pixels or more: a difference of a pixel's width is the edges' smoothing. `back` undoes the bend
 */
export async function moved(flat, bent, back, size) {
  const width = size * ZOOM,
    from = pixelRows(await toPng(flat, { width })),
    to = pixelRows(await toPng(bent, { width })),
    frame = frameOf({ w: size, h: size, m: [1, 0, 0, 1, 0, 0] }),
    ctx = { key: "", pkey: "", idx: {}, params: {}, seed: "" },
    { moves } = movesOf([back], frame, ctx, assert.fail),
    move = movePoint(frame, moves);
  const differs = Array.from({ length: width }, () => new Uint8Array(width));
  let seen = 0,
    wide = 0;
  for (let y = 0; y < width; y++)
    for (let x = 0; x < width; x++) {
      const [px, py] = move([(x + 0.5) / ZOOM, (y + 0.5) / ZOOM]),
        [i, j] = [Math.floor(px * ZOOM), Math.floor(py * ZOOM)];
      if (i < 0 || j < 0 || i >= width || j >= width) continue;
      seen++;
      for (let k = 0; k < 3; k++)
        if (Math.abs(to[y][4 * x + k] - from[j][4 * i + k]) > 32)
          differs[y][x] = 1;
    }
  for (let y = 1; y < width; y++)
    for (let x = 1; x < width; x++)
      if (
        differs[y][x] &&
        differs[y - 1][x] &&
        differs[y][x - 1] &&
        differs[y - 1][x - 1]
      )
        wide++;
  return wide / seen;
}
