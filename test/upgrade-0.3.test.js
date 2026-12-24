// The Designs guide's "From 0.3 to 0.4" and the CLI guide's, followed on the example looks and collections of moquette
// 0.3.0 (test/fixtures/examples-0.3, as v0.3.0's examples/ holds them; their fonts are examples/fonts, unchanged since),
// against moquette 0.3.0 installed under an alias (moquette-0.3).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createGenerator as previousVersion } from "moquette-0.3";
import {
  cutout,
  createGenerator,
  fill,
  ground,
  loadFont,
  param,
  parseCollection,
  ref,
} from "../src/index.js";
import { listed as result } from "./listed.js";
import { movedLook } from "./look-roles.js";

// the CLI runs in Node
const skip = !!(globalThis.Bun || globalThis.Deno);

const path = (p) => fileURLToPath(new URL(p, import.meta.url));
const read = (p) => readFileSync(path(p), "utf8");
const DESIGNS = read("../docs/guide/designs.md"),
  CLI = read("../docs/guide/cli.md");

/** a 0.3.0 example look, as JSON */
const lookJson = (name) =>
  JSON.parse(read(`./fixtures/examples-0.3/${name}.json`));
const FONTS = new Map();
/** a look with its fonts loaded */
const withFonts = (look) => {
  if (!look.fonts) return look;
  const fonts = {};
  for (const [k, f] of Object.entries(look.fonts)) {
    const key = JSON.stringify(f);
    if (!FONTS.has(key))
      FONTS.set(
        key,
        loadFont(
          readFileSync(
            path(`../examples/${typeof f === "string" ? f : f.path}`),
          ),
          typeof f === "string" ? {} : { variation: f.variation },
        ),
      );
    fonts[k] = FONTS.get(key);
  }
  return { ...look, fonts };
};
const collectionOf = (name) =>
  parseCollection(read(`./fixtures/examples-0.3/${name}.collection.json`));

/** every node of a look's layouts */
function* nodes(x) {
  if (!x || typeof x !== "object") return;
  if (!Array.isArray(x)) yield x;
  for (const v of Object.values(x)) yield* nodes(v);
}
// an item's problems, without a stored colour that doesn't stand as far off another as its role now needs
const fieldProblems = (gen, item) =>
  gen.problems(item).filter((p) => p.kind !== "colour");
const problemsOf = (look, items) => {
  const gen = createGenerator(withFonts(movedLook(look)));
  return items.filter((i) => i.design).flatMap((i) => fieldProblems(gen, i));
};
const fieldsOf = (problems, kind, problem) => [
  ...new Set(
    problems
      .filter((p) => p.kind === kind && p.problem === problem)
      .map((p) => p.field),
  ),
];
/**
 * the guide's edits, in a copy of the look: its roles, and those for the text and images in `problems`; `images: false`
 * leaves `content` out
 */
function edited(look, problems, { images = true } = {}) {
  const out = structuredClone(movedLook(look)),
    text = fieldsOf(problems, "text", "missing"),
    content = fieldsOf(problems, "content", "unread");
  for (const node of nodes(out.layouts)) {
    if (node.type === "text" && text.includes(node.field)) node.optional = true;
    if (images && node.type === "cutout" && content.includes(node.child?.slot))
      node.content = node.child.slot;
  }
  return out;
}

test("0.3.0's records, books, indigo and geometric looks need only their roles", () => {
  for (const name of ["records", "books", "indigo", "geometric"]) {
    const look = withFonts(lookJson(name)),
      previous = previousVersion(look);
    // indigo and geometric have no collection: items with the designs 0.3 gives them
    const items = ["records", "books"].includes(name)
      ? collectionOf(name)
      : previous.compose(["a", "b", "c", "d"].map((id) => ({ id }))).collection;
    const gen = createGenerator(withFonts(movedLook(lookJson(name))));
    assert.deepEqual(problemsOf(lookJson(name), items), [], name);
    assert.deepEqual(gen.changesSince(items, previous), result(), name);
  }
});

