// Values: anything a pattern or layout option takes can be a constant or one of these.
// Randomness is keyed by where a value is used (seed | path | option name), never by the order things are drawn,
// so adding a node to a pattern never changes the numbers another node gets.

import { hash, rng } from "./random.js";
import { own } from "./util.js";

/**
 * Values in turn by column: the first value for the first column, the second for the next, starting again after the
 * last. A single line of things (a fan's rays, a band's stripes, a subdivision's blocks) is one row, each item its own
 * column. In JSON, `{ value: 'cycle', by: 'column', values }`.
 * @param {...any} values
 * @returns {import('./types.js').ValueNode}
 */
export function cycle(...values) {
  return { value: "cycle", by: "column", values };
}
/**
 * Values in turn by another count: 'column' (in a single line of things, each ray, stripe or block in turn), 'row' a grid's row, 'checker' column plus row (alternating like a checkerboard), 'copy' each copy (a ring of
 * concentric, a copy of a symmetry), 'depth' the level of subdivide or ref recursion, 'orientation' whether a triangle in a
 * triangle grid points up (0) or down (1). In a text node's `colour` and `bar`, 'line' counts its lines, and 'copy' the copies
 * of a text that fills its region.
 * @param {'column'|'row'|'checker'|'copy'|'depth'|'orientation'|'line'} by
 * @param {...any} values
 * @returns {import('./types.js').ValueNode}
 */
export function cycleBy(by, ...values) {
  return { value: "cycle", by, values };
}
/**
 * A seeded random choice per cell.
 * @param {...any} values
 * @returns {import('./types.js').ValueNode}
 */
export function pick(...values) {
  return { value: "pick", values };
}
/**
 * A seeded random number in [min, max) per cell.
 * @param {number} min
 * @param {number} max
 * @returns {import('./types.js').ValueNode}
 */
export function range(min, max) {
  return { value: "range", min, max };
}
/**
 * Progression: from + increment × the count named by `by` (see cycleBy; default 'column').
 * @param {number | import('./types.js').ValueNode} from
 * @param {number} increment
 * @param {'column'|'row'|'checker'|'copy'|'depth'|'orientation'|'line'} [by]
 * @returns {import('./types.js').ValueNode}
 */
export function step(from, increment, by = "column") {
  return { value: "step", from, increment, by };
}
/**
 * True with the given probability, per cell.
 * @param {number} probability
 * @returns {import('./types.js').ValueNode}
 */
export function chance(probability) {
  return { value: "chance", probability };
}
/**
 * Decided once per pattern rather than per cell; a key shares the decision between nodes.
 * @param {any} value
 * @param {string} [key]
 * @returns {import('./types.js').ValueNode}
 */
export function once(value, key) {
  return key === undefined
    ? { value: "once", of: value }
    : { value: "once", of: value, key };
}
/**
 * A random value drawn once per lattice cell and key: every node in the same cell that uses the same key gets the same value
 * (e.g. one corner shared by two ring systems). Outside any lattice, once per pattern.
 * @param {any} value  a value node or plain value
 * @param {string} key
 * @returns {import('./types.js').ValueNode}
 */
export function shared(value, key) {
  return { value: "shared", of: value, key };
}
/**
 * A number divided by how many copies a built shape's part has, for a width that shrinks as the copies grow: `among(5)` is 1
 * with five copies and 1.25 with four. Only the `size` and `rotate` of a part with `copies` can hold it. In JSON,
 * `{ value: 'among', of }`.
 * @param {number | import('./types.js').ValueNode} value  a number, or a value that gives one
 * @returns {import('./types.js').ValueNode}
 */
export function among(value) {
  return { value: "among", of: value };
}
/**
 * A value the caller supplies at draw time (DrawOptions.params), or `otherwise` (itself a value) when it doesn't.
 * @param {string} name
 * @param {any} [otherwise]
 * @returns {import('./types.js').ValueNode}
 */
export function param(name, otherwise) {
  return otherwise === undefined
    ? { value: "param", name }
    : { value: "param", name, otherwise };
}

/**
 * The entry of a table chosen by one of the item's params: the entry of `values` whose key is the param's value as text
 * (`12` matches `"12"`, `true` matches `"true"`), else `otherwise`. The param is read as `param` reads it, and is required
 * unless `otherwise` is given. An entry, or `otherwise`, may be a value node, resolved in its place, or another lookup.
 * Where a node takes a child (a box's or a cutout's child, a split part's child, an entry of `over`; in a pattern, any child
 * and an entry of `layers`), a lookup may stand for it, its entries and `otherwise` being nodes. In JSON,
 * `{ value: 'lookup', name, values, otherwise }`.
 * @param {string} name
 * @param {Record<string, any>} values  key → entry; a key can't be `type` or `value`
 * @param {any} [otherwise]
 * @returns {import('./types.js').ValueNode}
 */
