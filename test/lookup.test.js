import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  loadFont,
  lookup,
  param,
  pick,
  over,
  split,
  solid,
  fill,
  cutout,
  text,
  box,
  layers,
  ground,
  shape,
  repeat,
  concentric,
  cycleBy,
} from "../src/index.js";
import { accentRoles } from "./look-roles.js";

// lookup(name, values, otherwise): an entry of a table chosen by one of the item's params, as a value and in place of a
// layout node's child. The fixture is a small deck of cards: each card holds only its suit and rank; a table of ranks
// picks the face, one of suits the colour of the index and the shape of the pips, and a pattern lays the pips out by rank
const font = loadFont(
  readFileSync(
    new URL("../examples/fonts/ArchivoBlack-Regular.ttf", import.meta.url),
  ),
);
const SPADE = [
  ["M", 0, -0.4625],
  ["L", -0.34, -0.097],
  ["A", 0.2125, 1, 0, 0, 0.149],
  ["L", -0.15, 0.5],
  ["L", 0.15, 0.5],
  ["L", 0, 0.149],
  ["A", 0.2125, 1, 0, 0.34, -0.097],
  ["Z"],
];
const HEART = [
  ["M", 0, 0.425],
  ["L", -0.4, -0.005],
  ["A", 0.25, 1, 1, 0, -0.294],
  ["A", 0.25, 1, 1, 0.4, -0.005],
  ["Z"],
];
const suitColour = lookup("suit", { spade: "ink", heart: "red" });
const suitShape = lookup("suit", { spade: "spade", heart: "heart" });
// a court card's face: a ground and a head, each its own shape
const court = (head) =>
  over(
    fill("ground"),
    cutout({ shape: head, at: [0.5, 0.4], size: 0.4, colour: "b" }),
  );
const faces = {
  11: court("square"),
  12: court("circle"),
  13: court("hexagon"),
  joker: over(
    solid("a"),
    cutout({ shape: "triangle", at: [0.5, 0.4], size: 0.5, colour: "b" }),
  ),
};
const index = box(
  {
    at: [0.03, 0.03],
    size: [0.12, 0.08],
    when: lookup("rank", { joker: false }, true),
  },
  text({ field: "index", font: "index", colour: suitColour }),
);
const INKS = {
  ink: "#141414",
  paper: "#f6f0e1",
  red: "#a8182a",
  gold: "#e3a92b",
  deep: "#1d2f5a",
};
const deckLook = () => ({
  palette: {
    colours: {
      vermilion: "#d23c2a",
      ochre: "#d9a227",
      teal: "#1f6f78",
      navy: "#1d2f5a",
      sage: "#9db39a",
      rose: "#e7a4a0",
      plum: "#5b2a4e",
    },
  },
  roles: accentRoles(3, INKS),
  userShapes: { spade: SPADE, heart: HEART },
  fonts: { index: font },
  patterns: {
    // pips across by rank, in the suit's shape and colour
    field: layers(
      ground("base"),
      repeat(
        {
          lattice: "square",
          across: lookup("rank", {
            1: 1,
            2: 1,
            3: 1,
            4: 2,
            5: 2,
            6: 2,
            7: 3,
            8: 3,
            9: 3,
            10: 4,
          }),
        },
        shape(suitShape, { size: 0.7, colour: suitColour }),
      ),
    ),
    // rings counted by rank, read as a number
    nest: layers(
      ground("base"),
      concentric(
        { from: 0.46, step: 0.033, count: param("rank") },
        shape(suitShape, { colour: cycleBy("copy", suitColour, "a") }),
      ),
    ),
    stripes: true,
    dots: true,
  },
  slots: { face: ["field", "nest"], ground: ["stripes", "dots"] },
  layouts: {
    face: {
      panel: over(
        solid("paper"),
        box(
          { at: [0.17, 0.12], size: [0.66, 0.76] },
          lookup("rank", faces, fill("face")),
        ),
        index,
      ),
      // one big pip in the suit's shape, or the joker's face
      big: over(
        solid("paper"),
        box(
          { at: [0.17, 0.12], size: [0.66, 0.76] },
          lookup(
            "rank",
            { joker: faces.joker },
            lookup("suit", {
              spade: cutout({ shape: "spade", size: 0.6, colour: "ink" }),
              heart: cutout({ shape: "heart", size: 0.6, colour: "red" }),
            }),
          ),
        ),
        index,
      ),
    },
  },
  sizes: { face: [300, 420] },
});
const deck = createGenerator(deckLook());
// a card whose design draws `alt` in face, with pattern `face` for its pips
const card = (id, params, alt = "panel", face = "field") => {
  const [composed] = deck
    .compose([{ id }])
    .collection.map((item) => item.design);
  return {
    id,
    text: { index: id.split("-")[1].toUpperCase() },
    params,
    design: {
      ...composed,
      patterns: { ...composed.patterns, face },
      layouts: { face: alt },
    },
  };
};
const regionPaths = (g) => g.regions.map((r) => r.path.join("/"));

