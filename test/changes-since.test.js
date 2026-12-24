// The version a look's designs were approved under: the `moquette` field, createGenerator's refusal and `upgrading`, the
// `version` export, and changesSince, against moquette 0.3.0 installed under an alias (moquette-0.3) and against
// generators from this copy.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createGenerator as previousVersion } from "moquette-0.3";
import { createGenerator, loadFont, version } from "../src/index.js";
import { versionMismatch } from "../src/version.js";
import { listed as result } from "./listed.js";
import { formerLook } from "./look-roles.js";

const examples = (p) => new URL(`../examples/${p}`, import.meta.url);
// the records look without its picture layout, whose cutout names its image with `content`, which moquette 0.3 can't read
const records = JSON.parse(readFileSync(examples("records.json"), "utf8"));
delete records.layouts.picture;
delete records.sizes.picture;
for (const [k, f] of Object.entries(records.fonts))
  records.fonts[k] = loadFont(readFileSync(examples(f)));
const collection = JSON.parse(
  readFileSync(examples("records.collection.json"), "utf8"),
);
// the look with a changed pattern: rainbow's rings step from .12 to .18 in place of .1 to .18
const changedRainbow = () => {
  const look = { ...records, patterns: structuredClone(records.patterns) };
  look.patterns.rainbow.children[1].step.of.min = 0.12;
  return look;
};
const majorMinor = version.split(".").slice(0, 2).join(".");
const [major, minor] = majorMinor.split(".").map(Number);

test("version is the installed version, as package.json gives it", () => {
  const pkg = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  assert.equal(version, pkg.version);
  assert.match(version, /^\d+\.\d+\.\d+$/);
});

test("before 1.0, a look from another minor version is refused, older or newer", () => {
  assert.equal(versionMismatch("0.4", "0.4.0"), null);
  assert.equal(versionMismatch("0.4", "0.4.7"), null);
  assert.equal(
    versionMismatch("0.3", "0.4.0"),
    `the look's designs were approved under moquette 0.3; this is 0.4: list the items that draw differently with changesSince, using createGenerator(look, { upgrading: true }), then set the look's moquette to "0.4"`,
  );
  assert.match(
    versionMismatch("0.5", "0.4.2"),
    /^the look's designs were approved under moquette 0\.5; this is 0\.4:/,
  );
  assert.match(
    versionMismatch("1.0", "0.4.0"),
    /under moquette 1\.0; this is 0\.4/,
  );
});

test("from 1.0, a look from another major version is refused, older or newer", () => {
  assert.equal(versionMismatch("1.0", "1.3.2"), null);
  assert.equal(versionMismatch("1.5", "1.3.2"), null);
  assert.match(
    versionMismatch("1.3", "2.0.0"),
    /under moquette 1\.3; this is 2\.0/,
  );
  assert.match(
    versionMismatch("3.0", "2.1.0"),
    /under moquette 3\.0; this is 2\.1/,
  );
  assert.match(
    versionMismatch("0.9", "1.0.0"),
    /under moquette 0\.9; this is 1\.0/,
  );
});

test("a look's moquette must be major.minor", () => {
  for (const bad of ["0.4.0", "v0.4", "0", "04.1", "", 0.4, null])
    assert.throws(() => versionMismatch(bad, "0.4.0"), {
      message: `the look's moquette must be the major.minor version its designs were approved under, such as "0.4"; it is ${JSON.stringify(bad)}`,
    });
});

