// `around` in a layout: it stacks its children as an `over` does, and the patterns of all but the last part round the cutouts
// the last one holds. The drawings are pinned with those of `perturb`, in test/perturb.snapshot.json.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as moquette from "../src/index.js";
import { pixelRows } from "./pixel.js";

const {
  around,
  border,
  box,
  createGenerator,
  cutout,
  cycle,
  fill,
  ground,
  layers,
  loadFont,
  lookup,
  over,
  param,
  panels,
  PATTERNS,
  perturb,
  range,
  repeat,
  shape,
  solid,
  split,
  subdivide,
  text,
} = moquette;

const colours = {
  base: "#1d2a6b",
  a: "#ff9f1c",
  b: "#f2ee6a",
  under: "#00ff00",
  c: "#e0368a",
  ink: "#000000",
};
const display = loadFont(
  readFileSync(new URL("../examples/fonts/Anton-Regular.ttf", import.meta.url)),
);
const dots = layers(
  ground("base"),
  repeat({ across: 4 }, shape("circle", { size: 0.7, colour: "a" })),
);
const maker = (layout, { pattern = dots, size = [160, 160], ...extra } = {}) =>
  createGenerator({
    palette: { colours },
    roles: Object.fromEntries(
      Object.keys(colours).map((n) => [n, { from: [n] }]),
    ),
    patterns: { p: pattern },
    fonts: { display },
    layouts: { one: layout },
    sizes: { one: size },
    ...extra,
  });
const itemOf = (gen, more = {}) => ({
  ...gen.compose([{ id: "x", text: { title: "Reading the tide" } }])
    .collection[0],
  ...more,
});
const drawn = (layout, { item, ...look } = {}) => {
  const gen = maker(layout, look);
  return gen.draw(itemOf(gen, item), "one", { id: "x" }).svg;
};
const geometryOf = (layout, { item, ...look } = {}) => {
  const gen = maker(layout, look);
  return gen.geometry(itemOf(gen, item), "one");
};

const p = () => fill("p");
const sheet = (opts = {}, child) =>
  cutout({ shape: "square", size: [0.6, 0.25], colour: "c", ...opts }, child);
const title = (opts = {}, more = {}) =>
  cutout(
    { shape: "square", size: "auto", ...opts },
    over(
      solid("c"),
      text({
        field: "title",
        font: "display",
        size: 0.14,
        lines: 3,
        pad: 0.05,
        align: "centre",
        valign: "middle",
        ...more,
      }),
    ),
  );
const parts = (layout, covered, look) =>
  assert.notEqual(drawn(layout, look), drawn(covered, look));
const covers = (layout, covered, look) =>
  assert.equal(drawn(layout, look), drawn(covered, look));

test("with nothing to part round, an around is the over's bytes", () => {
  const both = (opts, last, look) =>
    covers(
      around(opts, solid("b"), p(), last),
      over(solid("b"), p(), last),
      look,
    );
  both({ strength: 0 }, sheet());
  both({ strength: param("s") }, sheet(), { item: { params: { s: 0 } } });
  both({}, sheet({ when: false }));
  both({}, title({}, { optional: true }), { item: { text: {} } });
  both({}, title({}, { when: false }));
  // out of reach, too small to push, and a strip too thin to bend
  both({ reach: 0.05 }, sheet({ at: [3, 0.5], size: 0.2 }));
  both({}, sheet({ size: 0.004 }));
  both({}, sheet(), { size: [100, 7] });
  // no fill to part
  const plain = [panels({ slots: ["p"] }), border({ thickness: 9, slot: "p" })];
  covers(around({}, ...plain, sheet()), over(...plain, sheet()));
});

test("a sheet of a set size is parted round whether or not its text is there", () => {
  const label = (more) => title({ size: [0.6, 0.25] }, more);
  const patternOf = (last, look) => {
    const svg = drawn(around({}, p(), last), look);
    return svg
      .slice(svg.indexOf("<g clip-path"), svg.indexOf(colours.c))
      .replace(/x-\w+/g, "id");
  };
  const titled = patternOf(label());
  for (const [last, look] of [
    [label({ optional: true }), { item: { text: {} } }],
    [label({ when: false })],
  ]) {
    parts(around({}, p(), last), over(p(), last), look);
    assert.equal(patternOf(last, look), titled);
  }
});

