import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  loadFont,
  byVariant,
  lookup,
  param,
  pick,
  once,
  range,
  over,
  split,
  solid,
  fill,
  cutout,
  text,
  box,
  anchor,
  repeat,
  concentric,
  shape,
  toPng,
} from "../src/index.js";
import { largestInside } from "../src/contain.js";
import { shapeCommands } from "../src/geometry.js";
import { pixelRows } from "./pixel.js";
import { accentRoles } from "./look-roles.js";

// A cutout with size 'auto', cut round the text it holds. The fixture is a magazine's cover, 740 × 1050, whose title sits
// on a sheet in the lower left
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
const inks = {
  ink: "#161616",
  sheet: "#ffffff",
  field: "#00ff00",
  type: "#ff0000",
};
const font = loadFont(
  readFileSync(new URL("../examples/fonts/Anton-Regular.ttf", import.meta.url)),
);
const REGION = [0, 787.5, (740 * 2) / 3, 262.5],
  PAD = 0.08 * 262.5;
const title = (more = {}) =>
  text({
    field: "title",
    font: "display",
    case: "upper",
    size: 0.32,
    leading: 1.1,
    lines: 4,
    pad: 0.08,
    valign: "bottom",
    colour: "type",
    ...more,
  });
const auto = (child, more = {}) =>
  cutout({ shape: "square", size: "auto", ...more }, child);
const inRegion = (node) => box({ at: [0, 0.75], size: [2 / 3, 0.25] }, node);
const make = (node, extra = {}) =>
  createGenerator({
    palette,
    roles: accentRoles(3, inks),
    fonts: { display: font },
    layouts: { cover: over(solid("field"), inRegion(node)) },
    sizes: { cover: [740, 1050] },
    ...extra,
  });
const itemOf = (gen, fields) =>
  gen.compose([{ id: "n1", text: { title: "Still life with cup" }, ...fields }])
    .collection[0];
// the layout's cutouts and texts, its anchors and its drawing, for one item
const placed = (node, fields = {}, extra = {}) => {
  const gen = make(node, extra),
    item = itemOf(gen, fields),
    { regions, anchors } = gen.geometry(item, "cover");
  return {
    gen,
    item,
    regions,
    anchors,
    cut: regions.find((r) => r.type === "cutout"),
    texts: regions.filter((r) => r.type === "text"),
    draw: (o) => gen.draw(item, "cover", { id: "t", ...o }).svg,
  };
};
const near = (got, want, by = 0.03) => {
  assert.equal(got.length, want.length);
  got.forEach((n, i) => {
    assert.ok(Math.abs(n - want[i]) <= by, `${got} is not ${want}`);
  });
};
// the box round boxes, each grown by its pad
const round = (...padded) => {
  const all = padded.map(([[x, y, w, h], p]) => [
    x - p,
    y - p,
    x + w + p,
    y + h + p,
  ]);
  const [x0, y0] = [0, 1].map((i) => Math.min(...all.map((b) => b[i]))),
    [x1, y1] = [2, 3].map((i) => Math.max(...all.map((b) => b[i])));
  return [x0, y0, x1 - x0, y1 - y0];
};
const linesOf = (t, p = PAD) => t.lines.map((l) => [l.box, p]);
// the region's text as it is set without a cutout
const alone = (node, fields) => placed(node, fields).texts[0];

const TITLES = [
  "Cup",
  "Still life with cup",
  "Still life with cup, red wall and a grey table that is laid for nobody at all",
];

