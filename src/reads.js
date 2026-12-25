// What a layout reads from an item: text fields (from its text nodes), images (named by its cutouts' `content`) and params
// (from param() and lookup() anywhere in it, in the patterns its slots can draw or it places directly, or in the parts of
// the built shapes it can reach). Each read is required unless the look gives a fallback: an optional text node, a cutout
// with a child to draw without its image, a param or lookup with
// `otherwise`. A lookup's entry is chosen from params alone: when the params are known, only the chosen entry is read.
// When the images given are known, a cutout whose image covers its child reads nothing of the child.

import {
  isValue,
  isLookup,
  isByChoice,
  isByContrast,
  isByDesign,
  isTable,
  lookupEntry,
  resolve,
  tableEntries,
} from "./values.js";
import { own } from "./util.js";
import { isLayoutNode, refNames } from "./patterns.js";
import { perturbationOf, takesImage } from "./perturbations.js";
import { DEFAULTS } from "./defaults.js";
import { imagesRead } from "./images-read.js";

export const KINDS = ["text", "content", "params"];

const isObject = (x) =>
  x !== null && typeof x === "object" && !Array.isArray(x);
// a value that holds no value node: a constant, which a param's `otherwise` can report as its default
const constant = (v) =>
  Array.isArray(v)
    ? v.every(constant)
    : !isObject(v) || (!isValue(v) && Object.values(v).every(constant));

/**
 * an empty record of reads: kind → field → { required, otherwise: [the `otherwise` of each read that has one] }; a param
 * also has `values` (the keys of the lookups reading it, null when none does), `open` (a read that isn't a lookup without
 * `otherwise`), `noDefault` (a lookup with `otherwise` reads it) and `unmatched` ({ value } of a reached lookup without
 * `otherwise` that no key matches); an image also has
 * `darkness`, whether a relief reads its numbers. And, not the item's, `choices`, the
 * named choices the byChoices reached read, and `contrasts`, the byContrasts reached
 */
export const newReads = () => ({
  text: new Map(),
  content: new Map(),
  params: new Map(),
  choices: new Set(),
  contrasts: new Set(),
});
const record = (reads, kind, field) =>
  reads[kind].get(field) ||
  reads[kind]
    .set(field, {
      required: false,
      otherwise: [],
      values: null,
      open: false,
      noDefault: false,
      unmatched: undefined,
      darkness: false,
    })
    .get(field);
const add = (reads, kind, field, required, otherwise) => {
  const r = record(reads, kind, field);
  if (required) r.required = true;
  if (otherwise !== undefined) r.otherwise.push(otherwise);
  if (kind === "params") r.open = true;
};
const addKeys = (r, keys) => {
  r.values ??= [];
  for (const k of keys) if (!r.values.includes(k)) r.values.push(k);
};

/** the images that are reliefs in what a perturb moves by */
const reliefsRead = (node, reads, env) => {
  const params = env.params ?? null;
  for (const { image, optional } of imagesRead(
    node,
    env.perturbations,
    params,
  )) {
    add(reads, "content", image, !optional);
    record(reads, "content", image).darkness = true;
  }
};

// values that may differ from cell to cell: a lookup under one counts with all its entries
const PER_CELL = ["cycle", "pick", "range", "chance", "step", "shared"];
// values drawn at random
const RANDOM = ["pick", "range", "chance"];
/** whether a value holds a value drawn at random, or one a draft's design is still to choose, a byChoice or byContrast */
export const random = (v) =>
  Array.isArray(v)
    ? v.some(random)
    : isObject(v) &&
      ((isValue(v) && RANDOM.includes(v.value)) ||
        isByDesign(v) ||
        Object.values(v).some(random));

/**
 * A lookup read: records its param, its keys and whether it is required, and gives the entries it reaches. Without
 * params (null), every entry and `otherwise`; with them, the one it chooses (none when it chooses none, and a value no key
 * matches is recorded as unmatched), or, under a per-cell value (`cell`), every one
 */
function lookupReads(v, reads, params, cell) {
  const r = record(reads, "params", v.name),
    table = isObject(v.values) ? v.values : {};
  addKeys(r, Object.keys(table));
  if (v.otherwise === undefined) r.required = true;
  else {
    r.open = true;
    r.noDefault = true;
  }
  const all = tableEntries(v);
  if (params === null) return all;
  const e = lookupEntry(v, params);
  if (e.found === "unmatched" && r.unmatched === undefined)
    r.unmatched = { value: e.given };
  if (cell) return all;
  return e.node === undefined ? [] : [e.node];
}