test("lookup gives the entry whose key is the param's value as text, else otherwise; JSON gives the same node", () => {
  assert.deepEqual(lookup("suit", { spade: "ink" }), {
    value: "lookup",
    name: "suit",
    values: { spade: "ink" },
  });
  assert.deepEqual(lookup("rank", { joker: false }, true), {
    value: "lookup",
    name: "rank",
    values: { joker: false },
    otherwise: true,
  });
  // numbers and booleans match the key that is their text form; a key of 12 is the text "12"
  const look = (colour) => ({
    palette: deckLook().palette,
    roles: deckLook().roles,
    layouts: { tile: solid(colour) },
    sizes: { tile: [10, 10] },
  });
  const g = createGenerator(
    look(
      lookup("n", { 12: "red", true: "deep", 1.5: "gold", x: "paper" }, "ink"),
    ),
  );
  const item = {
    id: "t",
    design: g.compose([{ id: "t" }]).collection[0].design,
  };
  const fillOf = (params) =>
    /fill="(#[0-9a-f]+)"/.exec(g.draw({ ...item, params }, "tile").svg)[1];
  assert.equal(fillOf({ n: 12 }), "#a8182a");
  assert.equal(fillOf({ n: "12" }), "#a8182a");
  assert.equal(fillOf({ n: true }), "#1d2f5a");
  assert.equal(fillOf({ n: "true" }), "#1d2f5a");
  assert.equal(fillOf({ n: 1.5 }), "#e3a92b");
  assert.equal(fillOf({ n: "x" }), "#f6f0e1");
  // no matching key, or no param: otherwise
  assert.equal(fillOf({ n: 13 }), "#141414");
  assert.equal(fillOf({}), "#141414");
  // an entry may be a value node, resolved in its place
  const g2 = createGenerator(
    look(lookup("n", { a: param("c"), b: lookup("m", { y: "deep" }) })),
  );
  const fill2 = (params) =>
    /fill="(#[0-9a-f]+)"/.exec(g2.draw({ ...item, params }, "tile").svg)[1];
  assert.equal(fill2({ n: "a", c: "red" }), "#a8182a");
  assert.equal(fill2({ n: "b", m: "y" }), "#1d2f5a");
  // the same look written as JSON
  const json = createGenerator(
    JSON.parse(
      JSON.stringify(
        look({
          value: "lookup",
          name: "n",
          values: { 12: "red", true: "deep", 1.5: "gold", x: "paper" },
          otherwise: "ink",
        }),
      ),
    ),
  );
  for (const n of [12, true, "x", 99])
    assert.equal(
      json.draw({ ...item, params: { n } }, "tile").svg,
      g.draw({ ...item, params: { n } }, "tile").svg,
    );
  // a param that isn't a string, a number or a boolean is refused where it is looked up, naming it
  assert.throws(
    () => g.draw({ ...item, params: { n: [12] } }, "tile"),
    /param "n" is looked up, so it must be a string, a number or a boolean/,
  );
  assert.throws(
    () => g.draw({ ...item, params: { n: { a: 1 } } }, "tile"),
    /param "n"/,
  );
});

