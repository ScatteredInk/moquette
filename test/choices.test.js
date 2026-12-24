import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  loadFont,
  anchor,
  border,
  box,
  byChoice,
  byContrast,
  byVariant,
  chance,
  cutout,
  cycle,
  edge,
  fill,
  ground,
  layers,
  line,
  lookup,
  once,
  over,
  panels,
  param,
  pick,
  range,
  ref,
  repeat,
  shape,
  solid,
  split,
  subdivide,
  text,
} from "../src/index.js";
import { createGenerator as previousVersion } from "moquette-0.3";
import { composeSeeds } from "../src/generator.js";
import { accentRoles, formerLook } from "./look-roles.js";

// named choices: values a look lists, one of which each design records, and byChoice, a table read by it
const FONT = loadFont(
  readFileSync(
    new URL("../examples/fonts/ArchivoBlack-Regular.ttf", import.meta.url),
  ),
);
const PHOTO = "https://example.com/a.png";
const palette = {
  colours: {
    red: "#d8322a",
    yellow: "#f4c82a",
    green: "#2f8a4a",
    navy: "#1d2444",
    pink: "#e8488a",
    natural: "#e9dfc8",
  },
};
const fixedColours = { ink: "#1b1b1f", paper: "#f4efe4" };
const design = {
  base: "natural",
  accents: ["red", "navy"],
  contrast: "green",
  patterns: { field: "spots" },
  seed: 7,
};
const patterns = {
  spots: layers(ground("base"), shape("circle", { colour: "a" })),
  bars: layers(
    ground("b"),
    repeat({ lattice: "row", size: 0.4 }, shape("square", { colour: "a" })),
  ),
};
const choices = { mode: ["one", "two"], form: ["square", "circle"] };
const look = (more = {}) => ({
  palette,
  roles: accentRoles(2, fixedColours),
  patterns,
  choices,
  layouts: { cover: fill("field") },
  sizes: { cover: [300, 400] },
  ...more,
});
const item = (choices, more = {}) => ({
  id: "x",
  design: { ...design, ...(choices && { choices }) },
  ...more,
});
// every image beside the collection, given its size
const sized = () => ({ href: PHOTO, size: [200, 100] });
const drawn = (gen, it, layout = "cover") =>
  gen.draw(it, layout, { id: "d", inner: true, images: sized }).svg;

// each place a table can stand, as a look made by `c`: a byChoice of `mode`, or its entry written in place
const PLACES = {
  "an option": (c) => ({
    layouts: { cover: solid(c({ one: "a", two: "b" })) },
  }),
  "an option with otherwise": (c) => ({
    layouts: { cover: solid(c({ one: "a" }, "paper")) },
  }),
  "a child of over": (c) => ({
    layouts: {
      cover: over(solid("base"), c({ one: fill("field"), two: solid("b") })),
    },
  }),
  "a box's, a cutout's and a split part's child": (c) => ({
    layouts: {
      cover: split("y", [
        [0.3, c({ one: solid("a"), two: fill("field") })],
        [0.3, box({}, c({ one: solid("b"), two: fill("field") }))],
        [
          "*",
          cutout(
            { shape: "circle" },
            c({ one: fill("field"), two: solid("ink") }),
          ),
        ],
      ]),
    },
  }),
  when: (c) => ({
    layouts: {
      cover: over(
        solid("base"),
        edge({ side: "left", colour: "a", when: c({ one: true }, false) }),
      ),
    },
  }),
  opacity: (c) => ({
    patterns: {
      spots: layers(
        ground("base"),
        repeat(
          { lattice: "square", across: 3, opacity: c({ one: 0.8, two: 0.6 }) },
          shape("circle", {
            colour: "a",
            opacity: c({ one: range(0.2, 0.9), two: cycle(0.3, 1) }),
          }),
        ),
      ),
    },
    layouts: {
      cover: over(
        fill("field", { opacity: c({ one: 0.5 }, 1) }),
        solid("b", { opacity: c({ one: 0, two: once(range(0.1, 0.4), "o") }) }),
      ),
    },
  }),
  "a text's options": (c) => ({
    fonts: { f: FONT, g: FONT },
    layouts: {
      cover: over(
        solid("base"),
        text({
          field: "title",
          font: c({ one: "f", two: "g" }),
          size: c({ one: 0.1, two: range(0.05, 0.2) }),
          colour: c({ one: "ink", two: "a" }),
          on: c({ one: "base", two: "paper" }),
          light: c({ one: "paper", two: "b" }),
          align: c({ one: "centre", two: "right" }),
          valign: c({ one: "top", two: "bottom" }),
          case: c({ one: "upper" }, "none"),
          tracking: c({ one: 0.1, two: 0 }),
          leading: c({ one: 1.1, two: 1.5 }),
          lines: c({ one: 1, two: 3 }),
          fit: c({ one: "shrink", two: "none" }),
          pad: c({ one: 0.05, two: 0.1 }),
          rotate: c({ one: 0, two: 90 }),
          when: c({ one: true, two: chance(0.99) }),
          opacity: c({ one: 0.5, two: 0.75 }),
        }),
      ),
    },
  }),
  "a fill's grid": (c) => ({
    patterns: {
      spots: subdivide(
        { depth: 4, ratio: range(0.3, 0.7) },
        ground(cycle("a", "b")),
      ),
    },
    layouts: {
      cover: split("y", [
        [0.5, fill("field", { grid: c({ one: [4, 4], two: [6, 3] }) })],
        ["*", fill("field", { grid: [c({ one: 4, two: 6 }), 2] })],
      ]),
    },
  }),
  "a cutout's options": (c) => ({
    layouts: {
      cover: cutout({
        shape: c({ one: "square", two: "triangle" }),
        size: c({ one: [0.8, 0.4], two: range(0.4, 0.9) }),
        at: c({ one: [0.4, 0.5], two: [range(0.4, 0.6), 0.6] }),
        rotate: c({ one: range(0, 90), two: 20 }),
        mirror: c({ one: "x", two: false }),
        colour: "a",
      }),
    },
  }),
  duotone: (c) => ({
    layouts: {
      cover: cutout({
        shape: "square",
        content: "photo",
        duotone: c({ one: ["ink", "paper"], two: false }),
      }),
    },
  }),
  "behind a contained image": (c) => ({
    layouts: {
      cover: cutout(
        {
          shape: c({ one: "circle", two: "square" }),
          content: "wide",
          fit: "contain",
        },
        c({ one: solid("a"), two: fill("field") }),
      ),
    },
  }),
  "a split's sizes and rule": (c) => ({
    layouts: {
      cover: split(
        "x",
        [
          [c({ one: 0.2, two: range(0.3, 0.6) }), solid("a")],
          ["*", solid("b")],
        ],
        { rule: c({ one: true, two: false }) },
      ),
    },
  }),
  "a pattern placed directly": (c) => ({
    layouts: {
      cover: split("y", [
        [0.5, fill({ pattern: c({ one: "spots", two: "bars" }) })],
        [
          0.3,
          border({
            pattern: c({ one: "bars", two: "spots" }),
            thickness: 20,
          }),
        ],
        [
          "*",
          panels({
            slots: [
              { pattern: c({ one: "spots", two: "bars" }), key: "k" },
              "field",
            ],
          }),
        ],
      ]),
    },
  }),
  "a border's join and corner": (c) => ({
    layouts: {
      cover: border({
        slot: "field",
        thickness: 30,
        corner: c({ one: "b", two: layers(ground("a"), shape("star(5,2)")) }),
      }),
    },
  }),
  "a pattern's options": (c) => ({
    patterns: {
      spots: layers(
        ground("base"),
        repeat(
          {
            lattice: c({ one: "square", two: "hex" }),
            across: c({ one: 4, two: 3 }),
          },
          shape(c({ one: "circle", two: "square" }), {
            colour: c({ one: cycle("a", "b"), two: "ink" }),
            size: c({ one: range(0.2, 0.5), two: range(0.6, 0.9) }),
            mirror: c({ one: "x", two: "y" }),
          }),
        ),
      ),
    },
  }),
  "a pattern's child, layers and ref": (c) => ({
    patterns: {
      ...patterns,
      spots: layers(
        ground("base"),
        c({ one: shape("circle", { colour: "a" }), two: solid("b") }),
        repeat(
          { lattice: "square", across: 2 },
          c({
            one: ref(c({ one: "bars", two: "dot" }), { depth: 1 }),
            two: ref("dot", { depth: 1 }),
          }),
        ),
      ),
      dot: { pattern: shape("circle", { colour: "ink" }), choice: false },
    },
  }),
  "inside values that differ from cell to cell": (c) => ({
    patterns: {
      spots: repeat(
        { lattice: "square", across: 4 },
        ground(
          pick(
            c({ one: "a", two: "ink" }),
            cycle("b", c({ one: "base", two: "contrast" })),
            once(c({ one: pick("a", "b"), two: "paper" }), "k"),
          ),
        ),
      ),
    },
  }),
  "a table in a table": (c) => ({
    layouts: {
      cover: over(
        solid(c({ one: lookup("p", { u: "a" }, "b"), two: "ink" })),
        lookup("p", {
          u: c({ one: fill("field"), two: solid("b") }),
          v: solid("a"),
        }),
      ),
    },
  }),
  "a built shape's part": (c) => ({
    userShapes: {
      piece: {
        parts: [
          {
            shape: c({ one: "square", two: "circle" }),
            size: c({ one: 0.5, two: range(0.4, 0.9) }),
            rotate: range(0, 90),
          },
          {
            shape: "circle",
            size: 0.3,
            cut: true,
            when: c({ one: true }, false),
          },
        ],
      },
    },
    layouts: { cover: cutout({ shape: "piece", colour: "a" }) },
  }),
};

