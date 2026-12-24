// Built shapes: an entry of a look's userShapes made from other shapes, `{ parts: [...] }`, each part placed in the unit
// box and joined to the area built so far or cut from it. A part's random values are details of the item: they are keyed
// by the design's seed and the built shape's name, so one design draws the same shape wherever it is used.

import { resolve, isValue, isTable } from "./values.js";
import { checkValue, leaves } from "./validate.js";
import { rotate, apply, isRigid, shapeCommands } from "./geometry.js";
import {
  round6,
  edgesOf,
  centresOf,
  booleanOp,
  commandsOf,
  BOX,
} from "./outline.js";
import { DEFAULTS } from "./defaults.js";

export const PART_KEYS = [
  "shape",
  "at",
  "size",
  "rotate",
  "mirror",
  "cut",
  "when",
  "key",
];
// values a part can't hold: they count cells, and a shape belongs to the item, not to a cell
const CELL_VALUES = ["cycle", "step", "shared"];

const isObject = (x) =>
  x !== null && typeof x === "object" && !Array.isArray(x);
const fail = (path, msg) => {
  throw new Error(`${path}: ${msg}`);
};

/** whether a userShapes entry is a built shape */
export const isBuilt = (x) => isObject(x) && Object.hasOwn(x, "parts");

function checkOnceKey(v, path) {
  if (v.key === undefined)
    fail(
      path,
      "a shape's part can use once only with a key, once(value, key): a shape belongs to the item, not to a cell",
    );
}
// a value inside a part: no counted or per-cell value, and a once only with a key
function checkPartValue(v, path) {
  if (Array.isArray(v)) {
    v.forEach((x, i) => {
      checkPartValue(x, `${path}[${i}]`);
    });
    return;
  }
  if (!isObject(v)) return;
  if (isValue(v)) {
    if (CELL_VALUES.includes(v.value))
      fail(
        path,
        `a shape's part can't use ${v.value}: a shape belongs to the item, not to a cell`,
      );
    if (v.value === "once") checkOnceKey(v, path);
  }
  for (const [k, x] of Object.entries(v))
    if (k !== "value") checkPartValue(x, `${path}.${k}`);
}

// a part's shape: a name, or a pick, table or keyed once of names
function checkShapeValue(v, path) {
  if (typeof v === "string") return;
  if (isValue(v) && v.value === "pick") {
    if (Array.isArray(v.values))
      v.values.forEach((x, i) => {
        checkShapeValue(x, `${path}.values[${i}]`);
      });
    return;
  }
  if (isValue(v) && v.value === "once") {
    checkOnceKey(v, path);
    return checkShapeValue(v.of, `${path}.of`);
  }
  if (isTable(v)) {
    for (const [k, x] of Object.entries(isObject(v.values) ? v.values : {}))
      checkShapeValue(x, `${path}.values[${JSON.stringify(k)}]`);
    if (v.otherwise !== undefined)
      checkShapeValue(v.otherwise, `${path}.otherwise`);
    return;
  }
  fail(
    path,
    isValue(v) && v.value === "param"
      ? "a part's shape can't be a param: every shape a part can name must be known when the generator is made; use lookup"
      : `a part's shape must be a shape's name, or a pick, lookup, byVariant, byChoice or once(…, key) of names, not ${JSON.stringify(v)}`,
  );
}

const isNumber = (x) => typeof x === "number" && Number.isFinite(x);
// a number option: its constants are numbers
function checkNumbers(v, path, what) {
  for (const leaf of leaves(v))
    if (!isNumber(leaf))
      fail(path, `${what} must be a number, not ${JSON.stringify(leaf)}`);
}

// a pair of numbers, [x, y] or [w, h], whose parts may be values; or, where `single`, a number
function checkPair(v, path, what, single) {
  if (Array.isArray(v)) {
    if (v.length !== 2)
      fail(
        path,
        single ? "must be a number, or [w, h]" : "must be a point: [x, y]",
      );
    v.forEach((n, j) => {
      checkNumbers(n, `${path}[${j}]`, what);
    });
  } else if (!single) fail(path, "must be a point: [x, y]");
  else if (!isNumber(v))
    fail(path, `${what} must be a number, or [w, h], not ${JSON.stringify(v)}`);
}

