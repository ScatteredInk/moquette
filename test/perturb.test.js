// `perturb` bends what a pattern draws: what it leaves alone, what it writes, and what it refuses. The drawings are pinned
// in test/perturb.snapshot.json, which the browser job compares too.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as moquette from "../src/index.js";
import { PATTERN_SHAPES } from "../src/catalogue.js";
import { bendDrawing } from "../src/bend.js";
import { sine } from "../src/sums.js";
import { renderLayout } from "../src/layouts.js";
import { frameOf } from "../src/moves.js";
import { bendingMove, fit, paint, region } from "../src/patterns.js";
import { moved } from "./perturb-moved.js";
import { listed } from "./listed.js";
import { pixel, pixelRows } from "./pixel.js";
import {
  bend,
  holesThatMeet,
  multiplied,
  LISTED,
  NAMES,
  pictures,
  printed,
  cutPictures,
} from "./perturb-cases.js";
import {
  cutDigestCases,
  digestCases,
  holedDigests,
  ownDigestCases,
  partedDigests,
} from "./perturb-render.js";

const {
  createGenerator,
  cutout,
  fill,
  ground,
  layers,
  lookup,
  over,
  param,
  PATTERNS,
  perturb,
  range,
  repeat,
  shape,
  solid,
  subdivide,
  toPng,
} = moquette;

const colours = {
  base: "#1d2a6b",
  a: "#ff9f1c",
  b: "#f2ee6a",
  c: "#e0368a",
  contrast: "#8fd3c8",
  ink: "#000000",
};
/** a pattern painted in a region of its own */
const drawn = (pattern, w = 160, h = 160, options = {}) =>
  paint(fit(pattern, w, h), region(0, 0, w, h), {
    colours,
    seed: "s",
    id: "r",
    patterns: PATTERNS,
    shapes: PATTERN_SHAPES,
    ...options,
  });
const still = (name, child) => perturb(name, { strength: 0 }, child);
const dots = layers(
  ground("base"),
  repeat({ across: 4 }, shape("circle", { size: 0.7, colour: "a" })),
);
const random = repeat(
  { across: 3 },
  shape("circle", { size: range(0.3, 0.9), colour: moquette.pick("a", "b") }),
);
const at = (x) => [range(0.2, 0.8), x];

// Bending must not drift between versions or engines: node test/perturb-render.js --refresh-perturb
const pinned = JSON.parse(
  readFileSync(new URL("./perturb.snapshot.json", import.meta.url), "utf8"),
);
const casesOf = (wanted) =>
  Object.fromEntries(
    Object.entries(pinned).filter(
      ([name]) =>
        (/^(own|holes|around|engrave|lift|pieces|darkness): /.exec(name)?.[1] ??
          "") === wanted,
    ),
  );
const bentCases = digestCases();
test("the pinned snapshot holds each bent drawing, and no other", () => {
  assert.deepEqual(
    bentCases.map(([name]) => name).sort(),
    Object.keys(casesOf("")).sort(),
  );
});
for (const [name, digested] of bentCases)
  test(`bent drawings match the pinned snapshot: ${name}`, () => {
    assert.equal(digested(), pinned[name]);
  });
const ownCases = ownDigestCases();
test("the pinned snapshot holds each drawing bent by a look's own perturbations, and no other", () => {
  assert.deepEqual(
    ownCases.map(([name]) => name).sort(),
    Object.keys(casesOf("own")).sort(),
  );
});
for (const [name, digested] of ownCases)
  test(`drawings bent by a look's own perturbations match the pinned snapshot: ${name}`, () => {
    assert.equal(digested(), pinned[name]);
  });
test("drawings with holes match the pinned snapshot", () => {
  assert.deepEqual(holedDigests(), casesOf("holes"));
});
test("drawings whose patterns part round a sheet match the pinned snapshot", () => {
  assert.deepEqual(partedDigests(), casesOf("around"));
});
const inPieces = cutDigestCases();
test("the pinned snapshot holds each drawing in pieces, and no other", () => {
  assert.deepEqual(
    inPieces.map(([name]) => name).sort(),
    Object.keys(casesOf("pieces")).sort(),
  );
});
for (const [name, digested] of inPieces)
  test(`drawings in pieces match the pinned snapshot: ${name}`, () => {
    assert.equal(digested(), pinned[name]);
  });

