// `perturb` round a fill in a layout: it bends whatever pattern the fill draws, and is otherwise the fill it holds. The
// drawings are pinned with those of patterns, in test/perturb.snapshot.json.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as moquette from "../src/index.js";
import { renderLayout } from "../src/layouts.js";
import { listed } from "./listed.js";
import { moved } from "./perturb-moved.js";

const {
  byVariant,
  createGenerator,
  cutout,
  cycle,
  fill,
  ground,
  layers,
  lookup,
  over,
  param,
  PATTERNS,
  perturb,
  range,
  rays,
  repeat,
  shape,
  solid,
  split,
  subdivide,
} = moquette;

const colours = {
  base: "#1d2a6b",
  a: "#ff9f1c",
  b: "#f2ee6a",
  under: "#8fd3c8",
  contrast: "#e0368a",
  ink: "#000000",
};
const dots = layers(
  ground("base"),
  repeat({ across: 4 }, shape("circle", { size: 0.7, colour: "a" })),
);
const random = repeat(
  { across: 3 },
  shape("circle", { size: range(0.3, 0.9), colour: moquette.pick("a", "b") }),
);
// one that doesn't repeat, so it is tiled in a long region
const rayed = layers(
  ground("b"),
  rays({ count: 12, colour: cycle("a", null) }),
);
const blocks = subdivide({ depth: 3 }, dots);

const maker = (layout, pattern = dots, size = [160, 160], extra = {}) =>
  createGenerator({
    palette: { colours },
    roles: Object.fromEntries(
      Object.keys(colours).map((n) => [n, { from: [n] }]),
    ),
    patterns: { p: pattern },
    layouts: { one: layout },
    sizes: { one: size },
    ...extra,
  });
const itemOf = (gen, more = {}) => ({
  ...gen.compose([{ id: "x" }]).collection[0],
  ...more,
});
const drawn = (layout, pattern, size, more, extra) => {
  const gen = maker(layout, pattern, size, extra);
  return gen.draw(itemOf(gen, more), "one", { id: "x" }).svg;
};
const stir = (child, settings = {}) => perturb("stir", settings, child);

// where a fill can stand, and what it can take
const PLACES = {
  alone: (f) => f,
  "over a colour": (f) => over(solid("under"), f),
  "in a part": (f) =>
    split("y", [
      [0.4, f],
      ["*", solid("b")],
    ]),
  "in a cutout": (f) => cutout({ shape: "circle", rotate: 30 }, f),
};
const OPTIONS = [
  {},
  { overprint: "inks" },
  { overprint: "all" },
  { opacity: 0.5 },
  { strip: false },
  { when: false },
];
const SIZES = [
  [160, 160],
  [50, 160],
  [480, 60],
];

test("round a fill, a perturbation that moves nothing writes the fill's own bytes", () => {
  for (const [place, put] of Object.entries(PLACES))
    for (const size of SIZES)
      for (const [name, pattern] of Object.entries({ random, rayed, blocks }))
        for (const options of [
          // every option in one size, and none in the others
          ...(size === SIZES[0] ? OPTIONS : [{}]),
          ...(pattern === blocks ? [{ grid: [3, 2] }] : []),
        ]) {
          const f = fill("s", options),
            what = `${name} ${place} ${size} ${JSON.stringify(options)}`,
            plain = drawn(put(f), pattern, size);
          const still = stir(f, { strength: param("n", 0) });
          assert.equal(drawn(put(still), pattern, size), plain, what);
          assert.equal(
            drawn(put(perturb("comb", { strength: 0 }, still)), pattern, size),
            plain,
            `${what}, twice`,
          );
        }
});

for (const [place, put] of Object.entries(PLACES))
  test(`round a fill it draws what the fill would of the pattern bent: ${place}`, () => {
    for (const [name, pattern] of Object.entries({ random, rayed, blocks }))
      for (const options of [{}, { overprint: "inks" }, { opacity: 0.5 }]) {
        const f = fill("s", options);
        assert.equal(
          drawn(put(stir(f)), pattern, [90, 90]),
          drawn(put(f), stir(pattern), [90, 90]),
          `${name} ${JSON.stringify(options)}`,
        );
      }
  });

test("round a fill it draws what the fill would of the pattern bent, with a grid or a bend inside", () => {
  // blocks are cut along the grid, then bent
  const grid = fill("s", { grid: [3, 2] });
  assert.equal(drawn(stir(grid), blocks), drawn(grid, stir(blocks)));
  assert.notEqual(drawn(stir(grid), blocks), drawn(stir(fill("s")), blocks));
  // with a bend of the pattern's own inside it
  assert.equal(
    drawn(perturb("comb", {}, fill("s")), stir(dots)),
    drawn(fill("s"), perturb("comb", {}, stir(dots))),
  );
});

