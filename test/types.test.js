import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
// TypeScript's own entry point, run with node: node_modules/.bin/tsc is a shell script, which Windows can't start
const tsc = join(root, "node_modules", "typescript", "bin", "tsc");
const node = !(globalThis.Bun || globalThis.Deno);
const files = (dir) =>
  readdirSync(dir).flatMap((f) =>
    statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)],
  );

// the committed declarations must match what `npm run types` would write now
test("types/ is up to date with the source", { skip: !node }, () => {
  const out = mkdtempSync(join(tmpdir(), "cc-types-"));
  const r = spawnSync(
    process.execPath,
    [join(root, "scripts", "types.mjs"), out],
    { encoding: "utf8" },
  );
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const want = files(out)
      .map((f) => relative(out, f))
      .sort(),
    have = files(join(root, "types"))
      .map((f) => relative(join(root, "types"), f))
      .sort();
  assert.deepEqual(have, want, "run npm run types");
  for (const f of want)
    assert.equal(
      readFileSync(join(root, "types", f), "utf8"),
      readFileSync(join(out, f), "utf8"),
      `types/${f} is stale: run npm run types`,
    );
});

// only what the package entries export is published, and every type the published declarations name resolves
test("the declarations publish only the package entries' exports, and are complete", {
  skip: !node,
}, () => {
  const have = readdirSync(join(root, "types")).sort();
  for (const internal of ["util.d.ts", "validate.d.ts"])
    assert.ok(!have.includes(internal), `${internal} is not published`);
  const all = have
    .map((f) => readFileSync(join(root, "types", f), "utf8"))
    .join("\n");
  for (const name of [
    "cellsOf",
    "renderLayout",
    "slotsOf",
    "colourScheme",
    "accentSlots",
    "checkConfig",
    "britishSpelling",
    "resolve",
    "shuffle",
    "pathData",
    "shapeCommands",
    "PATTERN_SHAPES",
    "deepFreeze",
    "composeSeeds",
    "itemName",
  ]) {
    assert.doesNotMatch(
      all,
      new RegExp(`export (declare )?(function|const) ${name}\\b`),
      `${name} is internal`,
    );
  }
  // without --skipLibCheck, so a declaration naming something that was removed fails; --ignoreConfig, since the files are named here
  const r = spawnSync(
    process.execPath,
    [
      tsc,
      "--ignoreConfig",
      "--noEmit",
      "--strict",
      "--module",
      "NodeNext",
      "--moduleResolution",
      "NodeNext",
      join(root, "types", "index.d.ts"),
      join(root, "types", "unstable.d.ts"),
    ],
    { encoding: "utf8" },
  );
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

// a TypeScript user of the package gets checked types
test("the declarations type-check a TypeScript consumer", {
  skip: !node,
}, () => {
  const dir = mkdtempSync(join(tmpdir(), "cc-consumer-"));
  // the import path is written with forward slashes: in a string, a Windows path's backslashes would be escapes
  writeFileSync(
    join(dir, "use.ts"),
    `
import { createGenerator, fill, border, shape, text, split, solid, edge, SHAPES, PATTERNS, DEFAULT_ROLES, star, polygon, hankin, checkCollection, parseCollection, formatCollection, type Design, type GeneratorConfig, type ColourRole, type ShapeCommands, type PatternNode, type Font, type Item, type Collection, type ComposeResult, type DesignPart, type LookChange, type LookChanges, type VersionChanges, type FixedChange, type ChangeError, type RefitResult } from '${root.replace(/\\/g, "/")}types/index.js';
const config: GeneratorConfig = { palette: { colours: { a: '#000000' } }, layouts: { edge: border({ thickness: 10, slot: 'trim' }), divider: fill('trim') } };
const gen = createGenerator(config);
const roles: Record<string, ColourRole | string> = { base: { from: [['a'], ['a']], rhythm: [0, 1] }, a: { against: { base: 1.5 } }, ink: '#000000' };
const withRoles: GeneratorConfig = { ...config, roles };
// @ts-expect-error: accents went with 0.5
const accents: GeneratorConfig = { ...config, accents: 2 };
const item: Item = { id: 'x', text: { title: 'X' }, sizes: { divider: [100, 10] }, data: { slug: 'x' } };
const result: ComposeResult = gen.compose([item], { strict: false });
const designs: Design[] = result.collection.map((i) => i.design as Design);
const added: string[] = result.added;
const svg: string = gen.draw(result.collection[0], 'divider').svg;
const once: string = gen.draw(result.collection[0], 'divider', { size: [200, 20], text: { title: null } }).svg;
const written: string = formatCollection(checkCollection(result.collection));
const read: Collection = parseCollection(written);
const keep: DesignPart[] = ['colours', 'seed'];
const choices: Design[] = gen.options(result.collection, 'x', { count: 3, roll: 1, keep, current: designs[0] });
const chosen: Collection = gen.choose(result.collection, 'y', choices[0], { at: 0 });
const listed: LookChanges = gen.changes(chosen, gen, { sizes: { divider: [[100, 10]] } });
const fixedLayouts: FixedChange = listed.fixed;
const changed: LookChange[] = listed.items;
const failed: ChangeError[] = changed.flatMap((entry) => entry.errors);
const upgraded: VersionChanges = gen.changesSince(chosen, gen);
const notCompared: string[] = upgraded.items.flatMap((entry) => entry.unsized);
// @ts-expect-error: changesSince's entries have no problems
upgraded.items[0].problems;
const applied: RefitResult = gen.refit(chosen);
const renewed: string[] = applied.renewed;
const colours: Record<string, string> = gen.colours(designs[0]);
const title: string = gen.textColour(designs[0], { on: 'base', light: 'ink' });
// @ts-expect-error: textColour needs on
gen.textColour(designs[0], {});
// @ts-expect-error: changes' sizes are lists of sizes
gen.changes(chosen, gen, { sizes: { divider: [100, 10] } });
// @ts-expect-error: a part options can keep
gen.options(result.collection, 'x', { keep: ['base'] });
// @ts-expect-error: an item is named by id
gen.compose([{ seed: 'x' }]);
// @ts-expect-error: compose takes a collection, not seeds
gen.compose(['first-post']);
// @ts-expect-error: an item has no pinned fields
const pinned: Item = { id: 'x', pinned: { base: 'a' } };
// @ts-expect-error: draw takes an item, not a design
gen.draw(designs[0], 'divider');
// @ts-expect-error: 0.1's width and height are gone: the size is options.size
gen.draw(result.collection[0], 'divider', 100, 10);
// @ts-expect-error: options are checked: there is no "colr"
shape('circle', { colr: 'a' });
// @ts-expect-error: and fixed choices are checked
text({ field: 'title', align: 'justify' });
shape('circle', { colour: 'a', strokeWidth: .1 });
// the documented American spellings
const us: GeneratorConfig = { palette: { colors: { a: '#000000' } }, sizes: { banner: [1200, 300] },
  layouts: { banner: split('x', [[.5, solid('a')], ['*', edge({ color: 'b' })]], { ruleColor: 'ink' }), edge: border({ slot: 'trim', join: 'miter' }), t: text({ field: 't', align: 'center', color: 'a' }) } };
const first: ColourRole = DEFAULT_ROLES.a, square: ShapeCommands = SHAPES.square, dots: PatternNode = PATTERNS.dots, kite: ShapeCommands = star(5, 2), hex: ShapeCommands = polygon(6);
const strand: Array<[number, number]> = hankin(6, 60);
// @ts-expect-error: star takes numbers
star('5', 2);
declare const font: Font;
const run: number = font.glyphRun('Hi').glyphs[0].id + font.glyphOutline(1).length;
export { svg, added, read, chosen, withRoles, accents, listed, renewed, colours, title, pinned, us, square, dots, kite, hex, strand, run };
`,
  );
  const r = spawnSync(
    process.execPath,
    [
      tsc,
      "--ignoreConfig",
      "--noEmit",
      "--strict",
      "--module",
      "NodeNext",
      "--moduleResolution",
      "NodeNext",
      "--skipLibCheck",
      join(dir, "use.ts"),
    ],
    { encoding: "utf8" },
  );
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test("the package entry exports the documented API; lower-level functions are in moquette/unstable; constants are frozen", async () => {
  const main = await import("../src/index.js"),
    unstable = await import("../src/unstable.js");
  for (const name of [
    "paint",
    "region",
    "fit",
    "patternNamed",
    "isOpen",
    "checkShape",
    "hash",
    "rng",
    "contrast",
    "WALLPAPER",
    "LATTICES",
  ]) {
    assert.equal(main[name], undefined, `${name} is not in the main entry`);
    assert.ok(unstable[name] !== undefined, `${name} is in moquette/unstable`);
  }
  assert.ok(
    Object.isFrozen(main.PATTERNS) &&
      Object.isFrozen(main.PATTERNS.dots) &&
      Object.isFrozen(main.SHAPES) &&
      Object.isFrozen(main.DEFAULT_ROLES) &&
      Object.isFrozen(main.DEFAULT_ROLES.a.against),
  );
});

// editors show the JSDoc of every constructor and value function, so the declarations must carry it
test("every function and constant of the main entry keeps its documentation comment", {
  skip: !node,
}, () => {
  const entry = readFileSync(join(root, "types", "index.d.ts"), "utf8");
  const names = new Set(
    [...entry.matchAll(/^export \{([^}]+)\} from/gm)].flatMap((m) =>
      m[1].split(",").map((n) => n.trim()),
    ),
  );
  for (const f of [
    "patterns.d.ts",
    "layouts.d.ts",
    "values.d.ts",
    "geometry.d.ts",
    "catalogue.d.ts",
    "generator.d.ts",
    "collection.d.ts",
    "fonts.d.ts",
  ]) {
    const text = readFileSync(join(root, "types", f), "utf8");
    for (const m of text.matchAll(
      /^export (?:declare )?(?:function|const) (\w+)/gm,
    )) {
      if (!names.has(m[1])) continue;
      assert.match(
        text.slice(0, m.index),
        /\*\/\n$/,
        `types/${f}: ${m[1]} has no documentation comment`,
      );
    }
  }
});
