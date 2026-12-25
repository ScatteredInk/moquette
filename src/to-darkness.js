// toDarkness: an image's bytes to the numbers a look's `darkness` relief reads. resvg decodes the image, as it does for
// toPng, so the same bytes give the same numbers in every engine.
//
// The sums on the pixels are + − × ÷ and Math.min, max, floor, ceil and round.

import { imageDataUrl, imageSize } from "./collection.js";
import { LEVELS, MOST_CELLS } from "./darkness.js";
import { load } from "./png.js";
import { optionsOf } from "./util.js";

const KEYS = ["across", "wasm"];
/** the cells along an image's shorter side: the default, and the fewest and most that may be asked for */
const ACROSS = 64,
  FEWEST = 8,
  MOST = 128;
/** the most pixels an image may have */
const MOST_PIXELS = 74e6;

/** the columns and rows for a number of cells along the shorter side, which is lowered until they aren't too many */
export function gridFor([w, h], across) {
  const longer = Math.max(w, h) / Math.min(w, h);
  let n = across,
    along = Math.round(n * longer);
  while (n > 1 && n * along > MOST_CELLS) {
    n--;
    along = Math.round(n * longer);
  }
  along = Math.min(along, MOST_CELLS);
  return w < h ? [n, along] : [along, n];
}

/** for each of `cells` equal lengths of a line of `pixels`, the pixels it covers and how much of each: [first, shares] */
const covers = (pixels, cells) =>
  Array.from({ length: cells }, (_, i) => {
    const from = (i * pixels) / cells,
      to = ((i + 1) * pixels) / cells,
      first = Math.floor(from),
      shares = [];
    for (let k = first; k < pixels && k < to; k++)
      shares.push(Math.min(to, k + 1) - Math.max(from, k));
    return [first, shares];
  });

/** the cells of an image, from its pixels as red, green, blue and alpha, the colours multiplied by the alpha */
export function cellsFrom(pixels, [w, h], columns, rows) {
  const across = covers(w, columns),
    down = covers(h, rows),
    area = (w / columns) * (h / rows);
  // the last rows of pixels summed: a cell may be thinner than a pixel, and two cells may share a row
  const summed = new Map();
  const rowOf = (y) => {
    if (!summed.has(y)) {
      for (const k of summed.keys()) if (k < y - 1) summed.delete(k);
      const dark = new Float64Array(w);
      for (let x = 0, i = y * w * 4; x < w; x++, i += 4)
        dark[x] =
          (1000 * pixels[i + 3] -
            (299 * pixels[i] + 587 * pixels[i + 1] + 114 * pixels[i + 2])) /
          255000;
      summed.set(
        y,
        across.map(([first, shares]) => {
          let sum = 0;
          for (let k = 0; k < shares.length; k++)
            sum += shares[k] * dark[first + k];
          return sum;
        }),
      );
    }
    return summed.get(y);
  };
  let cells = "";
  for (const [first, shares] of down) {
    const sums = new Float64Array(columns);
    shares.forEach((share, k) => {
      const row = rowOf(first + k);
      for (let i = 0; i < columns; i++) sums[i] += share * row[i];
    });
    for (const sum of sums)
      cells += LEVELS[Math.min(63, Math.max(0, Math.round((sum / area) * 63)))];
  }
  return cells;
}

/**
 * How dark an image is in each cell of a grid laid over it, as numbers to keep beside it in an item's `content`:
 * `{ src, darkness }`. A look's patterns then read them with `darkness`, `engrave` or `lift`, and drawing needs neither the
 * image nor a wait. Transparent parts count as white. The same bytes give the same numbers in Node, Bun, Deno and browsers.
 * The rasteriser (resvg, WebAssembly) is loaded on the first call, as toPng loads it.
 * @param {Uint8Array} image  the bytes of a PNG, JPEG or GIF
 * @param {import('./types.js').DarknessOptions} [opts]
 * @returns {Promise<import('./types.js').ImageDarkness>}
 * @throws {Error} (as a rejection) if `image` isn't the bytes of a PNG, JPEG or GIF whose size can be read, is a JPEG with an
 *   EXIF orientation other than 1, has more than 74 million pixels, can't be decoded or is wholly transparent; if `options` has an unknown key or
 *   an `across` that isn't a whole number from 8 to 128; or if the WebAssembly file can't be loaded, or isn't given as
 *   `wasm` in a browser
 */
