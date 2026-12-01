// Shared by the draw snapshot test and its refresher: the drawings of test/draw-cases.js, with the configs and fonts read from
// examples/, hashed per layout.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createGenerator, loadFont } from "../src/index.js";
import { CONFIGS, drawings, fontPaths } from "./draw-cases.js";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

/** the example configs, and the bytes of every font file they name */
export function inputs() {
  const configs = Object.fromEntries(
    CONFIGS.map((name) => [
      name,
      JSON.parse(readFileSync(here(`../examples/${name}.json`), "utf8")),
    ]),
  );
  const fonts = Object.fromEntries(
    Object.values(configs)
      .flatMap(fontPaths)
      .map((p) => [p, readFileSync(here(`../examples/${p}`))]),
  );
  return { configs, fonts };
}

/** a layout's drawings as one short hash */
export const digest = (svgs) => {
  const h = createHash("sha256");
  for (const s of svgs) h.update(s);
  return h.digest("hex").slice(0, 16);
};

/** name/layout → hash of that layout drawn for three designs */
export function digests() {
  const { configs, fonts } = inputs();
  return Object.fromEntries(
    Object.entries(drawings({ createGenerator, loadFont }, configs, fonts)).map(
      ([k, svgs]) => [k, digest(svgs)],
    ),
  );
}

// node test/draw-render.js --refresh rewrites the snapshot after a deliberate change to drawing
if (process.argv.includes("--refresh")) {
  const { writeFileSync } = await import("node:fs");
  writeFileSync(
    here("./draw.snapshot.json"),
    `${JSON.stringify(digests(), null, 2)}\n`,
  );
  console.log("draw snapshot refreshed");
}
