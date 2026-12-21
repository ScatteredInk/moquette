// docs/reference/look.md lists everything a look can contain. These tests take each list from the code (the keys
// createGenerator and checkCollection accept, the kinds of node they name when refusing one, and the package's exports)
// and fail when the page lacks an entry, or an entry has no link.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import * as moquette from "../src/index.js";

const { createGenerator, checkCollection } = moquette;
const page = readFileSync(
  new URL("../docs/reference/look.md", import.meta.url),
  "utf8",
);

/** the lines of the page's section with this heading */
function section(heading) {
  const lines = page.split("\n"),
    start = lines.indexOf(`## ${heading}`);
  assert.notEqual(start, -1, `the page has no section "${heading}"`);
  const end = lines.findIndex((l, i) => i > start && l.startsWith("## "));
  return lines.slice(start + 1, end === -1 ? undefined : end);
}

/** the list in an error's message after `before`, e.g. "use one of a, b, c" */
function listIn(f, before) {
  try {
    f();
  } catch (e) {
    const m = e.message.match(new RegExp(`${before} (.+)$`));
    assert.ok(m, `no list in "${e.message}"`);
    return m[1].split(", ");
  }
  assert.fail("expected an error");
}

/** the section's entry for a name, "- `name`: …" */
function entry(heading, name) {
  const found = section(heading).find((l) => l.startsWith(`- \`${name}\`:`));
  assert.ok(found, `"${heading}" has no entry for ${name}`);
  return found;
}

/** every name is written in backticks in the text */
function namesEach(text, names, where) {
  for (const name of names)
    assert.ok(text.includes(`\`${name}\``), `${where} doesn't name ${name}`);
}

/** every name has an entry in the section, "- `name`: …", that links to a page */
function listsEach(heading, names) {
  for (const name of names)
    assert.match(
      entry(heading, name),
      /\]\([^)]+\)/,
      `the entry for ${name} has no link`,
    );
}

const palette = {
  colours: {
    a: "#111111",
    b: "#333333",
    c: "#555555",
    d: "#777777",
    e: "#999999",
    f: "#bbbbbb",
  },
};
const unknown = { type: "unknown" };
const layouts = { l: { type: "fill", slot: "primary" } };
const patternKinds = () =>
  listIn(
    () => createGenerator({ palette, layouts, patterns: { p: unknown } }),
    "use one of",
  );
const layoutKinds = () =>
  listIn(
    () => createGenerator({ palette, layouts: { l: unknown } }),
    "use one of",
  );
/** the options a node of this kind takes, from the error for an unknown one */
const optionsOf = (node) =>
  listIn(() => createGenerator({ palette, ...node }), "its options are");
/** a pattern made of one repeat with this option, to read the choices it refuses */
const repeatWith = (option) => ({
  layouts,
  patterns: {
    p: {
      type: "repeat",
      [option]: "unknown",
      child: { type: "ground", colour: "a" },
    },
  },
});

test("the page lists every key a look can have", () => {
  const keys = listIn(() => createGenerator({ unknown: 1 }), "a look has");
  assert.ok(keys.includes("layouts"));
  listsEach("The look", keys);
});

test("the page lists the colour rules", () => {
  const rules = listIn(
    () => createGenerator({ palette, layouts, rules: { unknown: 1 } }),
    "the rules are",
  );
  assert.ok(rules.includes("rhythm"));
  namesEach(entry("The look", "rules"), rules, "the entry for rules");
});

test("the page lists every kind of pattern node", () => {
  const kinds = patternKinds();
  assert.ok(kinds.includes("ground"));
  listsEach("Pattern nodes", kinds);
});

test("the page lists every kind of layout node", () => {
  const kinds = layoutKinds();
  assert.ok(kinds.includes("split"));
  listsEach("Layout nodes", kinds);
});

