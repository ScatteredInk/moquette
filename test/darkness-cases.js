// Drawings that read an image as a relief, from numbers stored with the item: a ball, lit from the upper left, on a table.
// test/perturb-render.js gives Node's, and scripts/browser-snapshot.mjs draws them in each browser. It uses nothing but
// JavaScript itself.
import { bend, DESIGN } from "./perturb-cases.js";
import { png } from "./made-images.js";

const LEVELS =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";

/** how dark the picture is at a point, both from 0 to 1 */
export const shade = (x, y) => {
  const dx = (x - 0.5) / 0.34,
    dy = (y - 0.46) / 0.34,
    d = dx * dx + dy * dy;
  if (d < 1) {
    const lit = -0.5 * dx - 0.6 * dy + 0.62 * Math.sqrt(1 - d);
    return Math.min(1, Math.max(0, 1 - lit));
  }
  const sx = (x - 0.6) / 0.42,
    sy = (y - 0.82) / 0.09;
  return y > 0.7 && sx * sx + sy * sy < 1 ? 0.75 : y > 0.7 ? 0.3 : 0.08;
};

/** the numbers of the picture, `columns` by `rows` cells of it */
export const darknessOf = (columns, rows = columns) => ({
  size: [columns * 10, rows * 10],
  columns,
  cells: Array.from(
    { length: columns * rows },
    (_, i) =>
      LEVELS[
        Math.round(
          63 *
            shade(
              ((i % columns) + 0.5) / columns,
              (Math.floor(i / columns) + 0.5) / rows,
            ),
        )
      ],
  ).join(""),
});
export const BALL = darknessOf(48);

/** the picture as an image, see-through at the left, and the numbers toDarkness makes of it, 16 cells across */
export const photograph = () =>
  png(40, 40, (x, y) => {
    const n = Math.round(255 * (1 - shade((x + 0.5) / 40, (y + 0.5) / 40)));
    return [n, Math.max(0, n - 20), n, x < 4 ? 128 : 255];
  });
export const MEASURED = {
  size: [40, 40],
  columns: 16,
  cells:
    "45888888888888884588888888888888458889ADJNO9888845887459FNYX88884589446AGNXjf888459A679EJQakwH8845BEBCFJPWfp-N8845KJHILPVclv_f8845DSPQTXdkt-_J8845CbZZcgmt-_xE88458Tnlorx-__Y8889DJJgyz-___qNJJJBFNakqwyywqooomdBFNfoooooooooookBFMMMVXXXXXXXXMMBFMMMMMMMMMMMMMM",
};

/** what a look prints an image with: patterns fine enough to show one */
export function fine(lib, across = 48) {
  const { cycle, cycleBy, ground, layers, line, repeat, row, shape, skew } =
    lib;
  return {
    stripes: layers(
      ground("b"),
      skew(45, row({ size: 1 / (2 * across) }, ground(cycle(null, "a")))),
    ),
    dots: layers(
      ground("b"),
      repeat({ across }, shape("circle", { colour: "a", size: 0.6 })),
    ),
    lines: layers(
      ground("b"),
      lib.turn(
        90,
        row(
          { size: 1.25 / across },
          line(
            [
              [0.5, -across],
              [0.5, across + 1],
            ],
            { colour: "a", width: 0.4 },
          ),
        ),
      ),
    ),
    checker: layers(
      ground("b"),
      repeat({ across }, ground(cycleBy("checker", null, "a"))),
    ),
  };
}

/** draws a pattern for an item with an image, `image` its value, at a size; `node` adds options to the fill */
export const printed = (
  lib,
  pattern,
  size = [160, 160],
  { node = {}, image = { src: "ball.png", darkness: BALL }, item = {} } = {},
  extra = {},
) =>
  bend(lib, pattern, size, node, {
    fixed: undefined,
    ...extra,
    item: { id: "x", design: DESIGN, content: { inset: image }, ...item },
  });

/** case → its drawings, for the snapshot */
export const darkened = (lib) =>
  Object.fromEntries(
    Object.entries(darkenedCases(lib)).map(([name, draw]) => [name, draw()]),
  );
