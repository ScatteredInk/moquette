// A composed series, shown as swatches: base, accents and contrast for each design; and the page's CSS sample, run as written.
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
    const loud = new Set(config.palette.loud);
    const out = runSamples([CREATE, COMPOSE, HEX], "{ css }");
    return {
      series: designs.map((L) => ({
        base: L.base,
        loud: loud.has(L.base),
        accents: L.accents,
        hex: Object.fromEntries(
          [L.base, ...L.accents].map((n) => [n, gen.hex(n)]),
        ),
      })),
      hex: await highlight(HEX),
      css: await highlight(out.css, "css"),
    };
  },
};