test("the page lists every kind of value", () => {
  const kinds = listIn(
    () =>
      createGenerator({
        palette,
        layouts: { l: { type: "solid", colour: { value: "unknown" } } },
      }),
    "use one of",
  );
  assert.ok(kinds.includes("lookup"));
  listsEach("Values", kinds);
});

test("the page lists what cycle counts by, and repeat's lattices and groups", () => {
  const counters = listIn(
    () =>
      createGenerator({
        palette,
        layouts,
        patterns: {
          p: {
            type: "ground",
            colour: { value: "cycle", by: "unknown", values: ["a"] },
          },
        },
      }),
    "use one of",
  );
  assert.ok(counters.includes("checker"));
  namesEach(entry("Values", "cycle"), counters, "the entry for cycle");
  const repeat = entry("Pattern nodes", "repeat");
  for (const option of ["lattice", "group"]) {
    const choices = listIn(
      () => createGenerator({ palette, ...repeatWith(option) }),
      "use one of",
    );
    assert.ok(choices.length > 1);
    namesEach(repeat, choices, "the entry for repeat");
  }
});

test("the page names every node that holds a region", () => {
  const lines = section("What a region can hold").join("\n");
  for (const word of ["pattern node", "layout node", "`lookup`"])
    assert.ok(lines.includes(word), `it doesn't mention ${word}`);
  // a node holds a region when it takes a child, children, or (split) parts
  const holds = (options) =>
    options.some((o) => ["child", "children", "parts"].includes(o));
  const regions = [
    ...patternKinds().filter((kind) =>
      holds(
        optionsOf({
          layouts,
          patterns: { p: { type: kind, unknown: 1 } },
        }),
      ),
    ),
    ...layoutKinds().filter((kind) =>
      holds(optionsOf({ layouts: { l: { type: kind, unknown: 1 } } })),
    ),
  ];
  assert.ok(regions.includes("shape") && regions.includes("box"));
  namesEach(lines, regions, "What a region can hold");
});

test("the page lists every key an item can have", () => {
  const keys = listIn(
    () => checkCollection([{ id: "x", unknown: 1 }]),
    "an item has",
  );
  assert.ok(keys.includes("design"));
  listsEach("An item", keys);
});

test("the page names everything the package exports", () => {
  const exports = Object.entries(moquette);
  assert.ok(exports.some(([name]) => name === "createGenerator"));
  // a function by its call, `name(…)`; anything else by its name, `name`
  for (const [name, value] of exports)
    assert.ok(
      page.includes(typeof value === "function" ? `\`${name}(` : `\`${name}\``),
      `the page doesn't name ${name}`,
    );
});

// a heading's id, as VitePress makes it
const slug = (heading) =>
  heading
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'“”‘’<>,.?/]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/^(\d)/, "_$1")
    .toLowerCase();
/** the ids of a markdown page's headings, leaving out lines in code blocks */
function headingIds(file) {
  const ids = new Set();
  let code = false;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (line.startsWith("```")) code = !code;
    const m = !code && line.match(/^#{1,6} (.+)$/);
    if (m) ids.add(slug(m[1]));
  }
  return ids;
}

test("the page's links lead to pages and headings of the site", () => {
  const dir = new URL("../docs/reference/", import.meta.url);
  for (const [, href, hash] of page.matchAll(/\]\(([^)#]+)(?:#([^)]*))?\)/g)) {
    if (/^[a-z]+:/.test(href)) continue;
    assert.match(href, /\.html$/, `${href} isn't a relative .html link`);
    // the API reference is generated by typedoc when the site is built
    if (href.startsWith("api/")) continue;
    const file = new URL(href.replace(/\.html$/, ".md"), dir);
    assert.ok(existsSync(file), `${href} leads to no page`);
    if (hash)
      assert.ok(
        headingIds(file).has(decodeURIComponent(hash)),
        `${href}#${hash} leads to no heading`,
      );
  }
});

test("the page is plain markdown, with no script or components", () => {
  assert.doesNotMatch(page, /<script|<div|v-html|\{\{/);
});
