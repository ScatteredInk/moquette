import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { createHash } from "node:crypto";
import {
  createGenerator,
  loadFont,
  text,
  box,
  over,
  solid,
  pick,
  param,
} from "../src/index.js";
import { main } from "../cli/main.js";
import { accentRoles } from "./look-roles.js";

const FONT = fileURLToPath(
  new URL("../examples/fonts/ArchivoBlack-Regular.ttf", import.meta.url),
);
const font = loadFont(readFileSync(FONT));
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
const design = {
  base: "navy",
  accents: ["cream", "red", "yellow"],
  patterns: {},
  windows: {},
  seed: 1,
};
const gen = (layout, fonts = { display: font }) =>
  createGenerator({
    palette,
    roles: accentRoles(3, inks),
    patterns: ["dots"],
    fonts,
    layouts: { x: layout },
  });
// a fixed id, so drawings of different text that should look alike can be compared whole
const draw = (layout, t, w = 300, h = 300) =>
  gen(layout).draw({ id: "item", design: design }, "x", {
    size: [w, h],
    text: t,
    id: "x",
  }).svg;
// the extent of the drawn text in one colour: each line is a group with a transform holding <use> of glyphs in <defs>
const extent = (svg, fill = "#f4f1ea") => {
  const defs = Object.fromEntries(
    [...svg.matchAll(/<path id="([^"]+)" d="([^"]+)"\/>/g)].map((m) => [
      m[1],
      m[2],
    ]),
  );
  const xs = [],
    ys = [];
  for (const g of svg.matchAll(
    new RegExp(
      `<g transform="matrix\\(([^)]+)\\)" fill="${fill}">(.*?)</g>`,
      "g",
    ),
  )) {
    const [a, b, c, d, e, f] = g[1].split(" ").map(Number);
    for (const u of g[2].matchAll(/<use href="#([^"]+)" x="(-?[\d.]+)"\/>/g)) {
      for (const m of defs[u[1]].matchAll(/(-?[\d.]+) (-?[\d.]+)/g)) {
        const x = +m[1] + +u[2],
          y = +m[2];
        xs.push(a * x + c * y + e);
        ys.push(b * x + d * y + f);
      }
    }
  }
  return {
    x0: Math.min(...xs),
    x1: Math.max(...xs),
    y0: Math.min(...ys),
    y1: Math.max(...ys),
  };
};

test("loadFont reads metrics and lays out a line with kerning and tracking", () => {
  assert.equal(font.kind, "moquette-font");
  assert.equal(font.unitsPerEm, 1000);
  assert.ok(font.capHeight > 0);
  const kerned = font.layout("AV", 100).advance,
    apart = font.layout("A", 100).advance + font.layout("V", 100).advance;
  assert.ok(kerned < apart, `AV ${kerned} vs A+V ${apart}`);
  assert.ok(font.layout("AV", 100, { tracking: 0.1 }).advance > kerned + 9.9);
  assert.throws(
    () => loadFont(new Uint8Array([1, 2, 3, 4])),
    /not a font file/,
  );
});

test("text is drawn as outlines, the same every time", () => {
  const layout = over(
    solid("base"),
    text({ field: "title", size: 0.2, colour: "a" }),
  );
  const a = draw(layout, { title: "Heat Wave" }),
    b = draw(layout, { title: "Heat Wave" });
  assert.equal(a, b);
  assert.doesNotMatch(a, /<text/);
  // each glyph's outline once, in <defs>; the line a group of <use> in the text's colour
  assert.match(a, /<defs><path id="[^"]+" d="M[^"]+"\/>/);
  assert.match(a, /<path id="[^"]+" d="M[^"]*[QC][^"]*"\/>/); // curves, for the round letters
  assert.match(
    a,
    /<g transform="matrix\([^)]+\)" fill="#f4f1ea"><use href="#[^"]+" x="0"\/>/,
  );
  // "Heat Wave" has two a's and two e's: their outlines are written once
  assert.equal(
    (a.match(/<path id=/g) || []).length,
    new Set("HeatWave".split("")).size,
  );
  assert.equal(
    createHash("sha256").update(a).digest("hex").slice(0, 16),
    createHash("sha256").update(b).digest("hex").slice(0, 16),
  );
});