test("each film of an overprinting fill is bent: each pixel is the unbent drawing's, moved", async () => {
  const back = { name: "stir", settings: { strength: -60 } };
  for (const overprint of ["inks", "all"]) {
    const around = (f) => over(solid("under"), f),
      f = fill("s", { overprint });
    const wrong = await moved(
      drawn(around(f)),
      drawn(around(stir(f, { strength: 60 }))),
      back,
      160,
    );
    assert.ok(wrong < 0.01, `${overprint}: ${wrong} of the drawing differs`);
  }
});

test("in a long region the whole of it is bent once, tiled or not, and a thin strip isn't", () => {
  const f = fill("s");
  // tiled, the squares are bent as one drawing, so they aren't copies; a pattern bent by itself is copied
  assert.ok(!drawn(stir(f), rayed, [480, 60]).includes("<use"));
  assert.ok(drawn(f, stir(rayed), [480, 60]).includes("<use"));
  assert.equal(
    drawn(stir(f), dots, [480, 60]),
    drawn(f, stir(dots), [480, 60]),
  );
  for (const pattern of [dots, rayed]) {
    assert.equal(
      drawn(stir(f), pattern, [200, 7]),
      drawn(f, pattern, [200, 7]),
    );
    assert.notEqual(
      drawn(stir(f), pattern, [200, 9]),
      drawn(f, pattern, [200, 9]),
    );
    // not longer than 5:1, or without the strip rules
    assert.notEqual(
      drawn(stir(f), pattern, [30, 7]),
      drawn(f, pattern, [30, 7]),
    );
    const whole = fill("s", { strip: false });
    assert.notEqual(
      drawn(stir(whole), pattern, [200, 7]),
      drawn(whole, pattern, [200, 7]),
    );
  }
  assert.equal(
    drawn(
      split("x", [
        [0, stir(f)],
        ["*", solid("a")],
      ]),
    ),
    drawn(
      split("x", [
        [0, f],
        ["*", solid("a")],
      ]),
    ),
  );
});

test("a random setting is drawn by the fill's place, and leaves the pattern's own values alone", () => {
  const strength = range(20, 90),
    f = fill("s");
  // the same fill under one more colour, or two: what it draws, after them
  const under = (n) =>
    drawn(
      over(...Array(n).fill(solid("under")), stir(f, { strength })),
    ).replace(/<rect [^>]*>/g, "");
  assert.equal(under(1), under(1));
  assert.notEqual(under(1), under(2));
  // the pattern's random sizes and colours are those it has unbent: whether it is bent round the fill or in the pattern
  const nearly = drawn(stir(f, { strength: 1e-9 }), random);
  assert.equal(nearly, drawn(f, stir(random, { strength: 1e-9 })));
});

test("tables choose the perturb, its child and its settings", () => {
  const f = fill("s"),
    params = { params: { mood: "wild" } };
  const chosen = over(solid("under"), lookup("mood", { wild: stir(f) }, f));
  const plain = (x) => over(solid("under"), x);
  assert.equal(drawn(chosen, dots, undefined, params), drawn(plain(stir(f))));
  assert.equal(drawn(chosen), drawn(plain(f)));
  assert.equal(
    drawn(
      plain(stir(lookup("mood", { wild: perturb("comb", {}, f) }, f))),
      dots,
      undefined,
      params,
    ),
    drawn(plain(stir(perturb("comb", {}, f)))),
  );
  assert.equal(
    drawn(
      cutout({ shape: "circle" }, lookup("mood", { wild: stir(f) }, f)),
      dots,
      undefined,
      params,
    ),
    drawn(cutout({ shape: "circle" }, stir(f))),
  );
  // by variant
  const variants = maker(
    stir(f, { strength: byVariant({ calm: 0 }, 130) }),
    dots,
    undefined,
    { variants: { calm: {}, wild: {} } },
  );
  const of = (variant) => {
    const [item] = variants.compose([{ id: "x", variant }]).collection;
    return variants.draw(item, "one", { id: "x" }).svg;
  };
  assert.notEqual(of("calm"), of("wild"));
  assert.ok(of("calm").includes("<use"));
});

