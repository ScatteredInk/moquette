// The guides' "From 0.4 to 0.5", followed on the records example of moquette 0.4.0 (test/fixtures/examples-0.4, as v0.4.0's
// examples/ holds it; its fonts, photo and collection are those of examples/, unchanged since), against moquette 0.4.0
// installed under an alias (moquette-0.4).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createGenerator as previousVersion } from "moquette-0.4";
import {
  createGenerator,
  loadFont,
  parseCollection,
  version,
} from "../src/index.js";
import { listed } from "./listed.js";
import { movedLook } from "./look-roles.js";

// the CLI runs in Node
const skip = !!(globalThis.Bun || globalThis.Deno);
const path = (p) => fileURLToPath(new URL(p, import.meta.url));
const read = (p) => readFileSync(path(p), "utf8");
const LOOK = "./fixtures/examples-0.4/records.json",
  ITEMS = "../examples/records.collection.json";
const withFonts = (look) => ({
  ...look,
  fonts: Object.fromEntries(
    Object.entries(look.fonts).map(([k, f]) => [
      k,
      loadFont(readFileSync(path(`../examples/${f}`))),
    ]),
  ),
});

test("0.4.0's records with the roles the error prints: no stored design draws differently, ids included", () => {
  const before = JSON.parse(read(LOOK)),
    items = parseCollection(read(ITEMS));
  const gen = createGenerator(withFonts(movedLook(before))),
    previous = previousVersion(withFonts(before));
  assert.deepEqual(gen.changesSince(items, previous), listed());
  const images = (p) => readFileSync(path(`../examples/${p}`));
  for (const item of items)
    for (const layout of Object.keys(before.sizes))
      assert.equal(
        gen.draw(item, layout, { images }).svg,
        previous.draw(item, layout, { images }).svg,
        `${item.id} ${layout}`,
      );
  // neither version reads the other's look
  assert.throws(
    () => previousVersion(withFonts(movedLook(before))),
    /the look has "roles"/,
  );
});

/** designs 0.4.0 composed, some of them under their contrast, with the look moved to roles */
const composedUnder = () => {
  const before = JSON.parse(read("./fixtures/examples-0.3/indigo.json"));
  const { collection } = previousVersion(before).compose(
    Array.from({ length: 30 }, (_, i) => ({ id: `item-${i}` })),
  );
  const look = movedLook(before),
    gen = createGenerator(look);
  return { before, collection, look, gen, low: under(gen, collection) };
};
const under = (g, items) =>
  items.flatMap((item) => g.problems(item)).filter((p) => p.kind === "colour");

test("designs 0.4.0 composed under their contrast are found as the Designs guide says, and draw as they did", () => {
  const { before, collection, gen, low } = composedUnder();
  assert.deepEqual(
    gen.changesSince(collection, previousVersion(before)),
    listed(),
  );
  const first = Object.entries(low[0])
    .map(([k, v]) => `${k}: ${typeof v === "string" ? `'${v}'` : v}`)
    .join(", ");
  assert.ok(read("../docs/guide/designs.md").includes(`{ ${first} }`), first);
});

test("designs 0.4.0 composed under their contrast: with a lower `against` nothing is listed, and nothing draws differently", () => {
  const { collection, look, gen, low } = composedUnder();
  const least = Math.min(...low.map((p) => p.contrast));
  const roles = Object.fromEntries(
    Object.entries(look.roles).map(([name, role]) => [
      name,
      role.against ? { against: { base: least } } : role,
    ]),
  );
  const lower = createGenerator({ ...look, roles });
  assert.deepEqual(under(lower, collection), []);
  assert.deepEqual(gen.changes(collection, lower), listed());
});

test("designs 0.4.0 composed under their contrast take new colours, the rest of each design kept", () => {
  const { collection, gen, low } = composedUnder();
  let next = collection;
  const ids = new Set(low.map((p) => p.item));
  for (const id of ids) {
    const keep = ["patterns", "windows", "layouts", "seed", "choices"];
    const [design] = gen.options(next, id, { count: 1, keep });
    next = gen.choose(next, id, design);
  }
  assert.deepEqual(under(gen, next), []);
  const rest = ({ base, accents, contrast, colours, ...others }) => others;
  collection.forEach((item, i) => {
    assert.deepEqual(rest(next[i].design), rest(item.design));
    assert.equal(next[i] === item, !ids.has(item.id));
  });
});

test("the CLI guide's upgrade from 0.4, on 0.4.0's records", { skip }, (t) => {
  const dir = mkdtempSync(join(tmpdir(), "moquette-upgrade-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  // approved under 0.4, as an application or a designer may have written on it
  const look = { ...JSON.parse(read(LOOK)), moquette: "0.4" };
  for (const name of ["records-0.4.json", "records.json"])
    writeFileSync(join(dir, name), JSON.stringify(look));
  copyFileSync(path(ITEMS), join(dir, "items.json"));
  for (const folder of ["fonts", "photos"])
    cpSync(path(`../examples/${folder}`), join(dir, folder), {
      recursive: true,
    });
  mkdirSync(join(dir, "node_modules"));
  symlinkSync(
    path("../node_modules/moquette-0.4"),
    join(dir, "node_modules/moquette-0.4"),
    "junction",
  );
  // the guide's module, as written there
  const section = read("../docs/guide/cli.md")
    .split("### From 0.4 to 0.5\n")[1]
    .split("\n### ")[0];
  const module = /`previous\.mjs`[\s\S]*?```js\n([\s\S]*?)```/.exec(section)[1];
  writeFileSync(join(dir, "previous.mjs"), module);
  const moquette = (...args) => {
    const r = spawnSync(
      process.execPath,
      [path("../bin/moquette.js"), ...args],
      { cwd: dir, encoding: "utf8" },
    );
    return { code: r.status, out: r.stdout, err: r.stderr };
  };
  const changes = (since = "./previous.mjs") =>
    moquette(
      ...["changes", "records.json", "--items", "items.json"],
      ...["--since", since],
    );

  // the roles, printed whatever version the config names
  const refused = changes("moquette-0.4");
  assert.equal(refused.code, 1);
  assert.match(refused.err, /^moquette changes: the look has palette\.loud, /);
  look.palette = { colours: look.palette.colours };
  look.roles = JSON.parse(/^roles: (\{\n[\s\S]*?\n\})/m.exec(refused.err)[1]);
  const save = () =>
    writeFileSync(join(dir, "records.json"), JSON.stringify(look));
  save();
  const same = changes();
  assert.equal(same.code, 0, same.err);
  assert.equal(same.out, "no item draws differently\n");

  // with the installed version set, the other commands take the config
  look.moquette = version.split(".").slice(0, 2).join(".");
  save();
  const lists = moquette("vocabulary", "records.json");
  assert.equal(lists.code, 0, lists.err);

  // it compares: another ink is seen
  look.roles.ink = "#ff0000";
  save();
  assert.match(changes().out, /^second-shift {2}/m);
});
