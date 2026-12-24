// A cutout's duotone (#198): a run of two or more colour slots from shadows to highlights, `darkFirst`, the end chosen by
// contrast, the runs a value gives, what is refused and when, and the pixels toPng draws.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createGenerator,
  cutout,
  cycle,
  fill,
  lookup,
  once,
  over,
  param,
  pick,
  range,
  split,
  toPng,
} from "../src/index.js";
import { tonesOf } from "../src/colour.js";
import { pixel } from "./pixel.js";
import { accentRoles } from "./look-roles.js";

const HEX = {
  red: "#dd3333",
  blue: "#3366cc",
  sand: "#eeeedd",
  teal: "#008888",
  plum: "#663366",
  ink: "#111111",
  paper: "#fafafa",
};
const { ink, paper, ...colours } = HEX;
// `a` is red, lighter than `b`, blue
const design = {
  base: "sand",
  accents: ["red", "blue"],
  contrast: "teal",
  patterns: {},
  seed: 1,
};
const look = (layout) => ({
  palette: {
    colours,
  },
  roles: accentRoles(2, { ink, paper, black: "#000000", white: "#ffffff" }),
  sizes: { cover: [256, 256] },
  layouts: { cover: layout },
});
const picture = (duotone) =>
  cutout({ shape: "square", size: 1, content: "photo", duotone });
const make = (duotone) => createGenerator(look(picture(duotone)));
const draw = (duotone, { params, accents = design.accents } = {}) =>
  make(duotone).draw(
    {
      id: "one",
      content: { photo: "https://x.test/a.png" },
      params,
      design: { ...design, accents },
    },
    "cover",
  ).svg;
const tables = (svg) =>
  [...svg.matchAll(/tableValues="([^"]*)"/g)].map((m) => m[1]);
const channels = (hex) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** the three tables a run of palette colours is written as */
const written = (...names) =>
  [0, 1, 2].map((i) =>
    names
      .map((n) => Math.round((channels(HEX[n])[i] / 255) * 1000) / 1000)
      .join(" "),
  );
const a = "red",
  b = "blue",
  base = "sand";

test("a run of two slots draws the SVG moquette 0.4 drew, ids included", () => {
  assert.match(
    draw(["ink", "paper"]),
    /<filter id="([^"]*)-1" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"\/><feComponentTransfer><feFuncR type="table" tableValues="0\.067 0\.98"\/><feFuncG type="table" tableValues="0\.067 0\.98"\/><feFuncB type="table" tableValues="0\.067 0\.98"\/><\/feComponentTransfer><\/filter><clipPath id="\1-0">.*<image [^>]* filter="url\(#\1-1\)"\/>/,
  );
});

test("a longer run writes one number per colour in each table, and nothing else", () => {
  const without = (svg) => svg.replace(/tableValues="[^"]*"/g, "");
  const two = draw(["ink", "paper"]);
  for (const [run, names] of [
    [
      ["ink", "base", "paper"],
      ["ink", base, "paper"],
    ],
    [
      ["ink", "base", "base", "paper"],
      ["ink", base, base, "paper"],
    ],
    [
      ["ink", "a", "b", "contrast", "base", "paper"],
      ["ink", a, b, "teal", base, "paper"],
    ],
  ]) {
    const svg = draw(run);
    assert.deepEqual(tables(svg), written(...names));
    assert.equal(without(svg), without(two));
  }
});

test("darkFirst gives its slots darkest first by each design's colours", () => {
  const df = { darkFirst: ["a", "b"] };
  assert.deepEqual(tables(draw(["ink", df])), written("ink", b, a));
  assert.deepEqual(
    tables(draw(["ink", df], { accents: ["blue", "red"] })),
    written("ink", b, a),
  );
  // at the start, as the whole run, and more than once; the slots outside keep their places
  assert.deepEqual(tables(draw([df, "paper"])), written(b, a, "paper"));
  assert.deepEqual(tables(draw([df])), written(b, a));
  assert.deepEqual(
    tables(draw(["paper", df, "ink", { darkFirst: ["paper", "base", "ink"] }])),
    written("paper", b, a, "ink", "ink", base, "paper"),
  );
});

test("darkFirst sorts by luminance, and equal luminances keep the order written", () => {
  // #0000ff has the lower luminance, though its channels sum to more than #4a4a00's
  const g = createGenerator({
    ...look(picture([{ darkFirst: ["olive", "blue"] }])),
    palette: { colours },
    roles: accentRoles(3, { ink, olive: "#4a4a00", blue: "#0000ff" }),
  });
  const drawn = (gen) =>
    tables(
      gen.draw({ id: "one", content: { photo: "/a.png" }, design }, "cover")
        .svg,
    );
  assert.deepEqual(drawn(g), ["0.29 0", "0.29 0", "0 1"]);
  // a colour written in two cases has one luminance, and shows the order
  const hexes = { x: "#aabbcc", y: "#AABBCC", ink };
  const order = (...darkFirst) => tonesOf((s) => hexes[s], [{ darkFirst }]);
  assert.deepEqual(order("x", "y", "ink"), [ink, "#aabbcc", "#AABBCC"]);
  assert.deepEqual(order("y", "ink", "x"), [ink, "#AABBCC", "#aabbcc"]);
});

