import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  loadFont,
  toPng,
  param,
  lookup,
  byVariant,
  cycle,
  cycleBy,
  pick,
  range,
  chance,
  step,
  split,
  fill,
  solid,
  over,
  edge,
  cutout,
  panels,
  border,
  anchor,
  box,
  text,
  layers,
  ground,
  shape,
  line,
  repeat,
  concentric,
  rays,
  turn,
  skew,
  subdivide,
  ref,
} from "../src/index.js";
import { pixel } from "./pixel.js";
import { accentRoles } from "./look-roles.js";

// `opacity` fades a node, drawn whole, as one piece: on every node that draws, in layouts and in patterns
const palette = {
  colours: {
    vermilion: "#d23c2a",
    ochre: "#d9a227",
    teal: "#1f6f78",
    navy: "#1d2f5a",
    sage: "#9db39a",
    rose: "#e7a4a0",
    plum: "#5b2a4e",
  },
};
const inks = {
  ink: "#141414",
  paper: "#ffffff",
  red: "#ff0000",
  blue: "#0000ff",
};
const font = loadFont(
  readFileSync(
    new URL("../examples/fonts/Gloock-Regular.ttf", import.meta.url),
  ),
);
const make = (layout, patterns = {}, extra = {}) =>
  createGenerator({
    palette,
    roles: accentRoles(3, inks),
    patterns: { plain: ground("blue"), ...patterns },
    slots: { face: [Object.keys(patterns)[0] ?? "plain"] },
    layouts: { tile: layout },
    fonts: { sans: font },
    sizes: { tile: [100, 100] },
    ...extra,
  });
const draw = (gen, item = {}, layout = "tile") => {
  const [composed] = gen.compose([{ id: "x", ...item }]).collection;
  return gen.draw(composed, layout, { id: "t" });
};
const svgOf = (layout, patterns, extra, item) =>
  draw(make(layout, patterns, extra), item).svg;
// the one pattern `p`, drawn in the whole tile
const pattern = (p, more = {}, item) =>
  svgOf(fill("face"), { p, ...more }, {}, item);
const opacities = (svg) =>
  [...svg.matchAll(/<g opacity="([^"]+)">/g)].map((m) => Number(m[1]));
const near = (a, b, within, what) =>
  a.forEach((c, i) => {
    assert.ok(Math.abs(c - b[i]) <= within, `${what}: ${a} is not ${b}`);
  });

const dot = shape("circle", { colour: "red", size: 0.5 });
const PATTERN_NODES = {
  ground: ground("red"),
  shape: dot,
  line: line(
    [
      [-0.4, 0],
      [0.4, 0],
    ],
    { colour: "red" },
  ),
  layers: layers(ground("paper"), dot),
  repeat: repeat({ across: 3 }, dot),
  concentric: concentric({ from: 0.5, step: 0.2 }, dot),
  rays: rays({ count: 5, colour: "red" }),
  turn: turn(30, ground("red")),
  skew: skew(30, ground("red")),
  subdivide: subdivide({ depth: 2 }, ground("red")),
  ref: ref("plain", { depth: 1 }),
};
const LAYOUT_NODES = {
  split: split("x", [
    [0.5, solid("red")],
    ["*", solid("blue")],
  ]),
  fill: fill("face"),
  solid: solid("red"),
  over: over(solid("red"), solid("blue")),
  edge: edge({ colour: "red" }),
  cutout: cutout({ shape: "circle", colour: "red" }),
  panels: panels({ slots: ["face"] }),
  border: border({ slot: "face" }),
  text: text({ field: "title" }),
  box: box({ at: [0, 0], size: [0.5, 0.5] }, solid("red")),
};