test("the outline goes round the lines with the text's pad, and the text is set as it is without the cutout", () => {
  const sizes = TITLES.map((t) => {
    const fields = { text: { title: t } };
    const { cut, texts, draw } = placed(
      auto(over(solid("sheet"), title())),
      fields,
    );
    const bare = alone(title(), fields);
    assert.deepEqual(texts[0].lines, bare.lines);
    assert.equal(texts[0].fontSize, bare.fontSize);
    near(cut.box, round(...linesOf(bare)));
    // the bottom-left corner stays the region's
    near([cut.box[0], cut.box[1] + cut.box[3]], [0, 1050]);
    // the text's region, and the solid's, are the outline's box
    assert.deepEqual(texts[0].box, cut.box);
    const [x, y, w, h] = cut.box;
    assert.equal(
      cut.outline,
      `M${x} ${y}L${Math.round((x + w) * 100) / 100} ${y}L${Math.round((x + w) * 100) / 100} 1050L${x} 1050Z`,
    );
    assert.ok(draw().includes(`<path d="${cut.outline}"/></clipPath>`));
    assert.ok(w <= REGION[2] + 0.01 && h <= REGION[3] + 0.01);
    return [w, h, bare.lines.length, bare.fontSize];
  });
  // one line, then two at the same size, then a shrunken title
  assert.deepEqual(
    sizes.map((s) => s[2]),
    [1, 2, sizes[2][2]],
  );
  assert.equal(sizes[0][3], sizes[1][3]);
  assert.ok(sizes[2][2] > 2 && sizes[2][3] < sizes[1][3]);
});

test("align and valign say which edge or corner stays put", () => {
  const [rx, ry, rw, rh] = REGION;
  for (const [i, align] of ["left", "centre", "right"].entries())
    for (const [j, valign] of ["top", "middle", "bottom"].entries())
      for (const t of TITLES.slice(0, 2)) {
        const { cut } = placed(auto(title({ align, valign })), {
          text: { title: t },
        });
        const [x, y, w, h] = cut.box;
        near(
          [x + (w * i) / 2, y + (h * j) / 2],
          [rx + (rw * i) / 2, ry + (rh * j) / 2],
        );
      }
});

test("text turned 90° or 270° is gone round as it lies", () => {
  for (const rotate of [90, 270]) {
    const node = title({ rotate, size: 0.12, valign: "top" }),
      { cut, texts } = placed(auto(node));
    assert.deepEqual(texts[0].lines, alone(node).lines);
    assert.ok(texts[0].lines[0].box[3] > texts[0].lines[0].box[2]);
    near(cut.box, round(...linesOf(texts[0])));
    // the lines start at the region's right for 90, at its left for 270
    if (rotate === 90) near([cut.box[0] + cut.box[2]], [REGION[2]]);
    else near([cut.box[0]], [0]);
  }
});

test("a circle's diameter is the diagonal, a diamond is twice each way, and any shape holds the padded lines", () => {
  const { cut: sheet } = placed(auto(title()));
  const [x, y, w, h] = sheet.box;
  const boxFor = (name, extra) =>
    placed(auto(title(), { shape: name }), {}, extra).cut.box;
  const about = (dw, dh) => [x + w / 2 - dw / 2, y + h / 2 - dh / 2, dw, dh];
  const d = Math.sqrt(w * w + h * h);
  near(boxFor("circle"), about(d, d), 0.05);
  near(boxFor("diamond"), about(2 * w, 2 * h), 0.05);
  // a shape that keeps its proportions is scaled evenly, and the largest rectangle in the outline is the padded box
  const userShapes = {
    bitten: {
      parts: [
        { shape: "circle" },
        { shape: "circle", size: 0.5, at: [1, 0.5], cut: true },
      ],
    },
  };
  for (const name of ["star(8,3)", "hexagon", "arch", "polygon(5)"]) {
    const [bx, by, bw, bh] = boxFor(name);
    near([bw], [bh], 0.011);
    const r = largestInside(shapeCommands(name), w / h, 1);
    near(
      [bx + bw / 2 + r[0] * bw, by + bh / 2 + r[1] * bh, r[2] * bw, r[3] * bh],
      sheet.box,
      0.05,
    );
  }
  // in a bitten disc, the text's rectangle moves away from the bite
  const [bx, , bw] = boxFor("bitten", { userShapes });
  assert.ok(x + w / 2 < bx + bw / 2 - 1);
  // a triangle is stretched to the text, from where a square fits in it
  const t = boxFor("triangle"),
    r = largestInside(shapeCommands("triangle"), 1, 1);
  near([t[2] * r[2], t[3] * r[3]], [w, h], 0.05);
});