const defaults = (name) => moquette.PERTURBATIONS[name].settings;
test("a perturbation that moves nothing writes its child's own bytes", () => {
  const sizes = [
    [160, 160],
    [50, 160],
    [480, 20],
  ];
  for (const [pattern, child] of Object.entries(PATTERNS))
    if (
      !moquette.isOpen?.(pattern) &&
      !JSON.stringify(child).includes("$motif")
    )
      for (const [w, h] of sizes)
        assert.equal(
          drawn(still("comb", child), w, h),
          drawn(child, w, h),
          `${pattern} at ${w}×${h}`,
        );
  // a mirror has no strength
  const stilled = NAMES.filter((name) => "strength" in defaults(name));
  for (const name of stilled) {
    const same = (wrap, what) =>
      assert.equal(
        drawn(wrap((x) => still(name, x))),
        drawn(wrap((x) => x)),
        `${name} ${what}`,
      );
    same((p) => p(random), "alone");
    same((p) => repeat({ across: 2 }, p(random)), "in a lattice");
    same(
      (p) => layers(ground("b"), p({ ...random, key: "k" }), random),
      "in layers, its child keyed",
    );
    same((p) => layers(ground("b"), p(random), random), "in layers");
    same((p) => subdivide({ depth: 3, clip: true }, p(dots)), "in blocks");
    same((p) => shape("hexagon", {}, p(dots)), "in a shape");
    same((p) => p(p(random)), "twice");
    same((p) => p(PATTERNS.carpet), "round a pattern drawn by name");
  }
  // `opacity` and `when` are written round the child, as its own are
  assert.equal(
    drawn({ ...still("comb", random), opacity: 0.4 }),
    drawn({ ...random, opacity: 0.4 }),
  );
  assert.equal(
    drawn({ ...still("comb", random), when: false }),
    drawn({ ...random, when: false }),
  );
  for (const overprint of ["inks", "all"])
    assert.equal(
      bend(moquette, still("stir", dots), [160, 160], { overprint }),
      bend(moquette, dots, [160, 160], { overprint }),
    );
  // one whose strength a value gives moves nothing when the value is 0
  assert.equal(
    drawn(perturb("stir", { strength: param("n", 0) }, random)),
    drawn(random),
  );
});

test("a perturbation that moves nothing isn't counted, and needs only its strength", () => {
  const count = (pattern) => {
    const budget = { n: 0 };
    drawn(pattern, 160, 160, { budget });
    return budget;
  };
  assert.deepEqual(count(still("comb", dots)), count(dots));
  assert.equal(count(perturb("comb", {}, dots)).n > count(dots).n, true);
  // a setting only a move left out would use isn't worked out, so it isn't refused
  const wrong = param("wrong");
  for (const [name, settings] of [
    ["tine", { along: wrong, reach: wrong }],
    ["comb", { spacing: wrong, at: [0.5, wrong], alternate: wrong }],
    ["wave", { length: wrong }],
    ["stir", { at: wrong, radius: wrong, reach: wrong }],
    ["fisheye", { at: wrong, radius: wrong }],
    ["tilt", { at: wrong }],
  ])
    for (const value of [0, -1, "x"]) {
      const params = { params: { wrong: value } };
      const bent = (strength) =>
        drawn(perturb(name, { ...settings, strength }, dots), 160, 160, params);
      assert.equal(bent(0), drawn(dots), name);
      if (value === "x") assert.throws(() => bent(1), /must be/, name);
    }
});

