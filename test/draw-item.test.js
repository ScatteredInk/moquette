import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  loadFont,
  text,
  over,
  solid,
  split,
  cutout,
  fill,
  param,
} from "../src/index.js";
import { accentRoles } from "./look-roles.js";

// draw(item, layout, options): the item holds its design, text, content, params and sizes; options hold one drawing's values
const font = loadFont(
  readFileSync(
    new URL("../examples/fonts/ArchivoBlack-Regular.ttf", import.meta.url),
  ),
);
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
const inks = { ink: "#161616" };
const sleeve = over(
  solid("base"),
  split("y", [
    [
      0.5,
      cutout(
        { shape: "circle", content: "cover", size: param("hole", 0.8) },
        fill("primary"),
      ),
    ],
    [0.25, text({ field: "title", font: "display", anchor: "title" })],
    ["*", text({ field: "artist", font: "display", optional: true })],
  ]),
);
const gen = createGenerator({
  palette,
  roles: accentRoles(3, inks),
  patterns: ["dots", "stripes"],
  fonts: { display: font },
  layouts: { sleeve, disc: sleeve, label: sleeve },
  sizes: { sleeve: [300, 300], disc: [200, 200] },
});
const [{ design }] = gen.compose([{ id: "x" }]).collection;
const item = {
  id: "low-tide",
  text: { title: "Low Tide at Margate", artist: "Gerald Pike Trio" },
  content: { cover: "/cover.jpg" },
  params: { hole: 0.6 },
  sizes: { disc: [240, 240] },
  data: { slug: "low-tide" },
  design,
};
const svg = (...args) => gen.draw(...args).svg;

test("draw takes an item; 0.1's draw(design, layout, width, height) is refused", () => {
  assert.throws(
    () => gen.draw(design, "sleeve"),
    /draw takes an item \{ id, design, … \}; got a design/,
  );
  assert.throws(
    () => gen.draw(design, "sleeve", 300, 300),
    /draw takes an item \{ id, design, … \}; got a design/,
  );
  assert.throws(
    () => gen.draw(item, "sleeve", 300, 300),
    /draw takes \(item, layout, options\); give the size as options\.size/,
  );
  assert.equal(gen.draw.length, 2);
});

test("an item without a design is refused, naming it; drawing never composes", () => {
  const { design: _, ...draft } = item;
  assert.throws(
    () => gen.draw(draft, "sleeve"),
    /item "low-tide" has no design; draw doesn't compose/,
  );
  assert.throws(
    () => gen.draw({ ...draft, design: null }, "sleeve"),
    /item "low-tide" has no design/,
  );
  // a design that isn't stored is drawn by giving it to the item for one call
  assert.equal(svg({ ...draft, design }, "sleeve"), svg(item, "sleeve"));
});

test("the item's shape and the values draw reads are checked as checkCollection checks them, naming the item", () => {
  assert.throws(() => gen.draw(null, "sleeve"), /the item is null/);
  assert.throws(() => gen.draw({ design }, "sleeve"), /the item has no id/);
  assert.throws(
    () => gen.draw({ ...item, seed: 1 }, "sleeve"),
    /item "low-tide" has "seed"/,
  );
  assert.throws(
    () => gen.draw({ ...item, text: { title: 7 } }, "sleeve"),
    /item "low-tide": text\.title must be a string/,
  );
  assert.throws(
    () => gen.draw({ ...item, content: "x.jpg" }, "sleeve"),
    /item "low-tide": content must be an object/,
  );
  assert.throws(
    () => gen.draw({ ...item, params: [] }, "sleeve"),
    /item "low-tide": params must be an object/,
  );
  assert.throws(
    () => gen.draw({ ...item, sizes: { sleeve: [0, 1] } }, "sleeve"),
    /item "low-tide": sizes\.sleeve must be \[width, height\]/,
  );
  assert.throws(
    () => gen.draw({ ...item, design: { ...design, base: "mauve" } }, "sleeve"),
    /item "low-tide": its design doesn't fit this generator/,
  );
});

test("text, content and params in options are laid over the item's field by field, for that drawing only", () => {
  const before = structuredClone(item);
  // a new title, and the item's artist
  assert.equal(
    svg(item, "sleeve", { text: { title: "Low Tide" } }),
    svg(
      { ...item, text: { title: "Low Tide", artist: "Gerald Pike Trio" } },
      "sleeve",
    ),
  );
  // null leaves a field out of this drawing
  const noArtist = svg(item, "sleeve", { text: { artist: null } });
  assert.equal(
    noArtist,
    svg({ ...item, text: { title: "Low Tide at Margate" } }, "sleeve"),
  );
  assert.notEqual(noArtist, svg(item, "sleeve"));
  assert.equal(
    svg(item, "sleeve", { content: { cover: null } }),
    svg({ ...item, content: undefined }, "sleeve"),
  );
  assert.equal(
    svg(item, "sleeve", { content: { cover: "/other.jpg" } }),
    svg({ ...item, content: { cover: "/other.jpg" } }, "sleeve"),
  );
  assert.equal(
    svg(item, "sleeve", { params: { hole: 0.3 } }),
    svg({ ...item, params: { hole: 0.3 } }, "sleeve"),
  );
  assert.equal(
    svg(item, "sleeve", { params: { hole: null } }),
    svg({ ...item, params: {} }, "sleeve"),
  );
  // each of those changes the drawing
  for (const o of [
    { content: { cover: null } },
    { params: { hole: 0.3 } },
    { params: { hole: null } },
  ])
    assert.notEqual(svg(item, "sleeve", o), svg(item, "sleeve"));
  // options of null or {} change nothing
  for (const k of ["text", "content", "params"])
    for (const v of [null, undefined, {}])
      assert.equal(svg(item, "sleeve", { [k]: v }), svg(item, "sleeve"));
  // the item is unchanged after every call
  assert.deepEqual(item, before);
  assert.throws(
    () => gen.draw(item, "sleeve", { text: { title: 7 } }),
    /draw's options\.text\.title must be a string, or null/,
  );
  assert.throws(
    () => gen.draw(item, "sleeve", { params: "x" }),
    /draw's options\.params must be an object/,
  );
});