/**
 * Checks a built shape's format, naming the path of anything wrong: its parts, their keys and their values.
 * @returns {Array<{ part: object, names: string[], path: string }>} each part with the shapes it can name
 */
export function checkBuilt(name, spec) {
  const path = `userShapes.${name}`;
  for (const k of Object.keys(spec))
    if (k !== "parts")
      fail(path, `a built shape has "${k}"; it is { parts: [...] }`);
  if (!Array.isArray(spec.parts))
    fail(`${path}.parts`, "must be a list of parts: { shape, at, size, … }");
  return spec.parts.map((part, i) => {
    const at = `${path}.parts[${i}]`;
    if (!isObject(part))
      fail(
        at,
        "a part must be an object: { shape, at, size, rotate, mirror, cut, when, key }",
      );
    for (const k of Object.keys(part))
      if (!PART_KEYS.includes(k))
        fail(
          at,
          `a part has no option "${k}"; its options are ${PART_KEYS.join(", ")}`,
        );
    if (part.shape === undefined) fail(at, 'a part needs "shape"');
    checkShapeValue(part.shape, `${at}.shape`);
    checkValue(part.shape, `${at}.shape`);
    if (part.key !== undefined && typeof part.key !== "string")
      fail(`${at}.key`, "a part's key must be a string, not a value");
    for (const k of ["at", "size", "rotate", "mirror", "cut", "when"]) {
      if (part[k] === undefined) continue;
      checkPartValue(part[k], `${at}.${k}`);
      checkValue(part[k], `${at}.${k}`);
    }
    // at: [x, y], or one value that gives [x, y]
    if (part.at !== undefined)
      for (const point of Array.isArray(part.at) ? [part.at] : leaves(part.at))
        checkPair(point, `${at}.at`, "a part's at", false);
    // size: a number or [w, h], or one value that gives either
    if (part.size !== undefined)
      for (const size of Array.isArray(part.size)
        ? [part.size]
        : leaves(part.size))
        checkPair(size, `${at}.size`, "a part's size", true);
    if (part.rotate !== undefined)
      checkNumbers(part.rotate, `${at}.rotate`, "a part's rotate");
    if (part.mirror !== undefined)
      for (const leaf of leaves(part.mirror))
        if (leaf !== "x" && leaf !== "y" && leaf != null && leaf !== false)
          fail(
            `${at}.mirror`,
            `a part's mirror must be "x" or "y", not ${JSON.stringify(leaf)}`,
          );
    if (part.cut !== undefined)
      for (const leaf of leaves(part.cut))
        if (typeof leaf !== "boolean")
          fail(
            `${at}.cut`,
            `a part's cut must be true or false, not ${JSON.stringify(leaf)}`,
          );
    return { part, names: [...new Set(leaves(part.shape))], path: at };
  });
}

/**
 * Checks the look's built shapes together, once each is checked alone: every shape a part can name exists, no built shape
 * reaches itself, and a part sized [w, h] names no shape that keeps its proportions.
 * @param {Record<string, object>} built  name → built shape
 * @param {Record<string, any>} shapes  every other shape a part can name, by name
 * @returns {Record<string, boolean>} name → whether the built shape keeps its proportions
 */
