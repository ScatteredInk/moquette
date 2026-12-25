// The part of an image a cutout shows (#172 I16): an item's image may be { src, show }, and every cutout shows that part
// as large as fits in its frame, measured from the image's header or the size images gives.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  loadFont,
  checkCollection,
  parseCollection,
  formatCollection,
  toPng,
  over,
  solid,
  cutout,
  fill,
} from "../src/index.js";
import { imageSize } from "../src/collection.js";
import { framed } from "../src/layouts.js";
import { pixel } from "./pixel.js";
import { listed as result } from "./listed.js";
import { accentRoles } from "./look-roles.js";

const look = {
  palette: {
    colours: {
      cream: "#f4f1ea",
      navy: "#1d2a6b",
      red: "#d7261e",
      yellow: "#f5c518",
      teal: "#0fa3a3",
      black: "#161616",
    },
  },
  roles: accentRoles(3, { ink: "#161616" }),
  patterns: ["dots", "stripes"],
  layouts: {
    // a circle the image fills, with a pattern without one
    card: over(
      solid("base"),
      cutout({ shape: "circle", content: "cover", size: 0.8 }, fill("primary")),
    ),
  },
  sizes: { card: [100, 100] },
};
const gen = createGenerator(look);
const [{ design }] = gen.compose([{ id: "low-tide" }]).collection;
const item = (content) => ({ id: "low-tide", content, design });
const imageTag = (svg) => svg.match(/<image [^>]*>/)[0];
const show = [0.55, 0.2, 0.3, 0.4];

// a 40 × 30 PNG made by toPng
const png = await toPng(
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><rect width="40" height="30" fill="#0000ff"/></svg>',
);
const b64 = (bytes) => Buffer.from(bytes).toString("base64");
// a GIF's header: GIF89a, then its width and height, little-endian
const gif = (w, h) =>
  Uint8Array.from([
    ...new TextEncoder().encode("GIF89a"),
    w & 255,
    w >> 8,
    h & 255,
    h >> 8,
    0,
    0,
    0,
  ]);
// a JPEG's header up to its frame: SOI, a JFIF APP0, optionally an Exif APP1 with an orientation (little- or big-endian),
// then a start of frame (SOF0, or SOF2 with `progressive`). `long` writes the orientation as a LONG; `dht` puts a Huffman
// table segment (FFC4, not a frame) before the frame, and `fill` an FF fill byte before its marker
const jpeg = (
  w,
  h,
  {
    orientation,
    le = false,
    progressive = false,
    long = false,
    dht = false,
    fill = false,
  } = {},
) => {
  const u16 = (n) => (le ? [n & 255, n >> 8] : [n >> 8, n & 255]);
  const exif =
    orientation === undefined
      ? []
      : [
          ...[0xff, 0xe1, 0x00, 0x22],
          ...[0x45, 0x78, 0x69, 0x66, 0x00, 0x00],
          ...(le ? [0x49, 0x49, 0x2a, 0x00] : [0x4d, 0x4d, 0x00, 0x2a]),
          ...(le ? [8, 0, 0, 0] : [0, 0, 0, 8]),
          ...u16(1),
          ...u16(0x0112),
          ...u16(long ? 4 : 3),
          ...(le ? [1, 0, 0, 0] : [0, 0, 0, 1]),
          ...(long
            ? le
              ? [orientation, 0, 0, 0]
              : [0, 0, 0, orientation]
            : [...u16(orientation), 0, 0]),
          ...[0, 0, 0, 0],
        ];
  return Uint8Array.from([
    ...[0xff, 0xd8],
    ...[0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 1, 1, 0, 0, 1],
    ...[0, 1, 0, 0],
    ...exif,
    ...(dht ? [0xff, 0xc4, 0x00, 0x06, 0x00, 1, 2, 3] : []),
    ...(fill ? [0xff] : []),
    ...[0xff, progressive ? 0xc2 : 0xc0, 0x00, 0x0b, 0x08],
    ...[h >> 8, h & 255, w >> 8, w & 255, 0x01, 0x01, 0x11, 0x00],
    ...[0xff, 0xd9],
  ]);
};

