// A generator: the user's look. Their palette plus their chosen motifs, window shapes, patterns and layouts.
// compose() gives the items of a collection designs; draw() renders an item with its design into any of the generator's layouts.

import { hash, rng } from "./random.js";
import { own, deepFreeze, optionsOf } from "./util.js";
import { colourScheme, textColourOf } from "./colour.js";
import { PATTERNS, PATTERN_SHAPES, patternNamed, isOpen } from "./catalogue.js";
import {
  checkConfig,
  britishSpelling,
  britishKeys,
  britishPalette,
  namesIn,
  counterProblem,
  leaves,
} from "./validate.js";
import { SHAPES, checkShape, shapeCommands } from "./geometry.js";
import { isBuilt, checkBuiltShapes, shapesFor } from "./shapes.js";
import { renderLayout, slotsOf, regionSlots } from "./layouts.js";
import { isValue, isLookup } from "./values.js";
import { refNames } from "./patterns.js";
import {
  checkItem,
  checkItems,
  itemName,
  imagePath,
  imageDataUrl,
  imageSize,
  imageSrc,
  imageValueError,
  plainContent,
  srcContent,
} from "./collection.js";
import {
  KINDS,
  allReads,
  designReads,
  draftReads,
  newReads,
  readsData,
  unionReads,
  given as isGiven,
} from "./reads.js";
import { versionMismatch } from "./version.js";
import { DEFAULTS } from "./defaults.js";

// each generator's composeSeeds, for the module function of that name
const SEEDS = new WeakMap();
// each generator's look sizes, for changes to resolve another generator's default size
const SIZES = new WeakMap();
// the generators whose look has a palette, for changes to know whether another generator can draw
const COLOURED = new WeakSet();
// each generator's fixed designs, layout → design, for changes to know which layouts another generator fixes
const FIXED = new WeakMap();
// the error of a call that needs colours, in a look without a palette
const NO_PALETTE = "the look has no palette";

/**
 * Internal, not part of the package's API: designs for `{ seed, pinned }` items (or bare seeds), each composed after the
 * items before it, with pinned fields fixed. This is moquette 0.1's compose(items); the CLI and the documentation's
 * pictures use it for items with pinned fields.
 * @param {import('./types.js').Generator} generator
 * @param {Array<{ seed: string | number, pinned?: Partial<import('./types.js').Design> } | string | number>} items
 * @returns {import('./types.js').Design[]}
 */
export function composeSeeds(generator, items) {
  const fn = SEEDS.get(generator);
  if (!fn)
    throw new Error("composeSeeds needs a generator from createGenerator");
  return fn(items);
}

// an item never repeats its predecessor's choice when there is another; with `counts` (look.spread, the default) it also
// picks among the options used least so far, so choices are spread evenly over a sequence; one random draw breaks the tie
const pickFrom = (R, list, avoid, counts) => {
  let pool =
    list.length > 1 && avoid !== undefined
      ? list.filter((x) => x !== avoid)
      : list;
  if (counts) {
    const least = Math.min(...pool.map((x) => counts.get(x) || 0));
    pool = pool.filter((x) => (counts.get(x) || 0) === least);
  }
  return pool[Math.floor(R() * pool.length)];
};
const tally = (counts, key, value) => {
  const m = counts.get(key) || counts.set(key, new Map()).get(key);
  m.set(value, (m.get(value) || 0) + 1);
  return m;
};
// the bytes of a data: URL, base64 (percent-decoded first, as toPng reads it) or percent-encoded; null if it can't be
// decoded
const dataUrlBytes = (url) => {
  const m = /^data:([^,]*),(.*)$/is.exec(url);
  if (!m) return null;
  try {
    const raw = /;base64$/i.test(m[1])
      ? atob(decodeURIComponent(m[2]).replace(/\s+/g, ""))
      : m[2].replace(/%([0-9a-f]{2})/gi, (_, h) =>
          String.fromCharCode(Number.parseInt(h, 16)),
        );
    return Uint8Array.from(raw, (c) => c.charCodeAt(0) & 0xff);
  } catch {
    return null;
  }
};
// draw's image for a cutout, { href, size }: a value with a scheme or starting with / written as given; a path beside the
// collection read with options.images, once per drawing, its bytes written as a data: URL, its string as given, or the
// href of { href, size }. `size`, the image's [width, height], only for an image with a show: read from the bytes'
// header (a path's or a data: URL's), or given by images. `who` names the item
const imageOf = (who, opts) => {
  const asWritten = opts[PATHS_AS_WRITTEN] === true,
    read = new Map(),
    dataSizes = new Map();
  // what images gives for a path: { href, bytes } or { href, size }, or { href } for a URL
  const got = (at, path) => {
    if (read.has(path)) return read.get(path);
    if (opts.images == null)
      throw new Error(`${at}; give draw's images to read it`);
    let given;
    try {
      given = opts.images(path);
    } catch (e) {
      throw new Error(`${at}; images can't read it: ${e?.message ?? e}`);
    }
    let out;
    if (typeof given === "string" && given !== "") out = { href: given };
    else if (given instanceof Uint8Array) {
      const href = imageDataUrl(given);
      if (!href)
        throw new Error(
          `${at}; its bytes aren't a PNG, JPEG or GIF, the types draw takes`,
        );
      out = { href, bytes: given };
    } else if (isObject(given) && "href" in given) {
      if (typeof given.href !== "string" || given.href === "")
        throw new Error(
          `${at}; images gave { href, size } with href ${JSON.stringify(given.href) ?? String(given.href)}: give a URL`,
        );
      if (!isSize(given.size))
        throw new Error(
          `${at}; images gave { href, size } with size ${JSON.stringify(given.size) ?? String(given.size)}: give [width, height], numbers above 0`,
        );
      out = { href: given.href, size: given.size };
    } else
      throw new Error(
        `${at}; images gave ${given == null || given === "" ? "nothing" : /^[aeiou]/.test(typeof given) ? `an ${typeof given}` : `a ${typeof given}`} for it: give a Uint8Array, a URL or { href, size }`,
      );
    read.set(path, out);
    return out;
  };
  // the image's size from its bytes, refused naming the image (`at`) if it can't be read or the JPEG is turned
  const sizeOf = (at, bytes) => {
    const r = imageSize(bytes);
    if (r.why) throw new Error(`${at}; ${r.why}`);
    return r.size;
  };
  return (field, value) => {
    const src = imageSrc(value),
      show = typeof value === "string" ? null : value.show;
    const path = imagePath(src);
    const named = `${who}: image ${JSON.stringify(field)}`;
    if (path === null || asWritten) {
      if (!show || path !== null) return { href: src };
      // a data: URL, the only value besides a path a show is allowed with; its size read once a drawing, as a path's
      const at = `${named} is a data: URL`;
      if (!dataSizes.has(src)) {
        const bytes = dataUrlBytes(src);
        if (!bytes) throw new Error(`${at}; it can't be decoded`);
        dataSizes.set(src, sizeOf(at, bytes));
      }
      return { href: src, size: dataSizes.get(src) };
    }
    const at = `${named} is a path beside the collection, ${path}`;
    const r = got(at, path);
    if (!show) return { href: r.href };
    if (r.size) return { href: r.href, size: r.size };
    if (!r.bytes)
      throw new Error(
        `${at}; it has a show, so draw needs its size: images gave a URL; give its bytes, or { href, size }`,
      );
    if (!r.measured) r.measured = sizeOf(at, r.bytes);
    return { href: r.href, size: r.measured };
  };
};
// SVG ids: an id given to draw must be a valid name. The default is built from the layout's name (with characters an id can't
// hold replaced), the size in whole pixels, and a hash of what the drawing depends on besides the generator: the layout's
// name as given, the design's fields, text, content, params, minCell and the exact size. Two different drawings from one
// generator on one page get distinct ids
const ID = /^[A-Za-z_][\w.-]*$/;
// JSON with every object's keys sorted, so equal values give equal text whatever order their keys were written in
const stable = (x) =>
  JSON.stringify(x, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((key) => [key, v[key]]),
        )
      : v,
  );
const idPrefix = (given, name, design, w, h, opts) => {
  if (given !== undefined) {
    if (!ID.test(String(given)))
      throw new Error(
        `"${given}" can't be an SVG id: use letters, digits, _ . and -, starting with a letter or _`,
      );
    return String(given);
  }
  // the seed is hashed under 0.1's name, variant, so a design gives the same ids as it did in 0.1, with either name
  const fields = Object.fromEntries(
    PINNABLE.filter((k) => k !== "seed" && design[k] !== undefined).map((k) => [
      k,
      design[k],
    ]),
  );
  fields.variant = seedOf(design);
  const drawn = hash(
    stable({
      layout: String(name),
      design: fields,
      text: opts.text || {},
      content: opts.content || {},
      params: opts.params || {},
      minCell: opts.minCell ?? 1,
      size: [w, h],
    }),
  );
  return `${String(name)
    .replace(/[^\w.-]/g, "_")
    .replace(
      /^(?![A-Za-z_])/,
      "m",
    )}-${drawn.toString(36)}-${Math.round(w)}x${Math.round(h)}`;
};
// an item of composeSeeds: { seed, pinned }, or a bare string or number as its seed; items are numbered from 1 in
// messages, as 0.1's compose did
const PINNABLE = [
  "base",
  "accents",
  "patterns",
  "windows",
  "layouts",
  "seed",
  "contrast",
];
// a design's seed: its `seed`, or the `variant` of a design saved by moquette 0.1 (the same number under its old name)
const seedOf = (design) => {
  if (design.seed !== undefined && design.variant !== undefined)
    throw new Error(
      'a design has both "seed" and "variant"; "variant" is moquette 0.1\'s name for "seed": keep one',
    );
  return design.seed !== undefined ? design.seed : design.variant;
};
const asItem = (item, i) => {
  const n = i + 1;
  if (typeof item === "string" || typeof item === "number")
    item = { seed: item };
  if (!isObject(item))
    throw new Error(`item ${n} must be an object with a seed, or a seed`);
  if (typeof item.seed !== "string" && typeof item.seed !== "number")
    throw new Error(`item ${n} needs a seed: a string or a number`);
  for (const k of Object.keys(item))
    if (k !== "seed" && k !== "pinned")
      throw new Error(`item ${n} has "${k}"; an item has only seed and pinned`);
  if (item.pinned !== undefined) {
    if (!isObject(item.pinned))
      throw new Error(`item ${n}: pinned must be an object of design fields`);
    // a pinned variant (moquette 0.1's name) is read as the seed
    if (item.pinned.variant !== undefined) {
      if (item.pinned.seed !== undefined)
        throw new Error(
          `item ${n}: pinned has both "seed" and "variant"; "variant" is moquette 0.1's name for "seed": keep one`,
        );
      item = {
        ...item,
        pinned: Object.fromEntries(
          Object.entries(item.pinned).map(([k, v]) => [
            k === "variant" ? "seed" : k,
            v,
          ]),
        ),
      };
    }
    for (const k of Object.keys(item.pinned))
      if (!PINNABLE.includes(k))
        throw new Error(
          `item ${n}: "${k}" can't be pinned; a design has ${PINNABLE.join(", ")}`,
        );
    const what = {
      patterns: "pattern slot: pattern name",
      windows: "window slot: shape name",
      layouts: "layout: alternative",
    };
    for (const [k, form] of Object.entries(what)) {
      const x = item.pinned[k];
      // false and [] pin nothing, as an absent field does
      if (x === false || (Array.isArray(x) && x.length === 0)) {
        const { [k]: _, ...rest } = item.pinned;
        item = { ...item, pinned: rest };
      } else if (x != null && !isObject(x))
        throw new Error(
          `item ${n}: pinned ${k} must be an object: { ${form} }, or false or [] for none`,
        );
    }
  }
  return item;
};
const isObject = (x) =>
  x !== null && typeof x === "object" && !Array.isArray(x);
const isId = (x) => typeof x === "string" && x !== "";
// the options of a generator's options
const OPTIONS_KEYS = ["count", "roll", "keep", "current", "at"];
// the options of a generator's geometry
const GEOMETRY_KEYS = ["size", "text", "content", "params"];
// the options of a generator's draw
const DRAW_KEYS = [
  "size",
  "id",
  "text",
  "content",
  "params",
  "inner",
  "preserveAspectRatio",
  "minCell",
  "placeholders",
  "paintText",
  "images",
];
// an internal option of draw, for changes and changesSince: a path beside the collection is written as itself and no file
// is read, so two looks are compared, not images. A registered symbol, so another copy of moquette reads it too
const PATHS_AS_WRITTEN = Symbol.for("moquette.draw.pathsAsWritten");
// the parts of a design options can keep, as the design fields each fixes
const PARTS = {
  colours: ["base", "accents", "contrast"],
  patterns: ["patterns"],
  windows: ["windows"],
  layouts: ["layouts"],
  seed: ["seed"],
};
const PART_ALIASES = { colors: "colours" };
const isSize = (s) =>
  Array.isArray(s) &&
  s.length === 2 &&
  s.every((n) => typeof n === "number" && n > 0 && Number.isFinite(n));
