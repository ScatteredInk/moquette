import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createGenerator,
  split,
  fill,
  solid,
  over,
  edge,
  cutout,
  panels,
  border,
  range,
  pick,
  param,
  layers,
  ground,
  shape,
  line,
  repeat,
  text,
  box,
  step,
  concentric,
  ref,
  subdivide,
} from "../src/index.js";
import { composeSeeds } from "../src/generator.js";

// the designs compose gives items with these ids; composeSeeds, which the CLI uses, takes seeds and pinned fields
const designsOf = (g, ids) =>
  g.compose(ids.map((id) => ({ id }))).collection.map((item) => item.design);

const palette = {
  colours: {
    red: "#e8402a",
    vermilion: "#ff6a13",
    orange: "#ff9f1c",
    yellow: "#ffd23f",
    lemon: "#f2ee6a",
    lime: "#9bd645",
    green: "#1f9e5a",
    teal: "#0fa3a3",
    cyan: "#3ec6e0",
    blue: "#2b59c3",
    navy: "#1d2a6b",
    violet: "#6a3fb5",
    magenta: "#e0368a",
    pink: "#ff8fb1",
    peach: "#ffc8a2",
    mint: "#86e3c3",
    lilac: "#b9a2ff",
    coolgrey: "#a3adbb",
    warmgrey: "#bcb0a2",
    white: "#ffffff",
  },
  loud: [
    "red",
    "vermilion",
    "orange",
    "yellow",
    "magenta",
    "blue",
    "green",
    "violet",
    "teal",
    "cyan",
    "lime",
  ],
  ink: "#000000",
};
const layouts = {
  spine: over(
    split(
      "y",
      [
        [range(0.15, 0.29), fill("primary")],
        ["*", solid("base")],
        [range(0.2, 0.37), fill("secondary")],
      ],
      { rule: true },
    ),
    edge({
      side: pick("left", "right"),
      thickness: 0.1,
      colour: "contrast",
      when: param("stripe"),
    }),
  ),
  banner: panels({
    slots: ["primary", "secondary", "trim"],
    count: { 0: 2, 600: 3, 1000: 4 },
    jitter: 0.14,
    rule: true,
  }),
  badge: over(
    solid("base"),
    cutout(
      {
        at: [0.5, 0.45],
        size: 0.7,
        stroke: "contrast",
        strokeWidth: 6,
        anchor: "window",
      },
      fill("primary"),
    ),
  ),
  border: border({
    thickness: 14,
    slot: "trim",
    corner: layers(ground("c"), shape("circle", { size: 0.6, colour: "a" })),
  }),
  divider: fill("trim"),
};
const config = {
  palette,
  layouts,
  motifs: ["triangle", "quarter", "diamond", "circle", "arch"],
  patterns: [
    "dots",
    "checker",
    "zigzag",
    "target",
    "tiles",
    "seigaiha",
    "asanoha",
  ],
};
const gen = createGenerator(config);
const items = (n) => Array.from({ length: n }, (_, i) => `post-${i}`);
const SIZES = {
  spine: [60, 300],
  banner: [1200, 300],
  badge: [200, 200],
  border: [400, 300],
  divider: [600, 16],
};
const drawAll = (L, g = gen) =>
  Object.entries(SIZES).map(
    ([name, [w, h]]) =>
      g.draw({ id: "item", design: L }, name, {
        size: [w, h],
        params: { stripe: true },
      }).svg,
  );

test("the same design gives the same SVG in every layout", () => {
  const [a] = designsOf(gen, items(1)),
    [b] = designsOf(gen, items(1));
  assert.deepEqual(a, b);
  assert.deepEqual(drawAll(a), drawAll(b));
});

test("a design is plain data and survives a JSON round trip", () => {
  const [L] = designsOf(gen, items(1));
  assert.deepEqual(drawAll(JSON.parse(JSON.stringify(L))), drawAll(L));
});

test("a design rebuilt from its saved fields draws identically", () => {
  const [L] = designsOf(gen, items(1));
  const [again] = composeSeeds(gen, [{ seed: "renamed", pinned: L }]);
  assert.deepEqual(again, L);
  assert.deepEqual(drawAll(again), drawAll(L));
});

test("a new item leaves earlier designs unchanged", () => {
  assert.deepEqual(
    designsOf(gen, items(13)).slice(0, 12),
    designsOf(gen, items(12)),
  );
});

test("composeSeeds: pinned fields win, and a pinned design still counts as a neighbour", () => {
  const pinned = {
    base: "navy",
    accents: ["lemon", "pink", "mint"],
    patterns: { primary: "tiles(arch)" },
    windows: { window: "diamond" },
    seed: 7,
  };
  const out = composeSeeds(gen, [
    { seed: "a" },
    { seed: "b", pinned },
    { seed: "c" },
  ]);
  assert.equal(out[1].base, "navy");
  assert.deepEqual(out[1].accents, ["lemon", "pink", "mint"]);
  assert.equal(out[1].patterns.primary, "tiles(arch)");
  assert.equal(out[1].windows.window, "diamond");
  assert.equal(out[1].seed, 7);
  assert.notEqual(out[2].base, "navy");
  for (const c of out[2].accents)
    assert.ok(![out[1].base, ...out[1].accents].includes(c));
});

test("composeSeeds: one item at a time, pinning the designs before it, gives the designs of one call", () => {
  // a six-colour palette uses up its bases within a short series, so the base cycle starts again
  const small = createGenerator({
    palette: {
      colours: {
        red: "#c0392b",
        blue: "#2e5fa8",
        green: "#3a8a4a",
        yellow: "#e8c13a",
        white: "#f4f1ea",
        navy: "#1f2a44",
      },
    },
    patterns: { stripes: true, dots: true, checker: true },
    layouts: { cover: fill("main") },
  });
  for (const g of [small, gen]) {
    const ids = Array.from({ length: 30 }, (_, i) => `item-${i + 1}`);
    const together = composeSeeds(g, ids);
    const oneByOne = [];
    for (const id of ids)
      oneByOne.push(
        composeSeeds(g, [
          ...oneByOne.map((design, i) => ({ seed: ids[i], pinned: design })),
          id,
        ]).pop(),
      );
    assert.deepEqual(oneByOne, together);
  }
});

test("neighbours share no colours, backgrounds do not repeat early, and slots change pattern from one design to the next", () => {
  const out = designsOf(gen, items(8));
  out.forEach((L, i) => {
    assert.equal(L.accents.length, 3);
    if (!i) return;
    for (const c of L.accents)
      assert.ok(![out[i - 1].base, ...out[i - 1].accents].includes(c));
    for (const role of ["primary", "secondary", "trim"])
      assert.notEqual(L.patterns[role], out[i - 1].patterns[role]);
  });
  assert.equal(new Set(out.map((L) => L.base)).size, 8);
});

test("every pattern slot and window slot the layouts use is filled", () => {
  assert.deepEqual(gen.vocabulary.slots, {
    patterns: ["primary", "secondary", "trim"],
    windows: ["window"],
  });
  for (const L of designsOf(gen, items(5))) {
    assert.deepEqual(Object.keys(L.patterns).sort(), [
      "primary",
      "secondary",
      "trim",
    ]);
    assert.ok(gen.vocabulary.windows.includes(L.windows.window));
  }
});

test("names outside the generator are refused", () => {
  const [L] = designsOf(gen, items(1));
  assert.throws(
    () => composeSeeds(gen, [{ seed: "x", pinned: { base: "teel" } }]),
    /"teel" is not a colour/,
  );
  assert.throws(
    () =>
      gen.draw(
        {
          id: "item",
          design: { ...L, patterns: { ...L.patterns, primary: "plaid" } },
        },
        "spine",
        { size: [60, 300] },
      ),
    /"plaid" is not a pattern/,
  );
  assert.throws(
    () =>
      gen.draw(
        {
          id: "item",
          design: { ...L, patterns: { ...L.patterns, primary: "stripes" } },
        },
        "spine",
        { size: [60, 300] },
      ),
    /"stripes" is not one of this generator's patterns/,
  );
  assert.throws(
    () =>
      gen.draw(
        {
          id: "item",
          design: {
            ...L,
            patterns: { ...L.patterns, primary: "tiles(chevron)" },
          },
        },
        "spine",
        { size: [60, 300] },
      ),
    /"chevron" is not one of this generator's motifs/,
  );
  assert.throws(
    () =>
      gen.draw(
        { id: "item", design: { ...L, windows: { window: "hexagon" } } },
        "badge",
        { size: [200, 200] },
      ),
    /"hexagon" is not one of this generator's windows/,
  );
  assert.throws(
    () => gen.draw({ id: "item", design: L }, "poster", { size: [200, 300] }),
    /"poster" is not one of this generator's layouts/,
  );
  assert.throws(
    () =>
      gen.draw(
        { id: "item", design: { ...L, accents: ["red", "blue"] } },
        "spine",
        { size: [60, 300] },
      ),
    /exactly 3 accents/,
  );
});

test("a design whose base is also one of its accents is refused", () => {
  const [L] = designsOf(gen, items(1));
  const clash = { ...L, accents: [L.base, ...L.accents.slice(1)] };
  assert.throws(
    () => gen.check(clash),
    new RegExp(`the design's base "${L.base}" is also one of its accents`),
  );
  assert.throws(
    () => gen.draw({ id: "item", design: clash }, "spine", { size: [60, 300] }),
    /base and accents must be different colours/,
  );
  assert.throws(
    () =>
      composeSeeds(gen, [
        {
          seed: "x",
          pinned: { base: "navy", accents: ["red", "navy", "teal"] },
        },
      ]),
    /the design's base "navy" is also one of its accents/,
  );
});