test("a content value is a string or { src, show }; { src } and show: null are the string (rule 1)", () => {
  const images = () => png;
  const plain = gen.draw(item({ cover: "images/a.png" }), "card", { images });
  for (const value of [
    { src: "images/a.png" },
    { src: "images/a.png", show: null },
  ]) {
    const { svg } = gen.draw(item({ cover: value }), "card", { images });
    // the same SVG, ids included
    assert.equal(svg, plain.svg, JSON.stringify(value));
  }
  // { src: "" } is no image: a required one is missing
  const required = createGenerator({
    ...look,
    layouts: { card: cutout({ shape: "circle", content: "cover" }) },
  });
  assert.throws(
    () => required.draw(item({ cover: { src: "" } }), "card"),
    /needs content "cover"/,
  );
  assert.deepEqual(
    required
      .problems(item({ cover: { src: "" } }))
      .map((p) => [p.field, p.problem]),
    [["cover", "missing"]],
  );
  assert.deepEqual(required.problems(item({ cover: { src: "a.png" } })), []);
});

test("checkCollection and parseCollection refuse a malformed image, naming the item and the image (rules 1, 2)", () => {
  const ok = [
    { src: "images/a.png" },
    { src: "images/a.png", show: null },
    { src: "images/a.png", show },
    { src: "images/a.png", show: [0, 0, 1, 1] },
    { src: "data:image/png;base64,iVBORw0KGgo", show },
    { src: "https://example.com/a.png" },
    { src: "" },
  ];
  for (const value of ok) {
    const collection = [{ id: "a", content: { cover: value } }];
    assert.equal(checkCollection(collection), collection);
    assert.deepEqual(parseCollection(JSON.stringify(collection)), collection);
  }
  const who = 'item "a": image "cover"';
  for (const [value, message] of [
    [
      3,
      /item "a": content\.cover must be a string or \{ src, show, darkness \}/,
    ],
    [
      ["a.png"],
      /item "a": content\.cover must be a string or \{ src, show, darkness \}/,
    ],
    [{ src: "a.png", focus: [0.5, 0.5] }, `${who} has the key "focus"`],
    [{ show }, `${who}: src must be a string`],
    [{ src: 3 }, `${who}: src must be a string`],
    [{ src: "a.png", show: [0.5, 0.5, 0.2] }, `${who} has show [0.5,0.5,0.2]`],
    [{ src: "a.png", show: [-0.1, 0, 0.5, 0.5] }, `${who} has show`],
    [{ src: "a.png", show: [0, 0, 0, 0.5] }, `${who} has show`],
    [{ src: "a.png", show: [0.6, 0, 0.5, 0.5] }, `${who} has show`],
    [{ src: "a.png", show: [0, 0.6, 0.5, 0.5] }, `${who} has show`],
    [{ src: "a.png", show: ["0", 0, 0.5, 0.5] }, `${who} has show`],
    [{ src: "a.png", show: [0, 0, Infinity, 0.5] }, `${who} has show`],
    [{ src: "a.png", show: "0 0 1 1" }, `${who} has show "0 0 1 1"`],
    [{ src: "", show }, `${who} has a show but no image: its src is ""`],
    [
      { src: "https://example.com/a.png", show },
      `${who} has a show, so its src must be a path beside the collection or a data: URL`,
    ],
    [{ src: "/a.png", show }, `${who} has a show, so its src must be a path`],
    [{ src: "../a.png" }, `${who} is the path "../a.png", which has a ".."`],
    [{ src: "../a.png", show }, `${who} is the path "../a.png"`],
  ]) {
    const collection = [{ id: "a", content: { cover: value } }];
    const expected =
      typeof message === "string"
        ? new RegExp(message.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        : message;
    assert.throws(
      () => checkCollection(collection),
      expected,
      JSON.stringify(value),
    );
    assert.throws(() => parseCollection(JSON.stringify(collection)), expected);
    // draw and problems check the item as checkCollection does
    assert.throws(() => gen.draw(item({ cover: value }), "card"));
  }
  assert.throws(
    () =>
      checkCollection([
        { id: "a", content: { cover: { src: "a.png", show: [0, 0, 2, 1] } } },
      ]),
    /show is \[x, y, width, height\], fractions of the image's width and height from its top-left: x and y at least 0, width and height above 0, x \+ width and y \+ height at most 1/,
  );
});

test("formatCollection writes an image as given, its src first (rule 2)", () => {
  const collection = [
    { id: "a", content: { cover: { src: "images/a.png" } } },
    { id: "b", content: { cover: { src: "images/a.png", show: null } } },
    { id: "c", content: { cover: { show, src: "images/a.png" } } },
    { id: "d", content: { cover: "images/a.png" } },
  ];
  const text = formatCollection(collection);
  assert.deepEqual(parseCollection(text), collection);
  assert.match(text, /"cover":\{"src":"images\/a\.png"\}/);
  assert.match(text, /"cover":\{"src":"images\/a\.png","show":null\}/);
  assert.match(
    text,
    /"cover":\{"src":"images\/a\.png","show":\[0\.55,0\.2,0\.3,0\.4\]\}/,
  );
});

test("draw's options.content takes { src, show }, refused as checkCollection refuses it; geometry's takes it too (rules 2, 7)", () => {
  const images = () => png;
  const { svg } = gen.draw(item({ cover: "images/b.png" }), "card", {
    images,
    content: { cover: { src: "images/a.png", show } },
  });
  assert.match(imageTag(svg), /preserveAspectRatio="none"/);
  // options.content replaces the item's value whole, show included
  const whole = gen.draw(
    item({ cover: { src: "images/a.png", show } }),
    "card",
    { images, content: { cover: "images/a.png" } },
  );
  assert.match(imageTag(whole.svg), /preserveAspectRatio="xMidYMid slice"/);
  const who = `item "low-tide": image "cover" in draw's options.content`;
  for (const [value, message] of [
    [{ src: "a.png", show: [0, 0, 1.5, 1] }, `${who} has show`],
    [{ src: "a.png", extra: 1 }, `${who} has the key "extra"`],
    [{ src: "https://example.com/a.png", show }, `${who} has a show, so`],
    [{ src: "", show }, `${who} has a show but no image`],
    [{ src: "../a.png" }, `${who} is the path "../a.png"`],
    [
      3,
      "draw's options.content.cover must be a string or { src, show, darkness }, or null",
    ],
  ])
    assert.throws(
      () => gen.draw(item({}), "card", { images, content: { cover: value } }),
      (e) => e.message.includes(message),
      JSON.stringify(value),
    );
  // geometry takes the object form, and places as without a show
  const a = gen.geometry(item({}), "card", {
    content: { cover: { src: "images/a.png", show } },
  });
  const b = gen.geometry(item({}), "card", {
    content: { cover: "images/a.png" },
  });
  assert.deepEqual(a, b);
  assert.throws(
    () =>
      gen.geometry(item({}), "card", {
        content: { cover: { src: "a.png", show: [1, 1, 1, 1] } },
      }),
    /image "cover" in geometry's options\.content has show/,
  );
});

test("an image's width and height are read from a PNG, JPEG or GIF header; a turned JPEG is refused (rule 4)", () => {
  assert.deepEqual(imageSize(png), { size: [40, 30] });
  assert.deepEqual(imageSize(gif(1600, 1200)), { size: [1600, 1200] });
  assert.deepEqual(imageSize(jpeg(1600, 1200)), { size: [1600, 1200] });
  assert.deepEqual(imageSize(jpeg(1600, 1200, { progressive: true })), {
    size: [1600, 1200],
  });
  // a Huffman table before the frame, and a fill byte before its marker, are walked past
  assert.deepEqual(imageSize(jpeg(1600, 1200, { dht: true, fill: true })), {
    size: [1600, 1200],
  });
  assert.deepEqual(
    imageSize(jpeg(1600, 1200, { orientation: 6, dht: true, fill: true })),
    {
      why: "its EXIF orientation is 6, not 1: store the image upright, without the flag",
    },
  );
  // an orientation written as a LONG is read as one; any value but 1, 0 included, is refused
  for (const le of [false, true]) {
    assert.deepEqual(
      imageSize(jpeg(1600, 1200, { orientation: 1, le, long: true })),
      { size: [1600, 1200] },
    );
    assert.deepEqual(
      imageSize(jpeg(1600, 1200, { orientation: 6, le, long: true })),
      {
        why: "its EXIF orientation is 6, not 1: store the image upright, without the flag",
      },
    );
    assert.deepEqual(imageSize(jpeg(1600, 1200, { orientation: 0, le })), {
      why: "its EXIF orientation is 0, not 1: store the image upright, without the flag",
    });
  }
  for (const le of [false, true]) {
    assert.deepEqual(imageSize(jpeg(1600, 1200, { orientation: 1, le })), {
      size: [1600, 1200],
    });
    for (const orientation of [3, 6, 8])
      assert.deepEqual(imageSize(jpeg(1600, 1200, { orientation, le })), {
        why: `its EXIF orientation is ${orientation}, not 1: store the image upright, without the flag`,
      });
  }
  const unread = { why: "its width and height can't be read from its header" };
  // cut short, a size of 0, a JPEG whose scan comes before any frame
  assert.deepEqual(imageSize(png.subarray(0, 20)), unread);
  assert.deepEqual(imageSize(gif(0, 10)), unread);
  assert.deepEqual(imageSize(jpeg(1600, 1200).subarray(0, 24)), unread);
  assert.deepEqual(
    imageSize(
      Uint8Array.from([0xff, 0xd8, 0xff, 0xda, 0x00, 0x02, 0xff, 0xd9]),
    ),
    unread,
  );
  assert.deepEqual(
    imageSize(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ")),
    {
      why: "its bytes aren't a PNG, JPEG or GIF",
    },
  );
});

// a box's numbers to 6 decimal places, as draw rounds less
const near = (box) => box.map((n) => Math.round(n * 1e6) / 1e6);

test("the part is placed in the cutout's frame, as large as fits, kept covering the frame with its bleed (rule 3)", () => {
  // the records disc's label: frame [219, 219, 162, 162], a 1600 × 1200 image, the part 55–85% across, 20–60% down
  assert.deepEqual(
    near(framed([219, 219, 162, 162], [1600, 1200], show)),
    [-78, 138, 540, 405],
  );
  // the whole image covers the frame with a bleed of 1: [218, 218, 164, 164], centred
  const [x, y, w, h] = framed([219, 219, 162, 162], [1600, 1200], [0, 0, 1, 1]);
  assert.ok(Math.abs(h - 164) < 1e-9 && Math.abs(w - (164 * 4) / 3) < 1e-9);
  assert.ok(Math.abs(y - 218) < 1e-9 && Math.abs(x + w / 2 - 300) < 1e-9);
  // a part in a corner is moved only as far as the image needs to keep covering the frame
  const corner = framed([0, 0, 100, 100], [1000, 1000], [0, 0, 0.05, 0.05]);
  assert.deepEqual(near(corner), [-1, -1, 2000, 2000]);
  const far = framed([0, 0, 100, 100], [1000, 1000], [0.95, 0.95, 0.05, 0.05]);
  assert.deepEqual(near(far), [101 - 2000, 101 - 2000, 2000, 2000]);
  // a tall frame, 70 × 100: a part twice as tall as wide fits its height
  assert.deepEqual(
    near(framed([0, 0, 70, 100], [400, 400], [0.25, 0.25, 0.25, 0.5])),
    [-40, -50, 200, 200],
  );
});

test("draw places the note's example on the records disc's label: x -78, y 138, 540 × 405 (rules 3, 5)", () => {
  const records = JSON.parse(
    readFileSync(new URL("../examples/records.json", import.meta.url), "utf8"),
  );
  for (const [k, f] of Object.entries(records.fonts))
    records.fonts[k] = loadFont(
      readFileSync(new URL(`../examples/${f}`, import.meta.url)),
    );
  const children = records.layouts.disc.children;
  const at = children.findIndex((c) => c.colour === "paper");
  const { colour, ...label } = children[at];
  children[at] = {
    ...label,
    content: "label",
    child: { type: "solid", colour },
  };
  const r = createGenerator(records);
  const [stored] = r.compose([{ id: "low-tide" }]).collection;
  const disc = (content, images) =>
    imageTag(
      r.draw(
        { ...stored, text: { title: "Low Tide", artist: "Margate" }, content },
        "disc",
        { images },
      ).svg,
    );
  const sized = () => ({
    href: "blob:http://localhost:5317/9f1c",
    size: [1600, 1200],
  });
  assert.equal(
    disc({ label: { src: "images/low-tide.png", show } }, sized),
    '<image href="blob:http://localhost:5317/9f1c" x="-78" y="138" width="540" height="405" preserveAspectRatio="none"/>',
  );
  // without the show: today's 1.2 × box
  assert.equal(
    disc({ label: "images/low-tide.png" }, sized),
    '<image href="blob:http://localhost:5317/9f1c" x="202.8" y="202.8" width="194.4" height="194.4" preserveAspectRatio="xMidYMid slice"/>',
  );
  // the same size read from a GIF's or a JPEG's header, written as a data: URL
  for (const bytes of [gif(1600, 1200), jpeg(1600, 1200)])
    assert.equal(
      disc({ label: { src: "images/low-tide.png", show } }, () => bytes),
      `<image href="data:image/${bytes[0] === 0x47 ? "gif" : "jpeg"};base64,${b64(bytes)}" x="-78" y="138" width="540" height="405" preserveAspectRatio="none"/>`,
    );
  // and from a data: URL in content, base64 or not
  const url = `data:image/gif;base64,${b64(gif(1600, 1200))}`;
  assert.match(
    disc({ label: { src: url, show } }),
    / x="-78" y="138" width="540" height="405" preserveAspectRatio="none"/,
  );
  // a base64 body with percent-escapes is percent-decoded first, as toPng reads it
  const escaped = url.replace(/=/g, "%3D").replace(/\+/g, "%2B");
  assert.notEqual(escaped, url);
  assert.match(
    disc({ label: { src: escaped, show } }),
    / x="-78" y="138" width="540" height="405"/,
  );
  const encoded = `data:image/gif,${[...gif(1600, 1200)].map((b) => `%${b.toString(16).padStart(2, "0")}`).join("")}`;
  assert.match(
    disc({ label: { src: encoded, show } }),
    / x="-78" y="138" width="540" height="405"/,
  );
});

test("images may return { href, size }; a plain string, a bad size or an unreadable header throws for a show, with placeholders too (rules 4, 5)", () => {
  const value = { src: "images/a.jpg", show };
  const at =
    'item "low-tide": image "cover" is a path beside the collection, images/a.jpg';
  // { href, size } without a show: the href, as a string is
  assert.equal(
    imageTag(
      gen.draw(item({ cover: "images/a.jpg" }), "card", {
        images: () => ({ href: "blob:x", size: [4, 3] }),
      }).svg,
    ).match(/href="([^"]*)"/)[1],
    "blob:x",
  );
  for (const placeholders of [false, true])
    for (const [images, message] of [
      [
        () => "blob:x",
        `${at}; it has a show, so draw needs its size: images gave a URL; give its bytes, or { href, size }`,
      ],
      [
        () => ({ href: "blob:x", size: [0, 3] }),
        `${at}; images gave { href, size } with size [0,3]: give [width, height], numbers above 0`,
      ],
      [
        () => ({ href: "blob:x" }),
        `${at}; images gave { href, size } with size undefined: give [width, height], numbers above 0`,
      ],
      [
        () => ({ href: "", size: [4, 3] }),
        `${at}; images gave { href, size } with href "": give a URL`,
      ],
      [
        () => jpeg(1600, 1200, { orientation: 6 }),
        `${at}; its EXIF orientation is 6, not 1: store the image upright, without the flag`,
      ],
      [
        () => jpeg(1600, 1200).subarray(0, 24),
        `${at}; its width and height can't be read from its header`,
      ],
    ])
      assert.throws(
        () =>
          gen.draw(item({ cover: value }), "card", { images, placeholders }),
        { message },
      );
  // a turned JPEG without a show is drawn as before: its header isn't read
  assert.doesNotThrow(() =>
    gen.draw(item({ cover: "images/a.jpg" }), "card", {
      images: () => jpeg(1600, 1200, { orientation: 6 }),
    }),
  );
  // a data: URL that isn't a PNG, JPEG or GIF passes checkCollection, and draw refuses it for a show
  const webp = { src: "data:image/webp;base64,UklGRgAAAABXRUJQVlA4IA==", show };
  checkCollection([item({ cover: webp })]);
  assert.throws(() => gen.draw(item({ cover: webp }), "card"), {
    message: `item "low-tide": image "cover" is a data: URL; its bytes aren't a PNG, JPEG or GIF`,
  });
  // one path, with and without a show, is read once
  const asked = [];
  const two = createGenerator({
    ...look,
    layouts: {
      card: over(
        cutout({ shape: "circle", content: "cover", size: 0.5 }),
        cutout({ shape: "square", content: "back", size: 0.5 }),
      ),
    },
  });
  two.draw(
    {
      id: "x",
      design: two.compose([{ id: "x" }]).collection[0].design,
      content: { cover: value, back: "images/a.jpg" },
    },
    "card",
    {
      images: (path) => {
        asked.push(path);
        return jpeg(16, 12);
      },
    },
  );
  assert.deepEqual(asked, ["images/a.jpg"]);
});

test("a show changes the default ids; the same show gives the same ids (rule 6)", () => {
  const images = () => png;
  const id = (content) =>
    gen.draw(item(content), "card", { images }).svg.match(/ id="([^"]*)"/)[1];
  const plain = id({ cover: "images/a.png" });
  const part = id({ cover: { src: "images/a.png", show } });
  assert.notEqual(plain, part);
  assert.equal(id({ cover: { show, src: "images/a.png" } }), part);
});

