import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  loadFont,
  byVariant,
  cycleBy,
  param,
  pick,
  over,
  split,
  solid,
  cutout,
  fill,
  ground,
  repeat,
  box,
  text,
  toPng,
} from "../src/index.js";
import { pixelRows } from "./pixel.js";
import { accentRoles } from "./look-roles.js";

// Text with fit: 'fill': each line as wide as its region, stacked and stretched to fill its height; and `stretch` on text
// of another fit. The fixture is a poster, 740 × 1050
const [W, H] = [740, 1050],
  PAD = 34;
const font = loadFont(
  readFileSync(new URL("../examples/fonts/Anton-Regular.ttf", import.meta.url)),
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
const fixedColours = { ink: "#161616" };
const filling = (more = {}) =>
  text({
    field: "title",
    case: "upper",
    fit: "fill",
    lines: 6,
    pad: PAD / W,
    colour: "a",
    ...more,
  });
const make = (node, extra = {}) =>
  createGenerator({
    palette,
    roles: accentRoles(3, fixedColours),
    fonts: { display: font },
    layouts: { poster: over(solid("base"), node) },
    sizes: { poster: [W, H] },
    ...extra,
  });
const itemOf = (gen, title, more = {}) =>
  gen.compose([{ id: "n1", text: { title }, ...more }]).collection[0];
/** the region of the text a layout holds, for a title */
const setIn = (node, title, options) => {
  const gen = make(node);
  return gen
    .geometry(itemOf(gen, title), "poster", options)
    .regions.find((r) => r.type === "text");
};
const words = (region) => region.lines.map((l) => l.text);
const copies = (region) =>
  1 + Math.max(...region.lines.map((l) => l.copy ?? 0));
const near = (got, want, by = 0.03) =>
  assert.ok(Math.abs(got - want) <= by, `${got} is not ${want}`);
/** the unstretched height of a line as wide as `width` */
const natural = (row, width = W - 2 * PAD) =>
  (width * font.capHeight) / font.glyphRun(row).advance;
const TITLES = [
  "A",
  "Cup",
  "Moquette",
  "Still life",
  "Cats and dogs",
  "Why paper?",
  "Letters and postcards: four drawers",
  "How to read a paper in a single afternoon",
];

test("every line is as wide as the region, and the last baseline is at its bottom", () => {
  for (const title of TITLES) {
    const region = setIn(filling({ gap: -0.1, stretch: [0.5, 2] }), title),
      { lines } = region;
    for (const [i, { box, stretch, text: row }] of lines.entries()) {
      near(box[0], PAD);
      near(box[2], W - 2 * PAD);
      // one stretch for every line
      assert.equal(stretch, lines[0].stretch);
      near(box[3], natural(row) * stretch);
      if (!i) continue;
      const above = lines[i - 1].box;
      near(box[1] - (above[1] + above[3]), -0.1 * Math.min(above[3], box[3]));
    }
    near(lines[0].box[1], PAD);
    near(lines.at(-1).box[1] + lines.at(-1).box[3], H - PAD);
    // the text is said whole, in its own order
    assert.equal(
      words(region).join(" "),
      Array(copies(region)).fill(title.toUpperCase()).join(" "),
    );
  }
});

test("a short text is said as often as it takes, the fewest copies within the limits", () => {
  const cup = setIn(filling(), "Cup");
  assert.deepEqual(words(cup), Array(copies(cup)).fill("CUP"));
  assert.ok(copies(cup) > 1);
  assert.deepEqual(
    cup.lines.map((l) => l.copy),
    [undefined, ...cup.lines.slice(1).map((_, i) => i + 1)],
  );
  const { stretch } = cup.lines[0];
  assert.ok(stretch >= 0.85 && stretch <= 1.7);
  // one copy fewer would be stretched past the most
  assert.ok((H - 2 * PAD) / ((copies(cup) - 1) * natural("CUP")) > 1.7);
  // a number is the fewest; false is one
  assert.equal(copies(setIn(filling({ repeat: 7 }), "Cup")), 7);
  assert.equal(copies(setIn(filling({ repeat: 360 }), "Cup")), 360);
  assert.equal(
    copies(setIn(filling({ repeat: 1 }), "Cup")),
    copies(setIn(filling(), "Cup")),
  );
  assert.equal(setIn(filling({ repeat: false }), "Cup").lines.length, 1);
  // a longer one is said once
  assert.equal(copies(setIn(filling(), TITLES.at(-1))), 1);
});

test("the copies hold at most 5000 characters, or the fewest copies asked for", () => {
  const long = Array(300).fill("paper").join(" ");
  assert.equal(
    copies(setIn(filling({ lines: 1 }), long)),
    Math.floor(5000 / 1500),
  );
  assert.equal(copies(setIn(filling({ lines: 1, repeat: 5 }), long)), 5);
});

test("the breaks are the most even, and slight words get no line of their own", () => {
  assert.deepEqual(
    words(
      setIn(
        filling({ lines: 2, repeat: false, stretch: [0.1, 5] }),
        "still life with cup",
      ),
    ),
    ["STILL LIFE", "WITH CUP"],
  );
  const title = "Cats and dogs",
    slight = ["And", "THE"];
  assert.deepEqual(words(setIn(filling(), title)), ["CATS", "AND", "DOGS"]);
  const two = setIn(filling({ slight, stretch: [0.5, 9] }), title);
  assert.ok(!words(two).includes("AND"));
  // it gives way to the limits and to the fewest copies
  const held = setIn(filling({ slight }), title);
  assert.deepEqual([copies(held), words(held)], [1, ["CATS", "AND", "DOGS"]]);
  // case and punctuation don't count, on either side
  assert.deepEqual(
    words(
      setIn(
        filling({ slight: ["and!"], stretch: [0.5, 9] }),
        "Cats “and” dogs",
      ),
    ).filter((row) => row === "“AND”"),
    [],
  );
});

test("a text outside the limits is held at the nearest, and valign or align places it", () => {
  const tops = ["top", "middle", "bottom"].map((valign) => {
    const { lines } = setIn(filling({ repeat: false, valign }), "Cup");
    assert.equal(lines[0].stretch, 1.7);
    near(lines[0].box[2], W - 2 * PAD);
    near(lines[0].box[3], 1.7 * natural("CUP"));
    return lines[0].box[1];
  });
  const spare = H - 2 * PAD - 1.7 * natural("CUP");
  near(tops[0], PAD);
  near(tops[1], PAD + spare / 2);
  near(tops[2], PAD + spare);

  const lefts = ["left", "centre", "right"].map((align) => {
    const { lines } = setIn(filling({ align }), "I");
    assert.equal(lines[0].stretch, 0.85);
    near(lines[0].box[1], PAD);
    near(lines[0].box[3], H - 2 * PAD);
    near(
      lines[0].box[2],
      ((H - 2 * PAD) / natural("I") / 0.85) * (W - 2 * PAD),
    );
    return lines[0].box[0] - PAD;
  });
  const room = setIn(filling(), "I").lines[0].box[2];
  near(lefts[0], 0);
  near(lefts[1], (W - 2 * PAD - room) / 2);
  near(lefts[2], W - 2 * PAD - room);
  // one number is both limits
  assert.equal(setIn(filling({ stretch: 1 }), "Cup").lines[0].stretch, 1);
});

test("equal lines share the region's whole height, each stretched alone", () => {
  const gap = 0.25,
    options = { equal: true, gap, stretch: [0.8, 2.2], lines: 5 };
  for (const title of TITLES) {
    const { lines } = setIn(filling(options), title),
      share = H / lines.length;
    lines.forEach(({ box, stretch, text: row }, i) => {
      near(box[1] + box[3] / 2, (i + 0.5) * share);
      near(box[3], Math.min(share / (1 + gap), 2.2 * natural(row)));
      assert.ok(stretch >= 0.8 && stretch <= 2.2);
      near(box[3], natural(row, box[2]) * stretch, 0.1);
    });
  }
  // more lines rather than one held at the most, low in its share
  const cup = setIn(filling({ ...options, stretch: [0.8, 1.5] }), "Cup").lines;
  assert.ok(cup.length > 1 && cup.every((l) => l.stretch < 1.5));
  // held at the least, a line is narrower and align places it
  const [i] = setIn(filling({ ...options, align: "right" }), "I").lines;
  assert.equal(i.stretch, 0.8);
  near(i.box[0] + i.box[2], W - PAD);
  assert.ok(i.box[2] < W / 2);
});

test("a text of only spaces, no room, and a line without length set nothing", () => {
  assert.deepEqual(setIn(filling(), "  ").lines, []);
  const gen = make(filling()),
    item = itemOf(gen, " ");
  assert.ok(!gen.draw(item, "poster").svg.includes("<use"));
  assert.deepEqual(setIn(filling({ tracking: -3 }), "Cup").lines, []);
  // an optional text that is missing draws nothing, and a placeholder fills as a title does
  const optional = make(filling({ optional: true }));
  const none = optional.compose([{ id: "x" }]).collection[0];
  assert.ok(!optional.draw(none, "poster").svg.includes("<use"));
  assert.throws(() => gen.draw({ ...none }, "poster"), /needs text "title"/);
  assert.ok(gen.geometry(none, "poster").regions.at(-1).lines.length);
});

test("a turned text fills its region along its lines", () => {
  for (const rotate of [90, 270]) {
    const { lines } = setIn(filling({ rotate }), "Still life with cup");
    for (const { box } of lines) {
      near(box[1], PAD);
      near(box[3], H - 2 * PAD);
    }
    const [first, last] = [lines[0].box, lines.at(-1).box];
    const from = rotate === 90 ? last : first,
      to = rotate === 90 ? first : last;
    near(from[0], PAD);
    near(to[0] + to[2], W - PAD);
  }
});

test("a cutout sized by a filling text goes round its lines with its pad", () => {
  const gen = make(
    cutout(
      { shape: "square", size: "auto" },
      over(solid("b"), filling({ repeat: false, valign: "bottom" })),
    ),
  );
  const { regions } = gen.geometry(itemOf(gen, "Cup"), "poster");
  const cut = regions.find((r) => r.type === "cutout"),
    [{ box }] = regions.find((r) => r.type === "text").lines;
  [box[0] - PAD, box[1] - PAD, box[2] + 2 * PAD, box[3] + 2 * PAD].forEach(
    (n, i) => {
      near(cut.box[i], n);
    },
  );
});

// each line's group in an SVG: its matrix, as numbers
const matrices = (svg) =>
  [...svg.matchAll(/<g transform="matrix\(([^)]*)\)" fill="[^"]*"><use/g)].map(
    (m) => m[1].split(" ").map(Number),
  );

test("the drawing is geometry's: a line at its fontSize, stretched upwards from its baseline", () => {
  for (const node of [
    filling({ gap: -0.1 }),
    filling({ equal: true }),
    text({ field: "title", size: 0.1, stretch: 1.4 }),
    text({ field: "title", size: 0.1 }),
  ]) {
    const gen = make(node),
      item = itemOf(gen, "Still life with cup");
    const region = gen
      .geometry(item, "poster")
      .regions.find((r) => r.type === "text");
    const drawn = matrices(gen.draw(item, "poster").svg);
    assert.equal(drawn.length, region.lines.length);
    region.lines.forEach(({ box, ...line }, i) => {
      const [sx, , , sy, x, y] = drawn[i],
        size = line.fontSize ?? region.fontSize,
        stretch = line.stretch ?? region.stretch ?? 1;
      near(x, box[0]);
      near(y, box[1] + box[3]);
      near(sx * font.unitsPerEm, size);
      near(sy / sx, stretch, 1e-3);
      near(box[3], (size * stretch * font.capHeight) / font.unitsPerEm);
    });
  }
  assert.ok(!("fontSize" in setIn(filling(), "Cup")));
  assert.ok(!("stretch" in setIn(text({ field: "title" }), "Cup")));
});

test("with paintText: false the glyphs are left out and every id stays", () => {
  const gen = make(over(filling(), cutout({ shape: "circle" }, solid("b")))),
    item = itemOf(gen, "Cup"),
    whole = gen.draw(item, "poster").svg,
    bare = gen.draw(item, "poster", { paintText: false }).svg;
  assert.equal(
    bare,
    whole
      .replace(/<defs>(?:<path id="[^"]+" d="[^"]*"\/>)+<\/defs>/, "")
      .replace(/<g transform="[^"]*" fill="[^"]*">(?:<use [^>]*>)+<\/g>/g, ""),
  );
});

test("stretch on text of another fit: the height size gives, and a shorter line", () => {
  const word = (more) =>
    setIn(text({ field: "title", size: 0.1, lines: 1, ...more }), "Cup");
  const plain = word({}),
    tall = word({ stretch: 1.6 });
  assert.deepEqual(word({ stretch: 1 }), plain);
  assert.equal(tall.stretch, 1.6);
  near(tall.lines[0].box[3], plain.lines[0].box[3]);
  near(tall.lines[0].box[2], plain.lines[0].box[2] / 1.6);
  near(tall.fontSize, plain.fontSize / 1.6);
  // it wraps and shrinks by its drawn length
  const long = "Letters and postcards";
  const rows = (stretch, more) =>
    setIn(text({ field: "title", size: 0.12, stretch, ...more }), long);
  assert.ok(rows(3).lines.length < rows(1).lines.length);
  assert.ok(
    rows(2, { lines: 1 }).lines[0].box[3] >
      rows(1, { lines: 1 }).lines[0].box[3],
  );
  // and sizes an 'auto' part by it
  const part = (stretch) => {
    const gen = make(
      split("x", [
        ["auto", text({ field: "title", size: 0.05, stretch })],
        ["*", solid("b")],
      ]),
    );
    return gen
      .geometry(itemOf(gen, "Cup"), "poster")
      .regions.find((r) => r.type === "text").box[2];
  };
  near(part(2), part(1) / 2);
});

// the fills of the lines, and of the bars with their boxes, as an SVG draws them
const fillsOf = (svg) =>
  [...svg.matchAll(/<g transform="[^"]*" fill="([^"]*)"><use/g)].map(
    (m) => m[1],
  );
const barsOf = (svg) =>
  [
    ...svg.matchAll(
      /<rect x="([^"]*)" y="([^"]*)" width="([^"]*)" height="([^"]*)" fill="([^"]*)"/g,
    ),
  ]
    .slice(1) // the base under the text
    .map(([, x, y, w, h, colour]) => [colour, [x, y, w, h].map(Number)]);