test("a lookup in place of a child draws exactly one entry; changing the rank changes the face, never the design", () => {
  const queen = card("spades-q", { suit: "spade", rank: 12 });
  const g = deck.geometry(queen, "face");
  const face = "layouts/face/panel/children/1/child";
  assert.ok(regionPaths(g).includes(`${face}/values/12`));
  assert.ok(!regionPaths(g).some((p) => /values\/(11|13|joker)/.test(p)));
  assert.ok(!regionPaths(g).includes(`${face}/otherwise`));
  // the king's face, with the queen's design
  const king = deck.geometry(queen, "face", { params: { rank: 13 } });
  assert.ok(regionPaths(king).includes(`${face}/values/13`));
  assert.equal(
    deck.draw(queen, "face", { params: { rank: 13 } }).svg,
    deck.draw({ ...queen, params: { suit: "spade", rank: 13 } }, "face").svg,
  );
  assert.notEqual(
    deck.draw(queen, "face", { params: { rank: 13 } }).svg,
    deck.draw(queen, "face").svg,
  );
  // rank 7 draws the pips, not a court face
  const seven = deck.geometry(queen, "face", { params: { rank: 7 } });
  assert.ok(regionPaths(seven).includes(`${face}/otherwise`));
  assert.ok(!regionPaths(seven).some((p) => p.includes("/values/")));
  // compose reads only id and design: the stored design stays as it is
  const collection = [queen];
  const recomposed = deck.compose([
    { ...queen, params: { suit: "spade", rank: 13 } },
  ]).collection;
  assert.deepEqual(recomposed[0].design, queen.design);
  assert.deepEqual(collection[0].design, queen.design);
});

test("lookups nest: an entry's lookup is reached only for that entry", () => {
  const ace = card("spades-a", { suit: "spade", rank: 1 }, "big");
  const big = "layouts/face/big/children/1/child";
  assert.ok(
    regionPaths(deck.geometry(ace, "face")).includes(
      `${big}/otherwise/values/spade`,
    ),
  );
  assert.ok(
    regionPaths(
      deck.geometry(ace, "face", { params: { suit: "heart" } }),
    ).includes(`${big}/otherwise/values/heart`),
  );
  // the joker reaches its own entry, and isn't asked for a suit
  const joker = { ...ace, id: "joker-1", params: { rank: "joker" } };
  assert.ok(
    regionPaths(deck.geometry(joker, "face")).includes(`${big}/values/joker`),
  );
  assert.deepEqual(deck.problems(joker), []);
  assert.doesNotThrow(() => deck.draw(joker, "face"));
  // a nested lookup in a value: true only for the queen of hearts
  const g = createGenerator({
    palette: deckLook().palette,
    roles: deckLook().roles,
    layouts: {
      tile: over(solid("ink"), {
        ...solid("red"),
        when: lookup("suit", {
          spade: false,
          heart: lookup("rank", { 12: true }, false),
        }),
      }),
    },
    sizes: { tile: [10, 10] },
  });
  const item = {
    id: "t",
    design: g.compose([{ id: "t" }]).collection[0].design,
  };
  const red = (params) =>
    g.draw({ ...item, params }, "tile").svg.includes("#a8182a");
  assert.equal(red({ suit: "heart", rank: 12 }), true);
  assert.equal(red({ suit: "heart", rank: 11 }), false);
  assert.equal(red({ suit: "spade", rank: 12 }), false);
  // spade never reads rank
  assert.deepEqual(g.problems({ ...item, params: { suit: "spade" } }), []);
});

test("lookups in patterns choose by the item's params", () => {
  const two = card("hearts-2", { suit: "heart", rank: 2 });
  const five = card("hearts-5", { suit: "heart", rank: 5 });
  const svg = (c, params) =>
    deck.draw({ ...c, design: two.design }, "face", { params, id: "card" }).svg;
  // 1 pip across for a two, 2 for a five: the drawings differ
  assert.notEqual(svg(two, {}), svg(five, {}));
  assert.equal(svg(two, { rank: 3 }), svg(two, { rank: 1 }));
  // the suit's colour reaches the pattern
  assert.ok(svg(two, {}).includes("#a8182a"));
  assert.notEqual(svg(two, { suit: "spade" }), svg(two, {}));
});

