import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  loadFont,
  fill,
  checkCollection,
  parseCollection,
  formatCollection,
} from "../src/index.js";
import { composeSeeds } from "../src/generator.js";

// an example config, with its fonts loaded
const load = (name) => {
  const config = JSON.parse(
    readFileSync(new URL(`../examples/${name}.json`, import.meta.url), "utf8"),
  );
  for (const [k, f] of Object.entries(config.fonts || {}))
    config.fonts[k] = loadFont(
      readFileSync(
        new URL(
          `../examples/${typeof f === "string" ? f : f.path}`,
          import.meta.url,
        ),
      ),
      typeof f === "string" ? {} : { variation: f.variation },
    );
  return config;
};
const EXAMPLES = [
  "records",
  "books",
  "socials",
  "concerts",
  "indigo",
  "geometric",
];
const gen = createGenerator(load("geometric"));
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
const ids = (n, prefix = "item") =>
  Array.from({ length: n }, (_, i) => `${prefix}-${i + 1}`);
const drafts = (list) => list.map((id) => ({ id }));
const designsOf = (collection) => collection.map((item) => item.design);
const deepFreeze = (x) => {
  if (x && typeof x === "object") {
    Object.values(x).forEach(deepFreeze);
    Object.freeze(x);
  }
  return x;
};
// a whole collection of 30 items, every one with its design
const series = (g = gen, n = 30) => g.compose(drafts(ids(n))).collection;

test("a collection is checked, naming the item", () => {
  const design = series(gen, 1)[0].design;
  assert.equal(checkCollection([]).length, 0);
  const ok = [
    {
      id: "a",
      text: { title: "A" },
      content: { photo: "/a.jpg" },
      params: { photo: true, n: 2 },
      sizes: { poster: [400, 600] },
      data: { date: "2026-01-01", tags: ["x"] },
      design,
    },
    { id: "b" },
  ];
  assert.equal(checkCollection(ok), ok);
  // VALUE marks a value of a field compose doesn't read (text, content, params, sizes): compose lets it through
  const VALUE = true;
  const refused = [
    [{ id: "a" }, /a collection must be a list of items/],
    ["a", /a collection must be a list of items/],
    [
      null,
      /a collection must be a list of items in the series' order; got null/,
    ],
    [[{ id: "a" }, "b"], /the item at place 1 is "b", not an object/],
    [[null], /the item at place 0 is null, not an object/],
    [[[]], /the item at place 0 is \[\], not an object/],
    [
      [{ id: "a", colour: "red" }],
      /item "a" has "colour"; an item has id, variant, text, content, params, sizes, data, design/,
    ],
    [
      [{ seed: "a" }],
      /the item at place 0 has "seed"; an item is named by "id"/,
    ],
    [
      [{ id: "a" }, { id: "b" }, { id: "a" }],
      /item "a" appears twice, at places 0 and 2/,
    ],
    [
      [{ text: {} }],
      /the item at place 0 has no id; an id is a non-empty string/,
    ],
    [
      [{ id: "" }],
      /the item at place 0 has id ""; an id is a non-empty string/,
    ],
    [[{ id: 3 }], /the item at place 0 has id 3; an id is a non-empty string/],
    [[{ id: "a" }, { id: ["b"] }], /the item at place 1 has id \["b"\]/],
    [
      [{ id: "a", text: "A" }],
      /item "a": text must be an object of field: text/,
      VALUE,
    ],
    [
      [{ id: "a", text: { title: 3 } }],
      /item "a": text\.title must be a string/,
      VALUE,
    ],
    [
      [{ id: "a", content: [] }],
      /item "a": content must be an object of image name: path, URL or \{ src, show \}/,
      VALUE,
    ],
    [
      [{ id: "a", content: { photo: null } }],
      /item "a": content\.photo must be a string/,
      VALUE,
    ],
    [
      [{ id: "a", params: "x" }],
      /item "a": params must be an object of name: value/,
      VALUE,
    ],
    [
      [{ id: "a", sizes: [1, 2] }],
      /item "a": sizes must be an object of layout: \[width, height\]/,
      VALUE,
    ],
    [
      [{ id: "a", sizes: { poster: [400] } }],
      /item "a": sizes\.poster must be \[width, height\], numbers above 0/,
      VALUE,
    ],
    [
      [{ id: "a", sizes: { poster: [400, 0] } }],
      /sizes\.poster must be \[width, height\]/,
      VALUE,
    ],
    [
      [{ id: "a", design: "dots" }],
      /item "a": design must be an object, as compose gives/,
    ],
  ];
  for (const [collection, message, value] of refused) {
    assert.throws(() => checkCollection(collection), message);
    assert.throws(() => formatCollection(collection), message);
    // compose checks the same, except the values of the fields it doesn't read
    if (value) assert.doesNotThrow(() => gen.compose(collection));
    else assert.throws(() => gen.compose(collection), message);
  }
});