test("a slide of rings round a turned sheet sized by its text is within its recorded number of characters", () => {
  const rings = layers(
    ground("base"),
    repeat(
      { lattice: "brick", across: 7, aspect: 0.5 },
      layers(
        ...[
          [1, "a"],
          [0.76, "base"],
          [0.52, "b"],
          [0.28, "base"],
        ].map(([size, colour]) => shape("circle", { size, colour })),
      ),
    ),
  );
  const svg = drawn(around({}, p(), title({ rotate: 3 })), {
    pattern: rings,
    size: [960, 540],
  });
  // raw, before any compression; a writer that says the same in less lowers this
  assert.ok(svg.length <= 94628, `${svg.length}`);
});

test("the sheet's own drawing is as in an over, after the patterns", () => {
  for (const last of [title(), title({ rotate: 12 }), sheet({ rotate: 30 })]) {
    // from the sheet's own clip on, but for the numbers its ids take
    const above = (layout) => {
      const svg = drawn(layout),
        at = svg.lastIndexOf("<", svg.lastIndexOf(colours.c));
      assert.ok(at > 0);
      return svg.slice(at).replace(/x-\w+/g, "id");
    };
    assert.equal(above(around({}, p(), last)), above(over(p(), last)));
  }
});

test("geometry is an over's but for the node's own region", () => {
  for (const last of [title(), title({ rotate: 12 }), over(sheet(), title())]) {
    const [parted, covered] = [around({}, p(), last), over(p(), last)].map(
      (layout) => geometryOf(layout),
    );
    const [own, ...rest] = parted.regions;
    const [ownOver, ...restOver] = covered.regions;
    assert.equal(own.type, "around");
    assert.deepEqual({ ...own, type: "over" }, ownOver);
    assert.deepEqual(rest, restOver);
  }
});

test("a longer title parts more of the pattern", () => {
  const layout = around({}, p(), title({}, { lines: 1 }));
  const width = (item) =>
    geometryOf(layout, { item }).regions.find((r) => r.type === "cutout")
      .box[2];
  const [short, long] = ["Tide", "Reading tides"].map((words) => ({
    text: { title: words },
  }));
  assert.ok(width(long) > width(short));
  assert.notEqual(
    drawn(layout, { item: long }).split("</defs>")[0],
    drawn(layout, { item: short }).split("</defs>")[0],
  );
});

test("what parts is every fill of the earlier children, however deep", () => {
  const places = {
    "in a box": (f) => box({ at: [0.1, 0.1], size: [0.8, 0.8] }, f),
    "in an over": (f) => over(solid("b"), f),
    "in a part": (f) =>
      split("y", [
        [0.5, f],
        ["*", solid("a")],
      ]),
    "in a table": (f) => lookup("n", { x: solid("a") }, f),
    "in a cutout": (f) => cutout({ shape: "circle", size: 0.9 }, f),
    "in a cutout's over": (f) =>
      cutout({ shape: "circle", size: 0.9, rotate: 20 }, over(solid("b"), f)),
    "in a perturb": (f) => perturb("wave", {}, f),
    "that overprints": (f) => ({ ...f, overprint: "all" }),
    faded: (f) => ({ ...f, opacity: 0.5 }),
  };
  for (const [name, place] of Object.entries(places))
    assert.notEqual(
      drawn(around({}, place(p()), sheet())),
      drawn(over(place(p()), sheet())),
      name,
    );
  // and not one in the last child
  covers(
    around({}, solid("b"), over(p(), sheet())),
    over(solid("b"), over(p(), sheet())),
  );
});

test("the sheets are the cutouts the last child reaches, but not one inside another", () => {
  const lasts = {
    "in a box": box({ at: [0.2, 0.2], size: [0.6, 0.6] }, sheet()),
    "in an over": over(over(), sheet()),
    "in a part": split("x", [
      [0.5, sheet()],
      ["*", over()],
    ]),
    "in a table": lookup("n", { v: over() }, sheet()),
  };
  for (const [name, last] of Object.entries(lasts))
    assert.notEqual(drawn(around({}, p(), last)), drawn(over(p(), last)), name);
  const within = (child) => drawn(around({}, p(), sheet({}, child)));
  const patternOf = (svg) => svg.slice(0, svg.lastIndexOf("<g clip-path"));
  assert.equal(
    patternOf(within(over(solid("c"), sheet({ size: 0.3 })))),
    patternOf(within(over(solid("c"), solid("c")))),
  );
});

