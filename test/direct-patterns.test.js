// A pattern placed directly (#206 L16): fill, border and the entries of panels' slots name one of the look's patterns in
// place of a slot. No design records it; it draws as a slot's pattern does, its random values under `key`, else its name.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createGenerator,
  split,
  fill,
  solid,
  over,
  cutout,
  panels,
  border,
  box,
  param,
  lookup,
  cycle,
  cycleBy,
  once,
  pick,
  range,
  chance,
  ground,
  shape,
  layers,
  repeat,
  rays,
  ref,
} from "../src/index.js";
import { accentRoles } from "./look-roles.js";

const colours = {
  red: "#e63946",
  teal: "#2a9d8f",
  navy: "#1d3557",
  lemon: "#f4e04d",
  pink: "#ff8fab",
  white: "#ffffff",
  green: "#57cc99",
};
// a pattern whose drawing depends on its random values
const spots = layers(
  ground("base"),
  repeat(
    { lattice: "hex", across: 4 },
    shape("circle", { colour: pick("a", "b"), size: range(0.3, 0.8) }),
  ),
);
const specks = layers(
  ground("base"),
  repeat({ across: 3 }, shape("$motif", { colour: "a", size: range(0.3, 1) })),
);
const look = (layouts, extra = {}) => ({
  palette: { colours },
  motifs: ["circle", "diamond"],
  windows: ["circle", "square"],
  patterns: { spots, specks, dots: true, stripes: true },
  layouts,
  sizes: Object.fromEntries(Object.keys(layouts).map((k) => [k, [300, 200]])),
  ...extra,
});
const make = (layouts, extra) => createGenerator(look(layouts, extra));
const items = (gen, n = 4) =>
  gen.compose(Array.from({ length: n }, (_, i) => ({ id: `i${i}` })))
    .collection;
const refused = (layouts, message, extra) =>
  assert.throws(() => make(layouts, extra), message);
const hidden = (pattern) => ({ pattern, choice: false });

test("fill builds a node with a pattern, options in either place", () => {
  assert.deepEqual(fill({ pattern: "spots", key: "strip" }), {
    type: "fill",
    pattern: "spots",
    key: "strip",
  });
  const node = { type: "fill", pattern: "spots", strip: false };
  assert.deepEqual(fill({ pattern: "spots", strip: false }), node);
  assert.deepEqual(fill({ pattern: "spots" }, { strip: false }), node);
});

