// Built shapes: an entry of a look's userShapes made from other shapes, `{ parts: [...] }`, each part placed in the unit
// box and joined to the area built so far or cut from it. A part's random values are details of the item: they are keyed
// by the design's seed and the built shape's name, so one design draws the same shape wherever it is used.

import { resolve, isValue, isTable } from "./values.js";
import { checkValue, leaves } from "./validate.js";
import { rotate, apply, isRigid, shapeCommands } from "./geometry.js";
import { countNode } from "./patterns.js";
import { random } from "./reads.js";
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
  "copies",
  "own",
  "key",
];
// values a part can't hold: they count cells, and a shape belongs to the item, not to a cell
const CELL_VALUES = ["cycle", "step", "shared"];
// values that aren't whole numbers, which a part's copies can't hold
const NOT_WHOLE = ["range", "chance"];
const MAX_COPIES = 360;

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
// every value node in a value, each with its path
function* valuesIn(v, path) {
  if (Array.isArray(v)) {
    for (const [i, x] of v.entries()) yield* valuesIn(x, `${path}[${i}]`);
    return;
  }
  if (!isObject(v)) return;
  if (isValue(v)) yield [v, path];
  for (const [k, x] of Object.entries(v))
    if (k !== "value") yield* valuesIn(x, `${path}.${k}`);
}
// a value inside a part: no counted or per-cell value, and a once only with a key
function checkPartValue(value, path) {
  for (const [v, at] of valuesIn(value, path)) {
    if (CELL_VALUES.includes(v.value))
      fail(
        at,
        `a shape's part can't use ${v.value}: a shape belongs to the item, not to a cell`,
      );
    if (v.value === "once") checkOnceKey(v, at);
  }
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
    for (const k of ["then", "otherwise"])
      if (v[k] !== undefined) checkShapeValue(v[k], `${path}.${k}`);
    return;
  }
  fail(
    path,
    isValue(v) && v.value === "param"
      ? "a part's shape can't be a param: every shape a part can name must be known when the generator is made; use lookup"
      : `a part's shape must be a shape's name, or a pick, lookup, byVariant, byChoice, byContrast or once(…, key) of names, not ${JSON.stringify(v)}`,
  );
}

const isNumber = (x) => typeof x === "number" && Number.isFinite(x);
// a number option: its constants are numbers
function checkNumbers(v, path, what) {
  for (const leaf of leaves(v))
    if (!isNumber(leaf))
      fail(path, `${what} must be a number, not ${JSON.stringify(leaf)}`);
}