test("reads gives each param's lookup keys in values, in order, and closed when every read is a lookup without otherwise", () => {
  const { face } = deck.reads;
  assert.deepEqual(face.params.suit, {
    required: true,
    values: ["spade", "heart"],
    closed: true,
  });
  // rank: the face tables, the pips' table and the joker test; not closed, since nest reads it as a number
  assert.deepEqual(face.params.rank, {
    required: true,
    values: [
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
      "9",
      "10",
      "11",
      "12",
      "13",
      "joker",
    ],
  });
  assert.deepEqual(face.alternatives.big.params.suit, {
    required: true,
    values: ["spade", "heart"],
    closed: true,
  });
  const reads = (layout) =>
    createGenerator({
      palette: deckLook().palette,
      roles: deckLook().roles,
      layouts: { tile: layout },
    }).reads.tile.params;
  // whole numbers written plainly first, ascending; the rest in the order given, across lookups, each once
  assert.deepEqual(
    reads(
      over(
        solid(
          lookup("k", {
            b: "ink",
            10: "ink",
            "-1": "ink",
            2: "ink",
            "07": "ink",
            1.5: "ink",
          }),
        ),
        solid(lookup("k", { a: "ink", 1: "ink", b: "ink" })),
      ),
    ).k,
    {
      required: true,
      values: ["1", "2", "10", "b", "-1", "07", "1.5", "a"],
      closed: true,
    },
  );
  // otherwise: not required, not closed, and no default
  assert.deepEqual(reads(solid(lookup("k", { a: "red" }, "ink"))).k, {
    required: false,
    values: ["a"],
  });
  assert.deepEqual(
    reads(
      over(solid(param("k", "ink")), solid(lookup("k", { a: "red" }, "ink"))),
    ).k,
    { required: false, values: ["a"] },
  );
  // a param no lookup reads has no values; one also read by param isn't closed
  assert.deepEqual(reads(solid(param("k", "ink"))).k, {
    required: false,
    default: "ink",
  });
  assert.deepEqual(
    reads(over(solid(param("k")), solid(lookup("k", { a: "red" })))).k,
    { required: true, values: ["a"] },
  );
  // a lookup's entries are read: every entry and otherwise, for reads as a whole
  assert.deepEqual(
    Object.keys(
      reads(
        solid(lookup("k", { a: param("x") }, lookup("m", { b: param("y") }))),
      ),
    ),
    ["k", "x", "m", "y"],
  );
});

test("a value no key of a reached lookup matches is an unmatched problem, and draw throws for it, also with placeholders", () => {
  const ace = card("spades-a", { suit: "spade", rank: 14 });
  const unmatched = {
    item: "spades-a",
    layout: "face",
    alternative: "panel",
    kind: "params",
    field: "rank",
    value: 14,
    problem: "unmatched",
  };
  assert.deepEqual(deck.problems(ace), [unmatched]);
  for (const placeholders of [false, true])
    assert.throws(
      () => deck.draw(ace, "face", { placeholders }),
      (e) => {
        assert.match(
          e.message,
          /spades-a.*layout "face" \(alternative "panel"\) has no entry for params "rank" \(14\)/,
        );
        assert.deepEqual(e.problems, [unmatched]);
        return true;
      },
    );
  // missing and unmatched fields are one error
  assert.throws(
    () => deck.draw({ ...ace, text: {} }, "face"),
    (e) => {
      assert.match(
        e.message,
        /needs text "index"; has no entry for params "rank" \(14\)/,
      );
      assert.equal(e.problems.length, 2);
      return true;
    },
  );
  // the design draws nest, which counts rank as a number: nothing is unmatched
  const nest = card("spades-a", { suit: "spade", rank: 14 }, "panel", "nest");
  assert.deepEqual(deck.problems(nest), []);
  assert.doesNotThrow(() => deck.draw(nest, "face"));
  // a lookup with otherwise is never unmatched
  assert.deepEqual(
    deck.problems(
      card("spades-q", { suit: "spade", rank: 99 }, "panel", "nest"),
    ),
    [],
  );
});