test("long text wraps within the region and its line limit, shrinking to fit", () => {
  const layout = over(
    solid("base"),
    text({ field: "title", size: 0.3, lines: 2, pad: 0.05, colour: "a" }),
  );
  const svg = draw(layout, {
    title: "The Lighthouse Year and Other Stories From the Coast",
  });
  const e = extent(svg);
  assert.ok(
    e.x0 >= 15 - 0.5 && e.x1 <= 285 + 0.5,
    `text spans ${e.x0}–${e.x1}`,
  );
  const one = draw(
    over(
      solid("base"),
      text({ field: "title", size: 0.9, lines: 1, colour: "a" }),
    ),
    { title: "A very long single line title" },
    600,
    100,
  );
  const f = extent(one);
  assert.ok(
    f.x1 <= 600.5 && f.y1 <= 100.5,
    `single line spans ${f.x1} × ${f.y1}`,
  );
});

test("alignment places text left, centre or right", () => {
  const at = (align) =>
    extent(
      draw(
        over(
          solid("base"),
          text({ field: "t", size: 0.1, align, colour: "a" }),
        ),
        { t: "Hi" },
      ),
    );
  const l = at("left"),
    c = at("centre"),
    r = at("right");
  assert.ok(l.x0 < 5 && r.x1 > 295, `${l.x0} ${r.x1}`);
  assert.ok(
    Math.abs((c.x0 + c.x1) / 2 - 150) < 2,
    `centre at ${(c.x0 + c.x1) / 2}`,
  );
});

test("case, rotation and box placement", () => {
  const upper = draw(
    over(
      solid("base"),
      text({ field: "t", size: 0.1, case: "upper", colour: "a" }),
    ),
    { t: "abc" },
  );
  assert.equal(
    upper,
    draw(over(solid("base"), text({ field: "t", size: 0.1, colour: "a" })), {
      t: "ABC",
    }),
  );
  const spine = extent(
    draw(
      over(
        solid("base"),
        text({ field: "t", size: 0.5, rotate: 90, lines: 1, colour: "a" }),
      ),
      { t: "Spine title" },
      40,
      300,
    ),
  );
  assert.ok(
    spine.y1 - spine.y0 > spine.x1 - spine.x0,
    "rotated text should run down the strip",
  );
  // each line's matrix maps the reading direction (+x) to +y for 90 (top to bottom) and to -y for 270 (bottom to top)
  const along = (turn) =>
    Number(
      /<g transform="matrix\(([^)]+)\)"/
        .exec(draw(text({ field: "t", rotate: turn }), { t: "Hi" }, 40, 300))[1]
        .split(" ")[1],
    );
  assert.ok(along(90) > 0 && along(270) < 0);
  const placed = extent(
    draw(
      over(
        solid("base"),
        box(
          { at: [0.5, 0.5], size: [0.5, 0.5] },
          text({ field: "t", size: 0.2, colour: "a" }),
        ),
      ),
      { t: "Hi" },
    ),
  );
  assert.ok(placed.x0 >= 150 && placed.y0 >= 145, `${placed.x0} ${placed.y0}`); // the dot of the i rises a little above the cap height
});