test("nothing is bent only to find the inks of a node that overprints 'all'", () => {
  // one ink, so one film, with the base in it: what a bend of the pattern by itself takes
  const inked = perturb("comb", {}, dots);
  const work = (overprint) => {
    const budget = { n: 0 };
    renderLayout(fill("s", overprint ? { overprint } : {}), 160, 160, {
      name: "one",
      path: ["layouts", "one"],
      design: { patterns: { s: "p" }, seed: 1 },
      seed: 1,
      colours,
      params: {},
      content: {},
      text: {},
      idPrefix: "x",
      pattern: () => inked,
      paintOpts: {
        patterns: PATTERNS,
        shapes: PATTERN_SHAPES,
        params: {},
        budget,
      },
    });
    return budget.work;
  };
  assert.ok(work() > 0);
  assert.equal(work("all"), work());
});

test("strength 0 is the child in a grid of cells", () => {
  const cells = { grid: [3, 3] },
    blocks = subdivide({ depth: 3, min: 1, ruleColour: "c" }, dots);
  assert.equal(
    bend(moquette, still("wave", blocks), [160, 160], cells),
    bend(moquette, blocks, [160, 160], cells),
  );
});

test("each pinned picture is within its recorded number of characters", () => {
  // raw, before any compression; a writer that says the same in less lowers these
  const recorded = {
    "seigaiha, comb": 6477,
    "seigaiha, stir": 49762,
    "asanoha, comb": 5007,
    "hankin-8, stir": 4305,
    "checker, comb": 928,
    "seigaiha, comb, overprint all": 10514,
    "seigaiha, drop": 31333,
    "seigaiha, sprinkle": 50753,
    "stripes, sprinkle": 5100,
    "seigaiha, around a label": 49209,
    "seigaiha, wrap 4": 5897,
    "seigaiha, wrap 8": 8764,
    "carpet, wrap 4": 17555,
    "hankin-8, wrap 6": 3052,
    "rosette-12, wrap 4": 5583,
    "checker, wrap 4": 1119,
    "target, wrap 4": 8364,
    "truchet, wrap 4": 4885,
    "mondrian, wrap 4": 3152,
  };
  const now = Object.fromEntries(
    Object.entries(pictures(moquette)).map(([k, svg]) => [k, svg.length]),
  );
  assert.deepEqual(Object.keys(now), Object.keys(recorded));
  for (const [k, most] of Object.entries(recorded))
    assert.ok(now[k] <= most, `${k} is ${now[k]}, more than ${most}`);
});
const inPieceSizes = {
  "seigaiha, slices": 11462,
  "seigaiha, rings": 17030,
  "seigaiha, bookmatch": 3220,
  "seigaiha, kaleidoscope": 5215,
  "seigaiha, slices, stir": 123321,
  "seigaiha, rings, kaleidoscope": 12907,
  "checker, slices, wrap": 21194,
  "seigaiha, wrap, slices": 18690,
  "seigaiha, rings in cells": 70498,
  "seigaiha, kaleidoscope in cells": 11876,
};
for (const [name, draw] of Object.entries(cutPictures(moquette)))
  test(`each picture in pieces is within its recorded number of characters: ${name}`, () => {
    const { length } = draw();
    assert.ok(length <= inPieceSizes[name], `${length}`);
  });

test("nested perturbations are one list of moves, the inner made first", () => {
  const stir = (x) => perturb("stir", { at: [0.3, 0.4] }, x),
    comb = (x) => perturb("comb", {}, x);
  assert.notEqual(drawn(stir(comb(dots))), drawn(comb(stir(dots))));
  // a table, or a perturbation that moves nothing, between them changes nothing
  assert.equal(
    drawn(stir(lookup("n", {}, comb(dots)))),
    drawn(stir(comb(dots))),
  );
  assert.equal(drawn(stir(still("wave", comb(dots)))), drawn(stir(comb(dots))));
  // one round another leaves the inner's random numbers as they were
  const inner = perturb("stir", { at: at(0.5) }, dots);
  assert.equal(drawn(still("comb", inner)), drawn(inner));
  // so small a move draws nothing else
  assert.equal(
    drawn(perturb("tilt", { strength: 1e-9, at: at(0.5) }, inner)),
    drawn(inner),
  );
});

