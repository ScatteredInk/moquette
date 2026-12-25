// docs/reference/looks.md is written by scripts/looks-reference.mjs from the JSDoc typedefs. These tests hold the typedefs
// to the tables the code checks looks and items with, both ways; hold the committed page to the script's output; check the
// defaults on the page and on the API pages, and the page's links; and check the claims of "Limitations" that
// the code refuses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, mkdtempSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as moquette from "../src/index.js";
import {
  PATTERN_OPTIONS,
  PATTERN_REQUIRED,
  LAYOUT_OPTIONS,
  LAYOUT_REQUIRED,
  VALUE_OPTIONS,
  VALUE_REQUIRED,
  CHOICES,
  PLAIN,
  VALUE_ALIASES,
} from "../src/validate.js";
import { CONFIG_KEYS } from "../src/generator.js";
import { ITEM_KEYS } from "../src/collection.js";
import { PART_KEYS } from "../src/shapes.js";
import { COUNTS } from "../src/values.js";
import { ROLE_KEYS } from "../src/roles.js";
import {
  typedefs,
  nodeHeading,
  nodeTypedef,
  COMMON,
  ALIASES,
  written,
  constructors,
  SHAPE_COMMANDS,
} from "../scripts/looks-reference.mjs";
import { DEFAULTS } from "../src/defaults.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const node = !(globalThis.Bun || globalThis.Deno);
const defs = node ? typedefs() : {};
const page = readFileSync(join(root, "docs", "reference", "looks.md"), "utf8");
const sorted = (xs) => [...xs].sort();
const BRITISH = { color: "colour", ruleColor: "ruleColour" };

/** a node typedef against its validator tables: its keys, which are required, and its choices */
function checkNode(kind, options, required, discriminator, common) {
  const typedef = nodeTypedef(kind, options === LAYOUT_OPTIONS),
    def = defs[typedef];
  assert.ok(def, `src/types.js has no ${typedef}`);
  assert.ok(def.doc, `${typedef} has no description`);
  const props = Object.fromEntries(def.props.map((p) => [p.name, p]));
  assert.deepEqual(
    props[discriminator]?.literals,
    [kind],
    `${typedef}.${discriminator} is '${kind}'`,
  );
  const own = def.props
    .map((p) => p.name)
    .filter(
      (n) => n !== discriminator && !common.includes(n) && !ALIASES.includes(n),
    );
  assert.deepEqual(
    sorted(own),
    sorted(options[kind]),
    `${typedef}'s keys are ${kind}'s options`,
  );
  for (const c of common) assert.ok(props[c]?.optional, `${typedef} has ${c}`);
  for (const [american, british] of Object.entries(BRITISH))
    assert.equal(
      !!props[american],
      !!props[british],
      `${typedef} has ${american} when it has ${british}`,
    );
  assert.deepEqual(
    sorted(own.filter((n) => !props[n].optional)),
    sorted(required[kind] || []),
    `${typedef}'s required keys are ${kind}'s`,
  );
  for (const name of own) {
    const p = props[name],
      key = `${kind}.${name}`;
    assert.ok(p.doc, `${typedef}.${name} has no description`);
    if (PLAIN[kind]?.includes(name))
      assert.ok(
        !p.valueNode,
        `${key} can't be a value node, so its type isn't Value<…>`,
      );
    const literals = p.literals.filter((l) => typeof l !== "boolean");
    if (CHOICES[key])
      assert.deepEqual(
        sorted(literals.map(String)),
        sorted(
          [...CHOICES[key], ...Object.keys(VALUE_ALIASES[key] || {})].map(
            String,
          ),
        ),
        `${typedef}.${name}'s choices are ${key}'s`,
      );
    else if (name === "by")
      assert.deepEqual(sorted(literals), sorted(Object.keys(COUNTS)));
    else
      assert.ok(
        new Set(literals).size < 2,
        `${typedef}.${name} lists choices the validator doesn't check`,
      );
  }
}

test("every kind of pattern node has a typedef with its options", {
  skip: !node,
}, () => {
  for (const kind of Object.keys(PATTERN_OPTIONS))
    checkNode(
      kind,
      PATTERN_OPTIONS,
      PATTERN_REQUIRED,
      "type",
      // a perturb takes no key: its child has one
      kind === "perturb"
        ? COMMON.pattern.filter((k) => k !== "key")
        : COMMON.pattern,
    );
});

