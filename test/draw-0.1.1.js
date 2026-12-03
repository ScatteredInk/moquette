// The designs moquette 0.1.1 composed (test/fixtures/compose-0.1.1.json), each drawn into every layout of its example config,
// hashed per layout. test/fixtures/draw-0.1.1.json holds these hashes as moquette 0.1.1 drew them; it is made with
//   node test/draw-0.1.1.js --refresh <moquette 0.1.1's src/index.js>
// e.g. from `npm pack moquette@0.1.1`, unpacked.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { TEXT } from "./draw-cases.js";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

/** example name → { ids, designs }: the designs moquette 0.1.1's compose gave */
export const FIXTURE = JSON.parse(
  readFileSync(here("./fixtures/compose-0.1.1.json"), "utf8"),
);

/** a layout's drawings as one short hash, as the draw snapshot hashes them */
const digest = (svgs) => {
  const h = createHash("sha256");
  for (const s of svgs) h.update(s);
  return h.digest("hex").slice(0, 16);
};

/**
 * name/layout → hash of that layout drawn for each of the example's designs, as `rename` gives them. `v01` draws with
 * moquette 0.1's draw(design, layout, width, height, options), for --refresh; otherwise each design is drawn as an item's.
 */
export function drawFixture(
  { createGenerator, loadFont },
  rename = (d) => d,
  v01 = false,
) {
  const out = {};
  for (const [name, { designs }] of Object.entries(FIXTURE)) {
    const config = JSON.parse(
      readFileSync(here(`../examples/${name}.json`), "utf8"),
    );
    for (const [k, f] of Object.entries(config.fonts || {}))
      config.fonts[k] = loadFont(
        readFileSync(here(`../examples/${typeof f === "string" ? f : f.path}`)),
        typeof f === "string" ? {} : { variation: f.variation },
      );
    const gen = createGenerator(config);
    for (const layout of Object.keys(config.layouts)) {
      const [w, h] = config.sizes?.[layout] || [400, 300];
      out[`${name}/${layout}`] = digest(
        designs.map((d) => {
          const opts = { text: TEXT, params: { photo: false } };
          return v01
            ? gen.draw(rename(d), layout, w, h, opts).svg
            : gen.draw({ id: "item", design: rename(d) }, layout, {
                ...opts,
                size: [w, h],
              }).svg;
        }),
      );
    }
  }
  return out;
}

if (process.argv[2] === "--refresh") {
  const lib = await import(pathToFileURL(resolve(process.argv[3])).href);
  writeFileSync(
    here("./fixtures/draw-0.1.1.json"),
    `${JSON.stringify(drawFixture(lib, undefined, true), null, 2)}\n`,
  );
  console.log("test/fixtures/draw-0.1.1.json written");
}