test("a shape with curves goes round the text, stretched, in draw and in geometry", () => {
  const leaf = [
    ["M", 0, -0.5],
    ["C", 0.45, -0.2, 0.35, 0.25, 0, 0.5],
    ["C", -0.35, 0.25, -0.45, -0.2, 0, -0.5],
    ["Z"],
  ];
  const { cut: sheet } = placed(auto(title()));
  const { cut, draw } = placed(
    auto(title(), { shape: "leaf", stroke: "ink", strokeWidth: 2 }),
    {},
    { userShapes: { leaf } },
  );
  // the largest square in the leaf, stretched with it, is the text's rectangle
  const [bx, by, bw, bh] = cut.box,
    r = largestInside(leaf, 1, 1);
  near(
    [bx + bw / 2 + r[0] * bw, by + bh / 2 + r[1] * bh, r[2] * bw, r[3] * bh],
    sheet.box,
    0.05,
  );
  assert.match(cut.outline, /^M[^MZ]*C[^MZ]*C[^MZ]*Z$/);
  assert.ok(draw().includes(`<path d="${cut.outline}"`));
});

test("the outline cuts off no letter, and the sheet reaches to its edge, in the PNG", async () => {
  const rowsOf = async (svg) => pixelRows(await toPng(svg));
  const at = (rows, x, y) => {
    const i = Math.round(x) * 4;
    return [...rows[Math.round(y)].subarray(i, i + 3)];
  };
  // where the letters' own colour is, every third pixel of the region
  const letters = (rows) => {
    const out = [];
    for (let y = REGION[1] | 0; y < 1050; y += 3)
      for (let x = 0; x < 740; x += 3) {
        const [r, g, b] = at(rows, x, y);
        if (r === 255 && g === 0 && b === 0) out.push(`${x},${y}`);
      }
    return out;
  };
  const bare = letters(await rowsOf(placed(title()).draw()));
  assert.ok(bare.length > 500);
  for (const name of ["square", "circle", "star(8,3)"]) {
    const { cut, draw, texts } = placed(
      auto(over(solid("sheet"), title()), { shape: name }),
    );
    const rows = await rowsOf(draw());
    assert.deepEqual(letters(rows), bare);
    const [lx, ly, , lh] = texts[0].lines[0].box;
    assert.deepEqual(at(rows, lx - PAD + 2, ly + lh / 2), [255, 255, 255]);
    if (name === "square")
      assert.deepEqual(
        [-2, 2].map((d) => at(rows, cut.box[2] + d, ly + lh / 2)),
        [
          [255, 255, 255],
          [0, 255, 0],
        ],
      );
  }
});

test("several texts, straight in an over or in one inside it, are gone round together, each with its own pad", () => {
  const { cut, texts } = placed(
    auto(
      over(
        solid("sheet"),
        title({ pad: 0.1, size: 0.2, valign: "top", lines: 1 }),
        over(
          text({
            field: "issue",
            size: 0.1,
            pad: 0.02,
            align: "right",
            valign: "bottom",
          }),
        ),
      ),
    ),
    { text: { title: "Cup", issue: "No. 1" } },
  );
  near(
    cut.box,
    round(
      ...linesOf(texts[0], 0.1 * REGION[3]),
      ...linesOf(texts[1], 0.02 * REGION[3]),
    ),
  );
  assert.deepEqual(
    texts.map((t) => t.box),
    [cut.box, cut.box],
  );
});

test("the over's other entries fill the outline", () => {
  const { regions, cut } = placed(
    auto(
      over(
        fill("ground"),
        split("y", [
          [0.5, solid("sheet")],
          ["*", solid("base")],
        ]),
        title(),
      ),
    ),
  );
  const [x, y, w, h] = cut.box;
  const of = (type) => regions.find((r) => r.type === type).box;
  near(of("fill"), [x, y, w, h]);
  near(of("split"), [x, y, w, h]);
  near(regions.filter((r) => r.type === "solid")[1].box, [x, y, w, h / 2]);
});