/**
 * What a table reads and the entries it reaches: a lookup's (lookupReads); or, for a byChoice or byContrast, every entry, and what chooses it. A
 * design's are resolved before it is read, so one is met only in a look as a whole or for a draft
 */
function tableReads(v, reads, params, cell) {
  if (isLookup(v)) return lookupReads(v, reads, params, cell);
  if (isByChoice(v)) reads.choices.add(v.name);
  if (isByContrast(v)) reads.contrasts.add(v);
  return tableEntries(v);
}

/**
 * the params a value reads: a param, a lookup and the entries it reaches (see lookupReads), and anything inside a value
 * node, an array or an object
 */
function valueReads(v, reads, params = null, cell = false) {
  if (Array.isArray(v)) {
    for (const x of v) valueReads(x, reads, params, cell);
    return;
  }
  if (!isObject(v)) return;
  if (v.value === "param" && isValue(v)) {
    add(reads, "params", v.name, v.otherwise === undefined, v.otherwise);
    if (v.otherwise !== undefined) valueReads(v.otherwise, reads, params, cell);
    return;
  }
  if (isTable(v)) {
    for (const e of tableReads(v, reads, params, cell))
      valueReads(e, reads, params, cell);
    return;
  }
  const inner = cell || (isValue(v) && PER_CELL.includes(v.value));
  for (const [k, x] of Object.entries(v))
    if (k !== "value") valueReads(x, reads, params, inner);
}

// the look's built shapes, the motifs an open pattern can draw and the windows a cutout can take, when none are given
const NO_SHAPES = { built: {}, motifs: [], windows: () => [] };

/**
 * The shapes a shape value can name: a name (`$motif`, every motif), every name a per-cell value can give, the entry a
 * lookup chooses (every entry without params or under a per-cell value), and for a param the shape the item's value names,
 * or without params every built shape
 */
function shapeNames(v, params, cell, shapes) {
  if (typeof v === "string") return v === "$motif" ? shapes.motifs : [v];
  if (Array.isArray(v))
    return v.flatMap((x) => shapeNames(x, params, cell, shapes));
  if (!isObject(v) || !isValue(v)) return [];
  if (v.value === "param") {
    if (params === null) return Object.keys(shapes.built);
    const given = own(params, v.name);
    if (given !== undefined) return typeof given === "string" ? [given] : [];
    return v.otherwise === undefined
      ? []
      : shapeNames(v.otherwise, params, cell, shapes);
  }
  if (isTable(v)) {
    if (params === null || cell || !isLookup(v))
      return tableEntries(v).flatMap((x) =>
        shapeNames(x, params, cell, shapes),
      );
    const e = lookupEntry(v, params);
    return e.node === undefined ? [] : shapeNames(e.node, params, cell, shapes);
  }
  const inner = cell || PER_CELL.includes(v.value);
  // a key or a counter is a name of its own, not a shape's
  return Object.entries(v).flatMap(([k, x]) =>
    ["value", "key", "by"].includes(k)
      ? []
      : shapeNames(x, params, inner, shapes),
  );
}

/**
 * What a shape reads, wherever it is reached: the options of each of a built shape's parts, and the shapes those parts
 * name. A part's `when` is read; with params, one without a value drawn at random is resolved by them, and a part it
 * leaves out is read no further. Parts never vary from cell to cell.
 */
function shapeReads(name, reads, params, shapes, seen = new Set()) {
  if (!Object.hasOwn(shapes.built, name) || seen.has(name)) return;
  seen.add(name);
  for (const part of shapes.built[name].parts) {
    if (part.when !== undefined) {
      valueReads(part.when, reads, params);
      if (params !== null && !random(part.when)) {
        let kept;
        try {
          kept = !!resolve(
            part.when,
            { seed: "", key: "", pkey: "", idx: {}, params },
            "when",
          );
        } catch {
          kept = false;
        }
        if (!kept) continue;
      }
    }
    for (const [k, x] of Object.entries(part))
      if (k !== "when" && k !== "key") valueReads(x, reads, params);
    for (const n of shapeNames(part.shape, params, false, shapes))
      shapeReads(n, reads, params, shapes, seen);
  }
}

/**
 * the reads of what a pattern's region holds: a pattern node, a layout node, or a table standing for one, which reads its
 * param or choice; with params known, a lookup reads only the entry it chooses
 */
