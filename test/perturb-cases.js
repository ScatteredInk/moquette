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
  ];
}
