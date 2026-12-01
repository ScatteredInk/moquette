import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PATTERNS, patternNamed, isOpen } from "../src/catalogue.js";
import { checkPattern } from "../src/validate.js";
import { names, render, digest, SIZES } from "./catalogue-render.js";

const snapshot = JSON.parse(
  readFileSync(new URL("./catalogue.snapshot.json", import.meta.url)),
);

test("every built-in pattern draws in a square, a tall panel, a strip and a banner", () => {
  for (const name of names())
    for (const [w, h] of SIZES) {
      const svg = render(name, w, h);
      assert.ok(
        svg.includes("<path") || svg.includes("<use"),
        `${name} at ${w}×${h} drew nothing`,
      );
    }
});

// Drawing must not drift between versions or engines without a deliberate refresh: node test/catalogue-render.js --refresh
test("the built-in patterns match the pinned snapshot", () => {
  assert.deepEqual(
    Object.keys(snapshot).sort(),
    names().sort(),
    "the snapshot lists a different set of patterns",
  );
  for (const name of names())
    assert.equal(digest(name), snapshot[name], `${name} has changed`);
});

// Output stays small enough to inline in a page: each pattern, at each test size, within 100 KB (the largest is about 83 KB)
test("every built-in pattern stays within the output budget", () => {
  for (const name of names())
    for (const [w, h] of SIZES) {
      const kb = render(name, w, h).length / 1024;
      assert.ok(kb <= 100, `${name} at ${w}×${h} is ${kb.toFixed(0)} KB`);
    }
});

test("open patterns need a shape, and fixed ones refuse one", () => {
  assert.ok(isOpen("tiles") && !isOpen("dots"));
  assert.throws(
    () => patternNamed("tiles"),
    /needs a motif, like "tiles\(circle\)"/,
  );
  assert.throws(() => patternNamed("dots(circle)"), /doesn't take a motif/);
  assert.throws(() => patternNamed("plaid"), /"plaid" is not a pattern/);
  assert.throws(
    () => patternNamed("tiles(blob)", PATTERNS, ["circle"]),
    /"blob" is not one of this generator's motifs/,
  );
  assert.equal(
    JSON.stringify(patternNamed("tiles(star(5,2))")).includes("$motif"),
    false,
  );
});

test("the built-in patterns are plain data", () => {
  for (const [name, pattern] of Object.entries(PATTERNS))
    assert.deepEqual(JSON.parse(JSON.stringify(pattern)), pattern, name);
});

test("the built-in patterns pass the same checks as a user's own patterns", () => {
  for (const [name, p] of Object.entries(PATTERNS))
    assert.doesNotThrow(() => checkPattern(p, `patterns.${name}`), name);
});

test("carpet lays one ground beneath its recursion, so no seam shows between its cells", async () => {
  const { paint, region } = await import("../src/patterns.js");
  const colours = {
    base: "#111111",
    a: "#aa0000",
    b: "#00aa00",
    c: "#0000aa",
    ink: "#000000",
  };
  const svg = paint(PATTERNS.carpet, region(0, 0, 300, 300), {
    colours,
    seed: "s",
    id: "x",
    patterns: PATTERNS,
  });
  // the first drawn path after the clip covers the region in b; every other b is drawn over it
  assert.match(
    svg,
    /^<clipPath id="x"><path d="[^"]+"\/><\/clipPath><g clip-path="url\(#x\)"><path d="M0 0L300 0L300 300L0 300Z" fill="#00aa00"\/>/,
  );
});
