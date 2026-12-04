// Drawing: the page's code, run as written, so the drawings, the boxes and the HTML shown are what it makes.
import { fluid, highlight, artify } from "../.vitepress/render.js";
import { runSamples, expect } from "../.vitepress/samples.js";

export const SETUP = `import { readFileSync } from 'node:fs';
import { createGenerator, loadFont, parseCollection, split, fill, solid, range } from 'moquette';

const look = JSON.parse(readFileSync('examples/records.json', 'utf8'));
look.fonts.anton = loadFont(readFileSync('examples/fonts/Anton-Regular.ttf'));
// a web banner for each release: the release's pattern, and a box for the page's own HTML title
look.layouts.banner = split('x', [
  [range(.3, .5), fill('primary')],
  ['*', solid('base', { anchor: 'title' })],
], { rule: 6 });
look.sizes.banner = [1200, 400];
const gen = createGenerator(look);
const collection = parseCollection(readFileSync('examples/records.collection.json', 'utf8'));
const item = collection.find((one) => one.id === 'for-auntie-lorna');`;

export const VALUES = `const size = [300, 300];
const drawn = gen.draw(item, 'sleeve', { size }).svg;
const retitled = gen.draw(item, 'sleeve', { size, text: { title: 'Lorna (Live)' } }).svg;
const unsigned = gen.draw(item, 'sleeve', { size, text: { artist: null } }).svg;`;

export const SIZES = `const fromLook = gen.draw(item, 'sleeve');                                  // the look's sizes.sleeve: 600 × 600
const fromItem = gen.draw({ ...item, sizes: { sleeve: [300, 300] } }, 'sleeve'); // the item's sizes.sleeve
const fromCall = gen.draw(item, 'sleeve', { size: [120, 120] });            // this drawing's size`;

export const HTML = `const { svg, anchors } = gen.draw(item, 'banner');
const [width, height] = look.sizes.banner;
const { x, y, w, h } = anchors.title;
const pc = (a, b) => \`\${+((100 * a) / b).toFixed(2)}%\`;
const html = \`<figure style="position: relative; margin: 0">
  \${svg.replace('<svg ', '<svg style="display: block; width: 100%; height: auto" ')}
  <p style="position: absolute; margin: 0; left: \${pc(x, width)}; top: \${pc(y, height)}; width: \${pc(w, width)}; height: \${pc(h, height)}">\${item.text.title}</p>
</figure>\`;
// anchors.title: { x: 428.24, y: 0, w: 771.76, h: 400 }`;

export const MEASURE = `const boxes = Object.fromEntries(
  collection.map((one) => [one.id, gen.draw(one, 'banner').anchors.title]),
);`;

const sizeOf = (svg) =>
  / width="([\d.]+)" height="([\d.]+)"/.exec(svg).slice(1).map(Number);

export default {
  async load() {
    const out = runSamples(
      [SETUP, VALUES, SIZES, HTML, MEASURE],
      "{ drawn, retitled, unsigned, fromLook, fromItem, fromCall, anchors, html, boxes }",
    );
    const page = "drawing";
    expect(page, "the look's size", sizeOf(out.fromLook.svg), [600, 600]);
    expect(page, "the item's size", sizeOf(out.fromItem.svg), [300, 300]);
    expect(page, "this drawing's size", sizeOf(out.fromCall.svg), [120, 120]);
    expect(page, "anchors.title", out.anchors.title, {
      x: 428.24,
      y: 0,
      w: 771.76,
      h: 400,
    });
    // the page's copy of the figure: the drawing as an image file, the title in the page's own type
    const figure = out.html
      .replace(/<svg [\s\S]*<\/svg>/, (svg) =>
        artify(
          fluid(
            svg.replace(
              ' style="display: block; width: 100%; height: auto"',
              "",
            ),
          ),
        ).replace(
          "<img ",
          '<img style="display: block; width: 100%; height: auto" ',
        ),
      )
      .replace(
        "margin: 0; left",
        "margin: 0; display: flex; align-items: center; padding: 0 4%; box-sizing: border-box; font-size: clamp(16px, 3.2vw, 32px); font-weight: 700; line-height: 1.1; color: #f4f1ea; left",
      );
    return {
      setup: await highlight(SETUP),
      values: await highlight(VALUES),
      sizes: await highlight(SIZES),
      html: await highlight(HTML),
      measure: await highlight(MEASURE),
      boxes: await highlight(
        `{\n${Object.entries(out.boxes)
          .map(([id, b]) => `  ${JSON.stringify(id)}: ${JSON.stringify(b)}`)
          .join(",\n")}\n}`,
        "json",
      ),
      figure,
      ...artify({
        drawn: [out.drawn, out.retitled, out.unsigned].map(fluid),
      }),
    };
  },
};