function regionReads(node, reads, env, seen) {
  if (Array.isArray(node)) {
    for (const x of node) regionReads(x, reads, env, seen);
    return;
  }
  if (isTable(node)) {
    for (const e of tableReads(node, reads, env.params ?? null, false))
      regionReads(e, reads, env, seen);
    return;
  }
  if (isLayoutNode(node)) {
    // a `when` inside a pattern isn't resolved: everything inside it is read
    layoutReads(
      node,
      reads,
      { ...env, reached: () => true, refsSeen: seen },
      "L",
    );
    return;
  }
  patternReads(node, reads, env, seen);
}

/**
 * the params a pattern reads, and those of every pattern it draws with ref, every slot the layout nodes in its regions
 * fill and every built shape a `shape` node can draw; a `when` in a pattern isn't resolved. `env`: `{ library,
 * patterns(slot), params, shapes }`
 */
function patternReads(node, reads, env, seen) {
  const params = env.params ?? null;
  if (Array.isArray(node)) {
    for (const x of node) patternReads(x, reads, env, seen);
    return;
  }
  if (!isObject(node)) return;
  if (isValue(node)) return valueReads(node, reads, params);
  if (node.type === "ref")
    for (const name of refNames(node.name, { params }))
      if (!seen.has(name)) {
        seen.add(name);
        patternReads(own(env.library, name), reads, env, seen);
      }
  // a shape node's kind: the parts of every built shape it can name
  if (node.type === "shape")
    for (const n of shapeNames(
      node.kind,
      params,
      false,
      env.shapes ?? NO_SHAPES,
    ))
      shapeReads(n, reads, params, env.shapes ?? NO_SHAPES);
  for (const [k, x] of Object.entries(node))
    if (k === "child" || k === "children") regionReads(x, reads, env, seen);
    // a perturbation's settings are values and what holes hold, whatever they are called
    else if (k === "settings") settingsReads(node, reads, env, seen);
    else patternReads(x, reads, env, seen);
}

/**
 * what the settings of a perturb read: the params of its values, the images that are reliefs in what it moves by, and what a hole's outline and the node it holds read, as a
 * shape's kind and a region's child do
 */
function settingsReads({ name, settings = {} }, reads, env, seen = new Set()) {
  if (!isObject(settings)) return;
  const params = env.params ?? null,
    shapes = env.shapes ?? NO_SHAPES;
  reliefsRead({ name, settings }, reads, env);
  // a table's entries may be nodes
  for (const x of Object.values(settings)) regionReads(x, reads, env, seen);
  for (const n of shapesOfHoles(
    { name, settings },
    shapes.perturbations,
    params,
  ))
    shapeReads(n, reads, params, shapes);
}
/**
 * The shapes a perturb's holes can have: the names written in its settings but those of images, and the defaults of those not given. `mine`
 * are the look's own perturbations; with `params`, a lookup gives only the entry it chooses
 */
export function shapesOfHoles({ name, settings = {} }, mine, params = null) {
  const defaults = perturbationOf(name, mine)?.settings ?? {};
  return [
    ...Object.entries(settings).flatMap(([s, x]) =>
      takesImage(name, s, mine) ? [] : refNames(x, { params }),
    ),
    ...Object.entries(defaults).flatMap(([s, x]) =>
      typeof x === "string" && own(settings, s) === undefined ? [x] : [],
    ),
  ];
}

/** what a layout node in a child's place reads: a table standing for one reads its param or choice and the entries it reaches */
function childReads(node, reads, env, path) {
  if (!isTable(node)) return layoutReads(node, reads, env, path);
  for (const e of tableReads(node, reads, env.params ?? null, false))
    childReads(e, reads, env, path);
  return reads;
}

/**
 * What fills a fill, border or panels node: the names of its slots, and `{ pattern: name }` for each pattern it places
 * directly; one named by a value gives every name `refNames` finds with the params
 */
const fillings = (node, params) =>
  (node.type === "panels" ? node.slots : [node]).flatMap((x) =>
    typeof x === "string"
      ? [x]
      : x.pattern === undefined
        ? [x.slot]
        : refNames(x.pattern, { params }).map((pattern) => ({ pattern })),
  );

/** what a cutout's child reads: a fill's options and pattern, any other node as a child, or a table choosing either */
function cutoutChildReads(x, reads, env, path, filled) {
  if (isTable(x)) {
    for (const e of tableReads(x, reads, env.params ?? null, false))
      cutoutChildReads(e, reads, env, path, filled);
    return;
  }
  if (!isObject(x)) return;
  if (x.type === "perturb") {
    settingsReads(x, reads, env);
    cutoutChildReads(x.child, reads, env, path, filled);
  } else if (x.type === "fill") {
    for (const [ck, cx] of Object.entries(x))
      if (!["type", "when", "slot"].includes(ck))
        valueReads(cx, reads, env.params ?? null);
    filled(x);
  } else childReads(x, reads, env, `${path}/c`);
}