test("a random setting is one number for the node, its child's randomness its own", () => {
  const strength = range(0.05, 0.3),
    bent = perturb("comb", { strength }, random);
  assert.equal(drawn(bent), drawn(bent));
  assert.notEqual(drawn(bent), drawn(bent, 160, 160, { seed: "t" }));
  const each = (across) =>
    drawn(repeat({ across }, perturb("comb", { strength }, ground("a"))));
  // cells bent differently aren't copies, and those beside the region aren't drawn
  assert.ok(!each(2).includes("<use"));
  assert.equal(each(2).match(/<g clip-path[^>]*fill/g).length, 4);
});

test("alike cells bent alike are drawn once", () => {
  const svg = drawn(repeat({ across: 4 }, perturb("wave", {}, dots)));
  assert.equal(svg.match(/<clipPath/g).length, 2); // the region's and the cell's
  assert.ok(svg.includes("<use"));
});

test("a stroke is bent along its middle line, its width and dashes kept", () => {
  const line = moquette.line(
    [
      [-0.5, 0],
      [0.5, 0],
    ],
    {
      width: 0.05,
      colour: "a",
      dash: [0.1, 0.05],
    },
  );
  // but for what SVG takes a line to have when it doesn't say
  const strokes = (svg) =>
    svg
      .match(/stroke-[a-z]+="[^"]*"/g)
      .filter((said) => !/"(miter|butt)"/.test(said));
  const bent = strokes(drawn(perturb("wave", { along: 90 }, line)));
  assert.deepEqual(bent, strokes(drawn(line)));
  assert.equal(bent.length, 2);
});

test("what a stroke does out of sight shows nothing in the region, its corners' reach included", async () => {
  // lines out of sight are drawn straight, and make corners of their own, whose points can reach back into the region
  const move = ([x, y]) => [x + 9 * sine(y / 7), y + 9 * sine(x / 8)];
  const stroked =
    '<path d="M84 -36L90 43L10 -37L77 -8Z" fill="none" stroke="#000" stroke-width="16"/>';
  const seen = async (box) => {
    const svg = bendDrawing(stroked, {
      move,
      finest: Number.POSITIVE_INFINITY,
      box,
      clip: null,
      newId: () => "",
      written: () => {},
    });
    const png = await toPng(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60">${svg}</svg>`,
      { width: 240 },
    );
    return { svg, rows: pixelRows(png) };
  };
  const whole = await seen([-300, -300, 360, 360]),
    cut = await seen([0, 0, 60, 60]);
  assert.ok(cut.svg.length < whole.svg.length);
  let wrong = 0;
  whole.rows.forEach((row, y) => {
    row.forEach((n, x) => {
      if (Math.abs(n - cut.rows[y][x]) > 64) wrong++;
    });
  });
  assert.equal(wrong, 0);
});

test("the node clips to its cell, its edge unbent", () => {
  const svg = drawn(repeat({ across: 2 }, perturb("stir", {}, ground("a"))));
  assert.match(svg, /<clipPath id="[^"]+"><path d="M-0?\.25/);
  // the whole of a region is clipped already
  assert.equal(
    drawn(perturb("stir", {}, ground("a"))).match(/clipPath id/g).length,
    1,
  );
});

