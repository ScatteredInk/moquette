// The bent drawings the tests pin, drawn by the library given: test/perturb-render.js gives Node's, and
// scripts/browser-snapshot.mjs bundles this file and draws them in each browser. It uses nothing but JavaScript itself.

export const NAMES = ["tine", "comb", "wave", "stir", "fisheye", "tilt"];
const SIZES = [
  [160, 160],
  [50, 160],
  [480, 20],
];
const COLOURS = {
  base: "#1d2a6b",
  a: "#ff9f1c",
  b: "#f2ee6a",
  c: "#e0368a",
  under: "#8fd3c8",
};

/** draws a pattern in a fill at a size, whatever item it is for; `node` adds options to the fill */
export function bend(lib, pattern, [w, h], node = {}, extra = {}) {
  const gen = lib.createGenerator({
    palette: { colours: COLOURS },
    roles: Object.fromEntries(
      Object.keys(COLOURS).map((name) => [name, { from: [name] }]),
    ),
    patterns: { drawn: pattern, checker: true, seigaiha: true },
    layouts: {
      one: lib.over(
        lib.solid("under"),
        lib.fill({ pattern: "drawn", ...node }),
      ),
    },
    sizes: { one: [w, h] },
    fixed: {
      one: {
        colours: Object.fromEntries(Object.keys(COLOURS).map((n) => [n, n])),
        patterns: {},
        seed: 7,
      },
    },
    ...extra,
  });
  return gen.draw({ id: "x" }, "one", { id: "x" }).svg;
}

/** a sheet of discs, bars and a lattice, with a cutout over them that overprints as `overprint` says */
export const printed = (lib, overprint) =>
  lib.layers(
    lib.ground("base"),
    lib.repeat({ lattice: "row", size: 0.2 }, lib.ground(lib.cycle("b", null))),
    lib.cutout(
      { shape: "circle", at: [0.5, 0.5], size: 0.7, colour: "a", overprint },
      undefined,
    ),
    lib.shape("star(8,3)", { at: [0.8, 0.8], size: 0.3, colour: "c" }),
    lib.cutout(
      { shape: "square", at: [0.3, 0.3], size: 0.4, colour: "c", overprint },
      undefined,
    ),
  );

/** patterns that cover their region, each by a node that goes on past the edges of one that is bent */
export function covering(lib) {
  const { cycle, cycleBy, ground, layers, pick, range, repeat, row, shape } =
    lib;
  const square = (options) =>
    lib.cutout(
      { shape: "square", at: [0.5, 0.5], size: [1, 1], ...options },
      undefined,
    );
  const spots = layers(
    ground("base"),
    repeat(
      { across: 3 },
      shape("circle", { size: range(0.4, 0.9), colour: pick("a", "b") }),
    ),
  );
  const stripes = row({ size: 0.2 }, ground(cycle("a", "b", "c")));
  return {
    ground: ground("a"),
    lattice: repeat(
      { lattice: "brick", across: 3 },
      ground(pick("a", "b", "c")),
    ),
    row: row({ size: range(0.1, 0.3) }, layers(ground(pick("a", "b")), spots)),
    "row that steps down": row(
      { size: lib.step(0.4, -0.09) },
      ground(cycle("a", "c")),
    ),
    blocks: lib.subdivide(
      { depth: 3, ratio: range(0.3, 0.7), rule: 0.03, ruleColour: "b" },
      layers(ground(pick("a", "c")), { ...spots, when: lib.chance(0.5) }),
    ),
    turn: lib.turn(25, stripes),
    skew: lib.skew(-30, stripes),
    rings: lib.concentric(
      { at: [0.3, 0.6], from: "cover", step: 0.15 },
      shape("circle", { colour: cycleBy("copy", "a", "b", "c") }),
    ),
    rays: lib.rays({ count: 7, at: [0.4, 0.6] }, stripes),
    "a covering ink": layers(
      ground("b"),
      square({ colour: "a", overprint: "all" }),
    ),
    "layout nodes": lib.subdivide(
      { depth: 2 },
      layers(lib.over(lib.solid("c"), lib.fill({ pattern: "checker" }))),
    ),
    "a bend in blocks": lib.subdivide(
      { depth: 2, rule: 0.03, ruleColour: "b" },
      lib.perturb("wave", {}, spots),
    ),
  };
}

