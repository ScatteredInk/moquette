// Story I6 (#74), the docs' part: designs saved with 0.1 keep working.
// Draws every item of test/fixtures/records-0.1.collection.json (the docs' records collection as 0.1 saved it) into every
// layout of the records look with draw(item, layout), as stored (its designs have `variant`) and with each `variant`
// renamed to `seed`, and compares both, byte for byte, with the SVG moquette 0.1.1 draws for the stored designs. Also
// checks that compose returns every stored item unchanged.
//
//   node docs/.vitepress/checks/i6-saved-designs.mjs [path to moquette 0.1.1's src/index.js]
//
// Without a path, moquette@0.1.1 is fetched with `npm pack` into a temporary folder. Exits 1 if any check fails.
import { readFileSync, mkdtempSync, symlinkSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as lib from "../../../src/index.js";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const root = here("../../../");

let old = process.argv[2];
if (!old) {
  const dir = mkdtempSync(join(tmpdir(), "moquette-0.1.1-"));
  execFileSync("npm", ["pack", "moquette@0.1.1", "--silent"], {
    cwd: dir,
    stdio: ["ignore", "ignore", "inherit"],
  });
  execFileSync("tar", ["xzf", "moquette-0.1.1.tgz"], { cwd: dir });
  // 0.1.1's one dependency, opentype.js, is the version this repository pins
  symlinkSync(join(root, "node_modules"), join(dir, "package/node_modules"));
  old = join(dir, "package/src/index.js");
}
const v011 = await import(pathToFileURL(resolve(old)).href);

/** the records look, with its fonts read by the given moquette */
const generator = ({ createGenerator, loadFont }) => {
  const config = JSON.parse(
    readFileSync(join(root, "examples/records.json"), "utf8"),
  );
  for (const [k, f] of Object.entries(config.fonts || {}))
    config.fonts[k] = loadFont(
      readFileSync(join(root, "examples", typeof f === "string" ? f : f.path)),
      typeof f === "string" ? {} : { variation: f.variation },
    );
  return { gen: createGenerator(config), config };
};
const renamed = (design) =>
  Object.fromEntries(
    Object.entries(design).map(([k, v]) => [k === "variant" ? "seed" : k, v]),
  );

const text = readFileSync(
  join(root, "test/fixtures/records-0.1.collection.json"),
  "utf8",
);
const collection = lib.parseCollection(text);
const now = generator(lib),
  then = generator(v011);

let failures = 0;
const fail = (message) => {
  failures++;
  console.log(`FAIL ${message}`);
};

const commit = (() => {
  try {
    return execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: root })
      .toString()
      .trim();
  } catch {
    return "unknown commit";
  }
})();
console.log(`this tree (${commit}) against moquette 0.1.1 (${old})`);
console.log(
  `test/fixtures/records-0.1.collection.json: ${collection.length} items; layouts: ${Object.keys(now.config.layouts).join(", ")}`,
);

let compared = 0;
for (const item of collection) {
  if (!Number.isInteger(item.design?.variant) || "seed" in item.design)
    fail(`item "${item.id}": its stored design has no whole-number variant`);
  for (const layout of Object.keys(now.config.layouts)) {
    const [w, h] = now.config.sizes[layout];
    const want = then.gen.draw(item.design, layout, w, h, {
      text: item.text,
    }).svg;
    for (const [form, design] of [
      ["variant", item.design],
      ["seed", renamed(item.design)],
    ]) {
      // the item as stored, or with its design's variant renamed; its text and the look's size are the item's and look's
      const got = now.gen.draw({ ...item, design }, layout).svg;
      compared++;
      const same = got === want;
      if (!same) fail(`item "${item.id}", ${layout}, as ${form}: SVG differs`);
      console.log(
        `${same ? "same" : "DIFF"}  ${item.id}  ${layout}  ${form}  ${want.length} bytes`,
      );
    }
  }
}

// compose returns every stored item as it is: the same object, and its design still with `variant`
const before = structuredClone(collection);
const { collection: out, added } = now.gen.compose(collection);
if (added.length) fail(`compose added designs for ${added.join(", ")}`);
out.forEach((item, n) => {
  if (item !== collection[n]) fail(`compose returned a new "${item.id}"`);
});
if (JSON.stringify(out) !== JSON.stringify(before))
  fail("compose changed a stored item");
if (JSON.stringify(collection) !== JSON.stringify(JSON.parse(text)))
  fail("compose changed the collection it was given");
console.log(
  `compose: ${out.length} stored items returned unchanged: ${failures ? "see failures" : "yes"}`,
);

console.log(
  `${compared} drawings compared (${collection.length} items × ${Object.keys(now.config.layouts).length} layouts × variant and seed): ${failures ? `${failures} failures` : "all byte-identical to 0.1.1"}`,
);
process.exitCode = failures ? 1 : 0;