/** how many pixels inside a shape, `by` units in from its outline, aren't the colour painted under the pattern */
const patternInside = async (layout, inside, size = [160, 160]) => {
  const rows = pixelRows(
    await moquette.toPng(drawn(layout, { size }), { width: size[0] * 2 }),
  );
  let seen = 0;
  const strays = [];
  rows.forEach((row, j) => {
    for (let i = 0; i < size[0] * 2; i++) {
      const at = [(i + 0.5) / 2, (j + 0.5) / 2];
      if (!inside(...at)) continue;
      seen++;
      const [r, g, b] = row.slice(4 * i, 4 * i + 3);
      if (r > 8 || g < 247 || b > 8) strays.push(at);
    }
  });
  assert.ok(seen > 100);
  return strays;
};
test("none of the pattern is drawn inside a sheet that has no colour of its own", async () => {
  const clear = (opts) =>
    around(
      {},
      solid("under"),
      p(),
      cutout({ shape: "square", ...opts }, over()),
    );
  const turned = (degrees, w, h) => {
    const t = (degrees * Math.PI) / 180;
    return (x, y) => {
      const [u, v] = [x - 80, y - 80],
        a = u * Math.cos(t) + v * Math.sin(t),
        b = v * Math.cos(t) - u * Math.sin(t);
      return Math.abs(a) < w / 2 - 1.5 && Math.abs(b) < h / 2 - 1.5;
    };
  };
  for (const degrees of [0, 3, 40])
    assert.deepEqual(
      await patternInside(
        clear({ size: [0.6, 0.25], rotate: degrees }),
        turned(degrees, 96, 40),
      ),
      [],
    );
  assert.deepEqual(
    await patternInside(
      clear({ shape: "circle", size: 0.5 }),
      (x, y) => (x - 80) ** 2 + (y - 80) ** 2 < 38.5 ** 2,
    ),
    [],
  );
  // each film of a fill that overprints
  for (const overprint of ["inks", "all"])
    assert.deepEqual(
      await patternInside(
        around(
          {},
          solid("under"),
          fill("p", { overprint }),
          cutout({ shape: "square", size: [0.6, 0.25] }, over()),
        ),
        turned(0, 96, 40),
      ),
      [],
    );
});

test("sheets that lie across each other or close together keep their own outlines", async () => {
  const bar = (at, rotate) =>
    cutout({ shape: "square", at, size: [0.7, 0.15], rotate, colour: "c" });
  for (const last of [
    over(bar([0.5, 0.5], 30), bar([0.5, 0.5], -30)),
    over(bar([0.5, 0.4], 0), bar([0.5, 0.58], 0)),
  ]) {
    const svg = drawn(around({}, solid("under"), p(), last)),
      rows = pixelRows(await moquette.toPng(svg, { width: 480 }));
    // what is painted under the pattern shows nowhere beside them
    let shown = 0;
    for (const row of rows)
      for (let i = 0; i < 480; i++)
        if (row[4 * i] < 60 && row[4 * i + 1] > 200 && row[4 * i + 2] < 60)
          shown++;
    assert.equal(shown, 0);
  }
});

test("nothing beyond the reach moves, and the copies there are kept", async () => {
  const size = [320, 320],
    label = sheet({ at: [0.2, 0.2], size: [0.25, 0.15] });
  const look = { size, pattern: PATTERNS.seigaiha };
  const [parted, covered] = [
    around({ reach: 0.1 }, p(), label),
    over(p(), label),
  ].map((layout) => drawn(layout, look));
  const uses = (svg) => svg.split("<use").length - 1;
  assert.ok(uses(parted) > uses(covered) / 2);
  const [x, y] = await Promise.all(
    [parted, covered].map(async (svg) =>
      pixelRows(await moquette.toPng(svg, { width: 320 })),
    ),
  );
  // the sheet is 80 by 48 about 64, 64
  let differ = 0,
    near = 0;
  x.forEach((row, j) => {
    for (let i = 0; i < 320; i++) {
      const far = i > 64 + 40 + 34 || j > 64 + 24 + 34,
        off = [0, 1, 2].some(
          (k) => Math.abs(row[4 * i + k] - y[j][4 * i + k]) > 64,
        );
      if (off) far ? differ++ : near++;
    }
  });
  assert.equal(differ, 0);
  assert.ok(near > 100);
});

test("strength and reach outside their range count as the nearest end", () => {
  const given = (name, n) =>
    drawn(around({ [name]: param("n") }, p(), sheet()), {
      item: { params: { n } },
    });
  assert.equal(given("strength", 4), given("strength", 1));
  assert.equal(given("strength", -1), given("strength", 0));
  assert.equal(given("reach", 9), given("reach", 2));
  assert.equal(given("reach", 0), given("reach", 0.05));
  assert.notEqual(given("reach", 0.3), given("reach", 0.6));
  assert.throws(
    () => given("strength", "much"),
    /layout "one": layouts\.one: around's strength must be a number, not "much"/,
  );
  assert.equal(
    drawn(around({}, p(), sheet())),
    drawn(around({ strength: 0.5, reach: 0.4 }, p(), sheet())),
  );
});

