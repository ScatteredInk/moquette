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
const NOT_NODES = ["node", "layout", "part", "look", "palette", "rules"];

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
  // the ink a design draws with: text whose dark and light colour are both ink
  const ink = (gen) =>
    gen.textColour(designs(gen)[0], {
      on: "base",
      colour: "ink",
      light: "ink",
    });
  assert.equal(ink(given), ink(left));
  assert.equal(DEFAULTS.rules, DEFAULT_RULES);
});

// The drawing code reads its defaults from the table. The scan looks, in every source file, for a literal (a number,
// string, list, object, true or false) given as the default of v, num, sizeOf, opt or pair, the helpers that read a
// node's option with a default, whatever the option's name and over line breaks: so a new option's default written
// inline fails it. It doesn't see a default written in another form (`node.x ?? 0`, `node.x || "ink"`, a destructuring
// or parameter default), nor one held in a variable or a constant of another name.
test("no option's default is written inline in the drawing code", () => {
  const literal = String.raw`(?:-?\d|"|'|\[|\{|true\b|false\b|null\b)`;
  const form = new RegExp(
    String.raw`\b(?:v|num|sizeOf|opt|pair)\(\s*"[^"]*",\s*${literal}`,
    "g",
  );
  const dir = new URL("../src/", import.meta.url);
  const found = [];
  for (const file of readdirSync(dir)) {
    if (!file.endsWith(".js") || file === "defaults.js") continue;
    const source = readFileSync(new URL(file, dir), "utf8");
    for (const m of source.matchAll(form))
      found.push(
        `src/${file}:${source.slice(0, m.index).split("\n").length}: ${m[0]}`,
      );
  }
  assert.deepEqual(found, []);
});
