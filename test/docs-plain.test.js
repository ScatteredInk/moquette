import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { llmsTxt, markupIn, plainPage } from "../docs/.vitepress/plain.js";

// The docs' plain-text copies: each page's markdown with its Vue parts replaced by what they show. The build writes
// them (docs/.vitepress/config.mjs, buildEnd) and fails on a page it can't convert; these tests convert the pages too.
const drawing = (svg) => `/art/${svg.length}.svg`;

/** a docs folder with one page and its data loader */
function site(page, data) {
  const dir = mkdtempSync(join(tmpdir(), "moquette-plain-"));
  writeFileSync(join(dir, "page.md"), page);
  writeFileSync(
    join(dir, "page.data.js"),
    `export default { load: () => (${JSON.stringify(data)}) };`,
  );
  return dir;
}
const SCRIPT =
  "<script setup>\nimport { data } from './page.data.js'\n</script>\n\n";
const CODE =
  '<div class="language-js vp-adaptive-theme"><span class="lang">js</span><pre class="shiki vp-code"><code><span class="line"><span>fill(</span><span>&#39;primary&#39;</span><span>)</span></span>\n<span class="line"><span>a &lt; b &amp;&amp; c</span></span></code></pre></div>';

test("markupIn finds tags, {{ and Vue attributes outside code", () => {
  assert.deepEqual(markupIn("text\n\n```html\n<div>{{ x }}</div>\n```\n"), []);
  assert.deepEqual(markupIn("`<defs>` and `{{` and Value\\<T\\>"), []);
  assert.deepEqual(markupIn('<div class="x">'), ['<div class="x">']);
  assert.deepEqual(markupIn("a {{ b }}"), ["{{"]);
  assert.deepEqual(markupIn("</figure>"), ["</figure>"]);
});

test("a highlighted code block becomes a fenced block of its code", async () => {
  const md = await plainPage(
    site(`${SCRIPT}# Page\n\n<div v-html="data.code"></div>\n`, { code: CODE }),
    "page.md",
    { drawing },
  );
  assert.equal(md, "# Page\n\n```js\nfill('primary')\na < b && c\n```\n");
});

test("a figure of an entry with a design gives its drawings and the design", async () => {
  const md = await plainPage(
    site(
      `${SCRIPT}<div class="set">\n  <figure v-for="r in data.items" :key="r.title" :aria-label="r.title"><div v-html="r.art"></div></figure>\n</div>\n`,
      {
        items: [
          {
            title: "One",
            design: { base: "red", seed: 1 },
            art: '<img src="/art/1.svg" alt="">',
          },
        ],
      },
    ),
    "page.md",
    { drawing },
  );
  assert.equal(
    md,
    '![One](/art/1.svg)\n\nThe design of One:\n\n```json\n{"base":"red","seed":1}\n```\n',
  );
});

test("captions, details, tables, inline drawings and -vue code blocks", async () => {
  const md = await plainPage(
    site(
      `${SCRIPT}<figure><div v-html="data.svg"></div><figcaption>join: 'butt'</figcaption></figure>\n\n<details class="excerpt"><summary>the layout in a.json</summary><div v-html="data.code"></div></details>\n\n<table>\n<tr><th>i</th><th>base</th></tr>\n<tr v-for="(b, i) in data.bases" :key="i"><td>{{ i }}</td><td><code>{{ b }}</code></td></tr>\n</table>\n\n\`\`\`json-vue\n{{ data.n }}\n\`\`\`\n`,
      {
        svg: '<svg viewBox="0 0 1 1"></svg>',
        code: CODE,
        bases: ["kin", "shu"],
        n: 7,
      },
    ),
    "page.md",
    { drawing },
  );
  assert.equal(
    md,
    "![join: 'butt'](/art/29.svg)\n\nthe layout in a.json:\n\n```js\nfill('primary')\na < b && c\n```\n\n| i | base |\n| --- | --- |\n| 0 | `kin` |\n| 1 | `shu` |\n\n```json\n7\n```\n",
  );
});

