// What a layout reads from an item: text fields (from its text nodes), images (named by its cutouts' `content`) and params
// (from param() anywhere in it, or in the patterns its slots can draw). Each read is required unless the look gives a
// fallback: an optional text node, a cutout with a child to draw without its image, a param with `otherwise`.

import { isValue, resolve } from "./values.js";
import { own } from "./util.js";

export const KINDS = ["text", "content", "params"];

const isObject = (x) =>
  x !== null && typeof x === "object" && !Array.isArray(x);
// a value that holds no value node: a constant, which a param's `otherwise` can report as its default
const constant = (v) =>
  Array.isArray(v)
    ? v.every(constant)
    : !isObject(v) || (!isValue(v) && Object.values(v).every(constant));

/** an empty record of reads: kind → field → { required, otherwise: [the `otherwise` of each read that has one] } */
export const newReads = () => ({
  text: new Map(),
  content: new Map(),
  params: new Map(),
});
const add = (reads, kind, field, required, otherwise) => {
  const r =
    reads[kind].get(field) ||
    reads[kind].set(field, { required: false, otherwise: [] }).get(field);
  if (required) r.required = true;
  if (otherwise !== undefined) r.otherwise.push(otherwise);
};

/** the params a value reads: a param, and anything inside a value node, an array or an object */
function valueReads(v, reads) {
  if (Array.isArray(v)) {
    for (const x of v) valueReads(x, reads);
    return;
  }
  if (!isObject(v)) return;
  if (v.value === "param" && isValue(v)) {
    add(reads, "params", v.name, v.otherwise === undefined, v.otherwise);
    if (v.otherwise !== undefined) valueReads(v.otherwise, reads);
    return;
  }
  for (const [k, x] of Object.entries(v))
    if (k !== "value") valueReads(x, reads);
}

/** the params a pattern reads, and those of every pattern it draws with ref */
function patternReads(node, reads, library, seen) {
  if (Array.isArray(node)) {
    for (const x of node) patternReads(x, reads, library, seen);
    return;
  }
  if (!isObject(node)) return;
  if (isValue(node)) return valueReads(node, reads);
  if (
    node.type === "ref" &&
    typeof node.name === "string" &&
    !seen.has(node.name)
  ) {
    seen.add(node.name);
    patternReads(own(library, node.name), reads, library, seen);
  }
  for (const x of Object.values(node)) patternReads(x, reads, library, seen);
}

/**
 * Records what a layout node reads, in look order. `env`: `{ reached(node, path) → whether a node with `when` is drawn,
 * patterns(slot) → the pattern nodes a slot may draw, library }`. Paths are renderLayout's, so `when` resolves as it is drawn.
 */
export function layoutReads(node, reads, env, path = "L") {
  if (!isObject(node)) return reads;
  // a node's `when` is read whether or not it is true; what is inside is read only when it is
  if (node.when !== undefined) {
    valueReads(node.when, reads);
    if (!env.reached(node, path)) return reads;
  }
  if (node.type === "text")
    add(reads, "text", node.field, node.optional !== true);
  if (node.type === "cutout" && node.content !== undefined)
    add(reads, "content", node.content, !node.child);
  const slot = (s) => {
    for (const p of env.patterns(s))
      patternReads(p, reads, env.library, new Set());
  };
  for (const [k, x] of Object.entries(node)) {
    if (["type", "when", "anchor", "field", "content", "optional"].includes(k))
      continue;
    if (k === "child") {
      // a cutout draws its fill node's slot itself, never its when
      if (node.type === "cutout") {
        for (const [ck, cx] of Object.entries(x || {}))
          if (!["type", "when", "slot"].includes(ck)) valueReads(cx, reads);
        if (x) slot(x.slot);
      } else layoutReads(x, reads, env, `${path}/b`);
    } else if (k === "children")
      x.forEach((c, i) => {
        layoutReads(c, reads, env, `${path}+${i}`);
      });
    else if (k === "parts")
      x.forEach(([size, c, opts], i) => {
        valueReads(size, reads);
        if (opts?.min !== undefined) valueReads(opts.min, reads);
        layoutReads(c, reads, env, `${path}/${i}`);
      });
    else if (k === "corner" && isObject(x))
      patternReads(x, reads, env.library, new Set());
    else valueReads(x, reads);
  }
  if (node.type === "fill" || node.type === "border") slot(node.slot);
  if (node.type === "panels") for (const s of node.slots) slot(s);
  return reads;
}

/** every read of a layout node, as if every `when` were true and every slot could draw any of its patterns */
export const allReads = (node, patterns, library, reads = newReads()) =>
  layoutReads(node, reads, { reached: () => true, patterns, library });

/**
 * The reads of a layout node drawn with one design: the nodes whose `when` is true for its seed and the params given, and
 * the pattern the design chose for each slot. A `when` that can't be resolved (it reads a param that isn't given) draws
 * nothing inside it.
 */
export const designReads = (node, { seed, params, pattern, library }) =>
  layoutReads(node, newReads(), {
    reached: (n, path) => {
      try {
        return !!resolve(
          n.when,
          { seed: String(seed), key: path, pkey: path, idx: {}, params },
          "when",
        );
      } catch {
        return false;
      }
    },
    patterns: (slot) => [pattern(slot)],
    library,
  });

/** reads as plain data: kind → field → { required } (params also `default`, when every read's `otherwise` is one constant) */
export function readsData(reads) {
  const out = {};
  for (const kind of KINDS) {
    out[kind] = {};
    for (const [field, { required, otherwise }] of reads[kind]) {
      const r = { required };
      if (
        kind === "params" &&
        !required &&
        otherwise.every(constant) &&
        otherwise.every(
          (o) => JSON.stringify(o) === JSON.stringify(otherwise[0]),
        )
      )
        r.default = otherwise[0];
      out[kind][field] = r;
    }
  }
  return out;
}

/** reads of several alternatives as one: every field any of them reads, required if any requires it */
export function unionReads(list) {
  const out = newReads();
  for (const reads of list)
    for (const kind of KINDS)
      for (const [field, r] of reads[kind]) {
        add(out, kind, field, r.required);
        out[kind].get(field).otherwise.push(...r.otherwise);
      }
  return out;
}

/** whether a field is given: text and images as a string other than "", a param as any value */
export const given = (kind, value) =>
  kind === "params" ? value !== undefined : value != null && value !== "";