export async function toDarkness(image, opts = {}) {
  if (!(image instanceof Uint8Array))
    throw new Error(
      `toDarkness takes an image's bytes, a Uint8Array; got ${image === null ? "null" : typeof image}`,
    );
  const { across = ACROSS, wasm } = optionsOf(opts, KEYS, "toDarkness");
  if (!(Number.isInteger(across) && across >= FEWEST && across <= MOST))
    throw new Error(
      `toDarkness's across must be a whole number from ${FEWEST} to ${MOST}; got ${JSON.stringify(across) ?? String(across)}`,
    );
  const size = sizeOf(image),
    [columns, rows] = gridFor(size, across);
  return measured(image, size, columns, rows, wasm);
}

/** an image's width and height in pixels, or a refusal */
function sizeOf(image) {
  const read = imageSize(image);
  const refuse = (why) => {
    throw new Error(`toDarkness can't measure the image: ${why}`);
  };
  if (read.why) refuse(read.why);
  const [w, h] = read.size;
  if (w * h > MOST_PIXELS)
    refuse(
      `it has ${Math.ceil((w * h) / 1e6)} million pixels, ${w} × ${h}, and the most is ${MOST_PIXELS / 1e6} million`,
    );
  return read.size;
}

/** Internal: an image measured at a number of columns and rows, as `moquette darkness` measures one again */
export async function measured(image, size, columns, rows, wasm) {
  const { Resvg } = await load(wasm, "toDarkness"),
    [w, h] = size;
  const undecoded = () => {
    throw new Error(
      "toDarkness can't measure the image: resvg draws nothing from it. Either it can't be decoded, as a JPEG in CMYK can't, or all of it is transparent",
    );
  };
  let svg, drawn, pixels;
  try {
    svg = new Resvg(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><image href="${imageDataUrl(image)}" width="${w}" height="${h}" preserveAspectRatio="none"/></svg>`,
      { font: { loadSystemFonts: false } },
    );
    drawn = svg.render();
    pixels = drawn.pixels;
  } catch {
    undecoded();
  } finally {
    drawn?.free();
    svg?.free();
  }
  // resvg says nothing of an image it can't decode, and draws none of it
  let shows = false;
  for (let i = 3; !shows && i < pixels.length; i += 4) shows = pixels[i] > 0;
  if (!shows) undecoded();
  return {
    size: [w, h],
    columns,
    cells: cellsFrom(pixels, size, columns, rows),
  };
}

/**
 * Internal: an image's numbers made again, for the command: those stored, when they are of an image this size with no cell
 * more than one step out, and otherwise new ones, `across` cells along the shorter side when it is given and else at the
 * counts stored. A stored drawing so never moves because another decoder is a step out
 * @param {Uint8Array} image
 * @param {{ size: number[], columns: number, cells: string } | null} stored
 * @param {number} [across]
 */
export async function measuredAgain(image, stored, across) {
  if (!stored) return toDarkness(image, { across });
  const size = sizeOf(image),
    rows = stored.cells.length / stored.columns,
    [columns, along] =
      across === undefined ? [stored.columns, rows] : gridFor(size, across);
  // the stored counts fit an image of these proportions, or it is another image
  const same =
    size[0] === stored.size[0] &&
    size[1] === stored.size[1] &&
    columns === stored.columns &&
    along === rows;
  const made =
    same || across !== undefined
      ? await measured(image, size, columns, along)
      : await toDarkness(image, {
          across: Math.min(MOST, Math.max(FEWEST, Math.min(columns, along))),
        });
  const near =
    same &&
    [...made.cells].every(
      (c, i) =>
        Math.abs(LEVELS.indexOf(c) - LEVELS.indexOf(stored.cells[i])) <= 1,
    );
  return near ? stored : made;
}
