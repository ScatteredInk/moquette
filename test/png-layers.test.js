// toPng draws every layer whole: resvg cuts each group that is clipped, masked, faded or blended to within twice the
// canvas's size of the group round it, which cost pictures the rows and columns below and right of shapes reaching far out
// of them, and stopped resvg with an error at a group wholly outside.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createGenerator,
  toPng,
  layers,
  ground,
  shape,
  range,
  repeat,
  concentric,
  rays,
  turn,
  fill,
  solid,
  over,
  split,
  box,
  border,
  cutout,
} from "../src/index.js";
import { pixelRows } from "./pixel.js";
import { accentRoles } from "./look-roles.js";

/** a PNG's size and its pixels, each [r, g, b, a] */
const pixels = (png) => {
  const rows = pixelRows(png);
  return {
    w: rows[0].length / 4,
    h: rows.length,
    at: (x, y) => [...rows[y].subarray(x * 4, x * 4 + 4)],
  };
};
const svgOf = (w, h, inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${inner}</svg>`;
const rect = (w, h, colour) => `<path d="M0 0H${w}V${h}H0Z" fill="${colour}"/>`;
const clipped = (w, h, inner) =>
  `<clipPath id="c">${rect(w, h, "red")}</clipPath><g clip-path="url(#c)">${inner}</g>`;
const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="20" fill="blue"/>`;
/** every pixel of an SVG's PNG is `want` */
const allOf = async (svg, want, what, options) => {
  const { w, h, at } = pixels(await toPng(svg, options));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const seen = at(x, y);
      // compared as an array only to say how they differ, as a picture has millions of pixels
      if (want.some((n, i) => n !== seen[i]))
        assert.deepEqual(seen, want, `${what} at ${x}, ${y}`);
    }
  return [w, h];
};

test("a faded group in a clipped one keeps its rows and columns, however far its shapes reach", async () => {
  const half = [255, 0, 0, 128];
  for (const far of [150, 900])
    for (const [w, h, x, y] of [
      [200, 25, 100, -far],
      [25, 200, -far, 100],
      [200, 25, 100, far],
      [25, 200, far, 100],
      [60, 60, -far, -far],
    ])
      await allOf(
        svgOf(
          w,
          h,
          clipped(w, h, `<g opacity=".5">${rect(w, h, "red")}${dot(x, y)}</g>`),
        ),
        half,
        `${w} × ${h}, reaching to ${x}, ${y}`,
      );
});

test("a group wholly outside the picture doesn't stop resvg", async () => {
  for (const [x, y] of [
    [100, -400],
    [100, 400],
    [-900, 10],
    [900, 10],
  ])
    await allOf(
      svgOf(
        200,
        25,
        clipped(
          200,
          25,
          `${rect(200, 25, "red")}<g opacity=".5">${dot(x, y)}</g>`,
        ),
      ),
      [255, 0, 0, 255],
      `a group at ${x}, ${y}`,
    );
});

test("layers in a mask, in a <use> and in turned groups are whole too, at any width", async () => {
  const inside = `<g opacity=".5">${rect(200, 25, "white")}${dot(100, -300)}</g>`;
  await allOf(
    svgOf(
      200,
      25,
      `<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="25">${clipped(200, 25, inside)}</mask><rect width="200" height="25" mask="url(#m)"/>`,
    ),
    [0, 0, 0, 128],
    "in a mask",
  );
  await allOf(
    svgOf(
      200,
      25,
      `<defs><g id="u">${inside}</g></defs>${clipped(200, 25, '<use href="#u"/>')}`,
    ),
    [255, 255, 255, 128],
    "in a <use>",
  );
  // two turns, one in the other, and what they hold turned back: resvg takes the box of each turned box
  const turned = (deg, inner) =>
    `<g transform="rotate(${deg} 100 12)" opacity=".999">${inner}</g>`;
  const png = pixels(
    await toPng(
      svgOf(
        200,
        25,
        clipped(
          200,
          25,
          turned(
            45,
            turned(45, `<path d="M-200-300H400V300H-200Z" fill="red"/>`),
          ),
        ),
      ),
    ),
  );
  for (const x of [0, 199])
    for (const y of [0, 24]) assert.ok(png.at(x, y)[3] > 250, `${x}, ${y}`);
  const wide = svgOf(
    200,
    25,
    clipped(
      200,
      25,
      `<g opacity=".5">${rect(200, 25, "red")}${dot(100, -300)}</g>`,
    ),
  );
  for (const width of [90, 200, 500])
    assert.deepEqual(
      await allOf(wide, [255, 0, 0, 128], `${width} wide`, { width }),
      [width, Math.round(width / 8)],
    );
});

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
const inks = { ink: "#141414", white: "#ffffff" };
/** the pixels of a layout's drawing at a size, its slot `s` filled with `pattern` */
const drawn = async (layout, pattern, size) => {
  const gen = createGenerator({
    palette,
    roles: accentRoles(3, inks),
    patterns: typeof pattern === "string" ? [pattern] : { p: pattern },
    slots: { s: [typeof pattern === "string" ? pattern : "p"] },
    layouts: { strip: over(solid("white"), layout) },
    sizes: { strip: size },
  });
  const [item] = gen.compose([{ id: "x" }], { strict: false }).collection;
  return pixels(await toPng(gen.draw(item, "strip").svg));
};

