import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  loadFont,
  lookup,
  param,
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
} from "../src/index.js";
import { rng } from "../src/random.js";
import { listed as result } from "./listed.js";
import { accentRoles } from "./look-roles.js";

// A cutout with `content` and a child shows the image, or the child when the item has none: what the child reads is
// required only when it is drawn
const font = loadFont(
  readFileSync(
    new URL("../examples/fonts/ArchivoBlack-Regular.ttf", import.meta.url),
  ),
);
const look = (layouts) => ({
  palette: {
    colours: {
      cream: "#f4f1ea",
      navy: "#1d2a6b",
      red: "#d7261e",
      yellow: "#f5c518",
      teal: "#0fa3a3",
      black: "#161616",
    },
  },
  roles: accentRoles(3, { ink: "#161616" }),
  fonts: { display: font },
  patterns: {
    sized: layers(
      ground("base"),
      shape("circle", { colour: "a", size: param("dot") }),
    ),
  },
  slots: { band: ["sized"] },
  layouts,
  sizes: Object.fromEntries(
    Object.keys(layouts).map((name) => [name, [300, 300]]),
  ),
});
const PNG = "data:image/png;base64,iVBORw0KGgo=";
const framed = (child, opts = {}) =>
  cutout({ shape: "square", content: "cover", ...opts }, child);
const title = text({ field: "title" });
const layouts = {
  title: framed(title),
  tone: framed(solid(param("tone"))),
  chosen: framed(lookup("kind", { word: title, plain: solid("a") })),
  within: framed(box({}, lookup("kind", { word: title }))),
  pattern: framed(fill("band")),
  hidden: framed({ ...title, when: param("show") }),
  // an image inside the child, itself with a child; and one without
  nested: framed(
    over(
      cutout({ shape: "circle", content: "badge" }, title),
      cutout({ shape: "circle", content: "logo", size: 0.2 }),
    ),
  ),
};
// each layout's problems for an item without fields, as [kind, field]
const NEEDS = {
  title: [["text", "title"]],
  tone: [["params", "tone"]],
  chosen: [["params", "kind"]],
  within: [["params", "kind"]],
  pattern: [["params", "dot"]],
  hidden: [["params", "show"]],
  nested: [
    ["text", "title"],
    ["content", "logo"],
  ],
};
const gen = createGenerator(look(layouts));
const [{ design }] = gen.compose([{ id: "x" }]).collection;
const needs = (problems, name) =>
  problems
    .filter((p) => p.problem !== "unread" && (!name || p.layout === name))
    .map((p) => [p.kind, p.field]);
const names = Object.keys(layouts);
// a design, a draft and a design of layout choices only
const STATES = { design, draft: null, choices: { seed: design.seed } };

test("an item that gives a cutout's image needs nothing its child reads", () => {
  for (const [state, d] of Object.entries(STATES)) {
    const bare = { id: "x", design: d },
      shown = { ...bare, content: { cover: PNG } };
    assert.deepEqual(gen.problems(shown), [], state);
    for (const name of names)
      assert.deepEqual(
        needs(gen.problems(bare), name),
        NEEDS[name],
        `${state}, ${name}`,
      );
    // an image given as "" is missing
    assert.deepEqual(
      gen.problems({ ...bare, content: { cover: "" } }),
      gen.problems(bare),
    );
  }
  const shown = { id: "x", design, content: { cover: PNG } };
  for (const name of names) {
    const { svg } = gen.draw(shown, name, { id: "i" });
    assert.match(svg, /<image /);
    const placed = gen.draw(shown, name, { id: "i", placeholders: true });
    assert.deepEqual([placed.svg, placed.problems], [svg, []]);
    assert.deepEqual(gen.geometry(shown, name).problems, []);
    assert.throws(
      () => gen.draw({ id: "x", design }, name),
      (e) => {
        assert.deepEqual(needs(e.problems), NEEDS[name]);
        return true;
      },
    );
  }
});

test("options that give or hide the image decide whether the child is needed", () => {
  const bare = { id: "x", design },
    shown = { ...bare, content: { cover: PNG } };
  const give = { content: { cover: PNG } },
    hide = { content: { cover: null } };
  for (const name of names) {
    const params = NEEDS[name].some(([kind]) => kind === "params");
    assert.doesNotThrow(() => gen.draw(bare, name, give));
    assert.deepEqual(gen.geometry(bare, name, give).problems, []);
    const refused = (e) => {
      assert.deepEqual(needs(e.problems), NEEDS[name]);
      return true;
    };
    assert.throws(() => gen.draw(shown, name, hide), refused);
    // with placeholders, and in geometry, only a param is refused
    const placed = () =>
      gen.draw(shown, name, { ...hide, placeholders: true }).problems;
    const geometry = () => gen.geometry(shown, name, hide).problems;
    if (params) assert.throws(placed, refused);
    else assert.deepEqual(needs(placed()), NEEDS[name]);
    // geometry reads no pattern
    if (name === "pattern") assert.deepEqual(geometry(), []);
    else if (params) assert.throws(geometry, refused);
    else assert.deepEqual(needs(geometry()), NEEDS[name]);
  }
});