test("a slot with one pattern, replaced by the pattern with the slot's name as key, draws the same in every place", () => {
  // every place a slot can fill, with `strip` and `cut` either slots or patterns
  const places = (strip, cut, node) => ({
    part: split("x", [
      [0.3, fill(strip)],
      ["*", fill(strip, { strip: false })],
    ]),
    thin: split("y", [
      [0.1, fill(strip)],
      ["*", solid("a")],
    ]),
    raw: split("y", [
      [0.1, fill(strip, { strip: false })],
      ["*", solid("a")],
    ]),
    boxed: over(
      solid("a"),
      box({ at: [0.1, 0.1], size: [0.4, 0.4] }, fill(cut)),
    ),
    cut: cutout({ shape: "circle", size: 0.7 }, fill(cut)),
    window: cutout({ size: 0.7 }, over(fill(cut), fill(strip))),
    table: over(lookup("suit", { spade: fill(cut) }, fill(strip))),
    chosen: cutout({ shape: "circle" }, lookup("suit", {}, fill(strip))),
    run: panels({ slots: [strip, "main", cut], count: { 0: 4 }, jitter: 0.2 }),
    mitre: border({ ...node(strip), thickness: 20 }),
    butt: border({ ...node(strip), thickness: 20, join: "butt" }),
    corner: border({ ...node(cut), thickness: 20, corner: "pattern" }),
    own: border({ ...node(cut), thickness: 20, corner: spots }),
    inside: fill("host"),
  });
  const patterns = (cut) => ({
    ...look({}).patterns,
    host: layers(
      ground("base"),
      repeat({ across: 2 }, shape("circle", { size: 0.9 }, fill(cut))),
    ),
  });
  const slots = { main: ["dots", "stripes"], host: ["host"] };
  const before = make(
    places("strip", "cut", (slot) => ({ slot })),
    {
      patterns: patterns("cut"),
      slots: { ...slots, strip: ["spots"], cut: ["specks"] },
      motifs: ["diamond"],
    },
  );
  const strip = { pattern: "spots", key: "strip" },
    cut = { pattern: "specks(diamond)", key: "cut" };
  const after = make(
    places(strip, cut, (x) => x),
    {
      patterns: {
        ...patterns(cut),
        spots: hidden(spots),
        specks: hidden(specks),
      },
      slots,
      motifs: ["diamond"],
    },
  );
  assert.deepEqual(before.vocabulary.slots.patterns, [
    "cut",
    "host",
    "main",
    "strip",
  ]);
  assert.deepEqual(after.vocabulary.slots.patterns, ["host", "main"]);
  for (const item of items(before, 2)) {
    const { host, main } = item.design.patterns;
    const lean = {
      ...item,
      design: { ...item.design, patterns: { host, main } },
    };
    for (const name of after.vocabulary.layouts)
      assert.equal(
        after.draw(lean, name, { id: "x" }).svg,
        before.draw(item, name, { id: "x" }).svg,
        name,
      );
    assert.deepEqual(before.changes([lean], after), {
      fixed: { layouts: [], errors: [], unsized: [] },
      items: [],
    });
  }
  // compose, options and choose give no choice for them
  const [item] = items(after);
  assert.deepEqual(Object.keys(item.design.patterns), ["host", "main"]);
  for (const d of after.options([item], item.id))
    assert.deepEqual(Object.keys(d.patterns), ["host", "main"]);
});

test("random values come from the key, else the name as resolved: the same twice, and two keys give two versions", () => {
  const draw = (node, extra) => {
    const gen = make({ a: node }, extra);
    return gen.draw({ id: "x", design }, "a", { id: "x" }).svg;
  };
  const design = {
    base: "red",
    accents: ["teal", "navy", "lemon"],
    patterns: {},
    contrast: "pink",
    seed: 5,
  };
  const plain = draw(fill({ pattern: "spots" }));
  assert.equal(draw(fill({ pattern: "spots" })), plain);
  // the name is the key it has without one, as a slot of that name would have
  assert.equal(draw(fill({ pattern: "spots", key: "spots" })), plain);
  assert.notEqual(draw(fill({ pattern: "spots", key: "one" })), plain);
  assert.notEqual(
    draw(fill({ pattern: "spots", key: "one" })),
    draw(fill({ pattern: "spots", key: "two" })),
  );
  const open = draw(fill({ pattern: "specks(diamond)" }));
  assert.equal(
    draw(fill({ pattern: "specks(diamond)", key: "specks(diamond)" })),
    open,
  );
  assert.notEqual(
    draw(fill({ pattern: "specks(diamond)", key: "specks" })),
    open,
  );
  // a name given by a value draws as the name does
  for (const name of [
    pick("spots"),
    cycleBy("depth", "spots", "dots"),
    once(pick("spots"), "k"),
    lookup("suit", { spade: "dots" }, "spots"),
  ])
    assert.equal(draw(fill({ pattern: name })), plain);
  // a border's own corner pattern is seeded by the key too
  const cornered = (key) =>
    draw(
      border({ pattern: "stripes", key, thickness: 40, corner: spots }),
    ).split("<g clip-path")[5];
  assert.notEqual(cornered("one"), cornered("two"));
  // a new design's seed gives other values
  const gen = make({ a: fill({ pattern: "spots" }) });
  const at = (seed) =>
    gen.draw({ id: "x", design: { ...design, seed } }, "a", { id: "x" }).svg;
  assert.notEqual(at(5), at(6));
});

