// The bent drawings the tests pin, drawn by the library given: test/perturb-render.js gives Node's, and
// scripts/browser-snapshot.mjs bundles this file and draws them in each browser. It uses nothing but JavaScript itself.

const FIRST = ["tine", "comb", "wave", "stir", "fisheye", "tilt"];
/** those that cut the drawing into pieces */
export const CUTS = ["slices", "rings", "bookmatch", "kaleidoscope"];
const BENDS = [...FIRST, "curls", "drift", "drop", "sprinkle"];
/** the library's perturbations that need no image */
export const NAMES = [...BENDS, ...CUTS];
/** all of them, in the order they are listed */
export const LISTED = [...BENDS, "wrap", "engrave", "lift", ...CUTS];
const SIZES = [
  [160, 160],
  [50, 160],
  [480, 20],
];
const CRESCENT = [
  ["M", 0, -0.5],
  ["A", 0.5, 1, 1, 0, 0.5],
  ["A", 0.6, 0, 0, 0, -0.5],
  ["Z"],
];
const COLOURS = {
  base: "#1d2a6b",
  a: "#ff9f1c",
  b: "#f2ee6a",
  c: "#e0368a",
  under: "#8fd3c8",
  ink: "#14161b",
};

/** the design every drawing here has */
export const DESIGN = {
  colours: Object.fromEntries(Object.keys(COLOURS).map((n) => [n, n])),
  patterns: {},
  seed: 7,
};

/**
 * draws a pattern in a fill at a size, whatever item it is for; `node` adds options to the fill, and `extra` to the look. Without
 * the look's fixed design, `item` has its own
 */
export function bend(
  lib,
  pattern,
  [w, h],
  node = {},
  { item = { id: "x" }, ...extra } = {},
) {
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
    fixed: { one: DESIGN },
    ...extra,
  });
  return gen.draw(item, "one", { id: "x" }).svg;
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

/** perturbations as a look writes its own: from others, at every cell of a lattice, along a relief, with random numbers */
export const ownPerturbations = (lib) => {
  const { add, beside, bump, cycleBy, distance, divide, dome, each, flow } =
      lib,
    { largest, multiply, push, range, smallest, subtract, swell, use, wave } =
      lib;
  return {
    waist: {
      settings: { at: [0.5, 0.5], strength: 0.5, reach: 0.4 },
      moves: [
        push({
          along: 0,
          by: multiply(
            -1,
            "strength",
            beside(270, "at"),
            dome(beside(0, "at"), "reach"),
          ),
        }),
      ],
    },
    nonpareil: {
      settings: { along: 90, strength: 0.12, spacing: 0.12 },
      moves: [
        use("comb", { along: "along", strength: "strength", alternate: true }),
        use("comb", {
          along: subtract("along", 90),
          strength: multiply("strength", 0.5),
          spacing: "spacing",
          reach: 0.03,
        }),
      ],
    },
    pebbles: {
      settings: { across: 3, at: [0.5, 0.5], strength: 0.4 },
      moves: [
        use("waist", { at: "at", strength: 0.2 }),
        each(
          { lattice: "hex", across: "across" },
          use("fisheye", {
            strength: multiply("strength", cycleBy("column", 1, -1)),
          }),
          swell({
            at: [range(0.3, 0.7), 0.5],
            by: multiply(
              smallest("strength", 0.1),
              dome(distance([0.5, 0.5]), 0.4),
            ),
          }),
        ),
      ],
    },
    eddy: {
      settings: { strength: 0.012 },
      moves: [
        flow({
          steps: 12,
          by: multiply(
            "strength",
            add(
              bump(distance([0.3, range(0.3, 0.7)]), 0.2),
              divide(
                wave(beside(range(0, 90), [0.5, 0.5]), 0.8),
                largest(distance([0.7, 0.5]), 0.5),
              ),
            ),
          ),
        }),
      ],
    },
  };
};

/** what each case draws: its name, and the drawings */
export const perturbed = (lib) =>
  Object.fromEntries(
    Object.entries(perturbedCases(lib)).map(([name, draw]) => [name, draw()]),
  );