export function checkBuiltShapes(built, shapes) {
  const parts = {};
  for (const [name, spec] of Object.entries(built))
    parts[name] = checkBuilt(name, spec);
  for (const list of Object.values(parts))
    for (const { names, path } of list)
      for (const n of names)
        if (!Object.hasOwn(built, n))
          try {
            shapeCommands(n, shapes);
          } catch (e) {
            fail(`${path}.shape`, e.message);
          }
  // a built shape that reaches itself, through the parts of the shapes it names
  const done = new Set();
  const visit = (name, chain) => {
    if (chain.includes(name))
      throw new Error(
        `userShapes.${chain[0]} reaches itself: ${[...chain.slice(chain.indexOf(name)), name].join(" → ")}`,
      );
    if (done.has(name)) return;
    for (const { names } of parts[name])
      for (const n of names)
        if (Object.hasOwn(built, n)) visit(n, [...chain, name]);
    done.add(name);
  };
  for (const name of Object.keys(built)) visit(name, []);
  // keeps its proportions when any shape its parts can name does
  const rigid = {};
  const rigidOf = (n) => {
    if (!Object.hasOwn(built, n)) return isRigid(n, shapeCommands(n, shapes));
    if (rigid[n] === undefined)
      rigid[n] = parts[n].some((p) => p.names.some(rigidOf));
    return rigid[n];
  };
  for (const name of Object.keys(built)) rigidOf(name);
  for (const list of Object.values(parts))
    for (const { part, names, path } of list) {
      const sizes = Array.isArray(part.size) ? [part.size] : leaves(part.size);
      if (sizes.some(Array.isArray) && names.some(rigidOf))
        fail(
          `${path}.size`,
          `[w, h] can't size a part whose shape keeps its proportions (${names.filter(rigidOf).join(", ")}); give one size`,
        );
    }
  return rigid;
}

/* ── drawing ── */

// how far from a built shape's centre its parts matter: to the edge of the box, which clips them, and a little beyond
const REACH = 0.501;

// a resolved number, checked and rounded
function numberOf(x, path, what) {
  if (!isNumber(x))
    throw new Error(
      `${path}: ${what} must be a number, not ${JSON.stringify(x)}`,
    );
  return round6(x);
}

/**
 * The shapes one drawing uses, by name: the built-in and parametric ones, the look's own commands, and its built shapes,
 * each worked out once, the first time it is used, from the design's seed and the item's params.
 * @param {Record<string, any>} shapes  every shape written as commands, by name
 * @param {Record<string, object>} built  name → built shape
 * @param {Record<string, boolean>} rigid  name → whether a built shape keeps its proportions
 * @param {number | string} seed  the design's seed
 * @param {Record<string, any>} params  the item's params, with draw's laid over them
 */