// each look the procedure edits: the fields its items miss and the images its cutouts don't name
const EDITED = {
  concerts: { text: ["name1", "w4c", "w4t", "duo2"], content: ["photo"] },
  socials: { text: ["initial"], content: ["photo"] },
};

// Each look drawn the same with the guide's edits, and listed without them, in several tests so that none takes long.
for (const [name, found] of Object.entries(EDITED)) {
  const json = lookJson(name),
    items = collectionOf(name);
  // what several tests use, made by the first that needs it
  const made = {};
  const once = (key, make) => () => {
    made[key] ??= make();
    return made[key];
  };
  const previousOf = once("previous", () => previousVersion(withFonts(json))),
    problemsFound = once("problems", () => problemsOf(json, items)),
    // both edits
    lookOf = once("look", () => withFonts(edited(json, problemsFound()))),
    genOf = once("gen", () => createGenerator(lookOf())),
    // without the content edit, and what it lists
    noImagesOf = once("noImages", () =>
      createGenerator(
        withFonts(edited(json, problemsFound(), { images: false })),
      ),
    ),
    lostOf = once("lost", () => noImagesOf().changesSince(items, previousOf()));

  test(`0.3.0's ${name}: the fields its items miss, and the images its cutouts don't name`, () => {
    const problems = problemsFound();
    assert.deepEqual(fieldsOf(problems, "text", "missing"), found.text);
    assert.deepEqual(fieldsOf(problems, "content", "unread"), found.content);
    assert.deepEqual(fieldsOf(problems, "params", "missing"), []);
  });

  test(`0.3.0's ${name} with roles alone: this version draws no item in full`, () => {
    const unedited = createGenerator(withFonts(movedLook(json)));
    assert.deepEqual(
      unedited
        .changesSince(items, previousOf())
        .items.map(({ id, errors }) => [
          id,
          errors.length > 0 &&
            errors.every(({ error }) =>
              /^this version can't draw it in .* needs text /.test(error),
            ),
        ]),
      items.map((item) => [item.id, true]),
    );
  });

  test(`0.3.0's ${name} without the content edit: each item with an image is listed, with no error`, () => {
    const lost = lostOf();
    assert.deepEqual(
      lost.items.map((c) => c.id),
      items.filter((item) => item.content?.photo).map((item) => item.id),
    );
    assert.ok(lost.items.every((c) => c.layouts.length && !c.errors.length));
  });

  test(`0.3.0's ${name} with the guide's edits: no item is listed`, () => {
    assert.deepEqual(genOf().changesSince(items, previousOf()), result());
  });

  test(`0.3.0's ${name} with the guide's edits: every drawing is the same, default ids included`, () => {
    const look = lookOf(),
      gen = genOf(),
      previous = previousOf();
    for (const item of items)
      for (const layout of Object.keys(look.layouts))
        assert.equal(
          gen.draw(item, layout).svg,
          previous.draw(item, layout).svg,
          `${item.id} ${layout}`,
        );

    // 0.3 refuses the edited look, so previous is made from the look as it was
    assert.throws(() => previousVersion(look), {
      message: /^the look has "roles"/,
    });
  });

  // images given only in draw's options: seen when they are laid on the items, and not otherwise
  const optionItems = () => {
    const photos = Object.fromEntries(
      items.map((item) => [item.id, item.content?.photo]),
    );
    const bare = items.map(({ content, ...item }) => item);
    const laid = bare.map((item) =>
      photos[item.id]
        ? { ...item, content: { ...item.content, photo: photos[item.id] } }
        : item,
    );
    return { bare, laid };
  };
  test(`0.3.0's ${name}: images given only in draw's options aren't seen`, () => {
    const { bare } = optionItems();
    assert.deepEqual(noImagesOf().changesSince(bare, previousOf()), result());
  });
  test(`0.3.0's ${name} without the content edit: images laid on the items are seen`, () => {
    const { laid } = optionItems();
    assert.deepEqual(noImagesOf().changesSince(laid, previousOf()), lostOf());
  });
  test(`0.3.0's ${name} with the guide's edits: images laid on the items are drawn the same`, () => {
    const { laid } = optionItems();
    assert.deepEqual(genOf().changesSince(laid, previousOf()), result());
  });

  test(`0.3.0's ${name}: a path beside the collection is refused without images, and written as 0.3 wrote it by images that returns it`, () => {
    const gen = genOf(),
      previous = previousOf();
    const [first] = items,
      beside = { ...first, content: { photo: "photos/wall.jpg" } },
      layout = lostOf().items[0].layouts[0];
    assert.deepEqual(gen.changesSince([beside], previous), result());
    assert.throws(() => gen.draw(beside, layout), /give draw's images/);
    assert.equal(
      gen.draw(beside, layout, { images: (p) => p }).svg,
      previous.draw(beside, layout).svg,
    );
    const outside = { ...first, content: { photo: "../wall.jpg" } };
    assert.throws(() => gen.draw(outside, layout), /has a "\.\." segment/);
    assert.throws(
      () => parseCollection(JSON.stringify([outside])),
      /has a "\.\." segment/,
    );
  });
}

// a small look without text, for the differences the examples don't have
const small = (rest) => ({
  palette: {
    colours: {
      navy: "#112233",
      cream: "#ffeedd",
      rust: "#cc4422",
      green: "#22aa66",
      violet: "#8866dd",
      yellow: "#f0d020",
    },
  },
  sizes: { tile: [200, 200] },
  ...rest,
});
const since = (before, after = before) => {
  const previous = previousVersion(small(before));
  const items = previous.compose([{ id: "a" }, { id: "b" }]).collection;
  const gen = createGenerator(small(after));
  return {
    list: gen.changesSince(items, previous),
    problems: items.flatMap((item) => fieldProblems(gen, item)),
  };
};

test("a param 0.3 didn't use is missing until it has an otherwise", () => {
  const layouts = (p) => ({
    tile: cutout({ shape: "circle", colour: p }, fill("primary")),
  });
  // a cutout's colour is used only without a child, so 0.3 draws it without the param
  const before = { layouts: layouts(param("shade")) };
  const { list, problems } = since(before);
  assert.ok(
    list.items.every((c) =>
      /^this version .* needs params "shade"/.test(c.errors[0].error),
    ),
  );
  assert.equal(list.items.length, 2);
  assert.deepEqual(
    problems.map((p) => [p.kind, p.field, p.problem]),
    [
      ["params", "shade", "missing"],
      ["params", "shade", "missing"],
    ],
  );
  assert.deepEqual(since(before, { layouts: layouts(param("shade", "a")) }), {
    list: result(),
    problems: [],
  });
});

test("a ref 0.3 stopped for the refs around it draws the same as its else", () => {
  const look = (inner) => ({
    patterns: {
      outer: ref("middle", { depth: 1 }),
      middle: { pattern: inner, choice: false },
      inner: { pattern: ground("b"), choice: false },
    },
    layouts: { tile: fill("primary") },
  });
  const before = look(ref("inner", { depth: 1, else: ground("a") }));
  assert.deepEqual(
    since(before).list,
    result([
      { id: "a", layouts: ["tile"] },
      { id: "b", layouts: ["tile"] },
    ]),
  );
  assert.deepEqual(since(before, look(ground("a"))).list, result());
});

test("an image one cutout names is not unread, and the cutout that doesn't is listed", () => {
  const layouts = (second) => ({
    tile: cutout({ shape: "circle" }, fill("primary")),
    badge: cutout({ shape: "square", ...second }, fill("primary")),
  });
  const sizes = { tile: [200, 200], badge: [100, 100] };
  const previous = previousVersion(small({ sizes, layouts: layouts({}) }));
  const [item] = previous.compose([{ id: "a" }]).collection;
  const items = [{ ...item, content: { primary: "/a.jpg" } }];
  const gen = createGenerator(
    small({ sizes, layouts: layouts({ content: "primary" }) }),
  );
  assert.deepEqual(fieldProblems(gen, items[0]), []);
  assert.deepEqual(
    gen.changesSince(items, previous),
    result([{ id: "a", layouts: ["tile"] }]),
  );
});

test("the CLI guide's upgrade from 0.3, on 0.3.0's socials", { skip }, (t) => {
  const dir = mkdtempSync(join(tmpdir(), "moquette-upgrade-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const fixture = (p) => path(`./fixtures/examples-0.3/${p}`);
  cpSync(fixture("socials.json"), join(dir, "socials-0.3.json"));
  cpSync(fixture("socials.json"), join(dir, "socials.json"));
  cpSync(fixture("socials.collection.json"), join(dir, "items.json"));
  cpSync(path("../examples/fonts"), join(dir, "fonts"), { recursive: true });
  mkdirSync(join(dir, "node_modules"));
  symlinkSync(
    path("../node_modules/moquette-0.3"),
    join(dir, "node_modules/moquette-0.3"),
    "junction",
  );
  const moquette = (...args) => {
    const r = spawnSync(
      process.execPath,
      [path("../bin/moquette.js"), ...args],
      { cwd: dir, encoding: "utf8" },
    );
    return { code: r.status, out: r.stdout, err: r.stderr };
  };
  const compare = (from) =>
    moquette(
      "changes",
      "socials.json",
      "--items",
      "items.json",
      "--since",
      from,
    );

  // without roles the config is refused, with the roles to write
  const { err } = moquette(
    "changes",
    "socials.json",
    "socials.json",
    "--items",
    "items.json",
  );
  assert.match(
    err,
    /^moquette changes: the look has rules, .*\n[\s\S]*^roles: \{/m,
  );
  const json = lookJson("socials");
  writeFileSync(join(dir, "socials.json"), JSON.stringify(movedLook(json)));

  // the problems, as the guide shows them
  const listed = moquette(
    "changes",
    "socials.json",
    "socials.json",
    "--items",
    "items.json",
  );
  assert.equal(listed.code, 0, listed.err);
  const shown = [
    "a-night-shift-with-the-route-setters",
    '  missing: text.initial in "mark"',
    "  unread: content.photo",
  ];
  assert.deepEqual(listed.out.split("\n").slice(0, 3), shown);
  for (const line of shown) assert.ok(CLI.includes(`# ${line}\n`), line);

  const problems = problemsOf(json, collectionOf("socials"));
  writeFileSync(
    join(dir, "socials.json"),
    JSON.stringify(edited(json, problems)),
  );
  const refused = compare("moquette-0.3");
  assert.equal(refused.code, 1);
  assert.match(refused.err, /the previous version: the look has "roles"/);

  // the guide's module, as written there
  const module = /`previous\.mjs`[\s\S]*?```js\n([\s\S]*?)```/.exec(
    CLI.split("### From 0.3 to 0.4\n")[1],
  )[1];
  writeFileSync(join(dir, "previous.mjs"), module);
  const same = compare("./previous.mjs");
  assert.equal(same.code, 0, same.err);
  assert.equal(same.out, "no item draws differently\n");

  // it compares: without the content edit, the items with a photo are listed
  writeFileSync(
    join(dir, "socials.json"),
    JSON.stringify(edited(json, problems, { images: false })),
  );
  const lost = compare("./previous.mjs");
  assert.match(
    lost.out,
    /^a-night-shift-with-the-route-setters {2}card, square, story, banner\n/,
  );
});

test("the Designs guide shows what the procedure gives for 0.3.0's socials", () => {
  const json = lookJson("socials"),
    items = collectionOf("socials");
  const problems = problemsOf(json, items);
  const inline = (o) =>
    `{ ${Object.entries(o)
      .map(
        ([k, v]) =>
          `${k}: ${Array.isArray(v) ? `[${v.map((x) => `'${x}'`).join(", ")}]` : `'${v}'`}`,
      )
      .join(", ")} }`;
  for (const p of problems.slice(0, 2))
    assert.ok(DESIGNS.includes(inline(p)), inline(p));
  const [lost] = createGenerator(
    withFonts(edited(json, problems, { images: false })),
  ).changesSince(items, previousVersion(withFonts(json))).items;
  assert.ok(DESIGNS.includes(inline(lost)), inline(lost));
});