// one of draw's (or geometry's) text, content or params: the options' fields laid over the item's, for one drawing; a
// field given as null in the options is left out. With `strings`, every value the options give must be a string or null
const over = (mine, given, what, strings, call = "draw") => {
  if (given == null) return mine ?? undefined;
  if (!isObject(given))
    throw new Error(
      `${call}'s options.${what} must be an object of name: value`,
    );
  if (strings)
    for (const [k, v] of Object.entries(given))
      if (v !== null && typeof v !== "string")
        throw new Error(
          `${call}'s options.${what}.${k} must be a string, or null to leave it out`,
        );
  return Object.fromEntries([
    ...Object.entries(mine || {}).filter(([k]) => !Object.hasOwn(given, k)),
    ...Object.entries(given).filter(([, v]) => v !== null),
  ]);
};
// draw's (or geometry's) options.content: each value a string, { src, show } or null. draw refuses what checkCollection
// refuses in an item; geometry, which reads no file, doesn't refuse a path that leaves the collection's folder, as before
const checkContent = (given, who, call) => {
  for (const [k, v] of Object.entries(given)) {
    if (v === null) continue;
    if (typeof v !== "string" && !isObject(v))
      throw new Error(
        `${call}'s options.content.${k} must be a string or { src, show }, or null to leave it out`,
      );
    const e = imageValueError(
      `${who}: image ${JSON.stringify(k)} in ${call}'s options.content`,
      v,
      call === "draw",
    );
    if (e) throw e;
  }
};
// an item with each image in its content as its src string, as changes and changesSince give it to both generators
const srcItem = (item) =>
  isObject(item.content)
    ? { ...item, content: srcContent(item.content) }
    : item;
const isLayout = (x) => isObject(x) && typeof x.type === "string";
const isNameList = (x) =>
  Array.isArray(x) && x.every((s) => typeof s === "string");
// the keys a look may have; `sizes` gives draw a size for each layout when the item and the options give none
export const CONFIG_KEYS = [
  "palette",
  "layouts",
  "patterns",
  "motifs",
  "windows",
  "fonts",
  "slots",
  "userShapes",
  "accents",
  "rules",
  "spread",
  "sizes",
  "fixed",
  "moquette",
];
// names of user shapes and patterns: letters, digits, _, - and . (brackets and commas are kept for "tiles(star(8,3))")
const NAME = /^[\p{L}\p{N}_.-]+$/u;
const checkName = (name, what) => {
  if (!NAME.test(name))
    throw new Error(
      `${what}: "${name}" can't be a name; use letters, digits, _, - and .`,
    );
};

/**
 * Creates a generator from a look: a palette, fonts, the motifs, window shapes, patterns and layouts to use, and the size of each layout.
 * Without a palette, only what geometry needs is checked (layouts, fonts, shapes and sizes); colour slots, `patterns` and
 * `slots` are kept but neither checked nor read, designs hold only layout choices, and the calls that need colours throw.
 *
 * A look whose `moquette` names the version its designs were approved under is refused when this version may draw them
 * differently: before 1.0, when it names another minor version; from 1.0, another major version; older or newer.
 * `options.upgrading` makes the generator anyway. A look without `moquette` is never refused for its version.
 * @param {import('./types.js').GeneratorConfig} look
 * @param {import('./types.js').CreateGeneratorOptions} [opts]
 * @returns {import('./types.js').Generator}
 * @throws {Error} if the palette has fewer than accents + 3 colours, or the look names an unknown pattern, shape, colour slot or layout;
 *   if a built shape in `userShapes` has a part it refuses, names a shape that doesn't exist or reaches itself;
 *   if the look's `moquette` isn't major.minor, or names another version, naming both, unless `options.upgrading` is true;
 *   if a fixed design names a layout, colour, pattern, window or alternative the look doesn't have, or lacks a choice its
 *   layout draws, naming the layout and the field; if a layout with a fixed design reads the item (text, param, lookup, a
 *   cutout's content or an 'auto' part, in the layout, a pattern its fixed design reaches or a built shape), naming the node;
 *   if options has a key createGenerator doesn't have
 */