export function shapesFor(shapes, built, rigid, seed, params) {
  const out = { ...shapes },
    cache = {};
  const outline = (name) => {
    if (Object.hasOwn(cache, name)) return cache[name];
    let parts = 0;
    const cmds = commandsOf(buildEdges(name, (n) => (parts += n)));
    cmds.rigid = rigid[name];
    // the nodes drawing it counts against the limits: each of its parts, and the parts of the built shapes they name
    cmds.parts = parts;
    cache[name] = cmds;
    return cmds;
  };
  // a built shape's area, as edges in its unit box; `count` is given the number of parts it draws
  const buildEdges = (name, count) => {
    let area = [];
    built[name].parts.forEach((part, i) => {
      count(1);
      // the part by its key or its place, which can't be mistaken for each other, after the shape's name, which can't
      // hold a "|"
      const path = `userShapes.${name}.parts[${i}]`,
        key = `userShapes|${name}|${part.key === undefined ? `place ${i}` : `key ${JSON.stringify(part.key)}`}`;
      // random values: the design's seed, the shape's name, the part's key or place and the option; a keyed once, the
      // design's seed, the shape's name and its own key
      const ctx = {
        seed: String(seed),
        key,
        pkey: key,
        idx: {},
        params,
        okey: `userShapes|${name}#`,
      };
      const v = (k, dflt, as = k) => resolve(part[k] ?? dflt, ctx, as);
      if (part.when !== undefined && !v("when")) return;
      const kind = v("shape");
      if (typeof kind !== "string")
        throw new Error(
          `${path}.shape: a part's shape must be a shape's name, not ${JSON.stringify(kind)}`,
        );
      if (!Object.hasOwn(built, kind)) shapeCommands(kind, shapes);
      // a pair, written as one or given by one value; its numbers each keyed by which they are
      const pair = (k, dflt, [first, second]) => {
        const given = Array.isArray(part[k])
          ? part[k]
          : resolve(part[k] ?? dflt, ctx, k);
        if (!Array.isArray(given)) return null;
        if (given.length !== 2)
          throw new Error(
            `${path}.${k}: must be two numbers, not ${JSON.stringify(given)}`,
          );
        return [
          numberOf(
            resolve(given[0], ctx, `${k}.${first}`),
            `${path}.${k}`,
            `a part's ${k}`,
          ),
          numberOf(
            resolve(given[1], ctx, `${k}.${second}`),
            `${path}.${k}`,
            `a part's ${k}`,
          ),
        ];
      };
      const wh = pair("size", DEFAULTS.part.size, ["w", "h"]),
        one = wh
          ? null
          : numberOf(
              v("size", DEFAULTS.part.size),
              `${path}.size`,
              "a part's size",
            ),
        [sw, sh] = wh ?? [one, one];
      if (!(sw > 0 && sh > 0)) return;
      const cmds = Object.hasOwn(built, kind)
        ? outline(kind)
        : shapeCommands(kind, shapes);
      if (cmds.parts) count(cmds.parts);
      if (wh && (cmds.rigid ?? isRigid(kind, cmds)))
        throw new Error(
          `${path}.size: [w, h] can't size "${kind}", which keeps its proportions`,
        );
      const point = pair("at", DEFAULTS.part.at, ["x", "y"]);
      if (!point) throw new Error(`${path}.at: must be a point: [x, y]`);
      const [ax, ay] = point;
      const turn = numberOf(
        v("rotate", DEFAULTS.part.rotate),
        `${path}.rotate`,
        "a part's rotate",
      );
      const mirror = v("mirror", DEFAULTS.part.mirror);
      if (
        mirror != null &&
        mirror !== false &&
        mirror !== "x" &&
        mirror !== "y"
      )
        throw new Error(
          `${path}.mirror: a part's mirror must be "x" or "y", not ${JSON.stringify(mirror)}`,
        );
      const cut = v("cut", DEFAULTS.part.cut);
      if (typeof cut !== "boolean")
        throw new Error(
          `${path}.cut: a part's cut must be true or false, not ${JSON.stringify(cut)}`,
        );
      const { placed, centres } = placeShape(cmds, {
        sx: mirror === "x" ? -sw : sw,
        sy: mirror === "y" ? -sh : sh,
        turn,
        ax,
        ay,
      });
      area = booleanOp(
        area,
        edgesOf(placed, centres, REACH),
        cut ? (a, b) => a && !b : (a, b) => a || b,
      );
    });
    // clipped to the box
    return booleanOp(area, BOX, (a, b) => a && b);
  };
  for (const name of Object.keys(built))
    Object.defineProperty(out, name, {
      enumerable: true,
      get: () => outline(name),
    });
  return out;
}

/**
 * Shape commands sized (sx, sy, negative to mirror), then turned (degrees), then placed with their centre at (ax, ay), a
 * fraction of the box from its top-left corner; each point rounded to 6 decimal places. Each arc's centre is placed with
 * it, found from the commands as written (or as a built outline carries them), not from the placed, rounded ends. By
 * default the shape stays where it is, its points rounded.
 * @returns {{ placed: Array<Array<string|number>>, centres: Array<[number, number] | null> }}
 */
export function placeShape(
  cmds,
  { sx = 1, sy = 1, turn = 0, ax = 0.5, ay = 0.5 } = {},
) {
  const r = rotate(turn),
    flip = sx * sy < 0,
    s = Math.abs(sx);
  const pt = (x, y) => {
    const [px, py] = apply(r, x * sx, y * sy);
    return [round6(px + ax - 0.5), round6(py + ay - 0.5)];
  };
  const given = cmds.centres ?? centresOf(cmds);
  return {
    placed: cmds.map((c) => {
      if (c[0] === "Z") return c;
      if (c[0] === "A")
        return [
          "A",
          round6(c[1] * s),
          c[2],
          flip ? 1 - c[3] : c[3],
          ...pt(c[4], c[5]),
        ];
      // a line's end, or a curve's points
      const points = [];
      for (let k = 1; k < c.length; k += 2) points.push(...pt(c[k], c[k + 1]));
      return [c[0], ...points];
    }),
    centres: given.map((c) => c && pt(c[0], c[1])),
  };
}