test("a lookup's entry is chosen from params alone; under pick, every entry counts", () => {
  const g = (colour) =>
    createGenerator({
      palette: deckLook().palette,
      roles: deckLook().roles,
      layouts: { tile: solid(colour) },
      sizes: { tile: [10, 10] },
    });
  const chosen = g(lookup("suit", { spade: param("u"), heart: "red" }));
  const item = {
    id: "t",
    params: { suit: "heart" },
    design: chosen.compose([{ id: "t" }]).collection[0].design,
  };
  assert.deepEqual(chosen.problems(item), []);
  assert.deepEqual(
    chosen.problems({ ...item, params: { suit: "spade" } }).map((p) => p.field),
    ["u"],
  );
  const picked = g(
    pick(lookup("suit", { spade: param("u"), heart: "red" }), "base"),
  );
  assert.deepEqual(
    picked.problems(item).map((p) => [p.field, p.problem]),
    [["u", "missing"]],
  );
});

test("a draft reaches what its params choose: the joker's face and not the pips, without a suit", () => {
  const joker = {
    id: "joker-1",
    text: { index: "JOKER" },
    params: { rank: "joker" },
  };
  assert.deepEqual(deck.problems(joker), []);
  // a draft is checked in every alternative, with every pattern its slots allow
  const ace = {
    id: "spades-a",
    text: { index: "A" },
    params: { suit: "spade", rank: 14 },
  };
  assert.deepEqual(deck.problems(ace), [
    {
      item: "spades-a",
      layout: "face",
      kind: "params",
      field: "rank",
      value: 14,
      problem: "unmatched",
    },
  ]);
  // a draft with no params: rank is needed, and suit, which the index's colour reads
  assert.deepEqual(
    deck
      .problems({ id: "blank", text: { index: "?" } })
      .map((p) => [p.field, p.problem])
      .sort(),
    [
      ["rank", "missing"],
      ["suit", "missing"],
    ],
  );
  // reads stays per layout: suit is required there
  assert.equal(deck.reads.face.params.suit.required, true);
});

test("a draft's when that reads only params is resolved; one with a value drawn at random isn't", () => {
  const g = (when) =>
    createGenerator({
      palette: deckLook().palette,
      roles: deckLook().roles,
      fonts: { index: font },
      layouts: {
        tile: over(
          solid("base"),
          box({ at: [0, 0], size: [1, 1], when }, text({ field: "caption" })),
        ),
      },
    });
  const shown = g(param("photo", false));
  assert.deepEqual(shown.problems({ id: "a" }), []);
  assert.deepEqual(shown.problems({ id: "a", params: { photo: true } }), [
    {
      item: "a",
      layout: "tile",
      kind: "text",
      field: "caption",
      problem: "missing",
    },
  ]);
  assert.deepEqual(
    g(lookup("photo", { yes: true }, false)).problems({
      id: "a",
      params: { photo: "yes" },
    }),
    [
      {
        item: "a",
        layout: "tile",
        kind: "text",
        field: "caption",
        problem: "missing",
      },
    ],
  );
  // a when with a chance may be true for some design: what is inside it is needed
  assert.deepEqual(
    g(pick(true, false))
      .problems({ id: "a" })
      .map((p) => p.field),
    ["caption"],
  );
});