const PATTERNS = {
  "a circle beyond its cell": layers(
    ground("a"),
    shape("circle", { colour: "b", size: 3 }),
  ),
  "circles beyond theirs": layers(
    ground("a"),
    repeat({ across: 2 }, shape("circle", { colour: "b", size: range(1, 4) })),
  ),
  concentric: layers(
    ground("a"),
    concentric({ from: 2, step: 0.4 }, shape("circle", { colour: "b" })),
  ),
  "turned rays": turn(30, layers(ground("a"), rays({ count: 7, colour: "b" }))),
  "faded cells": layers(
    ground("a"),
    repeat(
      { across: 1 },
      { ...shape("circle", { colour: "b", size: 1.6 }), opacity: 0.5 },
    ),
  ),
};
const square = { shape: "square", size: [1, 1] };
/** each layout, faded and not: `o` is `{ opacity }` or nothing */
const LAYOUTS = {
  "a fill": (o) => fill("s", o),
  "an over round it": (o) => ({ ...over(fill("s")), ...o }),
  "a split": (o) => ({
    ...split("y", [
      [0.5, fill("s")],
      ["*", fill("s")],
    ]),
    ...o,
  }),
  "a long region in a page": (o) =>
    box({ at: [0, 0.3], size: [1, 0.3] }, fill("s", o)),
  "a cutout": (o) => cutout({ ...square, ...o }, fill("s")),
  "a turned cutout": (o) => cutout({ ...square, rotate: 20, ...o }, fill("s")),
  "a mitred border": (o) => border({ slot: "s", thickness: 8, ...o }),
};

for (const [pn, pattern] of Object.entries(PATTERNS))
  test(`a faded node in a strip is its plain drawing blended with the page, in every layout: ${pn}`, async () => {
    let n = 0;
    for (const [ln, layout] of Object.entries(LAYOUTS)) {
      const size = n++ % 2 ? [160, 20] : [20, 160];
      const plain = await drawn(layout({}), pattern, size),
        faded = await drawn(layout({ opacity: 0.5 }), pattern, size);
      for (let y = 0; y < plain.h; y++)
        for (let x = 0; x < plain.w; x++) {
          const want = plain.at(x, y).map((c) => (c + 255) / 2),
            got = faded.at(x, y);
          // an edge's shade is rounded a little differently in a layer that begins elsewhere
          assert.ok(
            want.every((c, i) => Math.abs(c - got[i]) <= 12),
            `${ln}, ${size}, at ${x}, ${y}: ${got} is not ${want}`,
          );
        }
    }
  });

test("opacity in a node that is faded, and on a pattern's own node, in a strip", async () => {
  const size = [240, 30],
    pattern = PATTERNS["circles beyond theirs"];
  const plain = await drawn(fill("s"), pattern, size);
  for (const [what, faded, share] of [
    [
      "one in the other",
      await drawn(
        { ...over(fill("s", { opacity: 0.5 })), opacity: 0.5 },
        pattern,
        size,
      ),
      0.25,
    ],
    [
      "the pattern's root",
      await drawn(fill("s"), { ...pattern, opacity: 0.5 }, size),
      0.5,
    ],
  ])
    for (let y = 0; y < 30; y++)
      for (let x = 0; x < 240; x++)
        plain.at(x, y).forEach((c, i) => {
          const want = 255 + (c - 255) * share;
          assert.ok(
            Math.abs(want - faded.at(x, y)[i]) <= 3,
            `${what}, at ${x}, ${y}`,
          );
        });
});