test("an end chosen by contrast is measured against the run's other end", () => {
  // teal and plum stand off paper; sand doesn't
  assert.deepEqual(
    tables(draw([["base", "contrast"], "a", "paper"])),
    written("teal", a, "paper"),
  );
  // base stands off the neighbour, a, but the other end is paper
  assert.deepEqual(
    tables(draw(["paper", "a", ["base", "ink"]])),
    written("paper", a, "ink"),
  );
  // none reaches 3: the one with the most
  assert.deepEqual(
    tables(draw(["paper", "a", ["paper", "base"]])),
    written("paper", a, base),
  );
  // against a darkFirst, its outermost colour: the darkest at the start, the lightest at the end
  const df = { darkFirst: ["paper", "ink"] };
  assert.deepEqual(
    tables(draw([df, ["ink", "base"]])),
    written("ink", "paper", base),
  );
  assert.deepEqual(
    tables(draw([["base", "ink"], df])),
    written("ink", "ink", "paper"),
  );
  // a list of one slot
  assert.deepEqual(
    tables(draw(["ink", "a", ["base"]])),
    written("ink", a, base),
  );
});

test("the whole run can be a value; false and null leave the image in its own colours", () => {
  const byTones = lookup(
    "tones",
    {
      light: [{ darkFirst: ["a", "b"] }, "paper"],
      plain: false,
      none: null,
      given: param("run"),
    },
    ["ink", { darkFirst: ["a", "b"] }],
  );
  const drawn = (params) => tables(draw(byTones, { params }));
  assert.deepEqual(drawn(), written("ink", b, a));
  assert.deepEqual(drawn({ tones: "light" }), written(b, a, "paper"));
  assert.deepEqual(drawn({ tones: "plain" }), []);
  assert.deepEqual(drawn({ tones: "none" }), []);
  assert.deepEqual(
    drawn({ tones: "given", run: ["ink", "base", "paper"] }),
    written("ink", base, "paper"),
  );
  for (const none of [false, null, undefined])
    assert.doesNotMatch(draw(none), /<filter|filter=/);
  const run = ["ink", "a", "paper"];
  for (const v of [pick(run, run), once(run), once(pick(run, run), "k")])
    assert.deepEqual(tables(draw(v)), written("ink", a, "paper"));
});

const df = (x) => ({ darkFirst: x });
// a malformed run, where in the run it is refused, and the message
const REFUSED = [
  ["ink", "", /list of two or more colour slots/],
  [true, "", /list of two or more/],
  [0, "", /list of two or more/],
  ["", "", /list of two or more/],
  [{ dark: "ink" }, "", /list of two or more/],
  [df(["a", "b"]), "", /list of two or more/],
  [[], "", /list of two or more/],
  [["ink"], "", /list of two or more/],
  [[["ink", "a"]], "", /list of two or more/],
  [["ink", null], "[1]", /a tone must be a colour slot/],
  [["ink", false, "paper"], "[1]", /a tone must be/],
  [["ink", { darkfirst: ["a", "b"] }], "[1]", /a tone must be/],
  [["ink", []], "[1]", /one or more colour slots/],
  [["ink", ["a", null]], "[1]", /one or more colour slots/],
  [["ink", ["a", df(["a", "b"])]], "[1]", /one or more colour slots/],
  [["ink", ["a", "b"], "paper"], "[1]", /only be the first or the last/],
  [
    [
      ["ink", "a"],
      ["a", "b"],
    ],
    "[1]",
    /only one end/,
  ],
  [[["ink", "a"], "b", ["a", "b"]], "[2]", /only one end/],
  [["ink", df(["a"])], "[1].darkFirst", /two or more colour slots/],
  [["ink", df("a")], "[1].darkFirst", /two or more colour slots/],
  [[df([])], "[0].darkFirst", /two or more colour slots/],
  [["ink", df(["a", null])], "[1].darkFirst", /two or more colour slots/],
  [["ink", df(["a", ["b"]])], "[1].darkFirst", /two or more colour slots/],
  [["ink", { ...df(["a", "b"]), by: "x" }], "[1]", /no other key.*"by"/],
  [["ink", "nope"], "[1]", /"nope" is not a colour slot here/],
  [["ink", ["a", "nope"]], "[1]", /"nope" is not a colour slot here/],
  [["ink", df(["a", "nope"]), "paper"], "[1]", /"nope" is not a colour slot/],
];
const refusedAt = (path, message) => (e) => {
  assert.ok(e.message.startsWith(`${path}: `), `${e.message}, at ${path}`);
  assert.match(e.message, message);
  return true;
};

