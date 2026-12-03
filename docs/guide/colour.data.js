// A composed sequence, shown as swatches: base, accents and contrast for each design.
import { readFileSync } from "node:fs";
import { lib } from "../.vitepress/render.js";

export default {
  load() {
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
    return designs.map((L) => ({
      base: L.base,
      loud: loud.has(L.base),
      accents: L.accents,
      hex: Object.fromEntries(
        [L.base, ...L.accents].map((n) => [n, gen.hex(n)]),
      ),
    }));
  },
};