test("a strip without opacity is drawn whole: burst, and a pattern's region filled with another", async () => {
  const whole = async (patterns, size) => {
    const gen = createGenerator({
      palette,
      roles: accentRoles(3, inks),
      patterns,
      slots: { s: [Object.keys(patterns)[0]], q: ["dots"] },
      layouts: { strip: fill("s") },
      sizes: { strip: size },
    });
    const [item] = gen.compose([{ id: "x" }], { strict: false }).collection;
    const { w, h, at } = pixels(await toPng(gen.draw(item, "strip").svg));
    for (let x = 5; x < w; x += 10)
      for (const y of [1, h >> 1, h - 2])
        assert.equal(at(x, y)[3], 255, `${size}, ${x}, ${y}`);
  };
  await whole({ burst: true, dots: true }, [800, 100]);
  await whole({ p: repeat({ across: 1 }, fill("q")), dots: true }, [400, 100]);
});

/** [r, g, b, a] of every pixel, for comparing two PNGs of one size */
const flat = (png) => pixelRows(png).flatMap((row) => [...row]);
/** a red ground, faded with a dot in it, in a clip: loses rows unless the canvas is enlarged */
const losing = (dotted, around = (g) => g) =>
  svgOf(
    200,
    25,
    clipped(
      200,
      25,
      around(`<g opacity=".5">${rect(200, 25, "red")}${dotted}</g>`),
    ),
  );
const HALF = [255, 0, 0, 128];

test("one layer wholly outside the picture is drawn as nothing", async () => {
  await allOf(
    svgOf(200, 25, '<g opacity=".5"><path d="M-14 67h110v177h-110Z"/></g>'),
    [0, 0, 0, 0],
    "a group below",
  );
});

test("a drawing with text outlines is as whole as one without", async () => {
  // text is a <use> for each glyph in a scaled group, which turns nothing: a layer there is as large as what it holds
  const glyphs = `<defs><path id="t" d="M0 0H700V700H0Z"/></defs><g transform="matrix(.01 0 0 -.01 20 10)"><use href="#t" x="600" fill="none"/></g>`;
  // drawn over 5 million pixels: measured as if it were turned, it would be over the limit
  await allOf(
    losing('<circle cx="100" cy="-4500" r="500" fill="blue"/>').replace(
      "</svg>",
      `${glyphs}</svg>`,
    ),
    HALF,
    "with text",
  );
});

test("a group that is mirrored, turned or slanted is whole", async () => {
  for (const m of [
    "matrix(-1 0 0 1 200 0)",
    "matrix(1 0 0 -1 0 25)",
    "matrix(0 1 -1 0 112 -87)",
    "matrix(.8 .6 -.6 .8 10 -57)",
    "matrix(.8 .6 .6 -.8 10 -47)",
    "matrix(1 0 .7 1 0 0)",
    "matrix(1 .4 0 1 0 -40)",
    "scale(2 .5)",
    "rotate(90 100 12)",
    "rotate(33 100 12) scale(-1 1) translate(-200 0)",
  ])
    for (const [x, y] of [
      [100, -200],
      [-450, 10],
    ]) {
      const big = `<path d="M-300-300H500V400H-300Z" fill="red"/>`;
      const svg = losing("").replace(
        /<g opacity.*<\/g><\/g>/,
        `<g transform="${m}"><g opacity=".5">${big}${dot(x, y)}</g></g></g>`,
      );
      const got = flat(await toPng(svg));
      assert.ok(
        got.every((v, i) => i % 4 !== 3 || Math.abs(v - 128) < 2),
        `${m}, ${x}, ${y}`,
      );
    }
});

test("a drawing too large to be drawn whole is refused, with a width that will do", async () => {
  const far = losing('<circle cx="100" cy="-5000" r="500" fill="blue"/>');
  await allOf(far, HALF, "at its own size");
  await assert.rejects(toPng(far, { width: 2000 }), (e) => {
    const say = e.message.match(
      /^toPng can't draw this SVG whole at 2000 × 250 pixels: .* cover \d+ million pixels, and the most is 74 million; give toPng a smaller width, such as (\d+), or keep the pattern's shapes nearer the picture$/,
    );
    // all that is drawn is 1000 × 5525 at a width of 200
    const covers = (w) => 1000 * 5525 * (w / 200) ** 2;
    return covers(Number(say?.[1])) < 74e6;
  });
});