test("a param no entry of a child's lookup matches is a problem only when the child is drawn", () => {
  const item = { id: "x", design, params: { kind: "other" } },
    shown = { ...item, content: { cover: PNG } };
  for (const d of Object.values(STATES)) {
    assert.deepEqual(gen.problems({ ...shown, design: d }), []);
    assert.deepEqual(
      gen
        .problems({ ...item, design: d })
        .filter((p) => p.problem === "unmatched")
        .map((p) => [p.layout, p.field, p.value]),
      [
        ["chosen", "kind", "other"],
        ["within", "kind", "other"],
      ],
    );
  }
  for (const name of ["chosen", "within"]) {
    assert.match(gen.draw(shown, name).svg, /<image /);
    assert.throws(() => gen.draw(item, name), /has no entry for params "kind"/);
    assert.throws(
      () => gen.geometry(item, name),
      /has no entry for params "kind"/,
    );
  }
  // a value a lookup refuses isn't looked up either
  assert.doesNotThrow(() =>
    gen.draw({ ...shown, params: { kind: [1] } }, "chosen"),
  );
});

test("geometry gives the region of a child a lookup chooses behind an image, and none when it chooses none", () => {
  const paths = (params) =>
    gen
      .geometry({ id: "x", design, content: { cover: PNG }, params }, "chosen")
      .regions.map((r) => r.path.slice(2).join("/"));
  assert.deepEqual(paths({ kind: "word" }), ["", "child/values/word"]);
  assert.deepEqual(paths({ kind: "other" }), [""]);
  assert.deepEqual(paths({}), [""]);
});

test("in nested cutouts, each image given ends what its own child needs", () => {
  const nested = (content) =>
    needs(gen.problems({ id: "x", design, content }), "nested");
  assert.deepEqual(nested({ badge: PNG }), [["content", "logo"]]);
  assert.deepEqual(nested({ logo: PNG }), [["text", "title"]]);
  assert.deepEqual(nested({ badge: PNG, logo: PNG }), []);
  assert.deepEqual(nested({ cover: PNG }), []);
});

test("a field a cutout's child reads stays required where it is read elsewhere", () => {
  const both = createGenerator(
    look({
      card: split("y", [
        [0.5, framed(over(title, solid(param("tone"))))],
        ["*", over(solid(param("tone")), title)],
      ]),
    }),
  );
  const item = { id: "x", design, content: { cover: PNG } };
  for (const d of Object.values(STATES))
    assert.deepEqual(needs(both.problems({ ...item, design: d })), [
      ["text", "title"],
      ["params", "tone"],
    ]);
  assert.throws(
    () => both.draw(item, "card"),
    /needs text "title".*params "tone"/,
  );
});

test("reads lists what a cutout's child reads, required, and such a field is never unread", () => {
  assert.deepEqual(gen.reads.title.text, { title: { required: true } });
  assert.deepEqual(gen.reads.title.content, { cover: { required: false } });
  assert.deepEqual(gen.reads.tone.params, { tone: { required: true } });
  assert.deepEqual(gen.reads.pattern.params, { dot: { required: true } });
  assert.deepEqual(gen.reads.nested.content, {
    cover: { required: false },
    badge: { required: false },
    logo: { required: true },
  });
  const full = {
    id: "x",
    design,
    text: { title: "T" },
    content: { cover: PNG, badge: PNG, logo: PNG },
    params: { tone: "a", kind: "word", dot: 0.5, show: true },
  };
  assert.deepEqual(gen.problems(full), []);
});

test("changes lists no problem for a field only an undrawn child reads", () => {
  const before = createGenerator(look({ title: framed(solid("a")) })),
    after = createGenerator(look({ title: framed(title) }));
  const item = { id: "x", design };
  assert.deepEqual(
    before.changes([{ ...item, content: { cover: PNG } }], after),
    result(),
  );
  const [change] = before.changes([item], after).items;
  assert.deepEqual(needs(change.problems), [["text", "title"]]);
});

// random looks: what each layout needs is worked out here from the nodes alone, and compared with problems, draw and
// geometry
const FIELDS = ["one", "two"],
  IMAGES = ["cover", "badge"];
