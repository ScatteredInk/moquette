// A cutout with fit: 'contain' (#200 L10): the whole image, or the part its show names, in the largest rectangle of its
// proportions inside the outline, over the child or colour. The search itself is tested in contain.test.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createGenerator,
  byVariant,
  toPng,
  over,
  solid,
  split,
  box,
  cutout,
  fill,
  ground,
  lookup,
  param,
} from "../src/index.js";
import { pixel } from "./pixel.js";
import { listed as result } from "./listed.js";
import { accentRoles } from "./look-roles.js";

const base = {
  palette: {
    colours: {
      cream: "#f4f1ea",
      navy: "#1d2a6b",
      red: "#d7261e",
      yellow: "#f5c518",
      teal: "#0fa3a3",
      grey: "#777777",
    },
  },
  roles: accentRoles(3, {
    ink: "#161616",
    white: "#ffffff",
    black: "#000000",
    green: "#00ff00",
  }),
  patterns: ["dots", "stripes"],
  sizes: { card: [400, 400] },
};
/** a generator whose layout `card` is `layout`, and an item with a design */
function made(layout, more = {}) {
  const gen = createGenerator({ ...base, ...more, layouts: { card: layout } });
  const [{ design }] = gen.compose([{ id: "a", params: { k: "x" } }], {
    strict: false,
  }).collection;
  return { gen, design };
}
const sized = (w, h) => ({ images: () => ({ href: "u.png", size: [w, h] }) });
const rectOf = (svg) => {
  const m = svg.match(
    /<image href="[^"]*" x="([^"]*)" y="([^"]*)" width="([^"]*)" height="([^"]*)" preserveAspectRatio="none"/,
  );
  return m?.slice(1).map(Number);
};
const near = (got, want, by = 0.02) => {
  assert.ok(got, "an image is drawn");
  got.forEach((x, i) => {
    assert.ok(Math.abs(x - want[i]) <= by, `${got} is near ${want}`);
  });
};
const RED = [255, 0, 0, 255],
  GREEN = [0, 255, 0, 255],
  BLUE = [0, 0, 255, 255];