test("in a pattern's region a pattern placed directly starts its own counters, unlike ref; its name sees the region's", () => {
  const gen = (child) =>
    make(
      { a: fill({ pattern: "host" }) },
      {
        patterns: {
          host: hidden(repeat({ lattice: "row", size: 0.5 }, child)),
          counted: hidden(ground(cycle("a", "b"))),
          one: hidden(ground("a")),
          two: hidden(ground("b")),
          dots: true,
        },
      },
    );
  // a colour cycling by column: a ref continues the row's count; a pattern placed directly has no columns to count
  const uses = (g) => {
    const [item] = items(g, 1);
    const { a, b } = g.colours(item.design);
    const { svg } = g.draw(item, "a");
    return [svg.includes(a), svg.includes(b)];
  };
  assert.deepEqual(uses(gen(ref("counted", { depth: 1 }))), [true, true]);
  assert.throws(
    () => gen(fill({ pattern: "counted" })),
    /patterns\.counted\.colour\.by: cycle counts by "column", which isn't counted here/,
  );
  assert.deepEqual(uses(gen(fill({ pattern: "one" }))), [true, false]);
  assert.deepEqual(uses(gen(fill({ pattern: cycle("one", "two") }))), [
    true,
    true,
  ]);
});

test("depth starts again in a pattern placed directly", () => {
  const nested = (child) =>
    make(
      { a: fill({ pattern: "host" }) },
      {
        patterns: {
          host: hidden(layers(ref("mid", { depth: 1 }))),
          mid: hidden(layers(child)),
          tone: hidden(ground(cycleBy("depth", "a", "b", "c"))),
          dots: true,
        },
      },
    );
  const svg = (g) => {
    const [item] = items(g, 1);
    const c = g.colours(item.design);
    const out = g.draw(item, "a").svg;
    return ["a", "b", "c"].filter((k) => out.includes(c[k]));
  };
  assert.deepEqual(svg(nested(ref("tone", { depth: 1 }))), ["c"]);
  assert.deepEqual(svg(nested(fill({ pattern: "tone" }))), ["a"]);
});

test("the form is checked: one of slot and pattern, a name, a key only with a pattern", () => {
  const at = (node, message) => refused({ a: node }, message);
  at(
    { type: "fill" },
    /^Error: layouts\.a: layout node "fill" needs "slot" or "pattern"$/,
  );
  at({ type: "border" }, /layouts\.a: layout node "border" needs "slot" or/);
  at(
    { type: "fill", slot: "main", pattern: "dots" },
    /layouts\.a: layout node "fill" has both "slot" and "pattern"; give one/,
  );
  at(
    border({ slot: "main", pattern: "dots" }),
    /layouts\.a: layout node "border" has both/,
  );
  at(fill("main", { key: "k" }), /layouts\.a\.key: key names the random/);
  at(border({ slot: "main", key: "k" }), /layouts\.a\.key: key names/);
  for (const key of ["", 3, pick("a", "b")])
    at(fill({ pattern: "dots", key }), /layouts\.a\.key: must be a name/);
  // a pattern written in place, and values whose results aren't written in the look
  for (const pattern of [
    spots,
    "",
    3,
    param("p"),
    param("p", "dots"),
    range(0, 1),
    chance(0.5),
    lookup("suit", { spade: param("p") }),
  ])
    at(
      fill({ pattern }),
      /layouts\.a\.pattern: fill's pattern must be a pattern's name, or a value whose names are written in the look/,
    );
  at(
    border({ pattern: param("p") }),
    /layouts\.a\.pattern: border's pattern must .*a param can't give it/,
  );
  // panels
  at(
    panels({ slots: [] }),
    /layouts\.a\.slots: must be a list of pattern slot/,
  );
  at(
    panels({ slots: ["main", 3] }),
    /layouts\.a\.slots\[1\]: must be a pattern slot's name, or \{ pattern, key \}/,
  );
  at(
    panels({ slots: [{ key: "k" }] }),
    /layouts\.a\.slots\[0\]: must be a pattern slot's name/,
  );
  at(
    panels({ slots: [{ pattern: "dots", strip: false }] }),
    /layouts\.a\.slots\[0\]: a pattern in slots has no option "strip"/,
  );
  at(
    panels({ slots: [{ pattern: param("p") }] }),
    /layouts\.a\.slots\[0\]\.pattern: a panel's pattern must be/,
  );
  at(
    panels({ slots: [{ pattern: "dots", key: 3 }] }),
    /layouts\.a\.slots\[0\]\.key: must be a name/,
  );
  // in a pattern's region
  refused(
    { a: fill("main") },
    /patterns\.host\.child\.pattern: fill's pattern must be/,
    { patterns: { host: repeat({}, fill({ pattern: param("p") })) } },
  );
  // a counter a layout doesn't provide
  at(
    fill({ pattern: cycleBy("row", "dots", "spots") }),
    /layouts\.a\.pattern\.by: cycle counts by "row"/,
  );
  at(
    panels({ slots: ["main", { pattern: cycleBy("row", "dots", "spots") }] }),
    /layouts\.a\.slots\[1\]\.pattern\.by: cycle counts by "row"/,
  );
});

