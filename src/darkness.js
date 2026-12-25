// An image's darkness: how dark it is in each cell of a coarse grid laid over it, measured once (to-darkness.js) and kept
// beside the image on the item, `{ size, columns, cells }`. Here the numbers are checked, and read as a relief: a number at
// each point of a region that the image covers.
//
// Its sums are + − × ÷ and Math.min, max, floor and round, which every engine rounds alike.

/** the characters of a cell, for 0, white, to 63, black */
export const LEVELS =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
/** the most cells an image may have */
export const MOST_CELLS = 32768;
const VALUE = new Map([...LEVELS].map((c, i) => [c, i]));
const KEYS = ["size", "columns", "cells"];

const isObject = (x) =>
  x !== null && typeof x === "object" && !Array.isArray(x);
const isCount = (n) => Number.isInteger(n) && n > 0;
const shown = (x) => JSON.stringify(x) ?? String(x);

/**
 * Why an image's `darkness` can't be read, or null if it can: what follows the image's name in an error
 * @param {unknown} darkness
 * @returns {string | null}
 */
export function darknessProblem(darkness) {
  if (!isObject(darkness))
    return `has darkness ${shown(darkness)}; it is { size, columns, cells }, as toDarkness gives it`;
  for (const k of Object.keys(darkness))
    if (!KEYS.includes(k))
      return `has darkness with the key ${JSON.stringify(k)}; it is { size, columns, cells }`;
  const { size, columns, cells } = darkness;
  if (!Array.isArray(size) || size.length !== 2 || !size.every(isCount))
    return `has darkness.size ${shown(size)}; it is [width, height], the image's size in pixels, whole numbers above 0`;
  if (!isCount(columns))
    return `has darkness.columns ${shown(columns)}; it is a whole number above 0`;
  if (typeof cells !== "string")
    return `has darkness.cells ${shown(cells)}; it is a string, a character for each cell`;
  if (!cells.length || cells.length % columns !== 0)
    return `has darkness.cells of ${cells.length} characters, which isn't a whole number of rows of ${columns}`;
  if (cells.length > MOST_CELLS)
    return `has darkness.cells of ${cells.length} characters; the most is ${MOST_CELLS}`;
  for (let i = 0; i < cells.length; i++)
    if (!VALUE.has(cells[i]))
      return `has the character ${JSON.stringify(cells[i])} at place ${i} of darkness.cells; a cell is one of 0-9, A-Z, a-z, - and _`;
  return null;
}

/** the cells as numbers from 0 to 63 */
export const cellsOf = ({ cells }) =>
  Float64Array.from(cells, (c) => VALUE.get(c));

/**
 * Where an image covers a region, `[x, y, width, height]`: as large as its part `show` fits in it, but no smaller than
 * covers it, the part's centre at the region's, moved only as far as the image needs to keep covering
 */
function covering({ x, y, w, h }, [W, H], show) {
  const [px, py, pw, ph] = show ?? [0, 0, 1, 1],
    scale = Math.max(Math.min(w / (pw * W), h / (ph * H)), w / W, h / H),
    iw = scale * W,
    ih = scale * H,
    left = x + w / 2 - (px + pw / 2) * iw,
    top = y + h / 2 - (py + ph / 2) * ih;
  return [
    Math.min(x, Math.max(x + w - iw, left)),
    Math.min(y, Math.max(y + h - ih, top)),
    iw,
    ih,
  ];
}

/** each cell averaged with those beside it, 1-2-1, along a row and then along a column; an edge cell is beside itself */
function blurred(cells, columns, rows, passes) {
  let from = cells,
    to = new Float64Array(cells.length);
  const along = (count, step, lines, apart) => {
    for (let line = 0; line < lines; line++) {
      const start = line * apart;
      for (let i = 0; i < count; i++) {
        const at = start + i * step,
          before = i > 0 ? at - step : at,
          after = i < count - 1 ? at + step : at;
        to[at] = (from[before] + 2 * from[at] + from[after]) / 4;
      }
    }
    [from, to] = [to, from];
  };
  for (let n = 0; n < passes; n++) {
    along(columns, 1, rows, columns);
    along(rows, columns, columns, 1);
  }
  return from;
}

/**
 * The middle of the lowest surface above the cells and the highest below them in which cells side by side differ by no more
 * than `most`
 */