test("ids are unique within an SVG and can be kept apart across copies", () => {
  const [L] = designsOf(gen, items(1));
  const ids = (s) => [...s.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
  for (const svg of drawAll(L)) {
    const i = ids(svg);
    assert.equal(new Set(i).size, i.length);
  }
  const a = ids(
      gen.draw({ id: "item", design: L }, "divider", {
        size: [300, 14],
        id: "one",
      }).svg,
    ),
    b = ids(
      gen.draw({ id: "item", design: L }, "divider", {
        size: [300, 14],
        id: "two",
      }).svg,
    );
  assert.ok(a.length && a.every((x) => !b.includes(x)));
});

test("a cutout shows the image its content names in place of its child's pattern; without content it shows none", () => {
  const g = createGenerator({
    ...config,
    layouts: {
      ...layouts,
      cover: cutout({ content: "cover", size: 0.7 }, fill("primary")),
    },
  });
  const [L] = designsOf(g, items(1));
  assert.match(
    g.draw(
      { id: "item", design: L, content: { cover: "/cover.jpg" } },
      "cover",
      {
        size: [200, 200],
      },
    ).svg,
    /<image href="\/cover\.jpg"/,
  );
  // a cutout without content: an image named after its child's slot is unread, and the pattern is drawn
  assert.doesNotMatch(
    g.draw({ id: "item", design: L }, "badge", {
      size: [200, 200],
      content: { primary: "/cover.jpg" },
    }).svg,
    /<image/,
  );
});

test("anchors report where a region landed", () => {
  const [L] = designsOf(gen, items(1));
  const { anchors } = gen.draw({ id: "item", design: L }, "badge", {
    size: [200, 200],
  });
  assert.deepEqual(anchors.window, { x: 30, y: 20, w: 140, h: 140 });
});

test("a palette below the minimum is refused, saying how many colours it needs", () => {
  const small = {
    colours: Object.fromEntries(Object.entries(palette.colours).slice(0, 5)),
  };
  assert.throws(
    () => createGenerator({ ...config, palette: small }),
    /at least 6 colours for 3 accents.*has 5/,
  );
  assert.doesNotThrow(() =>
    createGenerator({
      ...config,
      palette: small,
      accents: 2,
      patterns: ["dots", "checker"],
      layouts: { divider: fill("trim") },
    }),
  );
});

test("accents are a whole number from 0 to 26, one per slot a to z", () => {
  const big = {
    colours: Object.fromEntries(
      Array.from({ length: 30 }, (_, i) => [
        `c${i}`,
        `#${(i * 8).toString(16).padStart(2, "0")}4080`,
      ]),
    ),
  };
  const plain = { plain: solid("base") };
  const g = createGenerator({
    palette: big,
    layouts: plain,
    accents: 26,
    rules: { minContrast: 1 },
  });
  const [L] = designsOf(g, items(1));
  assert.equal(L.accents.length, 26);
  for (const n of [27, -1, 2.5, "3"])
    assert.throws(
      () => createGenerator({ palette: big, layouts: plain, accents: n }),
      /accents must be a whole number from 0 to 26 \(accent slots a to z\)/,
    );
});

test("open patterns need shapes, and every chosen pattern must exist", () => {
  assert.throws(
    () => createGenerator({ ...config, motifs: [], windows: ["circle"] }),
    /"tiles" needs motifs/,
  );
  assert.throws(
    () => createGenerator({ ...config, patterns: ["dots", "plaid"] }),
    /"plaid" is not a built-in pattern/,
  );
  assert.throws(
    () => createGenerator({ ...config, motifs: ["blob"] }),
    /"blob" is not a shape/,
  );
});

test("a generator can take its own patterns, shapes and layout alternatives", () => {
  const g = createGenerator({
    ...config,
    userShapes: {
      kite: [
        ["M", 0, -0.5],
        ["L", 0.35, 0],
        ["L", 0, 0.5],
        ["L", -0.35, 0],
        ["Z"],
      ],
    },
    motifs: ["kite", "triangle"],
    patterns: {
      kites: {
        type: "layers",
        children: [
          { type: "ground", colour: "base" },
          {
            type: "repeat",
            lattice: "brick",
            across: 3,
            child: { type: "shape", kind: "$motif", colour: "a" },
          },
        ],
      },
      dots: true,
      checker: true,
    },
    layouts: {
      ...layouts,
      card: {
        tall: split("y", [
          [0.5, fill("primary")],
          ["*", fill("secondary")],
        ]),
        wide: split("x", [
          [0.5, fill("primary")],
          ["*", fill("secondary")],
        ]),
      },
    },
  });
  assert.ok(g.vocabulary.patterns.includes("kites(kite)"));
  const designs = designsOf(g, items(6));
  assert.ok(designs.every((L) => ["tall", "wide"].includes(L.layouts.card)));
  const tall = { ...designs[0], layouts: { card: "tall" } },
    wide = { ...designs[0], layouts: { card: "wide" } };
  assert.notEqual(
    g.draw({ id: "item", design: tall }, "card", { size: [200, 300] }).svg,
    g.draw({ id: "item", design: wide }, "card", { size: [200, 300] }).svg,
  );
  assert.throws(
    () =>
      g.draw(
        { id: "item", design: { ...designs[0], layouts: { card: "square" } } },
        "card",
        { size: [200, 300] },
      ),
    /"square" is not an alternative/,
  );
});

test("designs match a fixed snapshot", () => {
  const out = designsOf(gen, items(4)).map((L) => [
    L.base,
    ...L.accents,
    L.patterns.primary,
    L.windows.window,
    L.seed,
  ]);
  assert.deepEqual(out, SNAPSHOT);
  // layout alternatives, which never repeat the previous item's choice
  for (const spread of [true, false]) {
    const g = createGenerator({
      palette,
      patterns: ["dots", "checker"],
      spread,
      layouts: { card: { a: fill("p"), b: fill("q"), c: solid("base") } },
    });
    assert.equal(
      designsOf(g, items(8))
        .map((L) => L.layouts.card)
        .join(""),
      "cabcabac",
    );
  }
});
const SNAPSHOT = [
  [
    "peach",
    "coolgrey",
    "blue",
    "vermilion",
    "tiles(circle)",
    "quarter",
    459713,
  ],
  ["green", "lemon", "yellow", "mint", "dots", "circle", 151774],
  ["pink", "navy", "white", "red", "seigaiha", "diamond", 774404],
  ["navy", "cyan", "coolgrey", "green", "zigzag", "arch", 667435],
];

test("choices are spread evenly over a sequence", () => {
  const g = createGenerator({
    ...config,
    slots: { primary: ["dots", "checker", "zigzag"] },
  });
  const designs = designsOf(g, items(9));
  const count = (pick) =>
    designs.reduce(
      (m, L) => m.set(pick(L), (m.get(pick(L)) || 0) + 1),
      new Map(),
    );
  assert.deepEqual([...count((L) => L.patterns.primary).values()], [3, 3, 3]);
  assert.ok(
    [...count((L) => L.windows.window).values()].every((n) => n >= 1 && n <= 2),
  );
  designs.slice(1).forEach((L, i) => {
    assert.notEqual(L.patterns.primary, designs[i].patterns.primary);
  });
  // a new item still never changes an earlier design
  assert.deepEqual(designsOf(g, items(10)).slice(0, 9), designs);
  // spread: false picks at random, avoiding only the previous item's choice
  const loose = designsOf(
    createGenerator({
      ...config,
      slots: { primary: ["dots", "checker", "zigzag"] },
      spread: false,
    }),
    items(9),
  );
  assert.notDeepEqual(
    loose.map((L) => L.patterns.primary),
    designs.map((L) => L.patterns.primary),
  );
  loose.slice(1).forEach((L, i) => {
    assert.notEqual(L.patterns.primary, loose[i].patterns.primary);
  });
});

test("a slot can be limited to some of the patterns", () => {
  const g = createGenerator({ ...config, slots: { trim: ["dots", "zigzag"] } });
  for (const L of designsOf(g, items(10)))
    assert.ok(["dots", "zigzag"].includes(L.patterns.trim), L.patterns.trim);
  const [L] = designsOf(g, items(1));
  assert.throws(
    () =>
      g.draw(
        {
          id: "item",
          design: { ...L, patterns: { ...L.patterns, trim: "checker" } },
        },
        "divider",
        { size: [600, 16] },
      ),
    /"checker" isn't one of the patterns allowed for "trim"/,
  );
  assert.throws(
    () => createGenerator({ ...config, slots: { trim: ["plaid"] } }),
    /slots: "trim" lists "plaid"/,
  );
});

test("a border's strips can meet mitred, butted or at corner squares", () => {
  const ways = {
    mitre: border({ thickness: 14, slot: "trim", join: "mitre" }),
    butt: border({ thickness: 14, slot: "trim", join: "butt" }),
    stone: border({ thickness: 14, slot: "trim", corner: "a" }),
    cell: border({ thickness: 14, slot: "trim", corner: "pattern" }),
  };
  const g = createGenerator({ ...config, layouts: { ...layouts, ...ways } });
  const [L] = designsOf(g, items(1));
  const svgs = Object.keys(ways).map(
    (k) => g.draw({ id: "item", design: L }, k, { size: [300, 200] }).svg,
  );
  assert.equal(new Set(svgs).size, 4);
  // the top strip's clip is a trapezoid cut at 45° at both ends, reaching half a pixel past each diagonal so the strips overlap, and stopping at the strip's ends
  assert.match(svgs[0], /M300 0L0 0L0 0\.5L13\.5 14L286\.5 14L300 0\.5Z/);
  assert.match(
    svgs[2],
    new RegExp(
      `<rect x="0" y="0" width="14" height="14" fill="${palette.colours[L.accents[0]]}"`,
    ),
  );
  assert.throws(
    () =>
      createGenerator({
        ...config,
        layouts: {
          ...layouts,
          bad: border({ slot: "trim", join: "dovetail" }),
        },
      }).draw({ id: "item", design: L }, "bad", { size: [300, 200] }),
    /"dovetail" is not a choice for border's join/,
  );
});

test("the colour slots are listed with the fixed colours last, one named with a number too", () => {
  assert.throws(
    () =>
      createGenerator({
        palette: { ...palette, fixed: { paper: "#f4ecd8", 2: "#222222" } },
        layouts: { x: solid("bse") },
      }),
    /the colour slots are base, a, b, c, contrast, ink, 2, paper$/,
  );
});
test("fixed colours are slots for patterns and layouts, and are never given to a design", () => {
  const g = createGenerator({
    ...config,
    palette: { ...palette, fixed: { vinyl: "#1a1a1a", paper: "#f4f1ea" } },
    layouts: { ...layouts, plate: solid("paper") },
  });
  for (const L of designsOf(g, items(12)))
    assert.ok(
      ![L.base, ...L.accents].some((c) => ["vinyl", "paper"].includes(c)),
    );
  const [L] = designsOf(g, items(1));
  assert.match(
    g.draw({ id: "item", design: L }, "plate", { size: [10, 10] }).svg,
    /fill="#f4f1ea"/,
  );
  assert.throws(
    () =>
      createGenerator({
        ...config,
        palette: { ...palette, fixed: { base: "#000000" } },
      }),
    /uses the name of a colour slot/,
  );
  assert.throws(
    () =>
      createGenerator({
        ...config,
        palette: { ...palette, fixed: { vinyl: "black" } },
      }),
    /must be a hex colour/,
  );
});

test("a cutout can show its content image in duotone, from two of the design's colours", () => {
  const g = createGenerator({
    ...config,
    layouts: {
      ...layouts,
      photo: cutout(
        { size: 0.8, content: "photo", duotone: ["ink", "a"] },
        fill("primary"),
      ),
    },
  });
  const [L] = designsOf(g, items(1));
  const svg = g.draw({ id: "item", design: L }, "photo", {
    size: [200, 200],
    content: { photo: "/p.jpg" },
  }).svg;
  const [ink, a] = [palette.ink, g.hex(L.accents[0])].map((h) =>
    [1, 3, 5].map(
      (i) => Math.round((parseInt(h.slice(i, i + 2), 16) / 255) * 1000) / 1000,
    ),
  );
  assert.match(
    svg,
    new RegExp(`<feFuncR type="table" tableValues="${ink[0]} ${a[0]}"/>`),
  );
  assert.match(svg, /<image href="\/p\.jpg"[^>]* filter="url\(#[^)]+\)"\/>/);
  // without content the pattern is drawn and no filter is written
  assert.doesNotMatch(
    g.draw({ id: "item", design: L }, "photo", { size: [200, 200] }).svg,
    /<filter/,
  );
  // a list end takes the first slot that stands off the other end
  const listed = createGenerator({
    ...config,
    layouts: {
      ...layouts,
      photo: cutout(
        { size: 0.8, content: "photo", duotone: ["ink", ["ink", "a"]] },
        fill("primary"),
      ),
    },
  });
  assert.match(
    listed.draw({ id: "item", design: L }, "photo", {
      size: [200, 200],
      content: { photo: "/p.jpg" },
    }).svg,
    new RegExp(`tableValues="${ink[0]} ${a[0]}"`),
  );
});

test("draw params reach patterns, fill can skip the strip rules, and a cutout fills a shape wider than its box", () => {
  const sized = layers(
    ground("base"),
    repeat(
      { lattice: "square", across: param("n", 2) },
      shape("circle", { colour: "a" }),
    ),
  );
  const wide = [
    ["M", -1.5, -0.25],
    ["L", 1.5, -0.25],
    ["L", 1.5, 0.25],
    ["L", -1.5, 0.25],
    ["Z"],
  ];
  const g = createGenerator({
    ...config,
    patterns: {
      ...Object.fromEntries(config.patterns.map((p) => [p, true])),
      sized,
    },
    slots: { primary: ["sized"] },
    userShapes: { wide },
    layouts: {
      ...layouts,
      sq: fill("primary"),
      long: fill("primary", { strip: false }),
      longStrip: fill("primary"),
      slot: cutout({ shape: "wide", size: 0.2 }, fill("primary")),
    },
  });
  const [L] = designsOf(g, items(1));
  const radius = (svg) => +svg.match(/A([\d.]+) /)[1];
  assert.equal(
    radius(g.draw({ id: "item", design: L }, "sq", { size: [240, 240] }).svg),
    60,
  ); // two cells across, by default
  assert.equal(
    radius(
      g.draw({ id: "item", design: L }, "sq", {
        size: [240, 240],
        params: { n: 6 },
      }).svg,
    ),
    20,
  ); // six, from draw's params
  // a 12:1 strip: with the strip rules the lattice is one cell deep; without them it keeps two cells across
  const big = (svg) =>
    Math.max(...[...svg.matchAll(/A([\d.]+) /g)].map((m) => +m[1]));
  assert.ok(
    big(
      g.draw({ id: "item", design: L }, "longStrip", { size: [600, 50] }).svg,
    ) > big(g.draw({ id: "item", design: L }, "long", { size: [600, 50] }).svg),
  );
  // the pattern behind a wide shape reaches its ends: the fill's box spans the shape's full width
  const slot = g.draw({ id: "item", design: L }, "slot", {
    size: [400, 400],
  }).svg;
  const box = slot.match(
    /<clipPath id="[^"]+"><path d="M([\d.]+) [\d.]+L([\d.]+) /,
  );
  assert.ok(
    box && +box[1] <= 200 - 120 && +box[2] >= 200 + 120,
    "the box covers x 80…320",
  );
});