test("in a pattern's region a perturb is the pattern's, and in a layout node there the layout's", () => {
  const extra = { patterns: { p: dots, q: ground("a") } };
  const inside = (node) =>
    drawn(fill({ pattern: "outer" }), dots, undefined, undefined, {
      patterns: { ...extra.patterns, outer: layers(ground("under"), node) },
      layouts: { one: fill({ pattern: "outer" }), two: fill("s") },
      sizes: { one: [160, 160], two: [20, 20] },
    });
  const f = fill({ pattern: "p" });
  assert.equal(
    inside({ ...stir(f), when: false }),
    inside({ ...f, when: false }),
  );
  assert.ok(inside({ ...stir(f), opacity: 0.5 }).includes('opacity="0.5"'));
  // it may hold any node there
  assert.notEqual(
    inside(stir(over(f, solid("b")))),
    inside(over(f, solid("b"))),
  );
  const held = (x) => cutout({ shape: "circle" }, x);
  assert.notEqual(inside(held(stir(f))), inside(held(f)));
  assert.equal(inside(held(stir(f, { strength: 0 }))), inside(held(f)));
  assert.throws(
    () => inside(held({ ...stir(f), when: true })),
    /patterns\.outer\.children\[1\]\.child\.when: a perturb in a layout takes no when/,
  );
});

/** draws a layout with nothing else, on top of bending already done, and gives its budget */
const bending = (layout, work = 0) => {
  const budget = { n: 0, work };
  renderLayout(layout, 160, 160, {
    name: "one",
    path: ["layouts", "one"],
    design: { patterns: { s: "p" }, seed: 1 },
    seed: 1,
    colours,
    params: {},
    content: {},
    text: {},
    idPrefix: "x",
    pattern: () => dots,
    paintOpts: { patterns: PATTERNS, params: {}, budget },
  });
  return budget;
};

const refusal = (layout, extra) => {
  try {
    maker(layout, dots, [160, 160], extra);
  } catch (e) {
    return e.message;
  }
  return null;
};

test("what a perturb round a fill can't take is refused where it is written", () => {
  const f = fill("s");
  const only = (kind) =>
    `a perturb in a layout stands round a fill, another perturb or a table of them, not "${kind}"; ${
      kind === "layers"
        ? "to bend a pattern node, put the perturb in the pattern, or round a fill that draws the pattern"
        : "border and panels are bent where their patterns are written"
    }`;
  for (const [kind, node] of Object.entries({
    text: moquette.text({ field: "title" }),
    anchor: moquette.anchor("here"),
    border: moquette.border({ slot: "s", thickness: 0.1 }),
    panels: moquette.panels({ slots: ["s"] }),
    solid: solid("a"),
    over: over(f),
    cutout: cutout({ content: "photo" }),
    layers: dots,
  })) {
    assert.equal(
      refusal(over(solid("a"), stir(node))),
      `layouts.one.children[1].child: ${only(kind)}`,
    );
    assert.equal(
      refusal(stir(perturb("comb", {}, lookup("n", { a: f }, node)))),
      `layouts.one.child.child.otherwise: ${only(kind)}`,
    );
  }
  for (const [k, x] of Object.entries({
    when: true,
    opacity: 1,
    overprint: "inks",
    grid: [2, 2],
    key: "k",
    strip: false,
    anchor: "here",
  }))
    assert.equal(
      refusal({ ...stir(f), [k]: x }),
      `layouts.one.${k}: a perturb in a layout takes no ${k}; give it to the fill it holds`,
    );
  assert.equal(
    refusal({ ...stir(f), strength: 2 }),
    'layouts.one: layout node "perturb" has no option "strength"; its options are name, settings, child',
  );
  assert.equal(
    refusal({ type: "perturb", name: "stir" }),
    'layouts.one: layout node "perturb" needs "child"',
  );
  assert.match(
    refusal(perturb("stirr", {}, f)),
    /^layouts\.one\.name: "stirr" is not a perturbation; the library has tine/,
  );
  assert.match(
    refusal(stir(f, { sharp: 1 })),
    /^layouts\.one\.settings: "stir" has no setting "sharp"/,
  );
  // nothing is counted in a layout
  assert.match(
    refusal(stir(f, { strength: cycle(1, 2) })),
    /^layouts\.one\.settings\.strength\.by: cycle counts by/,
  );
  assert.equal(refusal({ type: "perturb", name: "stir", child: f }), null);
});

