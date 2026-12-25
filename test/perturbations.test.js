// The perturbations themselves: what a definition may hold and how its moves are read. The library is checked as any
// definition is. The files that bend use only sums every engine rounds alike.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { frameOf, movePoint, movesOf } from "../src/moves.js";
import { PATTERN_SHAPES } from "../src/catalogue.js";
import { shapeCommands } from "../src/geometry.js";
import { outlineOf } from "../src/outlines.js";
import { PERTURBATIONS } from "../src/perturbations.js";
import { pathCommands } from "../src/bend.js";
import { cellsIn } from "../src/patterns.js";
import { checkPerturbation } from "../src/validate.js";
import { range } from "../src/values.js";

const frame = frameOf({ w: 200, h: 100, m: [1, 0, 0, 1, 0, 0] });
const ctx = { key: "k", pkey: "k", idx: {}, params: {}, seed: "s" };
const fail = (message) => {
  throw new Error(message);
};
const outline = (kind, matrix) =>
  outlineOf(shapeCommands(kind, PATTERN_SHAPES), matrix);
const movesFor = (...nodes) =>
  movesOf(nodes, frame, ctx, fail, { cells: cellsIn, outline });
/** where the library's perturbation takes a point of a region 200 by 100 */
const moved = (name, settings, p) => {
  const [x, y] = movePoint(frame, movesFor({ name, settings }).moves)(p);
  return [x, y].map((n) => Math.round(n * 100) / 100);
};

test("each perturbation of the library is a sound definition", () => {
  for (const [name, def] of Object.entries(PERTURBATIONS)) {
    const uses = checkPerturbation(def, name);
    assert.deepEqual(
      Object.keys(uses).sort(),
      Object.keys(def.settings).sort(),
      name,
    );
    const made = (settings) => {
      const image = "image" in def.settings ? { image: "inset" } : {};
      const { moves, cuts, thicken } = movesOf(
        [{ name, settings: { ...image, ...settings } }],
        frame,
        ctx,
        fail,
        {
          cells: cellsIn,
          outline,
          darkness: () => ({ at: () => 0.5, cell: 1 }),
        },
      );
      return moves.length + cuts.length + (thicken ? 1 : 0);
    };
    assert.ok(made() > 0, `${name} moves something`);
    // a mirror has no strength, and a wrap says where everything goes
    if (["bookmatch", "kaleidoscope", "wrap"].includes(name)) continue;
    // how much of what lies under a hole is pushed out is one number for all of it, and a piece is moved by one; lift's says
    // how steep the image may be as well, once for the region
    const one = ["drop", "sprinkle", "lift", "slices", "rings"].includes(name);
    assert.equal(uses.strength.kind, one ? "number" : "varies");
    assert.equal(made({ strength: 0 }), 0, `${name} at strength 0`);
  }
});

test("each perturbation moves a point as its settings say", () => {
  // on its own line a tine drags by its strength, of the shorter side; half of that at its reach
  assert.deepEqual(moved("tine", { strength: 0.2 }, [100, 50]), [100, 70]);
  assert.deepEqual(
    moved("tine", { strength: 0.2, reach: 0.1 }, [110, 50]),
    [110, 60],
  );
  // `along` 0 is to the right
  assert.deepEqual(
    moved("tine", { strength: 0.2, along: 0 }, [100, 50]),
    [120, 50],
  );
  // a quarter of the wave's length from its line, the wave is at its height
  assert.deepEqual(
    moved("wave", { strength: 0.1, length: 0.4 }, [100, 60]),
    [110, 60],
  );
  // clockwise on the circle
  assert.deepEqual(
    moved("stir", { strength: 90, radius: 0.3 }, [130, 50]),
    [100, 80],
  );
  // nothing at the middle or beyond the disc
  assert.deepEqual(moved("fisheye", {}, [100, 50]), [100, 50]);
  assert.deepEqual(moved("fisheye", {}, [10, 10]), [10, 10]);
  // the middle row stays where it is, and what is above it draws in
  assert.deepEqual(moved("tilt", {}, [30, 50]), [30, 50]);
  const [x, y] = moved("tilt", {}, [30, 0]);
  assert.ok(x > 30 && y > 0);
  // the distance is counted in the height, so a taller region's picture is the square's, stretched
  const top = (h) => {
    const tall = frameOf({ w: 100, h, m: [1, 0, 0, 1, 0, 0] }),
      moves = movesOf([{ name: "tilt" }], tall, ctx, fail).moves;
    return movePoint(tall, moves)([10, 0]).map((n, i) => n / [100, h][i]);
  };
  top(400).forEach((n, i) => {
    assert.ok(Math.abs(n - top(100)[i]) < 1e-9);
  });
});

test("a place in a wrap's strip is a share of once round, and a distance outward from the inner circle", () => {
  const tined = (settings) =>
    movesFor(
      { name: "tine", settings: { strength: 0.5, ...settings } },
      { name: "wrap", settings: { round: 4 } },
    ).moves[0];
  // a tine drags by its whole strength on its own line: one shorter side out, and a quarter of the way round
  assert.deepEqual(tined({ at: [0, 1], along: 0 })([2, -1]), [2.5, -1]);
  const [x, y] = tined({ at: [0.25, 0] })([1, -1]);
  assert.ok(Math.abs(x - 1) < 1e-9 && Math.abs(y + 0.5) < 1e-9);
});

