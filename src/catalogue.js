// The built-in patterns, by name, written as plain data with the grammar's constructors.
// Colour slots: base, a, b, c (accents), ink. An open pattern uses the shape '$motif', which the generator's motifs fill: "tiles(triangle)".

import { cycle, cycleBy, pick, range, step, chance, once } from "./values.js";
import { hankin, checkShape } from "./geometry.js";
import { own, deepFreeze } from "./util.js";
import {
  ground,
  shape,
  line,
  layers,
  repeat,
  row,
  concentric,
  rays,
  skew,
  subdivide,
  ref,
} from "./patterns.js";

const ring4 = cycle("a", "b", "c", "base");
const $ = "$motif";

/** shapes the built-in patterns need beyond the built-in set */
export const PATTERN_SHAPES = {
  // where two circles of a shippō lattice overlap: two arcs of radius √2/2 between the cell's corners
  lens: checkShape("lens", [
    ["M", 0, -0.5],
    ["A", 0.7071, 0, 1, 0, 0.5],
    ["A", 0.7071, 0, 1, 0, -0.5],
    ["Z"],
  ]),
};

const triangleEdge = (a) =>
  [
    [0, -a],
    [a * Math.sin((2 * Math.PI) / 3), -a * Math.cos((2 * Math.PI) / 3)],
  ].map((p) => p.map((x) => Math.round(x * 1e6) / 1e6));

/**
 * The built-in patterns, by name. Read-only.
 * @type {Readonly<Record<string, import('./types.js').PatternNode>>}
 */
