// A composed series, shown as swatches: the colour of each role in each design; and the page's CSS sample, run as written.
import { readFileSync } from "node:fs";
import { highlight, lib } from "../.vitepress/render.js";
import { CREATE, runSamples } from "../.vitepress/samples.js";

/** Getting started's collection, which the CSS sample reads; not shown on the page */
const COMPOSE = `const { collection } = gen.compose([{ id: 'first-post' }, { id: 'second-post' }]);`;

export const HEX = `const { design } = collection[0];
const colours = gen.colours(design);
const css = \`.first-post {
  --base: \${colours.base};
  --accent: \${colours.a};
  --on-contrast: \${gen.textColour(design, { on: 'contrast' })};
}\`;`;

export default {
  async load() {
    const config = JSON.parse(
      readFileSync(
        new URL("../../examples/geometric.json", import.meta.url),
        "utf8",
      ),
    );
    const gen = lib.createGenerator(config);
    const designs = gen
      .compose(Array.from({ length: 8 }, (_, i) => ({ id: `colour-${i}` })))
      .collection.map((item) => item.design);
    const out = runSamples([CREATE, COMPOSE, HEX], "{ css }");
    // each role on its line, as a look is written
    const written = (x) =>
      typeof x === "string"
        ? `'${x}'`
        : typeof x === "number"
          ? `${x}`
          : Object.keys(x).length
            ? `{ ${Object.entries(x)
                .map(([k, v]) => `${k}: ${written(v)}`)
                .join(", ")} }`
            : "{}";
    const defaults = `roles: {\n${Object.entries(lib.DEFAULT_ROLES)
      .map(([k, v]) => `  ${k}: ${written(v)},`)
      .join("\n")}\n}`;
    return {
      defaults: await highlight(defaults),
      roles: Object.keys(designs[0].colours),
      series: designs.map(({ colours }) =>
        Object.values(colours).map((name) => ({ name, hex: gen.hex(name) })),
      ),
      hex: await highlight(HEX),
      css: await highlight(out.css, "css"),
    };
  },
};