test("links to other pages point to their .html, relative to the page", async () => {
  const dir = mkdtempSync(join(tmpdir(), "moquette-plain-"));
  writeFileSync(
    join(dir, "page.md"),
    "See [Strips](/guide/patterns#strips), [API](/reference/api/), [x](./x.md), [y](https://example.com/y) and `[a](/b)`.\n",
  );
  assert.equal(
    await plainPage(dir, "page.md", { drawing }),
    "See [Strips](guide/patterns.html#strips), [API](reference/api/index.html), [x](x.html), [y](https://example.com/y) and `[a](/b)`.\n",
  );
});

test("a part that can't be converted fails the page", async () => {
  await assert.rejects(
    plainPage(
      site(`${SCRIPT}<div v-html="data.missing.code"></div>\n`, {}),
      "page.md",
      { drawing },
    ),
    /page\.md:5: can't evaluate data\.missing\.code/,
  );
  await assert.rejects(
    plainPage(site(`${SCRIPT}<Badge text="new" />\n`, {}), "page.md", {
      drawing,
    }),
    /can't convert <badge>/,
  );
  await assert.rejects(
    plainPage(site("Some <span>inline</span> HTML.\n", {}), "page.md", {
      drawing,
    }),
    /markup left in the plain text: <span>/,
  );
});

test("llms.txt lists the look's reference first, then the guide, the libraries, the API and the examples", () => {
  const sidebar = [
    { text: "Guide", items: [{ text: "Layouts", link: "/guide/layouts" }] },
    {
      text: "Reference",
      items: [
        { text: "API", link: "/reference/api/", items: [] },
        { text: "Pattern library", link: "/reference/patterns" },
        { text: "What a look can contain", link: "/reference/look" },
      ],
    },
    {
      text: "Examples",
      items: [{ text: "Records", link: "/examples/records" }],
    },
  ];
  const pages = [
    "guide/layouts.md",
    "reference/api/index.md",
    "reference/patterns.md",
    "reference/look.md",
    "examples/records.md",
  ];
  const txt = llmsTxt(sidebar, pages, { url: (p) => `https://x/${p}` });
  assert.deepEqual(
    txt.split("\n").filter((l) => /^(##|-) /.test(l)),
    [
      "## Reference",
      "- [What a look can contain](https://x/reference/look.md)",
      "## Guide",
      "- [Layouts](https://x/guide/layouts.md)",
      "## Libraries",
      "- [Pattern library](https://x/reference/patterns.md)",
      "## API",
      "- [API](https://x/reference/api/index.md)",
      "## Examples",
      "- [Records](https://x/examples/records.md)",
    ],
  );
  assert.throws(
    () => llmsTxt(sidebar, pages.slice(1), { url: String }),
    /guide\/layouts\.md, which has no plain-text copy/,
  );
});

// every page of the docs, but the home page, which is all showcase (the API pages are generated by the docs build)
const DOCS = fileURLToPath(new URL("../docs/", import.meta.url));
const pages = ["guide", "reference", "examples"].flatMap((d) =>
  readdirSync(join(DOCS, d))
    .filter((f) => f.endsWith(".md"))
    .map((f) => `${d}/${f}`),
);

test("every page of the docs converts", async () => {
  for (const page of pages) {
    const md = await plainPage(DOCS, page, { drawing });
    assert.deepEqual(markupIn(md), [], page);
    assert.match(md, /^# /, page);
  }
  // the Layouts page's examples, live on the site, are given as their code and drawings
  assert.match(
    readFileSync(join(DOCS, "guide/layouts.md"), "utf8"),
    /v-html="ex\.split\.code"/,
  );
  const layouts = await plainPage(DOCS, "guide/layouts.md", { drawing });
  assert.ok(layouts.includes("```js\nsplit('y', [\n  [.3, fill('primary')],"));
  assert.ok(layouts.includes("![join: 'mitre'](/art/"));
});