test("changes and changesSince give both generators each image as its src string, and read no file (rule 8)", () => {
  const stored = [item({ cover: { src: "images/a.png", show } })];
  const seen = [];
  const previous = {
    ...gen,
    draw: (it, ...rest) => {
      seen.push(it.content);
      return gen.draw(it, ...rest);
    },
  };
  assert.deepEqual(gen.changesSince(stored, previous), result());
  assert.ok(seen.length);
  for (const content of seen)
    assert.deepEqual(content, { cover: "images/a.png" });
  assert.deepEqual(gen.changes(stored, createGenerator(look)), result());
  // a show on a data: URL draw can't measure: both draw its src string, so neither lists it
  const unmeasured = [
    item({ cover: { src: "data:text/plain,x", show: [0, 0, 1, 1] } }),
  ];
  assert.throws(() => gen.draw(unmeasured[0], "card"));
  assert.deepEqual(gen.changesSince(unmeasured, gen), result());
  assert.deepEqual(gen.changes(unmeasured, createGenerator(look)), result());
});

test("a framed image with a duotone filter draws in toPng: the filter's region is the frame with its bleed (rule 3)", async () => {
  const duo = createGenerator({
    ...look,
    palette: {
      ...look.palette,
    },
    roles: accentRoles(3, { white: "#ffffff", dark: "#000000" }),
    layouts: {
      card: over(
        solid("base"),
        cutout({
          shape: "circle",
          content: "cover",
          size: 0.8,
          duotone: ["dark", "white"],
        }),
      ),
    },
    sizes: { card: [200, 200] },
  });
  const [stored] = duo.compose([{ id: "low-tide" }]).collection;
  // a 400 × 200 image, black with a white square at 300–310 × 150–160: the part, scaled 16 times past the drawing
  const image = await toPng(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="400" height="200" fill="#000000"/><rect x="300" y="150" width="10" height="10" fill="#ffffff"/></svg>',
  );
  const src = `data:image/png;base64,${b64(image)}`;
  const { svg } = duo.draw(
    { ...stored, content: { cover: { src, show: [0.75, 0.75, 0.025, 0.05] } } },
    "card",
  );
  // the frame is [20, 20, 160, 160]
  assert.match(
    svg,
    /<filter id="[^"]*" filterUnits="userSpaceOnUse" x="19" y="19" width="162" height="162" color-interpolation-filters="sRGB">/,
  );
  const png = await toPng(svg);
  for (const [x, y] of [
    [100, 100],
    [60, 60],
    [140, 140],
  ])
    assert.deepEqual(pixel(png, x, y), [255, 255, 255, 255], `${x}, ${y}`);
  // without a show, the filter has its default region, as before
  const whole = duo.draw({ ...stored, content: { cover: src } }, "card").svg;
  assert.match(whole, /<filter id="[^"]*" color-interpolation-filters="sRGB">/);
});