test("every kind of layout node has a typedef with its options", {
  skip: !node,
}, () => {
  for (const kind of Object.keys(LAYOUT_OPTIONS))
    checkNode(
      kind,
      LAYOUT_OPTIONS,
      LAYOUT_REQUIRED,
      "type",
      // a perturb takes none of them: its fill does
      kind === "perturb"
        ? []
        : kind === "anchor"
          ? COMMON.layout.filter((k) => k !== "opacity")
          : COMMON.layout,
    );
});

test("every kind of value has a typedef with its options", {
  skip: !node,
}, () => {
  for (const kind of Object.keys(VALUE_OPTIONS))
    checkNode(kind, VALUE_OPTIONS, VALUE_REQUIRED, "value", []);
});

test("every choice the validator checks belongs to a node typedef", {
  skip: !node,
}, () => {
  for (const key of Object.keys(CHOICES)) {
    const [kind, name] = key.split(".");
    assert.ok(
      defs[nodeTypedef(kind)]?.props.some((p) => p.name === name),
      `no typedef has ${key}`,
    );
  }
});

/** a typedef's keys equal a list the code checks, and each has a description */
function sameKeys(name, keys, required) {
  const def = defs[name];
  assert.deepEqual(
    sorted(def.props.map((p) => p.name)),
    sorted(keys),
    `${name}'s keys`,
  );
  for (const p of def.props)
    assert.ok(p.doc, `${name}.${p.name} has no description`);
  if (required)
    assert.deepEqual(
      def.props.filter((p) => !p.optional).map((p) => p.name),
      required,
      `${name}'s required keys`,
    );
}

test("the look's, an item's, a role's and a built shape part's typedefs have the keys the code accepts", {
  skip: !node,
}, () => {
  sameKeys("GeneratorConfig", CONFIG_KEYS, ["layouts"]);
  sameKeys("Item", ITEM_KEYS, ["id"]);
  sameKeys("ChosenRole", ROLE_KEYS, []);
  sameKeys("ShapePart", PART_KEYS, ["shape"]);
  assert.throws(
    () => moquette.createGenerator({}),
    /needs at least one layout/,
  );
  assert.throws(() => moquette.checkCollection([{ text: {} }]), /id/);
});

test("docs/reference/looks.md is up to date with the source", {
  skip: !node,
}, () => {
  const out = join(mkdtempSync(join(tmpdir(), "looks-")), "looks.md");
  const r = spawnSync(
    process.execPath,
    [join(root, "scripts", "looks-reference.mjs"), out],
    { encoding: "utf8" },
  );
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(
    page,
    readFileSync(out, "utf8"),
    "docs/reference/looks.md is stale: run npm run reference",
  );
});

/** the cells of a table row on the page whose first cell is `name`, in a part of the page */
const row = (part, name) =>
  part
    .split("\n")
    .find((l) => l.startsWith(`| \`${name}\` | `))
    ?.slice(2, -2)
    .split(" | ");

test("the page has every key of a look, every kind of node and value, and every constructor", {
  skip: !node,
}, async () => {
  const look = page.split("\n## The look\n")[1].split("\n## ")[0];
  for (const key of CONFIG_KEYS) assert.ok(row(look, key), key);
  for (const kind of [
    ...Object.keys(PATTERN_OPTIONS),
    ...Object.keys(LAYOUT_OPTIONS),
    ...Object.keys(VALUE_OPTIONS),
  ])
    assert.ok(page.includes(`### \`${kind}\`\n`), kind);
  for (const kind of Object.keys(LAYOUT_OPTIONS))
    assert.ok(page.includes(`${nodeHeading(kind, true)}\n`), kind);
  // every function of the modules that make nodes and values, linked from its node
  const made = Object.values(await constructors()).flat();
  for (const f of ["shape", "row", "cycleBy", "lookup", "box"])
    assert.ok(made.includes(f), f);
  for (const mod of ["patterns.js", "layouts.js", "values.js"]) {
    const m = await import(`../src/${mod}`);
    for (const [name, value] of Object.entries(moquette))
      if (typeof value === "function" && m[name] === value)
        assert.ok(
          page.includes(`[\`${name}()\`](api/functions/${name}.html)`),
          `the page doesn't link ${name}()`,
        );
  }
});

// the table's groups that aren't kinds of node: their typedef and their section of the page
const GROUPS = {
  node: ["NodeOptions", "## Pattern nodes"],
  layout: ["LayoutOptions", "## Layout nodes"],
  part: ["ShapePart", "### `userShapes`"],
  look: ["GeneratorConfig", "## The look"],
};
/** a group's or a node kind's typedef and section */
const homeOf = (kind) =>
  GROUPS[kind] ??
  (PATTERN_OPTIONS[kind] || LAYOUT_OPTIONS[kind]
    ? [nodeTypedef(kind), `### \`${kind}\``]
    : assert.fail(`DEFAULTS has ${kind}, which is no kind of node or group`));