test("the size is options.size, else the item's sizes[layout], else the look's; with none, the error names the item and the layout", () => {
  const size = (s) => /viewBox="0 0 ([\d.]+ [\d.]+)"/.exec(s)[1];
  assert.equal(size(svg(item, "sleeve")), "300 300"); // the look's
  assert.equal(size(svg(item, "disc")), "240 240"); // the item's, over the look's
  assert.equal(size(svg(item, "disc", { size: [120, 90] })), "120 90"); // the options'
  assert.equal(size(svg(item, "label", { size: [50, 60] })), "50 60");
  assert.throws(
    () => gen.draw(item, "label"),
    /item "low-tide" has no size for layout "label"/,
  );
  assert.throws(
    () => gen.draw(item, "sleeve", { size: [300, 0] }),
    /options\.size must be \[width, height\], numbers above 0/,
  );
  assert.throws(
    () => gen.draw(item, "sleeve", { size: "300x300" }),
    /options\.size must be \[width, height\]/,
  );
  assert.throws(
    () => gen.draw(item, "nowhere", { size: [10, 10] }),
    /"nowhere" is not one of this generator's layouts/,
  );
  // the look's sizes are copied when the generator is made
  const config = {
    palette,
    roles: accentRoles(3, inks),
    patterns: ["dots"],
    fonts: { display: font },
    layouts: { sleeve },
    sizes: { sleeve: [100, 100] },
  };
  const g = createGenerator(config);
  config.sizes.sleeve = [400, 400];
  assert.equal(
    size(
      g.draw(
        {
          id: "a",
          text: { title: "A" },
          design: g.compose([{ id: "a" }]).collection[0].design,
        },
        "sleeve",
      ).svg,
    ),
    "100 100",
  );
});

test("id, inner, preserveAspectRatio and minCell keep their meanings; the result is { svg, anchors, problems }", () => {
  const out = gen.draw(item, "sleeve", {
    id: "one",
    preserveAspectRatio: "xMidYMid slice",
  });
  assert.deepEqual(Object.keys(out).sort(), ["anchors", "problems", "svg"]);
  assert.deepEqual(out.problems, []);
  assert.match(out.svg, /id="one-0"/);
  assert.match(out.svg, /preserveAspectRatio="xMidYMid slice"/);
  assert.deepEqual(Object.keys(out.anchors), ["title"]);
  assert.doesNotMatch(svg(item, "sleeve", { inner: true }), /^<svg/);
  assert.equal(svg(item, "sleeve", { minCell: 1 }), svg(item, "sleeve"));
});

test("draw refuses an option it doesn't have, naming it", () => {
  for (const key of ["width", "sise", "sizes", "design"])
    assert.throws(
      () => gen.draw(item, "sleeve", { size: [100, 100], [key]: 5 }),
      new RegExp(
        `^Error: draw has no option "${key}"; its options are size, id, text, content, params, inner, preserveAspectRatio, minCell, placeholders, paintText, images$`,
      ),
    );
  // every option it has is accepted
  assert.ok(
    gen.draw(item, "sleeve", {
      size: [100, 100],
      id: "all",
      text: { title: "T" },
      content: {},
      params: {},
      inner: false,
      preserveAspectRatio: "none",
      minCell: 1,
      placeholders: false,
    }).svg,
  );
  assert.throws(
    () => gen.draw(item, "sleeve", { placeholders: "yes" }),
    /draw's options\.placeholders must be true or false/,
  );
});

test("an item's own values draw as the same values given in options", () => {
  const bare = { id: "other", design };
  for (const layout of ["sleeve", "disc"]) {
    const s = layout === "disc" ? [240, 240] : [300, 300];
    assert.equal(
      svg(item, layout),
      svg(bare, layout, {
        text: item.text,
        content: item.content,
        params: item.params,
        size: s,
      }),
    );
  }
  // the default ids don't depend on the item's id or data
  assert.equal(
    svg(item, "sleeve"),
    svg({ ...item, id: "renamed", data: { other: true } }, "sleeve"),
  );
});