/** the same, each case a function that draws it */
export function perturbedCases(lib) {
  const { perturb, layers, ground, repeat, shape, line, cycle, range } = lib;
  const dots = layers(
    ground("base"),
    repeat({ across: 4 }, shape("circle", { size: 0.7, colour: "a" })),
  );
  const { checker, seigaiha, asanoha } = lib.PATTERNS;
  const out = {};
  for (const name of FIRST) {
    out[`${name} checker`] = () =>
      SIZES.map((size) => bend(lib, perturb(name, {}, checker), size));
    out[`${name} asanoha`] = () =>
      SIZES.slice(0, 2).map((size) =>
        bend(lib, perturb(name, {}, asanoha), size),
      );
  }
  const one = (pattern, node) => () => [bend(lib, pattern, SIZES[0], node)];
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
    out[`edges, ${name}`] = () =>
      ["comb", "stir", "tilt"].map((move) =>
        bend(lib, perturb(move, {}, pattern), SIZES[0]),
      );
  out["edges, flat colours"] = () =>
    ["comb", "stir"].map((move) =>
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
  const { beside, distance, dome, multiply, ramp } = lib;
  // none at the left edge and all of it at the right, and strongest round a place
  const across = ramp(beside(270, [0, 0]), 0.2, 0.9),
    round = dome(distance([0.6, 0.4]), range(0.35, 0.45));
  out["relief across a region"] = () =>
    SIZES.map((size) =>
      bend(
        lib,
        perturb("comb", { strength: multiply(0.14, across) }, seigaiha),
        size,
      ),
    );
  out["relief round a place"] = one(
    perturb("wave", { strength: multiply(0.1, round) }, checker),
  );
  out["relief in a lattice's cells"] = one(
    repeat(
      { across: 2 },
      perturb("stir", { strength: multiply(160, across) }, dots),
    ),
  );
  // falling so fast along the comb's own way that the drawing is laid over itself
  out["relief that folds"] = one(
    perturb(
      "comb",
      { strength: multiply(0.6, ramp(beside(0, [0, 0]), 0.8, 0.3)) },
      seigaiha,
    ),
  );
  out["relief that folds, overprinting all"] = one(
    perturb("fisheye", { strength: multiply(3, across) }, dots),
    { overprint: "all" },
  );
  return { ...out, ...roundFills(lib, dots), ...wraps(lib) };
}

/** drawings of a wrap: name → the drawings */
function wraps(lib) {
  const { cycle, cycleBy, fill, ground, layers, perturb, pick, repeat, row } =
      lib,
    { shape, PATTERNS } = lib;
  const wrap = (settings, child) => perturb("wrap", settings, child);
  const out = {},
    draw = (name, pattern, size = SIZES[0], extra) => {
      out[`wrap, ${name}`] = () => [bend(lib, pattern, size, {}, extra)];
    };
  for (const [name, round] of [
    ["seigaiha", 4],
    ["hankin-8", 6],
    ["rosette-12", 4],
    ["truchet", 4],
    ["target", 4],
    ["mondrian", 2.4],
  ])
    draw(name, wrap({ round }, PATTERNS[name]));
  const cells = repeat({ across: 3 }, ground(cycleBy("checker", "a", "b")));
  draw("checker of odd cells", wrap({ from: -90 }, cells));
  draw("off centre", wrap({ at: [0.2, 0.7], inner: 0.02 }, cells));
  draw("one round", wrap({ round: 1 }, PATTERNS.carpet));
  draw("long region", wrap({}, PATTERNS.seigaiha), SIZES[1]);
  draw("thin region", wrap({}, PATTERNS.checker), SIZES[2]);
  for (const lattice of ["brick", "hex", "tri"])
    draw(
      lattice,
      wrap({}, repeat({ lattice, across: 2 }, ground(pick("a", "b", "c")))),
    );
  draw("row", wrap({}, row({ size: 0.3 }, ground(cycle("a", "b", "c")))));
  draw("skew", wrap({}, lib.skew(20, cells)));
  draw("a join", wrap({ round: 2 }, lib.turn(20, cells)));
  draw(
    "beside a lattice",
    wrap(
      {},
      layers(
        ground("base"),
        repeat({ across: 2 }, shape("circle", { size: 0.6, colour: "a" })),
        lib.rays({ count: 5, colour: cycle("c", null) }),
        lib.line(
          [
            [-0.5, -0.2],
            [0.5, 0.3],
          ],
          { width: 0.05, colour: "b", dash: [0.1, 0.05] },
        ),
      ),
    ),
  );
  draw("then stirred", perturb("stir", {}, wrap({}, PATTERNS.checker)));
  draw(
    "of a comb",
    wrap({}, perturb("comb", { along: 90, spacing: 0.5 }, PATTERNS.checker)),
  );
  draw("in cells", repeat({ across: 2 }, wrap({}, PATTERNS.checker)));
  draw(
    "of a wrap in cells",
    wrap({ round: 2 }, repeat({ across: 1 }, wrap({}, PATTERNS["hankin-8"]))),
  );
  draw("turned", lib.turn(30, wrap({}, PATTERNS["hankin-8"])));
  draw(
    "of layout nodes",
    wrap(
      {},
      repeat(
        { across: 2 },
        lib.cutout(
          { shape: "hexagon", size: 0.9 },
          fill({ pattern: "checker" }),
        ),
      ),
    ),
  );
  draw("of curls", wrap({}, perturb("curls", { across: 2 }, PATTERNS.checker)));
  const drop = (settings, child) =>
    perturb("drop", { holds: ground("c"), ...settings }, child);
  draw("in a drop", drop({ at: [0.7, 0.4] }, wrap({}, PATTERNS.truchet)));
  draw("of a drop", wrap({}, drop({ at: [0.3, 0.9] }, PATTERNS.checker)));
  draw(
    "of a sprinkle, then stirred",
    perturb(
      "stir",
      {},
      wrap(
        {},
        perturb(
          "sprinkle",
          { across: 2, holds: ground(cycle("a", "b", "c")) },
          PATTERNS.stripes,
        ),
      ),
    ),
  );
  draw("parted round a label", wrap({}, PATTERNS.seigaiha), SIZES[0], {
    layouts: {
      one: lib.around(
        { strength: 0.3 },
        lib.fill({ pattern: "drawn" }),
        lib.cutout({ shape: "square", size: [0.6, 0.25], rotate: 10 }),
      ),
    },
  });
  draw("held by a drop", drop({ holds: wrap({}, cells) }, PATTERNS.stripes));
  for (const overprint of ["inks", "all"])
    draw(`round a fill that overprints ${overprint}`, cells, SIZES[0], {
      layouts: {
        one: lib.over(
          lib.solid("under"),
          wrap({}, fill({ pattern: "drawn", overprint })),
        ),
      },
    });
  return out;
}

/** drawings of a perturb round a fill in a layout: name → a function that draws them */
function roundFills(lib, dots) {
  const { cutout, fill, over, perturb, solid } = lib,
    { rays, cycle, layers, ground } = lib;
  const rayed = layers(
    ground("b"),
    rays({ count: 12, colour: cycle("a", null) }),
  );
  const blocks = lib.subdivide({ depth: 3, ruleColour: "c" }, dots);
  const one =
    (pattern, around, size = SIZES[0]) =>
    () => [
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

/** the same for perturbations a look defines, and the library's made as they are */
export const ownPerturbed = (lib) =>
  Object.fromEntries(
    Object.entries(ownPerturbedCases(lib)).map(([name, draw]) => [
      name,
      draw(),
    ]),
  );

/** the same, each case a function that draws it */
export function ownPerturbedCases(lib) {
  const { perturb, layers, ground, repeat, shape } = lib,
    { checker, asanoha } = lib.PATTERNS;
  const dots = layers(
    ground("base"),
    repeat({ across: 4 }, shape("circle", { size: 0.7, colour: "a" })),
  );
  const out = {};
  const mine = ownPerturbations(lib),
    // a strip holds a great many cells, and takes too long here
    own = (pattern, sizes = SIZES.slice(0, 2)) =>
      sizes.map((size) =>
        bend(lib, pattern, size, {}, { perturbations: mine }),
      );
  out["own: curls and drift, the library's"] = () =>
    ["curls", "drift"].flatMap((name) => own(perturb(name, {}, checker)));
  for (const name of Object.keys(mine))
    out[`own: ${name}`] = () => [
      ...own(perturb(name, {}, checker)),
      ...own(perturb(name, {}, asanoha), SIZES.slice(0, 1)),
    ];
  out["own: in a lattice's cells"] = () =>
    own(repeat({ across: 2 }, perturb("pebbles", {}, dots)), SIZES.slice(0, 1));
  return out;
}

/** drawings with holes: name → the drawings */
export function holed(lib) {
  const { cycle, ground, layers, perturb, repeat, shape } = lib,
    { checker, seigaiha, stripes } = lib.PATTERNS;
  const dots = layers(
    ground("base"),
    repeat({ across: 4 }, shape("circle", { size: 0.7, colour: "a" })),
  );
  const at = (pattern, sizes = SIZES.slice(0, 1), node = {}, extra = {}) =>
    sizes.map((size) => bend(lib, pattern, size, node, extra));
  const out = {
    "holes: a drop": [
      ...at(perturb("drop", {}, seigaiha), SIZES),
      ...at(perturb("drop", { strength: 1, rotate: 20 }, stripes)),
    ],
    "holes: a drop that holds a pattern": ["star(5,2)", "arch", "arc"].flatMap(
      (shape) =>
        at(perturb("drop", { shape, size: 0.6, holds: dots }, seigaiha)),
    ),
    "holes: a drop, then a comb": at(
      perturb("comb", {}, perturb("drop", { holds: dots }, seigaiha)),
    ),
    "holes: a comb, then a drop": at(
      perturb(
        "drop",
        { shape: "square", holds: ground("a") },
        perturb("comb", {}, checker),
      ),
    ),
    "holes: a sprinkle": [
      ...at(
        perturb("sprinkle", { holds: ground(cycle("a", "b", "c")) }, seigaiha),
      ),
      ...at(perturb("sprinkle", { shape: "diamond", strength: 1 }, stripes)),
    ],
    "holes: two that meet": at(
      perturb(
        "drop",
        { at: [0.6, 0.5] },
        perturb("drop", { at: [0.4, 0.5], holds: ground("c") }, seigaiha),
      ),
    ),
    "holes: in a lattice's cells": at(
      repeat({ across: 2 }, perturb("drop", { holds: ground("c") }, dots)),
    ),
    "holes: in a turned region": at(
      lib.turn(25, perturb("drop", { holds: ground("c") }, seigaiha)),
    ),
    "holes: in films": ["inks", "all"].flatMap((overprint) =>
      at(perturb("drop", { holds: ground("b") }, dots), undefined, {
        overprint,
      }),
    ),
    // a move of the look's own, with an outline of the look's own that parts round its hull
    "holes: a look's own": at(
      perturb("moons", { holds: ground("c") }, seigaiha),
      undefined,
      {},
      {
        userShapes: { crescent: CRESCENT },
        perturbations: {
          moons: {
            settings: { shape: "crescent", strength: 0.5, holds: false },
            moves: [
              lib.each(
                { lattice: "square", across: 2 },
                lib.hole({
                  at: [0.5, 0.5],
                  shape: "shape",
                  size: 0.6,
                  rotate: lib.cycle(0, 90),
                  by: "strength",
                  reach: 0.3,
                  holds: "holds",
                }),
              ),
            ],
          },
        },
      },
    ),
  };
  return out;
}

/** drawings whose patterns part round a sheet: name → the drawings */
export function parted(lib) {
  const { around, box, cutout, fill, ground, layers, over, perturb } = lib,
    { asanoha, checker, seigaiha } = lib.PATTERNS;
  const dots = layers(
    ground("base"),
    lib.repeat({ across: 4 }, lib.shape("circle", { size: 0.7, colour: "a" })),
  );
  const fills = (node = {}) => fill({ pattern: "drawn", ...node }),
    sheet = (shape = "square", node = {}) =>
      cutout({ shape, size: 0.4, colour: "c", ...node }),
    label = sheet("square", { size: [0.6, 0.25] }),
    drawn = (pattern, layout, sizes = SIZES.slice(0, 1)) =>
      sizes.map((size) =>
        bend(lib, pattern, size, {}, { layouts: { one: layout } }),
      ),
    on = (...children) => around({}, ...children);
  return {
    "around: a label": drawn(seigaiha, on(fills(), label), [
      ...SIZES,
      [200, 280],
    ]),
    "around: strengths and reaches": [
      { strength: 1 },
      { strength: 0.05 },
      { reach: 0.05 },
      { strength: 1, reach: 2 },
    ].flatMap((opts) => drawn(checker, around(opts, fills(), label))),
    "around: turned": [
      ...drawn(
        asanoha,
        on(fills(), sheet("square", { size: [0.6, 0.25], rotate: 25 })),
      ),
      ...drawn(
        dots,
        on(
          cutout({ shape: "circle", size: 0.95, rotate: 20 }, fills()),
          sheet("semi", { rotate: -15, mirror: "y" }),
        ),
      ),
    ],
    "around: outlines": ["circle", "star(5,2)", "triangle", "arch"].flatMap(
      (shape) => drawn(checker, on(fills(), sheet(shape))),
    ),
    "around: at an edge and outside": [
      [0.5, 0],
      [1, 1],
      [1.2, 0.5],
    ].flatMap((at) => drawn(dots, on(fills(), sheet("circle", { at })))),
    "around: two sheets, one node in another": drawn(
      checker,
      on(
        on(fills(), sheet("circle", { at: [0.3, 0.3], size: 0.3 })),
        box({ at: [0.5, 0.5], size: [0.5, 0.5] }, over(sheet())),
      ),
    ),
    "around: fills that overprint": ["inks", "all"].flatMap((overprint) =>
      drawn(dots, on(fills({ overprint }), sheet("circle"))),
    ),
    "around: a perturb in it": drawn(
      dots,
      on(perturb("comb", {}, fills()), label),
    ),
  };
}

/** drawings cut into pieces: name → the drawings */
export function cutCases(lib) {
  const { cycle, ground, layers, multiply, perturb, repeat, shape, slip } = lib,
    { checker, seigaiha } = lib.PATTERNS;
  const dots = layers(
    ground("base"),
    repeat({ across: 4 }, shape("circle", { size: 0.7, colour: "a" })),
  );
  const at = (pattern, sizes = SIZES.slice(0, 1), node = {}, extra = {}) =>
    sizes.map((size) => bend(lib, pattern, size, node, extra));
  const out = {};
  for (const name of CUTS)
    out[`pieces: ${name}`] = () => [
      ...at(perturb(name, {}, seigaiha), SIZES),
      ...at(perturb(name, { at: [0.2, 1.1] }, checker)),
    ];
  out["pieces: slices, then a comb"] = () =>
    at(perturb("comb", {}, perturb("slices", { spacing: 0.25 }, dots)));
  out["pieces: a comb, then slices"] = () =>
    at(perturb("slices", { spacing: 0.25 }, perturb("comb", {}, dots)));
  out["pieces: rings, then a kaleidoscope"] = () =>
    at(perturb("kaleidoscope", {}, perturb("rings", { spacing: 0.2 }, dots)));
  const { around, cutout, fill } = lib,
    sheet = cutout({ shape: "square", size: [0.6, 0.25], colour: "c" }),
    parted = (pattern, wrap = (fill) => fill) =>
      at(
        pattern,
        undefined,
        {},
        {
          layouts: { one: around({}, wrap(fill({ pattern: "drawn" })), sheet) },
        },
      );
  out["pieces: parted round a sheet"] = () => [
    ...CUTS.flatMap((name) => parted(perturb(name, {}, checker))),
    ...parted(dots, (fill) => perturb("slices", { spacing: 0.25 }, fill)),
    ...parted(dots, (fill) =>
      perturb("bookmatch", {}, perturb("comb", {}, fill)),
    ),
  ];
  out["pieces: two cuts, then a stir"] = () =>
    at(
      perturb(
        "stir",
        {},
        perturb("bookmatch", {}, perturb("rings", { spacing: 0.3 }, checker)),
      ),
    );
  const wrap = (x) => perturb("wrap", { round: 4 }, x);
  out["pieces: rolled by a wrap"] = () =>
    CUTS.flatMap((name) => at(wrap(perturb(name, {}, checker))));
  out["pieces: bent, then rolled by a wrap"] = () =>
    at(wrap(perturb("wave", {}, perturb("slices", {}, dots))));
  out["pieces: rolled by a wrap, with holes"] = () =>
    at(
      perturb(
        "drop",
        { holds: ground("c") },
        wrap(perturb("drop", {}, perturb("rings", {}, dots))),
      ),
    );
  out["pieces: of a rolled drawing"] = () =>
    CUTS.flatMap((name) => at(perturb(name, {}, wrap(checker))));
  out["pieces: of a rolled drawing, twice"] = () => [
    ...at(perturb("stir", {}, perturb("slices", {}, wrap(dots)))),
    ...at(perturb("kaleidoscope", {}, wrap(perturb("slices", {}, dots)))),
    ...at(perturb("rings", {}, wrap(dots)), undefined, { overprint: "all" }),
  ];
  out["pieces: round a hole"] = () =>
    at(
      perturb(
        "bookmatch",
        {},
        perturb("drop", { holds: ground("c") }, seigaiha),
      ),
    );
  out["pieces: a hole in them"] = () =>
    at(perturb("drop", { holds: ground("c") }, perturb("rings", {}, checker)));
  out["pieces: in a lattice's cells"] = () =>
    CUTS.flatMap((name) => at(repeat({ across: 2 }, perturb(name, {}, dots))));
  out["pieces: in a turned region"] = () =>
    at(lib.turn(25, perturb("rings", {}, seigaiha)));
  out["pieces: in films"] = () =>
    ["inks", "all"].flatMap((overprint) => [
      ...at(perturb("rings", {}, dots), undefined, { overprint }),
      ...at(perturb("bookmatch", {}, printed(lib, overprint))),
    ]);
  out["pieces: a look's own"] = () =>
    at(
      perturb("weave", { step: 0.1 }, seigaiha),
      undefined,
      {},
      {
        perturbations: {
          weave: {
            settings: { step: 0.05 },
            moves: [
              slip({
                along: 90,
                at: [0.5, 0.5],
                spacing: 0.125,
                by: multiply("step", cycle(1, -1)),
              }),
            ],
          },
        },
      },
    );
  return out;
}
/** the same, drawn */
export const cut = (lib) =>
  Object.fromEntries(
    Object.entries(cutCases(lib)).map(([k, draw]) => [k, draw()]),
  );

/**
 * Pieces of one colour, "a", that lies over another or over what is under the pattern: name → an SVG, 240 by 240. A line of
 * what lies beneath, where two pieces meet, is a fault
 */
export function seams(lib) {
  const { ground, layers, perturb, shape } = lib;
  const over = {
    "a ground": layers(
      ground("base"),
      shape("square", { size: 3, colour: "a" }),
    ),
    "what is under": ground("a"),
    "what is under, with no ground": layers(
      shape("square", { size: 3, colour: "a" }),
    ),
  };
  const ways = {
    "bookmatch along 70": (x) => perturb("bookmatch", { along: 70 }, x),
    "kaleidoscope along 7": (x) => perturb("kaleidoscope", { along: 7 }, x),
    "slices along 20": (x) => perturb("slices", { along: 20 }, x),
    rings: (x) => perturb("rings", {}, x),
    "a kaleidoscope, then a stir": (x) =>
      perturb("stir", {}, perturb("kaleidoscope", { along: 7 }, x)),
    // each tine drags the top edge down to a tip
    "a comb, then slices": (x) =>
      perturb("slices", { along: 20 }, perturb("comb", { strength: 0.7 }, x)),
    // where the stir is strongest it squeezes the pieces to a tenth of their width
    "slices, then a strong stir": (x) =>
      perturb("stir", { strength: 600 }, perturb("slices", {}, x)),
  };
  return Object.fromEntries(
    Object.entries(over).flatMap(([under, pattern]) =>
      Object.entries(ways).map(([way, make]) => [
        `${way}, over ${under}`,
        bend(lib, make(pattern), [240, 240]),
      ]),
    ),
  );
}
/** how far such a picture's pixels are from its colour at most, of 255, leaving out its edges */
export function seamsShow(pixels, width) {
  const colour = [1, 3, 5].map((i) =>
      Number.parseInt(COLOURS.a.slice(i, i + 2), 16),
    ),
    edge = width / 60;
  let most = 0;
  for (let y = edge; y < width - edge; y++)
    for (let x = edge; x < width - edge; x++)
      for (let k = 0; k < 3; k++) {
        const far = pixels[4 * (y * width + x) + k] - colour[k];
        most = Math.max(most, far, -far);
      }
  return most;
}

/** two holes that meet, the later holding nothing: the ground shows in all of it, and what the first holds beside it */
export function holesThatMeet(lib) {
  const { ground, perturb } = lib;
  const svg = bend(
    lib,
    perturb(
      "drop",
      { at: [0.6, 0.5] },
      perturb("drop", { at: [0.4, 0.5], holds: ground("c") }, ground("a")),
    ),
    [160, 160],
  );
  const [under, held, child] = [COLOURS.under, COLOURS.c, COLOURS.a].map(
    (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)),
  );
  return [
    {
      svg,
      points: [
        [80, 80, under],
        [96, 80, under],
        [115, 80, under],
        [50, 80, held],
        [80, 20, child],
      ],
    },
  ];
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
    "seigaiha, drop": picture("drop", "seigaiha"),
    "seigaiha, sprinkle": bend(
      lib,
      perturb(
        "sprinkle",
        { holds: lib.ground(lib.cycle("a", "b", "c")) },
        PATTERNS.seigaiha,
      ),
      size,
    ),
    "stripes, sprinkle": picture("sprinkle", "stripes"),
    "seigaiha, around a label": bend(
      lib,
      PATTERNS.seigaiha,
      [400, 560],
      {},
      {
        layouts: {
          one: lib.around(
            {},
            lib.fill({ pattern: "drawn" }),
            lib.cutout({ shape: "square", size: [0.6, 0.25] }),
          ),
        },
      },
    ),
    ...Object.fromEntries(
      [
        ["seigaiha", 4],
        ["seigaiha", 8],
        ["carpet", 4],
        ["hankin-8", 6],
        ["rosette-12", 4],
        ["checker", 4],
        ["target", 4],
        ["truchet", 4],
        ["mondrian", 4],
      ].map(([pattern, round]) => [
        `${pattern}, wrap ${round}`,
        bend(lib, perturb("wrap", { round }, PATTERNS[pattern]), size),
      ]),
    ),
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
 * wide: each by itself, where two hairlines would print twice, and together, where nothing shows between them. `faulty` is
 * the same with the hairline where it should have none, or none where it should have it
 */
export function fadedFlat(lib) {
  const { cutout, ground, perturb, repeat, solid } = lib;
  const faded = (node) => ({ ...node, opacity: 0.5 });
  const square = { shape: "square", at: [0.5, 0.5], size: [1, 1] };
  const hairline = `stroke="${COLOURS.a}" stroke-width=".5"`;
  return Object.entries({
    ground: ground("a"),
    solid: solid("a"),
    cutout: cutout({ ...square, colour: "a" }, undefined),
  }).flatMap(([name, flat]) =>
    ["comb", "stir"].flatMap((move) => {
      const drawn = (said, pattern, together) => {
        const svg = bend(lib, perturb(move, {}, pattern), [160, 160]).replace(
          'width="160" height="160"',
          'width="480" height="480"',
        );
        return {
          name: `${name}, ${said}, ${move}`,
          together,
          svg,
          faulty: together
            ? svg.replace(/ stroke(-width)?="[^"]*"/g, "")
            : svg.replaceAll("<path ", `<path ${hairline} `),
        };
      };
      return [
        drawn("each faded", repeat({ across: 5 }, faded(flat)), false),
        drawn("faded together", faded(repeat({ across: 5 }, flat)), true),
        drawn(
          "blocks faded together",
          faded(lib.subdivide({ depth: 3 }, flat)),
          true,
        ),
      ];
    }),
  );
}
/**
 * How far the pixels of such a picture, [r, g, b, a, …] in rows of `width`, stray from the colour at its `opacity`, leaving out its
 * edges: `bare` towards what is under it, 1 being all of the way, and `twice` the other way, as where it is printed twice.
 * With each, the pixel that strays most; and `line`, how bare all those are together that are so by more than a twentieth
 */
export function strays(pixels, width, opacity = 0.5) {
  const rgb = (hex) =>
    [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  const under = rgb(COLOURS.under),
    usual = rgb(COLOURS.a).map(
      (n, i) => n * opacity + under[i] * (1 - opacity),
    ),
    way = under.map((n, i) => n - usual[i]),
    whole = way.reduce((sum, n) => sum + n * n, 0),
    edge = width / 20;
  const found = { bare: 0, twice: 0, barest: null, darkest: null, line: 0 };
  for (let y = edge; y < width - edge; y++)
    for (let x = edge; x < width - edge; x++) {
      const i = 4 * (y * width + x),
        colour = [pixels[i], pixels[i + 1], pixels[i + 2]];
      const far =
        way.reduce((sum, n, k) => sum + n * (colour[k] - usual[k]), 0) / whole;
      if (far > 0.05) found.line += far;
      if (far > found.bare) {
        found.bare = far;
        found.barest = [x, y, colour];
      }
      if (-far > found.twice) {
        found.twice = -far;
        found.darkest = [x, y, colour];
      }
    }
  return found;
}
/**
 * Whether faded colours that meet show no fault. Together, what is under them shows nowhere. Each faded by itself, it may show
 * faintly between them, but nothing is printed twice: far less than in the faulty drawing in the same renderer, as renderers
 * smooth edges differently
 */
export const meetsWell = ({ together }, drawn, faulty) =>
  together ? drawn.bare <= 0.1 : drawn.twice <= Math.max(0.1, faulty.twice / 3);

/**
 * Pieces of one opaque colour, each clipped, that meet in a bend which squeezes them, at three times 160 by 160: a line
 * between them would show what is under. `faulty` is the same with a quarter of a unit's overlap: each piece holds a small
 * faded disc of its own colour too, which can't be seen, and keeps the overlap that small
 */
export const clippedPieces = (lib) => {
  const { ground, layers, perturb, rays, repeat, shape } = lib;
  const flat = ground("a"),
    faded = layers(
      flat,
      shape("circle", { size: 0.1, colour: "a", opacity: 0.5 }),
    );
  return Object.entries({
    "clipped cells": (held) => repeat({ across: 5, clip: true }, held),
    wedges: (held) => rays({ count: 9 }, held),
    "shapes holding a colour": (held) =>
      repeat({ across: 5 }, shape("square", {}, held)),
  }).flatMap(([name, pieces]) =>
    ["comb", "stir"].map((move) => {
      // a comb at its usual strength squeezes cells too little for browsers to show a line
      const set =
        move === "comb" && name !== "wedges" ? { strength: 0.25 } : {};
      const [svg, faulty] = [flat, faded].map((held) =>
        bend(lib, perturb(move, set, pieces(held)), [160, 160]).replace(
          'width="160" height="160"',
          'width="480" height="480"',
        ),
      );
      return { name: `${name}, ${move}`, svg, faulty };
    }),
  );
};
/**
 * Whether pieces meet without a line, from the strays of the drawing and of the faulty one in the same renderer, as
 * renderers smooth edges differently: a few pixels may show faintly where a wedge is narrow
 */
export const meetsWhole = (drawn, faulty) =>
  drawn.line <= Math.max(0.2, faulty.line / 5);

/** the same for drawings in pieces: name → a function that gives its SVG */
export function cutPictures(lib) {
  const { perturb, PATTERNS } = lib,
    size = [240, 240];
  const picture = (name, pattern) =>
    bend(lib, perturb(name, {}, PATTERNS[pattern]), size);
  return {
    "seigaiha, slices": () => picture("slices", "seigaiha"),
    "seigaiha, rings": () => picture("rings", "seigaiha"),
    "seigaiha, bookmatch": () => picture("bookmatch", "seigaiha"),
    "seigaiha, kaleidoscope": () => picture("kaleidoscope", "seigaiha"),
    "seigaiha, slices, stir": () =>
      bend(
        lib,
        perturb("stir", {}, perturb("slices", {}, PATTERNS.seigaiha)),
        size,
      ),
    "seigaiha, rings, kaleidoscope": () =>
      bend(
        lib,
        perturb("kaleidoscope", {}, perturb("rings", {}, PATTERNS.seigaiha)),
        size,
      ),
    "checker, slices, wrap": () =>
      bend(
        lib,
        perturb("wrap", {}, perturb("slices", {}, PATTERNS.checker)),
        size,
      ),
    "seigaiha, wrap, slices": () =>
      bend(
        lib,
        perturb("slices", {}, perturb("wrap", {}, PATTERNS.seigaiha)),
        size,
      ),
    "seigaiha, rings in cells": () =>
      bend(
        lib,
        lib.repeat({ across: 3 }, perturb("rings", {}, PATTERNS.seigaiha)),
        size,
      ),
    "seigaiha, kaleidoscope in cells": () =>
      bend(
        lib,
        lib.repeat(
          { across: 3 },
          perturb("kaleidoscope", {}, PATTERNS.seigaiha),
        ),
        size,
      ),
  };
}
