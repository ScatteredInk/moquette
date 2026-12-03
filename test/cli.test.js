import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { spawn, spawnSync } from "node:child_process";
import { main } from "../cli/main.js";
import { createGenerator, loadFont } from "../src/index.js";
import { composeSeeds } from "../src/generator.js";

const EXAMPLE = fileURLToPath(
  new URL("../examples/indigo.json", import.meta.url),
);
const config = JSON.parse(readFileSync(EXAMPLE, "utf8"));
const gen = createGenerator(config);

/** run the CLI in-process; returns { code, out, err } */
async function cli(
  args,
  { cwd = mkdtempSync(join(tmpdir(), "cc-")), stdin = "" } = {},
) {
  let out = "",
    err = "";
  const code = await main(args, {
    cwd,
    stdin: Readable.from([stdin]),
    stdout: {
      write: (s) => {
        out += s;
      },
    },
    stderr: {
      write: (s) => {
        err += s;
      },
    },
  });
  return { code, out, err, cwd };
}

test("init writes a starter config that the other commands accept, and will not overwrite it", async () => {
  const a = await cli(["init"]);
  assert.equal(a.code, 0);
  const file = join(a.cwd, "moquette.json");
  assert.ok(
    createGenerator(JSON.parse(readFileSync(file, "utf8"))).vocabulary.layouts
      .length >= 4,
  );
  const again = await cli(["init"], { cwd: a.cwd });
  assert.equal(again.code, 1);
  assert.match(again.err, /already exists; pass --force/);
  assert.equal((await cli(["init", "--force"], { cwd: a.cwd })).code, 0);
});

test("vocabulary lists what the generator can use", async () => {
  const text = await cli(["vocabulary", EXAMPLE]);
  assert.equal(text.code, 0);
  assert.match(text.out, /^colours +indigo, sumi/m);
  assert.match(text.out, /^layouts +poster, card-front/m);
  assert.match(text.out, /^fonts +/m);
  const json = await cli(["vocabulary", EXAMPLE, "--json"]);
  assert.deepEqual(JSON.parse(json.out), gen.vocabulary);
});

test("compose matches composeSeeds in the library, from seeds, an items file or stdin", async () => {
  const expected = composeSeeds(gen, [
    { seed: "a" },
    { seed: "b" },
    { seed: "c", pinned: { base: "indigo" } },
  ]);
  const fromSeeds = await cli(["compose", EXAMPLE, "a", "b"]);
  assert.deepEqual(JSON.parse(fromSeeds.out), expected.slice(0, 2));
  const items = JSON.stringify([
    "a",
    "b",
    { seed: "c", pinned: { base: "indigo" } },
  ]);
  const dir = mkdtempSync(join(tmpdir(), "cc-"));
  writeFileSync(join(dir, "items.json"), items);
  assert.deepEqual(
    JSON.parse(
      (await cli(["compose", EXAMPLE, "--items", "items.json"], { cwd: dir }))
        .out,
    ),
    expected,
  );
  assert.deepEqual(
    JSON.parse(
      (await cli(["compose", EXAMPLE, "--items", "-"], { stdin: items })).out,
    ),
    expected,
  );
});

test("draw gives exactly the library's SVG, from a design or a seed", async () => {
  const [{ design }] = gen.compose([{ id: "post-1" }]).collection;
  const expected = gen.draw({ id: "item", design: design }, "poster", {
    size: [420, 594],
  }).svg;
  assert.equal(
    (
      await cli(["draw", EXAMPLE, "--seed", "post-1", "--layout", "poster"])
    ).out.trim(),
    expected,
  );
  assert.equal(
    (
      await cli([
        "draw",
        EXAMPLE,
        "--design",
        JSON.stringify(design),
        "--layout",
        "poster",
      ])
    ).out.trim(),
    expected,
  );
  assert.equal(
    (
      await cli(["draw", EXAMPLE, "--design", "-", "--layout", "poster"], {
        stdin: JSON.stringify(design),
      })
    ).out.trim(),
    expected,
  );
  const sized = await cli([
    "draw",
    EXAMPLE,
    "--seed",
    "post-1",
    "--layout",
    "tile",
    "--size",
    "100x100",
    "--id",
    "x",
    "-o",
    "tile.svg",
  ]);
  assert.equal(
    readFileSync(join(sized.cwd, "tile.svg"), "utf8"),
    gen.draw({ id: "item", design: design }, "tile", {
      size: [100, 100],
      id: "x",
    }).svg,
  );
  const withImage = await cli([
    "draw",
    EXAMPLE,
    "--seed",
    "post-1",
    "--layout",
    "tile",
    "--content",
    "primary=/photo.jpg",
  ]);
  assert.match(withImage.out, /<image href="\/photo\.jpg"/);
});

