import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  byVariant,
  loadFont,
  lookup,
  param,
  pick,
  once,
  range,
  shared,
  cycle,
  cycleBy,
  chance,
  over,
  split,
  solid,
  fill,
  cutout,
  text,
  box,
  anchor,
  layers,
  ground,
  repeat,
  shape,
  toPng,
} from "../src/index.js";
import { pixel } from "./pixel.js";
import { accentRoles } from "./look-roles.js";

// A cutout sized [w, h], placed, shaped and turned by values, and turned or mirrored with everything it holds. The
// fixtures are the covers of a small magazine
const palette = {
  colours: {
    cream: "#f4f1ea",
    navy: "#1d2a6b",
    red: "#d7261e",
    yellow: "#f5c518",
    teal: "#0fa3a3",
    black: "#161616",
  },
};
const inks = {
  ink: "#161616",
  left: "#ff0000",
  right: "#0000ff",
  white: "#ffffff",
};
const font = loadFont(
  readFileSync(
    new URL("../examples/fonts/ArchivoBlack-Regular.ttf", import.meta.url),
  ),
);
const W = 740,
  H = 1050;
const make = (cover, extra = {}) =>
  createGenerator({
    palette,
    roles: accentRoles(3, inks),
    fonts: { display: font },
    layouts: { cover },
    sizes: { cover: [W, H] },
    ...extra,
  });
const items = (gen, n = 1, fields = {}) =>
  gen.compose(Array.from({ length: n }, (_, i) => ({ id: `n${i}`, ...fields })))
    .collection;
const refused = (cover, message, extra) =>
  assert.throws(() => make(cover, extra), message);
// a layout's drawing and geometry, for its first item
const both = (cover, fields = {}, extra = {}) => {
  const gen = make(cover, extra),
    [item] = items(gen, 1, fields);
  return {
    svg: gen.draw(item, "cover", { id: "t" }).svg,
    anchors: gen.draw(item, "cover").anchors,
    regions: gen.geometry(item, "cover").regions,
  };
};
const applied = ([a, b, c, d, e, f], x, y) => [
  a * x + c * y + e,
  b * x + d * y + f,
];
const near = (got, want, by = 0.02) =>
  got.forEach((n, i) => {
    assert.ok(Math.abs(n - want[i]) <= by, `${got} is not ${want}`);
  });
// a built shape that keeps its proportions, and one that doesn't
const userShapes = {
  sun: { parts: [{ shape: "star(8,3)" }, { shape: "circle", size: 0.8 }] },
  step: {
    parts: [
      { shape: "square", size: [1, 0.5], at: [0.5, 0.75] },
      { shape: "square", size: [0.5, 1], at: [0.25, 0.5] },
    ],
  },
};

test("a cutout sized [w, h] takes fractions of its region's width and height; [1, 1] is the region, edge to edge", () => {
  const at = (opts, child) =>
    both(cutout({ shape: "square", ...opts }, child)).regions;
  const [whole] = at({ size: [1, 1] });
  assert.equal(whole.outline, `M0 0L${W} 0L${W} ${H}L0 ${H}Z`);
  assert.deepEqual(whole.box, [0, 0, W, H]);
  assert.deepEqual(at({ size: [0.75, 0.5] })[0].box, [92.5, 262.5, 555, 525]);
  assert.deepEqual(
    at({ size: [0.5, 0.2], at: [0.25, 0.1] })[0].box,
    [0, 0, 370, 210],
  );
  // a fill covers 1.2 × each side; another child, the outline's bounding box
  assert.deepEqual(
    at({ size: [0.5, 0.5] }, fill("main"))[1].box,
    [148, 210, 444, 630],
  );
  assert.deepEqual(
    at({ size: [0.5, 0.5] }, solid("a"))[1].box,
    [185, 262.5, 370, 525],
  );
  // other shapes that don't keep their proportions, a built one included
  const step = both(
    cutout({ shape: "step", size: [1, 1] }),
    {},
    { userShapes },
  );
  assert.deepEqual(step.regions[0].box, [0, 0, W, H]);
  // a number is still a fraction of the shorter side, and a size below 0 from a value counts as 0
  assert.deepEqual(at({ size: 1 })[0].box, [0, 155, 740, 740]);
  assert.deepEqual(
    at({ size: [range(-2, -1), 0.5] })[0].box,
    [370, 262.5, 0, 525],
  );
});

