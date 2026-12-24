// Image paths beside the collection (#171 I15): a relative path in an item's content names a file beside the collection,
// read through draw's images and written into the SVG as a data: URL, or as the URL images gives.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createGenerator,
  checkCollection,
  parseCollection,
  formatCollection,
  toPng,
  over,
  solid,
  split,
  cutout,
  fill,
} from "../src/index.js";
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
    // the cover is required (no child); the back is optional, drawn as a pattern without it
    card: over(
      solid("base"),
      split("x", [
        [0.5, cutout({ shape: "square", content: "cover", size: 1 })],
        [
          "*",
          cutout(
            { shape: "square", content: "back", size: 1 },
            fill("primary"),
          ),
        ],
      ]),
    ),
    plain: fill("primary"),
  },
  sizes: { card: [200, 100], plain: [100, 100] },
};
const gen = createGenerator(look);
const [{ design }] = gen.compose([{ id: "low-tide" }]).collection;
const item = (content) => ({ id: "low-tide", content, design });

// a 4 × 4 PNG made by toPng: the left half red, the right half blue
const png = await toPng(
  '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4" fill="#0000ff"/><rect width="2" height="4" fill="#ff0000"/></svg>',
);
const b64 = (bytes) => Buffer.from(bytes).toString("base64");
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const gif = new TextEncoder().encode("GIF89a\x01\x00");
const webp = new TextEncoder().encode("RIFF\x00\x00\x00\x00WEBPVP8 ");

const hrefs = (svg) =>
  [...svg.matchAll(/<image href="([^"]*)"/g)].map((m) => m[1]);
// draw's images, recording each path asked for
const store = (files) => {
  const asked = [];
  const images = (path) => {
    asked.push(path);
    return files[path];
  };
  return { asked, images };
};

test("a value with a scheme or starting with / is written as given; images isn't asked for it (rules 1, 2)", () => {
  const { asked, images } = store({});
  for (const value of [
    "https://example.com/a.jpg",
    "data:image/png;base64,iVBORw0KGgo",
    "file:///photos/a.jpg",
    "C:\\photos\\a.jpg",
    "c:a.jpg",
    "x-my.scheme+1:a",
    "/photos/a.jpg",
    "//example.com/a.jpg",
  ]) {
    const { svg } = gen.draw(item({ cover: value }), "card", { images });
    assert.deepEqual(hrefs(svg), [value.replace(/&/g, "&amp;")], value);
    // without images too, as before
    assert.deepEqual(hrefs(gen.draw(item({ cover: value }), "card").svg), [
      value,
    ]);
  }
  assert.deepEqual(asked, []);
});

test("any other value is a path beside the collection, ./ left off, used as written (rule 1)", () => {
  const { asked, images } = store({
    "images/a.png": png,
    "Images/A%20b.png": png,
    "a/b:c.png": png,
    "a..b.png": png,
    "x.png": png,
  });
  for (const [value, path] of [
    ["images/a.png", "images/a.png"],
    ["./images/a.png", "images/a.png"],
    [".//images/a.png", "images/a.png"],
    ["Images/A%20b.png", "Images/A%20b.png"],
    // a / before the : : not a scheme
    ["a/b:c.png", "a/b:c.png"],
    ["a..b.png", "a..b.png"],
    ["././x.png", "x.png"],
  ]) {
    asked.length = 0;
    const { svg } = gen.draw(item({ cover: value }), "card", { images });
    assert.deepEqual(asked, [path], value);
    assert.deepEqual(hrefs(svg), [`data:image/png;base64,${b64(png)}`], value);
  }
  // a path's case counts: images/A.png is not images/a.png
  assert.throws(
    () => gen.draw(item({ cover: "images/A.png" }), "card", { images }),
    /image "cover" is a path beside the collection, images\/A\.png; images gave nothing for it/,
  );
});

test('"" is no image: a required one is missing, an optional one draws its child, and images isn\'t asked (rule 1)', () => {
  const { asked, images } = store({});
  assert.throws(
    () => gen.draw(item({ cover: "" }), "card", { images }),
    /needs content "cover"/,
  );
  const { svg, problems } = gen.draw(
    item({ cover: "/a.jpg", back: "" }),
    "card",
    {
      images,
    },
  );
  assert.deepEqual(hrefs(svg), ["/a.jpg"]);
  assert.deepEqual(problems, []);
  assert.deepEqual(asked, []);
});