test("an item with pinned fields is refused, naming design and options", () => {
  for (const collection of [
    [{ id: "a", pinned: { base: "indigo" } }],
    [{ id: "a" }, { id: "b", pinned: {} }],
  ])
    assert.throws(
      () => gen.compose(collection),
      (e) =>
        /item "\w" has "pinned"/.test(e.message) &&
        /"design"/.test(e.message) &&
        /options/.test(e.message),
    );
});

test("0.1's compose(items) is refused: an item is an object with an id", () => {
  assert.throws(
    () => gen.compose(["a", "b"]),
    /the item at place 0 is "a", not an object/,
  );
  assert.throws(
    () => gen.compose([{ seed: "a" }]),
    /has "seed"; an item is named by "id"/,
  );
});

test("a collection is written one item per line, its design last, and read back as it was, data included", () => {
  const [a, b] = series(gen, 2);
  const collection = [
    {
      design: a.design,
      data: { date: "2026-01-01", nested: { list: [1, "two", null] } },
      text: { title: "A" },
      id: a.id,
    },
    { id: b.id, sizes: { poster: [400, 600] }, params: { photo: false } },
    { id: "c" },
  ];
  const text = formatCollection(collection);
  const lines = text.split("\n");
  assert.equal(lines.length, 6); // [, three items, ], and the final newline
  assert.equal(lines[0], "[");
  assert.match(
    lines[1],
    /^ {2}\{"id":"item-1","text":\{"title":"A"\},"data":\{.*\},"design":\{.*\}\},$/,
  );
  assert.equal(lines[3], '  {"id":"c"}');
  assert.equal(lines.at(-1), "");
  assert.deepEqual(parseCollection(text), collection);
  assert.deepEqual(JSON.parse(text), collection);
  assert.deepEqual(parseCollection(JSON.stringify(collection)), collection);
  assert.equal(formatCollection([]), "[]\n");
  assert.deepEqual(parseCollection("[]"), []);
  assert.throws(() => parseCollection("[{"), /the collection isn't valid JSON/);
  assert.throws(
    () => parseCollection('[{"id":"a","pin":1}]'),
    /item "a" has "pin"/,
  );
  assert.throws(
    () => parseCollection(collection),
    /parseCollection takes JSON text/,
  );
});

// test/fixtures/compose-0.1.1.json: the designs moquette 0.1.1's compose(items) gave for these configs and seeds, which name
// the seed `variant`
for (const name of EXAMPLES)
  test(`with no stored designs, compose gives the designs 0.1's compose gives for the same ids: ${name}`, () => {
    const fixture = JSON.parse(
      readFileSync(
        new URL("fixtures/compose-0.1.1.json", import.meta.url),
        "utf8",
      ),
    );
    const { ids: list, designs } = fixture[name];
    const g = createGenerator(load(name));
    const { collection, added } = g.compose(drafts(list));
    // the same designs, each with the contrast 0.1 derived when drawing it stored as `contrast`
    assert.deepEqual(
      designsOf(collection).map(({ contrast, ...d }) => d),
      designs.map(({ variant, ...d }) => ({ ...d, seed: variant })),
      name,
    );
    designsOf(collection).forEach((d, n) => {
      for (const layout of g.vocabulary.layouts) {
        // the item: every text field the layout reads, holding its own name
        const text = Object.fromEntries(
          Object.keys(g.reads[layout].text).map((f) => [f, f]),
        );
        const drawn = (design) =>
          g.draw({ id: "x", design, text }, layout, {
            size: [200, 150],
            id: "x",
          }).svg;
        assert.equal(drawn(d), drawn(designs[n]), `${name} ${n} ${layout}`);
      }
    });
    assert.deepEqual(added, list, name);
  });

test("compose returns a new collection and the ids it gave designs, in the series' order, and changes nothing given", () => {
  const whole = series(gen, 6);
  const given = deepFreeze([
    { id: "new-1", text: { title: "First" }, data: { row: 1 } },
    whole[1],
    { id: "new-2" },
    whole[3],
    whole[4],
    { id: "new-3", sizes: { poster: [400, 600] } },
  ]);
  const before = structuredClone(given);
  const { collection, added } = gen.compose(given);
  assert.deepEqual(given, before);
  assert.notEqual(collection, given);
  assert.deepEqual(added, ["new-1", "new-2", "new-3"]);
  // items that had a design are returned as they were; the others keep every field and gain a design
  for (const n of [1, 3, 4]) assert.equal(collection[n], given[n]);
  for (const n of [0, 2, 5]) {
    const { design, ...rest } = collection[n];
    assert.deepEqual(rest, given[n]);
    assert.deepEqual(gen.check(design), design);
  }
  // with added and the returned collection, an application writes each new design to its item's record
  const records = new Map(given.map((item) => [item.id, { ...item }]));
  for (const id of added)
    records.get(id).design = collection.find((item) => item.id === id).design;
  assert.deepEqual([...records.values()], collection);
  // a collection whose every item has a design comes back as it is, with nothing added
  const again = gen.compose(collection);
  assert.deepEqual(again.added, []);
  assert.deepEqual(again.collection, collection);
  assert.ok(again.collection.every((item, n) => item === collection[n]));
  assert.deepEqual(gen.compose([]), { collection: [], added: [] });
});

test("an item without a design between two that have one is composed after the items before it", () => {
  for (const g of [gen, small]) {
    const whole = series(g, 12);
    for (const n of [1, 5, 10]) {
      const collection = whole.map((item, i) =>
        i === n ? { id: item.id } : item,
      );
      const { collection: out, added } = g.compose(collection);
      assert.deepEqual(added, [whole[n].id]);
      // the design it gets is the one it gets composed in its place after the items before it
      assert.deepEqual(out[n].design, whole[n].design);
      // and the items after it don't count: changing them changes nothing
      const changed = g.compose([
        ...collection.slice(0, n + 1),
        ...g.compose(drafts(ids(5, "other"))).collection,
      ]);
      assert.deepEqual(changed.collection[n].design, whole[n].design);
    }
  }
});

test("composing items one at a time gives the same designs as composing them together", () => {
  for (const g of [small, gen, createGenerator(load("records"))]) {
    const list = ids(30);
    const together = g.compose(drafts(list)).collection;
    let collection = [];
    for (const id of list)
      collection = g.compose([...collection, { id }]).collection;
    assert.deepEqual(collection, together);
    // and in runs of a few at a time
    collection = [];
    for (let n = 0; n < list.length; n += 7)
      collection = g.compose([
        ...collection,
        ...drafts(list.slice(n, n + 7)),
      ]).collection;
    assert.deepEqual(collection, together);
  }
});

test("in a 30-item series, inserting an item at any place, or removing one, changes no other item's design", () => {
  for (const g of [gen, small]) {
    const whole = series(g, 30);
    for (let n = 0; n <= whole.length; n++) {
      const { collection, added } = g.compose([
        ...whole.slice(0, n),
        { id: "inserted" },
        ...whole.slice(n),
      ]);
      assert.deepEqual(added, ["inserted"]);
      assert.deepEqual(
        designsOf(collection.filter((item) => item.id !== "inserted")),
        designsOf(whole),
      );
    }
    for (let n = 0; n < whole.length; n++) {
      const rest = whole.filter((_, i) => i !== n);
      const { collection, added } = g.compose(rest);
      assert.deepEqual(added, []);
      assert.deepEqual(designsOf(collection), designsOf(rest));
    }
  }
});

test("composing reads only id and design: a collection stripped of text, content, params, sizes and data gives the same designs", () => {
  const whole = series(gen, 10);
  const full = whole.map((item, n) => ({
    id: item.id,
    text: { title: `Title ${n}`, author: "Someone" },
    content: { photo: `/photos/${n}.jpg` },
    params: { photo: n % 2 === 0, count: n },
    sizes: { poster: [400 + n, 600] },
    data: { date: `2026-01-${10 + n}`, draft: n > 6 },
    ...(n % 3 === 0 ? {} : { design: item.design }),
  }));
  const stripped = full.map(({ id, design }) =>
    design ? { id, design } : { id },
  );
  const a = gen.compose(full),
    b = gen.compose(stripped);
  assert.deepEqual(designsOf(a.collection), designsOf(b.collection));
  assert.deepEqual(designsOf(a.collection), designsOf(whole));
  assert.deepEqual(a.added, b.added);
});

test("changing an item's id changes neither its stored design nor any design composed after it; a draft is composed from its id", () => {
  for (const g of [gen, small]) {
    const whole = series(g, 12);
    // items 0 to 5 have designs, 6 to 11 are drafts
    const collection = whole.map((item, n) => (n < 6 ? item : { id: item.id }));
    const before = g.compose(collection).collection;
    for (const n of [0, 3, 5]) {
      const renamed = collection.map((item, i) =>
        i === n ? { ...item, id: "renamed" } : item,
      );
      const after = g.compose(renamed).collection;
      assert.equal(after[n].id, "renamed");
      assert.deepEqual(designsOf(after), designsOf(before));
    }
    // a draft's design comes from its id, so it changes with the id; the designs before it don't
    const renamed = collection.map((item, i) =>
      i === 6 ? { id: "renamed" } : item,
    );
    const after = g.compose(renamed).collection;
    assert.deepEqual(
      designsOf(after.slice(0, 6)),
      designsOf(before.slice(0, 6)),
    );
    assert.notDeepEqual(after[6].design, before[6].design);
  }
});

test("a collection built from the items' own records behaves as one read from a single file", () => {
  const whole = series(gen, 8);
  // posts, each a record of its own (frontmatter, a CMS entry, a database row) holding its design under a key of its choosing
  const posts = whole.map((item, n) => ({
    slug: item.id,
    title: `Post ${n}`,
    date: `2026-02-${String(20 - n).padStart(2, "0")}`,
    cover: n % 2 ? item.design : undefined,
  }));
  // the application's order: by date, oldest first
  const fromRecords = posts
    .slice()
    .sort((x, y) => x.date.localeCompare(y.date))
    .map((p) => ({
      id: p.slug,
      text: { title: p.title },
      data: { date: p.date },
      ...(p.cover ? { design: p.cover } : {}),
    }));
  const fromFile = parseCollection(formatCollection(fromRecords));
  const a = gen.compose(fromRecords),
    b = gen.compose(fromFile);
  assert.deepEqual(a, b);
  // and each new design goes back to its record
  for (const id of a.added)
    posts.find((p) => p.slug === id).cover = a.collection.find(
      (item) => item.id === id,
    ).design;
  assert.ok(posts.every((p) => p.cover));
});

test("a stored design is checked against the look when items after it are composed, naming the item", () => {
  const whole = series(gen, 3);
  const bad = { ...whole[1].design, base: "teel" };
  assert.throws(
    () =>
      gen.compose([whole[0], { id: whole[1].id, design: bad }, { id: "new" }]),
    /item "item-2": its design doesn't fit this generator: "teel" is not a colour/,
  );
});

test("every stored design is checked, wherever it is: the same collection passes or fails in any order", () => {
  const whole = series(gen, 3);
  const bad = { id: whole[1].id, design: { ...whole[1].design, base: "teel" } };
  const message =
    /item "item-2": its design doesn't fit this generator: "teel" is not a colour/;
  // after the last item without a design
  assert.throws(() => gen.compose([{ id: "new" }, bad]), message);
  // with no item without a design, strict or not
  assert.throws(() => gen.compose([whole[0], bad]), message);
  assert.throws(() => gen.compose([bad], { strict: true }), message);
  assert.throws(
    () => gen.compose([{ id: "b", design: {} }]),
    /item "b": its design doesn't fit this generator/,
  );
});

test("a hole in the list is refused by its place, by compose, checkCollection and formatCollection", () => {
  // biome-ignore lint/suspicious/noSparseArray: the hole is the case under test
  const holed = [, { id: "x" }];
  const message = /the item at place 0 is undefined, not an object/;
  assert.throws(() => gen.compose(holed), message);
  assert.throws(() => checkCollection(holed), message);
  assert.throws(() => formatCollection(holed), message);
  const sparse = new Array(2);
  sparse[1] = { id: "x" };
  assert.throws(() => gen.compose(sparse), message);
});

test("an optional field given as null counts as absent", () => {
  const nulls = {
    id: "a",
    text: null,
    content: null,
    params: null,
    sizes: null,
    data: null,
    design: null,
  };
  assert.equal(checkCollection([nulls])[0], nulls);
  const { collection, added } = gen.compose([nulls]);
  assert.deepEqual(added, ["a"]);
  assert.deepEqual(
    collection[0].design,
    gen.compose([{ id: "a" }]).collection[0].design,
  );
  assert.equal(formatCollection([nulls]), '[\n  {"id":"a"}\n]\n');
  assert.throws(
    () => gen.compose([{ id: null }]),
    /the item at place 0 has no id/,
  );
});

test("compose doesn't check the values of fields it doesn't read; checkCollection does", () => {
  const item = {
    id: "a",
    text: { title: 1989 },
    content: { main: 2 },
    params: 3,
    sizes: { cover: "big" },
  };
  assert.deepEqual(gen.compose([item]).added, ["a"]);
  assert.throws(() => checkCollection([item]), /text\.title must be a string/);
  // unknown keys are still refused
  assert.throws(
    () => gen.compose([{ id: "a", titel: "x" }]),
    /item "a" has "titel"/,
  );
});

test("a 0.1 seed that was a number gives the same design as that number as a string id", () => {
  assert.deepEqual(
    composeSeeds(gen, [3, 17]),
    designsOf(gen.compose(drafts(["3", "17"])).collection),
  );
});

test("compose's options: strict throws, naming every item without a design, and composes nothing", () => {
  const whole = series(gen, 3);
  assert.deepEqual(gen.compose(whole, { strict: true }), {
    collection: whole,
    added: [],
  });
  assert.throws(
    () =>
      gen.compose([whole[0], { id: "x" }, whole[1], { id: "y" }], {
        strict: true,
      }),
    /compose \(strict\): 2 items have no design: "x", "y"/,
  );
  assert.throws(
    () => gen.compose([{ id: "x" }], { strict: true }),
    /an item has no design: "x"/,
  );
  assert.deepEqual(gen.compose(whole, { strict: false }).added, []);
  assert.throws(
    () => gen.compose(whole, { strct: true }),
    /compose has no option "strct"; its option is strict/,
  );
  assert.throws(
    () => gen.compose(whole, { strict: "yes" }),
    /strict must be true or false/,
  );
  assert.throws(
    () => gen.compose(whole, "strict"),
    /compose's options must be an object/,
  );
});