test("a pattern the look can't draw is refused, naming the node; without a palette the name isn't checked", () => {
  const at = (node, message, extra) => refused({ a: node }, message, extra);
  at(
    fill({ pattern: "nope" }),
    /^Error: layouts\.a\.pattern: "nope" is not a pattern here$/,
  );
  at(
    panels({ slots: ["main", { pattern: pick("dots", "nope") }] }),
    /layouts\.a\.slots\[1\]\.pattern: "nope" is not a pattern/,
  );
  at(
    border({ pattern: "specks" }),
    /layouts\.a\.pattern: "specks" needs a motif, like "specks\(circle\)"/,
  );
  at(
    fill({ pattern: "specks(star)" }),
    /layouts\.a\.pattern: "star" is not one of this generator's motifs/,
  );
  at(fill({ pattern: "spots(circle)" }), /"spots" doesn't take a motif/);
  // a built-in pattern that needs a colour slot the look lacks
  at(
    fill({ pattern: "asanoha" }),
    /layouts\.a\.pattern: the built-in pattern "asanoha" can't be drawn by this generator \(patterns\.asanoha.*"b" is not a colour slot/,
    { roles: accentRoles(1), patterns: { plain: ground("a") } },
  );
  // and a pattern of the look's own
  at(
    fill({ pattern: "bad" }),
    /patterns\.bad\.colour: "zzz" is not a colour slot/,
    { patterns: { bad: hidden(ground("zzz")) } },
  );
  // in a pattern's region
  at(fill("main"), /patterns\.host\.child\.pattern: "nope" is not a pattern/, {
    patterns: { host: repeat({}, fill({ pattern: "nope" })) },
  });
  // a hidden pattern counting by a row where there is none
  at(fill({ pattern: "rows" }), /patterns\.rows\.colour\.by: cycle counts/, {
    patterns: { rows: hidden(ground(cycleBy("row", "a", "b"))) },
  });
  const bare = createGenerator({
    layouts: { a: fill({ pattern: "nope" }) },
    sizes: { a: [100, 100] },
  });
  const [item] = items(bare, 1);
  assert.equal(bare.geometry(item, "a").regions[0].pattern, "nope");
});

test("any pattern can be placed: a built-in the look doesn't list, and one that is a choice stays a choice", () => {
  const gen = make(
    { a: over(fill("main"), fill({ pattern: "checker" })) },
    { patterns: { dots: true, spots } },
  );
  assert.deepEqual(gen.vocabulary.patterns, ["dots", "spots"]);
  const placed = make(
    { a: over(fill("main"), fill({ pattern: "dots" })) },
    { patterns: { dots: true, spots } },
  );
  assert.ok(items(placed).some((x) => x.design.patterns.main === "dots"));
  assert.ok(gen.draw(items(gen, 1)[0], "a").svg);
  // a look with no slot at all: patterns is {}
  const none = make({ a: fill({ pattern: "spots" }) });
  const [item] = items(none, 1);
  assert.deepEqual(item.design.patterns, {});
  assert.deepEqual(none.vocabulary.slots.patterns, []);
  assert.ok(none.draw(item, "a").svg);
});

test("the slots filled inside a pattern placed directly are the look's slots", () => {
  const gen = make(
    { a: fill({ pattern: "host" }) },
    {
      patterns: {
        host: hidden(
          layers(
            cutout({ windowSlot: "hole", size: 0.8 }, fill("inner")),
            ref("mid", { depth: 1 }),
          ),
        ),
        mid: hidden(layers(fill({ pattern: "deep" }))),
        deep: hidden(layers(fill("deepest"))),
        dots: true,
        stripes: true,
      },
    },
  );
  assert.deepEqual(gen.vocabulary.slots, {
    patterns: ["deepest", "inner"],
    windows: ["hole"],
  });
  const [item] = items(gen, 1);
  assert.deepEqual(Object.keys(item.design.patterns), ["deepest", "inner"]);
  assert.ok(gen.draw(item, "a").svg);
});

test("a pattern that can draw itself again through one placed directly is refused; one that can draw a slot again isn't its choice", () => {
  const loop = (patterns, message) =>
    refused({ a: fill("main") }, message, {
      patterns: { dots: true, ...patterns },
    });
  loop(
    { me: layers(fill({ pattern: "me" })) },
    /patterns\.me\.children\[0\]\.pattern: "me" can draw "me" again, and nothing would stop it/,
  );
  // through another pattern, a ref, a value, a corner
  loop(
    {
      one: layers(fill({ pattern: cycle("dots", "two") })),
      two: hidden(layers(ref("one", { depth: 2 }))),
    },
    /patterns\.one\.children\[0\]\.pattern: "two" can draw "one" again/,
  );
  loop(
    {
      one: layers(ref("two", { depth: 2 })),
      two: hidden(
        layers(border({ slot: "x", corner: layers(fill({ pattern: "one" })) })),
      ),
    },
    /patterns\.two\.children\[0\]\.corner\.children\[0\]\.pattern: "one" can draw "two" again/,
  );
  // recursion by ref alone still draws, inside a pattern placed directly too
  const refs = make(
    { a: fill({ pattern: "host" }) },
    {
      patterns: {
        host: hidden(layers(fill({ pattern: "nest" }))),
        nest: hidden(
          layers(
            ground("base"),
            shape("circle", { size: 0.7 }, ref("nest", { depth: 3 })),
          ),
        ),
        dots: true,
      },
    },
  );
  assert.ok(refs.draw(items(refs, 1)[0], "a").svg);
  // host places back, which fills main again
  const gen = make(
    { a: fill("main") },
    {
      patterns: {
        host: layers(fill({ pattern: "back" })),
        back: hidden(shape("circle", {}, fill("main"))),
        dots: true,
        stripes: true,
      },
    },
  );
  const [item] = items(gen, 1);
  for (const { design } of items(gen, 8))
    assert.notEqual(design.patterns.main, "host");
  assert.throws(
    () => gen.check({ ...item.design, patterns: { main: "host" } }),
    /"host" isn't one of the patterns allowed for "main"/,
  );
});

test("reads and problems count what the pattern reads, and the params its name reads", () => {
  const patterns = {
    toned: hidden(ground(param("tone"))),
    pale: hidden(ground(param("pale", "a"))),
    holed: hidden(layers(ground("base"), shape("$motif", { colour: "a" }))),
    dots: true,
  };
  const userShapes = {
    ring: { parts: [{ shape: "circle", size: param("ring", 0.5) }] },
    disc: { parts: [{ shape: "circle", size: param("disc", 0.5) }] },
  };
  const gen = make(
    {
      a: over(
        fill({ pattern: lookup("suit", { spade: "toned", heart: "pale" }) }),
        panels({ slots: ["main", { pattern: "holed(ring)" }] }),
      ),
      b: cutout(
        { shape: "circle", content: "photo" },
        fill({ pattern: "toned" }),
      ),
    },
    { patterns, userShapes, motifs: ["ring", "disc"] },
  );
  assert.deepEqual(gen.reads.a.params, {
    suit: { required: true, values: ["spade", "heart"], closed: true },
    tone: { required: true },
    pale: { required: false, default: "a" },
    ring: { required: false, default: 0.5 },
  });
  assert.deepEqual(gen.reads.b.params, { tone: { required: true } });
  const [{ design }] = items(gen, 1);
  const missing = (item) =>
    gen
      .problems({ id: "x", ...item })
      .filter((p) => p.problem !== "unread")
      .map((p) => [p.layout, p.kind, p.field, p.problem].join(" "));
  for (const d of [{ design }, {}]) {
    assert.deepEqual(missing(d), [
      "a params suit missing",
      "b params tone missing",
    ]);
    assert.deepEqual(
      missing({ ...d, params: { suit: "spade" }, content: { photo: "p.png" } }),
      ["a params tone missing"],
    );
    assert.deepEqual(missing({ ...d, params: { suit: "club", tone: "a" } }), [
      "a params suit unmatched",
    ]);
    assert.deepEqual(
      missing({ ...d, params: { suit: "heart", tone: "a" } }),
      [],
    );
  }
  assert.throws(
    () => gen.draw({ id: "x", design }, "b"),
    /layout "b" needs params "tone"/,
  );
});

test("geometry gives the pattern's name, resolved, and reads nothing inside it", () => {
  const layouts = {
    a: over(
      fill({ pattern: lookup("suit", { spade: "toned" }, "dots"), key: "k" }),
      border({ pattern: "toned", thickness: 5 }),
      border({
        pattern: lookup("suit", {}, "dots"),
        when: false,
        thickness: 5,
      }),
      border({ pattern: "toned", when: false, thickness: 5 }),
      panels({
        slots: ["main", { pattern: pick("dots", "spots"), key: "p" }],
      }),
      panels({ slots: [{ pattern: pick("dots") }, "main"], when: false }),
      cutout(
        { shape: "circle", content: "photo" },
        fill({ pattern: lookup("rank", { 1: "spots" }) }),
      ),
    ),
  };
  const gen = make(layouts, {
    patterns: { toned: hidden(ground(param("tone"))), spots, dots: true },
  });
  const [{ design }] = items(gen, 1);
  const named = (g, item) =>
    g
      .geometry({ id: "x", design, ...item }, "a")
      .regions.filter((r) => ["fill", "border", "panels"].includes(r.type))
      .map(({ slot, pattern, slots, key }) =>
        JSON.parse(JSON.stringify({ slot, pattern, slots, key })),
      );
  const got = named(gen, { params: { suit: "spade", rank: 1 } });
  const { pattern: picked } = got[4].slots[1];
  assert.ok(["dots", "spots"].includes(picked));
  assert.deepEqual(got, [
    { pattern: "toned" },
    { pattern: "toned" },
    {},
    { pattern: "toned" },
    { slots: ["main", { pattern: picked }] },
    { slots: [{}, "main"] },
    { pattern: "spots" },
  ]);
  // the name it gives is the one drawn: the same look with that name written in place of the value draws the same
  const item = {
    id: "x",
    design,
    params: { suit: "spade", rank: 1, tone: "a" },
  };
  const written = structuredClone(layouts);
  written.a.children[4].slots[1].pattern = picked;
  const same = make(written, {
    patterns: { toned: hidden(ground(param("tone"))), spots, dots: true },
  });
  assert.equal(
    same.draw(item, "a", { id: "x" }).svg,
    gen.draw(item, "a", { id: "x" }).svg,
  );
  // behind the cutout's image the fill isn't drawn, so a name its params don't give is left out, not refused
  const shown = named(gen, { content: { photo: "p.png" } });
  assert.deepEqual(shown.at(-1), {});
  assert.deepEqual(shown[0], { pattern: "dots" });
  assert.throws(() => named(gen, {}), /needs params "rank"/);
});

test("a layout with a fixed design places patterns directly, gives no entry for them and reads nothing of the item", () => {
  const design = {
    base: "red",
    accents: ["teal", "navy", "lemon"],
    contrast: "pink",
    patterns: {},
    seed: 5,
  };
  const layouts = (back) => ({ face: fill("main"), back });
  const patterns = {
    dots: true,
    spots: hidden(spots),
    host: hidden(layers(fill("inner"))),
    toned: hidden(ground(param("tone", "a"))),
  };
  const gen = make(layouts(fill({ pattern: "spots", key: "back" })), {
    patterns,
    fixed: { back: design },
  });
  assert.deepEqual(gen.vocabulary.slots.patterns, ["main"]);
  assert.ok(gen.draw({ id: "x" }, "back").svg);
  // from a slot with one pattern: the same picture, which changes doesn't list, and other default ids
  const before = make(layouts(fill("back")), {
    patterns: { dots: true, spots },
    slots: { back: ["spots"], main: ["dots"] },
    fixed: { back: { ...design, patterns: { back: "spots" } } },
  });
  const drawn = (g, opts) => g.draw({ id: "x" }, "back", opts).svg;
  assert.equal(drawn(gen, { id: "x" }), drawn(before, { id: "x" }));
  assert.notEqual(drawn(gen), drawn(before));
  assert.deepEqual(before.changes(items(before), gen), {
    fixed: { layouts: [], errors: [], unsized: [] },
    items: [],
  });
  const at = (back, message, d = design) =>
    refused(layouts(back), message, { patterns, fixed: { back: d } });
  // an entry it does give is checked
  at(
    fill({ pattern: "spots" }),
    /fixed\.back\.patterns\.back: "nope" is not a pattern here/,
    { ...design, patterns: { back: "nope" } },
  );
  // a slot filled inside the pattern is its choice
  at(fill({ pattern: "host" }), /fixed\.back\.patterns\.inner is missing/);
  // the pattern and its name read nothing of the item
  at(
    panels({ slots: [{ pattern: "toned" }] }),
    /patterns\.toned\.colour: a param reads the item's param "tone"/,
  );
  at(
    fill({ pattern: lookup("suit", {}, "dots") }),
    /layouts\.back\.pattern: a lookup reads the item's param "suit"/,
  );
});

test("without the key, changes lists the items that draw differently; a design's extra entry keeps its default ids", () => {
  const before = make({ a: fill("strip") }, { slots: { strip: ["spots"] } });
  const after = (key) =>
    make({ a: fill({ pattern: "spots", ...key }) }, { slots: {} });
  const stored = items(before);
  assert.deepEqual(before.changes(stored, after({ key: "strip" })).items, []);
  assert.deepEqual(
    before.changes(stored, after()).items.map((x) => [x.id, x.layouts]),
    stored.map((x) => [x.id, ["a"]]),
  );
  for (const item of stored)
    assert.equal(
      after({ key: "strip" }).draw(item, "a").svg,
      before.draw(item, "a").svg,
    );
});

test("rays hold patterns placed directly, with unique ids", () => {
  const gen = make(
    { a: fill({ pattern: "wheel" }) },
    {
      patterns: {
        wheel: hidden(
          rays({ count: 6 }, fill({ pattern: cycle("spots", "dots") })),
        ),
        spots: hidden(spots),
        dots: true,
      },
    },
  );
  const { svg } = gen.draw(items(gen, 1)[0], "a");
  assert.ok((svg.match(/<clipPath/g) || []).length > 6);
  const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
});