test("missing optional text draws nothing, missing required text is refused or drawn as its name; unknown fonts and paths are refused", () => {
  const layout = over(
    solid("base"),
    text({ field: "title", size: 0.2, colour: "a" }),
  );
  const optional = over(
    solid("base"),
    text({ field: "title", optional: true, size: 0.2, colour: "a" }),
  );
  assert.doesNotMatch(draw(optional, {}), /fill="#f4f1ea"/);
  assert.doesNotMatch(draw(optional, { title: "" }), /fill="#f4f1ea"/);
  assert.throws(() => draw(layout, {}), /layout "x" needs text "title"/);
  assert.throws(() => draw(layout, { title: "" }), /needs text "title"/);
  // with placeholders, the field's name is drawn in the node's style
  const placeholder = gen(layout).draw({ id: "item", design }, "x", {
    size: [300, 300],
    id: "x",
    placeholders: true,
  });
  assert.equal(placeholder.svg, draw(layout, { title: "title" }));
  assert.deepEqual(placeholder.problems, [
    {
      item: "item",
      layout: "x",
      kind: "text",
      field: "title",
      problem: "missing",
    },
  ]);
  assert.throws(
    () => gen(text({ field: "t", optional: "yes" })),
    /layouts\.x\.optional: must be true or false/,
  );
  assert.throws(
    () =>
      gen(over(solid("base"), text({ field: "t", font: "serif" }))).draw(
        { id: "item", design: design },
        "x",
        { size: [100, 100], text: { t: "x" } },
      ),
    /"serif" is not one of this generator's fonts: display/,
  );
  assert.throws(
    () => gen(layout, { display: "fonts/a.ttf" }),
    /is a file path: load it with loadFont/,
  );
  assert.throws(
    () => gen(layout, { display: {} }),
    /must be a font loaded with loadFont/,
  );
});

test("the CLI loads fonts named by path in a config, relative to the config file", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cc-font-"));
  writeFileSync(
    join(dir, "gen.json"),
    JSON.stringify({
      palette,
      roles: accentRoles(3, inks),
      patterns: ["dots"],
      fonts: { display: FONT },
      layouts: {
        x: over(
          solid("base"),
          text({ field: "title", size: 0.2, colour: "a" }),
        ),
      },
    }),
  );
  let out = "",
    err = "";
  const io = {
    cwd: dir,
    stdin: Readable.from([""]),
    stdout: {
      write: (s) => {
        out += s;
      },
    },
    stderr: {
      write: (s) => {
        err += s;
      },
    },
  };
  const code = await main(
    [
      "draw",
      "gen.json",
      "--design",
      JSON.stringify(design),
      "--layout",
      "x",
      "--size",
      "300x300",
      "--text",
      "title=Heat Wave",
      "--id",
      "x",
    ],
    io,
  );
  assert.equal(code, 0, err);
  assert.equal(
    out.trim(),
    draw(
      over(solid("base"), text({ field: "title", size: 0.2, colour: "a" })),
      { title: "Heat Wave" },
    ),
  );
  // text values stay text: 007 is not turned into 7
  out = "";
  await main(
    [
      "draw",
      "gen.json",
      "--design",
      JSON.stringify(design),
      "--layout",
      "x",
      "--size",
      "300x300",
      "--text",
      "title=007",
      "--id",
      "x",
    ],
    io,
  );
  assert.equal(
    out.trim(),
    draw(
      over(solid("base"), text({ field: "title", size: 0.2, colour: "a" })),
      { title: "007" },
    ),
  );
});

test("a font whose substitutions opentype.js cannot apply is set one character at a time", async () => {
  const { default: opentype } = await import("opentype.js");
  const original = opentype.Font.prototype.stringToGlyphs;
  opentype.Font.prototype.stringToGlyphs = () => {
    throw new Error(
      "substitutionType : 61 lookupType: 6 - substFormat: 1 is not yet supported",
    );
  };
  try {
    const f = loadFont(readFileSync(FONT));
    assert.equal(f.layout("AV", 100).advance, font.layout("AV", 100).advance);
  } finally {
    opentype.Font.prototype.stringToGlyphs = original;
  }
});