test("every node that draws takes opacity: a group round its whole drawing; 1 and 0 write no group", () => {
  const check = (kind, node, drawIt) => {
    const plain = drawIt(node);
    assert.equal(opacities(plain).length, 0, kind);
    assert.equal(drawIt({ ...node, opacity: 1 }), plain, `${kind} at 1`);
    const half = drawIt({ ...node, opacity: 0.5 });
    assert.deepEqual(opacities(half), [0.5], kind);
    const ends = (svg) => svg.replaceAll("</g>", "");
    assert.equal(
      ends(half).replace('<g opacity="0.5">', ""),
      ends(plain),
      `${kind} at .5 is the same drawing in a group`,
    );
    const none = drawIt({ ...node, opacity: 0 });
    assert.equal(opacities(none).length, 0, `${kind} at 0`);
    assert.doesNotMatch(
      none.replace(/<clipPath.*?<\/clipPath>/g, ""),
      /<(path|rect|use)/,
      `${kind} at 0 paints nothing`,
    );
  };
  for (const [kind, node] of Object.entries(PATTERN_NODES))
    check(kind, node, (n) => pattern(n));
  for (const [kind, node] of Object.entries(LAYOUT_NODES))
    check(kind, node, (n) =>
      svgOf(n, { p: ground("red") }, {}, { text: { title: "Ab" } }),
    );
});

