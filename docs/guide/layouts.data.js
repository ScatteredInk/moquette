// Each layout example's code is shown on the Layouts page and evaluated here, drawn with one fixed design.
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
  ink: "#14161b",
};
const design = {
  base: "kinari",
  accents: ["indigo", "shu", "kin"],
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
    for (const [name, [code, w, h]] of Object.entries(EXAMPLES)) {
      const gen = lib.createGenerator({
        palette,
        patterns: ["seigaiha", "dots", "zigzag"],
        windows: ["hexagon"],
        layouts: { x: run(code) },
        sizes: { x: [w, h] },
      });
      const { svg, anchors } = gen.draw({ id: name, design }, "x", {
        id: name,
      });
      out[name] = {
        code: await highlight(code),
        svg: fluid(svg),
        anchors: Object.keys(anchors).length ? JSON.stringify(anchors) : "",
      };
    }
    return out;
  },
};