// how many copies a part has
function checkCopies(n, path) {
  if (!(Number.isInteger(n) && n >= 1 && n <= MAX_COPIES))
    fail(
      path,
      `a part's copies must be a whole number from 1 to ${MAX_COPIES}, not ${JSON.stringify(n)}`,
    );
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
        "a part must be an object: { shape, at, size, rotate, mirror, cut, when, copies, own, key }",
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
    for (const k of [
      "at",
      "size",
      "rotate",
      "mirror",
      "cut",
      "when",
      "copies",
    ]) {
      if (part[k] === undefined) continue;
      const copied =
        part.copies !== undefined && (k === "size" || k === "rotate");
      checkPartValue(part[k], `${at}.${k}`);
      checkValue(part[k], `${at}.${k}`, copied);
      for (const [v, path] of valuesIn(part[k], `${at}.${k}`)) {
        if (v.value === "among") {
          checkNumbers(v.of, `${path}.of`, "among's value");
          for (const [inner, within] of valuesIn(v.of, `${path}.of`))
            if (inner.value === "among")
              fail(within, "among can't be inside another among");
        }
        if (k === "copies" && NOT_WHOLE.includes(v.value))
          fail(
            path,
            `a part's copies can't use ${v.value}, which doesn't give a whole number; use pick`,
          );
      }
    }
    if (part.copies !== undefined)
      for (const leaf of leaves(part.copies)) checkCopies(leaf, `${at}.copies`);
    if (part.own !== undefined && typeof part.own !== "boolean")
      fail(
        `${at}.own`,
        `a part's own must be true or false, not ${isValue(part.own) ? "a value" : JSON.stringify(part.own)}`,
      );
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
// the most work a drawing's curves, copies and parts with `own` can take to join, as booleanOp counts it: about two seconds'
const MAX_WORK = 1.5e7;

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
    cache = {},
    // the parts worked out for the drawing, held to its limit: parts with `own` can have the same shape made many times
    made = { n: 0, work: 0 };
  // a built shape's outline. `scope` begins the keys of its random values: empty, or a part's own key, for a part with `own`
  const outline = (name, scope = "") => {
    const id = scope + name;
    if (Object.hasOwn(cache, id)) return cache[id];
    let parts = 0;
    const cmds = commandsOf(buildEdges(name, scope, (n) => (parts += n)));
    cmds.rigid = rigid[name];
    // the nodes drawing it counts against the limits: each of its parts, and the parts of the built shapes they name
    cmds.parts = parts;
    cache[id] = cmds;
    return cmds;
  };
  // each part of a built shape, once for each of its copies: its path, what its values are resolved in, and how far the copy
  // is turned about the box's centre
  function* copiesOf(name, scope) {
    for (const [i, part] of built[name].parts.entries()) {
      // the part by its key or its place, which can't be mistaken for each other, after the shape's name, which can't
      // hold a "|"
      const path = `userShapes.${name}.parts[${i}]`,
        key = `${scope}userShapes|${name}|${part.key === undefined ? `place ${i}` : `key ${JSON.stringify(part.key)}`}`;
      // random values: the design's seed, the shape's name, the part's key or place, its copy's number if it has `copies`,
      // and the option; a keyed once, the design's seed, the shape's name and its own key
      const ctx = {
        seed: String(seed),
        key,
        pkey: key,
        idx: {},
        params,
        okey: `${scope}userShapes|${name}#`,
      };
      // a `when` without a random value is the same for every copy; a part it leaves out needs no number of them
      const out =
        part.when !== undefined &&
        !random(part.when) &&
        !resolve(part.when, ctx, "when");
      if (part.copies === undefined || out) {
        yield { part, path, ctx, spin: 0 };
        continue;
      }
      const copies = resolve(part.copies, ctx, "copies");
      checkCopies(copies, `${path}.copies`);
      for (let n = 0; n < copies; n++) {
        const own = `${key}|copy ${n}`;
        yield {
          part,
          path,
          ctx: { ...ctx, key: own, pkey: own, copies },
          spin: (n * 360) / copies,
        };
      }
    }
  }
  // a built shape's area, as edges in its unit box; `count` is given the number of parts it draws
  const buildEdges = (name, scope, count) => {
    let area = [],
      // the areas of the copies in a row that are joined, or cut, waiting to be so together
      copied = [],
      cutting = false,
      // shapes of lines and arcs without copies or `own` are held to no limit but the number of their parts
      limited = scope !== "";
    const worked = (n) => {
      if (limited) made.work += n;
      if (made.work > MAX_WORK) {
        const own = scope !== "" || built[name].parts.some((part) => part.own);
        throw new Error(
          `userShapes.${name}: its parts take too much work to join; use fewer parts or copies, ${own ? "own on fewer parts, " : ""}or parts that cross each other less`,
        );
      }
    };
    const join = (edges, cut) => {
      const op = cut ? (a, b) => a && !b : (a, b) => a || b;
      area = booleanOp(area, edges, op, worked);
    };
    // copies are joined in pairs, then the pairs in pairs, and so on: far less work than one after another
    const joinCopied = () => {
      while (copied.length > 1)
        copied = copied.flatMap((edges, i) => {
          if (i % 2) return [];
          const next = copied[i + 1];
          return [
            next ? booleanOp(edges, next, (a, b) => a || b, worked) : edges,
          ];
        });
      if (copied.length) join(copied[0], cutting);
      copied = [];
    };
    for (const { part, path, ctx, spin } of copiesOf(name, scope)) {
      count(1);
      countNode(made);
      const v = (k, dflt, as = k) => resolve(part[k] ?? dflt, ctx, as);
      if (part.when !== undefined && !v("when")) continue;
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
      if (!(sw > 0 && sh > 0)) continue;
      const cmds = Object.hasOwn(built, kind)
        ? outline(kind, part.own ? `${ctx.key}|` : scope)
        : shapeCommands(kind, shapes);
      if (cmds.parts) count(cmds.parts);
      if (wh && (cmds.rigid ?? isRigid(kind, cmds)))
        throw new Error(
          `${path}.size: [w, h] can't size "${kind}", which keeps its proportions`,
        );
      const point = pair("at", DEFAULTS.part.at, ["x", "y"]);
      if (!point) throw new Error(`${path}.at: must be a point: [x, y]`);
      // a copy is the part as placed, turned about the box's centre
      const [ax, ay] = spin
        ? apply(rotate(spin), point[0] - 0.5, point[1] - 0.5).map(
            (n) => n + 0.5,
          )
        : point;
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
        turn: turn + spin,
        ax,
        ay,
      });
      const edges = edgesOf(placed, centres, REACH);
      limited ||= part.copies !== undefined || edges.some((e) => e.curve);
      if (part.copies === undefined || cut !== cutting) joinCopied();
      if (part.copies === undefined) join(edges, cut);
      else {
        copied.push(edges);
        cutting = cut;
      }
    }
    joinCopied();
    // clipped to the box
    return booleanOp(area, BOX, (a, b) => a && b, worked);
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
