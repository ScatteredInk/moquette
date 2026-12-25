// A generator: the user's look. Their palette plus their chosen motifs, window shapes, patterns and layouts.
// compose() gives the items of a collection designs; draw() renders an item with its design into any of the generator's layouts.

import { hash, rng } from "./random.js";
import { own, deepFreeze, optionsOf } from "./util.js";
import {
  contrast,
  hasColours,
  hashedColours,
  short,
  textColourOf,
} from "./colour.js";
import { checkNotOldForm, roleScheme, rolesOf } from "./roles.js";
import { PATTERNS, PATTERN_SHAPES, patternNamed, isOpen } from "./catalogue.js";
import {
  checkConfig,
  britishSpelling,
  britishKeys,
  britishPalette,
  namesIn,
  counterProblem,
  checkMovesValue,
  leaves,
  thickenProblem,
  wrapProblem,
} from "./validate.js";
import { SHAPES, checkShape, isRigid, shapeCommands } from "./geometry.js";
import { isBuilt, checkBuilt, checkBuiltShapes, shapesFor } from "./shapes.js";
import { renderLayout, slotsOf, regionSlots } from "./layouts.js";
import { isValue, isLookup } from "./values.js";
import { baseName, placedIn, refNames, usesGrid } from "./patterns.js";
import { ownPerturbations } from "./own-perturbations.js";
import { imagesRead } from "./images-read.js";
import { perturbationNames, takesImage } from "./perturbations.js";
import {
  checkItem,
  checkItems,
  itemName,
  IMAGE_FORM,
  imagePath,
  imageDataUrl,
  imageSize,
  imageSrc,
  imageValueError,
  plainContent,
  shownContent,
  srcContent,
} from "./collection.js";
import {
  KINDS,
  allReads,
  designReads,
  draftReads,
  newReads,
  readsData,
  shapesOfHoles,
  unionReads,
  given as isGiven,
} from "./reads.js";
import {
  checkVariants,
  fixedInVariants,
  checkByVariant,
  variantLook,
  variantsAre,
  writtenKeys,
  notAChoice,
} from "./variants.js";
import {
  checkChoices as checkNamedChoices,
  withChoiceTables,
  forDesign,
  contrastsIn,
  valuesAre,
} from "./choices.js";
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
// in a look with variants, checks an item's design against the item's variant, for changes and changesSince
const FITS = new WeakMap();
// runs a check of a design in a variant, which its error names
const checkIn = (variant, check) => {
  try {
    check();
  } catch (e) {
    throw new Error(`in variant "${variant}", ${e.message}`);
  }
};
// how many combinations of named choices a generator keeps the look of
const LOOKS_KEPT = 64;
// what a generator made for one variant gives the generator of the whole look
const IN_VARIANT = new WeakMap();
// the error of a call that needs colours, in a look without a palette
const NO_PALETTE = "the look has no palette";

/**
 * Internal, not part of the package's API: designs for `{ seed, pinned }` items (or bare seeds), each composed after the
 * items before it, with pinned fields fixed. This is moquette 0.1's compose(items); the CLI and the documentation's
 * pictures use it for items with pinned fields.
 * @param {import('./types.js').Generator} generator
 * @param {Array<{ seed: string | number, pinned?: Partial<import('./types.js').Design>, variant?: string } | string | number>} items
 *   `variant` only in a look with variants
 * @returns {import('./types.js').Design[]}
 */
export function composeSeeds(generator, items) {
  const fn = SEEDS.get(generator);
  if (!fn)
    throw new Error("composeSeeds needs a generator from createGenerator");
  return fn(items);
}