/**
 * Records what a layout node reads, in look order. `env`: `{ reached(node, path) → whether a node with `when` is drawn,
 * patterns(filling) → the pattern nodes a slot, by its name, may draw, or the one `{ pattern: name }` names, library,
 * params, content, shapes }`; `content`: the images given, by name (none to read every cutout's child); `shapes`:
 * `{ built (name → built shape), motifs (the shapes `$motif` can be), windows(slot) → the shapes a cutout's window can
 * be, perturbations, the look's own }`, `params` null to read every entry of every
 * lookup, `bends` the perturbs round the node, `perturbations` the look's own. Paths are renderLayout's, so `when` resolves as it is drawn.
 */
export function layoutReads(node, reads, env, path = "L") {
  if (!isObject(node)) return reads;
  const params = env.params ?? null;
  // a perturb adds nothing to its fill's path, and its settings are read when the fill is drawn
  if (node.type === "perturb") {
    const bends = [...(env.bends ?? []), node];
    return childReads(node.child, reads, { ...env, bends }, path);
  }
  // a node's `when` is read whether or not it is true; what is inside is read only when it is
  if (node.when !== undefined) {
    valueReads(node.when, reads, params);
    if (!env.reached(node, path)) return reads;
  }
  if (env.bends) {
    for (const bend of env.bends) settingsReads(bend, reads, env);
    env = { ...env, bends: undefined };
  }
  if (node.type === "text")
    add(
      reads,
      "text",
      node.field,
      (node.optional ?? DEFAULTS.text.optional) !== true,
    );
  if (node.type === "cutout" && node.content !== undefined)
    add(reads, "content", node.content, !node.child);
  // a cutout whose image covers it doesn't draw its child, so nothing inside the child is read; a contained image is drawn
  // over the child
  const imageShown =
    node.type === "cutout" &&
    node.content !== undefined &&
    node.fit !== "contain" &&
    given("content", own(env.content, node.content));
  const shapes = env.shapes ?? NO_SHAPES;
  // a cutout's shape: those its own can name, or the window the design takes (for a draft, every window)
  if (node.type === "cutout")
    for (const n of node.shape !== undefined
      ? shapeNames(node.shape, params, false, shapes)
      : shapes.windows(node.windowSlot || DEFAULTS.cutout.windowSlot))
      shapeReads(n, reads, params, shapes);
  // the patterns that fill a node; inside a pattern's region, each slot and each pattern placed directly is read once
  const filled = (x) => {
    for (const s of fillings(x, params)) filling(s);
  };
  const filling = (s) => {
    const key = typeof s === "string" ? `slot ${s}` : `pattern ${s.pattern}`;
    if (env.slotsRead) {
      if (env.slotsRead.has(key)) return;
      env.slotsRead.add(key);
    }
    for (const p of env.patterns(s)) {
      const refsSeen = new Set();
      patternReads(
        p,
        reads,
        { ...env, slotsRead: env.slotsRead ?? new Set(), refsSeen },
        refsSeen,
      );
    }
  };
  for (const [k, x] of Object.entries(node)) {
    if (["type", "when", "anchor", "field", "content", "optional"].includes(k))
      continue;
    if (k === "child") {
      // a cutout draws a fill node's slot itself, never its when; a lookup may choose that fill, or any other child
      if (node.type === "cutout") {
        if (!imageShown) cutoutChildReads(x, reads, env, path, filled);
      } else childReads(x, reads, env, `${path}/b`);
    } else if (k === "children")
      x.forEach((c, i) => {
        childReads(c, reads, env, `${path}+${i}`);
      });
    else if (k === "parts")
      x.forEach(([size, c, opts], i) => {
        valueReads(size, reads, params);
        if (opts?.min !== undefined) valueReads(opts.min, reads, params);
        childReads(c, reads, env, `${path}/${i}`);
      });
    else if (k === "corner" && isObject(x))
      // a corner inside a pattern shares its refs, so a ref back to that pattern is read once
      regionReads(x, reads, env, env.refsSeen ?? new Set());
    else valueReads(x, reads, params);
  }
  if (["fill", "border", "panels"].includes(node.type)) filled(node);
  return reads;
}

