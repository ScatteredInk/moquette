// Collections and changes: the page's code, run as written after Getting started's generator, so the files, lists and drawings
// shown are what it makes.
import { fluid, highlight, artify, lib } from "../.vitepress/render.js";
import { CREATE, runSamples, expect, folder } from "../.vitepress/samples.js";

export const FILE = `import { readFileSync, writeFileSync } from 'node:fs';
import { parseCollection, formatCollection } from 'moquette';

const stored = parseCollection(readFileSync('posts.json', 'utf8'));
const { collection, added } = gen.compose(stored);
if (added.length) writeFileSync('posts.json', formatCollection(collection));
// added: ['third-post']`;

export const RECORDS = `// each post's own record, as a CMS or a post's frontmatter holds it; \`cover\` holds the post's design
const records = [
  { slug: 'first-post', title: 'First post', cover: collection[0].design },
  { slug: 'second-post', title: 'Second post', cover: collection[1].design },
  { slug: 'new-post', title: 'New post' },
];
const items = records.map((r) => ({ id: r.slug, text: { title: r.title }, design: r.cover }));
const composed = gen.compose(items);
for (const one of composed.collection)
  if (composed.added.includes(one.id)) records.find((r) => r.slug === one.id).cover = one.design;
// composed.added: ['new-post']`;

export const STRICT = `let message;
try {
  gen.compose([...collection, { id: 'fourth-post' }], { strict: true });
} catch (error) {
  message = error.message;
}
// message: 'compose (strict): an item has no design: "fourth-post"'`;

export const OPTIONS = `const choices = gen.options(collection, 'second-post', { count: 3, keep: ['colours'] });
const chosen = gen.choose(collection, 'second-post', choices[1]);`;

export const CHANGES = `// the next look no longer has the pattern asanoha
const next = createGenerator({ ...look, patterns: ['seigaiha', 'dots', 'tiles'] });
const listed = gen.changes(collection, next);`;

export const REFIT = `const refitted = next.refit(collection);
// refitted.renewed: the ids of the items whose design the next look can't draw`;

export const GROW = `// the next look adds a badge, with a pattern slot and a window slot of its own
const grown = createGenerator({
  ...look,
  layouts: { ...look.layouts, badge: cutout({ windowSlot: 'badge' }, fill('mark')) },
  sizes: { ...look.sizes, badge: [120, 120] },
});
const grownChanges = gen.changes(collection, grown).items;   // []
const kept = grown.refit(collection);                        // kept.renewed: []`;

const json = (x) => JSON.stringify(x);
/** a list as JSON, one element per line */
const lines = (list) => `[\n${list.map((x) => `  ${json(x)}`).join(",\n")}\n]`;
/** changes' result as JSON, one item per line */
const changesText = ({ fixed, items }) =>
  `{\n  "fixed": ${json(fixed)},\n  "items": [\n${items.map((x) => `    ${json(x)}`).join(",\n")}\n  ]\n}`;

export default {
  async load() {
    // posts.json as an earlier run left it: two posts with designs, and a third added since
    const fs = folder();
    const gen0 = runSamples([CREATE], "gen");
    const first = gen0.compose([{ id: "first-post" }, { id: "second-post" }]);
    fs.writeFileSync(
      "posts.json",
      lib.formatCollection([...first.collection, { id: "third-post" }]),
    );
    const before = fs.files.get("posts.json");
    const out = runSamples(
      [CREATE, FILE, RECORDS, STRICT, OPTIONS, CHANGES, REFIT, GROW],
      "{ gen, collection, added, records, composed, message, choices, chosen, listed, refitted, grownChanges, kept }",
      fs,
    );
    const page = "collections and changes";
    expect(page, "added", out.added, ["third-post"]);
    expect(page, "composed.added", out.composed.added, ["new-post"]);
    expect(
      page,
      "message",
      out.message,
      'compose (strict): an item has no design: "fourth-post"',
    );
    expect(
      page,
      "refitted.renewed",
      out.refitted.renewed,
      out.listed.items
        .filter((c) => c.errors.some((e) => e.layout === undefined))
        .map((c) => c.id),
    );
    expect(page, "grownChanges", out.grownChanges, []);
    expect(page, "kept.renewed", out.kept.renewed, []);
    const second = out.collection[1];
    const drawOption = (design, i) =>
      fluid(
        out.gen.draw({ ...second, design }, "poster", { id: `so-${i}` }).svg,
      );
    return {
      create: await highlight(CREATE),
      before: await highlight(before.trim(), "json"),
      file: await highlight(FILE),
      after: await highlight(fs.files.get("posts.json").trim(), "json"),
      records: await highlight(RECORDS),
      recordsAfter: await highlight(
        lines(out.records.map(({ slug, cover }) => ({ slug, cover }))),
        "json",
      ),
      strict: await highlight(STRICT),
      options: await highlight(OPTIONS),
      choices: await highlight(lines(out.choices), "json"),
      chosen: await highlight(json(out.chosen[1]), "json"),
      changes: await highlight(CHANGES),
      listed: await highlight(changesText(out.listed), "json"),
      refit: await highlight(REFIT),
      refitted: await highlight(
        lines(
          out.refitted.collection.map(({ id, design }) => ({ id, design })),
        ),
        "json",
      ),
      renewed: out.refitted.renewed,
      grow: await highlight(GROW),
      kept: await highlight(json(out.kept.collection[0].design), "json"),
      ...artify({
        current: drawOption(second.design, "c"),
        optionPics: out.choices.map(drawOption),
      }),
    };
  },
};