export function lookup(name, values, otherwise) {
  return otherwise === undefined
    ? { value: "lookup", name, values }
    : { value: "lookup", name, values, otherwise };
}

/**
 * The entry of a table for the item's variant, else `otherwise`. It is resolved from the variant alone, so only that entry
 * is reached. `values` needs an entry for every variant of the look unless `otherwise` is given, and has no other key. It can
 * be used wherever `lookup` can, its entries and `otherwise` being what a lookup's can be. In JSON,
 * `{ value: 'byVariant', values, otherwise }`.
 * @param {Record<string, any>} values  variant → entry
 * @param {any} [otherwise]
 * @returns {import('./types.js').ValueNode}
 */
export function byVariant(values, otherwise) {
  return otherwise === undefined
    ? { value: "byVariant", values }
    : { value: "byVariant", values, otherwise };
}

/**
 * The entry of a table for the value the design holds for one of the look's named choices, else `otherwise`; or, without a
 * table, the value itself, which can name a shape, a pattern or a colour slot. It is resolved from the design alone, so only
 * that entry is reached. `values` needs an entry for every value of the choice unless `otherwise` is given, and has no other
 * key. It can be used wherever `lookup` can, its entries and `otherwise` being what a lookup's can be. In JSON,
 * `{ value: 'byChoice', name, values, otherwise }`.
 * @param {string} name  one of the look's `choices`
 * @param {Record<string, any>} [values]  the choice's value → entry
 * @param {any} [otherwise]
 * @returns {import('./types.js').ValueNode}
 */
export function byChoice(name, values, otherwise) {
  const node = { value: "byChoice", name };
  if (values !== undefined) node.values = values;
  if (otherwise !== undefined) node.otherwise = otherwise;
  return node;
}

/**
 * One of two entries, chosen by how far one of the design's colours stands off another: `then` when the colour of `role`
 * has at least the WCAG contrast given with that of another role, else `otherwise`. It is resolved from the design's
 * colours alone, so only that entry is reached. It can be used wherever `lookup` can, `then` and `otherwise` being what a
 * lookup's entries can be. In JSON, `{ value: 'byContrast', role, against, then, otherwise }`.
 * @param {string} role  a colour slot
 * @param {Record<string, number>} against  the other colour slot, and the contrast from 1 to 21, such as `{ ink: 9 }`
 * @param {any} then
 * @param {any} otherwise
 * @returns {import('./types.js').ValueNode}
 */
export function byContrast(role, against, then, otherwise) {
  return { value: "byContrast", role, against, then, otherwise };
}

/** whether a param's value can be looked up: a string, a number or a boolean */
const scalar = (x) =>
  typeof x === "string" || typeof x === "boolean" || typeof x === "number";

/**
 * How a lookup chooses from params: `{ found: 'entry', key, node }`, `{ found: 'otherwise', node }`, or, when nothing is
 * chosen, `{ found: 'missing' }`, `{ found: 'unmatched', given }` or `{ found: 'refused', given }` (a value that isn't a
 * string, a number or a boolean)
 */
export function lookupEntry(v, params) {
  const given = own(params, v.name);
  const fallback = (none) =>
    v.otherwise !== undefined
      ? { found: "otherwise", node: v.otherwise }
      : none;
  if (given === undefined) return fallback({ found: "missing" });
  if (!scalar(given)) return { found: "refused", given };
  const key = String(given);
  if (Object.hasOwn(v.values, key))
    return { found: "entry", key, node: v.values[key] };
  return fallback({ found: "unmatched", given });
}

/** the entry a lookup chooses, as lookupEntry gives it; throws when it chooses none */
export function lookupChosen(v, params) {
  const e = lookupEntry(v, params);
  if (e.found === "missing")
    throw new Error(`no value supplied for param "${v.name}"`);
  if (e.found === "refused")
    throw new Error(
      `param "${v.name}" is looked up, so it must be a string, a number or a boolean, not ${JSON.stringify(e.given)}`,
    );
  if (e.found === "unmatched")
    throw new Error(
      `param "${v.name}" is ${JSON.stringify(e.given)}, which no entry of its lookup matches`,
    );
  return e;
}
export const isLookup = (v) =>
  v !== null &&
  typeof v === "object" &&
  !Array.isArray(v) &&
  v.value === "lookup";
export const isByVariant = (v) =>
  v !== null &&
  typeof v === "object" &&
  !Array.isArray(v) &&
  v.value === "byVariant";
export const isByChoice = (v) =>
  v !== null &&
  typeof v === "object" &&
  !Array.isArray(v) &&
  v.value === "byChoice";
export const isByContrast = (v) =>
  v !== null &&
  typeof v === "object" &&
  !Array.isArray(v) &&
  v.value === "byContrast";