test("values written into SVG attributes are escaped or refused", () => {
  const g = createGenerator({
    ...config,
    layouts: {
      ...layouts,
      photo: cutout({ size: 0.8, content: "photo" }, fill("primary")),
      'poster "x"': fill("primary"),
    },
  });
  const [L] = designsOf(g, items(1));
  const svg = g.draw({ id: "item", design: L }, "photo", {
    size: [100, 100],
    content: { photo: '/p.jpg?w=1&h=2"onload="x' },
  }).svg;
  assert.match(svg, /href="\/p\.jpg\?w=1&amp;h=2&quot;onload=&quot;x"/);
  assert.doesNotMatch(
    g.draw({ id: "item", design: L }, 'poster "x"', { size: [100, 100] }).svg,
    /id="[^"]*"x/,
  );
  assert.throws(
    () =>
      g.draw({ id: "item", design: L }, "photo", {
        size: [100, 100],
        id: 'a"b',
      }),
    /can't be an SVG id/,
  );
  assert.throws(
    () =>
      g.draw({ id: "item", design: L }, "photo", {
        size: [100, 100],
        preserveAspectRatio: 'none" onload="x',
      }),
    /preserveAspectRatio/,
  );
  // one design drawn at two sizes gets distinct ids
  const ids = (s) => [...s.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
  const a = ids(
      g.draw({ id: "item", design: L }, "photo", { size: [100, 100] }).svg,
    ),
    b = ids(
      g.draw({ id: "item", design: L }, "photo", { size: [300, 300] }).svg,
    );
  assert.equal(a.filter((x) => b.includes(x)).length, 0);
});

test("adding a layout with a new slot or alternatives leaves existing choices as they were", () => {
  const before = designsOf(gen, items(6));
  const more = createGenerator({
    ...config,
    layouts: {
      ...layouts,
      extra: split("x", [
        [0.5, fill("extra")],
        ["*", fill("another")],
      ]),
      choice: { a: fill("primary"), b: fill("secondary") },
    },
  });
  const after = designsOf(more, items(6));
  after.forEach((L, i) => {
    const B = before[i];
    assert.equal(L.base, B.base);
    assert.deepEqual(L.accents, B.accents);
    assert.equal(L.seed, B.seed);
    for (const role of Object.keys(B.patterns))
      if (role in L.patterns)
        assert.equal(L.patterns[role], B.patterns[role], role);
    assert.deepEqual(L.windows, B.windows);
  });
});

test("seeds differing only in characters beyond U+FFFF compose differently", async () => {
  const { hash } = await import("../src/random.js");
  assert.notEqual(hash("post-😀"), hash("post-😁"));
  assert.equal(hash("abc"), 440920331); // characters below U+10000 hash as they always have
});

test("composeSeeds, which the CLI uses, checks its items", () => {
  assert.deepEqual(
    composeSeeds(gen, ["post-0"]),
    composeSeeds(gen, [{ seed: "post-0" }]),
  );
  assert.notDeepEqual(designsOf(gen, ["a"])[0], designsOf(gen, ["b"])[0]);
  assert.throws(() => composeSeeds(gen, "abc"), /array of items/);
  assert.throws(() => composeSeeds(gen, [{}]), /item 1 needs a seed/);
  assert.throws(() => composeSeeds(gen, [null]), /item 1 must be an object/);
  assert.throws(() => composeSeeds(gen, [{ seed: "a", pin: {} }]), /has "pin"/);
  assert.throws(
    () => composeSeeds(gen, [{ seed: "a", pinned: { pattern: "dots" } }]),
    /"pattern" can't be pinned/,
  );
  assert.throws(
    () =>
      composeSeeds(gen, [
        { seed: "a", pinned: { patterns: { nope: "dots" } } },
      ]),
    /"nope" is not one of this generator's pattern slots/,
  );
  assert.throws(
    () =>
      composeSeeds(gen, [
        { seed: "a", pinned: { windows: { porthole: "circle" } } },
      ]),
    /item 1: "porthole" is not one of this generator's window slots: window$/,
  );
  assert.throws(() => gen.check(null), /a design must be an object/);
});

test("American spellings are accepted, and both spellings of one key are refused", () => {
  const brit = createGenerator({
    ...config,
    layouts: {
      ...layouts,
      ruled: split(
        "x",
        [
          [0.5, solid("a")],
          ["*", solid("b")],
        ],
        { rule: 4, ruleColour: "c" },
      ),
    },
  });
  const us = createGenerator({
    ...config,
    layouts: {
      ...layouts,
      ruled: split(
        "x",
        [
          [0.5, solid("a")],
          ["*", solid("b")],
        ],
        { rule: 4, ruleColor: "c" },
      ),
    },
  });
  const [L] = designsOf(brit, items(1));
  assert.equal(
    us.draw({ id: "item", design: L }, "ruled", { size: [100, 100] }).svg,
    brit.draw({ id: "item", design: L }, "ruled", { size: [100, 100] }).svg,
  );
  assert.match(
    brit.draw({ id: "item", design: L }, "ruled", { size: [100, 100] }).svg,
    new RegExp(brit.hex(L.accents[2])),
  );
  assert.throws(
    () =>
      createGenerator({
        ...config,
        layouts: { ...layouts, x: solid("a", { colour: "a", color: "b" }) },
      }),
    /both "color" and "colour"/,
  );
});