test("a drawing as large that loses nothing isn't refused, and is as it was", async () => {
  // right of and below the picture, what is cut off is outside it
  await allOf(
    losing('<circle cx="700" cy="5000" r="500" fill="blue"/>'),
    HALF,
    "nested, reaching down",
    { width: 2000 },
  );
  await allOf(
    svgOf(
      200,
      25,
      `<g opacity=".5">${rect(200, 25, "red")}<circle cx="100" cy="-5000" r="500" fill="blue"/></g>`,
    ),
    HALF,
    "one layer, reaching up",
    { width: 2000 },
  );
});

for (const [w, h] of [
  [1000, 1400],
  [800, 100],
])
  test(`thin lines are not lost: ${w} × ${h}`, async () => {
    const far = `<path d="M-3000-3000h10v10h-10Z"/>`;
    const lines = Array.from(
      { length: h / 20 },
      (_, i) => `M0 ${i * 20 + 10.5}H${w}`,
    ).join("");
    const { at } = pixels(
      await toPng(
        svgOf(
          w,
          h,
          clipped(
            w,
            h,
            `<g opacity=".9">${far}<path d="${lines}" stroke="#808080"/></g>`,
          ),
        ),
      ),
    );
    for (let y = 10; y < h; y += 20)
      for (const x of [1, w >> 1, w - 2])
        assert.equal(at(x, y)[3], 230, `${w} × ${h}, at ${x}, ${y}`);
  });

test("a fill under a transparent image is not lost", async () => {
  const clear =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNgAAIAAAUAAen63NgAAAAASUVORK5CYII=";
  await allOf(
    losing(dot(100, -300)).replace(
      "</svg>",
      `<image width="200" height="25" href="${clear}"/></svg>`,
    ),
    HALF,
    "under an image",
  );
});

test("an SVG with what isn't measured is drawn as it is", async () => {
  const lost = async (svg) =>
    flat(await toPng(svg)).filter((v, i) => i % 4 === 3 && v === 0).length;
  const dotted = dot(100, -300);
  assert.equal(await lost(losing(dotted)), 0);
  for (const more of [
    "<text>a</text>",
    '<svg width="5" height="5"></svg>',
    "<style>.a{fill:red}</style>",
    '<filter id="f"><feGaussianBlur stdDeviation="2"/></filter>',
    "<!-- a note -->",
  ])
    assert.ok(
      (await lost(losing(dotted).replace("</svg>", `${more}</svg>`))) > 0,
      more,
    );
});

test("an SVG drawn larger or smaller than its viewBox is as whole as one that isn't", async () => {
  // groups of a pattern's cells past the right and the bottom edge, which stop resvg at twice the size
  const group = (n, x, y, w) =>
    `<g transform="translate(${x} ${y})"><clipPath id="c${n}">${rect(w, w, "red")}</clipPath><g clip-path="url(#c${n})">${rect(w, w, "blue")}</g></g>`;
  const inner = clipped(
    300,
    220,
    `${rect(150, 220, "red")}${group(1, 313.38, -129.46, 55.54)}${group(2, 294.14, 311.57, 20.25)}`,
  );
  const own = svgOf(300, 220, inner),
    sized = (attributes) =>
      own.replace('viewBox="0 0 300 220" width="300" height="220"', attributes);
  for (const width of [150, 600, 900])
    assert.deepEqual(
      await toPng(
        sized(
          `viewBox="0 0 300 220" width="${width}" height="${(width * 220) / 300}"`,
        ),
      ),
      await toPng(own, { width }),
      `at ${width}`,
    );
  // without a width and height, or a viewBox, an SVG is as large as the other says
  assert.deepEqual(
    await toPng(sized('viewBox="0 0 300 220"')),
    await toPng(own),
  );
  assert.deepEqual(
    await toPng(sized('width="300" height="220"')),
    await toPng(own),
  );
  // nor is one of these stopped at a group far outside
  for (const root of ['viewBox="0 0 200 25"', 'width="200" height="25"'])
    await allOf(
      svgOf(
        200,
        25,
        clipped(
          200,
          25,
          `${rect(200, 25, "red")}<g opacity=".5">${dot(900, 10)}</g>`,
        ),
      ).replace('viewBox="0 0 200 25" width="200" height="25"', root),
      [255, 0, 0, 255],
      root,
    );
  // in a wider root, the picture is in the middle
  const wide = pixels(
    await toPng(sized('viewBox="0 0 300 220" width="800" height="440"')),
  );
  assert.deepEqual([wide.w, wide.h], [800, 440]);
  assert.deepEqual(wide.at(98, 220), [0, 0, 0, 0]);
  assert.deepEqual(wide.at(102, 220), [255, 0, 0, 255]);
  assert.deepEqual(wide.at(398, 220), [255, 0, 0, 255]);
  assert.deepEqual(wide.at(402, 220), [0, 0, 0, 0]);
});