test("[w, h] is refused when the generator is made if any shape the cutout can name keeps its proportions", () => {
  const pair = (shape, extra) => [
    cutout({ shape, size: [1, 0.5] }),
    /layouts\.cover\.size: \[w, h\] can't size a cutout whose shape keeps its proportions \((.*)\)/,
    extra,
  ];
  refused(...pair("circle"));
  refused(...pair("star(5,2)"));
  refused(...pair("sun", { userShapes }));
  refused(...pair(pick("square", "circle", "semi")));
  assert.throws(
    () => make(cutout({ shape: pick("square", "circle"), size: [1, 0.5] })),
    /\(circle\); give one number/,
  );
  // given by a value, and written with values
  refused(
    cutout({ shape: "circle", size: lookup("k", { a: [1, 1] }, 0.5) }),
    /layouts\.cover\.size: \[w, h\]/,
  );
  // a window: any of the look's windows; and in a pattern's region
  refused(
    cutout({ size: [1, 1] }),
    /layouts\.cover\.size: \[w, h\].*\(circle\)/,
    { windows: ["square", "circle"] },
  );
  make(cutout({ size: [1, 1] }), { windows: ["square", "triangle"] });
  refused(fill("main"), /patterns\.mine\.child\.size: \[w, h\]/, {
    patterns: {
      mine: repeat({}, cutout({ shape: "circle", size: [1, 1] })),
    },
  });
  // a motif fills an open pattern's cutout
  const open = {
    patterns: { mine: repeat({}, cutout({ shape: "$motif", size: [1, 1] })) },
  };
  refused(fill("main"), /\(circle\)/, {
    ...open,
    motifs: ["square", "circle"],
  });
  make(fill("main"), { ...open, motifs: ["square"] });
  // a param's pair is known only when it is drawn
  const gen = make(cutout({ shape: "circle", size: param("size") }));
  const [item] = items(gen, 1, { params: { size: [1, 1] } });
  for (const call of ["draw", "geometry"])
    assert.throws(
      () => gen[call](item, "cover"),
      /layout "cover": cutout's size can't be \[w, h\] for "circle", which keeps its proportions/,
    );
  assert.ok(gen.draw({ ...item, params: { size: 0.5 } }, "cover").svg);
});

test("at and size can each be one value that gives the pair; one key draws one row of several lists", () => {
  const row = (...rows) => once(pick(...rows), "place");
  const gen = make(
    cutout({
      shape: row("square", "triangle", "diamond"),
      at: row([0.2, 0.2], [0.5, 0.5], [0.8, 0.8]),
      size: row(0.2, [0.5, 0.25], [1, 1]),
      mirror: row(false, "x", "y"),
    }),
  );
  const want = {
    square: [74, 136, 148, 148],
    triangle: [185, 393.75, 370, 262.5],
    diamond: [222, 315, 740, 1050],
  };
  const seen = new Set();
  for (const item of items(gen, 12)) {
    const [r] = gen.geometry(item, "cover").regions;
    seen.add(r.shape);
    assert.deepEqual(r.box, want[r.shape]);
    assert.deepEqual(
      r.transform?.slice(0, 4),
      {
        square: undefined,
        triangle: [-1, 0, 0, 1],
        diamond: [1, 0, 0, -1],
      }[r.shape],
    );
  }
  assert.equal(seen.size, 3);
  // a pair's own numbers are values too, in one given by a lookup as in one written out
  const chosen = make(
    cutout({
      shape: "square",
      at: lookup("grid", { chips: [param("x"), 0.5] }, [0.5, 0.5]),
      size: lookup("grid", { chips: [0.75, 0.5] }, 0.5),
    }),
  );
  const box = (params) =>
    chosen.geometry(items(chosen, 1, { params })[0], "cover").regions[0].box;
  assert.deepEqual(box({ grid: "chips", x: 0 }), [-277.5, 262.5, 555, 525]);
  assert.deepEqual(box({}), [185, 340, 370, 370]);
});

