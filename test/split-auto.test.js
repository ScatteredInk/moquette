import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  loadFont,
  split,
  fill,
  solid,
  over,
  box,
  text,
  anchor,
  pick,
  param,
} from "../src/index.js";
import * as previous from "moquette-0.3";

// a split part sized by its text: 'auto' parts, the order other parts give way in, nested needs, the refusals; draw's
// paintText; geometry's font, fontSize and rotate
const display = loadFont(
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
const make = (layouts) =>
  createGenerator({ palette, fonts: { display }, layouts });
const itemOf = (gen, spine, id = "consectetur-adipiscing") =>
  gen.compose([{ id, text: spine === undefined ? {} : { spine } }])
    .collection[0];
const r2 = (n) => Math.round(n * 100) / 100;
// the blog's spine title
const spine = (opts = {}) =>
  text({
    field: "spine",
    font: "display",
    rotate: 90,
    case: "upper",
    size: 0.45,
    pad: 0.16,
    align: "centre",
    valign: "middle",
    lines: 2,
    leading: 0.95,
    anchor: "title",
    ...opts,
  });
const capToSize = (cap) => (cap * display.unitsPerEm) / display.capHeight;
const advance = (s, cap) => display.layout(s, capToSize(cap)).advance;
const regionsOf = (gen, item, size, type) =>
  gen.geometry(item, "spine", { size }).regions.filter((r) => r.type === type);

test("an 'auto' part takes its text's need, and numbered parts with a min shrink by one factor", () => {
  const gen = make({
    spine: split("y", [
      [0.259, fill("top", { anchor: "top" }), { min: 0.07 }],
      ["auto", spine()],
      [0.2584, fill("bottom", { anchor: "bottom" }), { min: 0.07 }],
    ]),
  });
  const item = itemOf(gen, "Consectetur adipiscing");
  const g = gen.geometry(item, "spine", { size: [60, 300] });
  const t = g.regions.find((r) => r.type === "text");
  // the need: the line at its size (cap .45 × (60 − 2 × 9.6)), plus 9.6 at each end
  const cap = 0.45 * (60 - 2 * 9.6),
    need = advance("CONSECTETUR ADIPISCING", cap) + 2 * 9.6;
  assert.equal(t.box[3], r2(need));
  assert.equal(t.fontSize, r2(capToSize(cap)));
  assert.equal(t.font, "display");
  assert.equal(t.rotate, 90);
  assert.equal(t.lines.length, 1);
  assert.equal(t.lines[0].text, "CONSECTETUR ADIPISCING");
  assert.equal(t.lines[0].box[2], r2(cap));
  assert.equal(t.lines[0].box[3], r2(advance("CONSECTETUR ADIPISCING", cap)));
  // the ends give up what the title takes, in proportion to their sizes
  const f = (300 - need) / (0.259 * 300 + 0.2584 * 300);
  assert.deepEqual(g.anchors.top, {
    x: 0,
    y: 0,
    w: 60,
    h: r2(0.259 * 300 * f),
  });
  assert.equal(g.anchors.bottom.h, r2(0.2584 * 300 * f));
  assert.deepEqual(t.box, [0, g.anchors.top.h, 60, r2(need)]);
  // fixed numbers, with Anton
  assert.deepEqual(t.box, [0, 41.73, 60, 216.64]);
  assert.equal(t.fontSize, 21.36);
  assert.deepEqual(t.lines[0].box, [20.82, 51.33, 18.36, 197.44]);

  // a title longer than the spine: both ends stop at their min, and the title wraps at its full size
  const long = gen.geometry(
    itemOf(gen, "Sed do eiusmod tempor incididunt", "test-long"),
    "spine",
    { size: [60, 300] },
  );
  const lt = long.regions.find((r) => r.type === "text");
  assert.deepEqual(long.anchors.top, { x: 0, y: 0, w: 60, h: 21 });
  assert.deepEqual(long.anchors.title, { x: 0, y: 21, w: 60, h: 258 });
  assert.equal(long.anchors.bottom.h, 21);
  assert.equal(lt.fontSize, t.fontSize);
  assert.equal(lt.lines.length, 2);
});

test("'*' parts give way first, down to their min; then numbered parts with a min; parts without a min keep their size", () => {
  const T = text({ field: "spine", rotate: 90, size: 0.5, anchor: "title" });
  const at = (gen, s) =>
    gen.geometry(itemOf(gen, s), "spine", { size: [40, 400] }).anchors;
  const gen = make({
    spine: split("y", [
      [0.1, solid("base", { anchor: "fixed" })],
      [0.2, solid("base", { anchor: "giver" }), { min: 0.05 }],
      ["*", solid("base", { anchor: "star" }), { min: 0.1 }],
      ["auto", T],
    ]),
  });
  const cap = 0.5 * 40,
    needOf = (s) => advance(s, cap);
  // short: the '*' part gives what the title needs
  let s = "Ab";
  let a = at(gen, s);
  assert.equal(a.title.h, r2(needOf(s)));
  assert.equal(a.star.h, r2(400 * 0.7 - needOf(s)));
  assert.equal(a.giver.h, 80);
  assert.equal(a.fixed.h, 40);
  // longer: the '*' part stops at its min, then the part with a min gives way
  s = "Abcdefgh ijklmnop qrstuvw";
  a = at(gen, s);
  assert.ok(needOf(s) > 240 && needOf(s) < 300);
  assert.equal(a.star.h, 40);
  assert.equal(a.giver.h, r2(400 * 0.9 - 40 - needOf(s)));
  assert.equal(a.title.h, r2(needOf(s)));
  assert.equal(a.fixed.h, 40);
  // longest: both stop at their min, the part without one keeps its size, and the title gets the rest
  s = "Abcdefgh ijklmnop qrstuvw xyz abcdefgh";
  a = at(gen, s);
  assert.ok(needOf(s) > 300);
  assert.deepEqual(
    [a.fixed.h, a.giver.h, a.star.h, a.title.h],
    [40, 20, 40, 300],
  );
});

test("'auto' parts short of room share it in proportion to their needs; without '*' parts they share what is left over", () => {
  const T = (field, name) =>
    text({ field, rotate: 270, size: 0.5, anchor: name });
  const gen = make({
    spine: split("y", [
      ["auto", T("a", "a")],
      [0.5, solid("base", { anchor: "mid" })],
      ["auto", T("b", "b")],
    ]),
  });
  const item = (a, b) =>
    gen.compose([{ id: "x", text: { a, b } }]).collection[0];
  const needOf = (s) => advance(s, 0.5 * 40);
  let anchors = gen.geometry(item("Abc", "Defghij"), "spine", {
    size: [40, 400],
  }).anchors;
  const left = 200 - needOf("Abc") - needOf("Defghij");
  assert.ok(left > 0);
  assert.equal(anchors.a.h, r2(needOf("Abc") + left / 2));
  assert.equal(anchors.b.h, r2(needOf("Defghij") + left / 2));
  assert.equal(anchors.mid.h, 200);
  const long = "Abcdefgh ijklmnop qrstuvw",
    longer = "Abcdefgh ijklmnop qrstuvw xyz abcdefgh";
  anchors = gen.geometry(item(long, longer), "spine", {
    size: [40, 400],
  }).anchors;
  const n1 = needOf(long),
    n2 = needOf(longer);
  assert.equal(anchors.a.h, r2((200 * n1) / (n1 + n2)));
  assert.equal(anchors.b.h, r2((200 * n2) / (n1 + n2)));
  assert.equal(anchors.mid.h, 200);
});

test("a short text's need counts the pad of its own length, so it is set at full size on one line", () => {
  const gen = make({
    spine: split("y", [
      ["auto", text({ field: "spine", rotate: 90, size: 0.6, pad: 0.2 })],
      ["*", solid("base")],
    ]),
  });
  const [t] = regionsOf(gen, itemOf(gen, "Ab"), [200, 400], "text");
  const L = t.box[3];
  assert.ok(L < 200);
  // set in L × 200, the pad is .2 × L, and the line fills the length between the pads
  const cap = 0.6 * (200 - 2 * 0.2 * L);
  assert.equal(t.fontSize, r2(capToSize(cap)));
  assert.equal(t.lines.length, 1);
  assert.ok(Math.abs(t.lines[0].box[3] - (L - 2 * 0.2 * L)) < 0.02);
});

test("containers combine needs: over the largest, box divided by its size, split along by share, split across the largest", () => {
  const T = (field, opts = {}) =>
    text({ field, rotate: 90, size: 0.5, optional: true, ...opts });
  const need = (child, texts, size = [40, 600]) => {
    const gen = make({
      spine: split("y", [
        ["auto", over(anchor("part"), child)],
        ["*", solid("base")],
      ]),
    });
    const item = gen.compose([{ id: "x", text: texts }]).collection[0];
    return gen.geometry(item, "spine", { size }).anchors.part.h;
  };
  const n = (s, across = 40) => advance(s, 0.5 * across);
  const a = "Abcdef",
    b = "Abcdefghijk";
  assert.equal(need(over(T("a"), T("b")), { a, b }), r2(n(b)));
  assert.equal(
    need(box({ at: [0, 0.1], size: [1, 0.5] }, T("a")), { a }),
    r2(n(a) / 0.5),
  );
  // a box's size across the axis narrows the text's region, and so its size
  assert.equal(
    need(box({ at: [0, 0], size: [0.5, 1] }, T("a")), { a }),
    r2(n(a, 20)),
  );
  assert.equal(
    need(
      split("y", [
        [0.25, T("a")],
        ["*", T("b")],
      ]),
      { a, b },
    ),
    r2(Math.max(n(a) / 0.25, n(b) / 0.75)),
  );
  // '*' and 'auto' parts share what the numbered parts leave
  assert.equal(
    need(
      split("y", [
        [0.5, solid("base")],
        ["auto", T("a")],
        ["*", T("b")],
      ]),
      {
        a,
        b,
      },
    ),
    r2(n(b) / 0.25),
  );
  assert.equal(
    need(
      split("x", [
        [0.5, T("a")],
        ["*", T("b")],
      ]),
      { a, b },
    ),
    r2(Math.max(n(a, 20), n(b, 20))),
  );
  // a part of size 0 needs nothing, even with text; a missing optional text needs nothing; nor does a node not drawn
  assert.equal(
    need(
      over(
        split("y", [
          [0, T("b")],
          ["*", T("a")],
        ]),
        anchor("t"),
      ),
      {
        a,
        b,
      },
    ),
    r2(n(a)),
  );
  assert.equal(need(over(T("a"), T("b")), { a }), r2(n(a)));
  assert.equal(need(over(T("a"), T("b", { when: false })), { a, b }), r2(n(a)));
  assert.equal(need(T("a"), {}), 0);
});

test("an 'auto' part is refused without a text node, with text across the axis, or with a rotate that isn't constant", () => {
  const refuse = (parts, pattern) =>
    assert.throws(() => make({ spine: split("y", parts) }), pattern);
  refuse(
    [["auto", fill("top")]],
    /layouts\.spine\.parts\[0\]\[0\]: an 'auto' part takes the length of its text, and this part holds no text node/,
  );
  refuse(
    [["auto", over(fill("top"), text({ field: "t" }))]],
    /layouts\.spine\.parts\[0\]\[1\]\.children\[1\]: a text node in an 'auto' part must run along the split's axis \("y"\); its lines run along "x"/,
  );
  refuse(
    [
      [
        "auto",
        split("x", [
          [0.5, text({ field: "t", rotate: 90 })],
          ["*", text({ field: "u" })],
        ]),
      ],
    ],
    /parts\[0\]\[1\]\.parts\[1\]\[1\]: a text node in an 'auto' part must run along/,
  );
  refuse(
    [["auto", text({ field: "t", rotate: pick(90, 270) })]],
    /parts\[0\]\[1\]\.rotate: a text node in an 'auto' part needs a constant rotate/,
  );
  refuse(
    [["auto", text({ field: "t", rotate: 90 }), { min: 0.1 }]],
    /parts\[0\]\[2\]\.min: an 'auto' part takes its text's length and doesn't give way/,
  );
  refuse(
    [[0.2, fill("top"), { most: 0.1 }]],
    /parts\[0\]\[2\]: a part has no option "most"; its option is min/,
  );
  refuse(
    [[0.2, fill("top"), 0.1]],
    /parts\[0\]\[2\]: a part's third element must be \{ min \}/,
  );
  refuse(
    [[0.2, fill("top"), { min: -0.1 }]],
    /parts\[0\]\[2\]\.min: a part's min must be a number of 0 or more, not -0\.1/,
  );
  refuse(
    [[0.2, fill("top"), { min: 0.1 }, 4]],
    /parts\[0\]: must be a \[size, layout node\] pair, or \[size, layout node, \{ min \}\]/,
  );
  // along the axis, a constant rotate and a min given as a value are accepted
  make({
    spine: split("x", [
      ["auto", text({ field: "t" })],
      [0.5, fill("top"), { min: param("m", 0.1) }],
    ]),
  });
});

test("a min read from a param is one of the layout's reads", () => {
  const gen = make({
    spine: split("y", [
      ["auto", text({ field: "t", rotate: 90 })],
      [0.5, fill("top"), { min: param("m") }],
    ]),
  });
  assert.deepEqual(gen.reads.spine.params, { m: { required: true } });
});

test("looks without 'auto' parts are unchanged: a min only counts when an 'auto' part needs room", () => {
  const plain = make({
    spine: split("y", [
      [0.3, fill("top")],
      ["*", fill("bottom")],
    ]),
  });
  const withMin = make({
    spine: split("y", [
      [0.3, fill("top"), { min: 0.1 }],
      ["*", fill("bottom"), { min: 0.2 }],
    ]),
  });
  const item = itemOf(plain, undefined, "x");
  assert.equal(
    withMin.draw(item, "spine", { size: [60, 300] }).svg,
    plain.draw(item, "spine", { size: [60, 300] }).svg,
  );
});

// every split part is an over of an anchor and its content, so the anchors give the parts' boxes
const sizesOf = (axis, parts, size, texts = {}, params = {}) => {
  const gen = make({
    spine: split(
      axis,
      parts.map(([s, child, ...rest], i) => [
        s,
        over(anchor(`p${i}`), child),
        ...rest,
      ]),
    ),
  });
  const item = gen.compose([{ id: "x", text: texts, params }]).collection[0];
  const { anchors, regions } = gen.geometry(item, "spine", { size });
  for (const { path, box: b } of regions)
    assert.ok(
      b.every(Number.isFinite) && b[2] >= 0 && b[3] >= 0,
      `${path.join(".")} at ${size}: [${b}]`,
    );
  assert.doesNotMatch(gen.draw(item, "spine", { size }).svg, /NaN|Infinity/);
  return parts.map((_, i) => anchors[`p${i}`][axis === "x" ? "w" : "h"]);
};
const tag = (opts = {}) => text({ field: "tag", optional: true, ...opts });

test("an 'auto' part that needs nothing has the size 0 beside numbered parts that sum to 1", () => {
  const S = solid("base");
  const parts = (child, opts = []) => [
    [0.6, S, ...opts],
    [0.3, S],
    [0.1, S],
    ["auto", child],
  ];
  const expected = [67.2, 33.6, 11.2, 0];
  assert.deepEqual(sizesOf("x", parts(tag()), [112, 200]), expected);
  assert.deepEqual(
    sizesOf("x", parts(tag({ when: false })), [112, 200], { tag: "Ab" }),
    expected,
  );
  assert.deepEqual(
    sizesOf("x", parts(tag(), [{ min: 0.6 }]), [112, 200]),
    expected,
  );
  // text that needs a length, with no room for it
  assert.deepEqual(
    sizesOf("x", parts(tag()), [112, 200], { tag: "Ab" }),
    expected,
  );
});

test("every part's size is a finite number of 0 or more, whatever the widths and the splits", () => {
  const S = solid("base");
  const numbers = [
    [0.6, 0.3, 0.1],
    [0.1, 0.2, 0.7],
    [0.7, 0.2, 0.1],
    [0.15, 0.35, 0.5],
    [1 / 3, 1 / 3, 1 / 3],
    [0.4, 0.3, 0.2, 0.1],
    [1 / 7, 2 / 7, 4 / 7],
    [1, 0],
  ];
  const nested = split("x", [
    [0.5, S],
    [0.5, S],
    ["auto", tag()],
  ]);
  const others = [
    [["auto", tag()]],
    [
      ["auto", tag()],
      ["auto", text({ field: "b", optional: true })],
    ],
    [
      ["auto", tag()],
      ["*", nested],
    ],
    [
      ["*", nested, { min: 0.8 }],
      ["auto", nested],
    ],
    [["*", nested]],
  ];
  for (const list of numbers)
    for (const min of [undefined, 0.4])
      for (const other of others)
        for (const texts of [{}, { tag: "Ab" }])
          for (let w = 7; w < 400; w += 119) {
            const parts = [
              ...list.map((n) =>
                min === undefined ? [n, S] : [n, S, { min }],
              ),
              ...other,
            ];
            const sizes = sizesOf("x", parts, [w, 60], texts),
              sum = sizes.reduce((a, n) => a + n, 0);
            assert.ok(Math.abs(sum - w) < 0.05, `${sizes} at ${w}`);
          }
});

test("an 'auto' split in a '*' part left a hair below 0 has parts of size 0", () => {
  const S = solid("base");
  const outer = [0.6, 0.3, 0.1].map((n) => [n, S]);
  for (const numbers of [[0.4], [0.5, 0.5], [0.7, 0.2, 0.1]]) {
    const inner = split("x", [...numbers.map((n) => [n, S]), ["auto", tag()]]);
    for (const width of [37, 112, 251.5])
      assert.equal(sizesOf("x", [...outer, ["*", inner]], [width, 60])[3], 0);
  }
});

test("random nested splits without 'auto' parts draw as moquette 0.3 draws them", () => {
  // a small seeded generator (mulberry32), so every run draws the same splits
  let seed = 1;
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (n) => Math.floor(random() * n);
  const shares = [
    [0.6, 0.3, 0.1],
    [0.7, 0.2, 0.1],
    [0.15, 0.55, 0.3],
    [0.5, 0.5],
    [0.4, 0.25],
  ];
  const slots = ["base", "a", "b"];
  const child = (depth) =>
    depth && int(2) ? node(depth - 1) : solid(slots[int(slots.length)]);
  const node = (depth) => {
    const parts = shares[int(shares.length)].map((n) => [n, child(depth)]);
    for (let stars = 1 + int(2); stars; stars--)
      parts.splice(int(parts.length + 1), 0, ["*", child(depth)]);
    return split(int(2) ? "x" : "y", parts, int(3) ? {} : { rule: 1 + int(4) });
  };
  const layouts = Object.fromEntries(
    Array.from({ length: 600 }, (_, i) => [`l${i}`, node(2)]),
  );
  const config = { palette, layouts };
  const now = createGenerator(config),
    then = previous.createGenerator(config);
  const [{ design }] = then.compose([{ id: "x" }]).collection;
  const item = { id: "x", design };
  const sizes = [
    [112, 200],
    [251.5, 60],
    [333, 377],
  ];
  const differ = Object.keys(layouts).filter((name) =>
    sizes.some(
      (size) =>
        now.draw(item, name, { size }).svg !==
        then.draw(item, name, { size }).svg,
    ),
  );
  assert.deepEqual(differ, []);
});

test("a part sized by a value node that leaves no room gives an 'auto' part the size 0", () => {
  const S = solid("base");
  const parts = [
    [param("a"), S],
    [param("b"), S],
    [param("c"), S],
    ["auto", tag()],
  ];
  assert.deepEqual(
    sizesOf("x", parts, [112, 200], {}, { a: 0.6, b: 0.3, c: 0.1 }),
    [67.2, 33.6, 11.2, 0],
  );
});

test("a nested split's '*' part left nothing but a rounding error has no need", () => {
  const S = solid("base");
  const inner = (...sizes) =>
    split("x", [...sizes.map((n) => [n, S]), ["*", tag()]]);
  // 1 − (.6 + .3 + .1) is a hair above 0, 1 − (.5 + .5) is 0
  for (const child of [inner(0.6, 0.3, 0.1), inner(0.5, 0.5)])
    assert.deepEqual(
      sizesOf(
        "x",
        [
          ["auto", child],
          ["*", S],
        ],
        [112, 200],
        { tag: "Ab" },
      ),
      [0, 112],
    );
});

test("a need too large to divide by, or below 0, still gives a finite size of 0 or more", () => {
  const S = solid("base");
  const at = (child, texts = { tag: "Ab" }) =>
    sizesOf(
      "x",
      [
        ["auto", child],
        ["*", S],
      ],
      [112, 200],
      texts,
    );
  // a need divided by a tiny share is beyond the largest number
  assert.deepEqual(at(box({ size: [1e-320, 1] }, tag())), [112, 0]);
  // letters tracked closer than their widths: the line has no length
  assert.deepEqual(at(tag({ tracking: -3 })), [0, 112]);
  assert.deepEqual(at(tag({ tracking: -3, pad: 0.2 })), [0, 112]);
  // a box whose size across the axis is below 0 keeps it, and the 'auto' part around it has the size 0
  const gen = make({
    spine: split("x", [
      ["auto", over(anchor("part"), box({ size: [1, -0.5] }, tag()))],
      ["*", S],
    ]),
  });
  const [item] = gen.compose([{ id: "x", text: { tag: "Ab" } }]).collection;
  const { anchors } = gen.geometry(item, "spine", { size: [112, 200] });
  assert.equal(anchors.part.w, 0);
});

test("geometry equals draw for 'auto' parts", () => {
  const gen = make({
    spine: split(
      "y",
      [
        [0.259, fill("top", { anchor: "top" }), { min: 0.07 }],
        ["auto", over(fill("middle"), spine())],
        ["*", fill("bottom", { anchor: "bottom" }), { min: 0.05 }],
      ],
      { rule: 2 },
    ),
  });
  for (const [id, s] of [
    ["a", "Consectetur adipiscing"],
    ["b", "Sed do eiusmod tempor incididunt"],
    ["c", "Lorem"],
  ]) {
    const item = itemOf(gen, s, id);
    for (const size of [
      [40, 230],
      [60, 300],
      [76, 360],
    ])
      assert.deepEqual(
        gen.geometry(item, "spine", { size }).anchors,
        gen.draw(item, "spine", { size }).anchors,
      );
  }
});

test("draw's paintText: false leaves out the text's glyphs and their defs, and the rest of the drawing, ids included", () => {
  const gen = make({
    spine: split("y", [
      [0.2, fill("top")],
      ["auto", over(solid("a"), spine({ on: "a", light: "base" }))],
      ["*", fill("bottom")],
    ]),
  });
  for (const s of [
    "Consectetur adipiscing",
    "Sed do eiusmod tempor incididunt",
  ]) {
    const item = itemOf(gen, s, s);
    const painted = gen.draw(item, "spine", { size: [60, 300] }),
      bare = gen.draw(item, "spine", { size: [60, 300], paintText: false });
    // the glyphs' defs, and each line's group of glyphs
    const defs = /<defs>(?:<path id="[^"]+" d="[^"]*"\/>)+<\/defs>/g,
      line =
        /<g transform="matrix\([^)]*\)" fill="#[0-9a-f]{6}">(?:<use href="#[^"]+" x="[^"]+"\/>)+<\/g>/g;
    const lines = painted.svg.match(line) || [];
    const t = gen
      .geometry(item, "spine", { size: [60, 300] })
      .regions.find((r) => r.type === "text");
    assert.equal(lines.length, t.lines.length);
    assert.equal((painted.svg.match(defs) || []).length, 1);
    assert.equal(bare.svg, painted.svg.replace(defs, "").replace(line, ""));
    assert.doesNotMatch(bare.svg, /<use href="#[^"]+" x="[^"]+"\/>/);
    assert.deepEqual(bare.anchors, painted.anchors);
    assert.deepEqual(bare.problems, painted.problems);
  }
  assert.throws(
    () =>
      gen.draw(itemOf(gen, "A"), "spine", { size: [60, 300], paintText: 0 }),
    /draw's options\.paintText must be true or false/,
  );
});

test("geometry's text regions give the font, the fitted font size and the rotation", () => {
  const gen = make({
    spine: over(
      text({ field: "a", size: 0.3, anchor: "a" }),
      text({ field: "b", rotate: 270, optional: true }),
    ),
  });
  const item = gen.compose([{ id: "x", text: { a: "Hello world" } }])
    .collection[0];
  const [a, b] = gen
    .geometry(item, "spine", { size: [300, 100] })
    .regions.filter((r) => r.type === "text");
  assert.equal(a.font, "display");
  assert.equal(a.rotate, 0);
  assert.equal(a.fontSize, r2(capToSize(0.3 * 100)));
  // a text node that sets nothing gives its rotation, and no font or size
  assert.deepEqual(
    [b.rotate, b.lines, b.font, b.fontSize],
    [270, [], undefined, undefined],
  );
});