export const PATTERNS = deepFreeze({
  /* starter set */
  bands: row(
    { of: "along", size: range(0.08, 0.34), overlap: true },
    ground(ring4),
  ),
  disc: layers(
    ground(once(pick("base", "b"))),
    concentric(
      {
        at: [once(range(0, 1)), once(range(0.3, 0.7))],
        from: once(range(0.55, 1)),
        ratio: 0.45,
        count: 2,
      },
      shape("circle", {
        colour: cycleBy("copy", "a", "c"),
        when: cycleBy("copy", true, once(chance(0.6))),
      }),
    ),
  ),
  target: concentric(
    {
      at: [once(pick(0.5, range(0, 1))), once(range(0.2, 0.8))],
      from: "cover",
      step: range(0.12, 0.24),
    },
    shape("circle", { colour: ring4 }),
  ),
  zigzag: layers(
    ground("b"),
    repeat(
      {
        lattice: "rect",
        across: once(pick(2, 3, 4)),
        aspect: once(range(0.6, 1.3)),
      },
      shape("triangle", { stretch: true, colour: cycleBy("row", "c", "a") }),
    ),
  ),
  checker: layers(
    ground("base"),
    repeat(
      { lattice: "square", across: once(pick(2, 3, 4)) },
      shape("square", { colour: cycleBy("checker", null, "a") }),
    ),
  ),
  sunrise: layers(
    ground("c"),
    concentric(
      { at: [0.5, 1], from: "cover", step: range(0.14, 0.24) },
      shape("circle", { colour: ring4 }),
    ),
  ),
  stripes: layers(
    ground("b"),
    skew(
      once(pick(45, -45)),
      row({ size: once(range(0.16, 0.36)) }, ground(cycle(null, "a"))),
    ),
  ),
  quarters: layers(
    ground("base"),
    repeat(
      { lattice: "square", across: once(pick(1, 2, 3)) },
      shape("quarter", {
        rotate: pick(0, 90, 180, 270),
        colour: pick("a", "b"),
      }),
    ),
  ),
  dots: layers(
    ground("b"),
    repeat(
      { lattice: "square", across: once(pick(2, 3)) },
      shape("circle", { size: 0.64, colour: "a" }),
    ),
  ),
  split: layers(
    ground("a"),
    shape("half", { stretch: true, rotate: once(pick(0, 180)), colour: "b" }),
    shape("circle", {
      at: [once(range(0.3, 0.7)), once(range(0.3, 0.7))],
      size: 0.44,
      colour: "c",
    }),
  ),
  burst: layers(
    ground("b"),
    rays({
      at: [once(pick(0, 0.5, 1), "bx"), once(range(0.6, 1), "by")],
      count: once(pick(12, 16, 20)),
      from: once(range(0, 20)),
      colour: cycle("a", null),
    }),
    shape("circle", {
      at: [once(pick(0, 0.5, 1), "bx"), once(range(0.6, 1), "by")],
      size: 0.5,
      colour: "c",
    }),
  ),
  truchet: layers(
    ground("b"),
    repeat(
      { lattice: "square", across: once(pick(3, 4)) },
      shape("arc", { rotate: pick(0, 90), colour: "a" }),
    ),
  ),
  herringbone: layers(
    ground("base"),
    repeat(
      { lattice: "square", across: once(pick(3, 4)) },
      shape("band", {
        rotate: cycleBy("checker", 0, 90),
        colour: cycleBy("row", "a", "c"),
      }),
    ),
  ),
  // fish scales: circles a cell wide, each row drawn over the lower half of the row above
  scales: layers(
    ground("a"),
    repeat(
      { lattice: "brick", across: once(pick(3, 4)), aspect: 0.5, bleed: 2 },
      shape("circle", {
        at: [0.5, 1],
        size: 2,
        colour: cycleBy("row", "b", "c", "base"),
      }),
    ),
  ),
  progression: layers(
    ground("a"),
    row(
      { of: "along", size: step(0.04, 0.03), overlap: true },
      ground(cycle("b", "c")),
    ),
  ),

  /* open patterns: the generator's motifs fill $motif */
  tiles: layers(
    ground("base"),
    repeat(
      { lattice: "square", across: once(pick(2, 3, 4)) },
      shape($, { rotate: pick(0, 90, 180, 270), colour: pick("a", "b", null) }),
    ),
  ),
  scatter: layers(
    ground("b"),
    repeat(
      { lattice: "brick", across: once(pick(3, 4)) },
      shape($, {
        size: range(0.3, 0.8),
        rotate: pick(0, 90, 180, 270),
        colour: pick("a", "c"),
      }),
    ),
  ),
  brick: layers(
    ground("c"),
    repeat(
      { lattice: "brick", across: once(pick(2, 3)), aspect: 0.5 },
      shape($, { stretch: true, colour: cycleBy("row", "a", "base") }),
    ),
  ),
  steps: layers(
    ground("base"),
    repeat(
      { lattice: "square", across: once(pick(3, 4)) },
      shape($, {
        size: cycle(0.3, 0.5, 0.7, 0.9),
        colour: cycleBy("row", "a", "b", "c"),
      }),
    ),
  ),
  mirrored: layers(
    ground("a"),
    repeat(
      { lattice: "square", across: once(pick(2, 3)) },
      shape($, {
        mirror: cycleBy("row", null, "y"),
        colour: cycle("b", "base"),
      }),
    ),
  ),
  // centred: the turn from copy to copy is what varies it (off-centre rings are `target`'s job)
  nested: layers(
    ground("b"),
    concentric(
      { at: [0.5, 0.5], from: "cover", ratio: 0.72 },
      shape($, { rotate: step(0, 15, "copy"), colour: ring4 }),
    ),
  ),
  // one ring per lattice cell: the symmetric shapes and the centre circle travel together
  ring: layers(
    ground("c"),
    repeat(
      { lattice: "square", across: 1 },
      layers(
        repeat(
          {
            lattice: "square",
            across: 1,
            symmetry: once(pick("c6", "c8", "c10")),
          },
          shape($, { at: [0.5, 0.2], size: 0.22, colour: "a" }),
        ),
        shape("circle", { size: 0.3, colour: "base" }),
      ),
    ),
  ),

  /* geometric traditions */
  // 8-point stars {8/2} with every tip on the cell's inscribed circle: the diagonal tips (90°) sit in the crosses' inner corners,
  // so the crosses are simply the ground showing between the stars
  "star-and-cross": layers(
    ground("b"),
    repeat(
      { lattice: "square", across: 3 },
      layers(
        shape("star(8,2)", { colour: "a" }),
        shape("star(8,2)", { colour: "ink", strokeWidth: 0.02 }),
        shape("star(8,2)", { colour: "c", size: 0.42 }),
      ),
    ),
  ),
  "hankin-8": layers(
    ground("base"),
    repeat(
      { group: "p4m", across: 3 },
      line(hankin(4, 67.5), { width: 0.07, colour: "a", cap: "square" }),
    ),
  ),
  "hankin-6": layers(
    ground("a"),
    repeat(
      { group: "p6m", across: 3 },
      line(hankin(6, 60), { width: 0.06, colour: "b", cap: "square" }),
    ),
  ),
  "rosette-12": layers(
    ground("base"),
    repeat(
      { lattice: "hex", across: 3 },
      layers(
        shape("star(12,5)", { colour: "a" }),
        shape("star(12,5)", { colour: "ink", strokeWidth: 0.02 }),
        shape("polygon(12)", { size: 0.42, colour: "c" }),
      ),
    ),
    repeat(
      { lattice: "hex", across: 3, symmetry: "c6" },
      shape("star(6,2)", { at: [0.5, 0], size: 0.3, colour: "b" }),
    ),
  ),
  seigaiha: layers(
    ground("base"),
    repeat(
      { lattice: "brick", across: 3, aspect: 0.25, bleed: 4 },
      concentric(
        { at: [0.5, 1], from: 2, step: 0.45, count: 4 },
        shape("circle", { colour: cycleBy("copy", "b", "base", "a", "base") }),
      ),
    ),
  ),
  asanoha: layers(
    ground("base"),
    repeat(
      { lattice: "tri", across: 3, symmetry: "c3" },
      layers(
        line(
          [
            [0, 0],
            [0, -0.667],
          ],
          { width: 0.035, colour: "b" },
        ),
        line(triangleEdge(0.667), { width: 0.035, colour: "b" }),
      ),
    ),
  ),
  shippo: layers(
    ground("base"),
    repeat(
      { lattice: "square", across: 3 },
      layers(
        shape("lens", { at: [0, 0.5], colour: "a" }),
        shape("lens", { at: [0.5, 0], rotate: 90, colour: "c" }),
        shape("circle", { size: 1.414, strokeWidth: 0.03, colour: "b" }),
      ),
    ),
  ),
  mondrian: subdivide(
    {
      depth: 5,
      min: 2,
      ratio: range(0.28, 0.72),
      stop: chance(0.4),
      rule: 0.03,
    },
    ground(pick("b", "b", "b", "a", "c", "base")),
  ),
  // one ground beneath, so the recursion's cells don't meet at fractional coordinates and show seams
  carpet: layers(
    ground("b"),
    repeat(
      { lattice: "square", across: 3 },
      layers(
        ref("carpet", {
          depth: 3,
          when: cycle(true, cycleBy("row", true, false, true), true),
        }),
        ground(cycle(null, cycleBy("row", null, "a", null), null)),
      ),
    ),
  ),
});

