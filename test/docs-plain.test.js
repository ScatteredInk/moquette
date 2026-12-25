import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  isHome,
  llmsTxt,
  markupIn,
  plainPage,
} from "../docs/.vitepress/plain.js";

// The docs' plain-text copies: each page's markdown with its Vue parts replaced by what they show. The build writes
// them (docs/.vitepress/config.mjs, buildEnd) and fails on a page it can't convert; these tests convert the pages too.
// The docs' data loaders run for their data only: their drawings aren't written to docs/public/art.
process.env.DOCS_ART = "none";
const drawing = (svg) => `art/${svg.length}.svg`;

/** a docs folder with one page, at `page`, and its data loader beside it */
function site(source, data = {}, page = "page.md") {
  const dir = mkdtempSync(join(tmpdir(), "moquette-plain-"));
  const file = join(dir, page);
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, source);
  writeFileSync(
    join(file, "../page.data.js"),
    `export default { load: () => (${JSON.stringify(data)}) };`,
  );
  return dir;
}
const convert = (source, data, page = "page.md", options = {}) =>
  plainPage(site(source, data, page), page, { drawing, ...options });
const SCRIPT =
  "<script setup>\nimport { data } from './page.data.js'\n</script>\n\n";
const CODE =
  '<div class="language-js vp-adaptive-theme"><span class="lang">js</span><pre class="shiki vp-code"><code><span class="line"><span>fill(</span><span>&#39;primary&#39;</span><span>)</span></span>\n<span class="line"><span>a &lt; b &amp;&amp; c</span></span></code></pre></div>';

test("markupIn finds markup outside code", () => {
  assert.deepEqual(markupIn("text\n\n```html\n<div>{{ x }}</div>\n```\n"), []);
  assert.deepEqual(markupIn("`<defs>` and `{{` and Value\\<T\\>"), []);
  assert.deepEqual(markupIn('<div class="x">'), ['<div class="x">']);
  assert.deepEqual(markupIn("a {{ b }}"), ["{{"]);
  assert.deepEqual(markupIn("</figure>"), ["</figure>"]);
  // VitePress's includes, snippets, containers and table of contents
  assert.deepEqual(markupIn("<!--@include: ./part.md-->"), ["<!--"]);
  assert.deepEqual(markupIn("<<< @/snippets/x.js"), ["<<<"]);
  assert.deepEqual(markupIn("::: tip\nbody\n:::"), [":::", ":::"]);
  assert.deepEqual(markupIn("[[toc]]"), ["[[toc]]"]);
  // a link from the site's root that wasn't made relative
  assert.deepEqual(markupIn('[a](/guide/x "t")'), ["](/"]);
  assert.deepEqual(markupIn("[r]: /guide/x"), ["[r]: /"]);
  // a backtick in one paragraph doesn't pair with one in the next
  assert.deepEqual(markupIn("a \\` b\n\ntext <span>x</span> more ` end"), [
    "<span>",
    "</span>",
  ]);
});

test("a highlighted code block becomes a fenced block of its code", async () => {
  assert.equal(
    await convert(`${SCRIPT}# Page\n\n<div v-html="data.code"></div>\n`, {
      code: CODE,
    }),
    "# Page\n\n```js\nfill('primary')\na < b && c\n```\n",
  );
});

test("a figure of an entry with a design gives its drawings, named by part, and the design", async () => {
  const md = await convert(
    `${SCRIPT}<div class="set">\n  <figure v-for="r in data.items" :key="r.title" :aria-label="r.title"><div v-html="r.sleeve"></div><div v-html="r.disc"></div></figure>\n</div>\n`,
    {
      items: [
        {
          title: "One",
          design: { base: "red", seed: 1 },
          sleeve: '<img src="/art/1.svg" alt="">',
          disc: '<img src="/art/2.svg" alt="">',
        },
      ],
    },
    "examples/page.md",
    { base: "/" },
  );
  assert.equal(
    md,
    '![One — sleeve](../art/1.svg)\n\n![One — disc](../art/2.svg)\n\nThe design of One:\n\n```json\n{"base":"red","seed":1}\n```\n',
  );
});

test("captions, details, tables, inline drawings, headings and -vue code blocks", async () => {
  const md = await convert(
    `${SCRIPT}<figure><div v-html="data.svg"></div><figcaption>join: 'butt'</figcaption></figure>\n\n<details class="excerpt"><summary>the layout in a.json</summary><div v-html="data.code"></div></details>\n\n<table>\n<tr><th>i</th><th>base</th></tr>\n<tr v-for="(b, i) in data.bases" :key="i"><td>{{ i }}</td><td><code>{{ b }}</code></td></tr>\n</table>\n\n<div><h3>tiles<span v-if="data.open">open, shown as tiles(quarter)</span></h3></div>\n\n\`\`\`json-vue\n{{ data.n }}\n\`\`\`\n`,
    {
      svg: '<svg viewBox="0 0 1 1"></svg>',
      code: CODE,
      bases: ["kin", "shu"],
      n: 7,
      open: true,
    },
  );
  assert.equal(
    md,
    "![join: 'butt'](art/29.svg)\n\nthe layout in a.json:\n\n```js\nfill('primary')\na < b && c\n```\n\n| i | base |\n| --- | --- |\n| 0 | `kin` |\n| 1 | `shu` |\n\n### tiles\n\nopen, shown as tiles(quarter)\n\n```json\n7\n```\n",
  );
});