test("user shapes and patterns may not reuse built-in names", () => {
  assert.throws(
    () =>
      createGenerator({
        ...config,
        userShapes: {
          circle: [["M", 0, 0], ["L", 0.1, 0], ["L", 0, 0.1], ["Z"]],
        },
      }),
    /"circle" is a built-in shape/,
  );
  assert.throws(
    () => createGenerator({ ...config, patterns: { dots: ground("a") } }),
    /"dots" is a built-in pattern; use true to choose it/,
  );
  assert.throws(
    () => createGenerator({ ...config, patterns: ["dots", "mine"] }),
    /"mine" is not a built-in pattern; to add your own, give patterns as \{ name: pattern \}/,
  );
});

test("without shapes, the default patterns leave out open patterns", () => {
  const g = createGenerator({ palette, layouts: { plain: fill("primary") } });
  assert.ok(g.vocabulary.patterns.length > 0);
  assert.ok(!g.vocabulary.patterns.some((p) => p.includes("(")));
});

test("stroke and strokeWidth draw outlines on shapes and cutouts", () => {
  const g = createGenerator({
    ...config,
    layouts: {
      ...layouts,
      ring: cutout({ size: 0.5, stroke: "c", strokeWidth: 3 }, fill("primary")),
    },
  });
  const [L] = designsOf(g, items(1));
  assert.match(
    g.draw({ id: "item", design: L }, "ring", { size: [100, 100] }).svg,
    new RegExp(`fill="none" stroke="${g.hex(L.accents[2])}" stroke-width="3"`),
  );
});

test("configs are validated when the generator is made, with the path of the problem", () => {
  const make = (extra) => () => createGenerator({ ...config, ...extra });
  assert.throws(
    make({ layouts: { ...layouts, x: solid("a", { colr: "b" }) } }),
    /layouts\.x: layout node "solid" has no option "colr"/,
  );
  assert.throws(
    make({
      layouts: { ...layouts, x: over(fill("primary"), { type: "nope" }) },
    }),
    /layouts\.x\.children\[1\]: "nope" is not a kind of layout node/,
  );
  assert.throws(
    make({
      layouts: {
        ...layouts,
        x: split("z", [
          [0.5, fill("primary")],
          ["*", fill("secondary")],
        ]),
      },
    }),
    /"z" is not a choice for split's axis/,
  );
  assert.throws(
    make({ layouts: { ...layouts, x: split("x", [fill("primary")]) } }),
    /layouts\.x\.parts\[0\]: must be a \[size, layout node\] pair/,
  );
  assert.throws(
    make({ layouts: { ...layouts, x: panels({}) } }),
    /layouts\.x: layout node "panels" needs "slots"/,
  );
  assert.throws(
    make({ layouts: { ...layouts, x: panels({ slots: [] }) } }),
    /layouts\.x\.slots: must be a list of pattern slot names or \{ pattern, key \}/,
  );
  assert.throws(
    make({ layouts: { ...layouts, x: fill() } }),
    /layouts\.x: layout node "fill" needs "slot" or "pattern"/,
  );
  assert.throws(
    make({ layouts: { ...layouts, x: cutout({}, { type: "blob" }) } }),
    /layouts\.x\.child: "blob" is not a kind of layout node/,
  );
  assert.throws(
    make({
      patterns: {
        dots: true,
        mine: layers(ground("a"), shape("circle", { color: "b", colr: "c" })),
      },
    }),
    /patterns\.mine\.children\[1\]: pattern node "shape" has no option "colr"/,
  );
  assert.throws(
    make({ patterns: { mine: { type: "layers" } } }),
    /patterns\.mine: pattern node "layers" needs "children"/,
  );
  assert.throws(
    make({ patterns: { mine: line([[0, 0]]) } }),
    /patterns\.mine\.points: must be a list of at least two/,
  );
  assert.throws(
    make({ patterns: { mine: ground(pick()) } }),
    /patterns\.mine\.colour: pick needs at least one value/,
  );
  assert.throws(
    make({ patterns: { mine: ground({ value: "random" }) } }),
    /"random" is not a kind of value/,
  );
});

test("names from the object prototype are not mistaken for shapes, colours, patterns or layouts", () => {
  const [L] = designsOf(gen, items(1));
  assert.throws(() => gen.hex("toString"), /"toString" is not a colour/);
  assert.throws(
    () =>
      gen.draw({ id: "item", design: L }, "constructor", { size: [100, 100] }),
    /"constructor" is not one of this generator's layouts/,
  );
  assert.throws(
    () => createGenerator({ ...config, patterns: ["constructor"] }),
    /"constructor" is not a built-in pattern/,
  );
  assert.throws(
    () =>
      createGenerator({
        ...config,
        layouts: { ...layouts, x: text({ field: "t", align: "constructor" }) },
      }),
    /"constructor" is not a choice for text's align/,
  );
  assert.throws(
    () => createGenerator({ ...config, motifs: ["constructor"] }),
    /"constructor" is not a shape/,
  );
});

test("panel cuts never cross, whatever the jitter, and split part sizes must be 0 or more", () => {
  const g = createGenerator({
    palette,
    patterns: ["dots", "checker"],
    layouts: { run: panels({ slots: ["p"], count: { 0: 4 }, jitter: 0.9 }) },
  });
  for (const L of designsOf(g, items(20))) {
    const svg = g.draw({ id: "item", design: L }, "run", {
      size: [1200, 200],
    }).svg;
    const xs = [
      ...svg.matchAll(
        /<clipPath id="[^"]+"><path d="M(-?[\d.]+) 0L(-?[\d.]+) 0/g,
      ),
    ].map((m) => [Number(m[1]), Number(m[2])]);
    assert.equal(xs.length, 4);
    xs.forEach(([a, b], i) => {
      assert.ok(b > a, `panel ${i} is ${a} to ${b}`);
      if (i) assert.ok(a >= xs[i - 1][1] - 0.01);
    });
  }
  const make = (part) => () =>
    createGenerator({
      palette,
      layouts: {
        l: split("x", [
          [part, fill("p")],
          ["*", fill("q")],
        ]),
      },
    });
  assert.throws(
    make(-0.2),
    /layouts\.l\.parts\[0\]\[0\]: a part's size must be a number of 0 or more, '\*' for the rest or 'auto' for its text's length, not -0\.2/,
  );
  assert.throws(
    make("half"),
    /layouts\.l\.parts\[0\]\[0\]: a part's size must be a number of 0 or more.*not "half"/,
  );
  assert.throws(make(pick(0.2, -0.1)), /parts\[0\]\[0\]: .*not -0\.1/);
  assert.throws(
    () =>
      createGenerator({
        palette,
        layouts: { l: panels({ slots: ["p"], jitter: -0.1 }) },
      }),
    /layouts\.l\.jitter: panels's jitter must be 0 or more/,
  );
  // a size from a param is checked when it is drawn
  const p = createGenerator({
    palette,
    patterns: ["dots"],
    layouts: {
      l: split("x", [
        [param("cut"), fill("p")],
        ["*", fill("q")],
      ]),
    },
  });
  const [L] = designsOf(p, items(1));
  assert.throws(
    () =>
      p.draw({ id: "item", design: L }, "l", {
        size: [100, 100],
        params: { cut: -0.5 },
      }),
    /layout "l": split's parts\[0\] size must be a number of 0 or more, not -0\.5/,
  );
  // a part left with no length draws nothing, for every built-in pattern
  const zero = createGenerator({
    palette,
    motifs: ["triangle"],
    layouts: {
      l: split("x", [
        [0.5, fill("p")],
        [0.5, fill("q")],
        ["*", fill("r")],
      ]),
    },
  });
  for (const name of zero.vocabulary.patterns) {
    const [d] = composeSeeds(zero, [
      { seed: "z", pinned: { patterns: { p: name, q: name, r: name } } },
    ]);
    assert.doesNotThrow(
      () => zero.draw({ id: "item", design: d }, "l", { size: [400, 200] }),
      name,
    );
  }
});

test("colour slots, shapes, refs and fonts in patterns and layouts are checked when the generator is made", () => {
  const make = (extra) => () => createGenerator({ ...config, ...extra });
  assert.throws(
    make({ layouts: { ...layouts, x: solid("bse") } }),
    /layouts\.x\.colour: "bse" is not a colour slot here; the colour slots are base, a, b, c, contrast, ink$/,
  );
  for (const x of [
    cutout({ shape: "circle", colour: "bse" }),
    edge({ colour: "bse" }),
    text({ field: "t", colour: "bse" }),
    border({ slot: "trim", corner: "bse" }),
  ])
    assert.throws(
      make({ layouts: { ...layouts, x } }),
      /"bse" is not a colour slot here; the colour slots are base, a, b, c, contrast, ink, or null for the default$/,
    );
  // a rule's colour in a pattern
  assert.throws(
    make({
      patterns: {
        dots: true,
        mine: subdivide(
          { ratio: 0.5, depth: 1, rule: 0.05, ruleColour: "bse" },
          ground("a"),
        ),
      },
    }),
    /patterns\.mine\.ruleColour: "bse" is not a colour slot here; the colour slots are base, a, b, c, contrast, ink, or null for the default$/,
  );
  // a pattern's paint, also in a border's corner
  const none =
    /"bse" is not a colour slot here; the colour slots are base, a, b, c, contrast, ink, or null for none$/;
  assert.throws(make({ patterns: { dots: true, mine: ground("bse") } }), none);
  assert.throws(
    make({
      layouts: {
        ...layouts,
        x: border({ slot: "trim", corner: ground("bse") }),
      },
    }),
    none,
  );
  assert.throws(
    make({ patterns: { dots: true, mine: ground("acent") } }),
    /patterns\.mine\.colour: "acent" is not a colour slot here/,
  );
  assert.throws(
    make({
      patterns: {
        dots: true,
        mine: layers(ground("a"), shape("circle", { colour: pick("b", "d") })),
      },
    }),
    /patterns\.mine\.children\[1\]\.colour: "d" is not a colour slot/,
  );
  assert.throws(
    make({ patterns: { dots: true, mine: shape("blob") } }),
    /patterns\.mine\.kind: "blob" is not a shape/,
  );
  assert.throws(
    make({
      patterns: {
        dots: true,
        mine: { type: "ref", name: "nowhere", depth: 2 },
      },
    }),
    /patterns\.mine\.name: "nowhere" is not a pattern to draw with ref/,
  );
  assert.throws(
    make({ layouts: { ...layouts, x: cutout({ shape: "blob" }) } }),
    /layouts\.x\.shape: "blob" is not a shape/,
  );
  assert.throws(
    make({
      layouts: { ...layouts, x: border({ slot: "trim", corner: "reed" }) },
    }),
    /layouts\.x\.corner: "reed" is not a colour slot/,
  );
  assert.throws(
    make({
      layouts: { ...layouts, x: { a: solid("a"), b: edge({ colour: "z" }) } },
    }),
    /layouts\.x\.b\.colour: "z" is not a colour slot/,
  );
  assert.throws(
    make({ layouts: { ...layouts, x: text({ field: "t", font: "serif" }) } }),
    /layouts\.x\.font: "serif" is not one of this generator's fonts \(it has none\)/,
  );
  // fixed colours are slots; null draws nothing
  assert.doesNotThrow(
    make({
      palette: { ...palette, fixed: { paper: "#ffffff" } },
      layouts: { ...layouts, x: solid("paper") },
      patterns: { dots: true, mine: ground(pick(null, "a")) },
    }),
  );
});