test("byChoice draws as its entry written in its place, wherever a lookup can stand", () => {
  for (const [place, made] of Object.entries(PLACES))
    for (const mode of choices.mode) {
      const gen = createGenerator(
        look(made((values, otherwise) => byChoice("mode", values, otherwise))),
      );
      const plain = createGenerator(
        look(made((values, otherwise) => values[mode] ?? otherwise)),
      );
      const it = item(
        { mode },
        {
          params: { p: "u" },
          text: { title: "Aerial history" },
          content: { photo: PHOTO, wide: "w.png" },
        },
      );
      assert.equal(drawn(gen, it), drawn(plain, it), `${place}, ${mode}`);
      const at = (g) =>
        g.geometry(it, "cover").regions.map(({ path: _, ...r }) => r);
      assert.deepEqual(at(gen), at(plain), `${place}, ${mode}`);
    }
});

test("byContrast draws as the entry the design's colours give, wherever a lookup can stand", () => {
  const by = (values, otherwise) =>
    byContrast("base", { paper: 4.5 }, values.one, values.two ?? otherwise);
  for (const [place, made] of Object.entries(PLACES))
    for (const [mode, base] of [
      ["one", "navy"],
      ["two", "natural"],
    ]) {
      const gen = createGenerator(look(made(by)));
      const plain = createGenerator(
        look(made((values, otherwise) => values[mode] ?? otherwise)),
      );
      const it = {
        id: "x",
        design: { ...design, base, accents: ["red", "pink"] },
        params: { p: "u" },
        text: { title: "Aerial history" },
        content: { photo: PHOTO, wide: "w.png" },
      };
      assert.equal(drawn(gen, it), drawn(plain, it), `${place}, ${mode}`);
      const at = (g) =>
        g.geometry(it, "cover").regions.map(({ path: _, ...r }) => r);
      assert.deepEqual(at(gen), at(plain), `${place}, ${mode}`);
      assert.deepEqual(gen.problems(it), plain.problems(it));
    }
});

test("the value itself names a shape, a pattern, a slot or a setting", () => {
  const gen = createGenerator(
    look({
      choices: {
        form: ["square", "triangle"],
        tex: ["spots", "bars"],
        tone: ["a", "ink"],
        side: ["left", "right"],
      },
      userShapes: { piece: { parts: [{ shape: byChoice("form") }] } },
      layouts: {
        cover: over(
          fill({ pattern: byChoice("tex") }),
          edge({ side: byChoice("side"), colour: byChoice("tone") }),
          cutout({ shape: "piece", size: [0.5, 0.2] }),
          cutout({ shape: byChoice("form"), size: [0.2, 0.5], colour: "b" }),
        ),
      },
    }),
  );
  const plain = createGenerator(
    look({
      userShapes: { piece: { parts: [{ shape: "triangle" }] } },
      layouts: {
        cover: over(
          fill({ pattern: "bars" }),
          edge({ side: "right", colour: "ink" }),
          cutout({ shape: "piece", size: [0.5, 0.2] }),
          cutout({ shape: "triangle", size: [0.2, 0.5], colour: "b" }),
        ),
      },
    }),
  );
  const it = item({
    form: "triangle",
    tex: "bars",
    tone: "ink",
    side: "right",
  });
  assert.equal(drawn(gen, it), drawn(plain, it));
  const regions = gen.geometry(it, "cover").regions;
  assert.equal(regions[1].pattern, "bars");
  assert.equal(regions[4].shape, "triangle");
});

test("eighteen patterns for each pair draw as one with two choices", () => {
  const rings = {
    black: "ink",
    mono: "a",
    dots: "a",
    duo: "a",
    paper: "ink",
    pop: "a",
  };
  const spots = {
    black: "a",
    mono: "a",
    dots: "ink",
    duo: "b",
    paper: "paper",
    pop: "contrast",
  };
  const sizes = {
    now: range(0.32, 0.58),
    apart: range(0.2, 0.47),
    overlap: range(0.32, 0.75),
  };
  const colony = (ring, spot, size) =>
    layers(
      ground("base"),
      repeat(
        { lattice: "hex", across: 5 },
        layers(
          shape("circle", { colour: ring, strokeWidth: 0.04, size }),
          shape("circle", { colour: spot, size, at: [range(0.3, 0.7), 0.5] }),
        ),
      ),
    );
  const one = createGenerator(
    look({
      choices: { treatment: Object.keys(rings), geometry: Object.keys(sizes) },
      patterns: {
        colony: colony(
          byChoice("treatment", rings),
          byChoice("treatment", spots),
          byChoice("geometry", sizes),
        ),
      },
    }),
  );
  for (const treatment of Object.keys(rings))
    for (const geometry of Object.keys(sizes)) {
      const name = `colony-${treatment}-${geometry}`;
      const pair = createGenerator(
        look({
          patterns: {
            [name]: colony(rings[treatment], spots[treatment], sizes[geometry]),
          },
        }),
      );
      const of = (pattern, choices) => ({
        id: "x",
        design: { ...design, patterns: { field: pattern }, choices },
      });
      assert.equal(
        drawn(one, of("colony", { treatment, geometry })),
        drawn(pair, of(name)),
      );
    }
});

test("an open pattern whose motif stands in one entry draws in both", () => {
  const gen = createGenerator(
    look({
      motifs: ["star(5,2)"],
      patterns: {
        tile: shape(byChoice("mode", { one: "$motif", two: "square" }), {
          colour: "a",
        }),
      },
    }),
  );
  const with_ = (mode) => ({
    id: "x",
    design: {
      ...design,
      patterns: { field: "tile(star(5,2))" },
      choices: { mode },
    },
  });
  assert.notEqual(drawn(gen, with_("one")), drawn(gen, with_("two")));
});

test("a built shape keeps its proportions when the shape its design draws does", () => {
  const made = (shape_) =>
    createGenerator(
      look({
        userShapes: { piece: { parts: [{ shape: shape_ }] } },
        patterns: {
          spots: repeat(
            { lattice: "rect", across: 2, aspect: 0.5 },
            shape("piece", { colour: "a", stretch: true }),
          ),
        },
      }),
    );
  for (const form of choices.form)
    assert.equal(
      drawn(made(byChoice("form")), item({ form })),
      drawn(made(form), item()),
    );
});

test("shapes that read one choice have one form, each with its own random values", () => {
  const part = (extra) => ({ parts: [{ shape: byChoice("form"), ...extra }] });
  const gen = createGenerator(
    look({
      userShapes: {
        kite: [
          ["M", 0, -0.5],
          ["L", 0.35, 0],
          ["L", 0, 0.5],
          ["L", -0.2, 0],
          ["Z"],
        ],
        big: part({ rotate: range(0, 360) }),
        accent: part({ rotate: range(0, 360) }),
        still: part(),
      },
      choices: { form: ["square", "kite"] },
      layouts: {
        cover: over(
          cutout({ shape: "big" }),
          cutout({ shape: "accent" }),
          cutout({ shape: "still" }),
        ),
      },
    }),
  );
  const outlines = (form) =>
    gen
      .geometry(item({ form }), "cover")
      .regions.filter((r) => r.type === "cutout")
      .map((r) => r.outline);
  const [big, accent, still] = outlines("kite");
  const corners = (d) => d.match(/[ML]/g).length;
  assert.equal(corners(still), 4);
  assert.equal(corners(big), corners(accent));
  assert.notEqual(big, accent);
  assert.notDeepEqual(outlines("square"), [big, accent, still]);
});

