import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import * as nodeModule from "node:module";
import {
  createGenerator,
  toPng,
  over,
  solid,
  split,
  cutout,
  fill,
} from "../src/index.js";
import { accentRoles } from "./look-roles.js";

// toPng(svg, { width, wasm, images }): PNG bytes from any SVG, drawn by resvg's WebAssembly build
const node = !(globalThis.Bun || globalThis.Deno);
const sizeOf = (png) => {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  return [view.getUint32(16), view.getUint32(20)];
};
const isPng = (b) =>
  b instanceof Uint8Array &&
  [137, 80, 78, 71, 13, 10, 26, 10].every((x, i) => b[i] === x);

const gen = createGenerator({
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
    card: over(
      solid("base"),
      split("x", [
        [
          0.5,
          cutout(
            { shape: "circle", content: "cover", size: 0.8 },
            fill("primary"),
          ),
        ],
        ["*", fill("primary")],
      ]),
    ),
  },
  sizes: { card: [300, 200] },
});
const [{ design }] = gen.compose([{ id: "x" }]).collection;
const item = { id: "x", design };
const plain = gen.draw(item, "card").svg;
const withImage = (href) =>
  gen.draw(item, "card", { content: { cover: href }, images: (path) => path })
    .svg;

// an image to show in the cutout: a 4 × 4 blue PNG, made by toPng itself
const blue = await toPng(
  '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4" fill="#0000ff"/></svg>',
);
const dir = mkdtempSync(join(tmpdir(), "moquette-png-"));
const file = join(dir, "blue.png");
writeFileSync(file, blue);
const dataUrl = `data:image/png;base64,${btoa(String.fromCharCode(...blue))}`;
// the cutout with its <image> taken out: what a gap would look like
const gap = withImage(dataUrl).replace(/<image\b[^>]*\/>/, "");

test("toPng gives PNG bytes, the same bytes on every call", async () => {
  const a = await toPng(plain);
  const b = await toPng(plain);
  assert.ok(isPng(a));
  assert.deepEqual(a, b);
  assert.deepEqual(
    await toPng(plain, { width: 600 }),
    await toPng(plain, { width: 600 }),
  );
});

test("width sets the PNG's width and the height keeps the SVG's proportions; the default is the SVG's own width", async () => {
  assert.deepEqual(sizeOf(await toPng(plain)), [300, 200]);
  assert.deepEqual(sizeOf(await toPng(plain, { width: 300 })), [300, 200]);
  assert.deepEqual(sizeOf(await toPng(plain, { width: 600 })), [600, 400]);
  assert.deepEqual(sizeOf(await toPng(plain, { width: 150 })), [150, 100]);
  assert.deepEqual(await toPng(plain), await toPng(plain, { width: 300 }));
});

test("toPng takes any SVG string, not only draw's", async () => {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 20" width="10" height="20"><circle cx="5" cy="10" r="4" fill="red"/></svg>';
  assert.deepEqual(sizeOf(await toPng(svg, { width: 50 })), [50, 100]);
});

test("a cutout's image is drawn, from a data: URL, a file path and a file: URL alike", async () => {
  const fromData = await toPng(withImage(dataUrl));
  assert.notDeepEqual(fromData, await toPng(gap));
  assert.notDeepEqual(fromData, await toPng(plain));
  assert.deepEqual(await toPng(withImage(file)), fromData);
  assert.deepEqual(await toPng(withImage(pathToFileURL(file).href)), fromData);
});

test("images gives the bytes of every href but a data: URL", async () => {
  const asked = [];
  const images = async (href) => {
    asked.push(href);
    return blue;
  };
  const svg = withImage("https://example.com/cover.png?a=1&b=2");
  assert.deepEqual(
    await toPng(svg, { images }),
    await toPng(withImage(dataUrl)),
  );
  // the href as written, with draw's escaping (&amp;) read
  assert.deepEqual(asked, ["https://example.com/cover.png?a=1&b=2"]);
  asked.length = 0;
  await toPng(withImage(dataUrl), { images });
  assert.deepEqual(asked, []);
  // a relative URL and a path go to images too
  await toPng(withImage("covers/blue.png"), { images });
  assert.deepEqual(asked, ["covers/blue.png"]);
});