const randomNode = (r, depth) => {
  const of = (list) => list[Math.floor(r() * list.length)];
  const inner = () => randomNode(r, depth - 1);
  const leaf = [
    () => text({ field: of(FIELDS), optional: r() < 0.2 }),
    () => solid(r() < 0.5 ? param("tone") : param("tone", "a")),
    () => fill("band"),
    () => cutout({ shape: "circle", content: of(IMAGES) }),
  ];
  const holder = [
    () => cutout({ shape: "square", content: of(IMAGES) }, inner()),
    () => cutout({ shape: "square", content: of(IMAGES) }, inner()),
    () => cutout({ shape: "hexagon" }, inner()),
    () => over(inner(), inner()),
    () => ({ ...box({}, inner()), when: param("show", true) }),
    () =>
      r() < 0.5
        ? box({}, lookup("kind", { x: inner(), y: inner() }))
        : cutout(
            { shape: "square", content: of(IMAGES) },
            lookup("kind", { x: inner(), y: inner() }),
          ),
  ];
  return of(depth > 0 ? holder : leaf)();
};
const expected = (node, item, out = new Set()) => {
  const { text: words, content, params } = item;
  const need = (kind, field, given) => {
    if (!given) out.add(`${kind} ${field} missing`);
  };
  if (node.value === "lookup") {
    if (params.kind === undefined) need("params", "kind", false);
    else if (Object.hasOwn(node.values, params.kind))
      expected(node.values[params.kind], item, out);
    else out.add("params kind unmatched");
    return out;
  }
  if (node.when && params.show === false) return out;
  if (node.type === "text" && !node.optional)
    need("text", node.field, words[node.field]);
  if (node.type === "solid" && node.colour.otherwise === undefined)
    need("params", "tone", params.tone);
  if (node.type === "fill") need("params", "dot", params.dot);
  const image = node.type === "cutout" && content[node.content];
  if (node.type === "cutout" && node.content && !node.child)
    need("content", node.content, image);
  if (node.child && !image) expected(node.child, item, out);
  for (const c of node.children ?? []) expected(c, item, out);
  return out;
};
const listed = (problems) =>
  problems.map((p) => `${p.kind} ${p.field} ${p.problem}`).sort();

test("problems, draw and geometry agree over random looks with cutouts in cutouts", () => {
  const r = rng(7);
  const maybe = (value) => (r() < 0.6 ? value : undefined);
  const given = (o) =>
    Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
  let clear = 0,
    refused = 0;
  for (let i = 0; i < 60; i++) {
    const root = randomNode(r, 1 + (i % 4));
    const g = createGenerator(look({ card: root }));
    const [{ design: d }] = g.compose([{ id: "x" }]).collection;
    for (let k = 0; k < 8; k++) {
      const item = {
        id: "x",
        text: given({ one: maybe("One"), two: maybe("Two") }),
        content: given({ cover: maybe(PNG), badge: maybe(PNG) }),
        params: given({
          tone: maybe("b"),
          dot: maybe(0.5),
          show: maybe(r() < 0.8),
          kind: maybe(["x", "y", "z"][Math.floor(r() * 3)]),
        }),
      };
      const at = JSON.stringify({ root, item });
      const want = [...expected(root, item)].sort();
      for (const state of [d, null, { seed: d.seed }])
        assert.deepEqual(
          listed(
            g
              .problems({ ...item, design: state })
              .filter((p) => p.problem !== "unread"),
          ),
          want,
          at,
        );
      const params = want.filter((p) => p.startsWith("params"));
      const attempt = (f) => {
        try {
          return { problems: listed(f().problems) };
        } catch (e) {
          assert.ok(e.problems, `${e.message} ${at}`);
          return { thrown: listed(e.problems) };
        }
      };
      const stored = { ...item, design: d };
      assert.deepEqual(
        attempt(() => g.draw(stored, "card")),
        want.length ? { thrown: want } : { problems: [] },
        at,
      );
      assert.deepEqual(
        attempt(() => g.draw(stored, "card", { placeholders: true })),
        params.length ? { thrown: want } : { problems: want },
        at,
      );
      // geometry reads no pattern, so it doesn't need dot
      const placed = want.filter((p) => p !== "params dot missing");
      assert.deepEqual(
        attempt(() => g.geometry(stored, "card")),
        placed.some((p) => p.startsWith("params"))
          ? { thrown: placed }
          : { problems: placed },
        at,
      );
      if (want.length) refused++;
      else clear++;
    }
  }
  // both outcomes are covered
  assert.ok(clear > 50 && refused > 50, `${clear} clear, ${refused} refused`);
});