test("a grid on a fill under the text divides the outline's bounding box", () => {
  const { regions, cut } = placed(
    auto(over(fill("ground", { grid: [4, 2] }), title())),
  );
  const under = regions.find((r) => r.type === "fill");
  assert.deepEqual(under.grid, [4, 2]);
  assert.deepEqual(under.box, cut.box);
});

test("a see-through sheet: opacity on the solid fades the sheet alone, and its size is the same", async () => {
  const sheet = (opts) => auto(over(solid("sheet", opts), title()));
  const plain = placed(sheet()),
    faded = placed(sheet({ opacity: 0.7 }));
  assert.deepEqual(faded.regions, plain.regions);
  assert.equal(faded.draw().match(/opacity="0\.7"/g).length, 1);
  assert.equal(
    faded.draw().replace(/<g opacity="0\.7">(<rect[^>]*>)<\/g>/, "$1"),
    plain.draw(),
  );
  // the ground shows through the sheet, and the letters stay solid
  const rows = pixelRows(await toPng(faded.draw())),
    [x, y, w, h] = faded.cut.box;
  const all = [];
  for (let j = Math.ceil(y) + 1; j < y + h - 1; j++)
    for (let i = Math.ceil(x) + 1; i < x + w - 1; i++)
      all.push([...rows[j].subarray(i * 4, i * 4 + 3)].join());
  assert.ok(all.includes("255,0,0"));
  assert.ok(!all.includes("255,255,255"));
  const [r, g, b] = all[0].split(",").map(Number);
  near([r, g, b], [178.5, 255, 178.5], 1);
  // the cutout's own opacity fades the text too, as one piece, and its size is still the same
  const whole = placed(auto(over(solid("sheet"), title()), { opacity: 0.7 }));
  assert.deepEqual(whole.cut.box, plain.cut.box);
  assert.equal(whole.draw().match(/opacity="0\.7"/g).length, 1);
});

test("changes lists the items whose variant's sheet differs, and no others", () => {
  const look = (pad) =>
    make(auto(title({ pad: byVariant({ art: pad }, 0.08) })), {
      variants: { art: {}, plain: {} },
    });
  const gen = look(0.08),
    { collection } = gen.compose(
      ["art", "plain"].map((variant) => ({
        id: variant,
        variant,
        text: { title: "Cup" },
      })),
    );
  const differ = (next) =>
    gen
      .changes(collection, next)
      .items.filter((i) => i.layouts.length)
      .map((i) => i.id);
  assert.deepEqual(differ(look(0.08)), []);
  assert.deepEqual(differ(look(0.1)), ["art"]);
});

test("rotate and mirror turn the outline and the text about the outline's centre, after the text is set", () => {
  const node = over(solid("sheet"), title({ anchor: "title" }));
  const plain = placed(auto(node, { anchor: "sheet" })),
    turned = placed(
      auto(node, { anchor: "sheet", rotate: once(range(-2, 2), "sheet") }),
    ),
    mirrored = placed(auto(node, { mirror: "x" }));
  for (const { cut, texts, anchors } of [turned, mirrored]) {
    assert.deepEqual(cut.box, plain.cut.box);
    assert.equal(cut.outline, plain.cut.outline);
    assert.deepEqual(texts[0].lines, plain.texts[0].lines);
    assert.deepEqual(texts[0].transform, cut.transform);
    assert.deepEqual(anchors.title.transform, cut.transform);
    // the centre stays where it is
    const [a, b, c, d, e, f] = cut.transform,
      [x, y, w, h] = cut.box,
      [cx, cy] = [x + w / 2, y + h / 2];
    near([a * cx + c * cy + e, b * cx + d * cy + f], [cx, cy]);
  }
  assert.ok(
    Math.abs(turned.cut.transform[1]) < Math.sin((2.01 * Math.PI) / 180),
  );
  // the drawing is the plain one, in a group that turns it
  const group = `<g transform="matrix(${turned.cut.transform.join(" ")})">`;
  assert.equal(
    turned.draw().replace(group, "").replaceAll("</g>", ""),
    plain.draw().replaceAll("</g>", ""),
  );
  const [x, y, w, h] = plain.cut.box;
  assert.deepEqual(plain.anchors.sheet, { x, y, w, h });
  assert.deepEqual(plain.anchors.title, { x, y, w, h });
});