/** the same, each case a function that draws it */
export function darkenedCases(lib) {
  const { cycle, darkness, ground, layers, line, multiply, perturb, row } = lib;
  const { stripes, dots, lines, checker } = fine(lib, 32),
    inset = { image: "inset" },
    engrave = (child, settings) =>
      perturb("engrave", { ...inset, ...settings }, child),
    lift = (child, settings) =>
      perturb("lift", { ...inset, ...settings }, child),
    one = (...args) => [printed(lib, ...args)],
    out = {};
  for (const [name, pattern] of Object.entries({
    stripes,
    dots,
    lines,
    checker,
    herringbone: lib.PATTERNS.herringbone,
    quarters: lib.PATTERNS.quarters,
  }))
    out[`engrave: ${name}`] = () => [
      ...one(engrave(pattern)),
      ...one(engrave(pattern), [60, 200]),
    ];
  out["engrave: half way, and light on dark"] = () => [
    ...one(engrave(stripes, { strength: 0.5 })),
    ...one(engrave(dots, { invert: true, levels: [0.2, 0.7], blur: 0.05 })),
  ];
  out["engrave: a part of the image, in cells that aren't square"] = () =>
    one(engrave(stripes), [200, 100], {
      image: {
        src: "ball.png",
        show: [0.2, 0.1, 0.5, 0.6],
        darkness: darknessOf(20, 48),
      },
    });
  const dashed = (options) =>
    layers(
      ground("b"),
      row(
        { size: 1 / 20 },
        line(
          [
            [0.5, -30],
            [0.5, 31],
          ],
          { colour: "a", width: 0.4, dash: [0.8, 0.6], ...options },
        ),
      ),
    );
  out["engrave: dashed and faded lines"] = () => [
    ...one(engrave(dashed())),
    ...one(engrave(dashed({ opacity: 0.5 }))),
    ...one(engrave(layers(ground("b"), { ...lines, opacity: 0.5 }))),
  ];
  out["engrave: inks that overprint"] = () =>
    one(
      engrave(
        layers(ground("base"), row({ size: 1 / 40 }, ground(cycle("a", "c")))),
      ),
      [160, 160],
      { node: { overprint: "inks" } },
    );
  out["engrave: a stir before and after"] = () => [
    ...one(engrave(perturb("stir", {}, stripes))),
    ...one(perturb("stir", {}, engrave(stripes))),
    ...one(perturb("stir", {}, engrave(dashed()))),
  ];
  const dropped = (holds, child) =>
    perturb("drop", { size: 0.5, rotate: 20, shape: "square", holds }, child);
  out["engrave: a hole before and after"] = () => [
    ...one(engrave(dropped(dots, stripes))),
    ...one(engrave(dropped(ground("c"), stripes))),
    ...one(dropped(ground("c"), engrave(stripes))),
  ];
  const wave = (child) => perturb("wave", {}, child),
    slices = (child) => perturb("slices", {}, child),
    kaleidoscope = (child) => perturb("kaleidoscope", {}, child);
  // each a case of its own, so that none takes long
  for (const [name, pattern] of Object.entries({
    "slices before": engrave(slices(stripes)),
    "slices after": slices(engrave(stripes)),
    "a kaleidoscope before": engrave(kaleidoscope(dots)),
    "a kaleidoscope after": kaleidoscope(engrave(dots)),
    "a cut before and after": slices(engrave(slices(wave(lines)))),
    "a cut, then a hole, before": engrave(dropped(dots, slices(stripes))),
  }))
    out[`engrave: ${name}`] = () => one(pattern);
  out["lift: a cut before and after"] = () => [
    ...one(lift(slices(lines))),
    ...one(slices(lift(lines))),
  ];
  const rolled = (child) => perturb("wrap", { round: 2, inner: 0.1 }, child),
    coarse = fine(lib, 16);
  out["engrave: in a wrap, in a layer"] = () => [
    ...one(rolled(layers(engrave(coarse.dots)))),
    ...one(rolled(layers(engrave(coarse.lines)))),
  ];
  out["lift: a wrap before and after"] = () => [
    ...one(rolled(lift(lines))),
    ...one(lift(rolled(checker))),
  ];
  out["lift: stripes and lines"] = () => [
    ...one(lift(lines)),
    ...one(lift(stripes, { along: 0, slope: 0.5 })),
    ...one(lift(lines), [60, 200]),
  ];
  out["darkness: the strength of a comb"] = () =>
    one(
      perturb(
        "comb",
        { strength: multiply(0.2, darkness("inset", { blur: 0.02 })) },
        checker,
      ),
    );
  return out;
}