test("a PNG drawn on a larger canvas is as high as one that isn't, whatever the SVG's own size", async () => {
  const size = async (svg, options) => {
    const { w, h } = pixels(await toPng(svg, options));
    return [w, h];
  };
  for (const [own, width, want] of [
    ['width="250.5" height="125.25"', undefined, [251, 125]],
    ['width="250.5" height="125.25"', 640, [640, 320]],
    ['width="50mm" height="25mm"', 640, [640, 320]],
    ['width="200.4" height="99.6"', 640, [640, 318]],
    ['width="70%"', 640, [640, 457]],
    ["width = '300' height='90'", 77, [77, 23]],
  ])
    for (const more of ["", `<g opacity=".5">${dot(1900, 10)}</g>`]) {
      const svg = svgOf(
        200,
        100,
        clipped(200, 100, rect(200, 100, "red") + more),
      );
      assert.deepEqual(
        await size(svg.replace('width="200" height="100"', own), { width }),
        want,
        `${own} at ${width}${more && ", with a group far outside"}`,
      );
    }
  // the scale is rounded as resvg rounds it: 396 × 116 / 96 is 478.5
  const tall = (more) =>
    svgOf(96, 396, clipped(96, 396, rect(96, 396, "red") + more));
  for (const more of ["", `<g opacity=".5">${dot(1900, 10)}</g>`])
    assert.deepEqual(await size(tall(more), { width: 116 }), [116, 479]);
});

test("an SVG whose root has a prefix is drawn as it is", async () => {
  const prefixed = (inner) =>
    `<svg:svg xmlns:svg="http://www.w3.org/2000/svg" viewBox="0 0 40 20">${inner}</svg:svg>`;
  const square = '<svg:rect width="40" height="20" fill="red"';
  await allOf(
    prefixed(`<svg:g opacity=".5">${square}/></svg:g>`),
    [255, 0, 0, 128],
    "a faded group",
  );
  await allOf(
    prefixed(
      `<svg:mask id="m">${square.replace("red", "white")}/></svg:mask>${square} mask="url(#m)"/>`,
    ),
    [255, 0, 0, 255],
    "a mask",
  );
});

test("an SVG that isn't measured and stops resvg is refused, saying why, and the next is drawn", async () => {
  const far = `<g opacity=".5">${dot(900, 10)}</g>`,
    svg = svgOf(200, 25, clipped(200, 25, rect(200, 25, "red") + far));
  await assert.rejects(
    toPng(svg.replace("</svg>", "<style>.a{fill:red}</style></svg>")),
    /toPng can't draw this SVG: resvg stopped at it, as it does at a clipped, masked or faded group that lies far outside the picture/,
  );
  await allOf(svg, [255, 0, 0, 255], "the next");
});

test("a masked group and a filter with a region of its own are measured", async () => {
  const filter = `<filter id="f" filterUnits="userSpaceOnUse" x="-1" y="-300" width="202" height="326"><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0"/></filter>`;
  await allOf(
    losing("", (g) => `${filter}<g filter="url(#f)">${g}</g>`),
    HALF,
    "a filter",
  );
  const mask = `<mask id="m" maskUnits="userSpaceOnUse" x="-1" y="-400" width="202" height="426">${rect(200, 25, "white")}${dot(100, -300)}</mask>`;
  await allOf(
    losing(dot(100, -300), (g) => `${mask}<g mask="url(#m)">${g}</g>`),
    HALF,
    "a masked group",
  );
});