test("the page gives every default in the table the drawing code reads, and the JSDoc doesn't say it again", {
  skip: !node,
}, () => {
  for (const [kind, options] of Object.entries(DEFAULTS)) {
    const [typedef, heading] = homeOf(kind);
    const section = page.split(`\n${heading}\n`)[1]?.split(/\n#{2,3} /)[0];
    assert.ok(section, `the page has no section ${heading}`);
    for (const [name, value] of Object.entries(options)) {
      const prop = defs[typedef].props.find((p) => p.name === name);
      assert.ok(prop, `DEFAULTS has ${kind}.${name}, which ${typedef} lacks`);
      assert.ok(
        !prop.doc.includes("(default"),
        `${typedef}.${name} states its default; the table holds it`,
      );
      assert.equal(
        row(section, name)?.[2],
        `\`${written(value)}\``,
        `the page doesn't give ${kind}.${name}'s default, ${written(value)}`,
      );
    }
  }
  assert.equal(written(0.5), ".5");
  assert.equal(written([0.5, 0.5]), "[.5, .5]");
  assert.equal(written({ 0: 3 }), "{ 0: 3 }");
  assert.equal(written("ink"), "'ink'");
});

test("the palette's typedefs have the keys the code reads", {
  skip: !node,
}, () => {
  // the code reads colours (or colors), and ignores other keys
  assert.deepEqual(
    defs.PaletteColours.props.map((p) => p.name),
    ["colours"],
  );
  for (const p of defs.PaletteColours.props)
    assert.ok(p.doc, `palette's ${p.name} has no description`);
});

test("the API reference gives every default in the table, for the types it documents", {
  skip: !node,
}, () => {
  const out = join(mkdtempSync(join(tmpdir(), "api-")), "api");
  const r = spawnSync(
    process.execPath,
    [
      join(root, "node_modules", "typedoc", "bin", "typedoc"),
      "--out",
      out,
      "--logLevel",
      "Error",
    ],
    { cwd: root, encoding: "utf8" },
  );
  assert.equal(r.status, 0, r.stdout + r.stderr);
  for (const [kind, options] of Object.entries(DEFAULTS)) {
    const file = join(out, "interfaces", `${homeOf(kind)[0]}.md`);
    // ShapePart has no page: the package doesn't export it
    if (homeOf(kind)[0] === "ShapePart") continue;
    assert.ok(
      existsSync(file),
      `the API reference has no page for ${homeOf(kind)[0]}`,
    );
    const text = readFileSync(file, "utf8");
    assert.match(text, /\| Default value \|/, `${file} has no Default column`);
    for (const [name, value] of Object.entries(options)) {
      const line = text
        .split("\n")
        .find((l) => l.includes(`<a id="property-${name.toLowerCase()}"></a>`));
      assert.ok(
        line?.includes(`| \`${written(value)}\` |`),
        `the API page for ${homeOf(kind)[0]} doesn't give ${name}'s default, ${written(value)}`,
      );
    }
  }
});

test("the shape library gives the same path commands as Looks", () => {
  const shapes = readFileSync(
    join(root, "docs", "reference", "shapes.md"),
    "utf8",
  );
  assert.ok(
    shapes.includes(SHAPE_COMMANDS),
    "docs/reference/shapes.md lacks the table of path commands",
  );
  assert.ok(page.includes(SHAPE_COMMANDS));
});

test("every node that holds a region says what its region holds", () => {
  const holds = (table, kind) =>
    table[kind].filter((o) => ["child", "children", "parts"].includes(o));
  for (const [table, words] of [
    [
      PATTERN_OPTIONS,
      "pattern node, layout node, lookup, byVariant, byChoice or byContrast",
    ],
    [LAYOUT_OPTIONS, "layout node, lookup, byVariant, byChoice or byContrast"],
  ])
    for (const kind of Object.keys(table)) {
      const inLayout = table === LAYOUT_OPTIONS;
      const section = page
        .split(`\n${nodeHeading(kind, inLayout)}\n`)[1]
        .split(/\n#{2,3} /)[0];
      // a perturb in a layout stands round a fill
      const held =
        inLayout && kind === "perturb"
          ? words.replace("layout node", "fill, perturb")
          : words;
      for (const option of holds(table, kind)) {
        const cells = row(section, option);
        assert.ok(cells, `${kind} has no row for ${option}`);
        assert.ok(
          cells[1].includes(held) || cells[3].includes(held),
          `${kind}.${option} doesn't say it holds a ${held}`,
        );
      }
      if (table === PATTERN_OPTIONS && holds(table, kind).length)
        assert.ok(
          section.includes("(../guide/patterns.html#regions)"),
          `${kind} doesn't link Regions`,
        );
    }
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

const calls = new Set(
  Object.entries(moquette)
    .filter(([, v]) => typeof v === "function")
    .map(([k]) => k),
);

test("the page's links lead to pages and headings of the site", () => {
  const dir = new URL("../docs/reference/", import.meta.url);
  for (const [, href, hash] of page.matchAll(/\]\(([^)#]*)(?:#([^)]*))?\)/g)) {
    if (/^[a-z]+:/.test(href)) continue;
    // a link within the page
    const file = href
      ? new URL(href.replace(/\.html$/, ".md"), dir)
      : new URL("looks.md", dir);
    if (href)
      assert.match(href, /\.html$/, `${href} isn't a relative .html link`);
    // the API reference is generated by typedoc when the site is built: a constructor's page, for one the package exports
    if (href.startsWith("api/")) {
      const f = href.match(/^api\/functions\/(\w+)\.html$/)?.[1];
      assert.ok(calls.has(f), `${href} is no exported call`);
      continue;
    }
    assert.ok(existsSync(file), `${href} leads to no page`);
    if (hash)
      assert.ok(
        headingIds(file).has(decodeURIComponent(hash)),
        `${href}#${hash} leads to no heading`,
      );
  }
});

// "Limitations": the claims the code refuses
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
const layouts = { l: { type: "fill", slot: "p" } };
const look = (x) => () => moquette.createGenerator({ palette, layouts, ...x });

test("a look can't ask for what the page lists under Limitations", () => {
  // the page lists them
  const cant = page.split("## Limitations\n")[1]?.split("\n## ")[0];
  assert.ok(cant, 'the page has no section "Limitations"');
  for (const entry of ["- Gradients.", "- Alpha in colours"])
    assert.ok(cant.includes(entry), `"Limitations" lacks ${entry}`);
  // gradients, blend modes, shadows and blur: no node has such an option or kind
  for (const table of [PATTERN_OPTIONS, LAYOUT_OPTIONS])
    for (const [kind, options] of Object.entries(table))
      for (const word of ["gradient", "blend", "shadow", "blur", "filter"]) {
        assert.ok(!options.includes(word), `${kind} has ${word}`);
        assert.ok(!Object.hasOwn(table, word), `a node is a ${word}`);
      }
  // colours are #rrggbb, without alpha
  assert.throws(
    look({ palette: { colours: { ...palette.colours, a: "#11111180" } } }),
    /hex colour/,
  );
  // nodes name colour slots, not hex values
  assert.throws(
    look({ layouts: { l: { type: "solid", colour: "#ff0000" } } }),
    /not a colour slot/,
  );
  // shapes take M, L, A, C, Q and Z only, so no elliptical arc or relative command
  assert.throws(
    look({
      userShapes: { s: [["M", 0, 0], ["A", 0.5, 0.3, 0, 0, 1, 0.5, 0], ["Z"]] },
    }),
    /\['M',x,y\], \['L',x,y\], \['A',r,large,sweep,x,y\], \['C',x1,y1,x2,y2,x,y\], \['Q',x1,y1,x,y\] and \['Z'\]/,
  );
  // only line takes dash
  assert.throws(
    look({ patterns: { p: { type: "shape", kind: "circle", dash: [1, 1] } } }),
    /no option "dash"/,
  );
  // text at 0, 90 and 270 degrees only, without stroke or weight, and not in a pattern
  for (const [option, value, message] of [
    ["rotate", 45, /not a choice for text's rotate/],
    ["stroke", "a", /no option "stroke"/],
    ["weight", 700, /no option "weight"/],
  ])
    assert.throws(
      look({ layouts: { l: { type: "text", field: "t", [option]: value } } }),
      message,
    );
  assert.throws(
    look({
      patterns: {
        p: { type: "layers", children: [{ type: "text", field: "t" }] },
      },
    }),
    /can't be drawn inside a pattern/,
  );
  // an item has no look of its own
  assert.throws(
    () => moquette.checkCollection([{ id: "x", layouts: {} }]),
    /an item has/,
  );
});