test("a malformed run, or a slot the look lacks, is refused when the generator is made, naming the path", () => {
  // the slots it could name are listed, without null, which is refused as a tone
  assert.throws(
    () => make(["ink", "nope"]),
    /: "nope" is not a colour slot here; the colour slots are base, a, b, contrast, ink, paper, black, white$/,
  );
  for (const [run, at, message] of REFUSED) {
    assert.throws(
      () => make(run),
      refusedAt(`layouts.cover.duotone${at}`, message),
      JSON.stringify(run),
    );
    // in a run inside a value, and in a value inside a value, whether or not an item takes it
    const nested = lookup(
      "tones",
      { x: pick(["ink", "a"], once(param("run", run))) },
      ["ink", "a"],
    );
    if (!Array.isArray(run) && !run) continue; // false-like constants are covered above
    assert.throws(
      () => make(nested),
      refusedAt(
        `layouts.cover.duotone.values["x"].values[1].of.otherwise${at}`,
        message,
      ),
      JSON.stringify(run),
    );
  }
  assert.throws(
    () =>
      createGenerator(
        look(
          split("x", [
            [0.5, over(picture(["ink"]))],
            ["*", fill("p")],
          ]),
        ),
      ),
    /^Error: layouts\.cover\.parts\[0\]\[1\]\.children\[0\]\.duotone: /,
  );
});

test("an entry of a run can't be a value, nor can a value that gives no run", () => {
  assert.throws(
    () => make(["ink", param("tone")]),
    refusedAt("layouts.cover.duotone[1]", /a tone must be/),
  );
  assert.throws(
    () => make(["ink", lookup("t", { x: "a" }, "b")]),
    refusedAt("layouts.cover.duotone[1]", /a tone must be/),
  );
  assert.throws(
    () => make(range(0, 1)),
    refusedAt("layouts.cover.duotone", /list of two or more/),
  );
  assert.throws(() => make(cycle(["ink", "a"])), /counts by "column"/);
});

test("without a palette, a malformed run is refused and its slots aren't checked", () => {
  const { palette, roles, ...plain } = look(picture(["ink", "nope"]));
  createGenerator(plain);
  assert.throws(
    () => createGenerator({ ...plain, layouts: { cover: picture(["ink"]) } }),
    /layouts\.cover\.duotone: /,
  );
});

test("a run from a param is checked when it is drawn, naming the layout", () => {
  for (const [run, at, message] of REFUSED)
    assert.throws(
      () => draw(param("run"), { params: { run } }),
      (e) => {
        assert.ok(
          e.message.includes(`layout "cover": duotone${at}: `),
          e.message,
        );
        assert.match(e.message, message);
        return true;
      },
      JSON.stringify(run),
    );
  for (const run of [false, null])
    assert.deepEqual(tables(draw(param("run"), { params: { run } })), []);
});

test("reads counts the params in a run, changes lists the item a changed run redraws, and nothing is recorded", () => {
  const g = make(lookup("tones", { x: param("run", ["ink", "a"]) }, false));
  const { params } = g.reads.cover;
  assert.deepEqual(Object.keys(params).sort(), ["run", "tones"]);
  const item = { id: "one", content: { photo: "/a.png" }, design };
  const from = make(["ink", "a", "b"]),
    to = make(["ink", { darkFirst: ["a", "b"] }]);
  assert.deepEqual(
    to.changes([item], from).items.map((i) => i.id),
    ["one"],
  );
  const [plain] = make(undefined).compose([{ id: "one" }]).collection;
  assert.deepEqual(to.compose([{ id: "one" }]).collection[0], plain);
});

test("toPng draws a grey ramp through three and four tones", async () => {
  const steps = 16;
  const ramp = await toPng(
    `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">${Array.from(
      { length: steps },
      (_, i) => {
        const v = i * 17;
        return `<rect x="${i * 16}" width="16" height="256" fill="rgb(${v},${v},${v})"/>`;
      },
    ).join("")}</svg>`,
  );
  const photo = `data:image/png;base64,${Buffer.from(ramp).toString("base64")}`;
  const drawn = (duotone) =>
    toPng(
      make(duotone).draw({ id: "one", content: { photo }, design }, "cover")
        .svg,
    );
  // the greys the image is made into, as resvg rounds them
  const greys = await drawn(["black", "white"]);
  for (const [run, names] of [
    [
      ["ink", "base", "paper"],
      ["ink", base, "paper"],
    ],
    [
      ["ink", { darkFirst: ["a", "b"] }, "paper"],
      ["ink", b, a, "paper"],
    ],
  ]) {
    const png = await drawn(run);
    const stops = names.map((n) => channels(HEX[n]));
    for (let x = 4; x < 256; x += 8) {
      const [grey] = pixel(greys, x, 128);
      const at = (grey / 255) * (stops.length - 1),
        k = Math.min(Math.floor(at), stops.length - 2);
      const want = stops[k].map((c, i) => c + (at - k) * (stops[k + 1][i] - c));
      pixel(png, x, 128)
        .slice(0, 3)
        .forEach((c, i) => {
          assert.ok(
            Math.abs(c - want[i]) <= 1.5,
            `${JSON.stringify(run)} at grey ${grey}: ${c}, expected ${want[i]}`,
          );
        });
    }
  }
});