test("a path with a .. segment or a \\ is refused, naming the item and the image (rule 3)", () => {
  for (const path of [
    "../a.png",
    "images/../../a.png",
    "a/..",
    "images\\a.png",
    "./../a.png",
  ]) {
    const collection = [{ id: "low-tide", content: { cover: path } }];
    const why = /\\/.test(path) ? 'holds a "\\\\"' : 'has a "\\.\\." segment';
    const message = new RegExp(
      `^Error: item "low-tide": image "cover" is the path ${JSON.stringify(path).replace(/[\\.]/g, "\\$&")}, which ${why}; a path beside the collection can't leave the collection's folder$`,
    );
    assert.throws(() => checkCollection(collection), message, path);
    assert.throws(
      () => parseCollection(JSON.stringify(collection)),
      message,
      path,
    );
    assert.throws(() => formatCollection(collection), message, path);
    // in an item, draw refuses it as checkCollection does
    assert.throws(
      () => gen.draw(item({ cover: path }), "card", { images: () => png }),
      message,
      path,
    );
    // in draw's options.content
    assert.throws(
      () =>
        gen.draw(item({}), "card", {
          content: { cover: path },
          images: () => png,
        }),
      new RegExp(
        `^Error: item "low-tide": image "cover" in draw's options\\.content is the path .*, which ${why}; a path beside the collection can't leave the collection's folder$`,
      ),
      path,
    );
  }
  // a value with a scheme isn't a path: its \ is kept
  assert.doesNotThrow(() =>
    checkCollection([{ id: "a", content: { cover: "C:\\a\\..\\b.jpg" } }]),
  );
});

test("images is called for each path the drawing shows, options.content's too, once a drawing (rule 4)", () => {
  const { asked, images } = store({ "a.png": png, "b.png": png, "c.png": png });
  // the cover and the back show the same path: read once
  gen.draw(item({ cover: "a.png", back: "a.png", unused: "c.png" }), "card", {
    images,
  });
  assert.deepEqual(asked, ["a.png"]);
  asked.length = 0;
  // a layout that shows no image reads none
  gen.draw(item({ cover: "a.png" }), "plain", { images });
  assert.deepEqual(asked, []);
  // options.content laid over the item's: its path is read in place of the item's
  const { svg } = gen.draw(item({ cover: "a.png" }), "card", {
    images,
    content: { cover: "b.png" },
  });
  assert.deepEqual(asked, ["b.png"]);
  assert.equal(hrefs(svg).length, 1);
  assert.throws(
    () => gen.draw(item({ cover: "a.png" }), "card", { images: "a.png" }),
    /^Error: draw's options\.images must be a function, \(path\) => Uint8Array \| string \| \{ href, size \}$/,
  );
});

test("bytes are written as a data: URL typed from their first bytes; only PNG, JPEG and GIF (rule 5)", async () => {
  for (const [bytes, type] of [
    [png, "image/png"],
    [jpeg, "image/jpeg"],
    [gif, "image/gif"],
    [new TextEncoder().encode("GIF87a\x01\x00"), "image/gif"],
  ]) {
    const { svg } = gen.draw(item({ cover: "a" }), "card", {
      images: () => bytes,
    });
    assert.deepEqual(hrefs(svg), [`data:${type};base64,${b64(bytes)}`]);
  }
  // bytes longer than one chunk of the encoder, of every length mod 3, encode as Node's base64 does
  for (const n of [32766 * 2, 32766 * 2 + 1, 32766 * 2 + 2]) {
    const big = new Uint8Array(n);
    big.set(png.subarray(0, 8));
    for (let i = 8; i < n; i++) big[i] = (i * 7) % 256;
    const { svg } = gen.draw(item({ cover: "a" }), "card", {
      images: () => big,
    });
    assert.equal(hrefs(svg)[0], `data:image/png;base64,${b64(big)}`);
  }
  for (const bytes of [
    webp,
    new Uint8Array(0),
    new TextEncoder().encode("<svg"),
  ])
    assert.throws(
      () =>
        gen.draw(item({ cover: "images/a.webp" }), "card", {
          images: () => bytes,
        }),
      /^Error: item "low-tide": image "cover" is a path beside the collection, images\/a\.webp; its bytes aren't a PNG, JPEG or GIF, the types draw takes$/,
    );
  // the same SVG on every call; toPng needs no images for it, and shows the image
  const draw = () =>
    gen.draw(item({ cover: "a.png" }), "card", { images: () => png }).svg;
  assert.equal(draw(), draw());
  const shown = await toPng(draw(), {
    images: () => {
      throw new Error("toPng read an href");
    },
  });
  // the cover fills the left half: its left half red, its right half blue
  assert.deepEqual(pixel(shown, 20, 50), [255, 0, 0, 255]);
  assert.deepEqual(pixel(shown, 80, 50), [0, 0, 255, 255]);
});

test("a string from images is written as the href (rule 6)", () => {
  const { svg } = gen.draw(item({ cover: "images/a.png" }), "card", {
    images: (path) => `blob:http://localhost:5317/${path}?a&b`,
  });
  assert.deepEqual(hrefs(svg), [
    "blob:http://localhost:5317/images/a.png?a&amp;b",
  ]);
});