test("an image that can't be read rejects, naming the href", async () => {
  await assert.rejects(toPng(withImage(join(dir, "missing.png"))), (e) =>
    e.message.startsWith(
      `toPng can't read the image ${JSON.stringify(join(dir, "missing.png"))}: `,
    ),
  );
  await assert.rejects(
    toPng(withImage("/cover.jpg"), {
      images: async () => {
        throw new Error("not in the store");
      },
    }),
    /^Error: toPng can't read the image "\/cover\.jpg": not in the store$/,
  );
  await assert.rejects(
    toPng(withImage("/cover.jpg"), { images: async () => "bytes" }),
    /toPng can't read the image "\/cover\.jpg": images\(href\) must give a Uint8Array/,
  );
  // bytes that aren't an image resvg reads
  await assert.rejects(
    toPng(withImage("/cover.jpg"), {
      images: async () => new Uint8Array([1, 2, 3]),
    }),
    /toPng can't read the image "\/cover\.jpg": /,
  );
  // an empty or broken data: URL
  await assert.rejects(
    toPng(withImage("data:image/png;base64,")),
    /toPng can't read the image "data:image\/png;base64,": /,
  );
  await assert.rejects(
    toPng(withImage("data:image/png;base64,!!!")),
    /toPng can't read the image "data:image\/png;base64,!!!": /,
  );
});

test("a bad width, an unknown key or options that aren't an object are refused, naming them", async () => {
  for (const width of [0, -10, 1.5, "300", Number.NaN, null])
    await assert.rejects(
      toPng(plain, { width }),
      /^Error: toPng's width must be a whole number above 0; got /,
      String(width),
    );
  await assert.rejects(
    toPng(plain, { widht: 300 }),
    /^Error: toPng has no option "widht"; its options are width, wasm, images$/,
  );
  await assert.rejects(
    toPng(plain, { size: [300, 200] }),
    /toPng has no option "size"/,
  );
  await assert.rejects(
    toPng(plain, null),
    /^Error: toPng's options must be an object: \{ width, wasm, images \}$/,
  );
  await assert.rejects(
    toPng(plain, { images: "x" }),
    /toPng's images must be a function/,
  );
  await assert.rejects(
    toPng(gen.draw(item, "card")),
    /^Error: toPng takes an SVG string; got object$/,
  );
  await assert.rejects(toPng("not svg"), /^Error: toPng can't read the SVG: /);
});

// a fresh copy of the module, with no rasteriser loaded, run as in a browser: no process, Bun or Deno
test("in a browser, toPng without wasm says what to pass", {
  skip: !node,
}, async () => {
  const { toPng: fresh } = await import(`../src/png.js?browser=${Date.now()}`);
  const saved = Object.getOwnPropertyDescriptor(globalThis, "process");
  Object.defineProperty(globalThis, "process", {
    value: undefined,
    configurable: true,
  });
  let call;
  try {
    call = fresh(plain);
  } finally {
    Object.defineProperty(globalThis, "process", saved);
  }
  await assert.rejects(
    call,
    /toPng needs the rasteriser's WebAssembly file in a browser: pass it as wasm, .*index_bg\.wasm\?url/,
  );
});

// importing moquette loads none of the rasteriser; the first toPng call loads it
test("importing moquette loads no part of resvg", {
  skip: !node || typeof nodeModule.registerHooks !== "function",
}, () => {
  const script = `
import { registerHooks } from "node:module";
const seen = [];
registerHooks({ resolve(s, c, next) { seen.push(s); return next(s, c); } });
const m = await import(${JSON.stringify(pathToFileURL(fileURLToPath(new URL("../src/index.js", import.meta.url))).href)});
const before = seen.some((s) => s.includes("resvg"));
await m.toPng('<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"/>');
console.log(JSON.stringify([before, seen.some((s) => s.includes("resvg"))]));`;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
    encoding: "utf8",
  });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), [false, true]);
});