test("render writes every item in every layout, plus the designs", async () => {
  const r = await cli([
    "render",
    EXAMPLE,
    "one",
    "two",
    "--layouts",
    "poster,divider",
    "-o",
    "out",
  ]);
  assert.equal(r.code, 0);
  const files = readdirSync(join(r.cwd, "out")).sort();
  assert.deepEqual(files, [
    "designs.json",
    "one-divider.svg",
    "one-poster.svg",
    "two-divider.svg",
    "two-poster.svg",
  ]);
  const designs = JSON.parse(
    readFileSync(join(r.cwd, "out", "designs.json"), "utf8"),
  );
  assert.equal(
    readFileSync(join(r.cwd, "out", "two-poster.svg"), "utf8").trim(),
    gen.draw({ id: "item", design: designs[1] }, "poster", { size: [420, 594] })
      .svg,
  );
});

test("items given to render can carry the text, content and params they are drawn with", async () => {
  const LABEL = fileURLToPath(
    new URL("../examples/records.json", import.meta.url),
  );
  const label = JSON.parse(readFileSync(LABEL, "utf8"));
  label.fonts.anton = loadFont(
    readFileSync(
      fileURLToPath(
        new URL("../examples/fonts/Anton-Regular.ttf", import.meta.url),
      ),
    ),
  );
  const items = [
    {
      seed: "Heat Wave",
      text: { title: "Heat Wave", artist: "The Sundown Players" },
    },
    "Cold Snap",
  ];
  const cwd = mkdtempSync(join(tmpdir(), "cc-"));
  writeFileSync(join(cwd, "items.json"), JSON.stringify(items));
  const r = await cli(
    [
      "render",
      LABEL,
      "--items",
      "items.json",
      "--layouts",
      "sleeve",
      "-o",
      "out",
    ],
    { cwd },
  );
  assert.equal(r.code, 0, r.err);
  const g = createGenerator(label),
    designs = g
      .compose([{ id: "Heat Wave" }, { id: "Cold Snap" }])
      .collection.map((item) => item.design);
  assert.equal(
    readFileSync(join(cwd, "out", "Heat-Wave-sleeve.svg"), "utf8").trim(),
    g.draw({ id: "item", design: designs[0] }, "sleeve", {
      size: [600, 600],
      text: items[0].text,
    }).svg,
  );
  assert.equal(
    readFileSync(join(cwd, "out", "Cold-Snap-sleeve.svg"), "utf8").trim(),
    g.draw({ id: "item", design: designs[1] }, "sleeve", { size: [600, 600] })
      .svg,
  );
  // compose takes the same file, and leaves the drawing options out of the designs
  const c = await cli(["compose", LABEL, "--items", "items.json"], { cwd });
  assert.deepEqual(JSON.parse(c.out), designs);
  writeFileSync(
    join(cwd, "bad.json"),
    JSON.stringify([
      { seed: "x", txt: {} },
      { seed: "y", text: { title: 3 } },
    ]),
  );
  assert.match(
    (await cli(["render", LABEL, "--items", "bad.json", "-o", "o"], { cwd }))
      .err,
    /item 1 has "txt"; an item has seed, pinned, text, content, params/,
  );
  writeFileSync(
    join(cwd, "bad.json"),
    JSON.stringify([{ seed: "y", text: { title: 3 } }]),
  );
  assert.match(
    (await cli(["render", LABEL, "--items", "bad.json", "-o", "o"], { cwd }))
      .err,
    /item 1: "title" must be text/,
  );
});