/** what each case draws: its name, and the drawings */
export function perturbed(lib) {
  const { perturb, layers, ground, repeat, shape, line, cycle, range } = lib;
  const dots = layers(
    ground("base"),
    repeat({ across: 4 }, shape("circle", { size: 0.7, colour: "a" })),
  );
  const { checker, seigaiha, asanoha } = lib.PATTERNS;
  const out = {};
  for (const name of NAMES) {
    out[`${name} checker`] = SIZES.map((size) =>
      bend(lib, perturb(name, {}, checker), size),
    );
    out[`${name} asanoha`] = SIZES.slice(0, 2).map((size) =>
      bend(lib, perturb(name, {}, asanoha), size),
    );
  }
  const one = (pattern, node) => [bend(lib, pattern, SIZES[0], node)];
  out["in a lattice's cells"] = one(
    layers(
      ground("b"),
      repeat(
        { across: 3 },
        perturb(
          "stir",
          {},
          layers(
            dots,
            line(
              [
                [-0.5, 0],
                [0.5, 0],
              ],
              { width: 0.1, colour: "c" },
            ),
          ),
        ),
      ),
    ),
  );
  out["in a hexagon"] = one(
    repeat(
      { lattice: "hex", across: 2 },
      shape("hexagon", {}, perturb("fisheye", {}, dots)),
    ),
  );
  out["in blocks"] = one(
    lib.subdivide(
      { depth: 3, rule: 0.02, ruleColour: "c" },
      perturb("comb", { strength: cycle(0.1, -0.2) }, dots),
    ),
  );
  out.nested = one(
    perturb(
      "comb",
      { alternate: true, along: 0 },
      perturb("stir", { at: [range(0.3, 0.7), 0.4] }, seigaiha),
    ),
  );
  out.faded = one(perturb("wave", {}, { ...dots, opacity: 0.5 }));
  for (const overprint of ["inks", "all"]) {
    out[`a fill that overprints ${overprint}`] = one(
      perturb("comb", {}, dots),
      { overprint },
    );
    out[`a cutout that overprints ${overprint}`] = one(
      perturb("stir", {}, printed(lib, overprint)),
    );
  }
  for (const [name, pattern] of Object.entries(covering(lib)))
    out[`edges, ${name}`] = ["comb", "stir", "tilt"].map((move) =>
      bend(lib, perturb(move, {}, pattern), SIZES[0]),
    );
  out["edges, flat colours"] = ["comb", "stir"].map((move) =>
    bend(
      lib,
      perturb(
        move,
        {},
        repeat(
          { across: 3 },
          lib.cutout({
            shape: "square",
            at: [0.5, 0.5],
            size: [1, 1],
            colour: cycle("a", "b"),
          }),
        ),
      ),
      SIZES[0],
    ),
  );
  return { ...out, ...roundFills(lib, dots) };
}

/** drawings of a perturb round a fill in a layout: name → the drawings */
function roundFills(lib, dots) {
  const { cutout, fill, over, perturb, solid } = lib,
    { rays, cycle, layers, ground } = lib;
  const rayed = layers(
    ground("b"),
    rays({ count: 12, colour: cycle("a", null) }),
  );
  const blocks = lib.subdivide({ depth: 3, ruleColour: "c" }, dots);
  const one = (pattern, around, size = SIZES[0]) => [
    bend(
      lib,
      pattern,
      size,
      {},
      {
        layouts: { one: over(solid("under"), around(fill)) },
      },
    ),
  ];
  const drawn = (options) => ({ pattern: "drawn", ...options });
  const out = {
    "round a fill": one(dots, (f) => perturb("stir", {}, f(drawn()))),
    "round a fill, twice": one(dots, (f) =>
      perturb("comb", { along: 0 }, perturb("fisheye", {}, f(drawn()))),
    ),
    "round a fill with a grid": one(blocks, (f) =>
      perturb("wave", {}, f(drawn({ grid: [3, 2] }))),
    ),
    "round a fill in a strip": one(
      rayed,
      (f) => perturb("stir", {}, f(drawn())),
      [320, 40],
    ),
    "round a cutout's fill": one(dots, (f) =>
      cutout(
        { shape: "hexagon", rotate: 20, stroke: "c" },
        perturb("stir", {}, f(drawn())),
      ),
    ),
  };
  out["round a fill that overprints inks"] = one(dots, (f) =>
    perturb("stir", {}, f(drawn({ overprint: "inks" }))),
  );
  out["round a cutout's fill that overprints all"] = one(dots, (f) =>
    cutout(
      { shape: "circle", size: 0.8 },
      perturb("comb", {}, f(drawn({ overprint: "all" }))),
    ),
  );
  return out;
}

/** the named pictures whose raw size is recorded, drawn at 240 by 240 */
export function pictures(lib) {
  const { perturb, PATTERNS } = lib,
    size = [240, 240];
  const picture = (name, pattern, node) =>
    bend(lib, perturb(name, {}, PATTERNS[pattern]), size, node);
  return {
    "seigaiha, comb": picture("comb", "seigaiha"),
    "seigaiha, stir": picture("stir", "seigaiha"),
    "asanoha, comb": picture("comb", "asanoha"),
    "hankin-8, stir": picture("stir", "hankin-8"),
    "checker, comb": picture("comb", "checker"),
    "seigaiha, comb, overprint all": picture("comb", "seigaiha", {
      overprint: "all",
    }),
  };
}

