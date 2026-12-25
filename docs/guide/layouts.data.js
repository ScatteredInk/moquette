// Each layout example's code is shown on the Layouts page and evaluated here, drawn with one fixed design.
import { readFileSync } from "node:fs";
import { run, lib, fluid, highlight } from "../.vitepress/render.js";

const palette = {
  colours: {
    indigo: "#22356b",
    kinari: "#f3ecdc",
    shu: "#d9452b",
    kin: "#e9a23b",
    sora: "#7fa7c9",
    sumi: "#1c1f26",
    matcha: "#7a9a4a",
    sakura: "#e9b2b5",
  },
};
const roles = { base: {}, a: {}, b: {}, c: {}, ink: "#14161b" };
const design = {
  colours: { base: "kinari", a: "indigo", b: "shu", c: "kin" },
  patterns: { primary: "seigaiha", secondary: "dots", trim: "zigzag" },
  windows: { window: "hexagon" },
  seed: 7,
};

const EXAMPLES = {
  split: [
    `split('y', [
  [.3, fill('primary')],
  ['*', solid('base')],
  [.2, fill('secondary')],
], { rule: 4 })`,
    200,
    260,
  ],
  cutout: [
    `over(
  split('y', [[.35, fill('secondary')], ['*', solid('base', { anchor: 'text' })]], { rule: 4 }),
  cutout({ at: [.5, .35], size: .5, stroke: 'ink', strokeWidth: 6, anchor: 'window' }, fill('primary')),
)`,
    200,
    260,
  ],
  panels: [
    `panels({
  slots: ['primary', 'secondary', 'trim'],
  count: { 0: 2, 600: 3, 1000: 4 },
  jitter: .2,
  rule: 5,
})`,
    1000,
    200,
  ],
  edge: [
    `over(fill('secondary'), edge({ side: 'left', thickness: .12, colour: 'c' }))`,
    200,
    260,
  ],
  filling: [
    `// title: 'Notes from the tea house'
over(
  solid('base'),
  text({ field: 'title', font: 'display', case: 'upper', fit: 'fill', lines: 4,
         pad: .06, gap: .06, slight: ['and', 'from', 'of', 'the'], colour: 'b' }),
)`,
    200,
    260,
    "Notes from the tea house",
  ],
  repeated: [
    `// title: 'Tea'
over(
  solid('base'),
  text({ field: 'title', font: 'display', case: 'upper', fit: 'fill', lines: 4,
         pad: .06, gap: .06, slight: ['and', 'from', 'of', 'the'], colour: 'b' }),
)`,
    200,
    260,
    "Tea",
  ],
  bars: [
    `// title: 'Tea and cake'
over(
  solid('base'),
  text({ field: 'title', font: 'display', case: 'upper', fit: 'fill', pad: .06,
         equal: true, gap: .25, stretch: [.8, 2.2],
         bar: cycleBy('line', 'b', null), colour: cycleBy('line', 'base', 'a') }),
)`,
    200,
    260,
    "Tea and cake",
  ],
  inks: [
    `// title: 'Notes from the tea house'
over(
  solid('base'),
  text({ field: 'title', font: 'display', case: 'upper', fit: 'fill', lines: 4, pad: .06, gap: -.12,
         slight: ['and', 'from', 'of', 'the'], colour: cycleBy('line', 'b', 'c'), overprint: 'all' }),
)`,
    200,
    260,
    "Notes from the tea house",
  ],
  around: [
    `// title: 'Reading the tide'
around({},
  fill('primary'),
  cutout({ shape: 'square', size: 'auto', rotate: 4, stroke: 'a', strokeWidth: 2 },
    over(solid('base'),
      text({ field: 'title', font: 'display', case: 'upper', size: .16, lines: 3,
             pad: .06, align: 'centre', valign: 'middle', colour: 'a' }))),
)`,
    200,
    260,
    "Reading the tide",
  ],
  overprint: [
    `over(
  solid('base'),
  cutout({ shape: 'square', at: [.5, .5], size: .9, overprint: 'inks' }, over(
    solid('base'),
    cutout({ shape: 'circle', at: [.36, .36], size: .66, colour: 'b' }),
    cutout({ shape: 'circle', at: [.64, .64], size: .66, colour: 'c' }),
  )),
)`,
    260,
    260,
  ],
  opacity: [
    `over(
  fill('secondary'),
  cutout({ shape: 'square', at: [.5, .7], size: .7, colour: 'base', opacity: .7 }),
)`,
    200,
    260,
  ],
  mitre: [`border({ thickness: 18, slot: 'trim' })`, 260, 200],
  butt: [`border({ thickness: 18, slot: 'trim', join: 'butt' })`, 260, 200],
  corner: [`border({ thickness: 18, slot: 'trim', corner: 'b' })`, 260, 200],
};

export default {
  async load() {
    const out = {};
    const display = lib.loadFont(
      readFileSync(
        new URL("../../examples/fonts/Anton-Regular.ttf", import.meta.url),
      ),
    );
    for (const [name, [code, w, h, title = ""]] of Object.entries(EXAMPLES)) {
      const gen = lib.createGenerator({
        palette,
        roles,
        patterns: ["seigaiha", "dots", "zigzag"],
        windows: ["hexagon"],
        fonts: { display },
        layouts: { x: run(code) },
        sizes: { x: [w, h] },
      });
      const { svg, anchors } = gen.draw(
        { id: name, text: { title }, design },
        "x",
        {
          id: name,
        },
      );
      out[name] = {
        code: await highlight(code),
        svg: fluid(svg),
        anchors: Object.keys(anchors).length ? JSON.stringify(anchors) : "",
      };
    }
    return out;
  },
};