test("with fewer than 3 accents, the default patterns leave out built-ins that need more, and naming one is refused", () => {
  const one = createGenerator({
    palette,
    accents: 1,
    layouts: { l: fill("p") },
  });
  assert.ok(one.vocabulary.patterns.length > 0);
  for (const L of designsOf(one, items(12)))
    assert.doesNotThrow(() =>
      one.draw({ id: "item", design: L }, "l", { size: [200, 200] }),
    );
  assert.ok(!one.vocabulary.patterns.includes("zigzag"));
  assert.throws(
    () =>
      createGenerator({
        palette,
        accents: 1,
        patterns: ["zigzag"],
        layouts: { l: fill("p") },
      }),
    /patterns: the built-in pattern "zigzag" can't be drawn by this generator \(patterns\.zigzag\.children\[0\]\.colour: "b" is not a colour slot here.*\); leave it out, or give the generator more accents/,
  );
});

test("names of shapes, motifs and patterns are checked, and open patterns take any motif", () => {
  const kite = [
    ["M", 0, -0.5],
    ["L", 0.35, 0],
    ["L", 0, 0.5],
    ["L", -0.35, 0],
    ["Z"],
  ];
  const g = createGenerator({
    ...config,
    userShapes: { "my-kite": kite },
    motifs: ["my-kite", "star(8, 3)", "polygon(6)"],
    patterns: {
      tiles: true,
      "my.kites": repeat({ across: 2 }, shape("$motif", { colour: "a" })),
    },
  });
  assert.ok(
    g.vocabulary.patterns.includes("tiles(star(8, 3))") &&
      g.vocabulary.patterns.includes("my.kites(my-kite)"),
  );
  for (const L of designsOf(g, items(8)))
    for (const name of Object.keys(SIZES))
      assert.doesNotThrow(() =>
        g.draw({ id: "item", design: L }, name, {
          size: SIZES[name],
          params: { stripe: true },
        }),
      );
  assert.throws(
    () => createGenerator({ ...config, userShapes: { "my kite": kite } }),
    /userShapes: "my kite" can't be a name; use letters, digits, _, - and \./,
  );
  assert.throws(
    () => createGenerator({ ...config, patterns: { "a(b)": ground("a") } }),
    /patterns: "a\(b\)" can't be a name/,
  );
  assert.throws(
    () => createGenerator({ ...config, motifs: ["star(8)"] }),
    /"star\(8\)" is not a shape: a star is star\(n,k\), two whole numbers/,
  );
  assert.throws(
    () => createGenerator({ ...config, motifs: ["polygon(5,2)"] }),
    /"polygon\(5,2\)" is not a shape: a polygon is polygon\(n\)/,
  );
});

test("American spellings are aliased only in the options that take them, never in names", () => {
  const g = createGenerator({
    ...config,
    patterns: ["dots", "checker"],
    slots: { center: ["dots"] },
    layouts: {
      l: over(fill("center"), border({ slot: "trim", join: "miter" })),
    },
  });
  assert.deepEqual(g.vocabulary.slots.patterns, ["center", "trim"]);
  const [L] = designsOf(g, items(1));
  assert.equal(L.patterns.center, "dots");
  const mitre = createGenerator({
    ...config,
    patterns: ["dots", "checker"],
    slots: { center: ["dots"] },
    layouts: {
      l: over(fill("center"), border({ slot: "trim", join: "mitre" })),
    },
  });
  assert.equal(
    g.draw({ id: "item", design: L }, "l", { size: [200, 200] }).svg,
    mitre.draw({ id: "item", design: L }, "l", { size: [200, 200] }).svg,
  );
  const fixed = createGenerator({
    ...config,
    palette: { ...palette, fixed: { miter: "#123456" } },
    layouts: { l: solid("miter") },
  });
  assert.match(
    fixed.draw({ id: "item", design: designsOf(fixed, items(1))[0] }, "l", {
      size: [10, 10],
    }).svg,
    /fill="#123456"/,
  );
  // names that are spelt like aliased keys: a palette colour, a fixed colour, a layout, an alternative, a pattern, a slot
  const named = createGenerator({
    palette: {
      colors: { ...palette.colours, color: "#123456" },
      fixed: { color: "#654321" },
    },
    patterns: { dots: true, colors: ground("color") },
    slots: { color: ["colors"] },
    layouts: { colors: { color: over(solid("color"), fill("color")) } },
  });
  assert.ok(
    named.vocabulary.colours.includes("color") &&
      !named.vocabulary.colours.includes("colour"),
  );
  assert.deepEqual(named.vocabulary.layouts, ["colors"]);
  assert.deepEqual(named.vocabulary.slots.patterns, ["color"]);
  const [N] = composeSeeds(named, [
    { seed: "n", pinned: { layouts: { colors: "color" } } },
  ]);
  assert.equal(N.patterns.color, "colors");
  assert.match(
    named.draw({ id: "item", design: N }, "colors", { size: [10, 10] }).svg,
    /fill="#654321"/,
  );
  assert.throws(
    () =>
      createGenerator({
        ...config,
        palette: { colours: palette.colours, colors: palette.colours },
      }),
    /both "colors" and "colours"/,
  );
});

test("options read as they are refuse value nodes, and number options refuse other values", () => {
  const make = (p) => () =>
    createGenerator({ ...config, patterns: { dots: true, mine: p } });
  assert.throws(
    make(repeat({ bleed: pick(1, 2) }, ground("a"))),
    /patterns\.mine\.bleed: repeat's bleed can't be a value node; give it as a plain value/,
  );
  assert.throws(
    make(shape("circle", { stretch: pick(true, false) })),
    /patterns\.mine\.stretch: shape's stretch can't be a value node/,
  );
  assert.throws(
    make(
      line(
        [
          [0, 0],
          [1, 1],
        ],
        { cap: pick("round") },
      ),
    ),
    /patterns\.mine\.cap: line's cap can't be a value node/,
  );
  assert.throws(
    make({ type: "subdivide", depth: pick(2, 3), child: ground("a") }),
    /patterns\.mine\.depth: subdivide's depth can't be a value node/,
  );
  assert.throws(
    make(shape("circle", { size: "big" })),
    /patterns\.mine\.size: shape's size must be a number, not "big"/,
  );
  assert.throws(
    make(shape("circle", { rotate: pick(0, "ninety") })),
    /patterns\.mine\.rotate: shape's rotate must be a number, not "ninety"/,
  );
  assert.throws(
    make(shape("circle", { at: [0.5, "top"] })),
    /patterns\.mine\.at\[1\]: must be a number, not "top"/,
  );
  assert.throws(
    make({ type: "concentric", from: "all", step: 0.1, child: ground("a") }),
    /concentric's from must be a number or "cover", not "all"/,
  );
  assert.throws(
    () =>
      createGenerator({
        ...config,
        layouts: { l: cutout({ windowSlot: pick("window", "door") }) },
      }),
    /layouts\.l\.windowSlot: cutout's windowSlot can't be a value node/,
  );
  // concentric's count is a value
  const g = createGenerator({
    ...config,
    patterns: {
      mine: {
        type: "concentric",
        from: "cover",
        step: 0.05,
        count: pick(2, 3),
        child: shape("circle", { colour: "a" }),
      },
    },
    layouts: { l: fill("p") },
  });
  assert.ok(
    g
      .draw({ id: "item", design: designsOf(g, items(1))[0] }, "l", {
        size: [100, 100],
      })
      .svg.split("<path").length <= 5,
  );
});

test("the config itself is checked: its keys, the types of its parts, slots and rules", () => {
  const make = (extra) => () => createGenerator({ ...config, ...extra });
  assert.throws(
    make({ layout: {} }),
    /the look has "layout"; a look has palette, layouts, patterns/,
  );
  assert.doesNotThrow(make({ sizes: { spine: [60, 300] } }));
  assert.throws(
    make({ sizes: { spine: [60] } }),
    /sizes\.spine must be \[width, height\]/,
  );
  assert.throws(
    make({ motifs: "circle" }),
    /motifs must be a list of shape names/,
  );
  assert.throws(make({ layouts: [fill("p")] }), /layouts must be an object/);
  // a slot no layout uses is allowed (a config reused with some of its layouts), but its patterns are still checked
  assert.doesNotThrow(make({ slots: { unused: ["dots"] } }));
  assert.throws(
    make({ slots: { unused: ["plaid"] } }),
    /slots: "unused" lists "plaid"/,
  );
  assert.throws(
    make({ slots: { trim: [] } }),
    /slots\.trim must be a list of pattern names/,
  );
  assert.throws(
    make({ rules: { rythm: [1, 0] } }),
    /rules has "rythm"; the rules are rhythm, maxLoudAccents, minContrast, neighboursShare/,
  );
  assert.throws(
    make({ rules: { rhythm: [] } }),
    /rules\.rhythm must be a list of 0s and 1s, at least one/,
  );
  assert.throws(make({ spread: "yes" }), /spread must be true or false/);
  assert.throws(
    () => composeSeeds(gen, [{ seed: "a", pinned: [] }]),
    /item 1: pinned must be an object of design fields/,
  );
});