test("gallery writes a page with every design in every sized layout", async () => {
  const g = await cli(["gallery", EXAMPLE, "--count", "3", "-o", "page.html"]);
  const html = readFileSync(join(g.cwd, "page.html"), "utf8");
  assert.equal((html.match(/<section>/g) || []).length, 3);
  assert.equal(
    (html.match(/<svg /g) || []).length,
    3 * Object.keys(config.sizes).length,
  );
  // layout names that aren't valid SVG ids
  const cwd = mkdtempSync(join(tmpdir(), "cc-"));
  const odd = {
    ...config,
    layouts: {
      "wide card": config.layouts.badge,
      "carte-été": config.layouts.badge,
    },
    sizes: { "wide card": [300, 100], "carte-été": [200, 200] },
  };
  writeFileSync(join(cwd, "odd.json"), JSON.stringify(odd));
  const o = await cli(
    ["gallery", "odd.json", "--count", "2", "-o", "page.html"],
    { cwd },
  );
  assert.equal(o.code, 0, o.err);
  const ids = [
    ...readFileSync(join(cwd, "page.html"), "utf8").matchAll(/ id="([^"]+)"/g),
  ].map((m) => m[1]);
  assert.ok(ids.length && ids.every((id) => /^[A-Za-z_][\w.-]*$/.test(id)));
  assert.equal(new Set(ids).size, ids.length);
});

test("a JS config gives the same output as its JSON", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cc-"));
  writeFileSync(
    join(dir, "gen.mjs"),
    `export default ${JSON.stringify(config)};\n`,
  );
  const fromJs = await cli(
    ["draw", "gen.mjs", "--seed", "s", "--layout", "badge"],
    { cwd: dir },
  );
  assert.equal(
    fromJs.out,
    (await cli(["draw", EXAMPLE, "--seed", "s", "--layout", "badge"])).out,
  );
});

test("mistakes give a readable message and exit code 1", async () => {
  const cases = [
    [
      ["draw", EXAMPLE, "--seed", "s", "--layout", "nope"],
      /"nope" is not one of this config's layouts/,
    ],
    [["draw", EXAMPLE, "--layout", "poster"], /give either --design or --seed/],
    [
      ["draw", EXAMPLE, "--seed", "s", "--layout", "poster", "--size", "big"],
      /--size must look like 300x420/,
    ],
    [
      ["draw", EXAMPLE, "--design", '{"base":"teel"}', "--layout", "poster"],
      /"teel" is not a colour/,
    ],
    [["compose", "missing.json", "a"], /no config at missing.json/],
    [["compose", EXAMPLE], /give some seeds, or --items/],
    [["draw", EXAMPLE, "--bogus"], /Unknown option '--bogus'/],
    [["frobnicate"], /"frobnicate" is not a command/],
  ];
  for (const [args, message] of cases) {
    const r = await cli(args);
    assert.equal(r.code, 1, args.join(" "));
    assert.match(r.err, message);
  }
});

test("help is there for the CLI and each command", async () => {
  assert.match((await cli(["--help"])).out, /^Usage: moquette <command>/m);
  for (const c of [
    "init",
    "vocabulary",
    "compose",
    "draw",
    "render",
    "gallery",
  ])
    assert.match(
      (await cli([c, "--help"])).out,
      new RegExp(`Usage: moquette ${c}`),
    );
});

test("help asked for goes to stdout; with no command, help goes to stderr and the exit code is 1", async () => {
  for (const args of [["--help"], ["-h"], ["help"]]) {
    const asked = await cli(args);
    assert.equal(asked.code, 0);
    assert.match(asked.out, /^Usage: moquette <command>/m);
    assert.equal(asked.err, "");
  }
  const bare = await cli([]);
  assert.equal(bare.code, 1);
  assert.equal(bare.out, "");
  assert.match(bare.err, /^Usage: moquette <command>/m);
});