const drawn = (node, title, options) => {
  const gen = make(node),
    item = itemOf(gen, title);
  return {
    svg: gen.draw(item, "poster", options).svg,
    hex: gen.colours(item.design),
    region: gen.geometry(item, "poster").regions.find((r) => r.type === "text"),
  };
};

test("a colour can count a text's lines, and a filling text's copies", () => {
  const lines = drawn(
    filling({ colour: cycleBy("line", "a", "b", "c") }),
    "Still life with cup",
  );
  const turn = (hex, slots, count) =>
    Array.from({ length: count }, (_, i) => hex[slots[i % slots.length]]);
  const count = lines.region.lines.length;
  assert.ok(count > 2);
  assert.deepEqual(fillsOf(lines.svg), turn(lines.hex, ["a", "b", "c"], count));
  assert.deepEqual(
    lines.region.lines.map((l) => l.colour),
    turn({ a: "a", b: "b", c: "c" }, ["a", "b", "c"], count),
  );
  // lines are counted on through the copies; copies one by one
  const twice = { lines: 2, repeat: 3, stretch: [0.1, 9] };
  const through = drawn(
    filling({ ...twice, colour: cycleBy("line", "a", "b", "c") }),
    "Red cup",
  );
  assert.deepEqual(
    fillsOf(through.svg),
    turn(through.hex, ["a", "b", "c"], through.region.lines.length),
  );
  const copied = drawn(
    filling({ ...twice, colour: cycleBy("copy", "a", "b") }),
    "Red cup",
  );
  assert.deepEqual(
    copied.region.lines.map((l) => l.colour),
    copied.region.lines.map((l) => ["a", "b"][(l.copy ?? 0) % 2]),
  );
  assert.ok(copied.region.lines.some((l) => l.colour === "b"));
  // any fit counts its lines, and is in its first copy
  const plain = (colour) =>
    drawn(text({ field: "title", size: 0.1, colour }), TITLES.at(-1));
  const wrapped = plain(cycleBy("line", "a", "b"));
  assert.ok(wrapped.region.lines.length > 1);
  assert.deepEqual(
    fillsOf(wrapped.svg),
    turn(wrapped.hex, ["a", "b"], wrapped.region.lines.length),
  );
  assert.deepEqual(
    new Set(fillsOf(plain(cycleBy("copy", "a", "b")).svg)),
    new Set([wrapped.hex.a]),
  );
  // null is the default colour, and a colour that counts nothing isn't given
  assert.equal(fillsOf(plain(cycleBy("line", null, "b")).svg)[0], "#161616");
  assert.ok(!("colour" in plain("a").region.lines[0]));
});