/** whether a value is chosen by the design, before anything is drawn: a byChoice or a byContrast */
export const isByDesign = (v) => isByChoice(v) || isByContrast(v);
/** whether a value is a table: a lookup, a byVariant, a byChoice or a byContrast, which can stand for a node */
export const isTable = (v) => isLookup(v) || isByVariant(v) || isByDesign(v);
/** every entry of a table, `then` and `otherwise` included */
export const tableEntries = (v) => [
  ...(v.values && typeof v.values === "object" ? Object.values(v.values) : []),
  ...(v.then === undefined ? [] : [v.then]),
  ...(v.otherwise === undefined ? [] : [v.otherwise]),
];

// the nodes a byVariant, byChoice or byContrast chose, in a look made for one variant (forVariant) or design (forDesign):
// node → the keys from the table to it, such as ["values", "art"], so errors and geometry name its place in the look as written
const CHOSEN = new WeakMap();
export const markChosen = (node, keys) => CHOSEN.set(node, keys);
/** the keys from a byVariant, byChoice or byContrast to the node it chose, or none for any other node */
export const chosenKeys = (node) => CHOSEN.get(node) ?? [];

// what cycle and step count by: the names in a config, and the counters the patterns keep (i along the repetition,
// j the row, k the copy, d the depth, p the triangle's orientation), or a layout's text (l the line, k the copy)
export const COUNTS = {
  column: (x) => x.i,
  row: (x) => x.j,
  checker: (x) => (x.i ?? 0) + (x.j ?? 0),
  copy: (x) => x.k,
  depth: (x) => x.d,
  orientation: (x) => x.p,
  line: (x) => x.l,
};
const counter = (v, kind) => {
  if (!Object.hasOwn(COUNTS, v.by ?? ""))
    throw new Error(
      v.by === undefined
        ? `${kind} needs "by": what to count by, one of ${Object.keys(COUNTS).join(", ")}`
        : `"${v.by}" is not something to ${kind} by; use one of ${Object.keys(COUNTS).join(", ")}`,
    );
  // a number worked out for each piece of a cut counts the pieces, whatever it is said to count by
  return (x) => x.piece ?? COUNTS[v.by](x);
};

// `d` is subdivide's depth, or failing that the depth of ref recursion
const indices = (ctx) =>
  ctx.idx?.d === undefined && ctx.depth
    ? { ...ctx.idx, d: ctx.depth }
    : ctx.idx || {};

export const VALUE_KINDS = [
  "cycle",
  "pick",
  "range",
  "chance",
  "step",
  "once",
  "shared",
  "among",
  "param",
  "lookup",
  "byVariant",
  "byChoice",
  "byContrast",
];
export const isValue = (v) =>
  v !== null &&
  typeof v === "object" &&
  !Array.isArray(v) &&
  VALUE_KINDS.includes(v.value);

/**
 * Resolve a value in a context: `{ seed, key, pkey, idx, params, okey, copies }`.
 * key identifies the cell (path plus index), pkey the node regardless of cell (for once()); okey, when given, scopes a
 * keyed once (a built shape's, to that shape). copies is how many copies a built shape's part has, for among().
 */
export function resolve(v, ctx, name) {
  if (!isValue(v)) return v;
  const rand = () => rng(hash(`${ctx.seed}|${ctx.key}|${name}`))();
  switch (v.value) {
    case "cycle": {
      const by = counter(v, "cycle");
      if (!v.values?.length) throw new Error("cycle needs at least one value");
      const n = by(indices(ctx)) ?? 0,
        len = v.values.length;
      return resolve(v.values[((n % len) + len) % len], ctx, name);
    }
    case "pick":
      if (!v.values?.length) throw new Error("pick needs at least one value");
      return resolve(v.values[Math.floor(rand() * v.values.length)], ctx, name);
    case "range":
      return v.min + rand() * (v.max - v.min);
    case "chance":
      return rand() < v.probability;
    case "step": {
      const by = counter(v, "step");
      return resolve(v.from, ctx, name) + v.increment * (by(indices(ctx)) ?? 0);
    }
    case "once":
      return resolve(
        v.of,
        // a keyed once is shared across the design's layouts and patterns, or within a shape (`okey`, the shape's scope)
        {
          ...ctx,
          key: v.key === undefined ? ctx.pkey : (ctx.okey ?? "#"),
          idx: {},
        },
        v.key ?? name,
      );
    case "shared":
      return resolve(v.of, { ...ctx, key: `${ctx.ckey ?? ""}#` }, v.key);
    case "among": {
      const n = resolve(v.of, ctx, name);
      if (typeof n !== "number")
        throw new Error(`among needs a number, not ${JSON.stringify(n)}`);
      return n / ctx.copies;
    }
    case "param": {
      const given = own(ctx.params, v.name);
      if (given !== undefined) return given;
      if (v.otherwise !== undefined) return resolve(v.otherwise, ctx, name);
      throw new Error(`no value supplied for param "${v.name}"`);
    }
    case "lookup":
      return resolve(lookupChosen(v, ctx.params).node, ctx, name);
  }
  throw new Error(`"${v.value}" is not a kind of value`);
}