const picture = (w, h, inside) =>
  toPng(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${inside}</svg>`,
  );
const dataUrl = (bytes) =>
  `data:image/png;base64,${Buffer.from(bytes).toString("base64")}`;

test("the whole image lies inside the outline, centred, at its proportions (rules 7, 10, 11)", () => {
  const at = (options, size) => {
    const { gen, design } = made(
      cutout({ content: "p", fit: "contain", ...options }),
    );
    const item = { id: "a", content: { p: "a.png" }, design };
    return rectOf(gen.draw(item, "card", sized(...size)).svg);
  };
  // 3 : 4 in a circle 300 across, whose centre is 200, 200: 180 × 240
  near(at({ shape: "circle", size: 0.75 }, [300, 400]), [110, 80, 180, 240]);
  // 2 : 1 in a square
  near(at({ shape: "square", size: 0.5 }, [200, 100]), [100, 150, 200, 100]);
  // a stretched square is searched in its own proportions: 1 : 1 in 400 × 100, and 4 : 1 fills it
  near(at({ shape: "square", size: [1, 0.25] }, [5, 5]), [150, 150, 100, 100]);
  near(at({ shape: "square", size: [1, 0.25] }, [80, 20]), [0, 150, 400, 100]);
});

test("a design's window with curves shows the whole image inside its curve", () => {
  // a hill whose curve reaches from its foot at 0.3 to a top at -0.3
  const hill = [["M", -0.4, 0.3], ["Q", 0, -0.9, 0.4, 0.3], ["Z"]];
  const { gen, design } = made(
    cutout({ content: "p", fit: "contain", size: 1 }),
    { userShapes: { hill }, windows: ["hill"] },
  );
  const item = { id: "a", content: { p: "a.png" }, design };
  const [x, y, w, h] = rectOf(gen.draw(item, "card", sized(5, 5)).svg);
  // the largest square on the hill's foot: at a height s its width is 0.8√(1 - s / 0.6), which is s at 0.428
  near([w, h, x + w / 2, y + h], [171.3, 171.3, 200, 320], 0.5);
  assert.match(gen.geometry(item, "card").regions[0].outline, /Q/);
});

test("cover is the default, and draws the same with fit written (rules 6, 25)", () => {
  const content = { p: "https://example.com/a.png" };
  const [plain, written] = [{}, { fit: "cover" }].map((fit) => {
    const { gen, design } = made(
      cutout({ shape: "circle", content: "p", ...fit }, fill("primary")),
    );
    return gen.draw({ id: "a", content, design }, "card").svg;
  });
  assert.equal(written, plain);
  assert.match(plain, /preserveAspectRatio="xMidYMid slice"/);
});

test("the order is child or colour, image, stroke, and only the image is recoloured (rule 8)", () => {
  const options = {
    shape: "circle",
    content: "p",
    fit: "contain",
    stroke: "ink",
    strokeWidth: 3,
    duotone: ["black", "white"],
  };
  const forms = [
    [cutout({ ...options, colour: "green" }), 'fill="#00ff00"'],
    [cutout(options, fill("primary")), "<use"],
    [cutout(options, solid("green")), 'fill="#00ff00"'],
  ];
  for (const [layout, behind] of forms) {
    const { gen, design } = made(layout);
    const { svg } = gen.draw(
      { id: "a", content: { p: "a.png" }, design },
      "card",
      sized(100, 100),
    );
    const order = [behind, "<image", 'fill="none" stroke='].map((s) =>
      svg.indexOf(s),
    );
    assert.ok(order[0] >= 0, svg);
    assert.ok(order[0] < order[1] && order[1] < order[2], svg);
    assert.equal(svg.match(/filter="url/g).length, 1);
    assert.match(svg, /<image [^>]*filter="url/);
  }
  // without the image, what is behind it is drawn as in a cutout with no image at all
  const child = cutout(
    { shape: "circle", content: "p", fit: "contain" },
    solid("green"),
  );
  const bare = made(cutout({ shape: "circle" }, solid("green")));
  const held = made(child);
  assert.equal(
    held.gen.draw({ id: "a", design: held.design }, "card", { id: "i" }).svg,
    bare.gen.draw({ id: "a", design: bare.design }, "card", { id: "i" }).svg,
  );
});

test("colour: null is the default colour behind a contained image, as in a cutout with nothing in it; an empty over() leaves nothing", () => {
  const draw = (options, child) => {
    const { gen, design } = made(
      cutout({ shape: "circle", ...options }, child),
    );
    return gen.draw({ id: "a", content: { p: "a.png" }, design }, "card", {
      ...sized(100, 100),
      id: "i",
    }).svg;
  };
  const contained = { content: "p", fit: "contain" };
  for (const options of [{}, contained]) {
    assert.equal(draw({ ...options, colour: null }), draw(options));
    assert.equal(draw({ ...options, colour: "base" }), draw(options));
  }
  const bare = draw(contained, over());
  assert.match(bare, /<image /);
  assert.doesNotMatch(bare, /<path|<rect/);
});

test("a show is placed whole, and nothing round it is drawn; turned and mirrored with the cutout (rules 5, 7)", async () => {
  // 80 × 40, red with a green square at its right end, 40–80, whose top-right quarter is blue
  const src = dataUrl(
    await picture(
      80,
      40,
      '<rect width="80" height="40" fill="#ff0000"/><rect x="40" width="40" height="40" fill="#00ff00"/><rect x="60" width="20" height="20" fill="#0000ff"/>',
    ),
  );
  const look = (turn) =>
    made(
      cutout({
        shape: "square",
        size: 0.5,
        content: "p",
        fit: "contain",
        colour: "white",
        ...turn,
      }),
    );
  const pixels = async (turn, value, points) => {
    const { gen, design } = look(turn);
    const { svg } = gen.draw(
      { id: "a", content: { p: value }, design },
      "card",
    );
    const png = await toPng(svg);
    return points.map(([x, y]) => pixel(png, x, y));
  };
  // the whole: 200 × 100 in the 200 square, white above
  const corners = [
    [110, 200],
    [210, 240],
    [290, 160],
    [200, 120],
  ];
  assert.deepEqual(await pixels({}, src, corners), [
    RED,
    GREEN,
    BLUE,
    [255, 255, 255, 255],
  ]);
  assert.deepEqual(
    await pixels({ mirror: "x" }, src, [
      [290, 200],
      [110, 160],
    ]),
    [RED, BLUE],
  );
  // a quarter turn clockwise puts the image's right end at the bottom, its top right at the bottom right
  assert.deepEqual(
    await pixels({ rotate: 90 }, src, [
      [200, 110],
      [240, 290],
      [160, 290],
    ]),
    [RED, BLUE, GREEN],
  );
  // the right half alone fills the square, upright
  assert.deepEqual(
    await pixels({}, { src, show: [0.5, 0, 0.5, 1] }, [
      [105, 105],
      [295, 105],
      [105, 295],
      [295, 295],
    ]),
    [GREEN, BLUE, GREEN, GREEN],
  );
  // a tall part has the colour each side of it, not the image round it
  const beside = await pixels({}, { src, show: [0.5, 0, 0.25, 1] }, [
    [120, 200],
    [200, 200],
    [280, 200],
  ]);
  assert.deepEqual(beside, [[255, 255, 255, 255], GREEN, [255, 255, 255, 255]]);
});

test("a duotoned part draws in toPng, however far the image reaches past it", async () => {
  const src = dataUrl(
    await picture(
      400,
      200,
      '<rect width="400" height="200" fill="#000000"/><rect x="300" y="150" width="10" height="10" fill="#ffffff"/>',
    ),
  );
  const { gen, design } = made(
    cutout({
      shape: "square",
      size: 0.5,
      content: "p",
      fit: "contain",
      duotone: ["ink", "green"],
    }),
  );
  const value = { src, show: [0.75, 0.75, 0.025, 0.05] };
  const { svg } = gen.draw({ id: "a", content: { p: value }, design }, "card");
  assert.deepEqual(pixel(await toPng(svg), 200, 200), GREEN);
});

test("the design's window holds the image, and an empty outline shows none (rule 13)", () => {
  const { gen, design } = made(
    cutout({ windowSlot: "window", content: "p", fit: "contain" }),
    { windows: ["circle"] },
  );
  const item = { id: "a", content: { p: "a.png" }, design };
  // a circle of the default size, .6 of 400: a square in it is 240 / √2
  const side = 240 / Math.SQRT2;
  near(rectOf(gen.draw(item, "card", sized(9, 9)).svg), [
    200 - side / 2,
    200 - side / 2,
    side,
    side,
  ]);
  const none = (options, more) => {
    const m = made(cutout({ content: "p", fit: "contain", ...options }), more);
    return m.gen.draw({ ...item, design: m.design }, "card", sized(9, 9)).svg;
  };
  assert.doesNotMatch(none({ shape: "circle", size: 0 }), /<image/);
  const nothing = {
    parts: [{ shape: "circle" }, { shape: "circle", size: 2, cut: true }],
  };
  assert.doesNotMatch(
    none({ shape: "nothing" }, { userShapes: { nothing } }),
    /<image/,
  );
});

test("the child is read whether or not the image is given; the image is optional with a child (rule 9)", () => {
  const child = split("y", [
    [param("share"), solid("ink")],
    ["*", solid("base")],
  ]);
  const options = { shape: "circle", content: "p" };
  const content = { p: "a.png" };
  const { gen, design } = made(cutout({ ...options, fit: "contain" }, child));
  assert.deepEqual(gen.reads.card.content, { p: { required: false } });
  assert.throws(
    () => gen.draw({ id: "a", content, design }, "card", sized(1, 1)),
    /share/,
  );
  assert.deepEqual(
    gen.problems({ id: "a", content }).map((p) => p.field),
    ["share"],
  );
  assert.deepEqual(gen.problems({ id: "a", params: { share: 0.5 } }), []);
  // an image that covers the child stands in for it
  const cover = made(cutout(options, child));
  assert.deepEqual(cover.gen.problems({ id: "a", content }), []);
  // without a child, the image is required, and with placeholders the outline is drawn
  const bare = made(cutout({ ...options, fit: "contain" }));
  const item = { id: "a", design: bare.design };
  assert.deepEqual(bare.gen.reads.card.content, { p: { required: true } });
  assert.throws(() => bare.gen.draw(item, "card"), /p/);
  const drawn = bare.gen.draw(item, "card", { placeholders: true });
  assert.equal(drawn.problems.length, 1);
  assert.doesNotMatch(drawn.svg, /<image/);
  // a lookup in the child's place must match, as the child is drawn
  const looked = made(
    cutout({ ...options, fit: "contain" }, lookup("k", { x: solid("ink") })),
  );
  assert.throws(
    () =>
      looked.gen.draw(
        { id: "a", content, params: { k: "y" }, design: looked.design },
        "card",
        sized(1, 1),
      ),
    /"y"/,
  );
});

test("draw refuses an image whose size it isn't given, with placeholders too (rules 14, 15)", async () => {
  const { gen, design } = made(
    cutout({ shape: "circle", content: "p", fit: "contain" }),
  );
  const item = (p) => ({ id: "a", content: { p }, design });
  const turned = Uint8Array.from([
    ...[0xff, 0xd8, 0xff, 0xe1, 0x00, 0x22],
    ...[0x45, 0x78, 0x69, 0x66, 0x00, 0x00],
    ...[0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08],
    ...[0x00, 0x01, 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01],
    ...[0x00, 6, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
    ...[0xff, 0xc0, 0x00, 0x0b, 0x08, 0, 80, 0, 160, 1, 1, 0x11, 0, 0xff, 0xd9],
  ]);
  const png = await picture(80, 40, "");
  const refused = [
    [
      "https://example.com/a.png",
      undefined,
      /^item "a": image "p" is a URL, https:\/\/example\.com\/a\.png; its cutout has fit: 'contain', so draw needs its size/,
    ],
    ["/a.png", undefined, /image "p" is a URL, \/a\.png;/],
    [
      "a.png",
      () => "blob:x",
      /^item "a": image "p" is a path beside the collection, a\.png; its cutout has fit: 'contain', so draw needs its size: images gave a URL/,
    ],
    ["a.png", () => png.slice(0, 12), /image "p" .* a\.png; /],
    ["a.jpg", () => turned, /a\.jpg; its EXIF orientation is 6, not 1/],
    ["data:text/plain,x", undefined, /image "p" is a data: URL; /],
  ];
  for (const [value, images, message] of refused)
    for (const placeholders of [false, true])
      assert.throws(
        () => gen.draw(item(value), "card", { images, placeholders }),
        (e) => message.test(e.message) || assert.fail(e.message),
      );
  // the size is read from bytes and from a data: URL, and both give the same place
  const read = rectOf(
    gen.draw(item("a.png"), "card", { images: () => png }).svg,
  );
  assert.deepEqual(rectOf(gen.draw(item(dataUrl(png)), "card").svg), read);
  assert.ok(Math.abs(read[2] / read[3] - 2) < 0.001);
});

test("changes and changesSince place every contained image as a square, reading none (rule 16)", () => {
  const layout = (size) =>
    cutout({ shape: "circle", content: "p", fit: "contain", size });
  const { gen, design } = made(layout(0.5));
  const stored = ["a.png", "https://example.com/a.png"].map((p, i) => ({
    id: `i${i}`,
    content: { p },
    design,
  }));
  stored.push({
    id: "part",
    content: { p: { src: "a.png", show: [0, 0, 0.5, 1] } },
    design,
  });
  assert.deepEqual(gen.changes(stored, made(layout(0.5)).gen), result());
  assert.deepEqual(gen.changesSince(stored, gen), result());
  const moved = gen.changes(stored, made(layout(0.6)).gen);
  assert.deepEqual(
    moved.items.map((i) => [i.id, i.layouts, i.errors]),
    stored.map((i) => [i.id, ["card"], []]),
  );
});

test("geometry gives the regions of the child behind a contained image, as without it (rule 20)", () => {
  const { gen, design } = made(
    over(
      cutout(
        { shape: "circle", content: "p", fit: "contain", anchor: "c" },
        box({ at: [0.1, 0.1], size: [0.5, 0.5] }, solid("ink")),
      ),
    ),
  );
  const item = { id: "a", design };
  const given = gen.geometry({ ...item, content: { p: "a.png" } }, "card");
  assert.deepEqual(given, gen.geometry(item, "card"));
  assert.ok(given.regions.some((r) => r.type === "box"));
});

test("a wrong fit, and one that places no image, are refused when the generator is made (rules 3, 7, 23, 24)", () => {
  const refuse = (options, message) =>
    assert.throws(
      () => made(cutout({ shape: "circle", ...options }, solid("ink"))),
      (e) => message.test(e.message) || assert.fail(e.message),
    );
  refuse({ fit: "contain" }, /card.*fit.*names none; give it content/);
  refuse({ content: "p", fit: "fill" }, /fit/);
  refuse({ content: "p", fit: param("fit") }, /fit/);
  // a pattern holds no image
  const inPattern = (fit) =>
    createGenerator({
      ...base,
      patterns: {
        holder: {
          type: "layers",
          children: [{ type: "cutout", shape: "circle", fit }],
        },
      },
      layouts: { card: fill("primary") },
    });
  for (const fit of ["contain", "cover"])
    assert.throws(() => inPattern(fit), /holder.*fit.*pattern/);
});

test("a contained image recoloured through three tones lies over a pattern placed directly, which geometry names", async () => {
  const src = dataUrl(
    await picture(
      90,
      90,
      '<rect width="30" height="90" fill="#000000"/><rect x="30" width="30" height="90" fill="#808080"/><rect x="60" width="30" height="90" fill="#ffffff"/>',
    ),
  );
  const { gen, design } = made(
    cutout(
      {
        shape: "square",
        size: [1, 0.5],
        content: "p",
        fit: "contain",
        duotone: ["black", "green", "white"],
      },
      fill({ pattern: "flat" }),
    ),
    { patterns: { flat: ground("black"), dots: true } },
  );
  const item = { id: "a", content: { p: src }, design };
  const png = await toPng(gen.draw(item, "card").svg);
  // the image is 200 × 200 in the middle of 400 × 200, with the pattern each side of it
  const expected = [
    [50, [0, 0, 0]],
    [130, [0, 0, 0]],
    [200, [0, 255, 0]],
    [270, [255, 255, 255]],
    [350, [0, 0, 0]],
  ];
  for (const [x, colour] of expected)
    assert.ok(
      pixel(png, x, 200)
        .slice(0, 3)
        .every((c, i) => Math.abs(c - colour[i]) <= 3),
      `${x}: ${pixel(png, x, 200)}`,
    );
  const { pattern, box: at } = gen
    .geometry(item, "card")
    .regions.find((r) => r.type === "fill");
  assert.deepEqual([pattern, at], ["flat", [-40, 80, 480, 240]]);
});

test("byVariant gives a contained cutout's options, child included; fit itself is a plain choice", () => {
  const table = (tall, round) => byVariant({ tall }, round);
  const variants = { variants: { tall: {}, round: {} } };
  const { gen: plain, design } = made(
    cutout({ shape: "circle", content: "p", fit: "contain", size: 0.5 }),
  );
  const look = (fit) =>
    createGenerator({
      ...base,
      ...variants,
      layouts: {
        card: cutout(
          {
            shape: table("square", "circle"),
            content: "p",
            fit,
            size: table([0.25, 1], 0.5),
            at: table([0.25, 0.5], [0.5, 0.5]),
            duotone: table(["black", "green", "white"], false),
          },
          table(
            split("y", [
              [param("share"), solid("ink")],
              ["*", solid("base")],
            ]),
            solid("base"),
          ),
        ),
      },
    });
  const gen = look("contain");
  const item = { id: "a", content: { p: "a.png" }, design };
  const draw = (g, more) =>
    g.draw({ ...item, ...more }, "card", { ...sized(1, 2), id: "i" }).svg;
  // 1 : 2 in 100 × 400 at the left, in three tones
  const tall = draw(gen, { variant: "tall", params: { share: 0.5 } });
  near(rectOf(tall), [50, 100, 100, 200]);
  assert.match(tall, /tableValues="0 0 1"/);
  // the other variant places the image as a look with its entries written in place
  const round = draw(gen, { variant: "round" });
  assert.deepEqual(rectOf(round), rectOf(draw(plain)));
  assert.doesNotMatch(round, /<filter/);
  // the child is read behind the image, in the variant that has it
  assert.throws(() => draw(gen, { variant: "tall" }), /share/);
  assert.deepEqual(Object.keys(gen.reads.card.variants.tall.params), ["share"]);
  assert.deepEqual(gen.reads.card.variants.round.params, {});
  // an image without a size is refused in any variant
  assert.throws(
    () =>
      gen.draw(
        { ...item, variant: "round", content: { p: "https://x.test/a.png" } },
        "card",
      ),
    /image "p" is a URL/,
  );
  assert.throws(
    () => look(table("contain", "cover")),
    /cutout's fit can't be a value node/,
  );
});