test("with paintText: false the sheet is the same, and geometry equals the drawing", () => {
  const p = placed(
    auto(over(solid("sheet"), title()), { stroke: "ink", strokeWidth: 3 }),
  );
  const bare = p.draw({ paintText: false });
  assert.ok(!bare.includes("<use"));
  assert.equal(bare.split(p.cut.outline).length, 3);
  assert.equal(p.draw().split(p.cut.outline).length, 3);
  // the letters are written where geometry's lines are
  const [, k, x, y] = p
    .draw()
    .match(/<g transform="matrix\(([\d.]+) 0 0 [\d.]+ ([\d.]+) ([\d.]+)\)"/);
  const { box: b } = p.texts[0].lines[0];
  near([Number(x), Number(y)], [b[0], b[1] + b[3]]);
  near([Number(k) * font.unitsPerEm], [p.texts[0].fontSize]);
});

test("a missing required text is refused, or drawn as its field's name with the sheet round it", () => {
  const gen = make(auto(over(solid("sheet"), title()))),
    item = { ...itemOf(gen), text: {} };
  assert.throws(() => gen.draw(item, "cover"), /title/);
  const { svg, problems } = gen.draw(item, "cover", { placeholders: true });
  const { regions } = gen.geometry(item, "cover");
  const cut = regions.find((r) => r.type === "cutout"),
    t = regions.find((r) => r.type === "text");
  assert.equal(problems.length, 1);
  assert.equal(t.missing, true);
  assert.equal(t.lines[0].text, "TITLE");
  near(cut.box, round(...linesOf(t)));
  assert.ok(svg.includes(cut.outline));
});

test("with no lines to go round, the cutout draws nothing and has a box of no size where the text would have started", () => {
  const empty = (node, at, more = {}, fields = { text: {} }) => {
    const p = placed(node, fields);
    assert.equal(p.cut.outline, "");
    near(p.cut.box, [...at, 0, 0]);
    assert.equal(p.regions.at(-1), p.cut, "no regions inside");
    assert.deepEqual(p.anchors.sheet, {
      x: p.cut.box[0],
      y: p.cut.box[1],
      w: 0,
      h: 0,
      ...more,
    });
    // nothing but the ground
    assert.equal(p.draw().match(/<(rect|path|g)/g).length, 1);
    return p;
  };
  const sheet = (t, more = {}) =>
    auto(over(solid("sheet"), t), {
      anchor: "sheet",
      stroke: "ink",
      strokeWidth: 3,
      ...more,
    });
  const [, ry, rw] = REGION;
  empty(sheet(title({ optional: true })), [PAD, 1050 - PAD]);
  empty(
    sheet(title({ optional: true })),
    [PAD, 1050 - PAD],
    {},
    { text: { title: "" } },
  );
  empty(sheet(title({ optional: true, align: "right", valign: "top" })), [
    rw - PAD,
    ry + PAD,
  ]);
  // turned 90°, the lines start at the region's top right
  empty(sheet(title({ optional: true, rotate: 90, valign: "top" })), [
    rw - PAD,
    ry + PAD,
  ]);
  // a text whose when is false, its options reading a param the item doesn't give
  empty(sheet(title({ when: false })), [PAD, 1050 - PAD], {}, {});
  empty(sheet(title({ when: false, align: param("side") })), [0, ry], {}, {});
  const turned = empty(
    sheet(title({ optional: true }), { rotate: 180 }),
    [PAD, 1050 - PAD],
    { transform: [-1, 0, 0, -1, 2 * PAD, 2 * (1050 - PAD)] },
  );
  assert.deepEqual(turned.cut.transform.slice(0, 4), [-1, 0, 0, -1]);
  // no group is written for a turn or an opacity either
  empty(sheet(title({ optional: true }), { opacity: 0.5 }), [PAD, 1050 - PAD]);
  // one of two texts missing: the outline goes round the other
  const two = placed(
    auto(over(text({ field: "issue", optional: true }), title())),
  );
  near(two.cut.box, round(...linesOf(two.texts[1])));
});