const usesSlot = (node) => JSON.stringify(node).includes('"$motif"');

/** replace the shape slot throughout a pattern */
function fillSlot(node, kind) {
  if (Array.isArray(node)) return node.map((n) => fillSlot(n, kind));
  if (node && typeof node === "object")
    return Object.fromEntries(
      Object.entries(node).map(([k, v]) => [
        k,
        v === $ ? kind : fillSlot(v, kind),
      ]),
    );
  return node;
}

/**
 * Look a pattern up by the name a design stores: "dots", or "tiles(triangle)" for an open pattern.
 * patterns: the generator's patterns by name (built-in plus its own); motifs: shape names allowed to fill the motif (optional).
 */
export function patternNamed(name, patterns = PATTERNS, motifs) {
  if (typeof name !== "string")
    throw new Error(`${JSON.stringify(name)} is not a pattern name`);
  // the pattern's name runs up to the first bracket; the motif is everything inside the outer brackets, e.g. "tiles(star(8,3))"
  const at = name.indexOf("("),
    m =
      at > 0 && name.endsWith(")")
        ? [name, name.slice(0, at), name.slice(at + 1, -1)]
        : null;
  const base = m ? m[1] : name,
    pattern = own(patterns, base);
  if (!pattern) throw new Error(`"${base}" is not a pattern here`);
  const open = usesSlot(pattern);
  if (open && !m)
    throw new Error(`"${base}" needs a motif, like "${base}(circle)"`);
  if (!open && m) throw new Error(`"${base}" doesn't take a motif`);
  if (!m) return pattern;
  if (motifs && !motifs.includes(m[2]))
    throw new Error(`"${m[2]}" is not one of this generator's motifs`);
  return fillSlot(pattern, m[2]);
}
export const isOpen = (name, patterns = PATTERNS) =>
  !!own(patterns, name) && usesSlot(patterns[name]);