export function createGenerator(look, opts = {}) {
  if (!isObject(look))
    throw new Error("createGenerator needs a look: { palette, layouts, … }");
  const { upgrading = false } = optionsOf(
    opts,
    ["upgrading"],
    "createGenerator",
  );
  if (typeof upgrading !== "boolean")
    throw new Error(
      "createGenerator's options.upgrading must be true or false",
    );
  for (const k of Object.keys(look))
    if (!CONFIG_KEYS.includes(k))
      throw new Error(
        `the look has "${k}"; a look has ${CONFIG_KEYS.join(", ")}`,
      );
  if (look.moquette !== undefined) {
    const mismatch = versionMismatch(look.moquette);
    if (mismatch && !upgrading) throw new Error(mismatch);
  }
  if (look.layouts !== undefined && !isObject(look.layouts))
    throw new Error(
      "layouts must be an object: { name: layout node, or { alternative: layout node } }",
    );
  for (const k of ["motifs", "windows"])
    if (look[k] !== undefined && !isNameList(look[k]))
      throw new Error(`${k} must be a list of shape names`);
  for (const k of ["fonts", "slots", "userShapes", "sizes"])
    if (look[k] !== undefined && !isObject(look[k]))
      throw new Error(`${k} must be an object of name: value`);
  if (look.spread !== undefined && typeof look.spread !== "boolean")
    throw new Error("spread must be true or false");
  for (const [name, s] of Object.entries(look.sizes || {})) {
    if (
      !Array.isArray(s) ||
      s.length !== 2 ||
      !s.every((n) => typeof n === "number" && n > 0 && Number.isFinite(n))
    )
      throw new Error(`sizes.${name} must be [width, height], numbers above 0`);
  }
  if (look.fixed !== undefined && !isObject(look.fixed))
    throw new Error("fixed must be an object: { layout: design }");
  for (const [name, d] of Object.entries(look.fixed || {}))
    if (!isObject(d))
      throw new Error(
        `fixed.${name} must be a design: { base, accents, contrast, patterns, windows, layouts, seed }`,
      );
  // the look's fixed designs: copied, so a later change to the look doesn't reach the generator
  const fixed = Object.fromEntries(
    Object.entries(look.fixed || {}).map(([name, d]) => [
      name,
      structuredClone(d),
    ]),
  );
  const isFixed = (name) => own(fixed, name) !== undefined;
  // the look's sizes, for draw: copied, so a later change to the look doesn't reach the generator
  const lookSizes = Object.fromEntries(
    Object.entries(look.sizes || {}).map(([name, [w, h]]) => [name, [w, h]]),
  );
  // without a palette, the look's colours, patterns and slots are neither checked nor read
  const coloured = look.palette != null;
  look = coloured
    ? {
        ...look,
        palette: britishPalette(look.palette),
        layouts: britishSpelling(look.layouts),
        patterns: britishSpelling(look.patterns),
      }
    : {
        ...look,
        layouts: britishSpelling(look.layouts),
        patterns: undefined,
        slots: undefined,
      };
  for (const name of Object.keys(look.userShapes || {})) {
    if (
      Object.hasOwn(SHAPES, name) ||
      Object.hasOwn(PATTERN_SHAPES, name) ||
      /^(star|polygon)\(/.test(name)
    )
      throw new Error(
        `userShapes: "${name}" is a built-in shape; give yours another name`,
      );
    checkName(name, "userShapes");
  }
  // patterns: a list of built-in names, or { name: true (the built-in one) | a pattern of your own | { pattern, choice: false } }.
  // A pattern with `choice: false` is drawn only through ref, never chosen for a slot
  const given = look.patterns;
  if (given !== undefined && !Array.isArray(given) && !isObject(given))
    throw new Error(
      "patterns must be a list of built-in pattern names, or { name: true | pattern }",
    );
  const ownPatterns = {},
    helpers = new Set();
  if (isObject(given)) {
    for (const [name, v] of Object.entries(given)) {
      if (v === true) continue;
      if (Object.hasOwn(PATTERNS, name))
        throw new Error(
          `patterns: "${name}" is a built-in pattern; use true to choose it, or give yours another name`,
        );
      checkName(name, "patterns");
      if (isObject(v) && v.type === undefined && v.pattern !== undefined) {
        for (const k of Object.keys(v))
          if (k !== "pattern" && k !== "choice")
            throw new Error(
              `patterns.${name} has "${k}"; give a pattern node, or { pattern, choice }`,
            );
        if (typeof v.choice !== "boolean")
          throw new Error(`patterns.${name}.choice must be true or false`);
        ownPatterns[name] = v.pattern;
        if (!v.choice) helpers.add(name);
      } else ownPatterns[name] = v;
    }
  }
  checkConfig(look.layouts, ownPatterns);
  const {
    palette,
    layouts,
    accents = DEFAULTS.look.accents,
    rules,
    spread = DEFAULTS.look.spread,
  } = look;
  const scheme = coloured ? colourScheme(palette, accents, rules) : null;
  const colourSlots = coloured ? scheme.slotNames : null;

  // the look's own shapes: path commands, or built from other shapes ({ parts }), worked out for each design when drawn
  const userShapes = {},
    built = {};
  for (const [k, v] of Object.entries(look.userShapes || {}))
    if (isBuilt(v)) built[k] = v;
    else
      try {
        userShapes[k] = checkShape(k, v);
      } catch (e) {
        throw new Error(
          `${e.message}, or a shape built from others: { parts: [...] }`,
        );
      }
  const plainShapes = { ...PATTERN_SHAPES, ...userShapes };
  const rigidBuilt = checkBuiltShapes(built, plainShapes);
  // every shape by name, for checking names; a drawing gets its own, with each built shape's outline (shapesFor)
  const allShapes = { ...plainShapes, ...built };
  const shapesOf = (design, params) =>
    shapesFor(plainShapes, built, rigidBuilt, seedOf(design), params);
  const library = { ...PATTERNS, ...ownPatterns };
  // motifs fill the open patterns' shape slot; windows are the shapes a cutout may take from the design
  const motifs = look.motifs || [];
  for (const s of motifs) shapeCommands(s, allShapes);
  const windows =
    look.windows ||
    motifs.filter((s) => !["bar", "arc", "band", "lens"].includes(s));
  for (const s of windows) shapeCommands(s, allShapes);
  const fonts = look.fonts || {};
  for (const [name, f] of Object.entries(fonts)) {
    if (typeof f === "string")
      throw new Error(
        `font "${name}" is a file path: load it with loadFont (the CLI loads paths in a config for you)`,
      );
    if (f?.kind !== "moquette-font")
      throw new Error(`font "${name}" must be a font loaded with loadFont`);
  }

  // Every name a pattern or layout uses is checked now, so a misspelt colour slot, shape or ref fails here rather than when a
  // design first picks that pattern. A problem is [config path, message].
  const colourProblem = (c, path) =>
    c == null ||
    c === false ||
    (typeof c === "string" && colourSlots.includes(c))
      ? null
      : [
          path,
          `${JSON.stringify(c)} is not a colour slot here; the colour slots are ${colourSlots.join(", ")}, or null for none`,
        ];
  const shapeProblem = (kind, path) => {
    if (kind === "$motif") return null;
    try {
      shapeCommands(kind, allShapes);
      return null;
    } catch (e) {
      return [path, e.message];
    }
  };
  const problemOf = (names, seen) => {
    if (coloured)
      for (const [c, path] of names.colours) {
        const p = colourProblem(c, path);
        if (p) return p;
      }
    for (const [kind, path] of names.shapes) {
      const p = shapeProblem(kind, path);
      if (p) return p;
    }
    for (const [f, path] of names.fonts)
      if (!own(fonts, f))
        return [
          path,
          `${JSON.stringify(f)} is not one of this generator's fonts${Object.keys(fonts).length ? `: ${Object.keys(fonts).join(", ")}` : " (it has none)"}`,
        ];
    // without a palette nothing is painted, so the patterns a layout draws with ref aren't checked
    if (coloured)
      for (const [r, path] of names.refs) {
        if (typeof r !== "string" || !Object.hasOwn(library, r))
          return [
            path,
            `${JSON.stringify(r)} is not a pattern to draw with ref`,
          ];
        const p = patternProblem(r, seen);
        if (p) return p;
      }
    return null;
  };
  // the first problem in a pattern, or in a pattern it draws with ref
  const patternProblem = (name, seen = new Set()) => {
    if (seen.has(name)) return null;
    seen.add(name);
    return problemOf(namesIn(library[name], `patterns.${name}`), seen);
  };

  // by default every built-in pattern this generator can draw: open ones only when there are motifs to fill them, and only
  // those whose colour slots it has (with fewer than 3 accents, some built-in patterns use slots it lacks)
  // without a palette, none: nothing is painted
  const patterns = !coloured
    ? []
    : given === undefined
      ? Object.keys(PATTERNS).filter(
          (p) => (motifs.length || !isOpen(p, PATTERNS)) && !patternProblem(p),
        )
      : (Array.isArray(given) ? given : Object.keys(given)).filter(
          (p) => !helpers.has(p),
        );
  for (const p of patterns) {
    if (typeof p !== "string" || !Object.hasOwn(library, p))
      throw new Error(
        `patterns: ${JSON.stringify(p)} is not a built-in pattern${Array.isArray(given) ? "; to add your own, give patterns as { name: pattern }" : ""}`,
      );
    if (isOpen(p, library) && !motifs.length)
      throw new Error(
        `"${p}" needs motifs to fill it: give the generator some motifs`,
      );
  }
  for (const p of [...patterns, ...helpers]) {
    const problem = patternProblem(p);
    if (!problem) continue;
    if (Object.hasOwn(ownPatterns, p))
      throw new Error(`${problem[0]}: ${problem[1]}`);
    throw new Error(
      `patterns: the built-in pattern "${p}" can't be drawn by this generator (${problem[0]}: ${problem[1]}); leave it out${/colour slot/.test(problem[1]) ? ", or give the generator more accents" : ""}`,
    );
  }
  // every pattern a design can choose: fixed ones by name, open ones once per shape
  const expand = (list) =>
    list.flatMap((p) =>
      isOpen(p, library) ? motifs.map((s) => `${p}(${s})`) : [p],
    );
  const choices = expand(patterns);

  if (!layouts || !Object.keys(layouts).length)
    throw new Error("a generator needs at least one layout");
  const alternatives = {};
  for (const [name, l] of Object.entries(layouts)) {
    alternatives[name] = isLayout(l) ? null : Object.keys(l);
    if (
      !isLayout(l) &&
      (!alternatives[name].length || !Object.values(l).every(isLayout))
    )
      throw new Error(
        `layout "${name}" must be a layout or { name: layout, … }`,
      );
  }
  // the layouts whose alternative items' designs choose: a layout with a fixed design takes the one its design names
  const chosenAlternatives = Object.fromEntries(
    Object.entries(alternatives).filter(([name]) => !isFixed(name)),
  );
  for (const name of Object.keys(fixed))
    if (!own(layouts, name))
      throw new Error(
        `fixed.${name}: "${name}" is not one of the look's layouts`,
      );
  // the slots every layout fills, and those the layouts without a fixed design fill, which items' designs choose
  const slots = { patterns: new Set(), windows: new Set() },
    inCorners = { patterns: new Set(), windows: new Set() },
    designSlots = { patterns: new Set(), windows: new Set() };
  for (const [name, l] of Object.entries(layouts)) {
    for (const [path, one] of isLayout(l)
      ? [[`layouts.${name}`, l]]
      : Object.entries(l).map(([alt, a]) => [`layouts.${name}.${alt}`, a])) {
      slotsOf(one, slots);
      // with the slots filled inside its borders' corner patterns, which are added after the layouts' own are checked
      if (coloured) slotsOf(one, inCorners, library);
      if (!isFixed(name)) slotsOf(one, designSlots, coloured ? library : null);
      const problem = problemOf(namesIn(one, path), new Set());
      if (problem) throw new Error(`${problem[0]}: ${problem[1]}`);
    }
  }
  if (slots.windows.size && !windows.length)
    throw new Error(
      "a layout has a cutout shaped by the design: give the generator windows (or motifs)",
    );
  for (const k of ["patterns", "windows"])
    for (const x of inCorners[k]) slots[k].add(x);
  // a slot can be limited to some of the patterns, e.g. a border's slot to ones that read in a thin strip
  const slotChoices = {};
  for (const [slot, list] of Object.entries(look.slots || {})) {
    // a slot no layout uses is allowed, so a look can be reused with some of its layouts left out
    if (!isNameList(list) || !list.length)
      throw new Error(`slots.${slot} must be a list of pattern names`);
    for (const p of list)
      if (!patterns.includes(p))
        throw new Error(
          `slots: "${slot}" lists "${p}", which isn't one of this generator's patterns`,
        );
    slotChoices[slot] = expand(list);
  }
  // every pattern slot the layouts use must have patterns to choose from
  const slotList = [...slots.patterns].sort().join(", ");
  if (coloured && slots.patterns.size && !choices.length) {
    if (given !== undefined)
      throw new Error(
        `the layouts have pattern slots (${slotList}), but patterns gives none to choose${helpers.size ? " (each has choice: false)" : ""}; give the generator patterns`,
      );
    throw new Error(
      `the layouts have pattern slots (${slotList}), but no built-in pattern can be drawn by this generator: every built-in pattern needs accent slots (it has ${accents})${motifs.length ? "" : " or motifs"}; give it more accents, or patterns of its own`,
    );
  }
  for (const slot of slots.patterns)
    if (own(slotChoices, slot)?.length === 0)
      throw new Error(`slots.${slot} leaves no pattern to choose`);

  // The look's slots also include those the layout nodes in a pattern's regions fill, in any pattern a filled slot can
  // choose, through refs. A pattern that can draw a slot again, through fills, refs or other slots' patterns, is not a
  // choice for that slot, as if look.slots left it out; whether it can is judged with every pattern each slot could take
  if (coloured) {
    const baseOf = (p) => p.split("(")[0];
    const candidates = (slot) => own(slotChoices, slot) || choices;
    const inside = new Map();
    const slotsIn = (name) => {
      if (!inside.has(name))
        inside.set(name, regionSlots(library[name], library));
      return inside.get(name);
    };
    // the slots and window slots the layouts fill, and those filled inside the patterns their slots can choose
    const fromLayouts = {
      patterns: new Set(slots.patterns),
      windows: new Set(slots.windows),
    };
    const discover = (choicesOf, from = fromLayouts) => {
      const found = {
        patterns: new Set(from.patterns),
        windows: new Set(from.windows),
      };
      const todo = [...found.patterns];
      while (todo.length) {
        const slot = todo.pop();
        for (const p of choicesOf(slot)) {
          const inner = slotsIn(baseOf(p));
          for (const w of inner.windows) found.windows.add(w);
          for (const t of inner.patterns)
            if (!found.patterns.has(t)) {
              found.patterns.add(t);
              todo.push(t);
            }
        }
      }
      return found;
    };
    const first = discover(candidates);
    // the slots a pattern can draw: those filled in it, and in turn those of the patterns those slots could take
    const reach = new Map();
    const reachOf = (name) => {
      if (reach.has(name)) return reach.get(name);
      const seen = new Set(slotsIn(name).patterns),
        todo = [...seen];
      while (todo.length)
        for (const q of candidates(todo.pop()))
          for (const t of slotsIn(baseOf(q)).patterns)
            if (!seen.has(t)) {
              seen.add(t);
              todo.push(t);
            }
      reach.set(name, seen);
      return seen;
    };
    const left = {};
    for (const slot of [...first.patterns].sort()) {
      const list = candidates(slot),
        kept = list.filter((p) => !reachOf(baseOf(p)).has(slot));
      if (kept.length < list.length) left[slot] = kept;
    }
    Object.assign(slotChoices, left);
    const found = discover((slot) => own(slotChoices, slot) || choices);
    slots.patterns = found.patterns;
    slots.windows = found.windows;
    if (Object.keys(fixed).length) {
      const forDesigns = discover(
        (slot) => own(slotChoices, slot) || choices,
        designSlots,
      );
      designSlots.patterns = forDesigns.patterns;
      designSlots.windows = forDesigns.windows;
    }
    for (const slot of [...slots.patterns].sort())
      if (own(slotChoices, slot)?.length === 0)
        throw new Error(
          `the pattern slot "${slot}" has no pattern to choose: every pattern it could choose can draw "${slot}" again`,
        );
  }
  if (slots.windows.size && !windows.length)
    throw new Error(
      "a pattern has a cutout shaped by the design: give the generator windows (or motifs)",
    );
  // every slot is checked; from here on, the slots are those items' designs choose: a slot only layouts with fixed
  // designs reach isn't chosen
  if (Object.keys(fixed).length) {
    slots.patterns = designSlots.patterns;
    slots.windows = designSlots.windows;
  }

  // What each layout reads from an item, in any alternative and any pattern its slots can choose: `reads[layout]` as data,
  // and the reads of each layout as a whole, for drafts and for fields no layout reads
  const slotPatterns = (slot) =>
    !coloured
      ? []
      : [
          ...new Set(
            (own(slotChoices, slot) || choices).map((p) => p.split("(")[0]),
          ),
        ].map((p) => library[p]);
  // the shapes a layout can reach: built shapes, read wherever reached; every motif an open pattern can draw; every window
  // a cutout can take (a design's reads take its own window)
  const shapeReach = { built, motifs, windows: () => windows };
  const reads = {},
    layoutReads = {},
    altReads = {};
  const anyRead = { text: new Set(), content: new Set(), params: new Set() };
  for (const [name, l] of Object.entries(layouts)) {
    const size = own(lookSizes, name);
    // a layout with a fixed design reads nothing of the item: what would read it is refused, below
    if (isFixed(name)) {
      layoutReads[name] = newReads();
      const alts = isLayout(l) ? [] : Object.keys(l);
      if (alts.length)
        altReads[name] = Object.fromEntries(
          alts.map((alt) => [alt, newReads()]),
        );
      reads[name] = {
        size: size ? [...size] : null,
        ...readsData(newReads()),
        alternatives: Object.fromEntries(
          alts.map((alt) => [alt, readsData(newReads())]),
        ),
      };
      continue;
    }
    if (isLayout(l)) {
      layoutReads[name] = allReads(
        l,
        slotPatterns,
        library,
        undefined,
        shapeReach,
      );
      reads[name] = {
        size: size ? [...size] : null,
        ...readsData(layoutReads[name]),
        alternatives: {},
      };
    } else {
      const each = Object.fromEntries(
        Object.entries(l).map(([alt, a]) => [
          alt,
          allReads(a, slotPatterns, library, undefined, shapeReach),
        ]),
      );
      altReads[name] = each;
      layoutReads[name] = unionReads(Object.values(each));
      reads[name] = {
        size: size ? [...size] : null,
        ...readsData(layoutReads[name]),
        alternatives: Object.fromEntries(
          Object.entries(each).map(([alt, r]) => [alt, readsData(r)]),
        ),
      };
    }
    for (const kind of KINDS)
      for (const field of layoutReads[name][kind].keys())
        anyRead[kind].add(field);
  }
  // a value that counts by a counter its context doesn't provide (a row in a single row of cells) is refused, wherever it
  // is drawn: in a layout, in a slot, or through each ref that draws it
  const counted = counterProblem(
    [
      ...Object.entries(layouts).flatMap(([name, l]) =>
        isLayout(l)
          ? [[l, `layouts.${name}`, "layout"]]
          : Object.entries(l).map(([alt, a]) => [
              a,
              `layouts.${name}.${alt}`,
              "layout",
            ]),
      ),
      ...patterns.map((p) => [library[p], `patterns.${p}`, "pattern"]),
    ],
    library,
  );
  if (counted) throw new Error(`${counted[0]}: ${counted[1]}`);

  const checkPattern = (name) =>
    patternNamed(name, library, motifs) && choices.includes(name)
      ? name
      : (() => {
          throw new Error(`"${name}" is not one of this generator's patterns`);
        })();

  // A fixed design: checked as a design is, field by field, given in full, and drawing nothing of the item (see itemRead)
  const inField = (path, f) => {
    try {
      return f();
    } catch (e) {
      throw new Error(`${path}: ${e.message}`);
    }
  };
  const isMissing = (path) =>
    new Error(
      `${path} is missing: a fixed design gives every choice its layout draws`,
    );
  const checkFixed = (name) => {
    const d = fixed[name],
      at = `fixed.${name}`;
    if (coloured) {
      if (d.base == null) throw isMissing(`${at}.base`);
      inField(`${at}.base`, () => scheme.hex(d.base));
      if (d.accents == null) throw isMissing(`${at}.accents`);
      if (Array.isArray(d.accents))
        d.accents.forEach((c, i) => {
          inField(`${at}.accents[${i}]`, () => scheme.hex(c));
        });
      if (d.contrast == null) throw isMissing(`${at}.contrast`);
      inField(`${at}.contrast`, () => scheme.hex(d.contrast));
      if (d.patterns == null) throw isMissing(`${at}.patterns`);
      if (isObject(d.patterns))
        for (const [slot, p] of Object.entries(d.patterns))
          inField(`${at}.patterns.${slot}`, () => {
            checkPattern(p);
            if (own(slotChoices, slot) && !own(slotChoices, slot).includes(p))
              throw new Error(
                `"${p}" isn't one of the patterns allowed for "${slot}"`,
              );
          });
    }
    if (isObject(d.windows))
      for (const [slot, w] of Object.entries(d.windows))
        if (!windows.includes(w))
          throw new Error(
            `${at}.windows.${slot}: "${w}" is not one of this generator's windows`,
          );
    const alts = alternatives[name];
    if (isObject(d.layouts) && alts) {
      const alt = own(d.layouts, name);
      if (alt !== undefined && !alts.includes(alt))
        throw new Error(
          `${at}.layouts.${name}: "${alt}" is not an alternative of layout "${name}"`,
        );
    }
    if (inField(at, () => seedOf(d)) === undefined)
      throw isMissing(`${at}.seed`);
    inField(at, () => check(d));
    if (alts && own(d.layouts, name) === undefined)
      throw isMissing(`${at}.layouts.${name}`);
    // every slot the layout reaches with this design: its own, and those filled inside the patterns the design names
    const node = alts ? layouts[name][d.layouts[name]] : layouts[name];
    const reach = slotsOf(
      node,
      { patterns: new Set(), windows: new Set() },
      coloured ? library : null,
    );
    if (coloured) {
      const todo = [...reach.patterns].sort().reverse();
      while (todo.length) {
        const slot = todo.pop();
        const p = own(d.patterns, slot);
        if (p === undefined) throw isMissing(`${at}.patterns.${slot}`);
        const inner = regionSlots(library[p.split("(")[0]], library);
        for (const w of inner.windows) reach.windows.add(w);
        for (const t of [...inner.patterns].sort().reverse())
          if (!reach.patterns.has(t)) {
            reach.patterns.add(t);
            todo.push(t);
          }
      }
    }
    for (const slot of [...reach.windows].sort())
      if (own(d.windows, slot) === undefined)
        throw isMissing(`${at}.windows.${slot}`);
    const read = itemRead(name, d);
    if (read)
      throw new Error(
        `${read[0]}: ${read[1]}; layout "${name}" has a fixed design, which reads nothing of the item`,
      );
  };
  // The first node that would read the item in a layout with the fixed design `d`, as [config path, what it reads]: text,
  // a param, a lookup, a cutout's content or an 'auto' part, in any of the layout's alternatives, in every pattern the
  // design names for the slots it reaches and every pattern those draw with ref, and in every built shape those name
  const itemRead = (name, d) => {
    const seen = new Set(),
      seenShapes = new Set();
    // a pattern by the name it is drawn with: an open pattern once per motif
    const pattern = (key, node, path) => {
      if (seen.has(key)) return null;
      seen.add(key);
      return walk(node, path);
    };
    const chosen = (p) => {
      if (!coloured || typeof p !== "string") return null;
      let node;
      try {
        node = patternNamed(p, library, motifs);
      } catch {
        return null;
      }
      return pattern(p, node, `patterns.${p.split("(")[0]}`);
    };
    const shape = (n) => {
      if (typeof n !== "string" || !own(built, n) || seenShapes.has(n))
        return null;
      seenShapes.add(n);
      for (const [i, part] of built[n].parts.entries()) {
        const path = `userShapes.${n}.parts[${i}]`;
        const r = walk(part, path);
        if (r) return r;
        for (const k of leaves(part.shape)) {
          const inner = shape(k);
          if (inner) return inner;
        }
      }
      return null;
    };
    const walk = (node, path) => {
      if (Array.isArray(node)) {
        for (const [i, x] of node.entries()) {
          const r = walk(x, `${path}[${i}]`);
          if (r) return r;
        }
        return null;
      }
      if (!isObject(node)) return null;
      if (isLookup(node))
        return [path, `a lookup reads the item's param "${node.name}"`];
      if (isValue(node) && node.value === "param")
        return [path, `a param reads the item's param "${node.name}"`];
      const found = [];
      if (!isValue(node)) {
        if (node.type === "text")
          return [path, `a text node reads the item's text "${node.field}"`];
        if (node.type === "cutout" && node.content !== undefined)
          return [
            `${path}.content`,
            `a cutout's content reads the item's image "${node.content}"`,
          ];
        if (node.type === "split" && Array.isArray(node.parts))
          for (const [i, p] of node.parts.entries())
            if (Array.isArray(p) && p[0] === "auto")
              return [
                `${path}.parts[${i}][0]`,
                "an 'auto' part is sized by the item's text",
              ];
        if (coloured && node.type === "ref")
          for (const r of refNames(node.name))
            if (typeof r === "string" && Object.hasOwn(library, r))
              found.push(() => pattern(r, library[r], `patterns.${r}`));
        if (node.type === "fill" || node.type === "border")
          found.push(() => chosen(own(d.patterns, node.slot)));
        if (node.type === "panels" && Array.isArray(node.slots))
          for (const slot of node.slots)
            found.push(() => chosen(own(d.patterns, slot)));
        if (node.type === "shape")
          for (const k of leaves(node.kind)) found.push(() => shape(k));
        if (node.type === "cutout")
          for (const k of node.shape !== undefined
            ? leaves(node.shape)
            : [own(d.windows, node.windowSlot || DEFAULTS.cutout.windowSlot)])
            found.push(() => shape(k));
      }
      for (const [k, x] of Object.entries(node)) {
        const r = walk(x, `${path}.${k}`);
        if (r) return r;
      }
      for (const f of found) {
        const r = f();
        if (r) return r;
      }
      return null;
    };
    const l = layouts[name];
    return isLayout(l)
      ? walk(l, `layouts.${name}`)
      : Object.entries(l).reduce(
          (r, [alt, a]) => r || walk(a, `layouts.${name}.${alt}`),
          null,
        );
  };

  // Designs, composed oldest first: each depends only on the items before it, so a new item never changes an earlier
  // design. Anything pinned wins, and a pinned design still counts as a neighbour.
  function composeSeeds(items) {
    if (!Array.isArray(items))
      throw new Error(
        'compose takes an array of items, e.g. [{ seed: "first-post" }]',
      );
    items = items.map(asItem);
    // a pinned slot must be one of this generator's (a design drawn later may carry extra slots; a pin can't add them)
    items.forEach(({ pinned = {} }, i) => {
      for (const slot of Object.keys(pinned.patterns || {}))
        if (!slots.patterns.has(slot))
          throw new Error(
            `item ${i + 1}: "${slot}" is not one of this generator's pattern slots: ${[...slots.patterns].sort().join(", ")}`,
          );
      for (const slot of Object.keys(pinned.windows || {}))
        if (!slots.windows.has(slot))
          throw new Error(
            `item ${i + 1}: "${slot}" is not one of this generator's window slots${slots.windows.size ? `: ${[...slots.windows].sort().join(", ")}` : " (it has none)"}`,
          );
    });
    const used = new Set(),
      out = [],
      counts = new Map(),
      seen = (key) =>
        spread
          ? counts.get(key) || counts.set(key, new Map()).get(key)
          : undefined;
    items.forEach(({ seed, pinned = {} }, n) => {
      // every choice draws from its own stream, keyed by the seed and what is being chosen, so adding a pattern slot, a window slot or
      // a layout with alternatives to the look leaves every other choice of every design as it was
      const R = (key) => rng(hash(`${seed}\u0000${key}`)),
        prev = out[n - 1];
      // without a palette, a design holds only layout choices: each comes from its own stream, as it does with one
      let base, acc;
      const pats = {};
      if (coloured) {
        ({ base, accents: acc } = scheme.choose(
          R("base"),
          R("accents"),
          n,
          used,
          prev,
          pinned,
        ));
        used.add(base);
        for (const slot of [...slots.patterns].sort())
          pats[slot] = pickFrom(
            R(`pattern:${slot}`),
            own(slotChoices, slot) || choices,
            prev?.patterns[slot],
            seen(`p:${slot}`),
          );
        Object.assign(pats, pinned.patterns);
      }
      const shp = {};
      for (const slot of [...slots.windows].sort())
        shp[slot] = pickFrom(
          R(`shape:${slot}`),
          windows,
          prev?.windows?.[slot],
          seen(`s:${slot}`),
        );
      Object.assign(shp, pinned.windows);
      // a pinned alternative of a layout this generator doesn't have (or that has no alternatives) is dropped, as check() ignores it
      const lay = {};
      for (const [name, alts] of Object.entries(chosenAlternatives))
        if (alts)
          lay[name] = pickFrom(
            R(`layout:${name}`),
            alts,
            prev?.layouts?.[name],
            seen(`l:${name}`),
          );
      for (const [name, alt] of Object.entries(pinned.layouts || {}))
        if (own(chosenAlternatives, name)) lay[name] = alt;
      // the stream keeps 0.1's name, so each design gets the seed 0.1 gave it
      const designSeed = pinned.seed ?? Math.floor(R("variant")() * 1e6);
      // windows and layouts are written only when the generator has window slots or layout alternatives
      const design = coloured ? { base, accents: acc, patterns: pats } : {};
      if (Object.keys(shp).length) design.windows = shp;
      design.seed = designSeed;
      if (Object.keys(lay).length) design.layouts = lay;
      // the contrast is stored, so a colour added to the palette later doesn't change it
      if (coloured)
        design.contrast = pinned.contrast ?? scheme.contrastOf(design);
      check(design);
      for (const [slot, p] of Object.entries(pats))
        tally(counts, `p:${slot}`, p);
      for (const [slot, p] of Object.entries(shp))
        tally(counts, `s:${slot}`, p);
      for (const [name, a] of Object.entries(lay))
        tally(counts, `l:${name}`, a);
      out.push(design);
    });
    return out;
  }

  // A design holds only layout choices (windows, layouts, seed) in a look without a palette, and, in a look with one, when
  // it has no base: there it is a draft with those choices pinned
  const choicesOnly = (design) => coloured && design.base == null;

  // A design with a choice for every pattern slot and window slot of this generator. A slot the design lacks (one the look
  // gained after the design was made) is filled from the design's seed alone, so the choice doesn't depend on the items
  // around it. A design that lacks none is returned as it is. A design of layout choices only is given window slots only.
  // Expects a design that passes check
  const filled = (design) => {
    const lacks = (field, set) =>
      [...set].sort().filter((slot) => own(design[field], slot) === undefined);
    const lackP =
        coloured && !choicesOnly(design)
          ? lacks("patterns", slots.patterns)
          : [],
      lackW = lacks("windows", slots.windows);
    if (!lackP.length && !lackW.length) return design;
    const R = (key) => rng(hash(`~fill~${seedOf(design)}\u0000${key}`));
    const out = { ...design };
    if (lackP.length)
      out.patterns = Object.fromEntries([
        ...Object.entries(design.patterns),
        ...lackP.map((slot) => [
          slot,
          pickFrom(R(`pattern:${slot}`), own(slotChoices, slot) || choices),
        ]),
      ]);
    if (lackW.length)
      out.windows = Object.fromEntries([
        ...Object.entries(design.windows || {}),
        ...lackW.map((slot) => [slot, pickFrom(R(`shape:${slot}`), windows)]),
      ]);
    return out;
  };

  // A stored design as the fields that fix it while the items after it are composed: its patterns and windows for this
  // generator's slots, and each layout's alternative as drawn (the first, when the design names none), so that the items
  // after it are composed as if it had been composed in its place
  // A design of layout choices only in a look with a palette pins only the choices it holds, for this generator's window
  // slots and layouts; the others are composed, as for a draft. Without a palette, only layout choices are pinned
  const pinsOf = (stored) => {
    if (choicesOnly(stored)) {
      const pins = { seed: seedOf(stored) };
      const windows = Object.fromEntries(
        [...slots.windows]
          .filter((slot) => own(stored.windows, slot) !== undefined)
          .map((slot) => [slot, stored.windows[slot]]),
      );
      if (Object.keys(windows).length) pins.windows = windows;
      const lay = {};
      for (const [name, alts] of Object.entries(chosenAlternatives)) {
        const alt = own(stored.layouts, name);
        if (alts && alt !== undefined && alts.includes(alt)) lay[name] = alt;
      }
      if (Object.keys(lay).length) pins.layouts = lay;
      return pins;
    }
    const design = filled(stored);
    const pins = {};
    if (coloured)
      for (const k of PINNABLE)
        if (design[k] !== undefined) pins[k] = design[k];
    pins.seed = seedOf(design);
    if (coloured)
      pins.patterns = Object.fromEntries(
        [...slots.patterns].map((slot) => [slot, design.patterns[slot]]),
      );
    if (slots.windows.size)
      pins.windows = Object.fromEntries(
        [...slots.windows].map((slot) => [slot, design.windows[slot]]),
      );
    else delete pins.windows;
    const lay = {};
    for (const [name, alts] of Object.entries(chosenAlternatives))
      if (alts) {
        const alt = own(design.layouts, name);
        lay[name] = alt !== undefined && alts.includes(alt) ? alt : alts[0];
      }
    if (Object.keys(lay).length) pins.layouts = lay;
    else delete pins.layouts;
    return pins;
  };

  /**
   * Gives every item of a collection that has no design one, composed after the items before it. An item that has a design
   * is returned unchanged, and is context for the items after it. In a look with a palette, a design without `base` holds
   * only layout choices: its item is composed as a draft, with those choices pinned. Every stored design is checked against
   * this generator, wherever it is in the collection. Reads each item's `id` and `design` only; a design given as `null`
   * counts as absent.
   * @param {import('./types.js').Collection} collection  items in the series' order
   * @param {import('./types.js').ComposeOptions} [options]
   * @returns {import('./types.js').ComposeResult}
   * @throws {Error} if the collection isn't one (a list of objects with no unknown keys and unique ids; the values of fields
   *   compose doesn't read aren't checked), if any stored design doesn't fit this generator, or with `strict` if an item has
   *   no design or one of layout choices only; the message names the items
   */
  function compose(collection, options = {}) {
    checkItems(collection);
    if (!isObject(options))
      throw new Error("compose's options must be an object: { strict }");
    for (const k of Object.keys(options))
      if (k !== "strict")
        throw new Error(`compose has no option "${k}"; its option is strict`);
    if (options.strict !== undefined && typeof options.strict !== "boolean")
      throw new Error("compose's strict must be true or false");
    // an item without a design, or with layout choices only in a look with a palette, is given one
    const draft = (item) =>
      item.design == null ||
      (isObject(item.design) && choicesOnly(item.design));
    const added = collection.filter(draft).map((item) => item.id);
    if (options.strict && added.length)
      throw new Error(
        `compose (strict): ${added.length === 1 ? "an item has" : `${added.length} items have`} no design${coloured && collection.some((item) => item.design != null && draft(item)) ? " or only layout choices" : ""}: ${added.map((id) => JSON.stringify(id)).join(", ")}`,
      );
    // every stored design is checked, so a collection passes or fails whatever the order of its items
    collection.forEach((item, n) => {
      if (item.design == null) return;
      try {
        check(item.design);
      } catch (e) {
        throw new Error(
          `${itemName(item, n)}: its design doesn't fit this generator: ${e.message}`,
        );
      }
    });
    // the items up to the last one without a design are composed; the items after it are returned as they are
    const end = collection.findLastIndex(draft) + 1;
    const seeds = collection
      .slice(0, end)
      .map((item) =>
        item.design == null
          ? { seed: item.id }
          : { seed: item.id, pinned: pinsOf(item.design) },
      );
    const designs = composeSeeds(seeds);
    return {
      collection: collection.map((item, n) =>
        draft(item) ? { ...item, design: designs[n] } : item,
      ),
      added,
    };
  }

  // The item `id` names, for options and choose: its place and the item, or for an id not in the collection (a new item),
  // the place it goes, `at` (from 0 to the collection's length; the end by default)
  const placeOf = (collection, id, at, who) => {
    if (!isId(id))
      throw new Error(
        `${who} names an item by its id, a non-empty string; got ${JSON.stringify(id) ?? String(id)}`,
      );
    const name = itemName({ id });
    const n = collection.findIndex((item) => item.id === id);
    if (n >= 0) {
      if (at != null)
        throw new Error(
          `${who}: ${name} is already at place ${n}; at places a new item only`,
        );
      return { n, item: collection[n], name };
    }
    if (at == null) return { n: collection.length, name };
    if (!Number.isInteger(at) || at < 0 || at > collection.length)
      throw new Error(
        `${who}: at, the place of the new ${name}, must be a whole number from 0 to ${collection.length}; got ${JSON.stringify(at) ?? String(at)}`,
      );
    return { n: at, name };
  };

  /**
   * Up to `count` distinct designs for one item, each composed in the item's place: after the items before it (designs
   * compose would give the drafts among them), with this generator. The same arguments give the same designs; another
   * `roll` gives others. Nothing is stored. The parts listed in `keep` are the same in every design, taken from `current`,
   * else from the item's stored design. Fewer than `count` are returned when no more distinct designs are found. An item
   * whose design (or `current`) holds only layout choices is a draft with those choices pinned: every design keeps them.
   * @param {import('./types.js').Collection} collection  items in the series' order
   * @param {string} id  the item's id; an id not in the collection is a new item, placed at the end or at `at`
   * @param {import('./types.js').OptionsOptions} [opts]
   * @returns {import('./types.js').Design[]}
   * @throws {Error} if the collection isn't one or a stored design doesn't fit this generator (as compose), if `current`
   *   doesn't fit it, if a part to keep has no design to come from, or if `at` is given for an item in the collection or
   *   isn't a place from 0 to the collection's length; the message names the item; in a look without a palette
   */
  function options(collection, id, opts = {}) {
    if (!coloured) throw new Error(NO_PALETTE);
    checkItems(collection);
    const {
      count = 6,
      roll = 0,
      keep = [],
      current,
      at,
    } = optionsOf(opts, OPTIONS_KEYS, "options");
    if (!Number.isInteger(count) || count < 1)
      throw new Error(
        `options' count must be a whole number from 1; got ${JSON.stringify(count) ?? String(count)}`,
      );
    if (!Number.isInteger(roll))
      throw new Error(
        `options' roll must be a whole number; got ${JSON.stringify(roll) ?? String(roll)}`,
      );
    if (!Array.isArray(keep))
      throw new Error(
        `options' keep must be a list of parts: ${Object.keys(PARTS).join(", ")}`,
      );
    const parts = keep.map((part) => {
      const p = own(PART_ALIASES, part) ?? part;
      if (typeof p !== "string" || !Object.hasOwn(PARTS, p))
        throw new Error(
          `options can't keep ${JSON.stringify(part) ?? String(part)}; the parts are ${Object.keys(PARTS).join(", ")}`,
        );
      return p;
    });
    const { n, item, name } = placeOf(collection, id, at, "options");
    // every stored design is checked, as compose checks it, and the drafts before the item get the designs compose gives them
    const composed = compose(collection).collection;
    let from = item?.design ?? null;
    if (current != null) {
      try {
        check(current);
      } catch (e) {
        throw new Error(
          `options: the current design of ${name} doesn't fit this generator: ${e.message}`,
        );
      }
      from = current;
    }
    const kept = {};
    if (from != null && choicesOnly(from)) {
      // a design of layout choices only pins those it holds; it has no colours or patterns to keep
      Object.assign(kept, pinsOf(from));
      for (const p of parts)
        if (p === "colours" || p === "patterns")
          throw new Error(
            `options: the design of ${name} holds only layout choices, so it has no ${p} to keep`,
          );
    } else if (parts.length) {
      if (from == null)
        throw new Error(
          `options: ${name} has no stored design to keep ${parts.join(", ")} from; give the design as current`,
        );
      const pins = pinsOf(from);
      for (const p of parts)
        for (const k of PARTS[p]) if (pins[k] !== undefined) kept[k] = pins[k];
    }
    const context = composed
      .slice(0, n)
      .map((x) => ({ seed: x.id, pinned: pinsOf(x.design) }));
    // each option is composed on its own after the context, so each is what the item gets in that place with those kept
    // parts. Option seeds don't name the item. Repeats are skipped; up to count * 8 seeds are tried
    const out = [];
    const seen = new Set();
    for (let i = 0; out.length < count && i < count * 8; i++) {
      const design = composeSeeds([
        ...context,
        { seed: `~${roll}~${i}`, pinned: kept },
      ]).pop();
      const key = JSON.stringify(design);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(design);
    }
    return out;
  }

  /**
   * Stores a design on one item: returns a new collection in which that item has `design`. Every other item, and every
   * other field of the item, is unchanged; the collection given isn't changed. A new id is added as an item `{ id, design }`
   * at place `at`, the end by default.
   * @param {import('./types.js').Collection} collection  items in the series' order
   * @param {string} id  the item's id; an id not in the collection is a new item
   * @param {import('./types.js').Design} design  a design that passes check
   * @param {import('./types.js').ChooseOptions} [opts]
   * @returns {import('./types.js').Collection}
   * @throws {Error} if the collection isn't one, if the design doesn't pass check, or if `at` is given for an item in the
   *   collection or isn't a place from 0 to the collection's length; the message names the item
   */
  function choose(collection, id, design, opts = {}) {
    checkItems(collection);
    const { at } = optionsOf(opts, ["at"], "choose");
    const { n, item, name } = placeOf(collection, id, at, "choose");
    try {
      check(design);
    } catch (e) {
      throw new Error(
        `choose: the design for ${name} doesn't fit this generator: ${e.message}`,
      );
    }
    if (item) return collection.map((x, k) => (k === n ? { ...x, design } : x));
    return [...collection.slice(0, n), { id, design }, ...collection.slice(n)];
  }

  /**
   * Refuse a design that names anything outside this generator. An alternative recorded for a layout the generator no longer
   * has, or that no longer has alternatives, is ignored. A design may lack a pattern slot or window slot the generator has
   * (one the look gained after the design was made): draw fills it from the design's seed. Only the layout choices
   * (windows, layouts and seed) are checked in a design without `base`, and in any design in a look without a palette.
   * @param {import('./types.js').Design} design
   * @returns {import('./types.js').Design}
   */
  function check(design) {
    if (!isObject(design))
      throw new Error("a design must be an object, as compose returns");
    if (coloured && !choicesOnly(design)) checkColours(design);
    return checkChoices(design);
  }
  // a design's colours and patterns
  function checkColours(design) {
    scheme.hex(design.base);
    if (!Array.isArray(design.accents) || design.accents.length !== accents)
      throw new Error(`a design needs exactly ${accents} accents`);
    design.accents.forEach(scheme.hex);
    if (new Set(design.accents).size !== design.accents.length)
      throw new Error(
        `a design's accents must be different colours; got ${design.accents.join(", ")}`,
      );
    if (design.accents.includes(design.base))
      throw new Error(
        `the design's base "${design.base}" is also one of its accents; a design's base and accents must be different colours`,
      );
    if (design.contrast != null) {
      scheme.hex(design.contrast);
      if (
        design.contrast === design.base ||
        design.accents.includes(design.contrast)
      )
        throw new Error(
          `the design's contrast "${design.contrast}" is also its ${design.contrast === design.base ? "base" : "accent"}; a design's contrast must differ from its base and accents`,
        );
    }
    if (!isObject(design.patterns))
      throw new Error(
        "a design needs patterns: { pattern slot: pattern name }",
      );
    // a pattern slot or window slot the design lacks is filled when it is drawn (filled, above)
    for (const [slot, name] of Object.entries(design.patterns)) {
      checkPattern(name);
      if (own(slotChoices, slot) && !own(slotChoices, slot).includes(name))
        throw new Error(
          `"${name}" isn't one of the patterns allowed for "${slot}"`,
        );
    }
  }
  // a design's layout choices: windows, layouts and seed
  function checkChoices(design) {
    if (design.windows !== undefined && !isObject(design.windows))
      throw new Error(
        "a design's windows must be an object: { window slot: shape name }",
      );
    for (const s of Object.values(design.windows || {}))
      if (!windows.includes(s))
        throw new Error(`"${s}" is not one of this generator's windows`);
    if (design.layouts !== undefined && !isObject(design.layouts))
      throw new Error(
        "a design's layouts must be an object: { layout: alternative }",
      );
    for (const [name, alt] of Object.entries(design.layouts || {})) {
      if (own(alternatives, name) && !own(alternatives, name).includes(alt))
        throw new Error(`"${alt}" is not an alternative of layout "${name}"`);
    }
    // a design saved by moquette 0.1 has its seed as `variant`
    if (!Number.isInteger(seedOf(design)))
      throw new Error("a design needs a whole-number seed");
    return design;
  }

  // the alternative of a layout a design draws: the one it records, else the first; null for a layout without alternatives
  const alternativeOf = (name, design) => {
    const l = layouts[name];
    if (isLayout(l)) return null;
    const chosen = own(design.layouts, name);
    return chosen !== undefined && Object.hasOwn(l, chosen)
      ? chosen
      : Object.keys(l)[0];
  };
  // A draft's reads of a layout, in the alternative `alt`, or in every alternative as one when alt is null: the entries
  // its lookups choose by the params given, the nodes whose `when` those params decide (all inside a `when` with a value
  // drawn at random), the children of cutouts whose image isn't given, and every pattern its slots allow
  const draftFound = (name, alt, { params, content }) => {
    const l = layouts[name];
    const roots =
      alt !== null ? [l[alt]] : isLayout(l) ? [l] : Object.values(l);
    return unionReads(
      roots.map((root) =>
        draftReads(root, {
          params: params || {},
          content: content || {},
          patterns: slotPatterns,
          library,
          shapes: shapeReach,
        }),
      ),
    );
  };
  // The required fields a layout reads that `fields` ({ text, content, params }) don't give, and the params a lookup it
  // reaches finds no entry for, as problems. With a design (filled), what it reaches: its alternative, the nodes whose
  // `when` is true, the entries its lookups choose, the children of cutouts whose image isn't given, the
  // patterns it chose (none with `noPatterns`, for geometry, and none in a look without a palette); without, a draft, what draftFound reads in every alternative. A design of layout
  // choices only in a look with a palette is a draft with its alternative pinned
  const missingIn = (id, name, design, fields, noPatterns = false) => {
    // a layout with a fixed design reads nothing of the item
    if (isFixed(name)) return [];
    let alt = null,
      found;
    if (design && choicesOnly(design) && !noPatterns) {
      const chosen = own(design.layouts, name);
      if (
        own(altReads, name) &&
        chosen !== undefined &&
        own(altReads[name], chosen)
      )
        alt = chosen;
      found = draftFound(name, alt, fields);
    } else if (design) {
      alt = alternativeOf(name, design);
      found = designReads(alt === null ? layouts[name] : layouts[name][alt], {
        seed: seedOf(design),
        params: fields.params || {},
        content: fields.content || {},
        pattern: (slot) =>
          coloured && !noPatterns
            ? patternNamed(own(design.patterns, slot), library, motifs)
            : null,
        library,
        shapes: {
          ...shapeReach,
          windows: (slot) => {
            const w = own(design.windows, slot);
            return w === undefined ? [] : [w];
          },
        },
      });
    } else found = draftFound(name, null, fields);
    const out = [];
    for (const kind of KINDS)
      for (const [field, r] of found[kind])
        if (r.required && !isGiven(kind, own(fields[kind], field)))
          out.push({
            item: id,
            layout: name,
            ...(alt === null ? {} : { alternative: alt }),
            kind,
            field,
            problem: "missing",
          });
        else if (r.unmatched)
          out.push({
            item: id,
            layout: name,
            ...(alt === null ? {} : { alternative: alt }),
            kind,
            field,
            value: r.unmatched.value,
            problem: "unmatched",
          });
    return out;
  };
  // the error draw throws for missing fields and unmatched params: the item, the layout (and alternative) and every
  // field; `problems` lists them
  const missingError = (who, missing) => {
    const [{ layout, alternative }] = missing;
    const by = KINDS.map((kind) => [
      kind,
      missing
        .filter((p) => p.kind === kind && p.problem === "missing")
        .map((p) => JSON.stringify(p.field)),
    ])
      .filter(([, fields]) => fields.length)
      .map(([kind, fields]) => `${kind} ${fields.join(", ")}`)
      .join("; ");
    const unmatched = missing
      .filter((p) => p.problem === "unmatched")
      .map((p) => `${JSON.stringify(p.field)} (${JSON.stringify(p.value)})`)
      .join(", ");
    const e = new Error(
      `${who}: layout ${JSON.stringify(layout)}${alternative === undefined ? "" : ` (alternative ${JSON.stringify(alternative)})`}${by ? ` needs ${by}` : ""}${by && unmatched ? ";" : ""}${unmatched ? ` has no entry for params ${unmatched}` : ""}`,
    );
    e.problems = missing;
    return e;
  };

  /**
   * Draw an item of a collection into one of the generator's layouts, with its design, text, content, params and size.
   * Values given in `options` are laid over the item's for this drawing only; the item isn't changed. Every required field
   * the drawing reaches must be given (see `reads`); with `placeholders`, missing text and images are drawn as placeholders.
   * A layout with a fixed design is drawn with it for any item, a draft included, and reads nothing of the item but its
   * size; its default ids hash the layout's name, the fixed design, the size and `minCell`, so every item's drawing at one
   * size is the same SVG.
   * An image's path beside the collection is read with `options.images`: bytes are written as a `data:` URL, a string as
   * the href. An image `{ src, show }` shows the part `show` as large as fits in the cutout's frame (its outline's
   * bounding box), never smaller than covering the frame with a bleed of 1, the part centred as far as that allows; its
   * size is read from a PNG, JPEG or GIF header, or given by `images` as `{ href, size }`.
   * @param {import('./types.js').Item} item
   * @param {string} name
   * @param {import('./types.js').DrawOptions} [opts]
   * @returns {import('./types.js').DrawResult}
   * @throws {Error} if `options` has a key draw doesn't have, the message naming it; if a required field is missing (with
   *   `placeholders`, a required param) or a param matches no entry of a lookup the drawing reaches (with `placeholders`
   *   too), the message naming the item, the layout and every field, and `error.problems` listing them; if the item's
   *   design holds only layout choices; naming the item, the image and the path, for a path beside the collection that
   *   `options.images` doesn't read (no `images`, an error, nothing, or bytes that aren't PNG, JPEG or GIF, with
   *   `placeholders` too), for an image with a `show` whose size it can't read (a plain URL from `images`, a header it
   *   can't read, a JPEG whose EXIF orientation isn't 1, a `data:` URL that isn't PNG, JPEG or GIF, with `placeholders`
   *   too), and for a value in `options.content` checkCollection would refuse; in a look without a palette.
   *   For a layout with a fixed design, the item's design isn't read, and no image path is read
   */
  function draw(item, name, opts = {}) {
    if (!coloured) throw new Error(NO_PALETTE);
    if (
      isObject(item) &&
      !Object.hasOwn(item, "id") &&
      !Object.hasOwn(item, "design") &&
      ["base", "accents", "patterns"].some((k) => Object.hasOwn(item, k))
    )
      throw new Error(
        "draw takes an item { id, design, … }; got a design: draw { id, design } in its place",
      );
    checkItem(item, undefined, true);
    const who = itemName(item);
    if (typeof opts === "number")
      throw new Error(
        "draw takes (item, layout, options); give the size as options.size: [width, height]",
      );
    if (opts === null || typeof opts !== "object" || Array.isArray(opts))
      throw new Error(
        'draw\'s options must be an object, e.g. { text: { title: "…" } }',
      );
    optionsOf(opts, DRAW_KEYS, "draw");
    if (opts.placeholders != null && typeof opts.placeholders !== "boolean")
      throw new Error("draw's options.placeholders must be true or false");
    if (opts.paintText != null && typeof opts.paintText !== "boolean")
      throw new Error("draw's options.paintText must be true or false");
    if (opts.images != null && typeof opts.images !== "function")
      throw new Error(
        "draw's options.images must be a function, (path) => Uint8Array | string | { href, size }",
      );
    // a layout with a fixed design is drawn with it, for any item, a draft included, and reads nothing of the item but its size
    const fixedDesign = own(fixed, name);
    if (fixedDesign === undefined) {
      if (item.design == null)
        throw new Error(
          `${who} has no design; draw doesn't compose: give the item a design with compose, or draw { ...item, design }`,
        );
      try {
        check(item.design);
      } catch (e) {
        throw new Error(
          `${who}: its design doesn't fit this generator: ${e.message}`,
        );
      }
      if (choicesOnly(item.design))
        throw new Error(
          `${who}: its design holds only layout choices; draw doesn't compose: give the item a design with compose`,
        );
    }
    // a slot the design lacks is filled from its seed; the drawing, and its ids, are those of the filled design
    const design = fixedDesign ?? filled(item.design);
    if (isObject(opts.content)) checkContent(opts.content, who, "draw");
    // an image that names no part is its src string, for the drawing and its ids
    let text = over(item.text, opts.text, "text", true),
      content = plainContent(
        over(item.content, opts.content, "content", false),
      ),
      params = over(item.params, opts.params, "params", false);
    // a layout with a fixed design reads nothing of the item but its size, so it reads no image path
    if (fixedDesign) [text, content, params] = [{}, {}, {}];
    const image = imageOf(who, opts);
    const l = own(layouts, name);
    if (!l) throw new Error(`"${name}" is not one of this generator's layouts`);
    let size;
    if (opts.size != null) {
      if (!isSize(opts.size))
        throw new Error(
          "draw's options.size must be [width, height], numbers above 0",
        );
      size = opts.size;
    } else size = own(item.sizes, name) ?? own(lookSizes, name);
    if (!size)
      throw new Error(
        `${who} has no size for layout "${name}": give options.size, the item's sizes["${name}"], or the look's sizes["${name}"]`,
      );
    const [w, h] = size;
    const alt = alternativeOf(name, design);
    const layout = alt === null ? l : l[alt];
    // a missing required field is refused; with placeholders, only a missing required param, which has no neutral value
    const missing = missingIn(item.id, name, design, { text, content, params });
    if (
      missing.length &&
      (!opts.placeholders || missing.some((p) => p.kind === "params"))
    )
      throw missingError(who, missing);
    const { body, anchors } = renderLayout(layout, w, h, {
      name,
      path: alt === null ? ["layouts", name] : ["layouts", name, alt],
      design,
      seed: seedOf(design),
      colours: scheme.slots(design),
      params: params || {},
      content: content || {},
      text: text || {},
      placeholders: opts.placeholders === true,
      paintText: opts.paintText !== false,
      image,
      fonts,
      idPrefix: idPrefix(opts.id, name, design, w, h, {
        text,
        content,
        params,
        minCell: opts.minCell,
      }),
      pattern: (slot) =>
        patternNamed(own(design.patterns, slot), library, motifs),
      paintOpts: {
        patterns: library,
        shapes: shapesOf(design, params || {}),
        minCell: opts.minCell ?? 1,
        params: params || {},
        budget: { n: 0 },
      },
    });
    if (
      opts.preserveAspectRatio &&
      !/^(none|x(Min|Mid|Max)Y(Min|Mid|Max)( (meet|slice))?)$/.test(
        opts.preserveAspectRatio,
      )
    ) {
      throw new Error(
        `"${opts.preserveAspectRatio}" is not a preserveAspectRatio value`,
      );
    }
    const par = opts.preserveAspectRatio
      ? ` preserveAspectRatio="${opts.preserveAspectRatio}"`
      : "";
    const svg = opts.inner
      ? body
      : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"${par}>${body}</svg>`;
    return { svg, anchors, problems: opts.placeholders ? missing : [] };
  }

  /**
   * What a layout places for an item, as data, without drawing: each region with its box, the lines of each text node and
   * the outline of each cutout, the anchors and the alternative drawn. It comes from the same walk of the layout as `draw`
   * with `placeholders: true`, and equals it for the same item, layout, size and options. Reads only the design's layout
   * choices (windows, layouts and seed), and needs no palette. A layout with a fixed design is placed with it for any
   * item, a draft included.
   * @param {import('./types.js').Item} item
   * @param {string} name
   * @param {import('./types.js').GeometryOptions} [opts]
   * @returns {import('./types.js').Geometry}
   * @throws {Error} if the item has no design, or its design doesn't fit this generator; if `options` has a key geometry
   *   doesn't have, the message naming it; if the item has no size for the layout; if a required param is missing, or a
   *   param matches no entry of a lookup on a layout node it reaches, the message naming the item, the layout and every
   *   such field, and `error.problems` listing them
   */
  function geometry(item, name, opts = {}) {
    checkItem(item, undefined, true);
    const who = itemName(item);
    if (opts === null || typeof opts !== "object" || Array.isArray(opts))
      throw new Error(
        "geometry's options must be an object, e.g. { size: [600, 600] }",
      );
    optionsOf(opts, GEOMETRY_KEYS, "geometry");
    // a layout with a fixed design is placed with it, for any item, as draw draws it
    const fixedDesign = own(fixed, name);
    if (fixedDesign === undefined) {
      if (item.design == null)
        throw new Error(
          `${who} has no design; geometry doesn't compose: give the item a design with compose, or give { ...item, design }`,
        );
      try {
        check(item.design);
      } catch (e) {
        throw new Error(
          `${who}: its design doesn't fit this generator: ${e.message}`,
        );
      }
    }
    // a window slot the design lacks is filled from its seed, as draw fills it
    const design = fixedDesign
      ? { ...fixedDesign, base: undefined }
      : filled({ ...item.design, base: undefined });
    if (isObject(opts.content)) checkContent(opts.content, who, "geometry");
    let text = over(item.text, opts.text, "text", true, "geometry"),
      content = plainContent(
        over(item.content, opts.content, "content", false, "geometry"),
      ),
      params = over(item.params, opts.params, "params", false, "geometry");
    if (fixedDesign) [text, content, params] = [{}, {}, {}];
    const l = own(layouts, name);
    if (!l) throw new Error(`"${name}" is not one of this generator's layouts`);
    let size;
    if (opts.size != null) {
      if (!isSize(opts.size))
        throw new Error(
          "geometry's options.size must be [width, height], numbers above 0",
        );
      size = opts.size;
    } else size = own(item.sizes, name) ?? own(lookSizes, name);
    if (!size)
      throw new Error(
        `${who} has no size for layout "${name}": give options.size, the item's sizes["${name}"], or the look's sizes["${name}"]`,
      );
    const [w, h] = size;
    const alt = alternativeOf(name, design);
    const layout = alt === null ? l : l[alt];
    // what the design reaches, without patterns; missing text and images are placeholders, a missing required param throws
    const missing = missingIn(
      item.id,
      name,
      design,
      { text, content, params },
      true,
    );
    if (missing.some((p) => p.kind === "params"))
      throw missingError(who, missing);
    const regions = [];
    const { anchors } = renderLayout(layout, w, h, {
      name,
      path: alt === null ? ["layouts", name] : ["layouts", name, alt],
      design,
      seed: seedOf(design),
      colours: null,
      params: params || {},
      content: content || {},
      text: text || {},
      placeholders: true,
      fonts,
      idPrefix: "geometry",
      pattern: () => null,
      paintOpts: {
        shapes: shapesOf(design, params || {}),
        params: params || {},
      },
      regions,
    });
    return {
      size: [w, h],
      alternative: alt,
      anchors,
      problems: missing,
      regions,
    };
  }

  /**
   * An item's problems against this look: for each layout, the required fields it reaches that the item doesn't give
   * (`missing`) and the params it reaches whose value no key of a lookup without `otherwise` matches (`unmatched`), and
   * the fields of its text, content and params no layout reads (`unread`). An item with a design reaches what its design
   * draws; a draft, what its params reach in every alternative of each layout and in every pattern its slots allow (its
   * lookups, and each `when` without a value drawn at random, resolved by its params). A design of layout choices only, in
   * a look with a palette, is a draft with those choices pinned: it reaches what its params reach in the alternative it
   * names. A cutout's child is reached only when the item doesn't give the image the cutout names.
   * Sees the item alone: a field always given through draw's options is reported missing. `data` is never read.
   * @param {import('./types.js').Item} item
   * @returns {import('./types.js').Problem[]} missing and unmatched fields layout by layout, in the look's order, then
   *   unread fields
   * @throws {Error} if the item isn't one, or its design doesn't fit this generator; the message names the item
   */
  function problems(item) {
    checkItem(item, undefined, true);
    let design = null;
    if (item.design != null) {
      try {
        check(item.design);
      } catch (e) {
        throw new Error(
          `${itemName(item)}: its design doesn't fit this generator: ${e.message}`,
        );
      }
      design = filled(item.design);
    }
    const fields = {
      text: item.text || {},
      content: plainContent(item.content) || {},
      params: item.params || {},
    };
    const out = [];
    for (const name of Object.keys(layouts))
      out.push(...missingIn(item.id, name, design, fields));
    for (const kind of KINDS)
      for (const field of Object.keys(fields[kind]))
        if (!anyRead[kind].has(field))
          out.push({ item: item.id, kind, field, problem: "unread" });
    return out;
  }

  // The sizes a fixed layout is compared at besides the look's: each size a stored item gives for it, then each the
  // options add, each once
  const fixedSizes = (name, stored, more) => {
    const out = [],
      seen = new Set();
    for (const size of [
      ...stored.map((item) => own(item.sizes, name)).filter(Boolean),
      ...(own(more, name) || []),
    ]) {
      const key = JSON.stringify(size);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(size);
    }
    return out;
  };
  // A fixed layout drawn by `g` at one size, as a string to compare: its SVG with one fixed id prefix, or its geometry; a
  // drawing that fails gives its error, so two that fail alike are equal
  const drawnFixed = (g, name, size, geometric, placeholders) => {
    const item = { id: "fixed" };
    try {
      return geometric
        ? JSON.stringify(g.geometry(item, name, { size }))
        : g.draw(
            item,
            name,
            placeholders
              ? { size, id: "changes", placeholders }
              : { size, id: "changes" },
          ).svg;
    } catch (e) {
      return `error: ${e.message}`;
    }
  };

  /**
   * Lists the stored items whose drawings `next`, a generator with a changed look, would change: each item drawn with this
   * generator and with `next`, in every layout of this generator, is compared. Both draw with placeholders, so a missing
   * field is drawn rather than refused. When either look has no palette, their geometry is compared in place of their
   * drawings. Each item listed carries its problems against `next` (see `problems`), and an item with problems is listed
   * even when its drawings are equal. Drafts are skipped, and in a look with a palette, so are designs of layout choices
   * only. Changes nothing.
   *
   * Each generator draws the item at the size it resolves, as draw does: the item's `sizes[layout]`, else that generator's
   * `sizes[layout]`. A drawing that differs only because the look's size changed is a change, and so is a layout `next`
   * has no size for. Both also draw the item at every size `options.sizes` adds for that layout. A layout this generator
   * has no size for, with none added, isn't compared, and is listed in the item's `unsized`. Both drawings use one fixed
   * SVG id prefix: SVG ids aren't compared, only the drawings. The cost is two drawings per item, layout and size.
   *
   * A layout both looks give a fixed design is compared once, not per item: at the look's size, each size a stored item
   * gives for it and each size `options.sizes` adds, and only when the collection holds a stored design. Those that differ
   * are listed in one entry, first, and left out of the items' entries. A layout only one look gives a fixed design is
   * compared per item.
   * @param {import('./types.js').Collection} collection  items in the series' order
   * @param {import('./types.js').Generator} next  a generator from createGenerator, with the changed look
   * @param {import('./types.js').ChangesOptions} [opts]
   * @returns {Array<import('./types.js').FixedChange | import('./types.js').LookChange>} first, `{ fixed: true, layouts }`
   *   for the layouts both looks fix whose drawings differ, with `unsized` if one had no size; then in the series' order: `{ id, layouts, problems }` for an item whose
   *   drawings differ or that has problems, with the layouts affected (a layout `next` doesn't have counts as affected), and
   *   `unsized` if a layout had no size; `{ id, error, problems }` for an item one of the two generators can't draw, the
   *   error saying which and why, and its problems against `next`'s layouts as a whole when `next` can't check its design
   * @throws {Error} if the collection isn't one (as compose), if `next` isn't a generator, or if `options.sizes` names a
   *   layout this generator doesn't have or isn't lists of [width, height]
   */
  function changes(collection, next, opts = {}) {
    checkItems(collection);
    if (!SEEDS.has(next))
      throw new Error(
        "changes compares with another look: give it a generator from createGenerator",
      );
    const { sizes: more = {} } = optionsOf(opts, ["sizes"], "changes");
    if (!isObject(more))
      throw new Error(
        "changes' sizes must be an object: { layout: [[width, height], …] }",
      );
    for (const [name, list] of Object.entries(more)) {
      if (!own(layouts, name))
        throw new Error(
          `changes' sizes: "${name}" is not one of this generator's layouts`,
        );
      if (!Array.isArray(list) || !list.every(isSize))
        throw new Error(
          `changes' sizes.${name} must be a list of [width, height], numbers above 0`,
        );
    }
    const theirs = new Set(next.vocabulary.layouts);
    const looks = [
      ["current", generator],
      ["new", next],
    ];
    // without a palette on either side, the two looks' geometry is compared
    const geometric = !coloured || !COLOURED.has(next);
    const stored = collection.filter(
      (item) =>
        item.design != null &&
        !(isObject(item.design) && choicesOnly(item.design)),
    );
    // a layout both looks give a fixed design is compared once, not per item, and only once an item is stored
    const theirFixed = FIXED.get(next);
    const both = Object.keys(layouts).filter(
      (name) => isFixed(name) && own(theirFixed, name) !== undefined,
    );
    const out = [];
    if (both.length && stored.length) {
      const affected = [],
        unsized = [];
      for (const name of both) {
        const mine = own(lookSizes, name),
          yours = own(SIZES.get(next), name);
        if (mine && !yours) {
          affected.push(name);
          continue;
        }
        const pairs = fixedSizes(name, stored, more).map((size) => [
          size,
          size,
        ]);
        if (mine) pairs.unshift([mine, yours]);
        if (!pairs.length) {
          unsized.push(name);
          continue;
        }
        for (const pair of pairs) {
          const [a, b] = looks.map(([, g], k) =>
            drawnFixed(g, name, pair[k], geometric, true),
          );
          if (a !== b) {
            affected.push(name);
            break;
          }
        }
      }
      if (affected.length || unsized.length)
        out.push(
          unsized.length
            ? { fixed: true, layouts: affected, unsized }
            : { fixed: true, layouts: affected },
        );
    }
    for (const one of stored) {
      // each image as its src string: a show is placed by this version's draw, and next is compared on looks, not framing
      const item = srcItem(one);
      const { id } = item;
      let error = null;
      for (const [which, g] of looks) {
        try {
          g.check(item.design);
        } catch (e) {
          error = `the ${which} look can't draw its design: ${e.message}`;
          break;
        }
      }
      // the item's problems against the new look; against its layouts as a whole when its design doesn't fit it
      let found;
      try {
        found = next.problems(item);
      } catch {
        found = next.problems({ ...item, design: null });
      }
      if (error) {
        out.push({ id, error, problems: found });
        continue;
      }
      const affected = [],
        unsized = [];
      for (const name of Object.keys(layouts)) {
        if (both.includes(name)) continue;
        if (!theirs.has(name)) {
          affected.push(name);
          continue;
        }
        // [this generator's size, next's size]: each resolves its own default, as draw does
        const mine = own(item.sizes, name) ?? own(lookSizes, name),
          yours = own(item.sizes, name) ?? own(SIZES.get(next), name);
        const pairs = (own(more, name) || []).map((size) => [size, size]);
        if (mine) {
          if (!yours) {
            affected.push(name);
            continue;
          }
          pairs.unshift([mine, yours]);
        }
        if (!pairs.length) {
          unsized.push(name);
          continue;
        }
        for (const pair of pairs) {
          const svgs = [];
          for (const [k, [which, g]] of looks.entries()) {
            const size = pair[k];
            try {
              svgs.push(
                geometric
                  ? JSON.stringify(g.geometry(item, name, { size }))
                  : g.draw(item, name, {
                      size,
                      id: "changes",
                      placeholders: true,
                      [PATHS_AS_WRITTEN]: true,
                    }).svg,
              );
            } catch (e) {
              error = `the ${which} look can't draw it in "${name}" at ${size.join(" x ")}: ${e.message}`;
              break;
            }
          }
          if (error) break;
          if (svgs[0] !== svgs[1]) {
            affected.push(name);
            break;
          }
        }
        if (error) break;
      }
      if (error) out.push({ id, error, problems: found });
      else if (affected.length || unsized.length || found.length)
        out.push(
          unsized.length
            ? { id, layouts: affected, unsized, problems: found }
            : { id, layouts: affected, problems: found },
        );
    }
    return out;
  }

  /**
   * Lists the stored items whose drawings differ between `previous`, a generator from the version of moquette the designs
   * were drawn with (0.2 or later, typically installed beside this one under another package name), and this generator.
   * Each stored design is drawn by both, in every layout of this generator, with only the `size` and `id` options: items
   * are drawn as stored. In a look without a palette, both generators' geometry is compared in place of their drawings.
   * Drafts are skipped, and in a look with a palette, so are designs of layout choices only. Items aren't listed for their
   * problems. Changes nothing.
   *
   * `previous` is made from the look as the previous version drew it, and this generator from the same look with the edits
   * this version needs to draw it as before, if any: a version refuses a look with options added after it. A value given
   * only in draw's options is compared only if the items passed hold it.
   *
   * Each layout is drawn at the size this generator resolves for the item (the item's `sizes[layout]`, else the look's)
   * and at every size `options.sizes` gives for it. The list is exact only at the sizes drawn. Both drawings use one fixed
   * SVG id prefix. The cost is two drawings per item, layout and size.
   *
   * A layout this generator gives a fixed design is compared once, not per item, as `changes` compares it, when the
   * collection holds a stored design.
   * @param {import('./types.js').Collection} collection  items in the series' order
   * @param {import('./types.js').Generator} previous  a generator from the previous version, made from
   *   the look as that version drew it
   * @param {import('./types.js').ChangesSinceOptions} [opts]
   * @returns {Array<import('./types.js').FixedChange | import('./types.js').VersionChange>} first, `{ fixed: true, layouts }`
   *   for the fixed layouts that differ; then in the series' order: `{ id, layouts }` for an item whose drawings
   *   differ, with the layouts that differ; `{ id, error }` for an item either generator can't draw, the error beginning
   *   "the previous version" or "this version"
   * @throws {Error} if the collection isn't one (as compose); if `previous` isn't a generator, or is from moquette 0.1; if
   *   an item and layout compared have no size (none resolved and none in `options.sizes`), naming both, or a fixed layout
   *   has none, naming it; if
   *   `options.sizes` names a layout this generator doesn't have or isn't lists of [width, height]; if options has a key
   *   changesSince doesn't have
   */
  function changesSince(collection, previous, opts = {}) {
    checkItems(collection);
    if (
      previous === null ||
      typeof previous !== "object" ||
      typeof previous.draw !== "function"
    )
      throw new Error(
        "changesSince compares with the previous version: give it a generator from that version's createGenerator",
      );
    if (typeof previous.choose !== "function")
      throw new Error(
        "changesSince compares with moquette 0.2 or later: this generator is from moquette 0.1, whose draw takes a design",
      );
    const { sizes: more = {} } = optionsOf(opts, ["sizes"], "changesSince");
    if (!isObject(more))
      throw new Error(
        "changesSince's sizes must be an object: { layout: [[width, height], …] }",
      );
    for (const [name, list] of Object.entries(more)) {
      if (!own(layouts, name))
        throw new Error(
          `changesSince's sizes: "${name}" is not one of this generator's layouts`,
        );
      if (!Array.isArray(list) || !list.every(isSize))
        throw new Error(
          `changesSince's sizes.${name} must be a list of [width, height], numbers above 0`,
        );
    }
    // a layout with a fixed design is compared once, not per item
    const names = Object.keys(layouts).filter((name) => !isFixed(name)),
      fixedNames = Object.keys(layouts).filter(isFixed);
    // the items compared, each with layout → the sizes it is drawn at; an item and layout with none throws
    const compared = [];
    for (const item of collection) {
      if (
        item.design == null ||
        (isObject(item.design) && choicesOnly(item.design))
      )
        continue;
      const sizes = {};
      for (const name of names) {
        const resolved = own(item.sizes, name) ?? own(lookSizes, name);
        sizes[name] = [
          ...(resolved ? [resolved] : []),
          ...(own(more, name) || []),
        ];
        if (!sizes[name].length)
          throw new Error(
            `changesSince: item "${item.id}" has no size for "${name}": give one in the item's sizes, the look's sizes or the options' sizes`,
          );
      }
      compared.push([item, sizes]);
    }
    const versions = [
      ["the previous version", previous],
      ["this version", generator],
    ];
    const out = [];
    // each fixed layout at the look's size, each size a stored item gives for it and each the options add
    if (fixedNames.length && compared.length) {
      const differ = [];
      for (const name of fixedNames) {
        const resolved = own(lookSizes, name),
          sizes = fixedSizes(
            name,
            compared.map(([item]) => item),
            more,
          );
        if (
          resolved &&
          !sizes.some((s) => s[0] === resolved[0] && s[1] === resolved[1])
        )
          sizes.unshift(resolved);
        if (!sizes.length)
          throw new Error(
            `changesSince: "${name}" has a fixed design and no size: give one in the look's sizes, an item's sizes or the options' sizes`,
          );
        for (const size of sizes) {
          const [a, b] = versions.map(([, g]) =>
            drawnFixed(g, name, size, !coloured, false),
          );
          if (a !== b) {
            differ.push(name);
            break;
          }
        }
      }
      if (differ.length) out.push({ fixed: true, layouts: differ });
    }
    for (const [one, sizes] of compared) {
      // each image as its src string, so a previous version that has no show draws it
      const item = srcItem(one);
      const { id } = item;
      let error = null;
      for (const [which, g] of versions) {
        try {
          g.check(item.design);
        } catch (e) {
          error = `${which} can't draw its design: ${e.message}`;
          break;
        }
      }
      const differ = [];
      for (const name of error ? [] : names) {
        for (const size of sizes[name]) {
          const drawn = [];
          for (const [which, g] of versions) {
            try {
              drawn.push(
                coloured
                  ? g.draw(item, name, {
                      size,
                      id: "changes",
                      [PATHS_AS_WRITTEN]: true,
                    }).svg
                  : JSON.stringify(g.geometry(item, name, { size })),
              );
            } catch (e) {
              error = `${which} can't draw it in "${name}" at ${size.join(" x ")}: ${e.message}`;
              break;
            }
          }
          if (error) break;
          if (drawn[0] !== drawn[1]) {
            differ.push(name);
            break;
          }
        }
        if (error) break;
      }
      if (error) out.push({ id, error });
      else if (differ.length) out.push({ id, layouts: differ });
    }
    return out;
  }

  // A new design for a stored design this generator can't draw, composed after `context`, keeping every choice of the old
  // design this generator still accepts: its seed, each layout's alternative, each window slot's shape, each pattern
  // slot's pattern, its base and contrast, and each accent in its place. Only what it can't accept is chosen again
  const renewal = (design, context, seed) => {
    const keeps = (f) => {
      try {
        return f() !== false;
      } catch {
        return false;
      }
    };
    const pick = (o, keys, ok) =>
      Object.fromEntries(
        (isObject(o) ? [...keys].filter((k) => own(o, k) !== undefined) : [])
          .filter((k) => keeps(() => ok(k, o[k])))
          .map((k) => [k, o[k]]),
      );
    const pins = {};
    if (keeps(() => Number.isInteger(seedOf(design))))
      pins.seed = seedOf(design);
    pins.layouts = pick(
      design.layouts,
      Object.keys(chosenAlternatives),
      (name, alt) => own(chosenAlternatives, name)?.includes(alt),
    );
    pins.windows = pick(design.windows, slots.windows, (_, s) =>
      windows.includes(s),
    );
    pins.patterns = pick(
      design.patterns,
      slots.patterns,
      (slot, name) =>
        checkPattern(name) &&
        (!own(slotChoices, slot) || own(slotChoices, slot).includes(name)),
    );
    if (keeps(() => scheme.hex(design.base))) pins.base = design.base;
    if (
      design.contrast &&
      design.contrast !== pins.base &&
      keeps(() => scheme.hex(design.contrast))
    )
      pins.contrast = design.contrast;
    let fresh,
      keptContrast = pins.contrast !== undefined;
    try {
      fresh = composeSeeds([...context, { seed, pinned: pins }]).pop();
    } catch {
      // the kept colours don't go together: they are chosen again
      const { base, contrast, ...rest } = pins;
      fresh = composeSeeds([...context, { seed, pinned: rest }]).pop();
      keptContrast = false;
    }
    // each old accent this generator accepts stays in its place; the others are taken, in order, from the fresh design's
    const old = Array.isArray(design.accents) ? design.accents : [];
    const kept = [];
    for (let i = 0; i < accents; i++) {
      const c = old[i];
      kept.push(
        typeof c === "string" &&
          keeps(() => scheme.hex(c)) &&
          c !== fresh.base &&
          (!keptContrast || c !== fresh.contrast) &&
          !kept.includes(c)
          ? c
          : null,
      );
    }
    const spare = fresh.accents.filter((c) => !kept.includes(c));
    const design2 = {
      ...fresh,
      accents: kept.map((c) => c ?? spare.shift()),
    };
    // a contrast that wasn't kept is derived from the accents as they are now
    if (!keptContrast) design2.contrast = scheme.contrastOf(design2);
    return keeps(() => check(design2)) ? design2 : fresh;
  };

  // the colour slot → hex map of a design, checked as draw checks it; `who` names the call in errors
  const coloursOf = (design, who) => {
    if (!coloured) throw new Error(NO_PALETTE);
    try {
      check(design);
    } catch (e) {
      throw new Error(
        `${who}: the design doesn't fit this generator: ${e.message}`,
      );
    }
    if (choicesOnly(design))
      throw new Error(
        `${who}: the design holds only layout choices, so it has no colours: give a design with compose`,
      );
    return scheme.slots(design);
  };

  /**
   * The colours of a design, without drawing: the colour slot → hex map draw paints with (base, the accent slots, contrast,
   * ink and every fixed colour). A design without a contrast (or with null) is given the derived one, as draw gives it.
   * @param {import('./types.js').Design} design
   * @returns {Record<string, string>}
   * @throws {Error} if the design doesn't pass check, or holds only layout choices; in a look without a palette
   */
  function colours(design) {
    return coloursOf(design, "colours");
  }

  /**
   * The colour of text on a colour slot, as a `text` node with the same `on`, `colour` and `light` draws it: the hex of
   * `colour` (default ink), or of `light` (default base) if that contrasts more with `on`. `color` is accepted for `colour`.
   * @param {import('./types.js').Design} design
   * @param {import('./types.js').TextColourOptions} opts
   * @returns {string}
   * @throws {Error} if `options` has a key textColour doesn't have, or no `on`; if a value isn't one of the design's colour
   *   slots; if the design doesn't pass check, or holds only layout choices; in a look without a palette
   */
  function textColour(design, opts) {
    const slots = coloursOf(design, "textColour");
    let british = opts;
    if (isObject(opts))
      try {
        british = britishKeys(opts);
      } catch (e) {
        throw new Error(`textColour: ${e.message}`);
      }
    const { on, colour, light } = optionsOf(
      british,
      ["on", "colour", "light"],
      "textColour",
    );
    if (on == null)
      throw new Error(
        "textColour needs options.on: the colour slot the text sits on",
      );
    return textColourOf(
      (slot) => {
        const c = typeof slot === "string" ? own(slots, slot) : undefined;
        if (!c)
          throw new Error(
            `textColour: ${JSON.stringify(slot)} is not a colour slot; the colour slots are ${Object.keys(slots).join(", ")}`,
          );
        return c;
      },
      { on, colour, light },
    );
  }

  /**
   * Applies a look change: returns the collection as this generator, the changed look, has it. Every stored design this
   * generator can draw (that passes check) is kept; for a pattern slot or window slot it lacks, the choice draw fills in is
   * stored on it, and a design without a contrast (or with null) is given the one this generator derives, so it draws as
   * it did. Every stored design this generator can't draw is given a new design, composed in its place after the items
   * before it (as compose and options compose), keeping every choice of the old design this generator accepts: its seed, each layout's
   * alternative, each window slot's shape, each pattern slot's pattern, its base and contrast, and each accent in its
   * place; only the others are chosen again, and a contrast not kept is derived again. These are the items `changes` lists
   * with an error. Drafts, and every field but `design`, are unchanged; the collection given isn't changed. The same
   * collection gives the same result. When `changes` lists nothing, no design is renewed and the collection returned is
   * equal to the one given, apart from the filled-in choices. A design of layout choices only is left as it is.
   * @param {import('./types.js').Collection} collection  items in the series' order
   * @returns {import('./types.js').RefitResult}
   * @throws {Error} if the collection isn't one (as compose); in a look without a palette
   */
  function refit(collection) {
    if (!coloured) throw new Error(NO_PALETTE);
    checkItems(collection);
    const out = [],
      renewed = [];
    for (const item of collection) {
      if (
        item.design == null ||
        (isObject(item.design) && choicesOnly(item.design))
      ) {
        out.push(item);
        continue;
      }
      let fits = true;
      try {
        check(item.design);
      } catch {
        fits = false;
      }
      if (fits) {
        let design = filled(item.design);
        // a design without a contrast is given the one this generator derives for it
        if (design.contrast == null)
          design = { ...design, contrast: scheme.contrastOf(design) };
        out.push(design === item.design ? item : { ...item, design });
        continue;
      }
      const context = compose(out).collection.map((x) => ({
        seed: x.id,
        pinned: pinsOf(x.design),
      }));
      const design = renewal(item.design, context, item.id);
      out.push({ ...item, design });
      renewed.push(item.id);
    }
    return { collection: out, renewed };
  }

  for (const name of Object.keys(fixed)) checkFixed(name);

  const generator = deepFreeze({
    compose,
    options,
    choose,
    changes,
    changesSince,
    refit,
    draw,
    geometry,
    colours,
    textColour,
    problems,
    reads,
    check,
    hex: coloured
      ? scheme.hex
      : () => {
          throw new Error(NO_PALETTE);
        },
    vocabulary: {
      colours: coloured ? scheme.names.slice() : [],
      patterns: choices.slice(),
      motifs: motifs.slice(),
      windows: windows.slice(),
      layouts: Object.keys(layouts),
      fonts: Object.keys(fonts),
      slots: {
        patterns: [...slots.patterns].sort(),
        windows: [...slots.windows].sort(),
      },
    },
  });
  SEEDS.set(generator, composeSeeds);
  SIZES.set(generator, lookSizes);
  FIXED.set(generator, fixed);
  if (coloured) COLOURED.add(generator);
  return generator;
}
