// Variants of a look: named settings laid over the look's own, and byVariant tables, which layouts, patterns and built
// shapes read by the item's variant. A look with variants is made into one look for each variant: its settings laid over
// the look's and every byVariant replaced by the variant's entry, so nothing after this module meets a byVariant.

import { isBuilt } from "./shapes.js";
import { isByVariant, chosenKeys, markChosen } from "./values.js";
import { britishPalette } from "./validate.js";
import { variantRoles } from "./roles.js";
import { own } from "./util.js";

// the settings a variant may hold, and those of its palette
const VARIANT_KEYS = [
  "roles",
  "accents",
  "rules",
  "patterns",
  "slots",
  "palette",
];
const PALETTE_KEYS = ["colours", "loud", "ink", "fixed"];

const isObject = (x) =>
  x !== null && typeof x === "object" && !Array.isArray(x);
const isNameList = (x) =>
  Array.isArray(x) && x.every((s) => typeof s === "string");
const quoted = (names) => names.map((n) => JSON.stringify(n)).join(", ");

/** a look's variants, in the words of errors: `the variants are art, digital` */
export const variantsAre = (names) => `the variants are ${names.join(", ")}`;

/**
 * Checks the form of a look's `variants` and `defaultVariant`: the names, and the settings each variant holds. Their values
 * are checked with the look each variant makes (variantLook), and not at all without a palette.
 * @returns {string[]} the variants' names; none in a look without variants
 */
export function checkVariants({ variants, defaultVariant }) {
  if (variants === undefined) {
    if (defaultVariant !== undefined)
      throw new Error(
        "defaultVariant names one of the look's variants, and the look has none",
      );
    return [];
  }
  if (!isObject(variants) || !Object.keys(variants).length)
    throw new Error(
      `variants must be an object of name: { ${VARIANT_KEYS.join(", ")} }, at least one`,
    );
  const names = Object.keys(variants);
  for (const name of names) {
    // a variant is a key of byVariant's tables, which can't have these
    if (name === "type" || name === "value")
      throw new Error(
        `variants: a variant can't be named "${name}", which marks a node`,
      );
    const v = variants[name];
    if (!isObject(v))
      throw new Error(
        `variants.${name} must be an object: { ${VARIANT_KEYS.join(", ")} }`,
      );
    for (const k of Object.keys(v))
      if (!VARIANT_KEYS.includes(k))
        throw new Error(
          `variants.${name} has "${k}"; a variant has ${VARIANT_KEYS.join(", ")}, and shares the rest of the look`,
        );
  }
  if (defaultVariant !== undefined && !names.includes(defaultVariant))
    throw new Error(
      `defaultVariant is ${JSON.stringify(defaultVariant)}, which isn't one of the look's variants; ${variantsAre(names)}`,
    );
  return names;
}

/**
 * Checks every byVariant in part of a look, named by its path: each key of its table a variant and, without `otherwise`, an
 * entry for every variant. In a look without variants, none can be used.
 */
export function checkByVariant(x, path, names) {
  if (Array.isArray(x)) {
    x.forEach((y, i) => {
      checkByVariant(y, `${path}[${i}]`, names);
    });
    return;
  }
  if (!isObject(x)) return;
  if (isByVariant(x)) {
    if (!names.length)
      throw new Error(
        `${path}: byVariant reads the item's variant, and the look has no variants`,
      );
    for (const [k, e] of Object.entries(x.values)) {
      if (!names.includes(k))
        throw new Error(
          `${path}.values: "${k}" is not one of the look's variants; ${variantsAre(names)}`,
        );
      checkByVariant(e, `${path}.values[${JSON.stringify(k)}]`, names);
    }
    const none = names.filter((n) => !Object.hasOwn(x.values, n));
    if (x.otherwise !== undefined)
      checkByVariant(x.otherwise, `${path}.otherwise`, names);
    else if (none.length)
      throw new Error(
        `${path}.values has no entry for ${quoted(none)}; a byVariant without otherwise needs one for every variant`,
      );
    return;
  }
  for (const [k, y] of Object.entries(x))
    checkByVariant(y, `${path}.${k}`, names);
}