test("a move left out keeps its place, so the others' random numbers stay", () => {
  const stir = { name: "stir", settings: { at: [range(0, 1), range(0, 1)] } };
  const last = (...nodes) => movesFor(...nodes).moves.at(-1)([0.4, 0.3]);
  const [wave, comb] = ["wave", "comb"].map((name) => ({
    name,
    settings: { strength: 0 },
  }));
  assert.deepEqual(last(wave, stir), last(comb, stir));
  assert.notDeepEqual(last(wave, stir), last(stir));
});

test("a definition that can't be read is refused where it is wrong", () => {
  const push = (by, along = 0) => ({ move: "push", along, by });
  const cases = [
    [{ moves: [] }, /^p\.moves: must be a list of one move or more/],
    [
      { moves: [{ move: "shove" }] },
      /"shove" is not a move; use one of push, swell, twist, flow, hole, wrap, thicken, slip, spin, reflect, use, each$/,
    ],
    [{ moves: [{ move: "push", along: 0 }] }, /push needs "by"/],
    [
      { moves: [{ ...push(1), at: [0, 0] }] },
      /push has no option "at"; its options are along, by/,
    ],
    [
      { settings: { a: 1 }, moves: [push(1)] },
      /^p\.settings\.a: is never used/,
    ],
    [
      { settings: { a: 1 }, moves: [push("b")] },
      /no setting "b"; its settings are a/,
    ],
    [
      { settings: { a: range(0, 1) }, moves: [push("a")] },
      /a default must be a number/,
    ],
    [
      {
        settings: { a: 1 },
        moves: [push(1, { relief: "wave", of: 1, length: 1 })],
      },
      /must be one number for the whole region, not a relief \(wave\)/,
    ],
    [
      { settings: { a: 1 }, moves: [push({ value: "param", name: "n" })] },
      /can't use param: give it a setting/,
    ],
    [
      { moves: [push({ value: "pick", values: ["a", 1] })] },
      /a value in a perturbation holds numbers/,
    ],
    [
      { moves: [push({ relief: "multiply", of: [1] })] },
      /multiply needs two or more/,
    ],
    [
      { moves: [push({ relief: "bump", of: 1, reach: 0 })] },
      /reach: must be above 0, not 0/,
    ],
    [
      { settings: { a: 1 }, moves: [{ move: "swell", at: "a", by: "a" }] },
      /setting "a" is used as a place and as a number/,
    ],
    [
      { moves: [push(1)], name: "x" },
      /has "name"; a perturbation is \{ settings, moves \}/,
    ],
  ];
  for (const [def, message] of cases)
    assert.throws(() => checkPerturbation(def, "p"), { message });
  // a setting used both ways is one number, and null has no default
  assert.equal(
    checkPerturbation({ settings: { a: null }, moves: [push("a", "a")] }, "p").a
      .kind,
    "number",
  );
});

test("a path is read in steps or in places, as the commands that draw it", () => {
  assert.deepEqual(
    pathCommands("M10 10h5v-5l-1.5.5zm1 1H0V3A2 2 0 0 1 4 5c1 0 2 0 2-1"),
    [
      ["M", 10, 10],
      ["L", 15, 10],
      ["L", 15, 5],
      ["L", 13.5, 5.5],
      ["Z"],
      ["M", 11, 11],
      ["L", 0, 11],
      ["L", 0, 3],
      ["A", 2, 0, 1, 4, 5],
      ["C", 5, 5, 6, 5, 6, 4],
    ],
  );
});

test("the files that bend use only sums every engine rounds alike", () => {
  const allowed = [
    "sqrt",
    "abs",
    "min",
    "max",
    "floor",
    "ceil",
    "round",
    "PI",
    "LN2",
  ];
  for (const file of [
    "perturbations",
    "own-perturbations",
    "grid",
    "moves",
    "folds",
    "bend",
    "edges",
    "compact",
    "shared-paths",
    "moved-path",
    "sums",
    "outlines",
    "holes",
    "wrap",
    "pieces",
  ]) {
    const code = readFileSync(
      new URL(`../src/${file}.js`, import.meta.url),
      "utf8",
    ).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    for (const [, name] of code.matchAll(/Math\.(\w+)/g))
      assert.ok(allowed.includes(name), `src/${file}.js uses Math.${name}`);
    assert.ok(!/Math(?!\.)\b/.test(code), `src/${file}.js takes Math apart`);
    assert.ok(!code.includes("**"), `src/${file}.js uses **`);
    // of the module of matrices they take only what multiplies, and what writes numbers down
    const from = /import \{([^}]*)\} from "\.\/geometry\.js"/.exec(code);
    for (const name of from?.[1].split(",") ?? [])
      assert.ok(
        ["apply", "IDENTITY", "mul", "pathData", "scale", "translate"].includes(
          name.trim(),
        ),
        `src/${file}.js takes${name}`,
      );
  }
});