function eased(cells, columns, rows, most) {
  const above = Float64Array.from(cells),
    below = Float64Array.from(cells);
  // the least there can be at a cell is what a neighbour has less `most`; two sweeps carry it everywhere
  const settle = (at, beside) => {
    above[at] = Math.max(above[at], above[beside] - most);
    below[at] = Math.min(below[at], below[beside] + most);
  };
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const at = j * columns + i;
      if (i > 0) settle(at, at - 1);
      if (j > 0) settle(at, at - columns);
    }
  for (let j = rows - 1; j >= 0; j--)
    for (let i = columns - 1; i >= 0; i--) {
      const at = j * columns + i;
      if (i < columns - 1) settle(at, at + 1);
      if (j < rows - 1) settle(at, at + columns);
    }
  return above.map((n, i) => (n + below[i]) / 2);
}

/** the share of the cells that is taken as white, and as black, when a look doesn't say */
const SHARE = 0.05;

/**
 * An image's darkness as a relief over a region: 0 where it is white and 1 where it is black.
 * @param {{ size: [number, number], columns: number, cells: string }} darkness
 * @param {number[] | null} show  the part of the image the item names
 * @param {{ x: number, y: number, w: number, h: number, side: number }} region  a box, and the length that the options'
 *   lengths are shares of
 * @param {{ blur?: number, levels?: number | [number, number], contrast?: number, invert?: boolean, steepest?: number }} options
 * @param {(work: number) => void} count  is told of work done on the cells
 * @returns {{ at: (x: number, y: number) => number, cell: number }}  the relief at a point, and a cell's shorter side
 */
export function darknessOver(
  darkness,
  show,
  region,
  { blur = 0, levels = SHARE, contrast = 1, invert = false, steepest },
  count = () => {},
) {
  const { columns, size } = darkness,
    rows = darkness.cells.length / columns,
    [left, top, w, h] = covering(region, size, show),
    [across, down] = [w / columns, h / rows],
    cell = Math.min(across, down),
    spread = (blur * region.side) / cell,
    passes = Math.max(0, Math.round(2 * (spread * spread - 1 / 4)));
  count(passes * darkness.cells.length);
  let cells = blurred(
    cellsOf(darkness).map((n) => n / 63),
    columns,
    rows,
    passes,
  );

  let white, black;
  if (Array.isArray(levels)) [white, black] = levels;
  else {
    const inside = (from, step, n, start, long) => {
      const middle = from + (n + 1 / 2) * step;
      return middle >= start && middle <= start + long;
    };
    const seen = cells.filter(
      (_, i) =>
        inside(left, across, i % columns, region.x, region.w) &&
        inside(top, down, Math.floor(i / columns), region.y, region.h),
    );
    const sorted = (seen.length ? seen : cells.slice()).sort(),
      off = Math.floor(levels * sorted.length);
    [white, black] = [sorted[off], sorted[sorted.length - 1 - off]];
  }
  const range = black - white;
  cells = cells.map((n) => {
    // an image of one darkness has neither white nor black
    const t = range > 0 ? Math.min(1, Math.max(0, (n - white) / range)) : 1 / 2,
      toned = t + contrast * (t * t * (3 - 2 * t) - t);
    return invert ? 1 - toned : toned;
  });
  if (steepest !== undefined)
    cells = eased(cells, columns, rows, (steepest * cell) / region.side);

  // between cells, a quadratic B-spline over the three nearest each way
  const near = (i, most) => Math.min(most, Math.max(0, i));
  const at = (x, y) => {
    const u = (x - left) / across - 1 / 2,
      v = (y - top) / down - 1 / 2,
      i = Math.floor(u + 1 / 2),
      j = Math.floor(v + 1 / 2),
      [p, q] = [u - i, v - j],
      [a, b] = [1 / 2 - p, 1 / 2 + p],
      [i0, i1, i2] = [
        near(i - 1, columns - 1),
        near(i, columns - 1),
        near(i + 1, columns - 1),
      ];
    const row = (k) => {
      const start = near(k, rows - 1) * columns;
      return (
        (a * a * cells[start + i0]) / 2 +
        (3 / 4 - p * p) * cells[start + i1] +
        (b * b * cells[start + i2]) / 2
      );
    };
    const [c, d] = [1 / 2 - q, 1 / 2 + q];
    return (
      (c * c * row(j - 1)) / 2 +
      (3 / 4 - q * q) * row(j) +
      (d * d * row(j + 1)) / 2
    );
  };
  return { at, cell };
}