test("without images, draw throws for a path, with placeholders too (rule 7)", () => {
  const message =
    /^Error: item "low-tide": image "cover" is a path beside the collection, images\/low-tide\.png; give draw's images to read it$/;
  assert.throws(
    () => gen.draw(item({ cover: "images/low-tide.png" }), "card"),
    message,
  );
  assert.throws(
    () =>
      gen.draw(item({ cover: "./images/low-tide.png" }), "card", {
        placeholders: true,
      }),
    message,
  );
  assert.throws(
    () =>
      gen.draw(item({}), "card", { content: { cover: "images/low-tide.png" } }),
    message,
  );
});

test("if images throws or gives nothing, draw throws naming the item, the image and the path, with placeholders too (rule 8)", () => {
  const at =
    'item "low-tide": image "cover" is a path beside the collection, images/a.png';
  for (const placeholders of [false, true]) {
    assert.throws(
      () =>
        gen.draw(item({ cover: "images/a.png" }), "card", {
          placeholders,
          images: () => {
            throw new Error("ENOENT: no such file");
          },
        }),
      { message: `${at}; images can't read it: ENOENT: no such file` },
    );
    for (const got of [undefined, null, ""])
      assert.throws(
        () =>
          gen.draw(item({ cover: "images/a.png" }), "card", {
            placeholders,
            images: () => got,
          }),
        {
          message: `${at}; images gave nothing for it: give a Uint8Array, a URL or { href, size }`,
        },
      );
    assert.throws(
      () =>
        gen.draw(item({ cover: "images/a.png" }), "card", {
          placeholders,
          images: () => [1, 2],
        }),
      {
        message: `${at}; images gave an object for it: give a Uint8Array, a URL or { href, size }`,
      },
    );
  }
});

test("changes and changesSince write each path as itself and read no file (rule 9)", () => {
  const collection = gen.compose([
    { id: "a", content: { cover: "images/a.png", back: "./b.png" } },
    { id: "b", content: { cover: "/c.jpg" } },
  ]).collection;
  // the same look: nothing listed, and no error for want of images
  assert.deepEqual(gen.changes(collection, createGenerator(look)), result());
  assert.deepEqual(
    gen.changesSince(collection, createGenerator(look)),
    result(),
  );
  // another look is still compared by drawing: every colour's last digit changed
  const other = {
    ...look,
    palette: {
      ...look.palette,
      colours: Object.fromEntries(
        Object.entries(look.palette.colours).map(([k, hex]) => [
          k,
          hex.slice(0, 6) + (hex[6] === "0" ? "1" : "0"),
        ]),
      ),
    },
  };
  for (const listed of [
    gen.changes(collection, createGenerator(other)),
    gen.changesSince(collection, createGenerator(other)),
  ])
    assert.deepEqual(
      listed.items.map(({ id, layouts }) => ({ id, layouts })),
      [
        { id: "a", layouts: ["card", "plain"] },
        { id: "b", layouts: ["card", "plain"] },
      ],
    );
  // geometry, reads and problems read no file either
  assert.ok(gen.geometry(collection[0], "card"));
  assert.deepEqual(gen.problems(collection[0]), []);
});

test("a layout with a fixed design reads no image path, with or without images, a draft included (D13 rule 5)", () => {
  const { colours, seed } = design;
  const fixed = createGenerator({
    ...look,
    fixed: {
      plain: {
        colours,
        patterns: { primary: "dots" },
        seed,
      },
    },
  });
  const { asked, images } = store({ "images/a.png": png, "b.png": png });
  const withPath = item({ cover: "images/a.png", back: "./b.png" });
  const draft = { id: "draft", content: { cover: "images/a.png" } };
  // the same SVG with no images, with images (never called), for a draft, and with a path in options.content
  const { svg } = fixed.draw(item({}), "plain");
  for (const drawn of [
    fixed.draw(withPath, "plain"),
    fixed.draw(withPath, "plain", { images }),
    fixed.draw(draft, "plain"),
    fixed.draw(draft, "plain", { images }),
    fixed.draw(withPath, "plain", { images, content: { cover: "b.png" } }),
  ])
    assert.equal(drawn.svg, svg);
  assert.deepEqual(asked, []);
  assert.deepEqual(hrefs(svg), []);
  // draw's options are still checked: images must be a function, and a path in options.content can't leave the folder
  assert.throws(
    () => fixed.draw(withPath, "plain", { images: "a.png" }),
    /^Error: draw's options\.images must be a function/,
  );
  assert.throws(
    () => fixed.draw(withPath, "plain", { content: { cover: "../a.png" } }),
    /in draw's options\.content.*"\.\." segment/,
  );
  // the item's own layouts still read its paths
  assert.throws(
    () => fixed.draw(withPath, "card"),
    /image "cover" is a path beside the collection, images\/a\.png; give draw's images to read it/,
  );
  fixed.draw(withPath, "card", { images });
  assert.deepEqual(asked, ["images/a.png", "b.png"]);
});