test("createGenerator refuses a look from another version unless upgrading", () => {
  const older = `${major}.${minor - 1 < 0 ? minor + 2 : minor - 1}`;
  const newer = `${major}.${minor + 1}`;
  // the installed version, and a look without the field: made as before
  assert.ok(createGenerator({ ...records, moquette: majorMinor }).draw);
  assert.ok(createGenerator(records).draw);
  for (const other of [older, newer]) {
    assert.throws(() => createGenerator({ ...records, moquette: other }), {
      message: versionMismatch(other),
    });
    assert.throws(
      () =>
        createGenerator({ ...records, moquette: other }, { upgrading: false }),
      { message: versionMismatch(other) },
    );
    const g = createGenerator(
      { ...records, moquette: other },
      { upgrading: true },
    );
    // the field changes no drawing
    assert.equal(
      g.draw(collection[0], "sleeve").svg,
      createGenerator(records).draw(collection[0], "sleeve").svg,
    );
  }
  assert.throws(() => createGenerator({ ...records, moquette: "0.4.0" }), {
    message: /moquette must be the major\.minor version/,
  });
  assert.throws(() => createGenerator(records, { upgrading: "yes" }), {
    message: "createGenerator's options.upgrading must be true or false",
  });
  assert.throws(() => createGenerator(records, { upgrade: true }), {
    message:
      'createGenerator has no option "upgrade"; its options are upgrading',
  });
});

test("changesSince against moquette 0.3.0 lists nothing for the records", () => {
  const current = createGenerator(records);
  const previous = previousVersion(formerLook(records));
  assert.deepEqual(current.changesSince(collection, previous), result());
  assert.deepEqual(
    current.changesSince(collection, previous, {
      sizes: {
        sleeve: [
          [300, 300],
          [1200, 1200],
        ],
        disc: [[120, 120]],
      },
    }),
    result(),
  );
  // a look that declares another version, made with upgrading
  const declared = `${major}.${minor + 1}`;
  assert.deepEqual(
    createGenerator(
      { ...records, moquette: declared },
      { upgrading: true },
    ).changesSince(collection, previous),
    result(),
  );
});

test("changesSince lists the items whose drawings differ, with the layouts", () => {
  const current = createGenerator(records);
  const expected = result([
    { id: "telephone-exchange", layouts: ["sleeve", "disc"] },
  ]);
  // 0.3.0 with the changed look, and this copy with it
  assert.deepEqual(
    current.changesSince(
      collection,
      previousVersion(formerLook(changedRainbow())),
    ),
    expected,
  );
  assert.deepEqual(
    current.changesSince(collection, createGenerator(changedRainbow())),
    expected,
  );
  // the given collection is unchanged
  assert.deepEqual(
    collection,
    JSON.parse(readFileSync(examples("records.collection.json"), "utf8")),
  );
});

test("changesSince lists an item either version can't draw, saying which", () => {
  const { palette } = records;
  const withRed = createGenerator({
    ...records,
    palette: { ...palette, colours: { ...palette.colours, red: "#cc2200" } },
  });
  const [first, ...rest] = collection;
  const red = { ...first, design: { ...first.design, base: "red" } };
  const items = [red, ...rest];
  const [theirs] = createGenerator(records).changesSince(items, withRed).items;
  assert.match(
    theirs.errors[0].error,
    /^this version can't draw its design: "red" is not a colour in this palette/,
  );
  assert.deepEqual(theirs, {
    id: "second-shift",
    layouts: [],
    errors: [{ error: theirs.errors[0].error }],
    unsized: [],
  });
  const [mine] = withRed.changesSince(
    items,
    previousVersion(formerLook(records)),
  ).items;
  assert.match(
    mine.errors[0].error,
    /^the previous version can't draw its design: "red" is not a colour in this palette/,
  );
  // an item the previous version refuses to draw
  const big = { ...first, text: { ...first.text, title: 7 } };
  const [drawn] = createGenerator(records).changesSince(
    [big],
    previousVersion(formerLook(records)),
  ).items;
  assert.equal(drawn.errors[0].layout, "sleeve");
  assert.match(
    drawn.errors[0].error,
    /^the previous version can't draw it in "sleeve" at 600 x 600: /,
  );
});

test("changesSince skips drafts and designs of layout choices only, and doesn't list problems", () => {
  const current = createGenerator(records);
  const items = [
    { id: "draft" },
    { id: "nothing", design: null },
    { id: "choices", design: { seed: 4, layouts: { sleeve: "left" } } },
    // a field no layout reads: a problem, not listed
    {
      id: "telephone-exchange",
      text: { ...collection[1].text, extra: "x" },
      design: collection[1].design,
    },
  ];
  assert.deepEqual(
    current.changesSince(items, previousVersion(formerLook(records))),
    result(),
  );
  assert.deepEqual(
    current.changesSince(items, previousVersion(formerLook(changedRainbow()))),
    result([{ id: "telephone-exchange", layouts: ["sleeve", "disc"] }]),
  );
});