test("a helper pattern can be kept out of every slot, for use only through ref", () => {
  const g = createGenerator({
    ...config,
    patterns: {
      dots: true,
      cell: { pattern: shape("circle", { colour: "a" }), choice: false },
      cells: repeat({ across: 2 }, { type: "ref", name: "cell", depth: 1 }),
    },
  });
  assert.deepEqual(g.vocabulary.patterns, ["dots", "cells"]);
  assert.throws(
    () =>
      createGenerator({
        ...config,
        patterns: { dots: true, cell: { pattern: ground("a"), choice: "no" } },
      }),
    /patterns\.cell\.choice must be true or false/,
  );
  assert.throws(
    () =>
      createGenerator({
        ...config,
        patterns: { dots: true, cell: { pattern: ground("a"), hidden: true } },
      }),
    /patterns\.cell has "hidden"/,
  );
  assert.throws(
    () =>
      createGenerator({
        ...config,
        patterns: { dots: true, cell: { pattern: ground("a"), choice: false } },
        slots: { trim: ["cell"] },
      }),
    {
      message: `slots.trim: "cell" has choice: false, so it isn't a choice for a slot; a layout or a pattern can place it directly`,
    },
  );
});

test("a pattern with choice: false is refused as one wherever a slot's pattern is named", () => {
  const patterns = {
    dots: true,
    cell: { pattern: ground("a"), choice: false },
    open: {
      pattern: repeat({ across: 2 }, shape("$motif", { colour: "a" })),
      choice: false,
    },
  };
  const look = {
    palette,
    patterns,
    motifs: ["circle"],
    layouts: { l: fill("p"), back: fill("p") },
  };
  const g = createGenerator(look);
  const [item] = g.compose([{ id: "one" }]).collection;
  const because = (name) =>
    `"${name}" has choice: false, so it isn't a choice for a slot; a layout or a pattern can place it directly`;
  for (const name of ["cell", "open(circle)", "open"]) {
    const design = { ...item.design, patterns: { p: name } };
    assert.throws(() => g.check(design), { message: because(name) });
    const refused = (f) =>
      assert.throws(f, (e) => e.message.endsWith(`: ${because(name)}`));
    refused(() => g.draw({ ...item, design }, "l"));
    refused(() => g.choose([item], item.id, design));
    refused(() => g.compose([{ ...item, design }, { id: "next" }]));
    refused(() =>
      createGenerator({
        ...look,
        fixed: { back: { ...design, windows: {}, layouts: {}, seed: 1 } },
      }),
    );
  }
  // a name the look doesn't have, and a built-in pattern it doesn't list, are refused as they were
  const naming = (name) => () =>
    g.check({ ...item.design, patterns: { p: name } });
  assert.throws(naming("nope"), { message: '"nope" is not a pattern here' });
  assert.throws(naming("checker"), {
    message: `"checker" is not one of this generator's patterns`,
  });
  assert.throws(() => createGenerator({ ...look, slots: { p: ["checker"] } }), {
    message: `slots: "p" lists "checker", which isn't one of this generator's patterns`,
  });
});

test("designs write windows only when the layouts have window slots; check tolerates a removed layout and refuses a malformed design clearly", () => {
  const plain = createGenerator({
    palette,
    patterns: ["dots", "checker"],
    layouts: { l: fill("p") },
  });
  const [L] = designsOf(plain, items(1));
  assert.deepEqual(Object.keys(L), [
    "base",
    "accents",
    "patterns",
    "seed",
    "contrast",
  ]);
  assert.doesNotThrow(() =>
    plain.draw(
      { id: "item", design: { ...L, layouts: { removed: "tall" } } },
      "l",
      { size: [50, 50] },
    ),
  );
  assert.deepEqual(
    composeSeeds(plain, [
      { seed: "x", pinned: { layouts: { removed: "tall" } } },
    ])[0].layouts,
    undefined,
  );
  assert.throws(
    () => plain.check({ ...L, patterns: undefined }),
    /a design needs patterns: \{ pattern slot: pattern name \}/,
  );
  assert.throws(
    () => plain.draw({ id: "item", design: L }, "l", null),
    /draw's options must be an object/,
  );
  assert.throws(
    () => plain.draw({ id: "item", design: [] }, "l", { size: [50, 50] }),
    /item "item": design must be an object/,
  );
});

test("the generator and its vocabulary are read-only", () => {
  assert.ok(
    Object.isFrozen(gen) &&
      Object.isFrozen(gen.vocabulary) &&
      Object.isFrozen(gen.vocabulary.patterns) &&
      Object.isFrozen(gen.vocabulary.slots.patterns),
  );
  assert.throws(() => {
    gen.vocabulary.patterns.push("x");
  });
});

test("layout alternatives change from one item to the next", () => {
  for (const spread of [true, false]) {
    const designs = designsOf(
      createGenerator({
        ...config,
        spread,
        layouts: {
          card: { a: fill("primary"), b: fill("secondary"), c: solid("base") },
        },
      }),
      items(12),
    );
    designs.slice(1).forEach((L, i) => {
      assert.notEqual(L.layouts.card, designs[i].layouts.card);
    });
  }
});
test("default ids differ for drawings that differ in design, text, content or params", () => {
  const [L] = designsOf(gen, items(1));
  const prefix = (d, opts) =>
    /id="([^"]+)-0"/.exec(
      gen.draw({ id: "item", design: d }, "divider", {
        size: [300, 14],
        ...opts,
      }).svg,
    )[1];
  const base = prefix(L, {});
  // two designs with the same seed drawn into the same layout at the same size
  assert.notEqual(
    prefix({ ...L, contrast: L.contrast === "white" ? "navy" : "white" }, {}),
    base,
  );
  assert.notEqual(
    prefix(
      {
        ...L,
        patterns: {
          ...L.patterns,
          primary: L.patterns.primary === "dots" ? "checker" : "dots",
        },
      },
      {},
    ),
    base,
  );
  assert.notEqual(prefix(L, { text: { title: "A" } }), base);
  assert.notEqual(prefix(L, { params: { stripe: true } }), base);
  assert.equal(prefix(L, { text: {}, params: {}, content: {} }), base);
  // minCell, and sizes that round to the same whole pixels
  assert.notEqual(prefix(L, { minCell: 4 }), base);
  assert.equal(prefix(L, { minCell: 1 }), base);
  const sized = (w) =>
    /id="([^"]+)-0"/.exec(
      gen.draw({ id: "item", design: L }, "divider", { size: [w, 14] }).svg,
    )[1];
  assert.notEqual(sized(300.2), sized(300.4));
  // layout names that become the same once characters an id can't hold are replaced
  const two = createGenerator({
    palette,
    patterns: ["dots"],
    layouts: {
      表: fill("p"),
      裏: fill("p"),
      "og image": fill("p"),
      og_image: fill("p"),
    },
  });
  const [T] = designsOf(two, items(1));
  const id = (name) =>
    /id="([^"]+)-0"/.exec(
      two.draw({ id: "item", design: T }, name, { size: [300, 300] }).svg,
    )[1];
  assert.notEqual(id("表"), id("裏"));
  assert.notEqual(id("og image"), id("og_image"));
  // keys a design doesn't have leave the ids as they are
  assert.equal(prefix({ ...L, note: "kept with the design" }, {}), base);
});

test("pinned accents are never drawn as the base", () => {
  const g = createGenerator({
    palette,
    patterns: ["dots"],
    layouts: { l: fill("p") },
  });
  for (let i = 0; i < 300; i++) {
    const [d] = composeSeeds(g, [
      { seed: `s${i}`, pinned: { accents: ["navy", "white", "red"] } },
    ]);
    assert.ok(!d.accents.includes(d.base), `seed s${i}: base ${d.base}`);
  }
  // with every loud colour pinned as an accent, a design on a loud beat takes a quiet base
  const small = createGenerator({
    palette: {
      colours: {
        a: "#111111",
        b: "#eeeeee",
        c: "#d9452b",
        d: "#c99a2e",
        e: "#7fa7c9",
        f: "#22356b",
      },
      loud: ["c", "d"],
    },
    patterns: ["dots"],
    layouts: { l: fill("p") },
  });
  const out = composeSeeds(
    small,
    Array.from({ length: 8 }, (_, i) => ({
      seed: `s${i}`,
      pinned: { accents: ["c", "d", "a"] },
    })),
  );
  for (const d of out) assert.ok(["b", "e", "f"].includes(d.base), d.base);
});

test("a pinned contrast is never drawn as the base or an accent", () => {
  const g = createGenerator({
    palette,
    patterns: ["dots"],
    layouts: { l: fill("p") },
  });
  const out = composeSeeds(
    g,
    Array.from({ length: 300 }, (_, i) => ({
      seed: `s${i}`,
      pinned: { contrast: "navy" },
    })),
  );
  for (const d of out)
    assert.ok(
      d.base !== "navy" && !d.accents.includes("navy") && d.contrast === "navy",
      JSON.stringify(d),
    );
});

test("a design's accents must be different colours", () => {
  assert.throws(
    () =>
      composeSeeds(gen, [
        { seed: "a", pinned: { accents: ["navy", "navy", "red"] } },
      ]),
    /a design's accents must be different colours; got navy, navy, red/,
  );
  const [L] = designsOf(gen, items(1));
  assert.throws(
    () =>
      gen.check({ ...L, accents: [L.accents[0], L.accents[0], L.accents[1]] }),
    /a design's accents must be different colours/,
  );
});