/**
 * An ink that overprints 'all' inside a bend, and points of each drawing where it lies over yellow and over blue: the colour
 * there is the two multiplied. It is bent with what is under it, in the region and in a lattice's cells, where the bend is
 * clipped to each cell; and alone in a turned frame, where it is clipped too, over what lies outside the bend. (Alone in a
 * lattice's cells it prints flat in Firefox, bent or not: Firefox keeps an ink in a moved group from what is under it.)
 * The last is a fill that overprints, with a perturb round it, over what the layout painted: the ground shows as it is where
 * the ink was before the bend, and outside the fill.
 */
export function multiplied(lib) {
  const { cycle, ground, layers, perturb, repeat } = lib;
  const bent = perturb("stir", {}, printed(lib, "all"));
  const ink = lib.cutout(
    {
      shape: "circle",
      at: [0.5, 0.5],
      size: 0.7,
      colour: "a",
      overprint: "all",
    },
    undefined,
  );
  const outside = layers(
    ground("base"),
    repeat({ lattice: "row", size: 0.2 }, ground(cycle("b", null))),
    lib.turn(90, perturb("stir", {}, ink)),
  );
  const fill = lib.fill({ pattern: "drawn", overprint: "all" });
  const halves = lib.split("x", [
    [0.65, lib.solid("b")],
    ["*", lib.solid("base")],
  ]);
  const roundFill = {
    svg: bend(
      lib,
      lib.shape("square", { size: 0.4, at: [0.5, 0.25], colour: "a" }),
      [160, 160],
      {},
      {
        layouts: {
          one: lib.over(
            halves,
            lib.box(
              { at: [0.1, 0.1], size: [0.8, 0.8] },
              perturb("stir", {}, fill),
            ),
          ),
        },
      },
    ),
    points: [
      [94, 94, [242, 148, 12]],
      [118, 58, [29, 26, 12]],
      [68, 40, [242, 238, 106]],
      [8, 8, [242, 238, 106]],
      [154, 154, [29, 42, 107]],
    ],
  };
  const drawn = (pattern, yellow, blue) => ({
    svg: bend(lib, pattern, [160, 160]),
    points: [
      [...yellow, [242, 148, 12]],
      [...blue, [29, 26, 12]],
    ],
  });
  return [
    drawn(bent, [62, 63], [59, 109]),
    drawn(repeat({ across: 2 }, bent), [113, 35], [30, 54]),
    drawn(outside, [80, 80], [112, 80]),
    roundFill,
  ];
}

/**
 * Flat colours of one colour that meet in a bend, faded, at three times 160 by 160, where a hairline is more than a pixel
 * wide: each by itself, where two hairlines would print
 * darker, and together, where nothing shows between them
 */
export function fadedFlat(lib) {
  const { cutout, ground, perturb, repeat, solid } = lib;
  const faded = (node) => ({ ...node, opacity: 0.5 });
  const square = { shape: "square", at: [0.5, 0.5], size: [1, 1] };
  return Object.entries({
    ground: ground("a"),
    solid: solid("a"),
    cutout: cutout({ ...square, colour: "a" }, undefined),
  }).flatMap(([name, flat]) =>
    ["comb", "stir"].flatMap((move) => {
      const drawn = (pattern) =>
        bend(lib, perturb(move, {}, pattern), [160, 160]).replace(
          'width="160" height="160"',
          'width="480" height="480"',
        );
      return [
        {
          name: `${name}, each faded, ${move}`,
          svg: drawn(repeat({ across: 5 }, faded(flat))),
          together: false,
        },
        {
          name: `${name}, faded together, ${move}`,
          svg: drawn(faded(repeat({ across: 5 }, flat))),
          together: true,
        },
        {
          name: `${name}, blocks faded together, ${move}`,
          svg: drawn(faded(lib.subdivide({ depth: 3 }, flat))),
          together: true,
        },
      ];
    }),
  );
}
/** how much lighter and how much darker than its commonest colour a picture gets, from its pixels, [r, g, b, a, …] */
export function strays(pixels) {
  const counts = new Map();
  for (let i = 0; i < pixels.length; i += 4) {
    const colour = pixels.slice(i, i + 3).join();
    counts.set(colour, (counts.get(colour) ?? 0) + 1);
  }
  const [[usual]] = [...counts].sort((a, b) => b[1] - a[1]),
    from = usual.split(",").map(Number);
  let lighter = 0,
    darker = 0;
  for (const colour of counts.keys())
    colour.split(",").forEach((n, i) => {
      lighter = Math.max(lighter, n - from[i]);
      darker = Math.max(darker, from[i] - n);
    });
  return { lighter, darker };
}