test("text with `on` takes the dark or light colour that reads better on that slot", () => {
  const g = (bg) =>
    createGenerator({
      palette: {
        colours: {
          a: "#111111",
          b: "#222222",
          c: "#eeeeee",
          d: "#dddddd",
          e: "#777777",
          f: bg,
        },
      },
      roles: accentRoles(3, { ink: "#000000", paper: "#ffffff", strip: bg }),
      patterns: ["dots"],
      fonts: { f: font },
      layouts: {
        l: over(
          solid("strip"),
          text({ field: "t", on: "strip", light: "paper" }),
        ),
        plain: over(solid("strip"), text({ field: "t", on: "strip" })),
      },
    });
  const fill = (bg, layout = "l") => {
    const gen = g(bg);
    const [{ design: L }] = gen.compose([{ id: "x" }]).collection;
    return {
      gen,
      L,
      hex: gen
        .draw({ id: "item", design: L }, layout, {
          size: [300, 100],
          text: { t: "Hello" },
        })
        .svg.match(/<g transform="matrix\([^)]+\)" fill="(#[0-9a-f]+)">/)[1],
    };
  };
  assert.equal(fill("#1a1a40").hex, "#ffffff");
  assert.equal(fill("#f2e6a0").hex, "#000000");
  // light defaults to base, whatever fixed colours the palette has
  const { gen, L, hex } = fill("#1a1a40", "plain");
  assert.ok([gen.hex(L.colours.base), "#000000"].includes(hex), hex);
  assert.notEqual(hex, "#ffffff");
});

test("a variable font draws at the instance asked for", () => {
  const bytes = readFileSync(
    fileURLToPath(new URL("../examples/fonts/AlbertSans.ttf", import.meta.url)),
  );
  const regular = loadFont(bytes),
    bold = loadFont(bytes, { variation: { wght: 800 } });
  assert.notDeepEqual(
    bold.layout("Ostra", 40).commands,
    regular.layout("Ostra", 40).commands,
  );
  assert.ok(
    bold.layout("Ostra", 40).advance > regular.layout("Ostra", 40).advance,
  );
  assert.throws(
    () => loadFont(bytes, { variation: { wdth: 80 } }),
    /no "wdth" axis/,
  );
  assert.throws(
    () => loadFont(readFileSync(FONT), { variation: { wght: 700 } }),
    /not a variable font/,
  );
});

test("very long text and impossible sizes are refused", () => {
  const g = createGenerator({
    palette: {
      colours: {
        a: "#111111",
        b: "#222222",
        c: "#eeeeee",
        d: "#dddddd",
        e: "#777777",
        f: "#aa0000",
      },
    },
    patterns: ["dots"],
    fonts: { f: font },
    layouts: { l: text({ field: "t" }) },
  });
  const [{ design: L }] = g.compose([{ id: "x" }]).collection;
  assert.throws(
    () =>
      g.draw({ id: "item", design: L }, "l", {
        size: [300, 100],
        text: { t: "x".repeat(5000) },
      }),
    /longer than 2000 characters/,
  );
  assert.throws(
    () => g.draw({ id: "item", design: L }, "l", { size: [0, 100] }),
    /options.size must be \[width, height\], numbers above 0/,
  );
  assert.throws(
    () => g.draw({ id: "item", design: L }, "l", { size: [300] }),
    /options.size must be \[width, height\], numbers above 0/,
  );
});