/** patterns by name, whose ink overprints all and is bent twice */
const bentTwice = () => {
  // the ink is larger than its cell, and is cut at the cell's edge
  const cell = layers(
    ground("b"),
    cutout({ shape: "square", size: 1.4, colour: "a", overprint: "all" }),
  );
  const twice = perturb(
    "wave",
    { strength: 0.05 },
    repeat({ across: 2 }, perturb("stir", {}, cell)),
  );
  // once more in cells of its own, and those bent as well, in a region that leaves some out
  const cells = repeat({ across: 2 }, twice);
  const region = shape("circle", { size: 0.8 }, perturb("wave", {}, cells));
  // an ink with an opacity is a group
  const faint = { shape: "square", size: 1.4, overprint: "all", opacity: 0.5 };
  const faintTwice = perturb(
    "wave",
    {},
    repeat({ across: 2 }, perturb("stir", {}, cutout(faint))),
  );
  return {
    "in cells": twice,
    "in cells of cells": cells,
    "in a region bent again": perturb("wave", { strength: 0.05 }, region),
    "with an opacity": repeat({ across: 2 }, faintTwice),
  };
};
for (const [name, pattern] of Object.entries(bentTwice()))
  test(`an ink that overprints 'all', bent twice, keeps the clip it was first bent in: ${name}`, () => {
    const svg = bend(moquette, pattern, [160, 160]);
    const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length);
    for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g))
      assert.ok(ids.includes(id), `${id} is in the drawing`);
    for (const [tag] of svg.matchAll(/<[a-z][^>]*>/gi)) {
      const names = [...tag.matchAll(/ ([\w:-]+)="/g)].map((m) => m[1]);
      assert.equal(new Set(names).size, names.length, tag);
    }
  });

test("an ink that overprints 'all', bent twice, doesn't reach the cell beside its own", async () => {
  // it would multiply again there
  const svg = bend(moquette, bentTwice()["in cells"], [160, 160]);
  // the picture is read once, not for each pixel
  const rows = pixelRows(await toPng(svg, { width: 160 }));
  for (let y = 2; y < 160; y += 4)
    for (let x = 2; x < 160; x += 4) {
      const seen = rows[y].subarray(x * 4, x * 4 + 4);
      assert.ok(seen[1] >= 130, `${seen} at ${x}, ${y}`);
    }
});

test("an ink that overprints 'all' inside a bend multiplies with what is under it, and holes that meet are cut", async () => {
  for (const { svg, points } of [
    ...multiplied(moquette),
    ...holesThatMeet(moquette),
  ]) {
    const png = await toPng(svg, { width: 160 });
    for (const [x, y, colour] of points)
      pixel(png, x, y)
        .slice(0, 3)
        .forEach((n, i) => {
          assert.ok(
            Math.abs(n - colour[i]) <= 3,
            `${pixel(png, x, y)} at ${x}, ${y}, expected ${colour}`,
          );
        });
  }
});

test("films are bent with the rest: each pixel is the unbent drawing's, moved", async () => {
  // a turn about the middle is undone by the turn the other way
  const back = { name: "stir", settings: { strength: -60 } };
  for (const overprint of ["inks", "all"])
    for (const node of [{}, { overprint }]) {
      const pattern = printed(moquette, overprint),
        flat = bend(moquette, pattern, [160, 160], node),
        bent = bend(
          moquette,
          perturb("stir", { strength: 60 }, pattern),
          [160, 160],
          node,
        );
      const wrong = await moved(flat, bent, back, 160);
      assert.ok(wrong < 0.01, `${overprint}: ${wrong} of the drawing differs`);
    }
});

test("toPng draws a bent pattern", async () => {
  const png = await toPng(
    bend(moquette, perturb("tilt", {}, PATTERNS.checker), [160, 160]),
    { width: 160 },
  );
  assert.equal(pixelRows(png).length, 160);
  // a tilt draws the edge in, and the checks go on past it
  assert.deepEqual(pixel(png, 2, 2).slice(0, 3), [0x1d, 0x2a, 0x6b]);
});

test("small, thin and empty regions draw or draw nothing", () => {
  for (const name of NAMES) {
    const bent = perturb(name, {}, dots);
    for (const [w, h] of [
      [4, 4],
      [2, 200],
      [400, 3],
    ])
      assert.ok(!/NaN|Infinity/.test(drawn(bent, w, h)), `${name} ${w}×${h}`);
    assert.equal(drawn(bent, 0, 100), "");
  }
  // the other way below 0, and about a place outside the region
  assert.ok(drawn(perturb("stir", { strength: -90, at: [2, -1] }, dots)));
});

test("every point an outline is followed to counts towards the limit, and each move of it", () => {
  const budget = { n: 0 };
  const move = bendingMove(
    frameOf({ w: 100, h: 100, m: [1, 0, 0, 1, 0, 0] }),
    [(p) => p, (p) => p, (p) => p],
    { budget },
  );
  for (let i = 0; i < 5; i++) move([i, i]);
  assert.equal(budget.work, 5 * (10 + 3));
});