test("panels' count, recursion depths, concentric's from, dashes and sizes are checked when the generator is made", () => {
  const make = (l) => () =>
    createGenerator({ palette, patterns: ["dots"], layouts: { l } });
  const count =
    /layouts\.l\.count: must map minimum lengths to panel counts, e\.g\. \{ 0: 2, 600: 3 \}/;
  for (const c of [
    3,
    {},
    { 0: 1e9 },
    { 0: "x" },
    { 0: 0 },
    { 0: 2.5 },
    { wide: 2 },
    [2],
  ])
    assert.throws(
      make(panels({ slots: ["p"], count: c })),
      count,
      JSON.stringify(c),
    );
  assert.doesNotThrow(
    make(panels({ slots: ["p"], count: { 0: 2, 600: 3, 1000: 100 } })),
  );
  assert.doesNotThrow(
    make(
      panels({
        slots: ["p"],
        count: JSON.parse('{"0": 2, "1e3": 4, "640.5": 3}'),
      }),
    ),
  );
  for (const c of [{ "-1": 2 }, { "": 2 }, { Infinity: 2 }])
    assert.throws(
      make(panels({ slots: ["p"], count: c })),
      count,
      JSON.stringify(c),
    );
  const own = (p) => () =>
    createGenerator({
      palette,
      patterns: { mine: p },
      layouts: { l: fill("p") },
    });
  assert.throws(
    own({ type: "ref", name: "mine", depth: 100000 }),
    /patterns\.mine\.depth: ref's depth must be a whole number from 1 to 64, not 100000/,
  );
  assert.throws(
    own({ type: "subdivide", depth: 65, child: ground("a") }),
    /patterns\.mine\.depth: subdivide's depth must be a whole number from 1 to 64/,
  );
  assert.throws(
    own({ type: "subdivide", depth: 2.5, child: ground("a") }),
    /subdivide's depth must be a whole number/,
  );
  // the deepest recursion allowed ends with a limit, not a stack overflow
  const deep = createGenerator({
    palette,
    patterns: {
      mine: {
        type: "subdivide",
        depth: 64,
        child: { type: "ref", name: "mine", depth: 64 },
      },
    },
    layouts: { l: fill("p") },
  });
  assert.throws(
    () =>
      deep.draw({ id: "item", design: designsOf(deep, items(1))[0] }, "l", {
        size: [400, 400],
        minCell: 0,
      }),
    /more than \d+ (pattern nodes|levels deep)/,
  );
  assert.throws(
    own({ type: "concentric", step: 0.1, child: ground("a") }),
    /patterns\.mine: pattern node "concentric" needs "from"/,
  );
  assert.throws(
    own(
      line(
        [
          [0, 0],
          [1, 1],
        ],
        { colour: "a", dash: ["x"] },
      ),
    ),
    /patterns\.mine\.dash: line's dash must be a list of numbers of 0 or more, or null, false or 0 for none, not \["x"\]/,
  );
  for (const none of [null, false, 0, param("d", null), param("d", 0)])
    assert.doesNotThrow(
      own(
        line(
          [
            [0, 0],
            [1, 1],
          ],
          { colour: "a", dash: none },
        ),
      ),
    );
  assert.throws(
    own(
      line(
        [
          [0, 0],
          [1, 1],
        ],
        { colour: "a", dash: [range(1, 2), 1] },
      ),
    ),
    /line's dash must be a list of numbers/,
  );
  // '' and true are refused as likely mistakes
  for (const bad of ["", true])
    assert.throws(
      own(
        line(
          [
            [0, 0],
            [1, 1],
          ],
          { colour: "a", dash: bad },
        ),
      ),
      /line's dash must be a list of numbers of 0 or more, or null, false or 0 for none/,
    );
  // dash: 0 draws as no dash at all
  const drawn = (dash) => {
    const g = createGenerator({
      palette,
      patterns: {
        mine: line(
          [
            [0, 0],
            [1, 1],
          ],
          { colour: "a", dash },
        ),
      },
      layouts: { l: fill("p") },
    });
    return g.draw({ id: "item", design: designsOf(g, ["a"])[0] }, "l", {
      size: [100, 100],
    }).svg;
  };
  assert.match(drawn(null), /<path [^>]*fill="none" stroke=/);
  assert.equal(drawn(0), drawn(null));
  assert.equal(drawn(param("d", 0)), drawn(null));
  assert.throws(
    own(shape("circle", { colour: "a", strokeWidth: -1 })),
    /patterns\.mine\.strokeWidth: shape's strokeWidth must be 0 or more, not -1/,
  );
  // a step's increment and a range's bounds are not values it gives: tapering widths and sizes are allowed
  assert.doesNotThrow(
    own(
      concentric(
        { from: "cover", step: 0.1 },
        line(
          [
            [0, 0],
            [0.5, 0],
          ],
          { colour: "a", width: step(0.2, -0.03, "copy") },
        ),
      ),
    ),
  );
  assert.doesNotThrow(
    own(
      concentric(
        { from: "cover", step: 0.1 },
        shape("circle", { colour: "a", strokeWidth: step(0.1, -0.02, "copy") }),
      ),
    ),
  );
  assert.doesNotThrow(
    make(cutout({ shape: "circle", size: step(0.9, -0.1, "depth") })),
  );
  assert.doesNotThrow(make(edge({ thickness: range(-0.05, 0.2) })));
  assert.doesNotThrow(
    make(
      split("x", [
        [step(0.3, -0.05, "depth"), fill("p")],
        ["*", fill("q")],
      ]),
    ),
  );
  assert.doesNotThrow(make(panels({ slots: ["p"], jitter: range(-0.1, 0.2) })));
  assert.throws(
    make(edge({ thickness: -1 })),
    /layouts\.l\.thickness: edge's thickness must be 0 or more, not -1/,
  );
  assert.throws(
    make(
      split(
        "x",
        [
          [0.5, fill("p")],
          ["*", fill("q")],
        ],
        { rule: -2 },
      ),
    ),
    /layouts\.l\.rule: split's rule must be 0 or more/,
  );
});

test("a generator with pattern slots and nothing to fill them is refused when it is made; text with no fonts is refused when drawn", () => {
  assert.throws(
    () => createGenerator({ palette, accents: 0, layouts: { l: fill("p") } }),
    /the layouts have pattern slots \(p\), but no built-in pattern can be drawn by this generator: every built-in pattern needs accent slots \(it has 0\)/,
  );
  assert.throws(
    () => createGenerator({ palette, patterns: [], layouts: { l: fill("p") } }),
    /the layouts have pattern slots \(p\), but patterns gives none to choose/,
  );
  assert.throws(
    () => createGenerator({ palette, patterns: {}, layouts: { l: fill("p") } }),
    /patterns gives none to choose/,
  );
  assert.throws(
    () =>
      createGenerator({
        palette,
        patterns: { cell: { pattern: ground("a"), choice: false } },
        layouts: { l: fill("p") },
      }),
    /\(each has choice: false\)/,
  );
  // with no pattern slots, no patterns are needed
  assert.doesNotThrow(() =>
    designsOf(
      createGenerator({
        palette,
        accents: 0,
        layouts: { l: solid("base") },
      }),
      items(2),
    ),
  );
  const g = createGenerator({
    palette,
    layouts: {
      l: over(solid("base"), box({}, text({ field: "t" }))),
      alt: { a: solid("base"), b: text({ field: "t" }) },
    },
  });
  const [L] = composeSeeds(g, [
    { seed: "x", pinned: { layouts: { alt: "b" } } },
  ]);
  assert.throws(
    () =>
      g.draw({ id: "item", design: L }, "l", {
        size: [100, 100],
        text: { t: "Hi" },
      }),
    /layouts\.l\.children\[1\]\.child: a text node needs a font, and this generator has no fonts; give it fonts, loaded with loadFont/,
  );
  assert.throws(
    () =>
      g.draw({ id: "item", design: L }, "alt", {
        size: [100, 100],
        text: { t: "Hi" },
      }),
    /^Error: layouts\.alt\.b: a text node needs a font/,
  );
});

test("numbers resolved at draw time are checked, so no NaN reaches the SVG", () => {
  const mine = (p) => {
    const g = createGenerator({
      palette,
      patterns: { mine: p },
      layouts: { l: fill("p") },
    });
    return (params) =>
      g.draw(
        {
          id: "item",
          design: { ...designsOf(g, items(1))[0], patterns: { p: "mine" } },
        },
        "l",
        { size: [100, 100], params },
      ).svg;
  };
  assert.throws(
    () =>
      mine(shape("circle", { colour: "a", size: param("s", 1) }))({ s: "x" }),
    /shape's size must be a number, not "x"/,
  );
  assert.throws(
    () =>
      mine(shape("circle", { colour: "a", rotate: param("r", 0) }))({ r: "x" }),
    /shape's rotate must be a number/,
  );
  assert.throws(
    () =>
      mine(shape("circle", { colour: "a", at: [param("x", 0.5), 0.5] }))({
        x: "left",
      }),
    /shape's at\[0\] must be a number, not "left"/,
  );
  assert.throws(
    () =>
      mine(
        line(
          [
            [0, 0],
            [1, 1],
          ],
          { colour: "a", width: param("w", 0.1) },
        ),
      )({ w: "x" }),
    /line's width must be a number, not "x"/,
  );
  assert.throws(
    () =>
      mine(
        line(
          [
            [0, 0],
            [1, 1],
          ],
          { colour: "a", dash: param("d", [1, 1]) },
        ),
      )({ d: ["x"] }),
    /line's dash must be a list of numbers/,
  );
  assert.throws(
    () =>
      mine(repeat({ lattice: "rect", aspect: param("a", 1) }, ground("a")))({
        a: -1,
      }),
    /a lattice needs "aspect" above 0/,
  );
  const lay = (l) => {
    const g = createGenerator({ palette, patterns: ["dots"], layouts: { l } });
    // the params are the item's: a param given as null in draw's options would be left out
    return (params) =>
      g.draw({ id: "item", design: designsOf(g, items(1))[0], params }, "l", {
        size: [100, 100],
      }).svg;
  };
  assert.throws(
    () => lay(edge({ thickness: param("t", 0.1) }))({ t: "x" }),
    /layout "l": edge's thickness must be a number, not "x"/,
  );
  assert.throws(
    () =>
      lay(
        split(
          "x",
          [
            [0.5, fill("p")],
            ["*", fill("q")],
          ],
          { rule: param("r", 4) },
        ),
      )({ r: "x" }),
    /layout "l": split's rule must be a number, not "x"/,
  );
  assert.throws(
    () => lay(panels({ slots: ["p"], rule: param("r", 4) }))({ r: "wide" }),
    /layout "l": panels' rule must be a number, not "wide"/,
  );
  // a width or size from a param below 0 counts as 0; a line is never thinner than 1 px; an outline tapered below 0 is not drawn
  assert.doesNotMatch(
    lay(panels({ slots: ["p"], rule: param("r", 4) }))({ r: -3 }),
    /<rect/,
  );
  assert.doesNotMatch(
    lay(edge({ thickness: param("t", 0.1) }))({ t: -1 }),
    /<rect/,
  );
  assert.match(
    mine(
      line(
        [
          [0, 0],
          [1, 1],
        ],
        { colour: "a", width: param("w", 0.1) },
      ),
    )({ w: -1 }),
    /stroke-width="1"/,
  );
  assert.doesNotMatch(
    mine(shape("circle", { colour: "a", strokeWidth: param("s", 0.1) }))({
      s: -0.1,
    }),
    /stroke-width="-/,
  );
  assert.throws(
    () =>
      lay(box({ at: [param("x", 0), 0], size: [1, 1] }, fill("p")))({ x: "x" }),
    /layout "l": box's at\[0\] must be a number/,
  );
  assert.throws(
    () => lay(cutout({ shape: "circle", size: param("s", 0.5) }))({ s: null }),
    /layout "l": cutout's size must be a number, not null/,
  );
  for (const svg of [
    lay(edge({ thickness: param("t", 0.1) }))({}),
    lay(
      split(
        "x",
        [
          [0.5, fill("p")],
          ["*", fill("q")],
        ],
        { rule: param("r", true) },
      ),
    )({}),
  ])
    assert.doesNotMatch(svg, /NaN/);
});