test("with `on`, each line takes its colour or `light`", () => {
  const own = { on: "base", light: "a" },
    gen = make(filling({ ...own, colour: cycleBy("line", "base", "ink") })),
    item = itemOf(gen, "Still life with cup"),
    { svg } = gen.draw(item, "poster"),
    hex = gen.colours(item.design);
  // the base can't be read on itself; ink on this base can
  const [first, second] = fillsOf(svg);
  assert.equal(first, hex.a);
  assert.ok([hex.ink, hex.a].includes(second));
  // a page finds the same from the slot geometry gives
  const { lines } = gen
    .geometry(item, "poster")
    .regions.find((r) => r.type === "text");
  assert.deepEqual(
    lines.map(({ colour }) => gen.textColour(item.design, { ...own, colour })),
    fillsOf(svg),
  );
});

test("a bar crosses the region behind each line, halfway to its neighbours", () => {
  const node = filling({ gap: 0.2, bar: cycleBy("line", "a", "b") }),
    { svg, hex, region } = drawn(node, "Still life with cup"),
    bars = barsOf(svg),
    { lines } = region;
  assert.equal(bars.length, lines.length);
  let from = 0;
  bars.forEach(([colour, [x, y, w, h]], i) => {
    assert.equal(colour, hex[i % 2 ? "b" : "a"]);
    assert.deepEqual([x, w], [0, W]);
    near(y, from);
    const { box } = lines[i],
      below = lines[i + 1]?.box;
    from = below ? (box[1] + box[3] + below[1]) / 2 : H;
    near(y + h, from);
  });
  // under every line, and kept without the text
  assert.ok(svg.lastIndexOf("<rect") < svg.indexOf("<use"));
  const bare = drawn(node, "Still life with cup", { paintText: false }).svg;
  assert.deepEqual(barsOf(bare), bars);
  // null draws none
  const other = drawn(
    filling({ bar: cycleBy("line", "a", null) }),
    "Still life with cup",
  );
  assert.equal(
    barsOf(other.svg).length,
    Math.ceil(other.region.lines.length / 2),
  );
  assert.equal(barsOf(drawn(filling({ bar: null }), "Cup").svg).length, 0);
  // it isn't read with another fit, and an optional text that is missing has none
  assert.equal(
    barsOf(drawn(text({ field: "title", bar: "a" }), "Cup").svg).length,
    0,
  );
  const gen = make(filling({ optional: true, bar: "a" }));
  const { svg: none } = gen.draw(
    gen.compose([{ id: "x" }]).collection[0],
    "poster",
  );
  assert.equal(barsOf(none).length, 0);
});