test("a value gives opacity, by cell in a pattern and by item in a layout; outside 0 to 1 it counts as 0 or 1", () => {
  const cells = opacities(
    pattern(repeat({ across: 4 }, { ...dot, opacity: range(0.3, 0.9) })),
  );
  assert.ok(new Set(cells).size > 8);
  assert.ok(cells.every((o) => o >= 0.3 && o <= 0.9));
  assert.deepEqual(
    new Set(
      opacities(
        pattern(
          repeat({ across: 4 }, { ...dot, opacity: cycle(0.2, 0.4, 0.6) }),
        ),
      ),
    ),
    new Set([0.2, 0.4, 0.6]),
  );
  const gen = make(
    solid("red", { opacity: lookup("faded", { true: 0.25 }, param("o", 1)) }),
  );
  const at = (params) => opacities(draw(gen, { params }).svg);
  assert.deepEqual(at({ faded: true }), [0.25]);
  assert.deepEqual(at({ o: 0.12345 }), [0.123]);
  assert.equal(draw(gen, { params: { o: 7 } }).svg, draw(gen).svg);
  assert.doesNotMatch(draw(gen, { params: { o: -2 } }).svg, /ff0000/);
  assert.deepEqual(gen.reads.tile.params, {
    faded: { required: false, values: ["true"] },
    o: { required: false, default: 1 },
  });
  assert.throws(() => at({ o: "half" }), /solid's opacity must be a number/);
  assert.throws(
    () =>
      pattern({ ...dot, opacity: param("o") }, {}, { params: { o: "half" } }),
    /shape's opacity must be a number/,
  );
});

test("a constant opacity outside 0 to 1 is refused when the generator is made; an anchor takes none", () => {
  const refused = (node, message) => {
    assert.throws(() => make(node), message);
  };
  for (const o of [-0.1, 1.5, "half", null, true, Number.NaN]) {
    refused(
      solid("red", { opacity: o }),
      /layouts\.tile\.opacity: solid's opacity must be a number from 0 to 1/,
    );
    refused(
      text({ field: "title", opacity: o }),
      /layouts\.tile\.opacity: text's opacity must be a number from 0 to 1/,
    );
    assert.throws(
      () => make(fill("face"), { p: { ...dot, opacity: o } }),
      /patterns\.p\.opacity: shape's opacity must be a number from 0 to 1/,
    );
  }
  refused(solid("red", { opacity: pick(0.5, 2) }), /from 0 to 1, not 2/);
  refused(solid("red", { opacity: param("o", -1) }), /from 0 to 1, not -1/);
  refused(solid("red", { opacity: chance(0.5) }), /from 0 to 1, not true/);
  refused({ ...anchor("a"), opacity: 0.5 }, /"anchor" has no option "opacity"/);
  refused(
    solid("red", { opacity: cycleBy("row", 0.2, 0.4) }),
    /opacity\.by: cycle counts by "row"/,
  );
  // a range or a step whose results reach past the bounds isn't refused
  make(solid("red", { opacity: range(-1, 2) }));
  make(fill("face"), {
    p: repeat({}, { ...dot, opacity: step(1, -0.3) }),
  });
  // a fixed design's layout reads nothing of the item
  const design = make(fill("face"), { p: dot }).compose([{ id: "x" }])
    .collection[0].design;
  assert.throws(
    () =>
      make(
        fill("face", { opacity: param("o", 1) }),
        { p: dot },
        { fixed: { tile: design } },
      ),
    /param.*fixed design, which reads nothing of the item/,
  );
});

test("at 0, anchors, required fields and geometry are as at 1, and what is left out is used by nothing after it", () => {
  const layout = (opacity) =>
    over(
      { ...box({ at: [0, 0], size: [1, 0.5] }, text({ field: "a" })), opacity },
      { ...solid("red", { anchor: "sheet" }), opacity },
      box({ at: [0, 0.5], size: [1, 0.5] }, text({ field: "a" })),
    );
  const [none, whole] = [0, 1].map((o) => make(layout(o)));
  const item = { text: { a: "aa" } };
  assert.deepEqual(draw(none, item).anchors, draw(whole, item).anchors);
  assert.deepEqual(none.reads, whole.reads);
  assert.throws(() => draw(none), /"a"/);
  const [composed] = none.compose([{ id: "x", ...item }]).collection;
  assert.deepEqual(
    none.geometry(composed, "tile"),
    whole.geometry(composed, "tile"),
  );
  const used = (svg) => {
    const ids = new Set([...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    const uses = [...svg.matchAll(/(?:href="#|url\(#)([^")]+)/g)];
    assert.ok(uses.length);
    for (const [, id] of uses) assert.ok(ids.has(id), `${id} is in the SVG`);
  };
  used(draw(none, item).svg);
  // the same reused cells, first in a node at 0, then in one that is drawn
  const cells = repeat({ across: 4 }, layers(ground("paper"), dot));
  const svg = pattern(layers({ ...cells, opacity: 0 }, cells));
  used(svg);
  assert.match(svg, /<use /);
});

test("a node is faded with its picture, child and edge; parts that overlap don't show through each other", async () => {
  const gen = make(
    over(
      solid("blue"),
      cutout(
        {
          shape: "square",
          size: 0.8,
          stroke: "paper",
          strokeWidth: 10,
          opacity: 0.7,
        },
        over(solid("paper"), solid("red")),
      ),
    ),
  );
  const { svg } = draw(gen);
  assert.deepEqual(opacities(svg), [0.7]);
  const png = await toPng(svg);
  const at = (x, y) => pixel(png, x, y).slice(0, 3);
  near(at(2, 2), [0, 0, 255], 0, "outside");
  // 30% of the blue shows, and none of the paper under the red
  near(at(50, 50), [178.5, 0, 76.5], 2, "the child");
  near(at(13, 50), [178.5, 178.5, 255], 2, "the edge, over the child");
  // a shape's hairline and fill are one piece too
  const half = await toPng(
    pattern(
      layers(ground("blue"), {
        ...shape("square", { colour: "red", size: 0.5 }),
        opacity: 0.5,
      }),
    ),
  );
  near(pixel(half, 50, 50).slice(0, 3), [127.5, 0, 127.5], 2, "the shape");
});

/** an image of one grey, a GIF of one pixel as a data URL */
const grey = (g) =>
  `data:image/gif;base64,${Buffer.from([
    ...Buffer.from("GIF89a"),
    ...[1, 0, 1, 0, 0x80, 0, 0, g, g, g, 0, 0, 0],
    ...[0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x44, 1, 0, 0x3b],
  ]).toString("base64")}`;

test("a cutout's image is faded with its edge, in its own colours and in a duotone", async () => {
  const faded = (more) =>
    svgOf(
      over(
        solid("blue"),
        cutout({
          shape: "square",
          size: 0.8,
          content: "photo",
          stroke: "paper",
          strokeWidth: 10,
          opacity: 0.6,
          ...more,
        }),
      ),
      {},
      {},
      { content: { photo: grey(100) } },
    );
  const svg = faded();
  assert.deepEqual(opacities(svg), [0.6]);
  const at = async (s, x, y) => pixel(await toPng(s), x, y).slice(0, 3);
  // 40% of the blue under 60% of the grey, or of the edge, which covers the image
  near(await at(svg, 50, 50), [60, 60, 162], 2, "the image");
  near(await at(svg, 13, 50), [153, 153, 255], 2, "the edge");
  const duotone = faded({ duotone: ["red", "paper"] });
  assert.deepEqual(opacities(duotone), [0.6]);
  const tone = (100 / 255) * 153;
  near(await at(duotone, 50, 50), [153, tone, 102 + tone], 2, "the duotone");
});

test("a contained image is faded with the child behind it and the edge; the drawing inside the group is as without opacity", async () => {
  const drawn = (image, more) =>
    svgOf(
      over(
        solid("blue"),
        cutout(
          {
            shape: "square",
            size: [0.8, 0.4],
            content: "photo",
            fit: "contain",
            stroke: "paper",
            strokeWidth: 4,
            ...more,
          },
          solid("red"),
        ),
      ),
      {},
      {},
      { content: { photo: image } },
    );
  // the image whole, then a part of it, which has a group and an id of its own
  const whole = grey(100);
  for (const image of [whole, { src: whole, show: [0, 0, 0.5, 0.5] }]) {
    const svg = drawn(image, { opacity: 0.5 }),
      plain = drawn(image);
    assert.deepEqual(opacities(plain), []);
    assert.deepEqual(opacities(svg), [0.5]);
    const at = svg.indexOf('<g opacity="0.5">');
    assert.equal(svg.slice(0, at), plain.slice(0, at));
    assert.equal(
      svg.slice(at),
      `<g opacity="0.5">${plain.slice(at, -"</svg>".length)}</g></svg>`,
    );
    const png = await toPng(svg);
    const px = (x, y) => pixel(png, x, y).slice(0, 3);
    // the image is the square 40 px wide in the middle of the red
    near(px(50, 50), [50, 50, 177.5], 2, "the image, no red under it");
    near(px(20, 50), [127.5, 0, 127.5], 2, "the child beside it");
    near(px(10, 50), [127.5, 127.5, 255], 2, "the edge, over the child");
    near(px(4, 50), [0, 0, 255], 0, "outside");
  }
});

test("opacity in a node that is faded multiplies with it", async () => {
  const svg = svgOf(
    over(solid("blue"), {
      ...over(solid("paper"), solid("red", { opacity: 0.5 })),
      opacity: 0.5,
    }),
  );
  assert.deepEqual(opacities(svg), [0.5, 0.5]);
  // half of red on white, then half of that on blue
  near(
    pixel(await toPng(svg), 50, 50).slice(0, 3),
    [127.5, 63.75, 191.25],
    2,
    "red in paper on blue",
  );
  const alone = svgOf(
    over(solid("blue"), {
      ...over(solid("red", { opacity: 0.5 })),
      opacity: 0.5,
    }),
  );
  near(
    pixel(await toPng(alone), 50, 50).slice(0, 3),
    [63.75, 0, 191.25],
    2,
    "a quarter of red on blue",
  );
});

test("a turned cutout, sized [w, h], is one group round its outline, child and edge", async () => {
  const cut = (more) =>
    svgOf(
      over(
        solid("blue"),
        cutout(
          {
            shape: "square",
            size: [0.8, 0.4],
            rotate: 90,
            stroke: "paper",
            strokeWidth: 10,
            ...more,
          },
          fill("face"),
        ),
      ),
      { p: ground("red") },
    );
  const svg = cut({ opacity: 0.5 });
  assert.deepEqual(opacities(svg), [0.5]);
  assert.match(svg, /<g opacity="0\.5"><g transform="matrix\(/);
  assert.equal(
    svg.replace('<g opacity="0.5">', "").replaceAll("</g>", ""),
    cut().replaceAll("</g>", ""),
  );
  const png = await toPng(svg);
  const at = (x, y) => pixel(png, x, y).slice(0, 3);
  near(at(50, 20), [127.5, 0, 127.5], 2, "its child, along the turned side");
  near(at(33, 50), [127.5, 127.5, 255], 2, "its edge, over the child");
  near(at(20, 50), [0, 0, 255], 0, "outside");
});

test("byVariant gives opacity by an item's variant", () => {
  const gen = make(
    solid("red", { opacity: byVariant({ quiet: 0.3 }, 0.8) }),
    {},
    { variants: { quiet: {}, loud: {} } },
  );
  const [item] = make(solid("red")).compose([{ id: "x" }]).collection;
  const at = (variant) => opacities(gen.draw({ ...item, variant }, "tile").svg);
  assert.deepEqual(at("quiet"), [0.3]);
  assert.deepEqual(at("loud"), [0.8]);
  assert.throws(
    () =>
      make(
        solid("red", { opacity: byVariant({ quiet: 3 }, 1) }),
        {},
        { variants: { quiet: {}, loud: {} } },
      ),
    /solid's opacity must be a number from 0 to 1, not 3/,
  );
});

test("a fill directly in a cutout is faded", () => {
  const cut = (opacity) =>
    svgOf(cutout({ shape: "circle" }, { ...fill("face"), ...opacity }), {
      p: dot,
    });
  assert.equal(cut({ opacity: 1 }), cut({}));
  assert.deepEqual(opacities(cut({ opacity: 0.4 })), [0.4]);
  assert.doesNotMatch(cut({ opacity: 0 }), /ff0000/);
});

test("a layout node in a pattern's region is faded by the pattern's counters", () => {
  const svg = pattern(
    repeat({ across: 2 }, solid("red", { opacity: cycle(0.2, 0.6) })),
  );
  assert.deepEqual(new Set(opacities(svg)), new Set([0.2, 0.6]));
});

test("a pattern tiled along a long region is faded once, so its tiles' overlap doesn't show", () => {
  const gen = make(
    fill("face"),
    { p: { ...ground("red"), opacity: range(0.2, 0.8) } },
    { sizes: { tile: [400, 100] } },
  );
  const { svg } = draw(gen);
  assert.equal(opacities(svg).length, 1);
  assert.ok((svg.match(/<use |<path d="[^"]+" fill/g) ?? []).length >= 4);
});

test("a fill with a grid is one group, and its pattern's outermost node is faded once, tiled or along the grid", () => {
  const blocks = subdivide({ depth: 3 }, ground(pick("red", "paper")));
  const long = { sizes: { tile: [400, 100] } };
  const at = (p, node, more) => svgOf(fill("face", node), { p }, more);
  const inGroup = (faded, plain) => {
    assert.deepEqual(opacities(plain), []);
    assert.deepEqual(opacities(faded), [0.5]);
    assert.equal(
      faded.replace('<g opacity="0.5">', "").replaceAll("</g>", ""),
      plain.replaceAll("</g>", ""),
    );
  };
  for (const [p, grid] of [
    [blocks, { grid: [8, 2] }],
    [ground("red"), {}],
  ])
    for (const more of [{}, long]) {
      const plain = at(p, grid, more);
      inGroup(at(p, { ...grid, opacity: 0.5 }, more), plain);
      inGroup(at({ ...p, opacity: 0.5 }, grid, more), plain);
    }
  // and directly in a cutout
  const inCutout = (more) =>
    svgOf(
      cutout({ shape: "circle" }, fill("face", { grid: [4, 4], ...more })),
      {
        p: blocks,
      },
    );
  inGroup(inCutout({ opacity: 0.5 }), inCutout());
});

test("a pattern's opacity leaves the other nodes' random values unchanged", () => {
  const blocks = repeat(
    { across: 3 },
    shape("circle", { colour: "red", size: range(0.2, 0.9) }),
  );
  const ds = (svg) =>
    [...svg.matchAll(/<path d="([^"]+)" fill="#ff0000"/g)].map((m) => m[1]);
  assert.deepEqual(
    ds(pattern({ ...blocks, opacity: 0.5 })),
    ds(pattern(blocks)),
  );
});
