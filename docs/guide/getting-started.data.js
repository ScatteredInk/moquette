// Getting started: the page's code, run as written, so the posters shown and the saved design are what it makes.
import { fluid, highlight, artify } from "../.vitepress/render.js";
import { CREATE, runSamples, expect, folder } from "../.vitepress/samples.js";

export const COMPOSE = `const { collection, added } = gen.compose([
  { id: 'first-post' },
  { id: 'second-post' },
]);
// added: ['first-post', 'second-post']`;

export const DRAW = `import { writeFileSync } from 'node:fs';

const { svg, anchors } = gen.draw(collection[0], 'poster');
writeFileSync('first-post.svg', svg);
// anchors: { text: { x: 0, y: 368.28, w: 420, h: 225.72 } }`;

export const SAVE = `import { readFileSync, writeFileSync } from 'node:fs';
import { formatCollection, parseCollection } from 'moquette';

writeFileSync('posts.json', formatCollection(collection));

// a later run, with a third post
const posts = parseCollection(readFileSync('posts.json', 'utf8'));
const later = gen.compose([...posts, { id: 'third-post' }]);
// later.added: ['third-post']; the first two designs are as stored`;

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
    `contrast: ${d.contrast}`,
  ].join("\n");

export default {
  async load() {
    const fs = folder();
    const out = runSamples(
      [CREATE, COMPOSE, DRAW, SAVE],
      "{ gen, collection, added, anchors, posts, later }",
      fs,
    );
    const page = "getting started";
    expect(page, "added", out.added, ["first-post", "second-post"]);
    expect(page, "anchors", out.anchors, {
      text: { x: 0, y: 368.28, w: 420, h: 225.72 },
    });
    expect(page, "later.added", out.later.added, ["third-post"]);
    expect(
      page,
      "the stored designs",
      out.later.collection.slice(0, 2),
      out.collection,
    );
    const posters = out.collection.map((item, i) =>
      fluid(out.gen.draw(item, "poster", { id: `gs-${i}` }).svg),
    );
    return {
      create: await highlight(CREATE),
      compose: await highlight(COMPOSE),
      draw: await highlight(DRAW),
      save: await highlight(SAVE),
      file: await highlight(fs.files.get("posts.json").trim(), "json"),
      saved: await highlight(yaml(out.collection[0].design), "yaml"),
      ...artify({ posters }),
    };
  },
};