/** a copy of part of a look with every byVariant replaced by its entry for the variant, or its `otherwise` */
export function forVariant(x, name, keys = []) {
  if (Array.isArray(x)) return x.map((y) => forVariant(y, name));
  if (!isObject(x)) return x;
  if (isByVariant(x))
    return Object.hasOwn(x.values, name)
      ? forVariant(x.values[name], name, [...keys, "values", name])
      : forVariant(x.otherwise, name, [...keys, "otherwise"]);
  const out = Object.fromEntries(
    Object.entries(x).map(([k, y]) => [k, forVariant(y, name)]),
  );
  if (keys.length) markChosen(out, keys);
  return out;
}

// a list of names from the look's own, one of a variant's settings
const checkNames = (list, path, from, what) => {
  if (!isNameList(list))
    throw new Error(
      `${path} must be a list of the names of the look's ${what}`,
    );
  for (const n of list)
    if (!from.includes(n))
      throw new Error(`${path}: "${n}" is not one of the look's ${what}`);
};

/** why a pattern the look has with `choice: false` is refused where a slot's pattern is named */
export const notAChoice = (name) =>
  `"${name}" has choice: false, so it isn't a choice for a slot; a layout or a pattern can place it directly`;

// a variant's palette, laid over the look's: `colours` names the look's, `fixed` gives values to its fixed colours, and
// `loud`, when it is the look's, loses the colours the variant leaves out
const paletteFor = (look, given, path) => {
  if (given === undefined) return look;
  if (!isObject(given))
    throw new Error(
      `${path} must be an object: { ${PALETTE_KEYS.join(", ")} }`,
    );
  const v = britishPalette(given);
  for (const k of Object.keys(v))
    if (!PALETTE_KEYS.includes(k))
      throw new Error(
        `${path} has "${k}"; a variant's palette has ${PALETTE_KEYS.join(", ")}`,
      );
  const out = { ...look };
  if (v.colours !== undefined) {
    const all = isObject(look.colours) ? look.colours : {};
    checkNames(v.colours, `${path}.colours`, Object.keys(all), "colours");
    const twice = v.colours.find((n, i) => v.colours.indexOf(n) !== i);
    if (twice !== undefined)
      throw new Error(`${path}.colours lists "${twice}" twice`);
    out.colours = Object.fromEntries(v.colours.map((n) => [n, all[n]]));
    if (Array.isArray(look.loud))
      out.loud = look.loud.filter(
        (n) => !Object.hasOwn(all, n) || v.colours.includes(n),
      );
  }
  if (v.loud !== undefined) {
    if (!isNameList(v.loud))
      throw new Error(`${path}.loud must be a list of colour names`);
    out.loud = v.loud;
  }
  if (v.ink !== undefined) {
    if (typeof v.ink !== "string")
      throw new Error(`${path}.ink must be a hex colour`);
    out.ink = v.ink;
  }
  if (v.fixed !== undefined) {
    if (!isObject(v.fixed))
      throw new Error(`${path}.fixed must be an object of name: hex colour`);
    const names = Object.keys(look.fixed || {});
    checkNames(
      Object.keys(v.fixed),
      `${path}.fixed`,
      names,
      `fixed colours${names.length ? `, ${names.join(", ")}` : ""}`,
    );
    out.fixed = { ...look.fixed, ...v.fixed };
  }
  return out;
};

/**
 * The look one variant's items are drawn with: the variant's settings laid over the look's, and every byVariant resolved.
 * `names`: the patterns the look can choose. Without a palette, a variant's settings aren't read.
 * @returns {{ look: object, inherited: Set<string> }} the look, and the slots whose lists of patterns are the look's own
 */