test("a shape that is empty draws nothing, wherever the text is", () => {
  const userShapes = {
    gone: { parts: [{ shape: "square" }, { shape: "square", cut: true }] },
  };
  const { cut, regions, draw } = placed(
    auto(title(), { shape: "gone" }),
    {},
    { userShapes },
  );
  near(cut.box, [PAD, 1050 - PAD, 0, 0]);
  assert.equal(cut.outline, "");
  assert.equal(regions.at(-1), cut);
  assert.ok(!draw().includes("<use"));
});

test("a cutout whose when is false gives the box of no size, whatever its child reads", () => {
  const off = (child) => placed(auto(child, { when: false, rotate: 180 })).cut;
  const cut = off(title());
  near(cut.box, [PAD, 1050 - PAD, 0, 0]);
  assert.equal(cut.when, false);
  assert.ok(cut.transform);
  assert.ok(!("outline" in cut));
  near(off(lookup("kind", { a: title() })).box, [0, REGION[1], 0, 0]);
});

test("a lookup or a byVariant chooses what the cutout holds, its shape and its turn", () => {
  const node = auto(
    lookup(
      "kind",
      { plain: title() },
      over(solid("sheet"), title({ size: 0.2 })),
    ),
    { shape: lookup("kind", { plain: "square" }, "circle") },
  );
  const plain = placed(node, { params: { kind: "plain" } }),
    other = placed(node, { params: { kind: "x" } });
  near(plain.cut.box, round(...linesOf(alone(title()))));
  assert.deepEqual(plain.texts[0].path.slice(-3), ["child", "values", "plain"]);
  assert.deepEqual(other.texts[0].lines, alone(title({ size: 0.2 })).lines);
  near([other.cut.box[2]], [other.cut.box[3]]);
  // an over's entry may be a table that holds no text beside one that does
  const ground = placed(
    auto(over(lookup("kind", { a: fill("g") }, solid("sheet")), title())),
  );
  near(ground.cut.box, plain.cut.box);

  const gen = make(
    auto(
      byVariant({
        art: over(solid("sheet"), title()),
        plain: title({ size: byVariant({ plain: 0.2 }, 0.5) }),
      }),
      {
        shape: byVariant({ art: "square" }, "circle"),
        rotate: byVariant({ art: 0, plain: 2 }),
      },
    ),
    { variants: { art: {}, plain: {} } },
  );
  const item = itemOf(make(auto(title())));
  const cutFor = (variant) =>
    gen
      .geometry({ ...item, variant }, "cover")
      .regions.find((r) => r.type === "cutout");
  near(cutFor("art").box, plain.cut.box);
  assert.equal(cutFor("art").transform, undefined);
  assert.equal(cutFor("plain").shape, "circle");
  assert.ok(cutFor("plain").transform);
});

test("a window slot's shape goes round the text, whichever the design takes", () => {
  for (const window of ["square", "circle"]) {
    const { cut } = placed(
      cutout({ size: "auto" }, title()),
      {},
      { windows: [window] },
    );
    const { cut: named } = placed(auto(title(), { shape: window }));
    assert.deepEqual(cut.box, named.box);
    assert.equal(cut.outline, named.outline);
  }
});

test("reads and problems are the text's own, and the design records nothing", () => {
  const { gen, item } = placed(auto(title({ optional: true }))),
    { gen: bare, item: other } = placed(title({ optional: true }));
  assert.deepEqual(gen.reads, bare.reads);
  assert.deepEqual(item.design, other.design);
  assert.deepEqual(gen.problems({ ...item, text: {} }), []);
});