test("draw names the perturb it refuses by its place in the layout", () => {
  const layout = over(
    solid("under"),
    stir(fill("s"), { strength: param("n", 0), reach: param("r", 0.1) }),
  );
  const gen = maker(layout);
  const wrong = (params) => () => gen.draw(itemOf(gen, { params }), "one");
  assert.throws(wrong({ n: "lots" }), {
    message: `layout "one": layouts.one.children[1]: stir's strength must be a number, not "lots"`,
  });
  assert.throws(wrong({ n: 10, r: 0 }), {
    message: `layout "one": layouts.one.children[1]: stir's reach must be above 0, not 0`,
  });
  assert.throws(
    () => drawn(perturb("tine", { strength: Number.MAX_VALUE }, fill("s"))),
    {
      message:
        'layout "one": layouts.one: perturb moves a point beyond the largest number there is; give it a smaller strength',
    },
  );
  assert.throws(() => bending(over(stir(fill("s"))), 39_999_000), {
    message:
      'layout "one": bending passes the limit on work for one drawing (40,000,000), at layouts.one.children[0], round patterns.p; lower across or depth, or bend less of the drawing',
  });
});

test("nothing is bent only to find the inks of a fill that overprints 'all'", () => {
  const work = (overprint) =>
    bending(stir(fill("s", overprint ? { overprint } : {}))).work;
  assert.ok(work() > 0);
  assert.equal(work("all"), work());
  // an overprint inside one that overprints isn't read, so it bends nothing more; what is drawn after them is bent
  const inked = (overprint) =>
    cutout(
      { shape: "circle", overprint },
      stir(fill("s", { overprint: "all" })),
    );
  const after = stir(fill("s"));
  const alone = bending(inked("all")).work;
  assert.equal(
    alone,
    bending(cutout({ shape: "circle", overprint: "all" }, stir(fill("s"))))
      .work,
  );
  assert.ok(alone > 0);
  assert.equal(
    bending(over(inked("all"), after)).work,
    alone + bending(after).work,
  );
});

test("a design, its options, geometry and what a layout reads are the fill's", () => {
  const f = fill("s", { when: param("shown", true) }),
    window = (x) => cutout({ shape: "circle", content: "photo" }, x);
  const plain = maker(over(f, window(fill("t")))),
    bent = maker(
      over(
        stir(f, { strength: param("n") }),
        window(perturb("comb", { strength: param("m") }, fill("t"))),
      ),
    );
  assert.deepEqual(bent.vocabulary.slots, plain.vocabulary.slots);
  const item = itemOf(plain);
  assert.deepEqual(itemOf(bent), item);
  assert.deepEqual(bent.options([item], "x"), plain.options([item], "x"));

  // the fill's path is its own, inside the perturb
  const given = { ...item, params: { n: 9, m: 9 } };
  const regions = (gen) =>
    gen.geometry(given, "one").regions.map(({ path, ...r }) => r);
  assert.deepEqual(regions(bent), regions(plain));
  assert.deepEqual(
    bent.geometry(given, "one").regions.map((r) => [r.type, r.path.join(".")]),
    [
      ["over", "layouts.one"],
      ["fill", "layouts.one.children.0.child"],
      ["cutout", "layouts.one.children.1"],
      ["fill", "layouts.one.children.1.child.child"],
    ],
  );

  assert.deepEqual(Object.keys(bent.reads.one.params).sort(), [
    "m",
    "n",
    "shown",
  ]);
  const lacks = (more) =>
    bent.problems({ ...item, ...more }).map((p) => p.message ?? p);
  assert.equal(lacks().length, 2);
  assert.equal(lacks({ params: { n: 1, m: 0 } }).length, 0);
  // a fill that is left out, or that an image covers, needs no setting
  assert.equal(lacks({ params: { shown: false, m: 0 } }).length, 0);
  const covered = {
    params: { n: 0 },
    content: { photo: "https://example.org/photo.jpg" },
  };
  assert.equal(lacks(covered).length, 0);
  bent.draw({ ...item, params: { shown: false, m: 0 } }, "one");
  bent.draw({ ...item, ...covered }, "one");
  assert.throws(() => bent.draw(item, "one"), /"n"/);
});

test("changes lists the item a bend round a fill changes, in its layout only", () => {
  const two = (cover) =>
    maker(null, dots, null, {
      layouts: { cover, page: fill("s") },
      sizes: { cover: [160, 160], page: [90, 60] },
    });
  const plain = two(fill("s")),
    { collection } = plain.compose([{ id: "x" }]);
  const next = (strength) => two(stir(fill("s"), { strength }));
  assert.deepEqual(plain.changes(collection, next(0)), listed());
  assert.deepEqual(
    plain.changes(collection, next(20)),
    listed([{ id: "x", layouts: ["cover"], problems: [] }]),
  );
});