test("names from the object prototype are ordinary names in params, slots, content, pins and designs", () => {
  const g = createGenerator({
    palette,
    patterns: ["dots", "checker"],
    layouts: {
      l: over(
        fill("constructor"),
        cutout({ shape: "circle" }, fill("toString")),
      ),
    },
  });
  const [L] = designsOf(g, items(1));
  assert.ok(
    ["dots", "checker"].includes(L.patterns.constructor) &&
      Object.hasOwn(L.patterns, "constructor"),
  );
  // a design lacking the slot "constructor" is filled from its seed, as an own property, not read from the prototype
  const lacking = { ...L, patterns: { toString: L.patterns.toString } };
  assert.equal(g.check(lacking), lacking);
  const drawn = (design) =>
    g.draw({ id: "item", design }, "l", { size: [100, 100], id: "x" }).svg;
  assert.ok(
    ["dots", "checker"].some(
      (p) =>
        drawn(lacking) ===
        drawn({
          ...L,
          patterns: { toString: L.patterns.toString, constructor: p },
        }),
    ),
  );
  assert.doesNotMatch(
    g.draw({ id: "item", design: L }, "l", { size: [100, 100], content: {} })
      .svg,
    /<image/,
  );
  const p = createGenerator({
    palette,
    patterns: {
      dots: true,
      mine: shape("circle", { colour: "a", size: param("toString", 0.5) }),
    },
    layouts: { l: fill("p") },
  });
  const [P] = composeSeeds(p, [
    { seed: "p", pinned: { patterns: { p: "mine" } } },
  ]);
  assert.match(
    p.draw({ id: "item", design: P }, "l", { size: [100, 100] }).svg,
    /<path d="M25 50/,
  );
  // a design's windows, for a cutout shaped by the design
  const w = createGenerator({
    palette,
    patterns: ["dots"],
    motifs: ["circle"],
    layouts: { l: cutout({ windowSlot: "constructor" }) },
  });
  const [W] = designsOf(w, items(1));
  assert.equal(
    w.draw({ id: "item", design: { ...W, windows: {} } }, "l", {
      size: [100, 100],
    }).svg,
    w.draw(
      { id: "item", design: { ...W, windows: { constructor: "circle" } } },
      "l",
      {
        size: [100, 100],
      },
    ).svg,
  );
});

test("params, text and content are read as plain objects; a number param must be a number", () => {
  const g = createGenerator({
    palette,
    patterns: {
      dots: true,
      mine: shape("circle", { colour: "a", size: param("s", 0.5) }),
    },
    layouts: { l: fill("p") },
  });
  const [P] = composeSeeds(g, [
    { seed: "p", pinned: { patterns: { p: "mine" } } },
  ]);
  class Params {
    get s() {
      return 0.2;
    }
  }
  assert.equal(
    g.draw({ id: "item", design: P }, "l", {
      size: [100, 100],
      params: new Params(),
      id: "x",
    }).svg,
    g.draw({ id: "item", design: P }, "l", { size: [100, 100], id: "x" }).svg,
  );
  assert.throws(
    () =>
      g.draw({ id: "item", design: P }, "l", {
        size: [100, 100],
        params: { s: "0.5" },
      }),
    /shape's size must be a number, not "0\.5"/,
  );
});

test("carpet draws in a border, in panels and in a strip without reaching the node limit", () => {
  const g = createGenerator({
    palette,
    layouts: {
      card: over(fill("p"), border({ slot: "edge" })),
      run: panels({ slots: ["p"], count: { 0: 5 } }),
      strip: fill("p"),
    },
  });
  const [L] = composeSeeds(g, [
    { seed: "c", pinned: { patterns: { p: "carpet", edge: "carpet" } } },
  ]);
  for (const [name, w, h] of [
    ["card", 400, 300],
    ["card", 1200, 630],
    ["card", 1920, 1080],
    ["run", 400, 300],
    ["strip", 1200, 14],
  ]) {
    const { svg } = g.draw({ id: "item", design: L }, name, { size: [w, h] });
    assert.ok(svg.length < 250000, `${name} ${w}×${h}: ${svg.length} bytes`);
  }
});

test("pinned patterns, windows and layouts must be objects", () => {
  assert.throws(
    () => composeSeeds(gen, [{ seed: "a", pinned: { patterns: "dots" } }]),
    /item 1: pinned patterns must be an object: \{ pattern slot: pattern name \}, or false or \[\] for none/,
  );
  assert.throws(
    () => composeSeeds(gen, [{ seed: "a", pinned: { windows: ["circle"] } }]),
    /item 1: pinned windows must be an object: \{ window slot: shape name \}/,
  );
  assert.throws(
    () => composeSeeds(gen, [{ seed: "a", pinned: { layouts: "x" } }]),
    /item 1: pinned layouts must be an object: \{ layout: alternative \}/,
  );
  // null is ignored, as if left out
  assert.deepEqual(
    composeSeeds(gen, [
      { seed: "a", pinned: { patterns: null, windows: null, layouts: null } },
    ]),
    designsOf(gen, ["a"]),
  );
  // false and [] pin nothing, as if left out
  for (const none of [false, []])
    assert.deepEqual(
      composeSeeds(gen, [
        { seed: "a", pinned: { patterns: none, windows: none, layouts: none } },
      ]),
      designsOf(gen, ["a"]),
    );
  assert.throws(
    () => composeSeeds(gen, [{ seed: "a", pinned: { patterns: true } }]),
    /item 1: pinned patterns must be an object/,
  );
});

test("an edge with no thickness writes no rect", () => {
  const g = createGenerator({
    palette,
    patterns: ["dots"],
    layouts: {
      l: edge({ thickness: param("t", 0.1), side: param("s", "left") }),
    },
  });
  const [design] = designsOf(g, items(1));
  const svg = (params) =>
    g.draw({ id: "item", design, params }, "l", { size: [100, 100] }).svg;
  for (const s of ["left", "right", "top", "bottom"]) {
    assert.match(svg({ s }), /<rect /, `${s}: an edge with thickness`);
    for (const t of [0, -0.2])
      assert.doesNotMatch(svg({ s, t }), /<rect /, `${s}, thickness ${t}`);
  }
  assert.throws(() => svg({ s: "middle", t: 0 }), /"middle" is not a side/);
});

test("a value counting by a counter its context doesn't provide is refused when the generator is made", () => {
  const make =
    (patterns, l = fill("p")) =>
    () =>
      createGenerator({ palette, patterns, layouts: { l } });
  const by = (b) => ground({ value: "cycle", by: b, values: ["a", "b"] });
  // a single row of cells counts only column
  assert.throws(
    make({ band: repeat({ lattice: "row", across: 6 }, by("row")) }),
    /^Error: patterns\.band\.child\.colour\.by: cycle counts by "row", which isn't counted here; the counters here are column, depth$/,
  );
  // a pattern drawn with ref is checked in every place that draws it
  const shared = { pattern: by("row"), choice: false };
  assert.doesNotThrow(
    make({
      shared,
      grid: repeat({ lattice: "square" }, ref("shared", { depth: 1 })),
    }),
  );
  assert.throws(
    make({
      shared,
      grid: repeat({ lattice: "square" }, ref("shared", { depth: 1 })),
      band: repeat({ lattice: "row" }, ref("shared", { depth: 1 })),
    }),
    /^Error: patterns\.shared\.colour\.by: cycle counts by "row", which isn't counted where patterns\.band\.child draws it with ref; the counters there are column, depth$/,
  );
  // checker is made from column and row
  assert.throws(
    make({ band: repeat({ lattice: "row" }, by("checker")) }),
    /patterns\.band\.child\.colour\.by: cycle counts by "checker"/,
  );
  // depth is 0 outside recursion: not nested
  assert.doesNotThrow(make({ flat: by("depth") }));
  // each lattice's own counters, and copy in a symmetry, concentric or rays
  const lattices = {
    row: ["column"],
    square: ["column", "row", "checker"],
    rect: ["column", "row", "checker"],
    brick: ["column", "row", "checker"],
    hex: ["column", "row", "checker"],
    tri: ["column", "row", "checker", "orientation"],
  };
  for (const [lattice, counters] of Object.entries(lattices))
    for (const c of [...counters, "depth"])
      assert.doesNotThrow(
        make({ p1: repeat({ lattice }, by(c)) }),
        `${lattice} ${c}`,
      );
  assert.doesNotThrow(
    make({ p1: repeat({ lattice: "hex", symmetry: "c6" }, by("copy")) }),
  );
  assert.throws(
    make({ p1: repeat({ lattice: "hex" }, by("copy")) }),
    /patterns\.p1\.child\.colour\.by: cycle counts by "copy"/,
  );
  assert.doesNotThrow(
    make({ p1: concentric({ from: "cover", step: 0.1 }, by("copy")) }),
  );
  // a layout counts nothing; values drawn from the seed are allowed there
  assert.throws(
    make(["dots"], cutout({ shape: "circle", size: step(0.9, -0.1) })),
    /^Error: layouts\.l\.size\.by: step counts by "column", which isn't counted here; the counters here are depth$/,
  );
  assert.doesNotThrow(
    make(["dots"], cutout({ shape: "circle", size: range(0.5, 0.9) })),
  );
});