test("with `equal`, a bar is its line's share; a turned text's bars cross its lines", () => {
  const equal = {
    equal: true,
    gap: 0.25,
    stretch: [0.8, 1.1],
    bar: cycleBy("line", "a", "b"),
  };
  const bars = barsOf(drawn(filling(equal), "Still life with cup").svg);
  bars.forEach(([, [x, y, w, h]], i) => {
    near(x, 0);
    near(w, W);
    near(y, (i * H) / bars.length);
    near(h, H / bars.length);
  });
  const turned = barsOf(
    drawn(filling({ ...equal, rotate: 90 }), "Still life with cup").svg,
  );
  turned.forEach(([, [x, y, w, h]], i) => {
    near(y, 0);
    near(h, H);
    near(x + w, W - (i * W) / turned.length);
  });
});

test("neighbouring bars in one slot are drawn as one, so no seam shows", () => {
  const title = "Still life with cup";
  assert.deepEqual(
    barsOf(drawn(filling({ bar: "a" }), title).svg).map(([, box]) => box),
    [[0, 0, W, H]],
  );
  const { svg, hex, region } = drawn(
    filling({ repeat: 2, bar: cycleBy("copy", "a", "b") }),
    title,
  );
  assert.deepEqual(
    barsOf(svg).map(([colour]) => colour),
    Array.from({ length: (region.lines.at(-1).copy ?? 0) + 1 }, (_, i) =>
      i % 2 ? hex.b : hex.a,
    ),
  );
});

