import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createGenerator, loadFont } from "../src/index.js";

// the use-case examples: each config draws every one of its layouts, with text, for a run of items
const load = (name) => {
  const config = JSON.parse(
    readFileSync(new URL(`../examples/${name}.json`, import.meta.url), "utf8"),
  );
  // a font is a path, or { path, variation } for an instance of a variable font
  for (const [k, f] of Object.entries(config.fonts || {})) {
    config.fonts[k] = loadFont(
      readFileSync(
        new URL(
          `../examples/${typeof f === "string" ? f : f.path}`,
          import.meta.url,
        ),
      ),
      typeof f === "string" ? {} : { variation: f.variation },
    );
  }
  return config;
};
// sample text for the fields the examples read; a field not listed is given its own name
const TEXT = {
  title: "Brother, Can You Spare a Groove",
  artist: "Lorraine & the Loose Ends",
  author: "Ruth Okafor",
  site: "field notes",
  initial: "F",
};

for (const name of [
  "records",
  "books",
  "socials",
  "concerts",
  "indigo",
  "geometric",
]) {
  test(`examples/${name}.json draws every layout`, () => {
    const config = load(name),
      gen = createGenerator(config);
    for (const { design } of gen.compose(
      Array.from({ length: 8 }, (_, i) => ({ id: `${name}-${i}` })),
    ).collection) {
      for (const [layout, [w, h]] of Object.entries(config.sizes)) {
        // the item for this layout: every text field it reads, as the layout states
        const text = Object.fromEntries(
          Object.keys(gen.reads[layout].text).map((f) => [f, TEXT[f] ?? f]),
        );
        const { svg, problems } = gen.draw(
          { id: "item", design, text },
          layout,
          {
            size: [w, h],
          },
        );
        assert.deepEqual(problems, [], `${name} ${layout}`);
        assert.ok(svg.length > 200, `${name} ${layout}`);
        assert.doesNotMatch(svg, /NaN|undefined/, `${name} ${layout}`);
      }
    }
  });
}

test("the home page links into the docs through the configured base", () => {
  const home = readFileSync(
    new URL("../docs/index.md", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(home, /href="\/moquette\//);
  assert.match(home, /withBase\('\/guide\/getting-started'\)/);
});
