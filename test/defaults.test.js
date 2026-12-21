import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DEFAULTS } from "../src/defaults.js";
import {
  PATTERN_OPTIONS,
  LAYOUT_OPTIONS,
  VALUE_OPTIONS,
} from "../src/validate.js";
import { PART_KEYS } from "../src/shapes.js";
import { DEFAULT_RULES } from "../src/unstable.js";
import { createGenerator } from "../src/index.js";

// the table's keys that aren't node kinds
const NOT_NODES = ["part", "look", "palette", "rules"];

test("every node default names a node kind and an option the validator accepts", () => {
  const options = { ...PATTERN_OPTIONS, ...LAYOUT_OPTIONS, ...VALUE_OPTIONS };
  for (const [kind, defaults] of Object.entries(DEFAULTS)) {
    if (NOT_NODES.includes(kind)) continue;
    assert.ok(Object.hasOwn(options, kind), `"${kind}" is not a node kind`);
    for (const option of Object.keys(defaults))
      assert.ok(
        options[kind].includes(option),
        `${kind} has no option "${option}"`,
      );
  }
  for (const option of Object.keys(DEFAULTS.part))
    assert.ok(PART_KEYS.includes(option), `a part has no option "${option}"`);
});

test("the look's defaults name keys a look accepts, and give the same as leaving them out", () => {
  const look = {
    palette: {
      colours: {
        paper: "#f4efe6",
        ink: "#1a1a1a",
        red: "#c8402c",
        blue: "#2b4c7e",
        gold: "#d8a23a",
        green: "#4f7a5a",
      },
    },
    layouts: { card: { type: "fill", slot: "primary" } },
    sizes: { card: [100, 100] },
  };
  const given = createGenerator({
    ...look,
    ...DEFAULTS.look,
    palette: { ...look.palette, ...DEFAULTS.palette },
    rules: { ...DEFAULTS.rules },
  });
  const left = createGenerator(look);
  const designs = (gen) =>
    gen
      .compose(["a", "b", "c", "d", "e", "f"].map((id) => ({ id })))
      .collection.map((item) => item.design);
  assert.deepEqual(designs(given), designs(left));
  assert.equal(DEFAULTS.rules, DEFAULT_RULES);
});

// The drawing code doesn't write a default the table holds. The scan looks for a literal (a number, string, non-empty list or
// object, true or false) given as the default of an option the table names, in the forms the code uses: v/num/sizeOf/opt/pair
// ("option", literal), x.option ?? literal, x.option || literal, … ? x.option : literal (a ternary's fallback), and
// option = literal (a destructuring default). It misses a default kept in a variable or a constant of another name, one
// written in another form (e.g. `x.rule ? … : 0`), and it can't tell kinds apart: an option name in the table is checked
// for every kind.
test("no default the table holds is written in the drawing code", () => {
  const names = new Set(
    Object.values(DEFAULTS).flatMap((defaults) => Object.keys(defaults)),
  );
  // an empty list or object is a fallback for something missing, not a default the table could hold
  const literal = String.raw`(?:-?\d|"|'|\[(?!\s*\])|\{(?!\s*\})|true\b|false\b)`;
  const dir = new URL("../src/", import.meta.url);
  const found = [];
  for (const file of readdirSync(dir)) {
    // fonts.js: a loaded font's own layout options, which a text node always gives
    if (!file.endsWith(".js") || ["defaults.js", "fonts.js"].includes(file))
      continue;
    const lines = readFileSync(new URL(file, dir), "utf8").split("\n");
    for (const name of names) {
      const forms = [
        String.raw`\b(?:v|num|sizeOf|opt|pair)\(\s*"${name}",\s*${literal}`,
        String.raw`\.${name}\s*(?:\?\?|\|\|)\s*${literal}`,
        String.raw`\?[^:]*\.${name}\s*:\s*${literal}`,
        String.raw`[{,(]\s*${name}\s*=\s*${literal}`,
      ].map((f) => new RegExp(f));
      lines.forEach((line, i) => {
        if (/^\s*(\/\/|\*)/.test(line)) return;
        if (forms.some((f) => f.test(line)))
          found.push(`src/${file}:${i + 1}: ${line.trim()}`);
      });
    }
  }
  assert.deepEqual(found, []);
});