test("documented limits: newlines count as spaces, and fit: none drops lines beyond `lines`", () => {
  const layout = over(
    solid("base"),
    text({ field: "t", size: 0.2, colour: "a" }),
  );
  assert.equal(
    draw(layout, { t: "Heat\nWave" }),
    draw(layout, { t: "Heat Wave" }),
  );
  const rows = (svg) => svg.match(/<g transform="matrix/g).length;
  const long = { t: "one two three four five six seven eight nine ten" };
  assert.equal(
    rows(
      draw(
        over(
          solid("base"),
          text({ field: "t", size: 0.3, colour: "a", fit: "none", lines: 1 }),
        ),
        long,
      ),
    ),
    1,
  );
  assert.ok(
    rows(
      draw(
        over(
          solid("base"),
          text({ field: "t", size: 0.3, colour: "a", fit: "none", lines: 3 }),
        ),
        long,
      ),
    ) > 1,
  );
});

test("text options are checked: plain values when the generator is made, values from value nodes and params when drawn", () => {
  const tx = (opts) =>
    over(solid("base"), text({ field: "t", colour: "a", ...opts }));
  // an optional field, so an empty one is drawn as nothing rather than refused
  const optional = (opts) => tx({ optional: true, ...opts });
  // plain values, with the path of the problem
  assert.throws(
    () => gen(tx({ align: "justify" })),
    /layouts\.x\.children\[1\]\.align: "justify" is not a choice for text's align; use one of left, centre, right/,
  );
  assert.throws(
    () => gen(tx({ rotate: 180 })),
    /\.rotate: 180 is not a choice for text's rotate; use one of 0, 90, 270/,
  );
  assert.throws(
    () => gen(tx({ lines: 0 })),
    /\.lines: text's lines must be a whole number, 1 or more, not 0/,
  );
  assert.throws(
    () => gen(tx({ size: -1 })),
    /\.size: text's size must be a number above 0/,
  );
  assert.throws(
    () => gen(tx({ pad: 0.5 })),
    /\.pad: text's pad must be a number from 0 up to but not including 0\.5/,
  );
  assert.throws(
    () => gen(tx({ leading: "1.2" })),
    /\.leading: text's leading must be a number above 0, not "1\.2"/,
  );
  assert.throws(
    () => gen(tx({ tracking: { value: "random" } })),
    /"random" is not a kind of value/,
  );
  // resolved values, at draw time, naming the field; even when the field is empty
  const drawn =
    (opts, params = {}, t = { t: "Hello" }) =>
    () =>
      gen(optional(opts)).draw({ id: "item", design: design }, "x", {
        size: [300, 100],
        text: t,
        params,
        id: "x",
      }).svg;
  assert.throws(
    drawn({ align: pick("justify") }),
    /text "t": "justify" is not a choice for text's align; use one of left, centre, right/,
  );
  assert.throws(
    drawn({ valign: pick("centre") }),
    /text "t": "centre" is not a choice for text's valign/,
  );
  assert.throws(
    drawn({ rotate: param("turn") }, { turn: 180 }),
    /text "t": 180 is not a choice for text's rotate/,
  );
  assert.throws(
    drawn({ fit: param("fit") }, { fit: "squash" }),
    /text "t": "squash" is not a choice for text's fit/,
  );
  assert.throws(
    drawn({ case: param("case") }, { case: "title" }),
    /text "t": "title" is not a choice for text's case/,
  );
  assert.throws(
    drawn({ lines: param("lines") }, { lines: 1.5 }),
    /text "t": text's lines must be a whole number/,
  );
  assert.throws(
    drawn({ size: param("size") }, { size: 0 }),
    /text "t": text's size must be a number above 0/,
  );
  assert.throws(
    drawn({ pad: param("pad") }, { pad: -0.1 }),
    /text "t": text's pad must be/,
  );
  assert.throws(
    drawn({ tracking: param("tracking") }, { tracking: "wide" }),
    /text "t": text's tracking must be a number/,
  );
  assert.throws(
    drawn({ leading: param("leading") }, { leading: NaN }),
    /text "t": text's leading must be a number above 0/,
  );
  assert.throws(
    drawn({ align: pick("justify") }, {}, {}),
    /text "t": "justify" is not a choice/,
  );
  // good values from params draw, and an American spelling from a param is accepted like one in the config
  assert.equal(
    drawn({ align: param("align") }, { align: "center" })(),
    drawn({ align: "centre" })(),
  );
  assert.equal(
    drawn(
      { rotate: param("turn"), lines: param("lines") },
      { turn: 90, lines: 2 },
    )(),
    drawn({ rotate: 90, lines: 2 })(),
  );
});

test("a field named like a property of every object is an ordinary field", () => {
  assert.doesNotMatch(
    draw(text({ field: "constructor", optional: true }), {}),
    /<use /,
  );
  assert.throws(
    () => draw(text({ field: "constructor" }), {}),
    /needs text "constructor"/,
  );
  assert.match(
    draw(text({ field: "constructor" }), { constructor: "Hi" }),
    /<use /,
  );
});