test("geometry gives the chosen child's regions, and throws for an unmatched lookup on a layout node, not in a pattern", () => {
  const ace = card("spades-a", { suit: "spade", rank: 14 });
  // the pips' table is in a pattern, which geometry doesn't read
  assert.doesNotThrow(() => deck.geometry(ace, "face"));
  const g = (layout) =>
    createGenerator({
      palette: deckLook().palette,
      roles: deckLook().roles,
      fonts: { index: font },
      layouts: { tile: layout },
      sizes: { tile: [100, 100] },
    });
  const item = (gen, params) => ({
    id: "t",
    text: { index: "A" },
    params,
    design: gen.compose([{ id: "t" }]).collection[0].design,
  });
  const child = g(over(solid("base"), lookup("suit", { spade: solid("ink") })));
  const childPaths = regionPaths(
    child.geometry(item(child, { suit: "spade" }), "tile"),
  );
  assert.deepEqual(childPaths, [
    "layouts/tile",
    "layouts/tile/children/0",
    "layouts/tile/children/1/values/spade",
  ]);
  const when = g(
    box(
      { at: [0, 0], size: [1, 1], when: lookup("suit", { spade: true }) },
      solid("ink"),
    ),
  );
  const option = g(text({ field: "index", font: "index", colour: suitColour }));
  for (const gen of [child, when, option])
    assert.throws(
      () => gen.geometry(item(gen, { suit: "club" }), "tile"),
      (e) => {
        assert.match(e.message, /has no entry for params "suit" \("club"\)/);
        assert.equal(e.problems[0].problem, "unmatched");
        return true;
      },
    );
  // a split part's child
  const part = g(
    split("x", [
      [0.5, solid("base")],
      ["*", lookup("suit", { spade: solid("ink") }, solid("a"))],
    ]),
  );
  assert.deepEqual(
    regionPaths(part.geometry(item(part, { suit: "heart" }), "tile")).at(-1),
    "layouts/tile/parts/1/1/otherwise",
  );
});

test("an 'auto' split part's need is the chosen entry's", () => {
  const g = createGenerator({
    palette: deckLook().palette,
    roles: deckLook().roles,
    fonts: { index: font },
    layouts: {
      tile: split("x", [
        [
          "auto",
          lookup(
            "rank",
            { joker: text({ field: "index", font: "index", size: 0.9 }) },
            text({ field: "index", font: "index", size: 0.3 }),
          ),
        ],
        ["*", solid("base")],
      ]),
    },
    sizes: { tile: [400, 100] },
  });
  const item = (rank) => ({
    id: "t",
    text: { index: "JOKER" },
    params: { rank },
    design: g.compose([{ id: "t" }]).collection[0].design,
  });
  const width = (rank) => g.geometry(item(rank), "tile").regions[1].box[2];
  assert.ok(width("joker") > 2 * width(1));
});

test("changes and changesSince list an item an unmatched value stops from drawing", () => {
  const ace = card("spades-a", { suit: "spade", rank: 14 });
  const queen = card("spades-q", { suit: "spade", rank: 12 });
  const next = createGenerator(deckLook());
  const listed = deck.changes([queen, ace], next).items;
  assert.equal(listed.length, 1);
  assert.equal(listed[0].id, "spades-a");
  assert.equal(listed[0].errors[0].layout, "face");
  assert.match(
    listed[0].errors[0].error,
    /has no entry for params "rank" \(14\)/,
  );
  assert.deepEqual(
    listed[0].problems.map((p) => p.problem),
    ["unmatched"],
  );
  const since = next.changesSince([queen, ace], deck).items;
  assert.equal(since.length, 1);
  assert.deepEqual(Object.keys(since[0]), [
    "id",
    "layouts",
    "errors",
    "unsized",
  ]);
  assert.match(
    since[0].errors[0].error,
    /has no entry for params "rank" \(14\)/,
  );
  // a changed table changes the drawings of the cards it reaches
  const look = deckLook();
  look.layouts.face.panel.children[1].child.values[12] = faces[13];
  assert.deepEqual(
    deck.changes([queen], createGenerator(look)).items.map((c) => c.layouts),
    [["face"]],
  );
});

