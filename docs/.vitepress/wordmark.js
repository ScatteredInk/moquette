// The MOQUETTE wordmark, drawn by the library: each letter is built from the library's shapes on a 5-row grid, and filled
// with the pattern of a composed design, so neighbouring letters always differ in colour and pattern.
import { createGenerator, PATTERNS } from "../../src/index.js";
import { paint, region, patternNamed } from "../../src/unstable.js";
import { PATTERN_SHAPES } from "../../src/catalogue.js";
import {
  pathData,
  shapeCommands,
  mul,
  translate,
  rotate,
  scale,
} from "../../src/geometry.js";

// '#' square; quarter circles by the rounded corner (a top-left, b top-right, c bottom-right, d bottom-left);
// half-square triangles by the filled corner (p top-left, q top-right, r bottom-right, s bottom-left); v a triangle pointing down
const QUARTER = { a: 180, b: 270, c: 0, d: 90 },
  HALF = { p: 0, q: 90, r: 180, s: 270 };
const GLYPHS = {
  M: ["##.##", "#qvp#", "#...#", "#...#", "#...#"],
  O: ["a##b", "#..#", "#..#", "#..#", "d##c"],
  Q: ["a##b.", "#..#.", "#..#.", "#..#.", "d####"],
  U: ["#..#", "#..#", "#..#", "#..#", "d##c"],
  E: ["###", "#..", "##.", "#..", "###"],
  T: ["###", ".#.", ".#.", ".#.", ".#."],
  N: ["#s..#", "##s.#", "#q#s#", "#.q##", "#..q#"],
  J: ["...#", "...#", "...#", "#..#", "d##c"],
  Y: ["#...#", "#...#", "d###c", "..#..", "..#.."],
  "!": ["#", "#", "#", ".", "#"],
};

const PALETTE = {
  colours: {
    red: "#d7261e",
    blue: "#1f4e9c",
    yellow: "#f5c518",
    black: "#161616",
    teal: "#0fa3a3",
    pink: "#ff8fb1",
    orange: "#ff9f1c",
  },
};
const ROLES = {
  base: {},
  a: { against: { base: 1.5 } },
  b: { against: { base: 1.5 } },
  c: { against: { base: 1.5 } },
  ink: "#161616",
};
const LETTER_PATTERNS = [
  "stripes",
  "dots",
  "checker",
  "zigzag",
  "seigaiha",
  "herringbone",
  "truchet",
  "scales",
  "bands",
  "star-and-cross",
];

function glyphPath(rows, x0, u) {
  let d = "";
  rows.forEach((row, j) => {
    [...row].forEach((ch, i) => {
      if (ch === ".") return;
      const [kind, rot] =
        ch === "#"
          ? ["square", 0]
          : ch === "v"
            ? ["triangle", 180]
            : ch in HALF
              ? ["half", HALF[ch]]
              : ["quarter", QUARTER[ch]];
      d += pathData(
        shapeCommands(kind),
        mul(
          translate(x0 + (i + 0.5) * u, (j + 0.5) * u),
          mul(rotate(rot), scale(u * 1.002)),
        ),
      );
    });
  });
  return d;
}

/** one letter as a solid <path> in `fill`, `u` the side of a grid cell, its top left at (x, y) */
export const letterPath = (ch, x, y, u, fill) =>
  `<path transform="translate(${x} ${y})" d="${glyphPath(GLYPHS[ch], 0, u)}" fill="${fill}"/>`;

// the letters of MOQUETTE, as stored designs: base, then a, b and c, pattern and seed for each letter in turn
const LETTERS = [
  ["teal", ["red", "black", "yellow"], "truchet", 197575],
  ["red", ["blue", "pink", "orange"], "checker", 612020],
  ["pink", ["black", "yellow", "teal"], "zigzag", 734077],
  ["black", ["red", "blue", "orange"], "scales", 526419],
  ["yellow", ["teal", "pink", "red"], "star-and-cross", 921637],
  ["black", ["blue", "orange", "yellow"], "seigaiha", 299757],
  ["yellow", ["red", "teal", "pink"], "bands", 286821],
  ["pink", ["black", "blue", "orange"], "dots", 341612],
];

// the letters of ENJOY!, as stored designs for the home page's dark ending: no black, and patterns without visible rows on the N
const ENJOY = [
  ["yellow", ["red", "pink", "blue"], "dots", 104729],
  ["pink", ["blue", "teal", "orange"], "stripes", 220483],
  ["yellow", ["red", "pink", "blue"], "checker", 318547],
  ["orange", ["blue", "pink", "yellow"], "seigaiha", 417101],
  ["red", ["yellow", "teal", "pink"], "bands", 512927],
  ["orange", ["yellow", "blue", "pink"], "truchet", 609809],
];
// the M alone, for the favicon
const PINNED = { MOQUETTE: LETTERS, "ENJOY!": ENJOY, M: LETTERS.slice(0, 1) };

/** the wordmark as an SVG string; `id` keeps two copies on one page apart */
export function wordmark({
  word = "MOQUETTE",
  u = 24,
  gap = 1,
  seed = "moquette",
  id = "wm",
} = {}) {
  const gen = createGenerator({
    palette: PALETTE,
    roles: ROLES,
    patterns: LETTER_PATTERNS,
    layouts: { letter: { type: "fill", slot: "letter" } },
  });
  const L =
    seed === word.toLowerCase().replace(/[^a-z]/g, "")
      ? PINNED[word]
      : undefined;
  const letter = (i) =>
    L
      ? {
          design: {
            colours: {
              base: L[i][0],
              a: L[i][1][0],
              b: L[i][1][1],
              c: L[i][1][2],
            },
            patterns: { letter: L[i][2] },
            seed: L[i][3],
          },
        }
      : {};
  const designs = gen
    .compose(
      [...word].map((ch, i) => ({ id: `${seed}-${i}-${ch}`, ...letter(i) })),
    )
    .collection.map((item) => item.design);
  let x = 0,
    body = "";
  [...word].forEach((ch, i) => {
    const rows = GLYPHS[ch],
      w = rows[0].length * u,
      h = rows.length * u,
      design = designs[i];
    const own = gen.colours(design),
      colours = { ...own, contrast: own.a };
    body += paint(patternNamed(design.patterns.letter), region(x, 0, w, h), {
      colours,
      seed: String(design.seed),
      id: `${id}-${i}`,
      clip: glyphPath(rows, x, u),
      patterns: PATTERNS,
      shapes: PATTERN_SHAPES,
    });
    x += w + gap * u;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x - gap * u} ${5 * u}" role="img" aria-label="${word.toLowerCase()}">${body}</svg>`;
}

/** a short patterned strip in the wordmark's palette, for underlining the home page's tabs */
export function strip(
  pattern,
  { id = "strip", w = 240, h = 10, seed = "tab" } = {},
) {
  const gen = createGenerator({
    palette: PALETTE,
    roles: ROLES,
    patterns: [pattern],
    layouts: { strip: { type: "fill", slot: "strip" } },
    sizes: { strip: [w, h] },
  });
  const [item] = gen.compose([{ id: seed }]).collection;
  const design = { ...item.design, patterns: { strip: pattern } };
  return gen
    .draw({ ...item, design }, "strip", { id })
    .svg.replace(/ width="\d+" height="\d+"/, ' preserveAspectRatio="none"');
}
