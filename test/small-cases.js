// Bent drawings written small, beside the same written out in full, for the tests and the browsers to compare as pictures
// (perturb-size.test.js, scripts/browser-snapshot.mjs).
import { isOpen, PATTERN_SHAPES, patternNamed } from "../src/catalogue.js";
import {
  ground,
  layers,
  line,
  PATTERNS,
  perturb,
  repeat,
  shape,
} from "../src/index.js";
import { fit, paint, region } from "../src/patterns.js";
import { PERTURBATIONS } from "../src/perturbations.js";

export const SIZE = 240;
const NONE = ["copies", "sharing", "repeats", "hidden"];
const colours = {
  base: "#22356b",
  a: "#e9a23b",
  b: "#f3ecdc",
  c: "#d9452b",
  contrast: "#7fa7c9",
  ink: "#14161b",
};
/** a pattern drawn in a square; `leftOut` in the options names savings not to make */
export const drawn = (pattern, options = {}) =>
  paint(fit(pattern, SIZE, SIZE), region(0, 0, SIZE, SIZE), {
    seed: "s",
    id: "r",
    patterns: PATTERNS,
    shapes: PATTERN_SHAPES,
    budget: { n: 0 },
    ...options,
    colours: { ...colours, ...options.colours },
  });
/** a drawing as a file, on a ground no pattern here has the colour of; `crisp`, with no edge smoothed */
export const svgOf = (body, crisp) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}"${crisp ? ' shape-rendering="crispEdges"' : ""}><rect width="${SIZE}" height="${SIZE}" fill="#ff00ff"/>${body}</svg>`;

export const dots = layers(
  ground("base"),
  repeat({ across: 4 }, shape("circle", { size: 0.7, colour: "a" })),
);
export const held = repeat(
  { across: 4 },
  shape(
    "hexagon",
    {},
    layers(
      ground("a"),
      repeat({ across: 3 }, shape("circle", { size: 0.6, colour: "b" })),
    ),
  ),
);
const lined = repeat(
  { across: 4 },
  layers(
    { ...shape("circle", { size: 1.1, colour: "a" }), opacity: 0.5 },
    line(
      [
        [0, -0.5],
        [0, 0.5],
      ],
      { width: 0.05, colour: "c", dash: [0.1, 0.05] },
    ),
  ),
);
// discs under a lattice of squares that hide some of them wholly and some in part
const covered = layers(
  ground("base"),
  repeat({ across: 12 }, shape("circle", { size: 0.6, colour: "a" })),
  repeat({ across: 4 }, shape("square", { size: 0.8, colour: "b" })),
);

/**
 * Each drawing `whole`, written out in full, and `small`, less than `most` of its length. The edge of a shape drawn twice is
 * smoothed twice, so drawings that leave shapes out are compared `crisp`, with everything else saved in both
 * @returns {Array<{ name: string, whole: string, small: string, crisp: boolean, most: number }>}
 */
export const pairs = () =>
  [
    ["seigaiha, comb", "comb", PATTERNS.seigaiha, false, 0.2],
    ["carpet, wave", "wave", PATTERNS.carpet, false, 0.4],
    ["hankin-8, stir", "stir", PATTERNS["hankin-8"], false, 0.8],
    ["truchet, fisheye", "fisheye", patternNamed("truchet"), false, 1],
    // cells repeated from one that lies partly past the edge
    ["ring, comb", "comb", patternNamed("ring(triangle)"), false, 1],
    ["shippo, fisheye", "fisheye", PATTERNS.shippo, false, 0.8],
    ["clipped cells, comb", "comb", held, false, 0.95],
    ["faded and dashed cells, wave", "wave", lined, false, 0.4],
    [
      "a bend in a bend",
      "tine",
      layers(perturb("comb", {}, dots), held),
      false,
      1,
    ],
    ["hidden discs, stir", "stir", covered, true, 0.95],
    ["rosette-12, stir", "stir", PATTERNS["rosette-12"], true, 0.95],
    ["rosette-12, tilt", "tilt", PATTERNS["rosette-12"], true, 0.95],
  ].map(([name, by, pattern, crisp, most]) => {
    const bent = perturb(by, {}, pattern),
      leftOut = ["repeats", "hidden", ...(crisp ? [] : ["copies", "sharing"])];
    return {
      name,
      whole: drawn(bent, { leftOut }),
      small: drawn(bent),
      crisp,
      most,
    };
  });

/**
 * The squares of the picture that may change, written small, for all the library's patterns under each perturbation at its
 * defaults, and one stronger; the rest change none. In asanoha a corner of a line stands at SVG's mitre limit, and is a spike 3
 * units long in one and cut off in the other. In the others, tips drawn several times over are smoothed once
 */
const MAY_CHANGE = {
  "comb, asanoha": 73,
  "comb, rosette-12": 3,
  "comb, carpet": 2,
  "tine, rosette-12": 4,
  "tine, carpet": 1,
  "stir, rosette-12": 4,
  "stir, asanoha": 1,
  "stir, carpet": 4,
  "fisheye, rosette-12": 4,
  "tilt, rosette-12": 4,
  "a stronger comb, rosette-12": 48,
};
const names = Object.keys(PATTERNS).map((n) =>
  isOpen(n) ? `${n}(triangle)` : n,
);
const written = (name, pattern) => ({
  name,
  whole: () => drawn(pattern, { leftOut: NONE }),
  small: () => drawn(pattern),
  most: MAY_CHANGE[name] ?? 0,
});
/**
 * every pattern under every perturbation, in lists short enough for one test each: `whole` and `small` draw it, and at most
 * `most` squares change
 */
export const library = () => [
  ...Object.keys(PERTURBATIONS).flatMap((by) =>
    [0, 1, 2, 3, 4, 5].map((part) => ({
      what: `${by}, part ${part + 1}`,
      pictures: names
        .filter((_, i) => i % 6 === part)
        .map((n) => written(`${by}, ${n}`, perturb(by, {}, patternNamed(n)))),
    })),
  ),
  {
    what: "a stronger comb",
    pictures: [
      written(
        "a stronger comb, rosette-12",
        perturb("comb", { strength: 0.5 }, PATTERNS["rosette-12"]),
      ),
    ],
  },
];

/**
 * How many squares, `across` pixels each way, change by more than 32 all over: by default a change wider than the smoothing
 * of an edge
 * @param {ArrayLike<number>} p  RGBA, row after row, `width` pixels each
 * @param {ArrayLike<number>} q
 * @param {number} width
 * @param {number} [across]
 */
export function changed(p, q, width, across = 2) {
  let wide = 0;
  // by pixel of a row, how far the changed square that ends there reaches, in the row above and in this one
  let above = new Uint32Array(width + 1);
  for (let y = 0; y < p.length / 4 / width; y++) {
    const row = new Uint32Array(width + 1);
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x);
      if (![0, 1, 2].some((c) => Math.abs(p[i + c] - q[i + c]) > 32)) continue;
      row[x + 1] = 1 + Math.min(row[x], above[x], above[x + 1]);
      if (row[x + 1] >= across) wide++;
    }
    above = row;
  }
  return wide;
}