test("a pattern reaching far out doesn't count for the layers of an image elsewhere in the drawing", async () => {
  // drawn over 400 million pixels at this width; the image's layers, one in the other, lie inside the picture
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const svg = svgOf(
    200,
    100,
    `${rect(200, 100, "red")}<clipPath id="r"><path d="M0 0H100V100H0Z"/></clipPath><g clip-path="url(#r)">${dot(-900, -900)}${dot(900, 900)}</g><clipPath id="i"><path d="M100 0H200V100H100Z"/></clipPath><g clip-path="url(#i)"><image href="${png}" x="100" y="0" width="100" height="100" preserveAspectRatio="xMidYMid slice"/></g>`,
  );
  const { at } = pixels(await toPng(svg, { width: 2400 }));
  assert.deepEqual(at(600, 600), [255, 0, 0, 255]);
  assert.notDeepEqual(at(1800, 600), [255, 0, 0, 255]);
});

test("a turned region's layers are measured in the turned frame, so one that loses nothing isn't refused", async () => {
  // its box is 380 × 380 there, and 540 × 540 on the page, beginning less than the picture's size outside it
  const svg = svgOf(
    200,
    200,
    `<g transform="rotate(45 100 100)"><g opacity=".5"><path d="M-90-90H290V290H-90Z" fill="red"/><g opacity=".999"><path d="M0 0H10V10H0Z" fill="red"/></g></g></g>`,
  );
  await allOf(svg, HALF, "turned", { width: 1700 });
});

test("what a filter with a region holds doesn't count past the region, unless it holds layers itself", async () => {
  const region =
    'filterUnits="userSpaceOnUse" x="-1" y="-1" width="202" height="102"';
  const filtered = (body) =>
    svgOf(
      200,
      100,
      `<filter id="f" ${region}><feComponentTransfer/></filter><clipPath id="c"><path d="M0 0H200V100H0Z"/></clipPath><g opacity=".5"><g filter="url(#f)"><g clip-path="url(#c)"><path d="M-20000 0h10v10h-10Z"/>${body}</g></g></g>`,
    );
  // it would cover 72 million pixels at this width if the shape far to the left counted
  await allOf(filtered(rect(200, 100, "red")), HALF, "region", { width: 1200 });
  await allOf(
    filtered(`<g opacity=".999">${rect(200, 100, "red")}</g>`),
    HALF,
    "layers in it",
  );
});

const faded = (far) =>
  svgOf(
    300,
    300,
    `<g opacity=".5">${far}<g opacity=".999">${rect(300, 300, "red")}</g></g>`,
  );
const FAR = {
  // 4.5 pictures across, 5 above
  circle:
    '<path d="M-1125 -900A675 675 0 0 1 225 -900A675 675 0 0 1 -1125 -900Z"/>',
  // drawn to 250 above the picture, with a control point 700 above it
  cubic: '<path d="M0 -100C0 -700 300 500 300 -100Z"/>',
  relative: '<path d="m0-100c0-600 300 600 300 0s-100-300-300 0z"/>',
  quadratic: '<path d="M0 -100Q150 -700 300 -100Z"/>',
  mitre:
    '<path d="M50 -100L150 -280L250 -100" fill="none" stroke="red" stroke-width="80"/>',
};
for (const [what, far] of Object.entries(FAR))
  for (const width of what === "circle" || what === "cubic"
    ? [900, 1200]
    : [900])
    test(`a far curve is measured by its control points, and a far mitred corner by its point, as resvg's layers are: ${what} at ${width}`, async () => {
      // what is lost is lost along a whole side
      const { at } = pixels(await toPng(faded(far), { width }));
      for (let k = 0; k < width; k++)
        for (const [x, y] of [
          [1, k],
          [k, width - 1],
        ])
          assert.deepEqual(at(x, y), HALF, `${what} at ${width}: ${x}, ${y}`);
    });

// an outline with a hole, for a shape in a pattern
const RING = [
  ["M", -0.45, 0],
  ["A", 0.45, 0, 1, 0.45, 0],
  ["A", 0.45, 0, 1, -0.45, 0],
  ["Z"],
  ["M", -0.18, 0],
  ["A", 0.18, 0, 0, 0.18, 0],
  ["A", 0.18, 0, 0, -0.18, 0],
  ["Z"],
];