test("changesSince lists a layout with no size as unsized", () => {
  const { sizes, ...unsized } = records;
  const current = createGenerator(unsized);
  const previous = previousVersion(formerLook(unsized));
  assert.deepEqual(
    current.changesSince(collection, previous),
    result(collection.map(({ id }) => ({ id, unsized: ["sleeve", "disc"] }))),
  );
  // the other layouts are still compared
  assert.deepEqual(
    current.changesSince(
      collection,
      previousVersion(formerLook(changedRainbow())),
      {
        sizes: { sleeve: [[600, 600]] },
      },
    ),
    result(
      collection.map(({ id }) => ({
        id,
        layouts: id === "telephone-exchange" ? ["sleeve"] : [],
        unsized: ["disc"],
      })),
    ),
  );
  // a draft needs none
  assert.deepEqual(current.changesSince([{ id: "draft" }], previous), result());
  // the item's own sizes, or the options'
  const sized = collection.map((item) => ({ ...item, sizes: sizes }));
  assert.deepEqual(current.changesSince(sized, previous), result());
  assert.deepEqual(
    current.changesSince(
      collection,
      previousVersion(formerLook(changedRainbow())),
      {
        sizes: { sleeve: [[600, 600]], disc: [[600, 600]] },
      },
    ),
    result([{ id: "telephone-exchange", layouts: ["sleeve", "disc"] }]),
  );
});

test("changesSince refuses a generator from moquette 0.1, and anything else that isn't one", () => {
  const current = createGenerator(records);
  // moquette 0.1's generator: compose, draw(design, layout, width, height), check, hex and vocabulary
  const v01 = {
    compose: () => [],
    draw: () => "<svg/>",
    check: (d) => d,
    hex: () => "#000000",
    vocabulary: {},
  };
  assert.throws(() => current.changesSince(collection, v01), {
    message:
      "changesSince compares with moquette 0.2 or later: this generator is from moquette 0.1, whose draw takes a design",
  });
  for (const bad of [undefined, null, records, {}])
    assert.throws(() => current.changesSince(collection, bad), {
      message:
        "changesSince compares with the previous version: give it a generator from that version's createGenerator",
    });
  const previous = previousVersion(formerLook(records));
  assert.throws(
    () => current.changesSince(collection, previous, { size: [1, 1] }),
    {
      message: 'changesSince has no option "size"; its options are sizes',
    },
  );
  assert.throws(
    () =>
      current.changesSince(collection, previous, {
        sizes: { cover: [[1, 1]] },
      }),
    {
      message: `changesSince's sizes: "cover" is not one of this generator's layouts`,
    },
  );
  assert.throws(
    () =>
      current.changesSince(collection, previous, { sizes: { sleeve: [1, 1] } }),
    {
      message:
        "changesSince's sizes.sleeve must be a list of [width, height], numbers above 0",
    },
  );
  assert.throws(() => current.changesSince({}, previous), /collection/);
});

test("changesSince compares geometry in a look without a palette", () => {
  const { palette, roles, ...sketch } = records;
  const current = createGenerator(sketch);
  const items = current.compose(
    collection.map(({ design, ...item }) => item),
  ).collection;
  assert.deepEqual(
    current.changesSince(items, createGenerator(sketch)),
    result(),
  );
  // a changed pattern changes no geometry
  const { palette: _, roles: __, ...changed } = changedRainbow();
  assert.deepEqual(
    current.changesSince(items, createGenerator(changed)),
    result(),
  );
  // a moved split does
  const moved = { ...sketch, layouts: structuredClone(sketch.layouts) };
  moved.layouts.sleeve.right.parts[0][0] = 0.5;
  const right = items.filter((item) => item.design.layouts.sleeve === "right");
  assert.ok(right.length > 0 && right.length < items.length);
  assert.deepEqual(
    current.changesSince(items, createGenerator(moved)),
    result(right.map(({ id }) => ({ id, layouts: ["sleeve"] }))),
  );
});