export function variantLook(look, name, names, fixed) {
  const v = look.variants[name],
    path = `variants.${name}`;
  const { variants: _, defaultVariant: __, ...out } = look;
  // a layout with a fixed design is only in that design's variant
  const inIt = (layout) => (own(fixed, layout)?.variant ?? name) === name;
  out.layouts = forVariant(
    Object.fromEntries(Object.entries(look.layouts).filter(([l]) => inIt(l))),
    name,
  );
  out.fixed = Object.fromEntries(
    Object.entries(fixed)
      .filter(([l]) => inIt(l))
      .map(([l, { design }]) => [l, design]),
  );
  out.patterns = Array.isArray(look.patterns)
    ? look.patterns
    : forVariant(look.patterns, name);
  // a shape written as path commands can't hold one, and is checked as it is
  if (look.userShapes)
    out.userShapes = Object.fromEntries(
      Object.entries(look.userShapes).map(([k, s]) => [
        k,
        isBuilt(s) ? forVariant(s, name) : s,
      ]),
    );
  if (look.palette == null) return { look: out, inherited: new Set() };
  if (v.accents !== undefined) out.accents = v.accents;
  if (v.rules !== undefined) {
    if (!isObject(v.rules))
      throw new Error(`${path}.rules must be an object of rule: value`);
    out.rules = { ...look.rules, ...v.rules };
  }
  out.palette = paletteFor(look.palette, v.palette, `${path}.palette`);
  if (look.roles !== undefined)
    out.roles = variantRoles(
      look.roles,
      v.roles,
      Object.keys(out.palette.colours),
      `${path}.roles`,
    );
  if (v.patterns !== undefined) {
    const unchosen =
      isNameList(v.patterns) &&
      v.patterns.find(
        (p) => !names.includes(p) && own(look.patterns, p)?.choice === false,
      );
    if (unchosen) throw new Error(`${path}.patterns: ${notAChoice(unchosen)}`);
    checkNames(
      v.patterns,
      `${path}.patterns`,
      names,
      "patterns to choose from",
    );
  }
  const slots = v.slots ?? {};
  if (!isObject(slots))
    throw new Error(`${path}.slots must be an object of slot: pattern names`);
  out.slots = { ...look.slots, ...slots };
  return {
    look: out,
    inherited: new Set(
      Object.keys(look.slots || {}).filter((s) => own(slots, s) === undefined),
    ),
  };
}

/** a config path of a variant's look, as a list of keys, in the look as written: through each byVariant's entry */
export function writtenKeys(layouts, keys) {
  if (keys[0] !== "layouts") return keys;
  const out = ["layouts"];
  let at = layouts;
  for (const k of keys.slice(1)) {
    out.push(k);
    at = at?.[k];
    out.push(...chosenKeys(at));
  }
  return out;
}

/**
 * A look's fixed designs in a look with variants, each written `{ variant, design }`, or as a plain design, which takes
 * `defaultVariant`: `{ variant, design, wrapped }` by layout. `variantOf(name, who)` gives a variant's name, or refuses it.
 */
export function fixedInVariants(fixed, variantOf) {
  return Object.fromEntries(
    Object.entries(fixed || {}).map(([layout, given]) => {
      const path = `fixed.${layout}`,
        wrapped = Object.hasOwn(given, "design");
      if (wrapped) {
        for (const k of Object.keys(given))
          if (k !== "variant" && k !== "design")
            throw new Error(`${path} has "${k}"; it has variant and design`);
        if (!isObject(given.design))
          throw new Error(`${path}.design must be a design`);
      } else if (typeof given.variant === "string")
        throw new Error(
          `${path} names a variant, so it must be { variant, design }`,
        );
      const variant = variantOf(wrapped ? given.variant : null, path);
      return [
        layout,
        { variant, design: wrapped ? given.design : given, wrapped },
      ];
    }),
  );
}