test("each character of bent path data counts towards the limit, so a drawing of noise is refused", () => {
  let characters = 0;
  const svg = bendDrawing(
    '<path d="M5 5H35V35Z" fill="#000"/><path d="M5 20H35" stroke="#000"/>',
    {
      move: ([x, y]) => [x + 3 * sine(y * 9), y],
      finest: Number.POSITIVE_INFINITY,
      box: [0, 0, 40, 40],
      clip: null,
      newId: () => "",
      written: (n) => {
        characters += n;
      },
    },
  );
  const data = [...svg.matchAll(/ d="([^"]*)"/g)].map((m) => m[1]);
  assert.equal(data.length, 2);
  assert.equal(characters, data.join("").length);
  // the points of this one alone, with what is counted already, would stay within the limit
  assert.throws(
    () =>
      drawn(perturb("stir", { strength: 1e9 }, PATTERNS.dots), 60, 60, {
        budget: { n: 0, work: 20_000_000 },
      }),
    /passes the limit on work/,
  );
});

test("bending past the limit on work is refused, naming the layout and the pattern", () => {
  // the count two bends together pass, and one doesn't, on top of work already done
  const one = { n: 0 };
  const bent = perturb("comb", {}, dots);
  drawn(bent, 160, 160, { budget: one });
  assert.ok(one.work > 0);
  const near = () => ({
    budget: { n: 0, work: 40_000_000 - one.work },
    where: 'layout "cover"',
    named: "marbled",
  });
  assert.ok(drawn(bent, 160, 160, near()));
  assert.throws(() => drawn(layers(bent, bent), 160, 160, near()), {
    message:
      'layout "cover": bending passes the limit on work for one drawing (40,000,000), at patterns.marbled; lower across or depth, or bend less of the drawing',
  });
});

const looks = (pattern) => ({
  palette: { colours },
  patterns: { p: pattern },
  layouts: { one: over(solid("base"), fill("s")) },
  sizes: { one: [100, 100] },
});
const refusal = (node) => {
  try {
    const gen = createGenerator(looks(node));
    const [item] = gen.compose([{ id: "x" }]).collection;
    gen.draw(item, "one");
  } catch (e) {
    return e.message;
  }
  return null;
};