test("a part's shape takes a keyed once and byVariant, and refuses a param and a once without a key", () => {
  const pair = (one) => ({
    pair: {
      parts: [
        {
          shape: one(pick("square", "triangle", "circle")),
          size: 0.4,
          at: [0.25, 0.5],
        },
        {
          shape: one(pick("square", "triangle", "circle")),
          size: 0.4,
          at: [0.75, 0.5],
        },
      ],
    },
  });
  const layouts = { cover: cutout({ shape: "pair" }) };
  const same = createGenerator(
    look({ userShapes: pair((v) => once(v, "form")), layouts }),
  );
  const own = createGenerator(look({ userShapes: pair((v) => v), layouts }));
  // each half's commands, without their numbers
  const halves = (gen, seed) => {
    const [r] = gen.geometry(
      { id: "x", design: { ...design, seed } },
      "cover",
    ).regions;
    return r.outline
      .split("Z")
      .filter(Boolean)
      .map((d) => d.replace(/[^MLA]/g, ""));
  };
  const alike = (gen) =>
    Array.from({ length: 12 }, (_, i) => halves(gen, i)).filter(
      ([a, b]) => a === b,
    ).length;
  assert.equal(alike(same), 12);
  assert.ok(alike(own) < 12);
  assert.throws(
    () => createGenerator(look({ userShapes: pair((v) => once(v)), layouts })),
    /userShapes\.pair\.parts\[0\]\.shape: a shape's part can use once only with a key/,
  );
  assert.throws(
    () =>
      createGenerator(look({ userShapes: pair(() => param("s")), layouts })),
    /can't be a param/,
  );
  const variants = createGenerator(
    look({
      variants: { v: {}, w: {} },
      userShapes: {
        pair: {
          parts: [{ shape: byVariant({ v: "square", w: byChoice("form") }) }],
        },
      },
      layouts,
    }),
  );
  const plain = (s) =>
    createGenerator(look({ layouts: { cover: cutout({ shape: s }) } }));
  const outline = (g, it) => g.geometry(it, "cover").regions[0].outline;
  assert.equal(
    outline(variants, { ...item({ form: "circle" }), variant: "v" }),
    outline(plain("square"), item()),
  );
});

test("a once key that is also a shape's name reads nothing of that shape", () => {
  const gen = createGenerator(
    look({
      userShapes: {
        form: { parts: [{ shape: "square", size: param("w") }] },
        piece: { parts: [{ shape: once(pick("square", "circle"), "form") }] },
      },
      layouts: { cover: cutout({ shape: "piece" }) },
    }),
  );
  assert.deepEqual(gen.reads.cover.params, {});
});

test("a keyed once holds in every layout, in one slot's pattern and in one shape", () => {
  const size = () => once(range(0.2, 0.9), "k");
  const gen = createGenerator(
    look({
      userShapes: {
        s1: {
          parts: [
            { shape: "square", size: size() },
            { shape: "square", size: size() },
          ],
        },
        s2: { parts: [{ shape: "square", size: size() }] },
      },
      patterns: {
        inner: {
          pattern: shape("square", { colour: "a", size: size() }),
          choice: false,
        },
        spots: layers(
          ground("base"),
          shape("square", { colour: "a", size: size() }),
          ref("inner", { depth: 1 }),
          shape(
            "square",
            { size: 1 },
            cutout({ shape: "square", size: size(), colour: "a" }),
          ),
        ),
      },
      layouts: {
        cover: cutout({ shape: "square", size: size() }),
        other: over(solid("a"), cutout({ shape: "square", size: size() })),
        shapes: over(
          cutout({ shape: "s1", size: 1 }),
          cutout({ shape: "s2", size: 1 }),
        ),
        slots: split("y", [
          [0.5, fill("field")],
          ["*", fill("second")],
        ]),
      },
      sizes: {
        cover: [400, 400],
        other: [400, 400],
        shapes: [400, 400],
        slots: [400, 800],
      },
    }),
  );
  const it = {
    id: "x",
    design: { ...design, patterns: { field: "spots", second: "spots" } },
  };
  const cut = (layout) =>
    gen.geometry(it, layout).regions.filter((r) => r.type === "cutout");
  // every layout
  assert.equal(cut("cover")[0].box[2], cut("other")[0].box[2]);
  // one shape: two shapes, two values, neither the layouts'
  const [s1, s2] = cut("shapes").map((r) => r.outline);
  assert.notEqual(s1, s2);
  // one slot: its own shapes, through ref and a layout node in its regions, all one size; the other slot, another
  const widths = drawn(gen, it, "slots")
    .split("<clipPath")
    .flatMap((part) =>
      [
        ...part.matchAll(
          /<path d="M([\d.]+) [\d.]+L([\d.]+) [^"]*" fill="#d8322a"/g,
        ),
      ].map((m) => Math.abs(m[2] - m[1]).toFixed(1)),
    );
  assert.equal(new Set(widths).size, 2, widths.join(" "));
});

test("a design that lacks a choice draws its first value, under the ids it had", () => {
  const layouts = {
    cover: over(solid(byChoice("mode", { one: "a", two: "b" })), fill("field")),
  };
  const gen = createGenerator(look({ layouts }));
  const before = createGenerator(
    look({
      choices: undefined,
      layouts: { cover: over(solid("a"), fill("field")) },
    }),
  );
  const svg = (g, it) => g.draw(it, "cover").svg;
  assert.equal(svg(gen, item()), svg(before, item()));
  for (const none of [null, undefined])
    assert.equal(
      svg(gen, { id: "x", design: { ...design, choices: none } }),
      svg(before, item()),
    );
  assert.equal(drawn(gen, item({ mode: "one" })), drawn(gen, item()));
  // choices are hashed as stored, one value or another
  const ids = [undefined, { mode: "one" }, { mode: "two" }].map(
    (c) => /id="(cover-\w+)/.exec(svg(gen, item(c)))[1],
  );
  assert.equal(new Set(ids).size, 3);
  // a look without choices doesn't read them
  assert.equal(svg(before, item({ mode: "two" })), svg(before, item()));
});