test("'auto' is refused where there is no text to go round, naming the node", () => {
  const at = "layouts\\.cover\\.children\\[1\\]\\.child";
  const refused = (node, path, message, extra) =>
    assert.throws(
      () => make(node, extra),
      (e) => {
        assert.match(e.message, new RegExp(`^${at}${path}: `));
        assert.match(e.message, message);
        return true;
      },
    );
  const none = /holds no text node/;
  refused(auto(undefined), "\\.size", none);
  refused(auto(solid("sheet")), "\\.size", none);
  refused(auto(over(solid("sheet"), anchor("a"))), "\\.size", none);
  refused(
    auto(lookup("kind", { a: title(), b: solid("sheet") })),
    '\\.child\\.values\\["b"\\]',
    none,
  );
  refused(
    auto(over(solid("sheet"), lookup("kind", { a: title() }, solid("base")))),
    "\\.child\\.children\\[1\\]\\.otherwise",
    none,
  );
  refused(
    auto(byVariant({ a: title(), b: solid("sheet") })),
    '\\.child\\.values\\["b"\\]',
    none,
    { variants: { a: {}, b: {} } },
  );
  // text whose place would depend on the outline's size, even beside one that wouldn't
  const inside = /its place would depend on that size/;
  refused(auto(inRegion(title())), "\\.child\\.child", inside);
  refused(
    auto(over(title(), split("y", [["*", title()]]))),
    "\\.child\\.children\\[1\\]\\.parts\\[0\\]\\[1\\]",
    inside,
  );
  refused(
    auto(over(title(), auto(over(title())))),
    "\\.child\\.children\\[1\\]\\.child\\.children\\[0\\]",
    inside,
  );
  refused(auto(title(), { at: [0.5, 0.5] }), "\\.at", /takes no at/);
  refused(
    auto(title(), { content: "photo" }),
    "\\.content",
    /takes no content/,
  );
  // 'auto' is written plainly
  for (const size of [
    pick("auto", 0.5),
    lookup("kind", { a: "auto" }, 0.5),
    param("size", "auto"),
  ])
    refused(cutout({ size, shape: "square" }, title()), "\\.size", /plainly/);
  refused(
    auto(title(), { size: byVariant({ a: "auto" }, 0.5) }),
    "\\.size",
    /plainly/,
    { variants: { a: {}, b: {} } },
  );
  for (const size of [["auto", 0.5], pick([1, 1], [0.5, "auto"])])
    refused(
      auto(title(), { size }),
      "\\.size\\[[01]\\]",
      /"auto" can't stand in a pair/,
    );
  refused(
    auto(title(), { size: [1] }),
    "\\.size",
    /must be a number or \[w, h\] or "auto", not \[1\]/,
  );
  refused(auto(title(), { size: "big" }), "\\.size", /or "auto", not "big"/);
  // a param can't give it either
  const { gen, item } = placed(
    cutout({ size: param("size"), shape: "square" }, title()),
    { params: { size: 0.5 } },
  );
  assert.throws(
    () => gen.draw(item, "cover", { params: { size: "auto" } }),
    /cutout's size must be a number/,
  );
});

test("an 'auto' split part, a pattern's region and a fixed design refuse the text as before", () => {
  assert.throws(
    () =>
      make(
        split("y", [
          ["auto", auto(title({ rotate: 90 }))],
          ["*", solid("base")],
        ]),
      ),
    /this part holds no text node/,
  );
  assert.throws(
    () =>
      make(fill("p"), {
        patterns: {
          labels: repeat({ across: 2 }, auto(title())),
        },
      }),
    /text can't be drawn inside a pattern/,
  );
  const { design } = itemOf(make(auto(title())));
  assert.throws(
    () => make(auto(title()), { fixed: { cover: design } }),
    /a text node reads the item's text "title"/,
  );
});

test("a text that overflows its region is still gone round", () => {
  const node = title({ fit: "none", lines: 1, size: 0.9 }),
    { cut, texts } = placed(auto(node), {
      text: { title: "Stilllifewithcupandtable" },
    });
  assert.ok(cut.box[2] > REGION[2]);
  near(cut.box, round(...linesOf(texts[0])));
});

test("a word an option takes in place of a number is written plainly wherever it is taken", () => {
  assert.throws(
    () =>
      make(solid("base"), {
        patterns: {
          rings: concentric(
            { from: pick("cover", 2), step: 0.2 },
            shape("circle"),
          ),
        },
      }),
    /^Error: patterns\.rings\.from: concentric's from can't be given as "cover" by a value; write it plainly$/,
  );
});