test("'line' and 'copy' count only in a text's colour and bar, whose slots are checked", () => {
  const refused = (node, message, extra) =>
    assert.throws(() => make(node, extra), message);
  const line = cycleBy("line", "a", "b");
  refused(
    solid(line),
    /cycle counts by "line", which isn't counted here; the counters here are depth; "line" is counted in a text's colour and bar$/,
  );
  refused(filling({ on: line }), /\.on\.by: cycle counts by "line"/);
  refused(
    filling({ size: cycleBy("copy", 1, 2) }),
    /\.size\.by: cycle counts by "copy"/,
  );
  refused(
    filling({ bar: cycleBy("column", "a", "b") }),
    /\.bar\.by: .*the counters here are line, copy, depth$/,
  );
  refused(fill("p"), /patterns\.p\.child\.colour\.by: cycle counts by "line"/, {
    patterns: { p: repeat({ symmetry: "c4" }, ground(line)) },
  });
  refused(
    filling({ bar: "z" }),
    /\.bar: "z" is not a colour slot here.*or null for none$/,
  );
  refused(
    filling({ colour: cycleBy("line", "a", "z") }),
    /\.colour: "z" is not a colour slot here.*or null for the default$/,
  );
});

test("filling options are checked when the generator is made", () => {
  const refused = (node, message) => assert.throws(() => make(node), message);
  for (const stretch of [0, -1, "1", [1], [0, 1], [2, 1], [1, 2, 3]])
    refused(
      filling({ stretch }),
      /\.stretch: text's stretch must be a number above 0, or \[least, most\]/,
    );
  for (const gap of [-1, -2, "0"])
    refused(filling({ gap }), /\.gap: text's gap must be a number above -1/);
  for (const repeat of [0, 1.5, 361, "yes"])
    refused(
      filling({ repeat }),
      /\.repeat: text's repeat must be true, false or a whole number from 1 to 360/,
    );
  for (const slight of ["and", [1]])
    refused(filling({ slight }), /\.slight: text's slight must be a list/);
  refused(filling({ equal: 1 }), /\.equal: text's equal must be true or false/);
  refused(filling({ fit: "fil" }), /use one of shrink, none, fill/);
  // a pair is for filling text
  for (const fit of [undefined, "none"])
    refused(
      text({ field: "title", fit, stretch: [1, 2] }),
      /\.stretch: a stretch of \[least, most\] is for text with fit: 'fill'/,
    );
  // a filling text has no length to size a part by, wherever the part reaches it
  for (const node of [filling(), over(solid("b"), filling())])
    refused(
      split("x", [
        ["auto", node],
        ["*", solid("b")],
      ]),
      /\.fit: a text with fit: 'fill' is as long as its region/,
    );
});

test("filling options given by values are checked when they are drawn", () => {
  const draw = (node, params) => {
    const gen = make(node);
    return gen.draw(itemOf(gen, "Cup", { params }), "poster", { id: "t" }).svg;
  };
  assert.equal(
    draw(filling({ repeat: param("n"), stretch: pick([0.5, 3]) }), { n: 2 }),
    draw(filling({ repeat: 2, stretch: [0.5, 3] })),
  );
  assert.throws(
    () => draw(filling({ gap: param("g") }), { g: -1 }),
    /text "title": text's gap must be a number above -1/,
  );
  assert.throws(
    () => draw(filling({ repeat: param("n") }), { n: 361 }),
    /text "title": text's repeat must be true, false or a whole number from 1 to 360, not 361/,
  );
  const either = text({ field: "title", fit: param("fit"), stretch: [1, 2] });
  assert.ok(draw(either, { fit: "fill" }));
  assert.throws(
    () => draw(either, { fit: "none" }),
    /text "title": a stretch of \[least, most\]/,
  );
  assert.throws(
    () =>
      draw(
        split("x", [["auto", text({ field: "title", fit: param("fit") })]]),
        { fit: "fill" },
      ),
    /text "title": a text with fit: 'fill' is as long as its region/,
  );
  // a value that isn't drawn with this fit isn't read
  assert.ok(draw(text({ field: "title", gap: pick(-1) })));
});

test("reads lists a param a filling option takes, and byVariant chooses a fit", () => {
  const gen = make(filling({ repeat: param("n") }));
  assert.deepEqual(Object.keys(gen.reads.poster.params), ["n"]);
  assert.deepEqual(Object.keys(make(filling()).reads.poster.params), []);
  const two = make(
    filling({ fit: byVariant({ loud: "fill", quiet: "shrink" }) }),
    { variants: { loud: {}, quiet: {} } },
  );
  const { collection } = two.compose(
    ["loud", "quiet"].map((variant) => ({
      id: variant,
      variant,
      text: { title: "Cup" },
    })),
  );
  const [loud, quiet] = collection.map((item) =>
    two.geometry(item, "poster").regions.at(-1),
  );
  assert.ok(loud.lines[0].stretch && quiet.fontSize);
});

// a stock and two inks, and what each prints: alone on the stock, and over each other
const [STOCK, PINK, TEAL] = ["#f6edc4", "#ff48b0", "#00838a"];
const channels = (hex) =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
const times = (...inks) =>
  inks.map(channels).reduce((p, c) => p.map((x, i) => (x * c[i]) / 255));
/** draws a layout in those inks, and gives the SVG, the PNG's rows and how many of its pixels have a colour */
const printed = async (node, title, options = {}) => {
  const gen = make(node, {
    palette: {
      colours: {
        butter: STOCK,
        pink: PINK,
        teal: TEAL,
        kelly: "#67b346",
        cobalt: "#1f6fe0",
      },
    },
    roles: accentRoles(2, { ink: "#161616" }),
  });
  const item = {
    id: "n1",
    text: { title },
    design: {
      base: "butter",
      accents: ["pink", "teal"],
      contrast: "kelly",
      seed: 1,
      patterns: {},
      windows: {},
    },
  };
  const { svg } = gen.draw(item, "poster", { id: "t", ...options }),
    rows = pixelRows(await toPng(svg));
  const share = (want, from = 0) => {
    let n = 0;
    for (const row of rows.slice(from))
      for (let x = 0; x < row.length; x += 4)
        if (want.every((c, i) => Math.abs(row[x + i] - c) <= 2)) n++;
    return n / (rows.length * W);
  };
  return { svg, share, region: gen.geometry(item, "poster").regions.at(-1) };
};
const inks = { colour: cycleBy("line", "a", "b"), gap: -0.1 };

test("a text's lines multiply where they overlap, and with 'all' on the stock too", async () => {
  const title = "Letters and postcards: four drawers";
  for (const [overprint, stock] of [
    ["inks", "#ffffff"],
    ["all", STOCK],
  ]) {
    const { share } = await printed(filling({ ...inks, overprint }), title);
    assert.ok(share(channels(STOCK)) > 0.1);
    assert.ok(share(times(PINK, stock)) > 0.1, `${overprint}: pink`);
    assert.ok(share(times(TEAL, stock)) > 0.1, `${overprint}: teal`);
    assert.ok(share(times(PINK, TEAL, stock)) > 0.01, `${overprint}: both`);
  }
  assert.deepEqual(times(PINK, STOCK).map(Math.round), [246, 67, 135]);
  // text of another fit prints as well, and a line without another over it as it is
  const plain = await printed(
    text({
      field: "title",
      size: 0.2,
      leading: 0.6,
      colour: cycleBy("line", "a", "b"),
      overprint: "inks",
    }),
    title,
  );
  assert.ok(plain.share(times(PINK, TEAL)) > 0.005);
  // false and null are none
  const without = await printed(filling(inks), title);
  for (const overprint of [false, null])
    assert.equal(
      (await printed(filling({ ...inks, overprint }), title)).svg,
      without.svg,
    );
});

test("bars are inks too, and a line in the base colour shows the stock through them", async () => {
  const { svg, share } = await printed(
    filling({
      equal: true,
      gap: 0.25,
      stretch: [0.8, 1.2],
      bar: cycleBy("line", "a", null),
      colour: cycleBy("line", "base", "b"),
      overprint: "inks",
    }),
    "Still life with cup",
  );
  assert.equal(svg.split("<mask ").length - 1, 3); // an ink each, and the base
  for (const c of [STOCK, PINK, TEAL]) assert.ok(share(channels(c)) > 0.05, c);
  assert.ok(share(times(PINK, TEAL)) < 0.001);
});

test("plates reach as far as the letters, past the region", async () => {
  // a region that ends well above the drawing's foot, with descenders below it
  const below = async (overprint) => {
    const { share, region } = await printed(
      box(
        { at: [0, 0], size: [1, 0.6] },
        filling({
          ...inks,
          pad: 0,
          case: "none",
          repeat: false,
          stretch: [0.5, 9],
          overprint,
        }),
      ),
      "gypsy",
    );
    const { box: line } = region.lines[0];
    assert.ok(line[1] + line[3] <= 0.6 * H + 0.01);
    return share(channels(PINK), 0.6 * H + 2);
  };
  const [plain, plates] = [await below(false), await below("inks")];
  assert.ok(plain > 0.01);
  near(plates, plain, 1e-3);
});

test("with `on`, a plate's letters take the colour they have without overprint", async () => {
  const on = { on: "a", colour: "ink", light: "base" };
  const plain = await printed(over(solid("a"), filling(on)), "Cup"),
    plates = await printed(
      over(solid("a"), filling({ ...on, overprint: "inks" })),
      "Cup",
    );
  for (const c of [STOCK, "#161616"])
    assert.ok(
      Math.abs(plain.share(channels(c)) - plates.share(channels(c))) < 0.01,
    );
});

test("with paintText: false, plates, bars and ids stay without the letters", async () => {
  const title = "Still life with cup";
  for (const options of [
    { ...inks, overprint: "all" },
    { ...inks, overprint: "inks", bar: cycleBy("line", "b", "a") },
    { colour: "base", bar: "a", overprint: "inks" },
    { ...inks, overprint: "all", opacity: 0.5 },
  ]) {
    const node = over(
        filling(options),
        cutout({ shape: "circle" }, solid("b")),
      ),
      whole = await printed(node, title),
      bare = await printed(node, title, { paintText: false });
    assert.ok(whole.svg.includes("<mask "));
    assert.equal(
      bare.svg,
      whole.svg
        .replace(/<defs>(?:<path id="[^"]+" d="[^"]*"\/>)+<\/defs>/, "")
        .replace(
          /<g transform="[^"]*" fill="[^"]*">(?:<use [^>]*>)+<\/g>/g,
          "",
        ),
    );
  }
});

test("a text's overprint is checked, and a value can give it", () => {
  assert.throws(
    () => make(filling({ overprint: "ink" })),
    /\.overprint: "ink" is not a choice for text's overprint; use one of inks, all/,
  );
  const gen = make(filling({ overprint: param("o") }));
  const draw = (o) =>
    gen.draw(itemOf(gen, "Cup", { params: { o } }), "poster").svg;
  assert.ok(draw("inks").includes("<mask ") && !draw(null).includes("<mask "));
  assert.throws(
    () => draw("some"),
    /"some" is not a choice for text's overprint/,
  );
});