test("an around in place of an over moves no random value", () => {
  const random = repeat(
    { across: 3 },
    shape("circle", { size: range(0.3, 0.9), colour: moquette.pick("a", "b") }),
  );
  const far = (node) =>
    drawn(
      split("x", [
        [range(0.3, 0.7), node],
        ["*", p()],
      ]),
      { pattern: random },
    );
  const label = sheet({ size: range(0.2, 0.5), rotate: range(-9, 9) });
  assert.equal(far(around({ strength: 0 }, p(), label)), far(over(p(), label)));
  assert.deepEqual(
    geometryOf(around({ strength: range(0.4, 0.6) }, p(), label)).regions.slice(
      1,
    ),
    geometryOf(over(p(), label)).regions.slice(1),
  );
});

test("a perturb round the fill or in its pattern comes first, and the sheet's outline isn't bent", () => {
  const comb = (x) => perturb("comb", {}, x);
  assert.equal(
    drawn(around({}, comb(p()), sheet())),
    drawn(around({}, p(), sheet()), { pattern: comb(dots) }),
  );
  parts(around({}, comb(p()), sheet()), over(comb(p()), sheet()));
});

test("an inner around's sheets push before the outer's", () => {
  const [one, two] = [
    sheet({ at: [0.4, 0.4], size: 0.3 }),
    sheet({ at: [0.6, 0.6], size: 0.3 }),
  ];
  const patternOf = (svg) => svg.slice(0, svg.indexOf(colours.c));
  assert.equal(
    patternOf(drawn(around({}, around({}, p(), one), two))),
    patternOf(drawn(around({}, p(), over(one, two)))),
  );
});

test("placeholders and unpainted text part the pattern the same", () => {
  const gen = maker(around({}, p(), title())),
    item = itemOf(gen),
    pattern = (opts) => {
      const { svg } = gen.draw(item, "one", { id: "x", ...opts });
      return svg
        .slice(svg.indexOf("<g clip-path"), svg.indexOf(colours.c))
        .replace(/x-\w+/g, "id");
    };
  assert.equal(pattern({ paintText: false }), pattern({ placeholders: true }));
  assert.ok(pattern({ paintText: false }).length > 1000);
});

test("reads counts what the options read, and a fixed layout takes no param in them", () => {
  const layout = around({ strength: param("s") }, p(), sheet());
  assert.ok(maker(layout).reads.one.params.s);
  const fixed = {
    one: {
      colours: Object.fromEntries(Object.keys(colours).map((n) => [n, n])),
      patterns: { p: "p" },
      seed: 1,
    },
  };
  assert.throws(() => maker(layout, { fixed }), /strength.*param/);
});

test("each wrong around is refused, by its place", () => {
  const refused = (layout, wanted, look) =>
    assert.throws(
      () => maker(layout, look),
      (e) => {
        assert.ok(e.message.includes(wanted), e.message);
        return true;
      },
    );
  refused(
    around({}, sheet()),
    "layouts.one.children: around takes the patterns and then, last, what they part round",
  );
  const none =
    "layouts.one.children[1]: around's last child holds no cutout to part round; a text or a solid needs a cutout round it";
  refused(around({}, p(), solid("a")), none);
  refused(around({}, p(), text({ field: "title", font: "display" })), none);
  refused(around({}, sheet(), over(solid("a"), p())), none);
  refused(
    around({ strength: 1.2 }, p(), sheet()),
    "layouts.one.strength: around's strength must be a number from 0 to 1, not 1.2",
  );
  refused(
    around({ reach: moquette.pick(0.4, 0.01) }, p(), sheet()),
    "around's reach must be a number from 0.05 to 2, not 0.01",
  );
  refused(around({ strength: "all" }, p(), sheet()), "from 0 to 1");
  refused(around({ round: 2 }, p(), sheet()), "round");
  refused(
    p(),
    "around can't stand inside a pattern: its sheet belongs to the layout",
    {
      pattern: layers(
        ground("a"),
        around({}, ground(cycle("a", "b")), cutout({ shape: "circle" })),
      ),
    },
  );
  // a table some of whose entries hold a cutout is allowed
  maker(around({}, p(), lookup("n", { x: solid("a") }, sheet())));
});

test("a parted drawing of a grid of blocks is cut along the grid first", () => {
  const blocks = subdivide({ depth: 3, ruleColour: "c" }, dots);
  const [gridded, without] = [{ grid: [3, 5] }, {}].map((opts) =>
    drawn(around({}, fill("p", opts), sheet()), { pattern: blocks }),
  );
  assert.notEqual(gridded, without);
});
