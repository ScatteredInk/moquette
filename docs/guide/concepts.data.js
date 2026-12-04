// Concepts: the page's code, run as written.
import { highlight } from "../.vitepress/render.js";
import { runSamples, expect } from "../.vitepress/samples.js";

export const SERIES = `import { readFileSync } from 'node:fs';
import { createGenerator, loadFont, parseCollection } from 'moquette';

const look = JSON.parse(readFileSync('examples/records.json', 'utf8'));   // palette, fonts, patterns, layouts, sizes
look.fonts.anton = loadFont(readFileSync('examples/fonts/Anton-Regular.ttf'));
const gen = createGenerator(look);

const stored = parseCollection(readFileSync('examples/records.collection.json', 'utf8'));
const { collection, added } = gen.compose([
  ...stored,
  { id: 'night-bus', text: { title: 'Night Bus', artist: 'The Lanterns' } },
]);
// added: ['night-bus']; the stored items are returned as they are
const { svg } = gen.draw(collection.at(-1), 'sleeve');   // at the look's sizes.sleeve`;

export default {
  async load() {
    const out = runSamples([SERIES], "{ stored, collection, added, svg }");
    expect("concepts", "added", out.added, ["night-bus"]);
    expect(
      "concepts",
      "the stored items",
      out.collection.slice(0, out.stored.length),
      out.stored,
    );
    return { series: await highlight(SERIES) };
  },
};