test("check refuses a value a choice doesn't have, and reads only the choices items' designs reach", () => {
  const gen = createGenerator(
    look({
      choices: { ...choices, spare: ["x"] },
      layouts: { cover: solid(byChoice("mode", { one: "a", two: "b" })) },
    }),
  );
  const check = (c) => gen.check({ ...design, choices: c });
  assert.throws(
    () => check({ mode: "three" }),
    /"three" is not a value of the choice "mode"; its values are one, two/,
  );
  for (const bad of [["one"], "one", 1])
    assert.throws(() => check(bad), /a design's choices must be an object/);
  check(null);
  check({ mode: "two", spare: "gone", old: "anything" });
  assert.throws(() => gen.draw(item({ mode: "three" }), "cover"), /item "x"/);
  assert.throws(() => gen.geometry(item({ mode: "three" }), "cover"), /mode/);
  // in a pattern a slot can choose, though the design's own doesn't read it
  const inPattern = createGenerator(
    look({
      patterns: {
        ...patterns,
        other: ground(byChoice("mode", { one: "a", two: "b" })),
      },
    }),
  );
  assert.throws(
    () => inPattern.check({ ...design, choices: { mode: "three" } }),
    /"mode"/,
  );
});

test("each variant reads the choices it reaches", () => {
  const gen = createGenerator(
    look({
      variants: { v: {}, w: {} },
      layouts: {
        cover: byVariantCover(),
      },
    }),
  );
  function byVariantCover() {
    return over(
      solid("base"),
      byVariant({
        v: byChoice("mode", { one: fill("field"), two: solid("b") }),
        w: solid("a"),
      }),
    );
  }
  const it = (variant, c) => ({ ...item(c), variant });
  assert.throws(() => gen.draw(it("v", { mode: "x" }), "cover"), /"mode"/);
  gen.draw(it("w", { mode: "x" }), "cover");
  assert.deepEqual(
    gen.geometry(it("v", { mode: "two" }), "cover").regions[2].path,
    ["layouts", "cover", "children", 1, "values", "v", "values", "two"],
  );
  // a byVariant inside a byChoice
  const inside = createGenerator(
    look({
      variants: { v: {}, w: {} },
      layouts: {
        cover: over(
          byChoice(
            "mode",
            { one: solid("a") },
            byVariant({ v: solid("b") }, solid("ink")),
          ),
        ),
      },
    }),
  );
  assert.deepEqual(
    inside.geometry(it("w", { mode: "two" }), "cover").regions[1].path,
    ["layouts", "cover", "children", 0, "otherwise", "otherwise"],
  );
  assert.deepEqual(gen.vocabulary.choices, choices);
});

test("a look's choices are refused when their form is wrong", () => {
  const refused = (choices, message) =>
    assert.throws(() => createGenerator(look({ choices })), message);
  refused([], /choices must be an object/);
  refused({ mode: [] }, /choices\.mode must be a list of its values/);
  refused({ mode: [1, 2] }, /choices\.mode must be a list of its values/);
  refused({ mode: "one" }, /choices\.mode must be a list of its values/);
  refused({ mode: ["a", "a"] }, /choices\.mode lists "a" twice/);
  refused({ mode: ["type"] }, /a value can't be named "type"/);
  refused({ "my mode": ["a"] }, /"my mode" can't be a name/);
});

test("a byChoice that doesn't fit the look's choices is refused, naming its path", () => {
  const refused = (node, message, more = {}) =>
    assert.throws(
      () => createGenerator(look({ layouts: { cover: solid(node) }, ...more })),
      message,
    );
  refused(
    byChoice("tone"),
    /layouts\.cover\.colour: byChoice reads the choice "tone", which the look doesn't have; its choices are mode, form/,
  );
  refused(byChoice("tone"), /it has no choices/, { choices: undefined });
  refused(byChoice("mode", { one: "a" }), /no entry for "two"/);
  refused(
    byChoice("mode", { one: "a", three: "b" }, "a"),
    /"three" is not one of the values of the choice "mode"/,
  );
  refused(byChoice("mode", undefined, "a"), /takes no otherwise/);
  refused(
    byChoice(1),
    /a byChoice's name must be the name of one of the look's choices/,
  );
  refused(
    { value: "byChoice", name: "mode", table: {} },
    /has no option "table"/,
  );
  refused(byChoice("mode", [1]), /values must be an object/);
  const at = (more, message) =>
    assert.throws(() => createGenerator(look(more)), message);
  at(
    {
      patterns: {
        p: { pattern: ground(byChoice("no")), choice: false },
        ...patterns,
      },
    },
    /^Error: patterns\.p\.colour: byChoice/,
  );
  at(
    { userShapes: { s: { parts: [{ shape: byChoice("no") }] } } },
    /userShapes\.s\.parts\[0\]\.shape: byChoice/,
  );
  at(
    {
      layouts: {
        cover: byChoice("mode", { one: solid("a"), two: solid("b") }),
      },
    },
    /a layout can't be a byChoice/,
  );
});

test("every value is checked as if written in its place", () => {
  const refused = (more, message) =>
    assert.throws(() => createGenerator(look(more)), message);
  const cover = (node) => ({ layouts: { cover: node } });
  const two = (one, two_) => byChoice("mode", { one, two: two_ });
  // a value itself: "one" is no colour slot, shape, pattern or side
  refused(cover(solid(byChoice("mode"))), /"one" is not a colour slot/);
  refused(
    cover(cutout({ shape: byChoice("mode") })),
    /layouts\.cover\.shape.*one/,
  );
  refused(cover(fill({ pattern: byChoice("mode") })), /"one" is not a pattern/);
  refused(
    cover(edge({ side: byChoice("mode") })),
    /"one" is not a choice for edge's side/,
  );
  refused(cover(over(byChoice("mode"))), /a layout node must be an object/);
  refused(
    { patterns: { p: ref(byChoice("mode"), { depth: 1 }) } },
    /"one" is not a pattern to draw with ref/,
  );
  refused(
    cover(text({ field: "t", align: two("left", "up") })),
    /"up" is not a choice for text's align/,
  );
  createGenerator(
    look(cover(text({ field: "t", align: two("left", "center") }))),
  );
  refused(
    cover(edge({ thickness: two(0.1, -1) })),
    /edge's thickness must be 0 or more/,
  );
  refused(
    cover(border({ slot: "field", corner: two("a", "nope") })),
    /"nope" is not a colour slot/,
  );
  refused(
    cover(border({ slot: "field", corner: two("a", shape("blob")) })),
    /blob/,
  );
  refused(
    cover(cutout({ shape: byChoice("form"), size: [0.5, 1] })),
    /keeps its proportions \(circle\)/,
  );
  refused(
    cover(
      cutout({ shape: "square", content: "p", duotone: two(["a"], false) }),
    ),
    /two or more colour slots/,
  );
  refused(
    cover(
      cutout({
        shape: "square",
        content: "p",
        duotone: two(["a", "z"], false),
      }),
    ),
    /"z" is not a colour slot/,
  );
  refused(
    cover(box({ at: two([0, 0], [1, 1]) }, solid("a"))),
    /can't be a value node/,
  );
  refused(cover(fill(two("field", "other"))), /must be a name/);
  refused(
    cover(solid(two("a", { value: "cycle", by: "row", values: ["a"] }))),
    /counts by "row"/,
  );
  refused(
    {
      patterns: {
        p: repeat(
          { lattice: "row" },
          two(
            ground("a"),
            ground({ value: "cycle", by: "row", values: ["a"] }),
          ),
        ),
      },
    },
    /counts by "row"/,
  );
  refused(
    {
      userShapes: {
        s: { parts: [{ shape: byChoice("form"), size: [0.5, 1] }] },
      },
    },
    /keeps its proportions \(circle\)/,
  );
  refused(
    { userShapes: { s: { parts: [{ shape: two("square", "s") }] } } },
    /reaches itself/,
  );
});

test("reads lists every entry's reads; a design's are its chosen entry's, a draft's every entry's", () => {
  const gen = createGenerator(
    look({
      layouts: {
        cover: over(
          byChoice("mode", {
            one: text({ field: "title", font: "f" }),
            two: solid(param("tone")),
          }),
          solid("a"),
        ),
        other: over(
          solid("a"),
          split("y", [[1, solid(param("side"))]], {
            when: byChoice("mode", { one: true }, false),
          }),
        ),
      },
      fonts: { f: FONT },
    }),
  );
  const { text: t, params } = gen.reads.cover;
  assert.deepEqual(
    [t, params],
    [{ title: { required: true } }, { tone: { required: true } }],
  );
  const missing = (it) => gen.problems(it).map((p) => `${p.layout}.${p.field}`);
  assert.deepEqual(missing(item({ mode: "one" })), [
    "cover.title",
    "other.side",
  ]);
  assert.deepEqual(missing(item()), ["cover.title", "other.side"]);
  assert.deepEqual(missing(item({ mode: "two" })), ["cover.tone"]);
  assert.deepEqual(missing({ id: "x" }), [
    "cover.title",
    "cover.tone",
    "other.side",
  ]);
  // a design without a base is a draft with its choices pinned
  assert.deepEqual(
    missing({ id: "x", design: { seed: 1, choices: { mode: "two" } } }),
    ["cover.tone"],
  );
  assert.throws(
    () => gen.draw(item({ mode: "one" }), "cover"),
    /needs text "title"/,
  );
  gen.draw(item({ mode: "two" }, { params: { tone: "a" } }), "cover");
});

test("without a palette, geometry reads the choices of layouts and their shapes", () => {
  const gen = createGenerator({
    choices: { ...choices, tone: ["x"] },
    patterns: { p: ground(byChoice("undeclared")) },
    layouts: {
      cover: over(
        fill("field"),
        byChoice("mode", { one: solid("a"), two: anchor("spot") }),
        cutout({ shape: byChoice("form") }),
      ),
    },
    sizes: { cover: [100, 100] },
  });
  const it = {
    id: "x",
    design: { seed: 1, choices: { mode: "two", form: "circle", tone: "gone" } },
  };
  const { anchors, regions } = gen.geometry(it, "cover");
  assert.deepEqual(Object.keys(anchors), ["spot"]);
  assert.equal(regions.at(-1).shape, "circle");
  assert.equal(
    gen.geometry({ id: "x", design: { seed: 1 } }, "cover").regions.at(-1)
      .shape,
    "square",
  );
  assert.throws(
    () => gen.check({ seed: 1, choices: { form: "star" } }),
    /"star"/,
  );
});

test("a fixed design gives every choice its layout reaches", () => {
  const back = over(
    solid(byChoice("mode", { one: "a", two: "b" })),
    fill("back"),
  );
  const made = (choices, more = {}) =>
    createGenerator(
      look({
        layouts: { cover: fill("field"), back },
        sizes: { cover: [100, 100], back: [100, 100] },
        fixed: { back: { ...design, patterns: { back: "spots" }, choices } },
        ...more,
      }),
    );
  assert.throws(() => made(undefined), /fixed\.back\.choices\.mode is missing/);
  assert.throws(
    () => made({ mode: "x" }),
    /fixed\.back\.choices\.mode: "x" is not a value/,
  );
  assert.throws(
    () => made({ mode: "one", form: "x" }),
    /fixed\.back\.choices\.form: "x"/,
  );
  const gen = made({ mode: "two" });
  assert.match(drawn(gen, { id: "draft" }, "back"), /fill="#1d2444"/);
  assert.throws(
    () => made(undefined),
    /a fixed design gives every choice its layout reaches$/,
  );
  assert.throws(
    () => made({ mode: null }),
    /fixed\.back\.choices\.mode: the choice "mode" is null, not the name of a value; its values are one, two/,
  );
  // a name the look doesn't have is ignored
  made({ mode: "one", gone: "x" });
  // items' designs don't hold a choice only a fixed layout reaches
  gen.check({ ...design, choices: { mode: "gone" } });
  // only the entry it chooses is drawn, so only that one can't read the item
  const reading = (mode) =>
    made(
      { mode },
      {
        layouts: {
          cover: fill("field"),
          back: over(
            byChoice("mode", { one: solid(param("t")), two: fill("back") }),
          ),
        },
      },
    );
  assert.throws(() => reading("one"), /reads the item's param "t"/);
  reading("two");
});

test("an empty object of choices names none", () => {
  const gen = createGenerator(look({ choices: {} }));
  assert.deepEqual(gen.vocabulary.choices, {});
  assert.equal(
    "choices" in gen.compose([{ id: "x" }]).collection[0].design,
    false,
  );
});

test("byChoice in JSON is the node it makes, and the look given isn't changed", () => {
  assert.deepEqual(byChoice("m", { a: 1 }, 2), {
    value: "byChoice",
    name: "m",
    values: { a: 1 },
    otherwise: 2,
  });
  assert.deepEqual(byChoice("m"), { value: "byChoice", name: "m" });
  const given = look({
    layouts: { cover: cutout({ shape: byChoice("form") }) },
  });
  const copy = structuredClone(given);
  const gen = createGenerator(given);
  assert.deepEqual(given, copy);
  assert.equal(
    drawn(
      createGenerator(JSON.parse(JSON.stringify(given))),
      item({ form: "circle" }),
    ),
    drawn(gen, item({ form: "circle" })),
  );
  given.choices.form.push("late");
  assert.deepEqual(gen.vocabulary.choices.form, ["square", "circle"]);
  given.choices.form.pop();
});

test("subdivide, line and a chance take a choice as they take a lookup", () => {
  const made = (c) =>
    createGenerator(
      look({
        patterns: {
          spots: subdivide(
            {
              depth: 3,
              ratio: c({ one: 0.5, two: range(0.3, 0.7) }),
              stop: c({ one: false, two: chance(0.5) }),
            },
            layers(
              ground(cycle("a", "b")),
              line(
                [
                  [-0.5, 0],
                  [0.5, 0],
                ],
                {
                  colour: "ink",
                  width: c({ one: 0.1, two: 0.2 }),
                  dash: c({ one: null, two: [0.1, 0.1] }),
                },
              ),
            ),
          ),
        },
      }),
    );
  for (const mode of choices.mode)
    assert.equal(
      drawn(
        made((t) => byChoice("mode", t)),
        item({ mode }),
      ),
      drawn(
        made((t) => t[mode]),
        item(),
      ),
    );
});

test("a fixed design needs no choice or slot that only an entry it doesn't choose reads", () => {
  const form = byChoice("form", { square: "a", circle: "b" });
  const made = (back, choices, more = {}) =>
    createGenerator(
      look({
        layouts: { cover: fill("field"), back },
        sizes: { cover: [100, 100], back: [100, 100] },
        fixed: { back: { ...design, patterns: {}, choices, ...more.design } },
        ...more.look,
      }),
    );
  const missing = (name) =>
    new RegExp(`^Error: fixed\\.back\\.choices\\.${name} is missing: `);
  // in an entry of the layout
  const back = over(byChoice("mode", { one: solid(form), two: fill("extra") }));
  assert.throws(() => made(back, { mode: "one" }), missing("form"));
  made(back, { mode: "one", form: "circle" });
  assert.throws(
    () => made(back, { mode: "two" }),
    /fixed\.back\.patterns\.extra is missing/,
  );
  made(back, { mode: "two" }, { design: { patterns: { extra: "spots" } } });
  // with neither given, the one that decides whether the other is read is the one missing
  for (const names of [
    ["mode", "form"],
    ["form", "mode"],
  ])
    for (const entries of [
      { one: solid("a"), two: solid(form) },
      { one: solid(form), two: solid("a") },
    ])
      assert.throws(
        () =>
          made(
            over(byChoice("mode", entries)),
            {},
            {
              look: {
                choices: Object.fromEntries(names.map((n) => [n, choices[n]])),
              },
            },
          ),
        missing("mode"),
      );
  // a value it gives and doesn't read is checked
  assert.throws(
    () =>
      made(
        back,
        { mode: "two", form: "x" },
        { design: { patterns: { extra: "spots" } } },
      ),
    /fixed\.back\.choices\.form: "x" is not a value/,
  );
  // in a pattern it names, a ref and a built shape
  const deep = {
    look: {
      patterns: {
        ...patterns,
        inner: { pattern: ground(form), choice: false },
        outer: layers(
          byChoice("mode", {
            one: ref("inner", { depth: 1 }),
            two: ground("a"),
          }),
        ),
      },
      userShapes: { piece: { parts: [{ shape: byChoice("form") }] } },
    },
  };
  const outer = { ...deep, design: { patterns: { extra: "outer" } } };
  assert.throws(
    () => made(fill("extra"), { mode: "one" }, outer),
    missing("form"),
  );
  made(fill("extra"), { mode: "two" }, outer);
  const cut = cutout({
    shape: byChoice("mode", { one: "piece", two: "circle" }),
    colour: "a",
  });
  assert.throws(() => made(cut, { mode: "one" }, deep), missing("form"));
  made(cut, { mode: "two" }, deep);
});

test("in variants, a fixed design gives the choices its own variant reaches", () => {
  const made = (variant, choices) =>
    createGenerator(
      look({
        variants: { v: {}, w: {} },
        layouts: {
          cover: fill("field"),
          back: solid(
            byVariant({
              v: byChoice("mode", { one: "a", two: "b" }),
              w: byChoice("form", { square: "a", circle: "b" }),
            }),
          ),
        },
        sizes: { cover: [100, 100], back: [100, 100] },
        fixed: {
          back: { variant, design: { ...design, patterns: {}, choices } },
        },
      }),
    );
  const gen = made("v", { mode: "two" });
  assert.match(drawn(gen, { id: "x", variant: "w" }, "back"), /fill="#1d2444"/);
  made("w", { form: "circle" });
  assert.throws(
    () => made("w", { mode: "two" }),
    /back\.(design\.)?choices\.form is missing/,
  );
  assert.throws(
    () => made("v", { mode: "three" }),
    /back\.(design\.)?choices\.mode: "three" is not a value/,
  );
});

test("a grid takes a pattern whose subdivide is a choice's entry", () => {
  const cut = subdivide({ depth: 3 }, ground(cycle("a", "b")));
  const made = (spots) =>
    createGenerator(
      look({
        patterns: { spots },
        layouts: { cover: fill("field", { grid: [4, 3] }) },
      }),
    );
  const gen = made(
    layers(ground("base"), byChoice("mode", { one: cut }, ground("a"))),
  );
  assert.equal(
    drawn(gen, item({ mode: "one" })),
    drawn(made(layers(ground("base"), cut)), item()),
  );
  assert.throws(
    () => made(layers(byChoice("mode", { one: ground("a") }, ground("b")))),
    /grid.*divides the region/,
  );
});

test("a choice given as null, or as anything but text, is named so", () => {
  const gen = createGenerator(
    look({
      layouts: { cover: solid(byChoice("mode", { one: "a", two: "b" })) },
    }),
  );
  for (const [value, said] of [
    [null, "null"],
    [2, "2"],
  ])
    assert.throws(() => gen.check({ ...design, choices: { mode: value } }), {
      message: `the choice "mode" is ${said}, not the name of a value; its values are one, two`,
    });
  // a look without choices reads none, and refuses what isn't an object, as for windows
  const { choices: _, ...plain } = look();
  const without = createGenerator(plain);
  for (const choices of [null, {}, { mode: 3 }])
    without.check({ ...design, choices });
  for (const choices of ["x", ["one"], 3])
    assert.throws(
      () => without.check({ ...design, choices }),
      /a design's choices must be an object/,
    );
});

// composing: a look whose colony reads a treatment and a geometry
const inks = {
  treatment: ["mono", "duo", "paper", "pop"],
  geometry: ["now", "apart", "overlap"],
};
const colony = layers(
  ground("base"),
  shape("circle", {
    colour: byChoice("treatment", { mono: "a", duo: "b" }, "paper"),
    size: byChoice(
      "geometry",
      { now: range(0.3, 0.5), apart: range(0.1, 0.3) },
      range(0.6, 0.9),
    ),
  }),
);
const shelf = (more = {}) =>
  look({
    choices: inks,
    patterns: { colony, bars: patterns.bars },
    ...more,
  });
const ids = (n, prefix = "i") =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}` }));
const composed = (gen, items) => gen.compose(items).collection;
const without = ({ choices: _, ...rest }) => rest;

test("compose records a value of every choice, read by the design's pattern or not", () => {
  const gen = createGenerator(shelf());
  const series = composed(gen, ids(24));
  assert.ok(series.some((x) => x.design.patterns.field === "bars"));
  for (const { design } of series) {
    assert.deepEqual(Object.keys(design.choices), ["treatment", "geometry"]);
    gen.check(design);
  }
  for (const [name, values] of Object.entries(inks)) {
    // neighbours differ, and every value is used before one is used again
    series.forEach((x, i) => {
      if (i)
        assert.notEqual(
          x.design.choices[name],
          series[i - 1].design.choices[name],
        );
    });
    for (const value of values)
      assert.equal(
        series.filter((x) => x.design.choices[name] === value).length,
        24 / values.length,
      );
  }
  // composing after stored designs gives what composing all at once does
  assert.deepEqual(
    composed(gen, [...series.slice(0, 9), ...ids(24).slice(9)]),
    series,
  );
});

test("with spread: false a choice only differs from the one before it", () => {
  const series = composed(
    createGenerator(shelf({ spread: false })),
    ids(40),
  ).map((x) => x.design.choices.treatment);
  for (const [i, value] of series.entries())
    if (i) assert.notEqual(value, series[i - 1]);
  const first = series.slice(0, inks.treatment.length * 3),
    counts = inks.treatment.map((v) => first.filter((x) => x === v).length);
  assert.ok(new Set(counts).size > 1, "not spread evenly");
});

test("a choice of one value, and a look none of whose designs reads a choice", () => {
  const one = createGenerator(
    look({
      choices: { mode: ["only"] },
      layouts: { cover: solid(byChoice("mode", { only: "a" })) },
    }),
  );
  for (const x of composed(one, ids(3)))
    assert.deepEqual(x.design.choices, { mode: "only" });
  // declared and not read: designs are as in the look without it
  const unread = createGenerator(look()),
    plain = createGenerator(look({ choices: undefined }));
  assert.deepEqual(composed(unread, ids(6)), composed(plain, ids(6)));
  assert.equal("choices" in composed(unread, ids(1))[0].design, false);
});

test("choices change no other part of a composed design, nor each other", () => {
  const plain = composed(
    createGenerator(
      shelf({
        choices: undefined,
        patterns: { colony: patterns.spots, bars: patterns.bars },
      }),
    ),
    ids(12),
  );
  const series = composed(createGenerator(shelf()), ids(12));
  assert.deepEqual(
    series.map((x) => without(x.design)),
    plain.map((x) => x.design),
  );
  // an unrelated choice, declared first
  const more = shelf({
    choices: { strip: ["none", "side"], ...inks },
    layouts: {
      cover: over(
        fill("field"),
        edge({
          side: "left",
          colour: "a",
          when: byChoice("strip", { side: true }, false),
        }),
      ),
    },
  });
  const gained = composed(createGenerator(more), ids(12));
  assert.deepEqual(
    gained.map(({ design: { choices } }) => {
      const { strip, ...others } = choices;
      assert.ok(["none", "side"].includes(strip));
      return others;
    }),
    series.map((x) => x.design.choices),
  );
  assert.deepEqual(
    gained.map((x) => without(x.design)),
    plain.map((x) => x.design),
  );
  // stored designs draw as they did, and composing leaves them
  const next = createGenerator(more),
    now = createGenerator(
      shelf({
        layouts: {
          cover: over(
            fill("field"),
            edge({ side: "left", colour: "a", when: false }),
          ),
        },
      }),
    );
  for (const x of series) assert.equal(drawn(next, x), drawn(now, x));
  assert.deepEqual(next.compose(series), { collection: series, added: [] });
});

test("a choice only layouts with a fixed design read isn't given to designs", () => {
  const gen = createGenerator(
    shelf({
      choices: { ...inks, back: ["plain", "dark"] },
      layouts: {
        cover: fill("field"),
        back: solid(byChoice("back", { plain: "paper", dark: "ink" })),
      },
      fixed: {
        back: {
          base: "natural",
          accents: ["red", "navy"],
          contrast: "green",
          patterns: {},
          seed: 1,
          choices: { back: "dark" },
        },
      },
    }),
  );
  const [{ design }] = composed(gen, ids(1));
  assert.deepEqual(Object.keys(design.choices), ["treatment", "geometry"]);
  assert.throws(
    () =>
      composeSeeds(gen, [{ seed: "a", pinned: { choices: { back: "dark" } } }]),
    /item 1: "back" is not one of the choices this generator's designs hold: treatment, geometry/,
  );
});

test("a stored design that lacks a choice counts as its first value; an unread entry doesn't count", () => {
  const gen = createGenerator(
    shelf({ choices: { ...inks, treatment: ["mono", "duo"] } }),
  );
  const [a] = composed(gen, ids(1));
  const lacking = { ...a, design: without(a.design) },
    first = {
      ...a,
      design: { ...a.design, choices: { treatment: "mono", geometry: "now" } },
    },
    stray = {
      ...first,
      design: {
        ...first.design,
        choices: { ...first.design.choices, gone: "x" },
      },
    },
    absent = { ...a, design: { ...a.design, choices: null } };
  const rest = ids(9).slice(1);
  const after = (item) => composed(gen, [item, ...rest]).slice(1);
  assert.notEqual(after(first)[0].design.choices.treatment, "mono");
  for (const item of [lacking, stray, absent]) {
    assert.deepEqual(after(item), after(first));
    // the stored design itself is left as it is
    assert.deepEqual(composed(gen, [item, ...rest])[0], item);
  }
  for (const x of after(stray)) assert.equal("gone" in x.design.choices, false);
  assert.throws(
    () =>
      gen.compose([
        { ...a, design: { ...a.design, choices: { treatment: "pop" } } },
      ]),
    /item "i0": its design doesn't fit this generator: "pop" is not a value of the choice "treatment"/,
  );
});

test("in variants, a choice differs from both neighbours and is counted within the variant", () => {
  const gen = createGenerator(
    shelf({
      choices: { ...inks, form: ["square", "circle"] },
      patterns: {
        colony,
        bars: patterns.bars,
        cut: layers(
          ground(byChoice("treatment", { mono: "a", duo: "b" }, "base")),
          shape(byChoice("form"), { colour: "ink" }),
        ),
      },
      variants: {
        research: { slots: { field: ["colony"] } },
        art: { slots: { field: ["cut"] } },
        plain: { slots: { field: ["bars"] } },
      },
    }),
  );
  const cycle = ["research", "art", "research", "research", "plain", "art"];
  const series = composed(
    gen,
    ids(48).map((x, i) => ({ ...x, variant: cycle[i % 6] })),
  );
  const reads = {
    research: ["treatment", "geometry"],
    art: ["treatment", "form"],
  };
  const last = {};
  series.forEach(({ variant, design }, i) => {
    if (variant === "plain") {
      assert.equal("choices" in design, false);
      return;
    }
    assert.deepEqual(Object.keys(design.choices), reads[variant]);
    const { treatment } = design.choices;
    assert.notEqual(treatment, series[i - 1]?.design.choices?.treatment);
    assert.notEqual(treatment, last[variant]);
    last[variant] = treatment;
  });
  const used = series
    .filter((x) => x.variant === "research")
    .map((x) => x.design.choices.geometry);
  for (const value of inks.geometry)
    assert.equal(used.filter((x) => x === value).length, 8);
  // two values and three neighbours: the item before in the series is the one avoided
  const two = createGenerator(
    look({
      choices: { mode: choices.mode },
      layouts: { cover: solid(byChoice("mode", { one: "a", two: "b" })) },
      variants: { x: {}, y: {} },
    }),
  );
  const pairs = composed(
    two,
    ids(12).map((x, i) => ({ ...x, variant: i % 3 ? "x" : "y" })),
  );
  for (const [i, x] of pairs.entries())
    if (i)
      assert.notEqual(x.design.choices.mode, pairs[i - 1].design.choices.mode);
  // a choice the variant doesn't reach keeps nothing
  const art = series.find((x) => x.variant === "art");
  assert.deepEqual(
    gen.options(series, art.id, { keep: ["choices.geometry"] }),
    gen.options(series, art.id),
  );
  // an entry it doesn't reach isn't a neighbour's choice
  const at = series.indexOf(art);
  const withGeometry = series.slice(0, at + 2).map((x, i) => ({
    ...x,
    design: i > at ? null : x.design,
  }));
  const edited = withGeometry.map((x) =>
    x === withGeometry[at]
      ? {
          ...x,
          design: {
            ...x.design,
            choices: {
              ...x.design.choices,
              geometry: series[at + 1].design.choices.geometry,
            },
          },
        }
      : x,
  );
  assert.deepEqual(composed(gen, edited)[at + 1], series[at + 1]);
});

test("options keeps every choice, or one", () => {
  const gen = createGenerator(shelf({ slots: { field: ["colony"] } }));
  const series = composed(gen, ids(8));
  const { design } = series[3];
  // with everything else kept, only the geometry differs, and the drawing is that of the design with it edited
  const got = gen.options(series, "i3", {
    count: 3,
    keep: ["colours", "patterns", "windows", "seed", "choices.treatment"],
  });
  assert.ok(got.length);
  assert.ok(got.some((d) => d.choices.geometry !== design.choices.geometry));
  for (const d of got) {
    const { geometry } = d.choices;
    const edited = { ...design, choices: { ...design.choices, geometry } };
    assert.deepEqual(d, edited);
    assert.equal(
      drawn(gen, { ...series[3], design: d }),
      drawn(gen, { ...series[3], design: edited }),
    );
  }
  const all = gen.options(series, "i3", { count: 4, keep: ["choices"] });
  assert.equal(all.length, 4);
  for (const d of all) assert.deepEqual(d.choices, design.choices);
  assert.deepEqual(
    gen.options(series, "i3", {
      count: 4,
      keep: ["choices.treatment", "choices.geometry"],
    }),
    all,
  );
  // from current, and of a design that lacks it, the first value
  for (const [current, treatment] of [
    [{ ...design, choices: { treatment: "pop" } }, "pop"],
    [without(design), "mono"],
  ])
    for (const d of gen.options(series, "i3", {
      current,
      keep: ["choices.treatment"],
    }))
      assert.equal(d.choices.treatment, treatment);
  assert.throws(
    () => gen.options(series, "i3", { keep: ["choices.form"] }),
    /options can't keep "choices\.form": the look has no choice "form"; its choices are treatment, geometry/,
  );
  const plain = createGenerator(look({ choices: undefined }));
  const items = composed(plain, ids(2));
  assert.deepEqual(
    plain.options(items, "i1", { keep: ["seed", "choices"] }),
    plain.options(items, "i1", { keep: ["seed"] }),
  );
  assert.throws(
    () => plain.options(items, "i1", { keep: ["choices.form"] }),
    /the look has no choice "form"$/,
  );
  assert.throws(
    () => gen.options(series, "new", { keep: ["choices.treatment"] }),
    /no stored design to keep choices\.treatment from/,
  );
});

test("choose stores a design with its choices, and refuses a wrong value", () => {
  const gen = createGenerator(shelf());
  const series = composed(gen, ids(2));
  const [next] = gen.options(series, "i1");
  assert.deepEqual(gen.choose(series, "i1", next)[1].design, next);
  assert.throws(
    () => gen.choose(series, "i1", { ...next, choices: { treatment: "x" } }),
    /the design for item "i1" doesn't fit this generator: "x" is not a value of the choice "treatment"/,
  );
});

test("without a palette, designs hold the choices layouts read; with it, the rest are added", () => {
  const layouts = {
    cover: over(
      fill("field"),
      cutout({ shape: byChoice("form"), size: 0.4, colour: "a" }),
    ),
  };
  const full = shelf({
    choices: { ...inks, form: ["square", "circle", "triangle"] },
    layouts,
  });
  const sketch = createGenerator({
      ...full,
      palette: undefined,
      roles: undefined,
    }),
    gen = createGenerator(full);
  const drafts = composed(sketch, ids(8));
  for (const { design } of drafts)
    assert.deepEqual(Object.keys(design), ["seed", "choices"]);
  assert.deepEqual(Object.keys(drafts[0].design.choices), ["form"]);
  // stored drafts keep theirs, and the rest are what the items get composed from nothing
  assert.deepEqual(composed(gen, drafts), composed(gen, ids(8)));
  const pinned = { seed: 5, choices: { treatment: "pop", form: "triangle" } };
  const [given] = composed(gen, [{ id: "a", design: pinned }]);
  assert.equal(given.design.choices.treatment, "pop");
  assert.equal(given.design.choices.form, "triangle");
  assert.ok(inks.geometry.includes(given.design.choices.geometry));
  for (const d of gen.options([{ id: "a", design: pinned }], "a"))
    assert.equal(d.choices.treatment, "pop");
});

test("composeSeeds pins choices", () => {
  const gen = createGenerator(shelf());
  const [d] = composeSeeds(gen, [
    { seed: "a", pinned: { choices: { geometry: "apart" } } },
  ]);
  const [free] = composeSeeds(gen, ["a"]);
  assert.equal(d.choices.geometry, "apart");
  assert.equal(d.choices.treatment, free.choices.treatment);
  assert.deepEqual(without(d), without(free));
  assert.throws(
    () => composeSeeds(gen, [{ seed: "a", pinned: { choices: "x" } }]),
    /pinned choices must be an object: \{ choice: value \}/,
  );
});

test("a cutout sized by its text goes round what a choice gives: its child, shape and turn", () => {
  const made = (c) =>
    createGenerator(
      look({
        fonts: { f: FONT },
        layouts: {
          cover: over(
            solid("paper"),
            cutout(
              {
                shape: c({ one: "square", two: "circle" }),
                size: "auto",
                rotate: c({ one: 0, two: range(5, 9) }),
              },
              c({
                one: text({ field: "title", size: c({ one: 0.1, two: 0.2 }) }),
                two: over(
                  solid("a"),
                  text({ field: "title", size: 0.06, align: "right" }),
                ),
              }),
            ),
          ),
        },
      }),
    );
  const titled = { text: { title: "Aerial history" } };
  const gen = made((values) => byChoice("mode", values));
  const sheets = choices.mode.map((mode) => {
    const plain = made((values) => values[mode]),
      it = item({ mode }, titled);
    assert.equal(drawn(gen, it), drawn(plain, it), mode);
    const regions = (g) =>
      g.geometry(it, "cover").regions.map(({ path: _, ...r }) => r);
    assert.deepEqual(regions(gen), regions(plain), mode);
    const { box, shape } = regions(gen).find((r) => r.type === "cutout");
    assert.ok(box[2] > 0 && box[3] > 0);
    return shape;
  });
  assert.deepEqual(sheets, ["square", "circle"]);
  assert.throws(
    () =>
      createGenerator(
        look({
          fonts: { f: FONT },
          layouts: {
            cover: cutout(
              { shape: "square", size: "auto" },
              byChoice("mode", {
                one: text({ field: "title" }),
                two: solid("a"),
              }),
            ),
          },
        }),
      ),
    /child\.values\["two"\]: .*this entry of its byChoice holds no text node/,
  );
});

// changing the look: the shelf with a choice gained, reordered, reduced and removed
const listed = (gen, items, next) =>
  gen.changes(items, next).items.map((x) => x.id);

test("a look gains a choice: changes lists what its first value draws differently, and refit stores it", () => {
  const before = createGenerator(
    look({
      choices: undefined,
      patterns: { spots: shape("circle", { colour: "a" }) },
    }),
  );
  const gains = (mode) =>
    createGenerator(
      look({
        choices: { mode },
        patterns: {
          spots: shape("circle", {
            colour: byChoice("mode", { one: "a", two: "b" }),
          }),
        },
      }),
    );
  const items = composed(before, ids(4));
  const same = gains(["one", "two"]),
    other = gains(["two", "one"]);
  assert.deepEqual(before.changes(items, same), {
    fixed: { layouts: [], errors: [], unsized: [] },
    items: [],
  });
  assert.deepEqual(listed(before, items, other), ["i0", "i1", "i2", "i3"]);
  const { collection, renewed } = same.refit(items);
  assert.deepEqual(renewed, []);
  assert.deepEqual(
    collection.map((x) => x.design),
    items.map((x) => ({ ...x.design, choices: { mode: "one" } })),
  );
  for (const [i, x] of collection.entries())
    assert.equal(drawn(same, x), drawn(before, items[i]));
  // written where compose writes them
  assert.deepEqual(
    Object.keys(collection[0].design),
    Object.keys(composed(same, ids(1))[0].design),
  );
  // stored, they draw the same whichever value comes first, and a second refit changes nothing
  assert.deepEqual(listed(same, collection, other), []);
  assert.deepEqual(same.refit(collection).collection, collection);
  assert.equal(same.refit(collection).collection[0], collection[0]);
  // a design with null, or one of the choices, is given the rest
  const [x] = items;
  for (const choices of [null, {}, { gone: "x" }])
    assert.deepEqual(
      same.refit([{ ...x, design: { ...x.design, choices } }]).collection[0]
        .design.choices,
      { ...choices, mode: "one" },
    );
  // a draft stays one, and so does a design of layout choices only
  const drafts = [{ id: "a" }, { id: "b", design: { seed: 1 } }];
  assert.deepEqual(same.refit(drafts).collection, drafts);
});

test("a value removed: changes lists the designs that hold it with an error, and refit chooses that choice again", () => {
  const gen = createGenerator(shelf()),
    next = createGenerator(
      shelf({ choices: { ...inks, treatment: ["mono", "duo", "paper"] } }),
    );
  const items = composed(gen, ids(12));
  const held = items
    .filter((x) => x.design.choices.treatment === "pop")
    .map((x) => x.id);
  assert.ok(held.length);
  const report = gen.changes(items, next).items;
  assert.deepEqual(
    report.map((x) => x.id),
    held,
  );
  for (const { errors } of report) {
    assert.equal(errors.length, 1);
    assert.match(
      errors[0].error,
      /^the new look can't draw its design: "pop" is not a value of the choice "treatment"/,
    );
  }
  const { collection, renewed } = next.refit(items);
  assert.deepEqual(renewed, held);
  for (const [i, { id, design }] of collection.entries()) {
    const old = items[i].design;
    if (!held.includes(id)) {
      assert.deepEqual(design, old);
      continue;
    }
    assert.notEqual(design.choices.treatment, "pop");
    assert.notEqual(
      design.choices.treatment,
      collection[i - 1]?.design.choices.treatment,
    );
    assert.deepEqual(
      { ...design, choices: { ...design.choices, treatment: "pop" } },
      old,
    );
  }
  // renewed for another reason, a design keeps its values, and one it lacks is the first
  const bars = createGenerator(
    shelf({ patterns: { bars: patterns.bars, colony2: colony } }),
  );
  const at = items.findIndex(
    (x) =>
      x.design.patterns.field === "colony" &&
      x.design.choices.geometry !== "now",
  );
  const { design } = items[at];
  const lacking = { ...design, choices: { geometry: design.choices.geometry } };
  const [again] = bars.refit([{ id: "a", design: lacking }]).collection;
  assert.deepEqual(again.design.choices, {
    treatment: "mono",
    geometry: design.choices.geometry,
  });
  assert.notEqual(again.design.patterns.field, "colony");
});

test("a choice removed or renamed lists only what draws differently, and its entry stays", () => {
  const gen = createGenerator(shelf());
  const items = composed(gen, ids(12));
  // the geometry no longer read: `now` drawn for every design
  const next = createGenerator(
    shelf({
      choices: { treatment: inks.treatment, shapes: inks.geometry },
      patterns: {
        bars: patterns.bars,
        colony: layers(
          ground("base"),
          shape("circle", {
            colour: byChoice("treatment", { mono: "a", duo: "b" }, "paper"),
            size: byChoice(
              "shapes",
              { now: range(0.3, 0.5), apart: range(0.1, 0.3) },
              range(0.6, 0.9),
            ),
          }),
        ),
      },
    }),
  );
  assert.deepEqual(
    listed(gen, items, next),
    items
      .filter(
        ({ design: d }) =>
          d.patterns.field === "colony" && d.choices.geometry !== "now",
      )
      .map((x) => x.id),
  );
  const { collection, renewed } = next.refit(items);
  assert.deepEqual(renewed, []);
  for (const [i, x] of collection.entries())
    assert.deepEqual(x.design.choices, {
      ...items[i].design.choices,
      shapes: "now",
    });
});

test("in variants, refit stores and renews only the choices the item's variant reads", () => {
  const made = (treatment) =>
    createGenerator(
      shelf({
        choices: { ...inks, treatment },
        variants: {
          research: { slots: { field: ["colony"] } },
          plain: { slots: { field: ["bars"] } },
        },
      }),
    );
  const gen = made(inks.treatment),
    next = made(["mono", "duo"]);
  const items = composed(gen, [
    { id: "a", variant: "research" },
    { id: "b", variant: "plain" },
  ]);
  // an entry the variant doesn't read isn't checked
  const [a, b] = items.map((x) => ({
    ...x,
    design: { ...x.design, choices: { treatment: "pop" } },
  }));
  assert.deepEqual(
    gen.changes([a, b], next).items.map((x) => [x.id, x.errors.length]),
    [["a", 1]],
  );
  const { collection, renewed } = next.refit([a, b]);
  assert.deepEqual(renewed, ["a"]);
  assert.ok(["mono", "duo"].includes(collection[0].design.choices.treatment));
  assert.equal(collection[0].design.choices.geometry, "now");
  assert.equal(collection[1], b);
  assert.equal("choices" in next.refit([items[1]]).collection[0].design, false);
});

test("changes in a fixed design's choice are listed once", () => {
  const made = (value) =>
    createGenerator(
      shelf({
        choices: { ...inks, back: ["plain", "dark"] },
        layouts: {
          cover: fill("field"),
          back: solid(byChoice("back", { plain: "paper", dark: "ink" })),
        },
        sizes: { cover: [300, 400], back: [300, 400] },
        fixed: {
          back: {
            base: "natural",
            accents: ["red", "navy"],
            contrast: "green",
            patterns: {},
            seed: 1,
            choices: { back: value },
          },
        },
      }),
    );
  const gen = made("plain");
  const report = gen.changes(composed(gen, ids(3)), made("dark"));
  assert.deepEqual(report.fixed.layouts, ["back"]);
  assert.deepEqual(report.items, []);
});

test("without a palette, changes compares geometry by the choices read", () => {
  const made = (form, more = {}) =>
    createGenerator(
      look({
        choices: { form },
        layouts: { cover: cutout({ shape: byChoice("form"), colour: "a" }) },
        ...more,
      }),
    );
  const forms = ["square", "circle"];
  const sketch = made(forms, { palette: undefined, roles: undefined });
  const items = composed(sketch, ids(4));
  assert.deepEqual(listed(sketch, items, made(forms)), []);
  assert.deepEqual(
    sketch
      .changes(
        items,
        made(["square"], { palette: undefined, roles: undefined }),
      )
      .items.map((x) => x.id),
    items.filter((x) => x.design.choices.form === "circle").map((x) => x.id),
  );
  assert.throws(() => sketch.refit(items), /the look has no palette/);
});

test("changesSince compares a look with choices with the look the previous version drew", () => {
  const { choices: _, ...plain } = look();
  const previous = previousVersion(formerLook(plain));
  const made = (mode) =>
    createGenerator(
      look({
        choices: { mode },
        layouts: {
          cover: over(
            fill("field"),
            edge({
              side: "left",
              colour: "a",
              when: byChoice("mode", { one: false, two: true }),
            }),
          ),
        },
      }),
    );
  const items = composed(previous, ids(3));
  assert.deepEqual(
    made(["one", "two"]).changesSince(items, previous).items,
    [],
  );
  const report = made(["two", "one"]).changesSince(items, previous).items;
  assert.deepEqual(
    report.map((x) => [x.id, x.layouts, x.errors]),
    ids(3).map((x) => [x.id, ["cover"], []]),
  );
  // the previous version reads no choices stored since
  const stored = made(["one", "two"]).refit(items).collection;
  assert.deepEqual(
    made(["one", "two"]).changesSince(stored, previous).items,
    [],
  );
});

test("the guide's slot turned into a choice: rewritten designs draw the same, and changes lists the others", () => {
  const { choices: _, ...plain } = look();
  const colony = (size) =>
    layers(
      ground("base"),
      repeat(
        { lattice: "square", across: 4 },
        shape("circle", { colour: "a", size }),
      ),
    );
  const sizes = {
    now: range(0.32, 0.58),
    apart: range(0.2, 0.47),
    overlap: range(0.32, 0.75),
  };
  const gen = createGenerator({
    ...plain,
    patterns: {
      "colony-now": colony(sizes.now),
      "colony-apart": colony(sizes.apart),
      "colony-overlap": colony(sizes.overlap),
    },
    layouts: { cover: fill("field") },
  });
  const next = createGenerator({
    ...plain,
    choices: { geometry: ["now", "apart", "overlap"] },
    patterns: {
      colony: { pattern: colony(byChoice("geometry", sizes)), choice: false },
    },
    layouts: { cover: fill({ pattern: "colony", key: "field" }) },
  });
  const collection = composed(gen, ids(6));
  const rewritten = [...collection, { id: "draft" }].map((item) => {
    const field = item.design?.patterns?.field;
    if (!field) return item;
    const geometry = field.replace("colony-", "");
    return {
      ...item,
      design: { ...item.design, choices: { ...item.design.choices, geometry } },
    };
  });
  assert.deepEqual(gen.changes(rewritten, next).items, []);
  // left as they are, they pass check and draw the first value
  for (const { design } of collection) next.check(design);
  const others = collection
    .filter((x) => x.design.patterns.field !== "colony-now")
    .map((x) => x.id);
  assert.ok(others.length);
  assert.deepEqual(listed(gen, collection, next), others);
  // without the old slot's entry, the new look draws the same under other default ids
  for (const [i, item] of collection.entries()) {
    const x = rewritten[i];
    const cleaned = { ...x, design: { ...x.design, patterns: {} } };
    assert.equal(drawn(next, cleaned), drawn(gen, item));
    assert.notEqual(next.draw(cleaned, "cover").svg, next.draw(x, "cover").svg);
  }
});