/**
 * every read of a layout node, as if every `when` were true, every slot could draw any of its patterns, every lookup
 * any of its entries, every cutout without a shape of its own any window, and every kind given by `param` any built shape
 */
export const allReads = (
  node,
  patterns,
  library,
  reads = newReads(),
  shapes = NO_SHAPES,
  perturbations = undefined,
) =>
  layoutReads(node, reads, {
    perturbations,
    reached: () => true,
    patterns,
    library,
    params: null,
    shapes,
  });

/**
 * The reads of a layout node drawn with one design: the nodes whose `when` is true for its seed and the params given, the
 * entries its lookups choose by those params, the pattern the design chose for each slot and those placed directly
 * (`pattern`, given a slot's name or `{ pattern: name }`), the window it chose for each
 * cutout (`shapes.windows`) and the child of each cutout whose image isn't in `content`. A `when` that can't be resolved
 * (it reads a param that isn't given) draws nothing inside it.
 */
export const designReads = (
  node,
  {
    seed,
    params,
    content,
    pattern,
    library,
    shapes = NO_SHAPES,
    perturbations,
  },
) =>
  layoutReads(node, newReads(), {
    perturbations,
    params,
    content,
    shapes,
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
    patterns: (s) => [pattern(s)],
    library,
  });

/**
 * The reads of a layout node for a draft, an item without a design: the entries its lookups choose by the params given,
 * every pattern its slots allow, every window and motif, and the child of each cutout whose image isn't in
 * `content`. A `when` without a value drawn at random is resolved by the params, as a design's is; one with such a value may be true, so what is inside it is read.
 */
export const draftReads = (
  node,
  { params, content, patterns, library, shapes = NO_SHAPES, perturbations },
) =>
  layoutReads(node, newReads(), {
    perturbations,
    params,
    content,
    shapes,
    reached: (n, path) => {
      if (random(n.when)) return true;
      try {
        return !!resolve(
          n.when,
          { seed: "", key: path, pkey: path, idx: {}, params },
          "when",
        );
      } catch {
        return false;
      }
    },
    patterns,
    library,
  });

// a key JSON and JavaScript order first: a whole number from 0, written plainly
const indexKey = (k) => /^(0|[1-9]\d*)$/.test(k) && Number(k) <= 4294967294;
/** a param's keys as `reads` gives them: whole numbers from 0 written plainly first, ascending, then the rest in order */
const ordered = (keys) => [
  ...keys.filter(indexKey).sort((a, b) => Number(a) - Number(b)),
  ...keys.filter((k) => !indexKey(k)),
];

/**
 * reads as plain data: kind → field → { required } (params also `default`, when every read's `otherwise` is one constant
 * and no lookup with `otherwise` reads it; `values`, the keys of the lookups reading it; `closed`, when every read is a
 * lookup without `otherwise`; an image also `darkness`, when a relief reads its numbers)
 */
export function readsData(reads) {
  const out = {};
  for (const kind of KINDS) {
    out[kind] = {};
    for (const [field, rec] of reads[kind]) {
      const { required, otherwise } = rec;
      const r = { required };
      if (rec.darkness) r.darkness = true;
      if (
        kind === "params" &&
        !required &&
        !rec.noDefault &&
        otherwise.every(constant) &&
        otherwise.every(
          (o) => JSON.stringify(o) === JSON.stringify(otherwise[0]),
        )
      )
        r.default = otherwise[0];
      if (kind === "params" && rec.values) {
        r.values = ordered(rec.values);
        if (!rec.open) r.closed = true;
      }
      out[kind][field] = r;
    }
  }
  return out;
}

/** reads of several alternatives as one: every field any of them reads, required if any requires it */
export function unionReads(list) {
  const out = newReads();
  for (const reads of list) {
    for (const name of reads.choices) out.choices.add(name);
    for (const v of reads.contrasts) out.contrasts.add(v);
    for (const kind of KINDS)
      for (const [field, r] of reads[kind]) {
        const o = record(out, kind, field);
        if (r.required) o.required = true;
        if (r.darkness) o.darkness = true;
        o.otherwise.push(...r.otherwise);
        if (r.values) addKeys(o, r.values);
        if (r.open) o.open = true;
        if (r.noDefault) o.noDefault = true;
        if (o.unmatched === undefined) o.unmatched = r.unmatched;
      }
  }
  return out;
}

/** whether a field is given: text and images as a string other than "", a param as any value */
export const given = (kind, value) =>
  kind === "params" ? value !== undefined : value != null && value !== "";
