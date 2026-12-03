// Getting started: the page's code, run as written, so the posters shown and the saved design are what it makes.
import {
  run,
  fluid,
  highlight,
  artify,
  composeSeeds,
} from "../.vitepress/render.js";

export const CREATE = `import { createGenerator, split, fill, solid, over, cutout, border } from 'moquette';

const gen = createGenerator({
  palette: {
    colours: { indigo: '#22356b', sumi: '#1c1f26', kinari: '#f3ecdc', shu: '#d9452b', kin: '#c99a2e', sora: '#7fa7c9', matcha: '#7a9a4a', sakura: '#e9b2b5' },
    loud: ['shu', 'kin'],
    ink: '#14161b',
  },
  patterns: ['seigaiha', 'asanoha', 'dots', 'tiles'],
  motifs: ['semi', 'quarter', 'diamond'],   // fill the motif of open patterns such as \`tiles\`
  windows: ['circle', 'hexagon'],           // shapes a cutout may take
  layouts: {
    poster: split('y', [
      [.62, over(fill('primary'), cutout({ size: .6, stroke: 'ink', strokeWidth: 8 }, fill('secondary')))],
      ['*', solid('base', { anchor: 'text' })],
    ], { rule: 6 }),
    edge: border({ thickness: 18, slot: 'trim' }),
    divider: fill('trim'),
  },
  sizes: { poster: [420, 594] },            // [width, height] each layout is drawn at
});`;

export const COMPOSE = `const designs = gen.compose([
  { seed: 'first-post' },
  { seed: 'second-post', pinned: { base: 'indigo', patterns: { primary: 'asanoha' } } },
]);`;

export const DRAW = `import { writeFileSync } from 'node:fs';

const item = { id: 'first-post', design: designs[0] };
const { svg, anchors } = gen.draw(item, 'poster');
writeFileSync('first-post.svg', svg);
// anchors: { text: { x: 0, y: 368.28, w: 420, h: 225.72 } }`;

const SEEDS = ["first-post", "second-post"];

/** a design as YAML, as it might sit in a post's frontmatter */
const yaml = (d) =>
  [
    `base: ${d.base}`,
    `accents: [${d.accents.join(", ")}]`,
    `patterns: { ${Object.entries(d.patterns)
      .map(([k, v]) => `${k}: ${v}`)
      .join(", ")} }`,
    `windows: { ${Object.entries(d.windows)
      .map(([k, v]) => `${k}: ${v}`)
      .join(", ")} }`,
    `seed: ${d.seed}`,
  ].join("\n");

export default {
  async load() {
    const strip = (code) => code.replace(/^import .*$/gm, "");
    const gen = run(`${strip(CREATE)}\nreturn gen;`);
    // the sample's items have pinned fields, which compose doesn't take: they are composed as the sample shows them
    const designs = composeSeeds(
      gen,
      run(COMPOSE.replace("const designs = gen.compose(", "return (")),
    );
    const items = designs.map((design, i) => ({ id: SEEDS[i], design }));
    const posters = items.map((item, i) =>
      fluid(gen.draw(item, "poster", { id: `gs-${i}` }).svg),
    );
    const anchors = gen.draw(items[0], "poster").anchors;
    if (anchors.text.y !== 368.28)
      throw new Error(
        `getting started: the anchors comment is out of date (${JSON.stringify(anchors)})`,
      );
    return {
      create: await highlight(CREATE),
      compose: await highlight(COMPOSE),
      draw: await highlight(DRAW),
      saved: await highlight(yaml(designs[0]), "yaml"),
      ...artify({ posters }),
      seeds: SEEDS,
    };
  },
};