test("what a perturb can't take is refused where it is written", () => {
  const p = (name, settings, extra) => ({
    ...perturb(name, settings, dots),
    ...extra,
  });
  const cases = [
    [
      p("combe", {}),
      'patterns.p.name: "combe" is not a perturbation; the library has tine, comb, wave, stir, fisheye, tilt, curls, drift, drop, sprinkle, wrap, engrave, lift, slices, rings, bookmatch, kaleidoscope',
    ],
    [
      p("toString", {}),
      'patterns.p.name: "toString" is not a perturbation; the library has tine, comb, wave, stir, fisheye, tilt, curls, drift, drop, sprinkle, wrap, engrave, lift, slices, rings, bookmatch, kaleidoscope',
    ],
    [
      p("comb", { sharp: 1 }),
      'patterns.p.settings: "comb" has no setting "sharp"; its settings are along, at, spacing, strength, reach, alternate',
    ],
    [
      p("comb", {}, { key: "k" }),
      "patterns.p.key: perturb takes no key; give it to the child",
    ],
    [
      p("comb", { strength: "lots" }),
      `patterns.p.settings.strength: comb's strength must be a number, not "lots"`,
    ],
    [
      p("comb", { alternate: 1 }),
      "patterns.p.settings.alternate: comb's alternate must be true or false, not 1",
    ],
    [
      p("stir", { at: 0.5 }),
      "patterns.p.settings.at: stir's at must be a place, [x, y], not 0.5",
    ],
    [
      p("stir", { at: [0.5, "x"] }),
      `patterns.p.settings.at[1]: stir's at must be a number, not "x"`,
    ],
    [
      p("comb", { spacing: 0 }),
      "patterns.p.settings.spacing: comb's spacing must be above 0, not 0",
    ],
    [
      p("comb", { spacing: moquette.cycle(0.2, -1) }),
      "patterns.p.settings.spacing: comb's spacing must be above 0, not -1",
    ],
    [
      p("stir", { radius: -1 }),
      "patterns.p.settings.radius: stir's radius must be 0 or more, not -1",
    ],
    [
      p("comb", { strength: { relief: "ramp", along: 90 } }),
      `patterns.p.settings.strength: ramp has no option "along"; its options are of, from, to`,
    ],
    [
      p("comb", { spacing: { relief: "ramp", along: 90 } }),
      "patterns.p.settings.spacing: comb's spacing must be one number for the whole region, not a relief",
    ],
    [
      p("comb", { strength: moquette.cycleBy("copy", 0.1, 0.2) }),
      /patterns\.p\.settings\.strength.*copy/,
    ],
    // what is given is shown, cut short when it is long
    [
      p("stir", { at: Array.from({ length: 1000 }, () => 0) }),
      `patterns.p.settings.at: stir's at must be a place, [x, y], not [${"0,".repeat(38)}...`,
    ],
    [{ type: "perturb", name: "comb" }, /patterns\.p: .*child/],
  ];
  for (const [node, message] of cases) {
    const got = refusal(node);
    if (message instanceof RegExp) assert.match(got ?? "drawn", message);
    else assert.equal(got, message);
  }
  assert.match(
    refusal(p(moquette.pick("comb", "stir"), {})),
    /perturb's name must be written plainly/,
  );
  // settings may be left out, or one of them
  assert.equal(refusal({ type: "perturb", name: "comb", child: dots }), null);
  assert.equal(refusal(p("comb", { strength: undefined })), null);
});

test("draw refuses what a param gives, naming the layout and the pattern", () => {
  const gen = createGenerator(
    looks(
      perturb(
        "comb",
        { strength: param("n", 0), spacing: param("gap", 0.25) },
        dots,
      ),
    ),
  );
  assert.deepEqual(gen.reads.one.params, {
    gap: { required: false, default: 0.25 },
    n: { required: false, default: 0 },
  });
  const [item] = gen.compose([{ id: "x" }]).collection;
  const with_ = (params) => () =>
    gen.draw({ ...item, params }, "one", { id: "x" });
  assert.throws(with_({ n: "lots" }), {
    message: `layout "one": patterns.p: comb's strength must be a number, not "lots"`,
  });
  assert.throws(with_({ n: 0.1, gap: 0 }), {
    message: `layout "one": patterns.p: comb's spacing must be above 0, not 0`,
  });
  assert.notEqual(with_({ n: 0.1 })().svg, with_({ n: 0.2 })().svg);
  assert.equal(with_({ n: 0 })().svg, with_({})().svg);
  // an amount that is a number can still take a point past the last one
  const far = perturb("tine", { strength: Number.MAX_VALUE }, dots);
  assert.throws(() => bend(moquette, far, [160, 160]), {
    message:
      'layout "one": patterns.drawn: perturb moves a point beyond the largest number there is; give it a smaller strength',
  });
});

test("changes lists nothing at strength 0, and the item above it", () => {
  const plain = createGenerator(looks(dots)),
    { collection } = plain.compose([{ id: "x" }]);
  const next = (strength) =>
    createGenerator(looks(perturb("comb", { strength }, dots)));
  assert.deepEqual(plain.changes(collection, next(0)), listed());
  assert.deepEqual(
    plain.changes(collection, next(0.1)),
    listed([{ id: "x", layouts: ["one"], problems: [] }]),
  );
  assert.deepEqual(next(0.1).vocabulary.perturbations, LISTED);
  // geometry reports what it did, and a design gains nothing
  assert.deepEqual(
    next(0.1).geometry(collection[0], "one"),
    plain.geometry(collection[0], "one"),
  );
  assert.deepEqual(next(0.1).compose([{ id: "x" }]).collection, collection);
});