test("links to other pages point to their copies, relative to the page", async () => {
  assert.equal(
    await convert(
      "See [Strips](/guide/patterns#strips), [CLI](../guide/cli.html), [API](/reference/api/), [x](./x.md), [llms.txt](/llms.txt), [y](https://example.com/y) and `[a](/b)`.\n",
      {},
      "reference/page.md",
    ),
    "See [Strips](../guide/patterns.md#strips), [CLI](../guide/cli.md), [API](api/index.md), [x](x.md), [llms.txt](../llms.txt), [y](https://example.com/y) and `[a](/b)`.\n",
  );
});

test("a copy under next/ begins with the notice", async () => {
  assert.equal(
    await convert("# Page\n", {}, "page.md", { notice: "> Unreleased." }),
    "> Unreleased.\n\n# Page\n",
  );
});

test("a part that can't be converted fails the page", async () => {
  const fails = (source, error) =>
    assert.rejects(convert(source, { n: 3, s: "text", o: { a: 1 } }), error);
  await fails(
    `${SCRIPT}<div v-html="data.missing.code"></div>\n`,
    /page\.md:5: can't evaluate data\.missing\.code/,
  );
  await fails(`${SCRIPT}<Badge text="new" />\n`, /can't convert <badge>/);
  await fails(
    `${SCRIPT}<div><button>Next</button></div>\n`,
    /can't convert <button>/,
  );
  await fails(
    "Some <span>inline</span> HTML.\n",
    /markup left in the plain text: <span>/,
  );
  // a value that is missing, or isn't text
  await fails(
    `${SCRIPT}<p>Count: {{ data.gone }}</p>\n`,
    /\{\{ data\.gone \}\} is undefined/,
  );
  await fails(
    `${SCRIPT}\`\`\`json-vue\n{{ data.gone }}\n\`\`\`\n`,
    /is undefined/,
  );
  await fails(
    `${SCRIPT}<p>{{ data.o }}</p>\n`,
    /\{\{ data\.o \}\} is not text/,
  );
  await fails(
    `${SCRIPT}<div><figure v-for="r in data.gone"></figure></div>\n`,
    /v-for="r in data\.gone" iterates undefined/,
  );
  // directives other than v-if, v-else, v-for and v-html
  await fails(
    `${SCRIPT}<div><p v-if="data.n > 5">big</p><p v-else-if="data.n > 1">mid</p></div>\n`,
    /can't convert v-else-if on <p>/,
  );
  await fails(`${SCRIPT}<p v-text="data.s"></p>\n`, /can't convert v-text/);
  await fails(
    `${SCRIPT}<p v-show="false">hidden</p>\n`,
    /can't convert v-show/,
  );
  // VitePress's markdown extensions, and markdown inside an HTML block
  await fails("<!--@include: ./part.md-->\n", /markup left/);
  await fails("<<< @/snippets/x.js\n", /markup left in the plain text: <<</);
  await fails("::: tip\nbody\n:::\n", /markup left in the plain text: :::/);
  await fails("[[toc]]\n", /markup left/);
  await fails('[a](/guide/x "t")\n', /markup left in the plain text: \]\(\//);
  await fails(
    '<div class="note">\n\nSee [link](/guide/x).\n\n</div>\n',
    /markup left/,
  );
});

test("only a page whose frontmatter says so is a home page", () => {
  assert.equal(isHome("---\nlayout: home\n---\n\n# Home\n"), true);
  assert.equal(isHome("---\ntitle: T\n---\n\nlayout: home\n"), false);
  assert.equal(isHome("layout: home\n"), false);
});

test("llms.txt lists the look's reference first, then the guide, the libraries, the API and the examples", () => {
  const sidebar = [
    { text: "Guide", items: [{ text: "Layouts", link: "/guide/layouts" }] },
    {
      text: "Reference",
      items: [
        { text: "API", link: "/reference/api/", items: [] },
        { text: "Pattern library", link: "/reference/patterns" },
        { text: "Looks", link: "/reference/looks" },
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
    "reference/looks.md",
    "examples/records.md",
  ];
  const txt = llmsTxt(sidebar, pages, { url: (p) => `https://x/${p}` });
  assert.deepEqual(
    txt.split("\n").filter((l) => /^(##|-) /.test(l)),
    [
      "## Reference",
      "- [Looks](https://x/reference/looks.md)",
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

// each is converted once, before the tests, as one drawn from many examples takes longer than a test may: page → what gives
// its text, or throws what stopped it
const converted = new Map();
for (const page of pages)
  try {
    const md = await plainPage(DOCS, page, { drawing, base: "/moquette/" });
    converted.set(page, () => md);
  } catch (e) {
    converted.set(page, () => {
      throw e;
    });
  }

for (const page of pages)
  test(`every page of the docs converts: ${page}`, () => {
    const md = converted.get(page)();
    assert.deepEqual(markupIn(md), [], page);
    assert.match(md, /^# /, page);
  });

test("the Layouts page's examples, live on the site, are given as their code and drawings", async () => {
  assert.match(
    readFileSync(join(DOCS, "guide/layouts.md"), "utf8"),
    /v-html="ex\.split\.code"/,
  );
  const layouts = await plainPage(DOCS, "guide/layouts.md", { drawing });
  assert.ok(layouts.includes("```js\nsplit('y', [\n  [.3, fill('primary')],"));
  assert.ok(layouts.includes("![join: 'mitre'](../art/"));
  assert.ok(layouts.includes("[strip rules](patterns.md#strips)"));
});