// the installed command itself: its shebang, its exit code, its output (Node only; other engines run the in-process tests above)
test("the moquette executable runs", {
  skip: !!(globalThis.Bun || globalThis.Deno),
}, () => {
  const bin = fileURLToPath(new URL("../bin/moquette.js", import.meta.url));
  // run through node, as npm's shim does on Windows, where a file's #! line isn't honoured
  const ok = spawnSync(
    process.execPath,
    [bin, "draw", EXAMPLE, "--seed", "s", "--layout", "favicon"],
    { encoding: "utf8" },
  );
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /^<svg /);
  const bad = spawnSync(process.execPath, [bin, "draw", EXAMPLE], {
    encoding: "utf8",
  });
  assert.equal(bad.status, 1);
  assert.ok(existsSync(bin));
});

// `moquette compose … | head -1`: the reader closes the pipe after the first chunk, and the command stops without a stack trace
test("the moquette executable stops quietly when its output pipe is closed", {
  skip: !!(globalThis.Bun || globalThis.Deno),
}, async () => {
  const bin = fileURLToPath(new URL("../bin/moquette.js", import.meta.url));
  const seeds = Array.from({ length: 3000 }, (_, i) => `s${i}`);
  const child = spawn(process.execPath, [bin, "compose", EXAMPLE, ...seeds], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  let err = "";
  child.stderr.on("data", (d) => {
    err += d;
  });
  child.stdout.once("data", () => child.stdout.destroy());
  const code = await new Promise((done) => child.on("close", done));
  assert.equal(err, "");
  assert.equal(code, 0);
});

test("render checks every layout and file name before writing, and reports what it wrote", async () => {
  const bad = await cli([
    "render",
    EXAMPLE,
    "a",
    "b",
    "--layouts",
    "poster,nope",
    "-o",
    "out",
  ]);
  assert.equal(bad.code, 1);
  assert.match(bad.err, /"nope" is not one of this config's layouts/);
  assert.ok(!existsSync(join(bad.cwd, "out")), "nothing written");
  const clash = await cli([
    "render",
    EXAMPLE,
    "a/b",
    "a b",
    "--layouts",
    "poster",
    "-o",
    "out",
  ]);
  assert.equal(clash.code, 1);
  assert.match(clash.err, /would both be written to a-b-poster\.svg/);
  const ok = await cli([
    "render",
    EXAMPLE,
    "a",
    "b",
    "--layouts",
    "poster,badge",
    "-o",
    "out",
  ]);
  assert.match(ok.out, /wrote 4 SVG files/);
  assert.equal(
    readdirSync(join(ok.cwd, "out")).filter((f) => f.endsWith(".svg")).length,
    4,
  );
  // file names keep ASCII letters, digits, _ . and -
  const accented = await cli([
    "render",
    EXAMPLE,
    "carte-été",
    "--layouts",
    "poster",
    "-o",
    "out",
  ]);
  assert.ok(existsSync(join(accented.cwd, "out", "carte--t-poster.svg")));
});

test("seeds and --items together are refused; help works per command; missing folders are reported plainly", async () => {
  const both = await cli(["compose", EXAMPLE, "a", "--items", "-"], {
    stdin: '["b"]',
  });
  assert.match(both.err, /not both/);
  const help = await cli(["help", "draw"]);
  assert.equal(help.code, 0);
  assert.match(help.out, /^Usage: moquette draw/);
  const nowhere = await cli([
    "draw",
    EXAMPLE,
    "--seed",
    "a",
    "--layout",
    "badge",
    "-o",
    "no/such/dir/x.svg",
  ]);
  assert.match(
    nowhere.err,
    /can't write no\/such\/dir\/x\.svg: its folder doesn't exist/,
  );
  assert.doesNotMatch(nowhere.err, /ENOENT/);
});

test("a .cjs config is loaded as a module", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cc-"));
  writeFileSync(
    join(dir, "gen.cjs"),
    `module.exports = ${JSON.stringify(config)};`,
  );
  const r = await cli(["vocabulary", "gen.cjs", "--json"], { cwd: dir });
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(JSON.parse(r.out), gen.vocabulary);
});

test("items are numbered from 1 in messages, from the CLI and from the library alike", async () => {
  const r = await cli(["compose", EXAMPLE, "--items", "-"], {
    stdin: JSON.stringify(["a", { seed: "b", pinned: [] }]),
  });
  assert.match(r.err, /item 2: pinned must be an object/);
});