test("shape can be a value whose names are written in the look; a param and a name that isn't a shape are refused", () => {
  for (const shape of [
    pick("square", "arch"),
    once(pick("square", "arch"), "form"),
    shared(pick("square", "arch"), "form"),
    lookup("form", { a: "arch" }, "square"),
    lookup("form", { a: pick("arch", "semi") }, "square"),
  ]) {
    const gen = make(cutout({ shape }));
    for (const item of items(gen, 4)) {
      const [r] = gen.geometry(item, "cover").regions;
      assert.ok(["square", "arch"].includes(r.shape), r.shape);
      assert.ok(gen.draw(item, "cover").svg.includes(`d="${r.outline}"`));
    }
  }
  const bad = (shape, message) => refused(cutout({ shape }), message);
  bad(
    param("form"),
    /layouts\.cover\.shape: cutout's shape must be a shape's name, or a value whose names are written in the look \(lookup, byVariant, byChoice, byContrast, cycle, cycleBy, pick, once or shared\), not .*; a param can't give it/,
  );
  bad(param("form", "square"), /a param can't give it/);
  bad(pick("square", param("form")), /a param can't give it/);
  bad(range(0, 1), /cutout's shape must be a shape's name/);
  bad(chance(0.5), /cutout's shape must be a shape's name/);
  bad(pick("square", null), /cutout's shape must be .* not null/);
  bad(pick("square", "blob"), /layouts\.cover\.shape: "blob" is not a shape/);
  bad(cycle("square", "arch"), /cycle counts by "column", which isn't counted/);
  refused(
    cutout({ windowSlot: pick("window", "door") }),
    /cutout's windowSlot can't be a value node/,
  );
});

test("a turned or mirrored cutout reports its box, outline and anchor before the turn, with the matrix onto the page", () => {
  const { svg, anchors, regions } = both(
    cutout({
      shape: "half",
      at: [0.3, 0.22],
      size: 0.62,
      rotate: 180,
      anchor: "piece",
    }),
  );
  const transform = [-1, 0, 0, -1, 444, 462];
  assert.deepEqual(anchors.piece, {
    x: -7.4,
    y: 1.6,
    w: 458.8,
    h: 458.8,
    transform,
  });
  assert.deepEqual(regions[0].box, [-7.4, 1.6, 458.8, 458.8]);
  assert.deepEqual(regions[0].transform, transform);
  assert.equal(regions[0].outline, "M-7.4 1.6L451.4 1.6L-7.4 460.4Z");
  assert.ok(
    svg.includes(
      `<g transform="matrix(-1 0 0 -1 444 462)"><path d="${regions[0].outline}"`,
    ),
  );
  // mirrored, then turned clockwise: the right angle, at the top left, goes to the top right and then the bottom right
  const turned = both(
    cutout({ shape: "half", size: 1, mirror: "x", rotate: 90 }),
  ).regions[0];
  near(applied(turned.transform, 0, 155), [740, 895]);
  // without a turn there is none, and the drawing is the one without the options
  const plain = both(cutout({ shape: "half" }));
  for (const opts of [
    { rotate: 0, mirror: false },
    { mirror: null },
    { rotate: 360 },
    { rotate: once(0), mirror: param("m", false) },
  ])
    assert.deepEqual(both(cutout({ shape: "half", ...opts })), plain);
  assert.ok(!("transform" in plain.regions[0]) && !plain.svg.includes("<g"));
});

test("everything inside a turned cutout gives its place before the turn and one combined transform", () => {
  const inner = over(
    solid("a", { anchor: "ground" }),
    split("y", [
      [0.5, text({ field: "title", anchor: "title" })],
      ["*", anchor("foot")],
    ]),
    box({ at: [0, 0], size: [0.5, 0.5], anchor: "corner" }, solid("b")),
    cutout(
      { shape: "square", size: 0.5, rotate: -30, anchor: "inner" },
      solid("c", { anchor: "deep" }),
    ),
  );
  const fields = { text: { title: "Second Shift" } };
  const cover = (opts) =>
    over(
      cutout({ shape: "square", size: [0.8, 0.5], ...opts }, inner),
      solid("ink", { anchor: "after", when: true }),
    );
  const plain = both(cover({}), fields),
    turned = both(cover({ rotate: 30 }), fields);
  assert.equal(plain.regions.length, turned.regions.length);
  turned.regions.forEach((r, i) => {
    const { transform, ...rest } = r,
      { transform: before, ...was } = plain.regions[i];
    assert.deepEqual(rest, was);
    const within = r.path.includes("child") || r.type === "cutout";
    assert.equal(!!transform, within, r.path.join("."));
    // the inner cutout, turned back by the outer's angle, lies upright on the page
    if (before) near(transform.slice(0, 4), [1, 0, 0, 1], 1e-6);
  });
  const { after, ...held } = turned.anchors;
  assert.ok(!after.transform);
  assert.equal(Object.keys(held).length, 6);
  for (const [name, a] of Object.entries(held))
    assert.ok(a.transform, `${name} has a transform`);
  assert.deepEqual(held.inner.transform, held.deep.transform);
  // the drawing nests the two turns as groups
  assert.equal(turned.svg.match(/<g transform="matrix\(0\.866025 /g).length, 2);
});

test("a node that isn't drawn gives its box and transform, and no shape a value would have given", () => {
  const [r] = both(
    cutout({
      shape: pick("square", "arch"),
      size: 0.5,
      mirror: "y",
      when: false,
    }),
  ).regions;
  assert.deepEqual(r, {
    path: ["layouts", "cover"],
    type: "cutout",
    box: [185, 340, 370, 370],
    transform: [1, 0, 0, -1, 0, 1050],
    when: false,
  });
  const [named] = both(cutout({ shape: "arch", when: false })).regions;
  assert.equal(named.shape, "arch");
  const [window] = both(cutout({}), {}, { windows: ["arch"] }).regions;
  assert.ok(!("shape" in window));
});

test("a turned and mirrored cutout turns its child, its image, duotoned or not, and its stroke, in the PNG", async () => {
  // a picture with a red left half and a blue right half
  const halves = await toPng(
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="50" height="100" fill="#ff0000"/><rect x="50" width="50" height="100" fill="#0000ff"/></svg>',
  );
  const content = {
    halves: `data:image/png;base64,${Buffer.from(halves).toString("base64")}`,
  };
  const shades = `data:image/png;base64,${Buffer.from(
    await toPng(
      '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="50" height="100" fill="#000000"/><rect x="50" width="50" height="100" fill="#ffffff"/></svg>',
    ),
  ).toString("base64")}`;
  const two = split("x", [
    [0.5, solid("left")],
    ["*", solid("right")],
  ]);
  const RED = [255, 0, 0, 255],
    BLUE = [0, 0, 255, 255];
  const sides = async (opts, child, content) => {
    const gen = make(
      over(
        solid("white"),
        cutout(
          {
            shape: "square",
            size: 0.5,
            stroke: "ink",
            strokeWidth: 10,
            ...opts,
          },
          child,
        ),
      ),
      { sizes: { cover: [200, 200] } },
    );
    const png = await toPng(
      gen.draw(items(gen, 1, { content })[0], "cover").svg,
    );
    const at = (x, y) => pixel(png, x, y);
    return {
      left: at(70, 100),
      right: at(130, 100),
      up: at(100, 70),
      down: at(100, 130),
      edge: at(150, 100),
      out: at(100, 20),
      corner: at(100, 34),
    };
  };
  for (const [name, opts, child, given] of [
    ["a layout", {}, two],
    ["an image", { content: "halves" }, undefined, content],
    [
      "a duotoned image",
      { content: "halves", duotone: ["left", "right"] },
      undefined,
      { halves: shades },
    ],
    [
      "a duotoned image's part",
      { content: "halves", duotone: ["left", "right"] },
      undefined,
      { halves: { src: shades, show: [0.25, 0.25, 0.5, 0.5] } },
    ],
  ]) {
    const plain = await sides(opts, child, given);
    assert.deepEqual([plain.left, plain.right], [RED, BLUE], name);
    const mirrored = await sides({ ...opts, mirror: "x" }, child, given);
    assert.deepEqual([mirrored.left, mirrored.right], [BLUE, RED], name);
    // a quarter turn clockwise takes the left to the top, and mirroring comes first
    const quarter = await sides({ ...opts, rotate: 90 }, child, given);
    assert.deepEqual([quarter.up, quarter.down], [RED, BLUE], name);
    const flipped = await sides(
      { ...opts, rotate: 90, mirror: "x" },
      child,
      given,
    );
    assert.deepEqual([flipped.up, flipped.down], [BLUE, RED], name);
    assert.deepEqual(flipped.edge, [22, 22, 22, 255], `${name}: the stroke`);
    // an eighth of a turn: the corners point up, down and to the sides, 70.7 px from the centre
    const eighth = await sides({ ...opts, rotate: 45 }, child, given);
    assert.deepEqual([eighth.left, eighth.right], [RED, BLUE], name);
    assert.deepEqual(plain.corner, [255, 255, 255, 255], name);
    assert.notDeepEqual(eighth.corner, plain.corner, name);
    assert.deepEqual(eighth.out, [255, 255, 255, 255], name);
  }
});

test("text and a pattern in a turned cutout are drawn as without the turn, inside one group", () => {
  for (const [child, extra] of [
    [text({ field: "title", colour: "ink" })],
    [fill("main"), { patterns: ["dots"] }],
  ]) {
    const fields = { text: { title: "Second Shift" } };
    const draw = (opts) =>
      both(cutout({ shape: "arch", size: 0.6, ...opts }, child), fields, extra)
        .svg;
    const strip = (svg) =>
      svg.replace(/<svg[^>]*>|<\/svg>|<defs>.*<\/defs>/g, "");
    assert.equal(
      strip(draw({ rotate: 90, mirror: "x" })),
      `<g transform="matrix(0 -1 -1 0 895 895)">${strip(draw({}))}</g>`,
    );
  }
});

test("in a pattern's region a cutout takes a pair, a shape by the pattern's counters, rotate and mirror", () => {
  const svg = (opts, child, item = {}) => {
    const gen = make(fill("main"), {
      patterns: {
        mine: layers(
          ground("white"),
          repeat({ across: 2 }, cutout({ colour: "left", ...opts }, child)),
        ),
      },
      sizes: { cover: [200, 200] },
    });
    return gen.draw(items(gen, 1, item)[0], "cover").svg;
  };
  const paths = (s) =>
    [...s.matchAll(/<path d="([^"]+)" fill="#ff0000"\/>/g)].map((m) => m[1]);
  assert.ok(
    paths(svg({ shape: "square", size: [1, 0.5] })).includes(
      "M0 25L100 25L100 75L0 75Z",
    ),
  );
  // a turn is written into the paths, as a pattern's shapes are
  const turned = svg({ shape: "square", size: [1, 0.5], rotate: 90 });
  assert.ok(paths(turned).includes("M75 0L75 100L25 100L25 0Z"));
  assert.ok(!turned.includes("matrix("));
  // what it holds turns with it: the left half goes to the top
  const held = svg(
    { shape: "square", size: 1, rotate: 90 },
    split("x", [
      [0.5, solid("left")],
      ["*", solid("right")],
    ]),
  );
  assert.ok(paths(held).includes("M100 0L100 50L0 50L0 0Z"), held);
  // chosen by the pattern's counters
  const checked = paths(
    svg({ shape: cycleBy("checker", "square", "triangle"), size: 1 }),
  );
  assert.ok(checked.some((d) => d.split("L").length === 3));
  assert.ok(checked.some((d) => d.split("L").length === 4));
  assert.throws(() => svg({ shape: "square", content: "photo" }), /content/);
});

test("reads: a lookup in shape reaches its chosen entry's shape for an item, pick every shape; a fixed design refuses them", () => {
  const read = {
    userShapes: {
      wide: { parts: [{ shape: "square", size: [1, param("wide")] }] },
      tall: { parts: [{ shape: "square", size: [param("tall"), 1] }] },
    },
  };
  const gen = make(
    cutout({
      shape: lookup("form", { wide: "wide", tall: "tall" }),
      at: [param("x", 0.5), 0.5],
      size: lookup("grid", { chips: [1, 0.5] }, 1),
      rotate: param("tilt", 0),
      mirror: param("flip", false),
    }),
    read,
  );
  assert.deepEqual(Object.keys(gen.reads.cover.params).sort(), [
    "flip",
    "form",
    "grid",
    "tall",
    "tilt",
    "wide",
    "x",
  ]);
  const [item] = items(gen, 1, { params: { form: "wide" } });
  assert.deepEqual(
    gen.problems(item).map((p) => [p.field, p.problem]),
    [["wide", "missing"]],
  );
  for (const call of ["draw", "geometry"])
    assert.throws(
      () => gen[call]({ ...item, params: { form: "round" } }, "cover"),
      /has no entry for params "form" \("round"\)/,
    );
  const either = make(cutout({ shape: pick("wide", "tall") }), read);
  assert.deepEqual(
    either.problems(items(either, 1)[0]).map((p) => p.field),
    ["wide", "tall"],
  );
  // a fixed design reads nothing of the item, but its seed drives values
  const fixed = {
    fixed: {
      cover: {
        base: "cream",
        accents: ["navy", "red", "yellow"],
        contrast: "teal",
        patterns: {},
        seed: 1,
      },
    },
  };
  refused(
    cutout({ shape: lookup("form", { a: "arch" }, "square") }),
    /layouts\.cover\.shape: a lookup reads the item's param "form"/,
    fixed,
  );
  refused(
    cutout({ shape: "square", rotate: param("tilt", 0) }),
    /layouts\.cover\.rotate: a param reads the item's param "tilt"/,
    fixed,
  );
  const tilted = make(
    cutout({ shape: pick("square", "arch"), rotate: range(5, 9) }),
    fixed,
  );
  assert.match(tilted.draw({ id: "x" }, "cover").svg, /<g transform="matrix/);
});

test("a wrong constant is refused when the generator is made, naming the path; a value that gives one, when it is drawn", () => {
  const bad = (opts, message) =>
    refused(cutout({ shape: "square", ...opts }), message);
  bad(
    { size: [1] },
    /layouts\.cover\.size: cutout's size must be a number or \[w, h\] or "auto", not \[1\]/,
  );
  bad(
    { size: "big" },
    /cutout's size must be a number or \[w, h\] or "auto", not "big"/,
  );
  bad(
    { size: [1, "all"] },
    /layouts\.cover\.size\[1\]: must be a number, not "all"/,
  );
  bad(
    { size: [1, -0.5] },
    /layouts\.cover\.size\[1\]: must be 0 or more, not -0\.5/,
  );
  bad(
    { size: -1 },
    /layouts\.cover\.size: cutout's size must be 0 or more, not -1/,
  );
  bad(
    { size: pick([1, 1], [1, 2, 3]) },
    /must be a number or \[w, h\] or "auto", not \[1,2,3\]/,
  );
  bad({ at: [0.5] }, /layouts\.cover\.at: must be a point: \[x, y\]/);
  bad({ at: 0.5 }, /must be a point/);
  bad({ at: pick([0.5, 0.5], 0.5) }, /layouts\.cover\.at: must be a point/);
  bad({ at: pick([0.5, "top"]) }, /layouts\.cover\.at\[1\]: must be a number/);
  bad(
    { rotate: "left" },
    /layouts\.cover\.rotate: cutout's rotate must be a number, not "left"/,
  );
  bad(
    { mirror: "z" },
    /layouts\.cover\.mirror: "z" is not a choice for cutout's mirror; use one of x, y, or false or null for none/,
  );
  bad({ mirror: true }, /true is not a choice for cutout's mirror/);
  bad({ mirror: pick("x", "z") }, /"z" is not a choice/);
  const gen = make(
    cutout({
      shape: "square",
      at: param("at", [0.5, 0.5]),
      size: param("size", 0.5),
      rotate: param("rotate", 0),
      mirror: param("mirror", false),
    }),
  );
  const [item] = items(gen);
  for (const [params, message] of [
    [{ at: 1 }, /layout "cover": cutout's at must be a point: \[x, y\], not 1/],
    [{ at: [1] }, /layout "cover": cutout's at must be two numbers, not \[1\]/],
    [
      { at: [1, "x"] },
      /layout "cover": cutout's at\[1\] must be a number, not "x"/,
    ],
    [
      { size: [1, 2, 3] },
      /layout "cover": cutout's size must be two numbers, not \[1,2,3\]/,
    ],
    [
      { size: "big" },
      /layout "cover": cutout's size must be a number, not "big"/,
    ],
    [
      { rotate: "x" },
      /layout "cover": cutout's rotate must be a number, not "x"/,
    ],
    [
      { mirror: "z" },
      /layout "cover": cutout's mirror must be "x" or "y", or false or null for none, not "z"/,
    ],
  ])
    for (const call of ["draw", "geometry"])
      assert.throws(() => gen[call]({ ...item, params }, "cover"), message);
  // a size below 0 counts as 0
  const none = { ...item, params: { size: [-1, 0.5] } };
  assert.deepEqual(
    gen.geometry(none, "cover").regions[0].box,
    [370, 262.5, 0, 525],
  );
});

test("a pattern's shape still takes no pair", () => {
  refused(fill("main"), /shape's size must be a number, not \[1,1\]/, {
    patterns: { mine: shape("square", { size: [1, 1], colour: "a" }) },
  });
});

test("a pattern placed directly in a turned cutout, square or [w, h], covers 1.2 × each side and turns with it", () => {
  const extra = {
    patterns: { flat: ground("left"), dots: true },
    sizes: { cover: [400, 200] },
  };
  const child = fill({ pattern: "flat", key: "k" });
  const at = ["layouts", "cover", "child"];
  // the 1.2 × box each size gives, before the turn
  for (const [size, box] of [
    [0.5, [140, 40, 120, 120]],
    [
      [0.5, 0.5],
      [80, 40, 240, 120],
    ],
  ]) {
    const plain = both(cutout({ shape: "square", size }, child), {}, extra);
    const turned = both(
      cutout({ shape: "square", size, rotate: 90, mirror: "x" }, child),
      {},
      extra,
    );
    const strip = (svg) => svg.replace(/<\/?svg[^>]*>/g, "");
    assert.equal(
      strip(turned.svg),
      `<g transform="matrix(0 -1 -1 0 300 300)">${strip(plain.svg)}</g>`,
    );
    const [x, y, w, h] = box;
    assert.ok(
      plain.svg.includes(
        `<path d="M${x} ${y}L${x + w} ${y}L${x + w} ${y + h}L${x} ${y + h}Z" fill="#ff0000"/>`,
      ),
      plain.svg,
    );
    const region = { path: at, type: "fill", pattern: "flat", box };
    assert.deepEqual(plain.regions[1], region);
    assert.deepEqual(turned.regions[1], {
      ...region,
      transform: [0, -1, -1, 0, 300, 300],
    });
  }
});

test("in a pattern's region a pattern placed directly turns with its cutout, the turn written into its paths", () => {
  const svg = (opts) =>
    both(
      fill({ pattern: "mine" }),
      {},
      {
        patterns: {
          flat: ground("left"),
          mine: layers(
            ground("white"),
            repeat(
              { across: 2 },
              cutout({ shape: "square", ...opts }, fill({ pattern: "flat" })),
            ),
          ),
          dots: true,
        },
        sizes: { cover: [200, 200] },
      },
    ).svg;
  const boxes = (s) =>
    [...s.matchAll(/<path d="([^"]+)" fill="#ff0000"\/>/g)].map((m) => m[1]);
  // a cell is 100 × 100: 1.2 × each side is 120 × 60 for the pair and 60 × 60 for the number
  assert.ok(
    boxes(svg({ size: [1, 0.5] })).includes("M-10 20L110 20L110 80L-10 80Z"),
  );
  const turned = svg({ size: [1, 0.5], rotate: 90 });
  assert.ok(boxes(turned).includes("M80 -10L80 110L20 110L20 -10Z"), turned);
  assert.ok(!turned.includes("matrix("));
  assert.ok(
    boxes(svg({ size: 0.5, rotate: 90 })).includes("M80 20L80 80L20 80L20 20Z"),
  );
});

test("a run of more than two tones recolours the image of a turned and mirrored cutout, whole or a part, in the PNG", async () => {
  // black, middle grey and white, left to right
  const bars = `data:image/png;base64,${Buffer.from(
    await toPng(
      '<svg xmlns="http://www.w3.org/2000/svg" width="90" height="90"><rect width="30" height="90" fill="#000000"/><rect x="30" width="30" height="90" fill="#808080"/><rect x="60" width="30" height="90" fill="#ffffff"/></svg>',
    ),
  ).toString("base64")}`;
  const want = [
    [255, 0, 0],
    [255, 255, 255],
    [0, 0, 255],
  ];
  const gen = (turn) =>
    make(
      cutout({
        shape: "square",
        size: 0.5,
        content: "bars",
        duotone: ["left", "white", "right"],
        ...turn,
      }),
      { sizes: { cover: [200, 200] } },
    );
  for (const image of [bars, { src: bars, show: [0.1, 0.1, 0.8, 0.8] }])
    for (const [rotate, mirror] of [
      [0, false],
      [90, false],
      [30, "x"],
      [135, "y"],
    ]) {
      const g = gen({ rotate, mirror });
      const [item] = items(g, 1, { content: { bars: image } });
      const png = await toPng(g.draw(item, "cover").svg);
      // 30 to the left, at and 30 to the right of the centre, mirrored and then turned
      want.forEach((colour, i) => {
        const d = (i - 1) * 30 * (mirror === "x" ? -1 : 1),
          a = (rotate * Math.PI) / 180;
        const got = pixel(
          png,
          Math.round(100 + d * Math.cos(a)),
          Math.round(100 + d * Math.sin(a)),
        );
        assert.ok(
          colour.every((c, k) => Math.abs(c - got[k]) <= 3) && got[3] === 255,
          `${rotate}°, mirror ${mirror}, tone ${i}: ${got}, expected ${colour}`,
        );
      });
    }
});

test("a region keeps its pattern's name and its transform, and leaves out a name a value gives when it isn't drawn", () => {
  const extra = { patterns: ["dots", "stripes"] };
  const regions = (when) =>
    both(
      cutout(
        { shape: pick("square"), size: 0.5, mirror: "y" },
        over(
          fill({ pattern: pick("dots"), when }),
          fill({ pattern: "stripes", when }),
          cutout({ shape: pick("arch"), size: 0.5, when }),
        ),
      ),
      {},
      extra,
    ).regions;
  const names = (when) =>
    regions(when)
      .slice(2)
      .map(({ type, pattern, shape, transform, when: w }) =>
        JSON.parse(
          JSON.stringify({ type, pattern, shape, transform, when: w }),
        ),
      );
  const transform = [1, 0, 0, -1, 0, 1050];
  assert.deepEqual(names(true).slice(0, 3), [
    { type: "fill", pattern: "dots", transform },
    { type: "fill", pattern: "stripes", transform },
    { type: "cutout", shape: "arch", transform },
  ]);
  assert.deepEqual(names(false), [
    { type: "fill", transform, when: false },
    { type: "fill", pattern: "stripes", transform, when: false },
    { type: "cutout", transform, when: false },
  ]);
});

test("a ref, a pattern placed directly and a cutout's shape refuse a param by the same check, each by its own noun", () => {
  const given = (what, kind) =>
    new RegExp(
      `${what} must be a ${kind}'s name, or a value whose names are written in the look .*; a param can't give it`,
    );
  const x = param("x");
  refused(cutout({ shape: x }), given("cutout's shape", "shape"));
  refused(fill({ pattern: x }), given("fill's pattern", "pattern"));
  refused(
    { type: "panels", slots: [{ pattern: x }] },
    given("a panel's pattern", "pattern"),
  );
  refused(fill("main"), given("ref's name", "pattern"), {
    patterns: {
      mine: layers(ground("white"), { type: "ref", name: x, depth: 1 }),
    },
  });
});

test("one look names a pair's shapes, patterns placed directly and a run of tones, each refused by its path", () => {
  const cover = (opts, pattern = "dots") =>
    cutout(
      {
        shape: "square",
        size: [1, 0.5],
        content: "photo",
        duotone: ["left", { darkFirst: ["a", "b"] }, "right"],
        ...opts,
      },
      fill({ pattern }),
    );
  const extra = { patterns: ["dots"] };
  make(cover({}), extra);
  refused(cover({ shape: "circle" }), /cover\.size.*circle/, extra);
  refused(
    cover({ duotone: ["left", { darkFirst: ["a", "nope"] }, "right"] }),
    /cover\.duotone\[1\].*nope/,
    extra,
  );
  refused(cover({}, "nope"), /cover\.child\.pattern.*nope/, extra);
});

test("byVariant gives a cutout's shape, size, at, rotate and mirror, as a lookup does; each variant's [w, h] is checked with its shape", () => {
  const extra = {
    variants: { wide: {}, round: {} },
    defaultVariant: "round",
    sizes: { cover: [400, 200] },
  };
  const table = (wide, round) => byVariant({ wide }, round);
  const cover = (opts) => cutout({ colour: "left", ...opts });
  const gen = make(
    cover({
      shape: table("square", "circle"),
      size: table([0.5, 0.5], 0.4),
      at: table([0.25, 0.5], [0.5, 0.5]),
      rotate: table(90, 0),
      mirror: table("x", false),
    }),
    extra,
  );
  const plain = make(cover({ shape: "circle", size: 0.4 }), {
    sizes: { cover: [400, 200] },
  });
  const [item] = items(plain);
  const drawn = (variant) => {
    const one = { ...item, variant };
    return {
      svg: gen.draw(one, "cover", { id: "t" }).svg,
      region: gen.geometry(one, "cover").regions[0],
    };
  };
  const wide = drawn("wide"),
    round = drawn("round");
  assert.deepEqual(wide.region, {
    path: ["layouts", "cover"],
    type: "cutout",
    shape: "square",
    box: [0, 50, 200, 100],
    transform: [0, -1, -1, 0, 200, 200],
    outline: "M0 50L200 50L200 150L0 150Z",
  });
  assert.match(wide.svg, /<g transform="matrix\(0 -1 -1 0 200 200\)">/);
  // the other variant draws as a look with its entries written in place
  assert.equal(round.region.shape, "circle");
  assert.ok(!("transform" in round.region));
  assert.equal(round.svg, plain.draw(item, "cover", { id: "t" }).svg);

  // the pair is refused in the variant whose shape keeps its proportions, and only there
  refused(
    cover({
      shape: table("square", "circle"),
      size: table(0.4, [0.5, 0.5]),
    }),
    /^Error: variant "round": layouts\.cover\.size: .*keeps its proportions \(circle\)/,
    extra,
  );
  refused(
    cover({ shape: table("square", "nope") }),
    /^Error: variant "round": layouts\.cover\.shape: .*nope/,
    extra,
  );
  refused(
    cover({ shape: table("square", param("x")) }),
    /cutout's shape must be a shape's name.*a param can't give it/,
    extra,
  );
  // in the shape's place, a lookup's entry by the item's params is read as in any look
  const parts = [{ shape: "square", size: [1, param("tall")] }];
  const read = make(
    cover({
      shape: table(lookup("form", { slab: "slab" }, "circle"), "circle"),
    }),
    { ...extra, userShapes: { slab: { parts } } },
  );
  assert.deepEqual(Object.keys(read.reads.cover.variants.wide.params).sort(), [
    "form",
    "tall",
  ]);
  assert.deepEqual(read.reads.cover.variants.round.params, {});
});