test("a lattice of holed, stroked shapes that hold a child is drawn whole, however wide the stroke", async () => {
  const ringed = (strokeWidth) => {
    const gen = createGenerator({
      palette,
      roles: accentRoles(3, inks),
      userShapes: { ring: RING },
      patterns: {
        p: layers(
          ground("base"),
          repeat(
            { across: 2 },
            shape(
              "ring",
              { size: 1, stroke: "ink", strokeWidth },
              layers(ground("a"), shape("square", { colour: "b", size: 0.1 })),
            ),
          ),
        ),
      },
      slots: { s: ["p"] },
      layouts: { tile: fill("s") },
      sizes: { tile: [200, 200] },
    });
    const [item] = gen.compose([{ id: "x" }]).collection;
    return gen.draw(item, "tile").svg;
  };
  // cells past the right and bottom edges are groups outside the picture, beside strokes that reach far left of it
  for (const width of [90, 200, 500])
    await allOf(ringed(2), [20, 20, 20, 255], `${width} wide`, { width });
  // with a thin stroke, the ground shows in the hole, the child in the ring and the stroke on its edge
  const { at } = pixels(await toPng(ringed(0.04)));
  for (const [x, y] of [
    [50, 50],
    [150, 150],
  ]) {
    assert.deepEqual(at(x + 45, y), [20, 20, 20, 255], "the edge");
    assert.deepEqual(at(x, y + 18), [20, 20, 20, 255], "the hole's edge");
    assert.notDeepEqual(at(x + 32, y), at(x, y), "the child and the ground");
    assert.deepEqual(at(x + 32, y), at(82, 50), "the child");
    assert.deepEqual(at(x, y), at(1, 1), "the ground");
  }
});

test("holes, clips and masks in groups outside the picture are whole beside a stroke far wider than it", async () => {
  const hollow = "M10 10H90V90H10ZM30 30H70V70H30Z", // a hole only by evenodd
    cut = "M10 10H90V90H10ZM30 30V70H70V30Z", // a hole by its direction
    all = `<path d="M-50-50H150V150H-50Z" fill="blue"/>`;
  const clip = (id, d, inner, rule = "") =>
    `<clipPath id="${id}"><path d="${d}"${rule}/></clipPath><g clip-path="url(#${id})">${inner}</g>`;
  const evenodd = ' clip-rule="evenodd"';
  const mask = (id, inner) =>
    `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><path d="${cut}" fill="white"/></mask><g mask="url(#${id})">${inner}</g>`;
  const KINDS = {
    "a hole": (id) => clip(id, cut, all),
    "an evenodd hole": (id) => clip(id, hollow, all, evenodd),
    "an evenodd fill": (id) =>
      clip(
        id,
        "M0 0H100V100H0Z",
        `<path d="${hollow}" fill="blue" fill-rule="evenodd"/>`,
      ),
    "a clip in a clip": (id) =>
      clip(id, cut, clip(`${id}-in`, "M0 0H100V100H0Z", all)),
    "holes in each other": (id) =>
      clip(id, cut, clip(`${id}-in`, hollow, all, evenodd)),
    "a mask in a clip": (id) =>
      clip(id, "M0 0H100V100H0Z", mask(`${id}-in`, all)),
    "a clip in a mask": (id) =>
      mask(id, clip(`${id}-in`, hollow, all, evenodd)),
  };
  const RED = [255, 0, 0, 255],
    BLUE = [0, 0, 255, 255];
  const strokes = {
    mitred: 'stroke-linejoin="miter"',
    dashed: 'stroke-dasharray="400 1" stroke-linecap="square"',
  };
  for (const [kind, group] of Object.entries(KINDS))
    for (const [line, more] of Object.entries(strokes)) {
      const cells = [0, 100, 200].flatMap((x) =>
        [0, 100, 200].map(
          (y) =>
            `<g transform="translate(${x} ${y})">${group(`g-${x}-${y}`)}</g>`,
        ),
      );
      const svg = svgOf(
        200,
        200,
        clipped(
          200,
          200,
          `<path d="M-300 100H300" fill="none" stroke="red" stroke-width="400" ${more}/>${cells.join("")}`,
        ),
      );
      const { at } = pixels(await toPng(svg));
      for (const x of [0, 100])
        for (const y of [0, 100])
          for (const [px, py, want] of [
            [5, 50, RED],
            [20, 50, BLUE],
            [50, 50, RED],
            [80, 50, BLUE],
            [50, 80, BLUE],
          ])
            assert.deepEqual(
              at(x + px, y + py),
              want,
              `${kind}, ${line}, at ${x + px}, ${y + py}`,
            );
    }
});