// an item never repeats a neighbour's choice when there is another (`avoid`: the neighbours' choices, the one that matters
// most first, which is avoided when not all can be); with `counts` (look.spread, the default) it also picks among the
// options used least so far, so choices are spread evenly over a sequence; one random draw breaks the tie
const pickFrom = (R, list, avoid = [], counts = undefined) => {
  let pool = list;
  for (const a of avoid)
    if (a !== undefined && pool.some((x) => x !== a))
      pool = pool.filter((x) => x !== a);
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
export const dataUrlBytes = (url) => {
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
// href of { href, size }. `size`, the image's [width, height], only for an image with a show or a contained one: read from
// the bytes' header (a path's or a data: URL's), or given by images; with paths as written, a contained image is taken
// as square. `who` names the item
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
  return (field, value, contained = false) => {
    const src = imageSrc(value),
      show = typeof value === "string" ? null : value.show,
      why = contained ? "its cutout has fit: 'contain'" : "it has a show";
    if (contained && asWritten) return { href: src, size: [1, 1] };
    const path = imagePath(src);
    const named = `${who}: image ${JSON.stringify(field)}`;
    if (path === null || asWritten) {
      if ((!show && !contained) || path !== null) return { href: src };
      if (!/^data:/i.test(src))
        throw new Error(
          `${named} is a URL, ${src}; ${why}, so draw needs its size: give a path beside the collection, read with draw's images, or a data: URL`,
        );
      // a data: URL, the only value besides a path whose size can be read; it is read once a drawing, as a path's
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
    if (!show && !contained) return { href: r.href };
    if (r.size) return { href: r.href, size: r.size };
    if (!r.bytes)
      throw new Error(
        `${at}; ${why}, so draw needs its size: images gave a URL; give its bytes, or { href, size }`,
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
  const fields = {
    ...hashedColours(design),
    ...Object.fromEntries(
      ["patterns", "windows", "layouts"]
        .filter((k) => design[k] !== undefined)
        .map((k) => [k, design[k]]),
    ),
  };
  fields.variant = seedOf(design);
  // the named choices as stored, so a design that lacks one keeps its ids; not read in a look without choices
  if (opts.choices != null) fields.choices = opts.choices;
  const drawn = hash(
    stable({
      // in a look with variants, the item's: one design can draw differently in two
      ...(opts.variant === undefined ? {} : { variant: opts.variant }),
      layout: String(name),
      design: fields,
      text: opts.text || {},
      content: opts.content || {},
      params: opts.params || {},
      minCell: opts.minCell ?? 1,
      // the numbers of the images it reads as reliefs: what only shows an image has the ids it had without them
      ...(opts.darkness ? { darkness: opts.darkness } : {}),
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
  "colours",
  "base",
  "accents",
  "patterns",
  "windows",
  "layouts",
  "seed",
  "contrast",
  "choices",
];
// a design's seed: its `seed`, or the `variant` of a design saved by moquette 0.1 (the same number under its old name)
const seedOf = (design) => {
  if (typeof design.variant === "string")
    throw new Error(
      `a design has "variant": ${JSON.stringify(design.variant)}; a design doesn't hold its variant: give the item "variant"`,
    );
  if (design.seed !== undefined && design.variant !== undefined)
    throw new Error(
      'a design has both "seed" and "variant"; "variant" is moquette 0.1\'s name for "seed": keep one',
    );
  return design.seed !== undefined ? design.seed : design.variant;
};
const asItem = (item, i, withVariant) => {
  const n = i + 1;
  if (typeof item === "string" || typeof item === "number")
    item = { seed: item };
  if (!isObject(item))
    throw new Error(`item ${n} must be an object with a seed, or a seed`);
  if (typeof item.seed !== "string" && typeof item.seed !== "number")
    throw new Error(`item ${n} needs a seed: a string or a number`);
  for (const k of Object.keys(item))
    if (k !== "seed" && k !== "pinned" && !(withVariant && k === "variant"))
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
      choices: "choice: value",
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
// a design as geometry reads it: a design of layout choices only
const withoutColours = ({ colours: _, base: __, ...design }) => design;
const isObject = (x) =>
  x !== null && typeof x === "object" && !Array.isArray(x);
const isId = (x) => typeof x === "string" && x !== "";
// the options of a generator's options
const OPTIONS_KEYS = ["count", "roll", "keep", "current", "at", "variant"];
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
  colours: ["colours"],
  patterns: ["patterns"],
  windows: ["windows"],
  layouts: ["layouts"],
  seed: ["seed"],
  choices: ["choices"],
};
const PART_ALIASES = { colors: "colours" };
// options keeps one named choice as this and its name
const ONE_CHOICE = "choices.",
  ONE_COLOUR = "colours.";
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
// draw's (or geometry's) options.content: each value a string, { src, show, darkness } or null. draw refuses what checkCollection
// refuses in an item; geometry, which reads no file, doesn't refuse a path that leaves the collection's folder, as before
const checkContent = (given, who, call) => {
  for (const [k, v] of Object.entries(given)) {
    if (v === null) continue;
    if (typeof v !== "string" && !isObject(v))
      throw new Error(
        `${call}'s options.content.${k} must be a string or ${IMAGE_FORM}, or null to leave it out`,
      );
    const e = imageValueError(
      `${who}: image ${JSON.stringify(k)} in ${call}'s options.content`,
      v,
      call === "draw",
    );
    if (e) throw e;
  }
};
// an item with each image in its content as its src alone, or with its `numbers`, as changes and changesSince give it to
// both generators
const srcItem = (item, numbers) =>
  isObject(item.content)
    ? { ...item, content: srcContent(item.content, numbers) }
    : item;
/** whether an image's value has its numbers */
const hasDarkness = (value) => isObject(value) && value.darkness != null;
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
  "perturbations",
  "userShapes",
  "roles",
  "spread",
  "sizes",
  "fixed",
  "choices",
  "variants",
  "defaultVariant",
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

// the look's patterns as given, a list of built-in names or { name: true (the built-in one) | a pattern of your own |
// { pattern, choice: false } }: the look's own, by name, and those of `choice: false`, drawn only where the look names them,
// through ref or placed directly by a layout node, never chosen for a slot
const ownPatternsOf = (given) => {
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
  return { ownPatterns, helpers };
};
// the look's sizes, layout → [width, height], copied
const sizesOf = (look) =>
  Object.fromEntries(
    Object.entries(look.sizes || {}).map(([name, [w, h]]) => [name, [w, h]]),
  );
/** checks a look's nodes and values, and every byVariant in its layouts, its own patterns and its built shapes */
const checkNodes = (look, ownPatterns, variants) => {
  checkConfig(look.layouts, ownPatterns, look.perturbations);
  checkByVariant(look.layouts, "layouts", variants);
  checkByVariant(ownPatterns, "patterns", variants);
  for (const [name, s] of Object.entries(look.userShapes || {}))
    if (isBuilt(s)) {
      // the form of every entry; without variants, checkBuiltShapes checks it
      if (variants.length) checkBuilt(name, s);
      checkByVariant(s, `userShapes.${name}`, variants);
    }
};
// the variant a call's options name, for a call that takes a design without its item. Anything but an object is ignored, so
// `designs.map(gen.check)` runs
const variantOption = (opts, call) =>
  isObject(opts) ? optionsOf(opts, ["variant"], call).variant : undefined;

// textColour's options, checked, their spelling British
const textColourOptions = (opts) => {
  let british = opts;
  if (isObject(opts))
    try {
      british = britishKeys(opts);
    } catch (e) {
      throw new Error(`textColour: ${e.message}`);
    }
  return optionsOf(british, ["on", "colour", "light", "variant"], "textColour");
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
 * @throws {Error} if no design can meet what the look's roles need, or the look names an unknown pattern, shape, colour slot or layout;
 *   if it says its colours in the form of 0.4, with the roles to write in their place;
 *   if a perturbation in `perturbations` has a mistake in it, a library one's name or a use that comes back to it, naming
 *   the place;
 *   if a built shape in `userShapes` has a part it refuses, names a shape that doesn't exist or reaches itself;
 *   if the look's `moquette` isn't major.minor, or names another version, naming both, unless `options.upgrading` is true;
 *   if a fixed design names a layout, colour, pattern, window or alternative the look doesn't have, or lacks a choice its
 *   layout draws, naming the layout and the field; if a layout with a fixed design reads the item (text, param, lookup, a
 *   cutout's content or an 'auto' part, in the layout, a pattern its fixed design reaches or a built shape), naming the node;
 *   if a variant has a setting a variant can't hold, or the look it makes is refused for any of these reasons, naming the
 *   variant; if a byVariant names a variant the look doesn't have, or lacks an entry for one; if a fixed
 *   design in a look with variants names none it has;
 *   if a choice in `choices` has no values, one twice, or one that isn't a name; if a byChoice names a choice the look
 *   doesn't have or a value the choice doesn't, or lacks an entry for one;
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
  checkNotOldForm(look);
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
        `fixed.${name} must be a design: { colours, patterns, windows, layouts, seed }`,
      );
  const variants = checkVariants(look),
    choices = checkNamedChoices(look.choices, checkName);
  if (look.palette == null)
    for (const [path, x] of [
      ["roles", look],
      ...variants.map((n) => [`variants.${n}.roles`, look.variants[n]]),
    ])
      if (x.roles !== undefined)
        throw new Error(
          `${path}: the look has no palette, so its roles have no colours to take: give palette.colours, or leave roles out`,
        );
  // without a palette, the look's patterns and slots are neither checked nor read
  look =
    look.palette != null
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
  if (look.palette != null)
    look = {
      ...look,
      roles: rolesOf(look),
      byDefault: look.roles === undefined,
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
  look = {
    ...withChoiceTables(look, choices),
    choices,
    // read before the patterns that apply them are checked, and with a palette or without
    perturbations: ownPerturbations(
      look.perturbations,
      checkName,
      checkMovesValue,
    ),
  };
  return variants.length
    ? generatorWithVariants(look, variants)
    : generatorOf(look);
}

/**
 * The generator of a look without variants, its form checked and its spelling British. Or, with `inVariant`, that of the
 * look one variant makes (variantLook), which has no byVariant left: `{ name, names, patterns, inherited, fixed }`, the
 * variant's name, the patterns the look can choose, those the variant lists (or undefined) and the slots whose lists of
 * patterns are the look's own
 */
function generatorOf(look, inVariant = null) {
  const coloured = look.palette != null;
  // the generator, in errors about a design
  const here = inVariant ? `variant "${inVariant.name}"` : "this generator";
  const its = `${here}'s`;
  // whose patterns a name isn't one of: the variant's, which the error around it names, when the look has it to choose
  const whose = (name) =>
    inVariant?.names.includes(name) ? "the variant's" : "this generator's";
  // the look's fixed designs: copied, so a later change to the look doesn't reach the generator
  const fixed = Object.fromEntries(
    Object.entries(look.fixed || {}).map(([name, d]) => [
      name,
      structuredClone(d),
    ]),
  );
  const isFixed = (name) => own(fixed, name) !== undefined;
  // the look's sizes, for draw: copied, so a later change to the look doesn't reach the generator
  const lookSizes = sizesOf(look);
  const given = look.patterns;
  const { ownPatterns, helpers } = ownPatternsOf(given);
  checkNodes(look, ownPatterns, []);
  const {
    palette,
    layouts,
    perturbations,
    spread = DEFAULTS.look.spread,
  } = look;
  const scheme = coloured
    ? roleScheme(palette, look.roles, spread, look.byDefault)
    : null;
  const colourSlots = coloured ? [...scheme.roles.keys()] : null;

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
  const library = { ...PATTERNS, ...ownPatterns };
  // the look's named choices, name → values
  const named = look.choices,
    choiceNames = Object.keys(named);
  // The look as written, and as one design draws it: every byChoice replaced by its entry for the design's value, or the
  // choice's first value where the design has none of its own, and every byContrast by the entry its colours choose. For a
  // draft, `pinned` replaces only those it holds. Those made are kept, as designs are drawn in many layouts and in turn
  const asWritten = {
    layouts,
    library,
    built,
    rigid: rigidBuilt,
    choices: null,
  };
  const made = new Map();
  const lookWith = (choices) => {
    if (!Object.keys(choices).length) return asWritten;
    const key = JSON.stringify(choices);
    let one = made.get(key);
    if (!one) {
      const shapes = forDesign(built, choices);
      one = {
        layouts: forDesign(layouts, choices),
        library: forDesign(library, choices),
        built: shapes,
        // a shape keeps its proportions when a shape this design draws in it does
        rigid:
          shapes === built ? rigidBuilt : checkBuiltShapes(shapes, plainShapes),
        choices,
      };
      // the oldest goes first, so a long series doesn't keep one for each combination of values
      if (made.size === LOOKS_KEPT) made.delete(made.keys().next().value);
      made.set(key, one);
    }
    return one;
  };
  // the values a design holds for the look's choices; `lacking` adds the first value of each it has none for
  const choicesOf = (design, lacking) =>
    Object.fromEntries(
      choiceNames
        .map((name) => {
          const v = own(design.choices, name);
          return [
            name,
            named[name].includes(v) ? v : lacking ? named[name][0] : undefined,
          ];
        })
        .filter(([, v]) => v !== undefined),
    );
  // what the byContrasts ask of a design's colours; one of a role the look lacks is refused where a layout reaches it
  const contrasts = !coloured
    ? []
    : [...contrastsIn([layouts, ownPatterns, built])]
        .map(([key, { role, against }]) => {
          const [[other, least]] = Object.entries(against);
          return { key, role, other, least };
        })
        .filter((c) => [c.role, c.other].every((r) => colourSlots.includes(r)));
  const contrastsOf = (design) => {
    if (!contrasts.length || choicesOnly(design)) return {};
    const colours = scheme.slots(design, seedOf(design));
    return Object.fromEntries(
      contrasts.map(({ key, role, other, least }) => [
        key,
        contrast(colours[role], colours[other]) >= least ? "then" : "otherwise",
      ]),
    );
  };
  // every value a design decides, for lookWith
  const decidedBy = (design) => ({
    ...choicesOf(design, true),
    ...contrastsOf(design),
  });
  const lookOf = (design) => lookWith(decidedBy(design));
  const shapesOf = (design, params, { built, rigid } = lookOf(design)) => {
    return shapesFor(plainShapes, built, rigid, seedOf(design), params);
  };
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
  // `none` is what null means there, when it can be given (see namesIn).
  const colourProblem = (c, path, none, isDefault) =>
    c == null ||
    c === false ||
    (typeof c === "string" && colourSlots.includes(c))
      ? null
      : [
          path,
          `${isDefault ? `the default, ${JSON.stringify(c)},` : JSON.stringify(c)} is not a colour slot here; the colour slots are ${colourSlots.join(", ")}${none ? `, or null for ${none}` : ""}`,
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
  // the shapes that are defaults of the look's own perturbations; every other string there is refused where it is read
  for (const [name, { settings = {} }] of Object.entries(perturbations ?? {}))
    for (const [s, x] of Object.entries(settings))
      if (typeof x === "string") {
        const p = shapeProblem(x, `perturbations.${name}.settings.${s}`);
        if (p) throw new Error(`${p[0]}: ${p[1]}`);
      }
  // whether a shape keeps its proportions, so that [w, h] can't size it
  const keepsProportions = (kind) =>
    Object.hasOwn(built, kind)
      ? rigidBuilt[kind]
      : isRigid(kind, shapeCommands(kind, plainShapes));
  const problemOf = (names, seen) => {
    if (coloured)
      for (const [c, path, none, isDefault] of names.colours) {
        const p = colourProblem(c, path, none, isDefault);
        if (p) return p;
      }
    for (const [kind, path, setting] of names.shapes) {
      if (setting && takesImage(...setting, perturbations)) continue;
      const p = shapeProblem(kind, path);
      if (p) return p;
    }
    for (const [kinds, path] of names.pairs) {
      const rigid = new Set(
        (kinds ?? windows)
          .flatMap((kind) => (kind === "$motif" ? motifs : [kind]))
          .filter(keepsProportions),
      );
      if (rigid.size)
        return [
          path,
          `[w, h] can't size a cutout whose shape keeps its proportions (${[...rigid].join(", ")}); give one number`,
        ];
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
    // the patterns layout nodes place directly, open ones with one of the motifs; a built-in one this generator can't draw
    // is reported at the node, as the look doesn't hold it
    if (coloured)
      for (const [name, path] of names.placed) {
        try {
          patternNamed(name, library, motifs);
        } catch (e) {
          return [path, e.message];
        }
        const p = patternProblem(baseName(name), seen);
        if (p)
          return Object.hasOwn(ownPatterns, baseName(name))
            ? p
            : [
                path,
                `the built-in pattern "${name}" can't be drawn by this generator (${p[0]}: ${p[1]})`,
              ];
      }
    return null;
  };
  // the first problem in a pattern, or in a pattern it draws with ref or places directly
  const patternProblem = (name, seen = new Set()) => {
    if (seen.has(name)) return null;
    seen.add(name);
    return problemOf(namesIn(library[name], `patterns.${name}`), seen);
  };

  // by default every built-in pattern this generator can draw: open ones only when there are motifs to fill them, and only
  // those whose colour slots it has (some built-in patterns use slots a look with roles of its own may lack)
  // without a palette, none: nothing is painted
  const patterns = !coloured
    ? []
    : inVariant?.patterns
      ? inVariant.patterns
      : given === undefined
        ? Object.keys(PATTERNS).filter(
            (p) =>
              (motifs.length || !isOpen(p, PATTERNS)) && !patternProblem(p),
          )
        : (Array.isArray(given) ? given : Object.keys(given)).filter(
            (p) => !helpers.has(p),
          );
  // a list of patterns to choose from: each exists, and has motifs if it is open
  const checkListed = (list) => {
    for (const p of list) {
      if (typeof p !== "string" || !Object.hasOwn(library, p))
        throw new Error(
          `patterns: ${JSON.stringify(p)} is not a built-in pattern${Array.isArray(given) ? "; to add your own, give patterns as { name: pattern }" : ""}`,
        );
      if (isOpen(p, library) && !motifs.length)
        throw new Error(
          `"${p}" needs motifs to fill it: give the generator some motifs`,
        );
    }
  };
  // every name a list of patterns uses; `seen` collects those checked, with the patterns they draw with ref
  const checkDrawn = (list, seen) => {
    for (const p of list) {
      const problem = patternProblem(p, seen);
      if (!problem) continue;
      if (Object.hasOwn(ownPatterns, p))
        throw new Error(`${problem[0]}: ${problem[1]}`);
      throw new Error(
        `patterns: the built-in pattern "${p}" can't be drawn by this generator (${problem[0]}: ${problem[1]}); leave it out${/colour slot/.test(problem[1]) ? ", or give the look that role" : ""}`,
      );
    }
  };
  checkListed(patterns);
  // in a variant, only the patterns its slots reach are checked, once its slots are known, below
  if (!inVariant) checkDrawn([...patterns, ...helpers]);
  // A pattern that can draw itself again through one placed directly is refused, as nothing would stop it: a pattern placed
  // directly starts its own depth, so only a chain of refs alone can come back to a pattern
  if (coloured) {
    const uses = new Map(
      Object.keys(ownPatterns).map((p) => {
        const { refs, placed } = namesIn(ownPatterns[p], `patterns.${p}`);
        return [
          p,
          {
            placed,
            all: [...refs, ...placed].map(([name]) => baseName(name)),
          },
        ];
      }),
    );
    for (const [p, { placed }] of uses)
      for (const [name, path] of placed) {
        const reached = new Set([baseName(name)]);
        for (const q of reached)
          for (const r of uses.get(q)?.all ?? []) reached.add(r);
        if (reached.has(p))
          throw new Error(
            `${path}: "${name}" can draw "${p}" again, and nothing would stop it; a pattern draws itself again only through ref`,
          );
      }
  }
  // every pattern a design can choose: fixed ones by name, open ones once per shape
  const expand = (list) =>
    list.flatMap((p) =>
      isOpen(p, library) ? motifs.map((s) => `${p}(${s})`) : [p],
    );
  const choices = expand(patterns);

  // a variant can have none: a layout with a fixed design is only in that design's variant
  if (!inVariant && (!layouts || !Object.keys(layouts).length))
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
  // the patterns checked so far, through the refs in a layout's corner patterns
  const drawn = new Set();
  // the slots every layout fills, and those the layouts without a fixed design fill, which items' designs choose
  const slots = { patterns: new Set(), windows: new Set() },
    inCorners = { patterns: new Set(), windows: new Set() },
    designSlots = { patterns: new Set(), windows: new Set() };
  for (const [name, l] of Object.entries(layouts)) {
    for (const [path, one] of isLayout(l)
      ? [[`layouts.${name}`, l]]
      : Object.entries(l).map(([alt, a]) => [`layouts.${name}.${alt}`, a])) {
      slotsOf(one, slots);
      // with the slots filled inside its borders' corner patterns and the patterns it places directly, which are added after
      // the layouts' own are checked
      if (coloured) slotsOf(one, inCorners, library);
      if (!isFixed(name)) slotsOf(one, designSlots, coloured ? library : null);
      const problem = problemOf(namesIn(one, path), drawn);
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
    // the look's own list loses the patterns a variant leaves out; one left empty matters only if the variant fills the slot
    const kept = inVariant?.inherited.has(slot)
      ? list.filter((p) => patterns.includes(p) || !inVariant.names.includes(p))
      : list;
    for (const p of kept)
      if (!patterns.includes(p))
        throw new Error(
          helpers.has(p)
            ? `slots.${slot}: ${notAChoice(p)}`
            : `slots: "${slot}" lists "${p}", which isn't one of ${whose(p)} patterns`,
        );
    slotChoices[slot] = expand(kept);
  }
  // every pattern slot the layouts use must have patterns to choose from
  const slotList = [...slots.patterns].sort().join(", ");
  if (coloured && slots.patterns.size && !choices.length) {
    if (inVariant?.patterns)
      throw new Error(
        `the layouts have pattern slots (${slotList}), but variants.${inVariant.name}.patterns lists none to choose${helpers.size ? " (a pattern with choice: false isn't chosen)" : ""}; list some of the look's patterns, or leave patterns out for all of them`,
      );
    if (given !== undefined)
      throw new Error(
        `the layouts have pattern slots (${slotList}), but patterns gives none to choose${helpers.size ? " (each has choice: false)" : ""}; give the generator patterns`,
      );
    throw new Error(
      `the layouts have pattern slots (${slotList}), but no built-in pattern can be drawn by this generator: every built-in pattern needs the colour slots "base" and "a"${motifs.length ? "" : " or motifs"}; give it those roles, or patterns of its own`,
    );
  }
  for (const slot of slots.patterns)
    if (own(slotChoices, slot)?.length === 0)
      throw new Error(`slots.${slot} leaves no pattern to choose`);

  // The look's slots also include those the layout nodes in a pattern's regions fill, in any pattern a filled slot can
  // choose or a layout places directly, through refs and patterns placed directly. A pattern that can draw a slot again,
  // through any of these or other slots' patterns, is not a
  // choice for that slot, as if look.slots left it out; whether it can is judged with every pattern each slot could take
  if (coloured) {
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
          const inner = slotsIn(baseName(p));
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
          for (const t of slotsIn(baseName(q)).patterns)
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
        kept = list.filter((p) => !reachOf(baseName(p)).has(slot));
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
          !own(left, slot)
            ? `slots.${slot} leaves no pattern to choose`
            : `the pattern slot "${slot}" has no pattern to choose: every pattern it could choose can draw "${slot}" again`,
        );
  }
  if (slots.windows.size && !windows.length)
    throw new Error(
      "a pattern has a cutout shaped by the design: give the generator windows (or motifs)",
    );
  // a variant's patterns: those its slots can choose, with every pattern those draw
  const reached = !inVariant
    ? patterns
    : patterns.filter((p) =>
        [...slots.patterns].some((slot) =>
          (own(slotChoices, slot) || choices).some(
            (c) => c === p || c.startsWith(`${p}(`),
          ),
        ),
      );
  if (inVariant && coloured) checkDrawn(reached, drawn);
  // a grid on a fill none of whose patterns can cut along it is refused: of a slot's, every pattern it may choose; without
  // a palette there are no patterns to check
  if (coloured) {
    const roots = [
      ...Object.entries(layouts).flatMap(([name, l]) =>
        isLayout(l)
          ? [[l, `layouts.${name}`]]
          : Object.entries(l).map(([alt, a]) => [a, `layouts.${name}.${alt}`]),
      ),
      // in a variant, only the patterns its layouts reach
      ...Object.entries(ownPatterns)
        .filter(([p]) => !inVariant || drawn.has(p))
        .map(([p, node]) => [node, `patterns.${p}`]),
    ];
    for (const [root, at] of roots)
      for (const [node, path] of namesIn(root, at).grids) {
        const names =
          node.slot === undefined
            ? refNames(node.pattern)
            : own(slotChoices, node.slot) || choices;
        if (
          names.length &&
          !names.some((p) =>
            usesGrid(library[baseName(p)], library, null, perturbations),
          )
        )
          throw new Error(
            `${path}: ${node.slot === undefined ? `no pattern it places (${names.join(", ")})` : `no pattern the slot "${node.slot}" can choose`} divides the region with subdivide, so nothing would be cut along the grid`,
          );
      }
    const filled = (node) =>
      (node.slot === undefined
        ? placedIn(node).flatMap(([v]) => refNames(v))
        : own(slotChoices, node.slot) || choices
      ).map((name) => {
        const p = baseName(name);
        return [library[p], `patterns.${p}`];
      });
    const problem =
      wrapProblem(
        roots,
        filled,
        (name) => [own(library, name), `patterns.${name}`],
        perturbations,
      ) ?? thickenProblem(roots, filled, perturbations);
    if (problem) throw new Error(problem);
  }
  // every slot is checked; from here on, the slots are those items' designs choose: a slot only layouts with fixed
  // designs reach isn't chosen
  if (Object.keys(fixed).length) {
    slots.patterns = designSlots.patterns;
    slots.windows = designSlots.windows;
  }

  // What each layout reads from an item, in any alternative and any pattern its slots can choose or it places directly:
  // `reads[layout]` as data, and the reads of each layout as a whole, for drafts and for fields no layout reads
  const slotPatternsIn = (look) => (s) =>
    !coloured
      ? []
      : typeof s !== "string"
        ? [namedIn(look, s.pattern)]
        : [...new Set((own(slotChoices, s) || choices).map(baseName))].map(
            (p) => look.library[p],
          );
  // a pattern by the name it is drawn with, in the look as written or as a design draws it (lookWith). An open one is given
  // its motif before the choices, which may choose an entry that doesn't draw the motif
  const namedIn = (look, name) => {
    const pattern = patternNamed(name, library, motifs);
    return look.choices ? forDesign(pattern, look.choices) : pattern;
  };
  // The pattern that fills a region, drawn with a design: the one it chose for a slot, given the slot's name, or the one a
  // layout places directly, given { pattern: name }
  const patternFor = (design, s) =>
    namedIn(
      lookOf(design),
      typeof s === "string" ? own(design.patterns, s) : s.pattern,
    );
  // the shapes a layout can reach: built shapes, read wherever reached; every motif an open pattern can draw; every window
  // a cutout can take (a design's reads take its own window)
  const shapeReachIn = ({ built }) => ({
    built,
    motifs,
    perturbations,
    windows: () => windows,
  });
  const slotPatterns = slotPatternsIn(asWritten),
    shapeReach = shapeReachIn(asWritten);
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
        variants: {},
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
        perturbations,
      );
      reads[name] = {
        size: size ? [...size] : null,
        ...readsData(layoutReads[name]),
        alternatives: {},
        variants: {},
      };
    } else {
      const each = Object.fromEntries(
        Object.entries(l).map(([alt, a]) => [
          alt,
          allReads(
            a,
            slotPatterns,
            library,
            undefined,
            shapeReach,
            perturbations,
          ),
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
        variants: {},
      };
    }
    for (const kind of KINDS)
      for (const field of layoutReads[name][kind].keys())
        anyRead[kind].add(field);
  }
  // a value that counts by a counter its context doesn't provide (a row in a single row of cells) is refused, wherever it
  // is drawn: in a layout, in a slot, or through each ref that draws it
  const checkCounts = (list, inLayouts) => {
    const counted = counterProblem(
      [
        ...Object.entries(inLayouts).flatMap(([name, l]) =>
          isLayout(l)
            ? [[l, `layouts.${name}`, "layout"]]
            : Object.entries(l).map(([alt, a]) => [
                a,
                `layouts.${name}.${alt}`,
                "layout",
              ]),
        ),
        ...list.map((p) => [library[p], `patterns.${p}`, "pattern"]),
      ],
      library,
      look.perturbations,
    );
    if (counted) throw new Error(`${counted[0]}: ${counted[1]}`);
  };
  checkCounts(reached, layouts);

  // A byContrast of a role the look lacks: one in a layout or a pattern is refused with its names (namesIn), so one that is
  // still reached is in a built shape
  const checkCompared = (reached) => {
    for (const { role, against } of reached.contrasts)
      for (const r of [role, Object.keys(against)[0]]) {
        const problem = colourProblem(r, "userShapes");
        if (problem)
          throw new Error(
            `${problem[0]}: a built shape has a byContrast, and ${problem[1]}`,
          );
      }
  };
  for (const r of Object.values(layoutReads)) checkCompared(r);

  // the named choices items' designs hold: those the layouts without a fixed design reach, in their own options, in any
  // pattern their slots can choose and in the shapes either can draw
  const reachedChoices = unionReads(Object.values(layoutReads)).choices,
    designChoices = choiceNames.filter((name) => reachedChoices.has(name));
  const checkValueOf = (name, value) => {
    if (typeof value !== "string")
      throw new Error(
        `the choice "${name}" is ${JSON.stringify(value) ?? String(value)}, not the name of a value; ${valuesAre(named[name])}`,
      );
    if (!named[name].includes(value))
      throw new Error(
        `${JSON.stringify(value)} is not a value of the choice "${name}"; ${valuesAre(named[name])}`,
      );
  };

  const checkPattern = (name) => {
    if (typeof name === "string" && helpers.has(baseName(name)))
      throw new Error(notAChoice(name));
    patternNamed(name, library, motifs);
    if (!choices.includes(name))
      throw new Error(
        `"${name}" is not one of ${whose(baseName(name))} patterns`,
      );
    return name;
  };

  // A fixed design: checked as a design is, field by field, given in full, and drawing nothing of the item (see itemRead)
  const inField = (path, f) => {
    try {
      return f();
    } catch (e) {
      throw new Error(`${path}: ${e.message}`);
    }
  };
  const isMissing = (path, uses = "draws") =>
    new Error(
      `${path} is missing: a fixed design gives every choice its layout ${uses}`,
    );
  const checkFixed = (name) => {
    const d = fixed[name],
      at = `fixed.${name}${inVariant?.fixed[name].wrapped ? ".design" : ""}`;
    if (coloured) {
      for (const [field, c] of inField(at, () => scheme.fields(d))) {
        if (c == null) throw isMissing(`${at}.${field}`);
        inField(`${at}.${field}`, () => scheme.hex(c));
      }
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
    const nodeIn = ({ layouts }) =>
      alts ? layouts[name][d.layouts[name]] : layouts[name];
    const lacked = [];
    for (const choice of choiceNames) {
      const value = own(d.choices, choice);
      if (value === undefined) lacked.push(choice);
      else
        inField(`${at}.choices.${choice}`, () => checkValueOf(choice, value));
    }
    // it gives every choice the layout reaches with this design: in its alternative, its patterns and windows, and the
    // entries its other choices choose
    const readsWith = (given) => {
      const look = lookWith(given);
      return allReads(
        nodeIn(look),
        (s) => {
          const p = typeof s === "string" ? own(d.patterns, s) : s.pattern;
          return coloured && p !== undefined ? [namedIn(look, p)] : [];
        },
        look.library,
        undefined,
        {
          ...shapeReachIn(look),
          windows: (slot) => [own(d.windows, slot)].filter(Boolean),
        },
        perturbations,
      );
    };
    checkCompared(readsWith(decidedBy(d)));
    const but = (choice) => {
      const { [choice]: _, ...others } = decidedBy(d);
      return others;
    };
    const missing = lacked.filter((c) => readsWith(but(c)).choices.has(c));
    if (missing.length) {
      // of several, one that no value of another leaves unread: a choice is named before those it decides
      const first = missing.find((c) =>
        missing.every(
          (o) =>
            o === c ||
            named[o].every((v) =>
              readsWith({ ...but(c), [o]: v }).choices.has(c),
            ),
        ),
      );
      throw isMissing(`${at}.choices.${first ?? missing[0]}`, "reaches");
    }
    const { library: drawnLibrary, ...drawnLook } = lookOf(d),
      node = nodeIn(drawnLook);
    // every slot the layout reaches with this design: its own, and those filled inside the patterns the design names
    const reach = slotsOf(
      node,
      { patterns: new Set(), windows: new Set() },
      coloured ? drawnLibrary : null,
    );
    if (coloured) {
      const todo = [...reach.patterns].sort().reverse();
      while (todo.length) {
        const slot = todo.pop();
        const p = own(d.patterns, slot);
        if (p === undefined) throw isMissing(`${at}.patterns.${slot}`);
        const inner = regionSlots(drawnLibrary[baseName(p)], drawnLibrary);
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
  // design names for the slots it reaches, every pattern placed directly and every pattern those draw with ref, and in
  // every built shape those name. Of a byChoice, only the entry the design's value chooses can be drawn
  const itemRead = (name, d) => {
    const look = lookOf(d),
      { layouts, library, built } = look;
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
        node = namedIn(look, p);
      } catch {
        return null;
      }
      return pattern(p, node, `patterns.${baseName(p)}`);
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
        const [relief] =
          node.type === "perturb" ? imagesRead(node, perturbations, null) : [];
        if (relief)
          return [
            `${path}.settings`,
            `"${node.name}" reads the item's image "${relief.image}"`,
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
        for (const [v] of placedIn(node))
          for (const p of refNames(v)) found.push(() => chosen(p));
        if (
          (node.type === "fill" || node.type === "border") &&
          node.slot !== undefined
        )
          found.push(() => chosen(own(d.patterns, node.slot)));
        if (node.type === "panels" && Array.isArray(node.slots))
          for (const slot of node.slots)
            if (typeof slot === "string")
              found.push(() => chosen(own(d.patterns, slot)));
        if (node.type === "shape")
          for (const k of leaves(node.kind)) found.push(() => shape(k));
        if (node.type === "perturb")
          for (const k of shapesOfHoles(node, perturbations))
            found.push(() => shape(k));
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

  // a pinned slot must be one of this generator's (a design drawn later may carry extra slots; a pin can't add them); `i`
  // is the item's place
  const checkPins = ({ pinned = {} }, i) => {
    for (const slot of Object.keys(pinned.patterns || {}))
      if (!slots.patterns.has(slot))
        throw new Error(
          `item ${i + 1}: "${slot}" is not one of ${its} pattern slots: ${[...slots.patterns].sort().join(", ")}`,
        );
    for (const slot of Object.keys(pinned.windows || {}))
      if (!slots.windows.has(slot))
        throw new Error(
          `item ${i + 1}: "${slot}" is not one of ${its} window slots${slots.windows.size ? `: ${[...slots.windows].sort().join(", ")}` : " (it has none)"}`,
        );
    for (const name of Object.keys(pinned.choices || {}))
      if (!designChoices.includes(name))
        throw new Error(
          `item ${i + 1}: "${name}" is not one of the choices ${its} designs hold${designChoices.length ? `: ${designChoices.join(", ")}` : " (they hold none)"}`,
        );
  };

  // Composes a series one item at a time: a function that gives the next item its design, from its seed, what is pinned
  // and `before`, the design of the item before it in the series. In a look with variants each variant has its own, called
  // for the variant's items, so the rhythms and the spread are the variant's; `prev`, the design before it
  // in the variant, is `before` in a look without. It gives the design and the colours drawn of it, without those stored
  // for roles its variant fixes or lacks; `drawn` is what it gave for `before`
  const composer = () => {
    const choose = scheme?.composer(),
      counts = new Map(),
      seen = (key) =>
        spread
          ? counts.get(key) || counts.set(key, new Map()).get(key)
          : undefined;
    let prev;
    return ({ seed, pinned = {} }, { design: before, drawn: near } = {}) => {
      // every choice draws from its own stream, keyed by the seed and what is being chosen, so adding a pattern slot, a window slot or
      // a layout with alternatives to the look leaves every other choice of every design as it was
      const R = (key) => rng(hash(`${seed}\u0000${key}`)),
        // the choices of the two designs a choice doesn't repeat, the one that matters most first
        neighbours = (field, key) => [
          own(before?.[field], key),
          own(prev?.[field], key),
        ];
      // without a palette, a design holds only layout choices: each comes from its own stream, as it does with one
      let colours, drawn;
      const pats = {};
      if (coloured) {
        ({ colours, drawn } = choose({ R, before: near, pinned }));
        for (const slot of [...slots.patterns].sort())
          pats[slot] = pickFrom(
            R(`pattern:${slot}`),
            own(slotChoices, slot) || choices,
            neighbours("patterns", slot),
            seen(`p:${slot}`),
          );
        Object.assign(pats, pinned.patterns);
      }
      const shp = {};
      for (const slot of [...slots.windows].sort())
        shp[slot] = pickFrom(
          R(`shape:${slot}`),
          windows,
          neighbours("windows", slot),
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
            neighbours("layouts", name),
            seen(`l:${name}`),
          );
      for (const [name, alt] of Object.entries(pinned.layouts || {}))
        if (own(chosenAlternatives, name)) lay[name] = alt;
      const values = {};
      for (const name of designChoices)
        values[name] =
          own(pinned.choices, name) ??
          pickFrom(
            R(`choice:${name}`),
            named[name],
            neighbours("choices", name),
            seen(`c:${name}`),
          );
      // the stream keeps 0.1's name, so each design gets the seed 0.1 gave it
      const designSeed = pinned.seed ?? Math.floor(R("variant")() * 1e6);
      // windows, layouts and choices are written only when the generator has window slots, layout alternatives or named choices
      const design = coloured ? { colours, patterns: pats } : {};
      if (Object.keys(shp).length) design.windows = shp;
      design.seed = designSeed;
      if (Object.keys(lay).length) design.layouts = lay;
      if (designChoices.length) design.choices = values;
      check(design);
      for (const [slot, p] of Object.entries(pats))
        tally(counts, `p:${slot}`, p);
      for (const [slot, p] of Object.entries(shp))
        tally(counts, `s:${slot}`, p);
      for (const [name, a] of Object.entries(lay))
        tally(counts, `l:${name}`, a);
      for (const [name, value] of Object.entries(values))
        tally(counts, `c:${name}`, value);
      prev = design;
      return { design, drawn };
    };
  };

  // A design holds only layout choices (windows, layouts, seed and named choices) in a look without a palette, and, in a look with one, when
  // it has no colours, or no patterns with them: there it is a draft with those choices pinned
  const choicesOnly = (design) => coloured && !hasColours(design);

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

  // A design with the first value stored for every named choice it lacks, which is what it draws; one that lacks none is
  // returned as it is. Apart from `filled`, as draw hashes a design's choices in its ids as they are stored
  const withChoices = (design) => {
    const lacks = designChoices.filter(
      (name) => own(design.choices, name) === undefined,
    );
    if (!lacks.length) return design;
    const choices = {
      ...design.choices,
      ...Object.fromEntries(lacks.map((name) => [name, named[name][0]])),
    };
    return { ...design, choices };
  };

  // A stored design as the fields that fix it while the items after it are composed: its patterns and windows for this
  // generator's slots, and each layout's alternative and each named choice as drawn (the first, when the design names
  // none), so that the items after it are composed as if it had been composed in its place
  // A design of layout choices only in a look with a palette pins only the choices it holds, for this generator's window
  // slots, layouts and named choices; the others are composed, as for a draft. Without a palette, only layout choices are pinned
  const pinsOf = (stored) => {
    // only the choices items' designs hold: another, such as one the look no longer has, isn't read
    const values = choicesOf(stored, !choicesOnly(stored));
    for (const name of Object.keys(values))
      if (!designChoices.includes(name)) delete values[name];
    if (choicesOnly(stored)) {
      const pins = { seed: seedOf(stored) };
      if (stored.colours != null) pins.colours = stored.colours;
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
      if (Object.keys(values).length) pins.choices = values;
      return pins;
    }
    const design = filled(stored);
    const pins = coloured ? scheme.pins(design, seedOf(design)) : {};
    pins.seed = seedOf(design);
    if (coloured)
      pins.patterns = Object.fromEntries(
        [...slots.patterns].map((slot) => [slot, design.patterns[slot]]),
      );
    if (slots.windows.size)
      pins.windows = Object.fromEntries(
        [...slots.windows].map((slot) => [slot, design.windows[slot]]),
      );
    const lay = {};
    for (const [name, alts] of Object.entries(chosenAlternatives))
      if (alts) {
        const alt = own(design.layouts, name);
        lay[name] = alt !== undefined && alts.includes(alt) ? alt : alts[0];
      }
    if (Object.keys(lay).length) pins.layouts = lay;
    if (Object.keys(values).length) pins.choices = values;
    return pins;
  };

  /**
   * Refuse a design that names anything outside this generator. An alternative recorded for a layout the generator no longer
   * has, or that no longer has alternatives, is ignored, and so is a pattern for a slot items' designs don't choose, such
   * as one no layout uses. A design may lack a pattern slot or window slot the generator has
   * (one the look gained after the design was made): draw fills it from the design's seed. Only the layout choices
   * (windows, layouts, seed and named choices) are checked in a design without colours, and in any design in a look without a
   * palette. A design may lack a named choice: it is drawn with the choice's first value. A choice no layout reaches for items'
   * designs isn't read.
   * In a look with variants, the design is checked against the variant `options.variant` names, or `defaultVariant`: its
   * colours, its roles and the patterns of the slots the variant reaches.
   * @param {import('./types.js').Design} design
   * @param {import('./types.js').VariantOption} [opts]  anything but an object is ignored
   * @returns {import('./types.js').Design}
   */
  function check(design, opts) {
    variantOption(opts, "check");
    if (!isObject(design))
      throw new Error("a design must be an object, as compose returns");
    if (coloured && !choicesOnly(design)) checkColours(design);
    else if (coloured && design.colours != null) scheme.check(design);
    return checkChoices(design);
  }
  // a design's colours and patterns
  function checkColours(design) {
    scheme.check(design);
    if (!isObject(design.patterns))
      throw new Error(
        "a design needs patterns: { pattern slot: pattern name }",
      );
    // a pattern slot or window slot the design lacks is filled when it is drawn (filled, above); a pattern for a slot
    // items' designs don't choose isn't read
    for (const [slot, name] of Object.entries(design.patterns)) {
      if (!slots.patterns.has(slot)) continue;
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
    if (design.choices != null && !isObject(design.choices))
      throw new Error(
        "a design's choices must be an object: { choice: value }",
      );
    // a choice items' designs don't hold, such as one the look no longer has, isn't read; one the design lacks is drawn as
    // the choice's first value
    for (const name of designChoices) {
      const value = own(design.choices, name);
      if (value !== undefined) checkValueOf(name, value);
    }
    // a design saved by moquette 0.1 has its seed as `variant`
    if (!Number.isInteger(seedOf(design)))
      throw new Error("a design needs a whole-number seed");
    return design;
  }

  // a node's keys in the look as written, through the byVariants resolved for this variant and what the design decides
  const keysAsWritten = (layouts) =>
    inVariant || choiceNames.length || contrasts.length
      ? (keys) => writtenKeys(layouts, keys)
      : undefined;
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
  // Of a byChoice, every entry, or the one for the value `pinned` holds; of a byContrast, both
  const draftFound = (name, alt, { params, content }, pinned = {}) => {
    const look = lookWith(pinned),
      l = look.layouts[name];
    const roots =
      alt !== null ? [l[alt]] : isLayout(l) ? [l] : Object.values(l);
    return unionReads(
      roots.map((root) =>
        draftReads(root, {
          params: params || {},
          content: content || {},
          patterns: slotPatternsIn(look),
          library: look.library,
          shapes: shapeReachIn(look),
          perturbations,
        }),
      ),
    );
  };
  // What a layout reads, and the alternative it is read in. With a design (filled), what it reaches: its alternative, the
  // nodes whose `when` is true, the entries its lookups choose, the children of cutouts whose image isn't given and the
  // patterns it chose (none in `placed`, the look geometry places, and none in a look without a palette); without, a draft,
  // what draftFound reads in every alternative. A design of layout choices only in a look with a palette is a draft with its
  // alternative pinned
  const foundIn = (name, design, fields, placed = null) => {
    if (design && choicesOnly(design) && !placed) {
      const chosen = own(design.layouts, name),
        alt =
          own(altReads, name) &&
          chosen !== undefined &&
          own(altReads[name], chosen)
            ? chosen
            : null;
      return {
        alt,
        found: draftFound(name, alt, fields, choicesOf(design, false)),
      };
    }
    if (!design) return { alt: null, found: draftFound(name, null, fields) };
    const alt = alternativeOf(name, design),
      { layouts, library, built } = placed ?? lookOf(design);
    return {
      alt,
      found: designReads(alt === null ? layouts[name] : layouts[name][alt], {
        seed: seedOf(design),
        params: fields.params || {},
        content: fields.content || {},
        pattern: (s) => (coloured && !placed ? patternFor(design, s) : null),
        library,
        perturbations,
        shapes: {
          built,
          motifs,
          perturbations,
          windows: (slot) => {
            const w = own(design.windows, slot);
            return w === undefined ? [] : [w];
          },
        },
      }),
    };
  };
  // the required fields a layout reads (foundIn) that `fields` ({ text, content, params }) don't give, and the params a lookup
  // it reaches finds no entry for, as problems
  const missingIn = (id, name, design, fields, placed) => {
    // a layout with a fixed design reads nothing of the item
    if (isFixed(name)) return [];
    const { alt, found } = foundIn(name, design, fields, placed),
      out = [];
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
        // geometry reads no numbers
        else if (
          r.darkness &&
          !placed &&
          isGiven(kind, own(fields[kind], field)) &&
          !hasDarkness(own(fields[kind], field))
        )
          out.push({
            item: id,
            layout: name,
            ...(alt === null ? {} : { alternative: alt }),
            kind,
            field,
            problem: "darkness",
          });
    return out;
  };
  // the images a layout reads as reliefs, drawn with a design, that have their numbers: name → { darkness, show }
  const reliefsOf = (name, design, fields) => {
    if (![...layoutReads[name].content.values()].some((r) => r.darkness))
      return {};
    const { found } = foundIn(name, design, fields);
    return Object.fromEntries(
      [...found.content]
        .filter(
          ([field, r]) => r.darkness && hasDarkness(own(fields.content, field)),
        )
        .map(([field]) => {
          const { darkness, show = null } = fields.content[field];
          return [field, { darkness, show }];
        }),
    );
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
    const unread = missing
      .filter((p) => p.problem === "darkness")
      .map((p) => JSON.stringify(p.field));
    const relief =
      unread.length > 1
        ? ` reads images ${unread.join(", ")} as reliefs, and they have no darkness; make it with toDarkness, or with moquette darkness`
        : ` reads image ${unread[0]} as a relief, and it has no darkness; make it with toDarkness, or with moquette darkness`;
    const e = new Error(
      `${who}: layout ${JSON.stringify(layout)}${alternative === undefined ? "" : ` (alternative ${JSON.stringify(alternative)})`}${by ? ` needs ${by}` : ""}${by && unmatched ? ";" : ""}${unmatched ? ` has no entry for params ${unmatched}` : ""}${unread.length ? `${by || unmatched ? ";" : ""}${relief}` : ""}`,
    );
    e.problems = missing;
    return e;
  };

  /**
   * Draw an item of a collection into one of the generator's layouts, with its design, text, content, params and size.
   * In a look with variants, it is drawn in its `variant`, or the look's `defaultVariant`, whose name default ids hash.
   * Values given in `options` are laid over the item's for this drawing only; the item isn't changed. Every required field
   * the drawing reaches must be given (see `reads`); with `placeholders`, missing text and images are drawn as placeholders.
   * A layout with a fixed design is drawn with it for any item, a draft included, and reads nothing of the item but its
   * size; its default ids hash the layout's name, the fixed design, the size and `minCell`, so every item's drawing at one
   * size is the same SVG.
   * An image's path beside the collection is read with `options.images`: bytes are written as a `data:` URL, a string as
   * the href. An image `{ src, show }` shows the part `show` as large as fits in the cutout's frame (its outline's
   * bounding box), never smaller than covering the frame with a bleed of 1, the part centred as far as that allows; its
   * size is read from a PNG, JPEG or GIF header, or given by `images` as `{ href, size }`. In a cutout with
   * `fit: 'contain'`, the image, or its `show`, is drawn whole, in the largest rectangle of its proportions inside the
   * outline; its size is read or given in the same way.
   * @param {import('./types.js').Item} item
   * @param {string} name
   * @param {import('./types.js').DrawOptions} [opts]
   * @returns {import('./types.js').DrawResult}
   * @throws {Error} if `options` has a key draw doesn't have, the message naming it; if a required field is missing (with
   *   `placeholders`, a required param) or a param matches no entry of a lookup the drawing reaches (with `placeholders`
   *   too), the message naming the item, the layout and every field, and `error.problems` listing them; if the item's
   *   design holds only layout choices; naming the item, the image and the path, for a path beside the collection that
   *   `options.images` doesn't read (no `images`, an error, nothing, or bytes that aren't PNG, JPEG or GIF, with
   *   `placeholders` too), for an image with a `show` or a contained one whose size it can't read (a plain URL, a header it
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
      ["colours", "base", "accents", "patterns"].some((k) =>
        Object.hasOwn(item, k),
      )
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
        throw new Error(`${who}: its design doesn't fit ${here}: ${e.message}`);
      }
      if (choicesOnly(item.design))
        throw new Error(
          `${who}: its design ${short(item.design)}; draw doesn't compose: give the item a design with compose`,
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
    const look = lookOf(design),
      l = own(look.layouts, name);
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
    // what shows an image reads it without its numbers
    const images = reliefsOf(name, design, { text, content, params });
    content = shownContent(content);
    const { body, anchors } = renderLayout(layout, w, h, {
      name,
      path: alt === null ? ["layouts", name] : ["layouts", name, alt],
      design,
      seed: seedOf(design),
      colours: scheme.slots(design, seedOf(design)),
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
        variant: inVariant?.name,
        darkness: Object.keys(images).length
          ? Object.fromEntries(
              Object.entries(images).map(([k, { darkness }]) => [k, darkness]),
            )
          : undefined,
        choices: choiceNames.length ? design.choices : undefined,
      }),
      writtenKeys: keysAsWritten(look.layouts),
      pattern: (s) => patternFor(design, s),
      paintOpts: {
        patterns: look.library,
        perturbations,
        images,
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
   * choices (windows, layouts, seed and named choices), and needs no palette. A layout with a fixed design is placed with it for any
   * item, a draft included. In a look with variants, each byVariant is resolved by the item's `variant`, or the look's
   * `defaultVariant`.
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
        throw new Error(`${who}: its design doesn't fit ${here}: ${e.message}`);
      }
    }
    // a byContrast is resolved by the design's colours, as draw resolves it, and nothing else of them is read
    const look = lookOf(fixedDesign ?? item.design);
    // a window slot the design lacks is filled from its seed, as draw fills it
    const design = fixedDesign
      ? withoutColours(fixedDesign)
      : filled(withoutColours(item.design));
    if (isObject(opts.content)) checkContent(opts.content, who, "geometry");
    let text = over(item.text, opts.text, "text", true, "geometry"),
      content = plainContent(
        over(item.content, opts.content, "content", false, "geometry"),
      ),
      params = over(item.params, opts.params, "params", false, "geometry");
    if (fixedDesign) [text, content, params] = [{}, {}, {}];
    const l = own(look.layouts, name);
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
    const fields = { text, content, params };
    if (
      coloured &&
      !fixedDesign &&
      choicesOnly(item.design) &&
      foundIn(name, design, fields, look).found.contrasts.size
    )
      throw new Error(
        `${who}: layout "${name}" has a byContrast, and the design ${short(item.design)}, so its colours aren't chosen yet`,
      );
    const missing = missingIn(item.id, name, design, fields, look);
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
      content: shownContent(content) || {},
      text: text || {},
      placeholders: true,
      fonts,
      idPrefix: "geometry",
      writtenKeys: keysAsWritten(look.layouts),
      pattern: () => null,
      paintOpts: {
        shapes: shapesOf(design, params || {}, look),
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
   * names. A cutout's child is reached only when the item doesn't give the image the cutout names, or the cutout has
   * `fit: 'contain'`.
   * In a look with variants, they are its problems in its variant; when it names none, or one the look doesn't have, that is
   * the only one (the kind `variant`). A look without variants lists an item's variant as unread.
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
          `${itemName(item)}: its design doesn't fit ${here}: ${e.message}`,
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
    if (coloured && design && !choicesOnly(design))
      for (const p of scheme.problems(design, seedOf(design)))
        out.push({ item: item.id, kind: "colour", ...p });
    for (const kind of KINDS)
      for (const field of Object.keys(fields[kind]))
        if (!anyRead[kind].has(field))
          out.push({ item: item.id, kind, field, problem: "unread" });
    if (!inVariant && item.variant != null)
      out.push({
        item: item.id,
        kind: "variant",
        field: "variant",
        problem: "unread",
      });
    return out;
  }

  // A new design for a stored design this generator can't draw, given by `composeWith(pinned)` in the item's place, keeping
  // every choice of the old design this generator still accepts: its seed, each layout's alternative, each window slot's
  // shape, each pattern slot's pattern, each named choice's value, and its colours (scheme.renew). Only what it can't accept
  // is chosen again; a named choice it lacks has its first value
  const renewal = (design, composeWith) => {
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
    if (design.choices == null || isObject(design.choices))
      pins.choices = Object.fromEntries(
        designChoices
          .map((name) => [
            name,
            own(design.choices, name) === undefined
              ? named[name][0]
              : design.choices[name],
          ])
          .filter(([name, value]) => named[name].includes(value)),
      );
    return scheme.renew(design, (colours) =>
      composeWith({ ...pins, ...colours }),
    );
  };

  // the colour slot → hex map of a design, checked as draw checks it; `who` names the call in errors
  const coloursOf = (design, who) => {
    if (!coloured) throw new Error(NO_PALETTE);
    try {
      check(design);
    } catch (e) {
      throw new Error(`${who}: the design doesn't fit ${here}: ${e.message}`);
    }
    if (choicesOnly(design))
      throw new Error(
        `${who}: the design ${short(design)}, so its colours aren't chosen yet: give a design with compose`,
      );
    return scheme.slots(design, seedOf(design));
  };

  /**
   * What each colour role of the look can have: a role that is a hex colour, that colour; any other, the names of the
   * palette's colours some design can have there, which `against` can make fewer than its `from`.
   * @param {import('./types.js').VariantOption} [opts]
   * @returns {Record<string, string | string[]>} by role, in the look's order
   * @throws {Error} in a look without a palette; in a look with variants, if there is no variant to give the roles of
   */
  function roles(opts) {
    variantOption(opts, "roles");
    if (!coloured) throw new Error(NO_PALETTE);
    return scheme.takes();
  }

  /**
   * The colours of a design, without drawing: the colour slot → hex map draw paints with, one for each of the look's roles. A
   * role the design lacks has the colour draw gives it.
   * In a look with variants, they are those of the variant `options.variant` names, or `defaultVariant`.
   * @param {import('./types.js').Design} design
   * @param {import('./types.js').VariantOption} [opts]  anything but an object is ignored
   * @returns {Record<string, string>}
   * @throws {Error} if the design doesn't pass check, or holds only layout choices; in a look without a palette
   */
  function colours(design, opts) {
    variantOption(opts, "colours");
    return coloursOf(design, "colours");
  }

  /**
   * The colour of text on a colour slot, as a `text` node with the same `on`, `colour` and `light` draws it: the hex of
   * `colour` (default ink), or of `light` (default base) if that contrasts more with `on`. `color` is accepted for `colour`.
   * In a look with variants, `variant` names the design's, or it is `defaultVariant`.
   * @param {import('./types.js').Design} design
   * @param {import('./types.js').TextColourOptions} opts
   * @returns {string}
   * @throws {Error} if `options` has a key textColour doesn't have, or no `on`; if a value isn't one of the design's colour
   *   slots; if the design doesn't pass check, or holds only layout choices; in a look without a palette
   */
  function textColour(design, opts) {
    const slots = coloursOf(design, "textColour");
    const { on, colour, light } = textColourOptions(opts);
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

  // a look without variants composes every item in the same way
  const part = {
    here,
    check,
    checkPins,
    choicesOnly,
    pinsOf,
    composer,
    filled,
    withChoices,
    whole: (design) => scheme.whole(design, seedOf(design)),
    renewal,
  };
  const { composeSeeds, compose, options, choose, refit } = seriesCalls({
    coloured,
    choices: named,
    roles: scheme?.chosen ?? [],
    partOf: () => part,
  });
  const { changes, changesSince } = comparisonCalls({
    generator: () => generator,
    coloured,
    layouts,
    isFixed,
    lookSizes,
  });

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
    roles,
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
      choices: copyOfChoices(named),
      perturbations: perturbationNames(perturbations),
      variants: [],
    },
  });
  if (inVariant)
    IN_VARIANT.set(generator, {
      part,
      layoutReads,
      altReads,
      drawn,
      roles: scheme?.chosen ?? [],
      // checks patterns no variant's slots reach with this variant's roles
      checkRest: (list) => {
        checkListed(list.filter((p) => !helpers.has(p)));
        checkDrawn(list, new Set());
        checkCounts(
          list.filter((p) => !helpers.has(p)),
          {},
        );
      },
    });
  SEEDS.set(generator, composeSeeds);
  SIZES.set(generator, lookSizes);
  FIXED.set(generator, fixed);
  if (coloured) COLOURED.add(generator);
  return generator;
}

/**
 * The calls that compose a series: composeSeeds, compose, options, choose and refit. `partOf(variant, who)` gives the part of the
 * generator that composes the items of a variant, or refuses it, naming `who`; a look without variants has one part, and
 * `variants` is absent. `coloured`: whether the look has a palette; `choices`: its named choices, name → values; `roles`: the
 * colour roles it lists that are chosen for each design, in any variant.
 */
function seriesCalls({ coloured, choices, roles, variants, partOf }) {
  // an item as composeSeeds takes it, without what is pinned
  const seedOfItem = ({ id, variant }) =>
    variants ? { seed: id, variant } : { seed: id };

  // Designs, composed oldest first: each depends only on the items before it, so a new item never changes an earlier
  // design. Anything pinned wins, and a pinned design still counts as a neighbour. `names` are the items in errors about
  // colours pinned that leave a role none
  function composeSeeds(items, names) {
    if (!Array.isArray(items))
      throw new Error(
        'compose takes an array of items, e.g. [{ seed: "first-post" }]',
      );
    items = items.map((item, i) => asItem(item, i, variants));
    const parts = items.map((item, i) => {
      const part = partOf(item.variant, `item ${i + 1}`);
      part.checkPins(item, i);
      return part;
    });
    const composers = new Map();
    let before;
    return items.map((item, i) => {
      const part = parts[i];
      if (!composers.has(part)) composers.set(part, part.composer());
      try {
        before = composers.get(part)(item, before);
      } catch (e) {
        throw names ? new Error(`${names[i]}: ${e.message}`) : e;
      }
      return before.design;
    });
  }

  /**
   * Gives every item of a collection that has no design one, composed after the items before it. In a look with `choices`,
   * a design holds a value of each choice its layouts, their patterns and shapes can read, spread along the series as a
   * slot's patterns are. An item that has a design
   * is returned unchanged, and is context for the items after it. In a look with a palette, a design without colours holds
   * only layout choices: its item is composed as a draft, with those choices pinned. Every stored design is checked against
   * this generator, wherever it is in the collection. Reads each item's `id` and `design` only, and in a look with
   * variants its `variant`, whose colours, roles, patterns and slots its design is composed from; a design given as
   * `null` counts as absent.
   * @param {import('./types.js').Collection} collection  items in the series' order
   * @param {import('./types.js').ComposeOptions} [options]
   * @returns {import('./types.js').ComposeResult}
   * @throws {Error} if the collection isn't one (a list of objects with no unknown keys and unique ids; the values of fields
   *   compose doesn't read aren't checked), in a look with variants if an item names none and there is no `defaultVariant`,
   *   or names one the look doesn't have, if any stored design doesn't fit this generator, or with `strict` if an item has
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
      (isObject(item.design) && coloured && !hasColours(item.design));
    const added = collection.filter(draft).map((item) => item.id);
    if (options.strict && added.length)
      throw new Error(
        `compose (strict): ${added.length === 1 ? "an item has" : `${added.length} items have`} no design${coloured && collection.some((item) => item.design != null && draft(item)) ? " or an incomplete one" : ""}: ${added.map((id) => JSON.stringify(id)).join(", ")}`,
      );
    // the part of the generator that composes each item, of the item's variant
    const parts = collection.map((item, n) =>
      partOf(item.variant, itemName(item, n)),
    );
    // every stored design is checked, so a collection passes or fails whatever the order of its items
    collection.forEach((item, n) => {
      if (item.design == null) return;
      try {
        parts[n].check(item.design);
      } catch (e) {
        throw new Error(
          `${itemName(item, n)}: its design doesn't fit ${parts[n].here}: ${e.message}`,
        );
      }
    });
    // the items up to the last one without a design are composed; the items after it are returned as they are
    const end = collection.findLastIndex(draft) + 1;
    const seeds = collection.slice(0, end).map((item, n) => ({
      ...seedOfItem(item),
      ...(item.design != null && { pinned: parts[n].pinsOf(item.design) }),
    }));
    const designs = composeSeeds(
      seeds,
      collection.map((item, n) => itemName(item, n)),
    );
    return {
      collection: collection.map((item, n) =>
        draft(item) ? { ...item, design: designs[n] } : item,
      ),
      added,
    };
  }

  // The item `id` names, for options and choose: its place and the item, or for an id not in the collection (a new item),
  // the place it goes, `at` (from 0 to the collection's length; the end by default). With the part of the generator that
  // composes it: of the item's variant, or for a new item of `variant`
  const placeOf = (collection, id, { at, variant }, who) => {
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
      if (variant != null)
        throw new Error(
          `${who}: ${name} is in the collection, where it names its own variant; variant is for a new item only`,
        );
      const item = collection[n];
      return { n, item, name, part: partOf(item.variant, name) };
    }
    if (variant != null && typeof variant !== "string")
      throw new Error(
        `${who}: variant, the variant of the new ${name}, must be a string; got ${JSON.stringify(variant) ?? String(variant)}`,
      );
    const part = partOf(variant, name);
    if (at == null) return { n: collection.length, name, part };
    if (!Number.isInteger(at) || at < 0 || at > collection.length)
      throw new Error(
        `${who}: at, the place of the new ${name}, must be a whole number from 0 to ${collection.length}; got ${JSON.stringify(at) ?? String(at)}`,
      );
    return { n: at, name, part };
  };

  /**
   * Up to `count` distinct designs for one item, each composed in the item's place: after the items before it (designs
   * compose would give the drafts among them), with this generator. The same arguments give the same designs; another
   * `roll` gives others. Nothing is stored. The parts listed in `keep` are the same in every design, taken from `current`,
   * else from the item's stored design. `"choices"` is every named choice and `"choices.treatment"` one; one the item's
   * variant doesn't reach keeps nothing. Fewer than `count` are returned when no more distinct designs are found. An item
   * whose design (or `current`) holds only layout choices is a draft with those choices pinned: every design keeps them.
   * @param {import('./types.js').Collection} collection  items in the series' order
   * @param {string} id  the item's id; an id not in the collection is a new item, placed at the end or at `at`
   * @param {import('./types.js').OptionsOptions} [opts]
   * @returns {import('./types.js').Design[]}
   * @throws {Error} if the collection isn't one or a stored design doesn't fit this generator (as compose), if `current`
   *   doesn't fit it, if a part to keep has no design to come from or names a choice the look doesn't have, if `at` or `variant` is given for an item in the
   *   collection, or if `at` isn't a place from 0 to the collection's length; the message names the item; in a look without a palette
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
      variant,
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
      // one named choice, "choices.treatment"
      if (typeof p === "string" && p.startsWith(ONE_CHOICE)) {
        const choice = p.slice(ONE_CHOICE.length);
        if (!Object.hasOwn(choices, choice))
          throw new Error(
            `options can't keep ${JSON.stringify(p)}: the look has no choice "${choice}"${Object.keys(choices).length ? `; its choices are ${Object.keys(choices).join(", ")}` : ""}`,
          );
        return p;
      }
      // one role's colour, "colours.base"
      if (typeof p === "string" && p.startsWith(ONE_COLOUR)) {
        const role = p.slice(ONE_COLOUR.length);
        if (!roles.includes(role))
          throw new Error(
            `options can't keep ${JSON.stringify(p)}: no colour is chosen for a role "${role}"; those chosen are ${roles.join(", ")}`,
          );
        return p;
      }
      if (typeof p !== "string" || !Object.hasOwn(PARTS, p))
        throw new Error(
          `options can't keep ${JSON.stringify(part) ?? String(part)}; the parts are ${Object.keys(PARTS).join(", ")}`,
        );
      return p;
    });
    const { n, item, name, part } = placeOf(
      collection,
      id,
      { at, variant },
      "options",
    );
    // every stored design is checked, as compose checks it, and the drafts before the item get the designs compose gives them
    const composed = compose(collection).collection;
    let from = item?.design ?? null;
    if (current != null) {
      try {
        part.check(current);
      } catch (e) {
        throw new Error(
          `options: the current design of ${name} doesn't fit ${part.here}: ${e.message}`,
        );
      }
      from = current;
    }
    const kept = {};
    if (from != null && part.choicesOnly(from)) {
      // a design of layout choices only pins those it holds; it has no colours or patterns to keep
      Object.assign(kept, part.pinsOf(from));
      for (const p of parts)
        if (p === "patterns" || (/^colours\b/.test(p) && from.colours == null))
          throw new Error(
            `options: the design of ${name} ${short(from)}, so it has no ${p} to keep`,
          );
    } else if (parts.length) {
      if (from == null)
        throw new Error(
          `options: ${name} has no stored design to keep ${parts.join(", ")} from; give the design as current`,
        );
      const pins = part.pinsOf(from);
      for (const p of parts)
        if (p.startsWith(ONE_CHOICE)) {
          // one the item's variant doesn't reach keeps nothing
          const choice = p.slice(ONE_CHOICE.length),
            value = own(pins.choices, choice);
          if (value !== undefined)
            kept.choices = { ...kept.choices, [choice]: value };
        } else if (p.startsWith(ONE_COLOUR)) {
          const role = p.slice(ONE_COLOUR.length),
            c = own(pins.colours, role);
          if (c !== undefined) kept.colours = { ...kept.colours, [role]: c };
        } else
          for (const k of PARTS[p])
            if (pins[k] !== undefined) kept[k] = pins[k];
    }
    const context = composed.slice(0, n).map((x) => ({
      ...seedOfItem(x),
      pinned: partOf(x.variant, itemName(x)).pinsOf(x.design),
    }));
    // each option is composed on its own after the context, so each is what the item gets in that place with those kept
    // parts. Option seeds don't name the item. Repeats are skipped; up to count * 8 seeds are tried
    const out = [];
    const seen = new Set();
    for (let i = 0; out.length < count && i < count * 8; i++) {
      const design = composeSeeds(
        [
          ...context,
          {
            ...seedOfItem({
              id: `~${roll}~${i}`,
              variant: item?.variant ?? variant,
            }),
            pinned: kept,
          },
        ],
        [...context, item].map(() => `options: ${name}`),
      ).pop();
      const key = JSON.stringify(design);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(design);
    }
    return out;
  }

  /**
   * Stores a design on one item: returns a new collection in which that item has `design`. Every other item, and every
   * other field of the item, is unchanged; the collection given isn't changed. A new id is added as an item `{ id, design }`,
   * or `{ id, variant, design }` when `variant` is given, at place `at`, the end by default. A design without `patterns`, such
   * as one that holds only some colours, is stored as given and its item is a draft: compose gives it the rest.
   * @param {import('./types.js').Collection} collection  items in the series' order
   * @param {string} id  the item's id; an id not in the collection is a new item
   * @param {import('./types.js').Design} design  a design that passes check
   * @param {import('./types.js').ChooseOptions} [opts]
   * @returns {import('./types.js').Collection}
   * @throws {Error} if the collection isn't one, if the design doesn't pass check, if `at` or `variant` is given for an item in the
   *   collection, or if `at` isn't a place from 0 to the collection's length; the message names the item
   */
  function choose(collection, id, design, opts = {}) {
    checkItems(collection);
    const { at, variant } = optionsOf(opts, ["at", "variant"], "choose");
    const { n, item, name, part } = placeOf(
      collection,
      id,
      { at, variant },
      "choose",
    );
    try {
      part.check(design);
    } catch (e) {
      throw new Error(
        `choose: the design for ${name} doesn't fit ${part.here}: ${e.message}`,
      );
    }
    if (item) return collection.map((x, k) => (k === n ? { ...x, design } : x));
    const added = { id, ...(variant != null && { variant }), design };
    return [...collection.slice(0, n), added, ...collection.slice(n)];
  }

  /**
   * Applies a look change: returns the collection as this generator, the changed look, has it. Every stored design this
   * generator can draw (that passes check) is kept; for a pattern slot or window slot it lacks, the choice draw fills in is
   * stored on it, for a named choice it lacks, the choice's first value, and for a colour role it lacks, the colour draw gives it, so it draws as
   * it did. Every stored design this generator can't draw is given a new design, composed in its place after the items
   * before it (as compose and options compose), keeping every choice of the old design this generator accepts: its seed, each layout's
   * alternative, each window slot's shape, each pattern slot's pattern, each named choice's value and each role's colour; only
   * the others are chosen again. These are the items `changes` lists
   * with an error without `layout` for the new look. Drafts, and every field but `design`, are unchanged; the collection given isn't changed. The same
   * collection gives the same result. When `changes` lists nothing, no design is renewed and the collection returned is
   * equal to the one given, apart from the filled-in choices. A design of layout choices only is left as it is.
   * @param {import('./types.js').Collection} collection  items in the series' order
   * @returns {import('./types.js').RefitResult}
   * @throws {Error} if the collection isn't one (as compose); in a look without a palette; in a look with variants, if items name
   *   no variant, or one the look doesn't have, naming them all
   */
  function refit(collection) {
    if (!coloured) throw new Error(NO_PALETTE);
    checkItems(collection);
    // an item's kind is the application's to choose: every item whose variant the look lacks is named at once
    const parts = [],
      lost = [];
    for (const [n, item] of collection.entries())
      try {
        parts.push(partOf(item.variant, itemName(item, n)));
      } catch (e) {
        lost.push(e);
      }
    if (lost.length === 1) throw lost[0];
    if (lost.length)
      throw new Error(
        `refit: ${lost.length} items name no variant the look has; give each one first:\n  ${lost.map((e) => e.message).join("\n  ")}`,
      );
    const out = [],
      renewed = [];
    for (const [n, item] of collection.entries()) {
      const part = parts[n];
      if (
        item.design == null ||
        (isObject(item.design) && !hasColours(item.design))
      ) {
        out.push(item);
        continue;
      }
      let fits = true;
      try {
        part.check(item.design);
      } catch {
        fits = false;
      }
      if (fits) {
        const design = part.whole(part.withChoices(part.filled(item.design)));
        out.push(design === item.design ? item : { ...item, design });
        continue;
      }
      const context = compose(out).collection.map((x, i) => ({
        ...seedOfItem(x),
        pinned: parts[i].pinsOf(x.design),
      }));
      const design = part.renewal(item.design, (pinned) =>
        composeSeeds([...context, { ...seedOfItem(item), pinned }]).pop(),
      );
      out.push({ ...item, design });
      renewed.push(item.id);
    }
    return { collection: out, renewed };
  }

  return { composeSeeds, compose, options, choose, refit };
}

// The item a fixed layout is compared with, which has no design of its own, and how every version since 0.2 refuses it in
// a layout its look doesn't fix: for its design or, in a look with variants and no defaultVariant, its variant
const FIXED_ITEM = { id: "fixed" };
const UNFIXED = /^item "fixed" (has no design|names no variant)/;

/**
 * The calls that compare the series' drawings with another generator's: changes and changesSince. `generator` gives this
 * generator, of the look with these `layouts`, `lookSizes` and fixed layouts; `coloured`: whether it has a palette.
 */
function comparisonCalls({ generator, coloured, layouts, isFixed, lookSizes }) {
  // The sizes changes and changesSince add in their options, checked: layout → [[width, height], …]
  const addedSizes = (opts, call) => {
    const { sizes = {} } = optionsOf(opts, ["sizes"], call);
    const whose = call === "changes" ? "changes'" : "changesSince's";
    if (!isObject(sizes))
      throw new Error(
        `${whose} sizes must be an object: { layout: [[width, height], …] }`,
      );
    for (const [name, list] of Object.entries(sizes)) {
      if (!own(layouts, name))
        throw new Error(
          `${whose} sizes: "${name}" is not one of this generator's layouts`,
        );
      if (!Array.isArray(list) || !list.every(isSize))
        throw new Error(
          `${whose} sizes.${name} must be a list of [width, height], numbers above 0`,
        );
    }
    return sizes;
  };

  // The comparison changes and changesSince (`since`) make, as they return it. `sides` are the two generators, the older
  // first, each [its name in errors, the generator]; `once` the layouts compared once, not per item; `lacks` tells the
  // layouts listed without drawing them; `otherSizes` the other look's sizes; `added` the options' sizes; `geometric`
  // compares geometry in place of drawings
  // a version without variants refuses an item that names one, so it is given the item without it
  // and one without perturbations refuses an image with numbers
  const itemFor = (g, given) => {
    const item =
      g.vocabulary.perturbations === undefined ? srcItem(given, false) : given;
    if (g.vocabulary.variants !== undefined || item.variant === undefined)
      return item;
    const { variant: _, ...rest } = item;
    return rest;
  };
  // checks a stored design as `g` draws it, in the item's variant in a look with variants
  const checkFits = (g, item) => {
    const fits = FITS.get(g);
    const { variant } = item;
    if (fits) fits(item);
    else if (g.vocabulary.variants?.includes(variant))
      checkIn(variant, () => g.check(item.design, { variant }));
    else
      g.check(
        item.design,
        g.vocabulary.variants?.length && variant != null
          ? { variant }
          : undefined,
      );
  };
  const compareSides = (
    collection,
    sides,
    { since, once, lacks, otherSizes, added, geometric },
  ) => {
    const drawn = (g, item, name, size) =>
      geometric
        ? JSON.stringify(g.geometry(itemFor(g, item), name, { size }))
        : g.draw(itemFor(g, item), name, {
            size,
            id: "changes",
            ...(since ? {} : { placeholders: true }),
            [PATHS_AS_WRITTEN]: true,
          }).svg;
    // one layout, at the size each side resolves and at each of `more`, added to the entry's lists
    const compareLayout = (entry, item, name, more) => {
      const itemSize = own(item.sizes, name),
        mine = itemSize ?? own(lookSizes, name);
      const pairs = more.map((size) => [size, size]);
      if (mine) pairs.unshift([mine, itemSize ?? own(otherSizes, name)]);
      if (!pairs.length) {
        entry.unsized.push(name);
        return;
      }
      let differs = false;
      // each side's error, at the first size it fails at
      const failed = [];
      const each = new Map(pairs.map((pair) => [JSON.stringify(pair), pair]));
      for (const pair of each.values()) {
        // the other look has no size for it
        if (!pair[1]) {
          differs = true;
          continue;
        }
        const [a, b] = sides.map(([side, g], k) => {
          try {
            return drawn(g, item, name, pair[k]);
          } catch (e) {
            failed[k] ??= !g.vocabulary.layouts.includes(name)
              ? `${side}'s look has no layout "${name}"`
              : once.includes(name) && UNFIXED.test(e.message)
                ? `${side}'s look gives "${name}" no fixed design: compare the look without \`fixed\` first, then add it and check "${name}" with \`changes\``
                : `${side} can't draw it in "${name}" at ${pair[k].join(" x ")}: ${e.message}`;
            return null;
          }
        });
        if (a !== null && b !== null && a !== b) differs = true;
      }
      if (differs) entry.layouts.push(name);
      for (const error of failed)
        if (error) entry.errors.push({ layout: name, error });
    };
    const stored = collection.filter(
      (item) =>
        item.design != null &&
        !(isObject(item.design) && coloured && !hasColours(item.design)),
    );
    const fixedEntry = { layouts: [], errors: [], unsized: [] };
    // while no item is stored, the look is being set up and its fixed layouts aren't compared
    if (stored.length)
      for (const name of once)
        compareLayout(fixedEntry, FIXED_ITEM, name, [
          ...stored.map((item) => own(item.sizes, name)).filter(Boolean),
          ...(own(added, name) || []),
        ]);
    const names = Object.keys(layouts).filter((name) => !once.includes(name));
    const items = [];
    for (const one of stored) {
      // each image as its src, with its numbers: a show is placed by this version's draw, which a previous version doesn't have, and
      // two looks are compared, not framing
      const item = srcItem(one, true);
      const entry = { id: item.id, layouts: [], errors: [], unsized: [] };
      let news = false;
      for (const [side, g] of sides) {
        try {
          checkFits(g, item);
        } catch (e) {
          entry.errors.push({
            error: `${side} can't draw its design: ${e.message}`,
          });
        }
      }
      if (!entry.errors.length)
        for (const name of names)
          if (lacks(name)) entry.layouts.push(name);
          else compareLayout(entry, item, name, own(added, name) || []);
      if (!since) {
        // against the new look's layouts as a whole when the item's design doesn't fit it
        const [[, current], [, next]] = sides;
        try {
          entry.problems = next.problems(item);
        } catch {
          entry.problems = next.problems({ ...item, design: null });
        }
        // a colour the current look says the same of is no change: it doesn't list the item by itself
        const written = (p) => JSON.stringify(p),
          colours = entry.problems.filter((p) => p.kind === "colour");
        news = colours.length < entry.problems.length;
        if (colours.length && !news && !entry.errors.length) {
          const before = current.problems(item).map(written);
          news = colours.some((p) => !before.includes(written(p)));
        }
      }
      if (
        entry.layouts.length ||
        entry.errors.length ||
        entry.unsized.length ||
        news
      )
        items.push(entry);
    }
    return { fixed: fixedEntry, items };
  };

  /**
   * Lists the stored items whose drawings `next`, a generator with a changed look, would change: each item drawn with this
   * generator and with `next`, in every layout of this generator, is compared. Both draw with placeholders, so a missing
   * field is drawn rather than refused. When either look has no palette, their geometry is compared in place of their
   * drawings. Each item listed carries its problems against `next` (see `problems`), and an item with problems is listed
   * even when its drawings are equal, but not for colours alone that this look's `problems` gives the same. Drafts are skipped, and in a look with a palette, so are designs of layout choices
   * only. Changes nothing.
   *
   * Each generator draws the item at the size it resolves, as draw does: the item's `sizes[layout]`, else that generator's
   * `sizes[layout]`. A drawing that differs only because the look's size changed is a change, and so is a layout `next`
   * doesn't have or has no size for; a layout only `next` has isn't listed. Both also draw the item at every size
   * `options.sizes` adds for that layout. A layout this generator has no size for, with none added, isn't compared, and is
   * listed in `unsized`. Both drawings use one fixed SVG id prefix: SVG ids aren't compared, only the drawings. The cost is
   * two drawings per item, layout and size.
   *
   * A layout either generator can't draw is listed in `errors`, once for each generator that fails, for the first size it
   * fails at; every other layout and size is still compared. A design a generator can't draw at all gives one error
   * without `layout`, and the item's layouts aren't compared; so does an item that names no variant, or one the look lacks,
   * in a look with variants.
   *
   * A layout both looks give a fixed design is compared once, not per item: at the look's size, each size a stored item
   * gives for it and each size `options.sizes` adds, and only when the collection holds a stored design. These layouts are
   * listed in `fixed`, and left out of the items' entries. A layout only one look gives a fixed design is compared per item.
   * @param {import('./types.js').Collection} collection  items in the series' order
   * @param {import('./types.js').Generator} next  a generator from createGenerator, with the changed look
   * @param {import('./types.js').ChangesOptions} [opts]
   * @returns {import('./types.js').LookChanges} `fixed`, for the layouts both looks fix, and `items`, an entry for each
   *   listed item in the series' order; every list is empty when there is nothing to list
   * @throws {Error} if the collection isn't one (as compose), if `next` isn't a generator, or if `options.sizes` names a
   *   layout this generator doesn't have or isn't lists of [width, height]
   */
  function changes(collection, next, opts = {}) {
    checkItems(collection);
    if (!SEEDS.has(next))
      throw new Error(
        "changes compares with another look: give it a generator from createGenerator",
      );
    const added = addedSizes(opts, "changes");
    const theirs = new Set(next.vocabulary.layouts),
      theirFixed = FIXED.get(next);
    return compareSides(
      collection,
      [
        ["the current look", generator()],
        ["the new look", next],
      ],
      {
        since: false,
        once: Object.keys(layouts).filter(
          (name) => isFixed(name) && own(theirFixed, name) !== undefined,
        ),
        lacks: (name) => !theirs.has(name),
        otherSizes: SIZES.get(next),
        added,
        geometric: !coloured || !COLOURED.has(next),
      },
    );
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
   * and at every size `options.sizes` gives for it. The list is exact only at the sizes drawn. A layout with no size isn't
   * compared, and is listed in `unsized`. Both drawings use one fixed SVG id prefix. The cost is two drawings per item,
   * layout and size. A version of moquette without variants is given each item without its `variant`.
   *
   * A layout either generator can't draw, one `previous` doesn't have included, is listed in `errors`, as `changes` lists it.
   *
   * A layout this generator gives a fixed design is compared once, not per item, as `changes` compares it, when the
   * collection holds a stored design. One `previous` can't draw is an error in `fixed`, which says whether its look lacks
   * the layout, gives it no fixed design, or can't draw it.
   * @param {import('./types.js').Collection} collection  items in the series' order
   * @param {import('./types.js').Generator} previous  a generator from the previous version, made from
   *   the look as that version drew it
   * @param {import('./types.js').ChangesSinceOptions} [opts]
   * @returns {import('./types.js').VersionChanges} `fixed`, for the layouts this look fixes, and `items`, an entry for each
   *   listed item in the series' order; every list is empty when every layout compared was drawn, and drawn the same
   * @throws {Error} if the collection isn't one (as compose); if `previous` isn't a generator, or is from moquette 0.1; if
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
    const added = addedSizes(opts, "changesSince");
    return compareSides(
      collection,
      [
        ["the previous version", previous],
        ["this version", generator()],
      ],
      {
        since: true,
        once: Object.keys(layouts).filter(isFixed),
        // one the previous version doesn't have is an error on each item: an upgrade compares one look
        lacks: () => false,
        otherSizes: lookSizes,
        added,
        geometric: !coloured,
      },
    );
  }

  return { changes, changesSince };
}

// a copy of a look's named choices, for its vocabulary
const copyOfChoices = (choices) =>
  Object.fromEntries(
    Object.entries(choices).map(([name, values]) => [name, [...values]]),
  );
/**
 * The generator of a look with variants, its form checked and its spelling British: one generator for each variant, made
 * from its own look, and calls that take the item's, or the one their options name.
 */
function generatorWithVariants(look, variants) {
  const coloured = look.palette != null,
    { defaultVariant } = look;
  const { ownPatterns, helpers } = ownPatternsOf(look.patterns);
  checkNodes(look, ownPatterns, variants);
  // every pattern the look names, and those it can choose
  const named = !coloured
      ? []
      : Array.isArray(look.patterns)
        ? look.patterns
        : Object.keys(look.patterns ?? {}),
    names =
      look.patterns === undefined
        ? Object.keys(PATTERNS)
        : named.filter((p) => !helpers.has(p));
  if (!Object.keys(look.layouts || {}).length)
    throw new Error("a generator needs at least one layout");
  /** a variant's name, or `defaultVariant` for none; refuses one the look lacks: `who` names the item or the call */
  const variantOf = (name, who) => {
    const variant = name ?? defaultVariant;
    if (variant === undefined)
      throw new Error(
        `${who} names no variant, and the look has no defaultVariant; ${variantsAre(variants)}`,
      );
    if (!variants.includes(variant))
      throw new Error(
        `${who} names the variant ${JSON.stringify(variant) ?? String(variant)}, which the look doesn't have; ${variantsAre(variants)}`,
      );
    return variant;
  };
  const fixed = fixedInVariants(look.fixed, variantOf);
  const each = {};
  for (const name of variants)
    try {
      const { look: its, inherited } = variantLook(look, name, names, fixed);
      each[name] = generatorOf(its, {
        name,
        names,
        patterns: coloured ? look.variants[name].patterns?.slice() : undefined,
        inherited,
        fixed,
      });
    } catch (e) {
      throw new Error(`variant "${name}": ${e.message}`);
    }
  const parts = variants.map((name) => IN_VARIANT.get(each[name]));
  // a pattern no variant draws is checked as each could draw it, and refused when none can, as the first says why
  const checkRest = (name, list) => {
    try {
      IN_VARIANT.get(each[name]).checkRest(list);
      return null;
    } catch (e) {
      return new Error(`variant "${name}": ${e.message}`);
    }
  };
  for (const p of named.filter(
    (p) => !parts.some(({ drawn }) => drawn.has(p)),
  )) {
    const refusals = variants.map((name) => checkRest(name, [p]));
    if (refusals.every(Boolean)) throw refusals[0];
  }

  /** the generator of the variant `name`, or of `defaultVariant`; `who` names the item or the call */
  const inVariant = (name, who) => each[variantOf(name, who)];
  // the generator of an item's variant; any generator refuses what isn't an item
  const ofItem = (item) =>
    isObject(item) &&
    isId(item.id) &&
    (item.variant == null || typeof item.variant === "string")
      ? inVariant(item.variant, itemName(item))
      : each[variants[0]];

  // the generator that draws an item in a layout: of the variant of the layout's fixed design, else of the item's
  const drawing = (item, layout) => {
    const design = own(fixed, layout);
    return design ? each[design.variant] : ofItem(item);
  };

  // what a layout reads in any variant, and in each; one with a fixed design is only in that design's variant, and reads
  // nothing of the item
  const reads = {};
  for (const layout of Object.keys(look.layouts)) {
    const { size, alternatives } =
      each[own(fixed, layout)?.variant ?? variants[0]].reads[layout];
    const readIn = (p) => p.layoutReads[layout] ?? newReads();
    reads[layout] = {
      size: size && [...size],
      ...readsData(unionReads(parts.map(readIn))),
      alternatives: Object.fromEntries(
        Object.keys(alternatives).map((alt) => [
          alt,
          readsData(
            unionReads(
              parts.map((p) => p.altReads[layout]?.[alt] ?? newReads()),
            ),
          ),
        ]),
      ),
      variants: Object.fromEntries(
        variants.map((name, i) => [name, readsData(readIn(parts[i]))]),
      ),
    };
  }
  // the names of every variant's vocabulary, each once
  const all = (of) => [
    ...new Set(variants.flatMap((name) => of(each[name].vocabulary))),
  ];
  const { motifs, windows, fonts } = each[variants[0]].vocabulary;
  const colours = coloured ? { ...look.palette.colours } : {};
  const { composeSeeds, compose, options, choose, refit } = seriesCalls({
    coloured,
    choices: look.choices,
    roles: [...new Set(parts.flatMap(({ roles }) => roles))],
    variants,
    partOf: (name, who) => IN_VARIANT.get(inVariant(name, who)).part,
  });
  const lookSizes = sizesOf(look);
  const { changes, changesSince } = comparisonCalls({
    generator: () => generator,
    coloured,
    layouts: look.layouts,
    isFixed: (name) => own(fixed, name) !== undefined,
    lookSizes,
  });
  /** the problems of an item in its variant; of one without a variant the look has, that alone */
  const problems = (item) => {
    checkItem(item, undefined, true);
    const variant = item.variant ?? defaultVariant;
    if (variant !== undefined && variants.includes(variant))
      return each[variant].problems(item);
    const problem = { item: item.id, kind: "variant", field: "variant" };
    return [
      variant === undefined
        ? { ...problem, problem: "missing" }
        : { ...problem, value: variant, problem: "unmatched" },
    ];
  };
  const generator = deepFreeze({
    compose,
    options,
    choose,
    changes,
    changesSince,
    refit,
    draw: (item, name, opts) => drawing(item, name).draw(item, name, opts),
    geometry: (item, name, opts) =>
      drawing(item, name).geometry(item, name, opts),
    colours: (design, opts) =>
      inVariant(variantOption(opts, "colours"), "colours").colours(design),
    roles: (opts) => inVariant(variantOption(opts, "roles"), "roles").roles(),
    textColour: (design, opts) =>
      inVariant(textColourOptions(opts).variant, "textColour").textColour(
        design,
        opts,
      ),
    problems,
    reads,
    check: (design, opts) =>
      inVariant(variantOption(opts, "check"), "check").check(design),
    hex: (name) => {
      if (!coloured) throw new Error(NO_PALETTE);
      const hex = own(colours, name);
      if (!hex) throw new Error(`"${name}" is not a colour in this palette`);
      return hex;
    },
    vocabulary: {
      colours: Object.keys(colours),
      patterns: all((v) => v.patterns),
      motifs: motifs.slice(),
      windows: windows.slice(),
      layouts: Object.keys(look.layouts),
      fonts: fonts.slice(),
      slots: {
        patterns: all((v) => v.slots.patterns).sort(),
        windows: all((v) => v.slots.windows).sort(),
      },
      choices: copyOfChoices(look.choices),
      perturbations: perturbationNames(look.perturbations),
      variants: variants.slice(),
    },
  });
  SEEDS.set(generator, composeSeeds);
  SIZES.set(generator, lookSizes);
  FIXED.set(generator, fixed);
  FITS.set(generator, (item) => {
    const variant = variantOf(item.variant, itemName(item));
    checkIn(variant, () => each[variant].check(item.design));
  });
  if (coloured) COLOURED.add(generator);
  return generator;
}