test("createGenerator refuses a lookup where it can't stand, and a table key that marks a node", () => {
  const make = (layouts, patterns) =>
    createGenerator({
      palette: deckLook().palette,
      roles: deckLook().roles,
      fonts: { index: font },
      layouts,
      patterns,
    });
  const choice = lookup("suit", { spade: solid("ink") });
  assert.throws(
    () => make({ tile: choice }),
    /layouts\.tile: a layout can't be a lookup/,
  );
  assert.throws(
    () => make({ tile: { one: solid("ink"), two: choice } }),
    /layouts\.tile\.two: an alternative can't be a lookup/,
  );
  // a cutout's child can be a lookup, whose entries are layout nodes
  assert.throws(
    () =>
      make({
        tile: cutout(
          { shape: "circle" },
          lookup("suit", { spade: ground("a") }),
        ),
      }),
    /layouts\.tile\.child\.values\["spade"\]: "ground" is not a kind of layout node/,
  );
  for (const key of ["type", "value"])
    assert.throws(
      () => make({ tile: solid(lookup("suit", { [key]: "ink" })) }),
      new RegExp(`a lookup's table can't have the key "${key}"`),
    );
  assert.throws(
    () =>
      make({
        tile: box(
          { at: [0, 0], size: [1, 1] },
          lookup("suit", { type: solid("ink") }),
        ),
      }),
    /layouts\.tile\.child\.values: a lookup's table can't have the key "type"/,
  );
  assert.throws(
    () => make({ tile: solid(lookup("suit", ["ink"])) }),
    /a lookup's values must be an object/,
  );
  assert.throws(
    () => make({ tile: solid({ value: "lookup", values: { a: "ink" } }) }),
    /needs "name"/,
  );
  // an entry is checked as what it stands for
  assert.throws(
    () =>
      make({
        tile: box(
          { at: [0, 0], size: [1, 1] },
          lookup("suit", { spade: { type: "blob" } }),
        ),
      }),
    /layouts\.tile\.child\.values\["spade"\]: "blob" is not a kind of layout node/,
  );
  assert.throws(
    () => make({ tile: solid(lookup("suit", { spade: "nope" })) }),
    /layouts\.tile\.colour: "nope" is not a colour slot/,
  );
  // a lookup can stand for an entry of layers, but not for a pattern itself
  assert.throws(
    () =>
      make(
        { tile: fill("x") },
        {
          mine: layers(
            ground("base"),
            lookup("suit", { spade: { type: "blob" } }),
          ),
        },
      ),
    /patterns\.mine\.children\[1\]\.values\["spade"\]: "blob" is not a kind of pattern node/,
  );
  assert.throws(
    () =>
      make(
        { tile: fill("x") },
        { mine: lookup("suit", { spade: ground("a") }) },
      ),
    /patterns\.mine: a lookup can't stand for a pattern/,
  );
  // a lookup in a cutout's shape chooses between names, never nodes
  assert.throws(
    () =>
      make({ tile: cutout({ shape: lookup("suit", { spade: ground("a") }) }) }),
    /layouts\.tile\.shape: cutout's shape must be a shape's name/,
  );
  // in an 'auto' part, each entry and otherwise must reach a text node
  assert.throws(
    () =>
      make({
        tile: split("x", [
          [
            "auto",
            lookup("rank", { joker: text({ field: "index" }) }, solid("ink")),
          ],
          ["*", solid("base")],
        ]),
      }),
    /layouts\.tile\.parts\[0\]\[1\]\.otherwise: an 'auto' part takes the length of its text, and this entry of its lookup holds no text node/,
  );
});

test("a look without a lookup gives the reads it gave before, and a draft still reads inside a when drawn at random", () => {
  const g = createGenerator({
    palette: deckLook().palette,
    roles: deckLook().roles,
    fonts: { index: font },
    layouts: {
      tile: over(
        solid(param("bg", "base")),
        box(
          { at: [0, 0], size: [1, 1], when: pick(true, false) },
          text({ field: "a" }),
        ),
        text({ field: "b", optional: true }),
      ),
    },
  });
  assert.deepEqual(g.reads.tile.params, {
    bg: { required: false, default: "base" },
  });
  assert.deepEqual(
    g.problems({ id: "x" }).map((p) => p.field),
    ["a"],
  );
});
