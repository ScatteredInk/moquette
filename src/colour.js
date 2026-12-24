// Colour: arithmetic on hex colours, and the colours a design holds, in either form it is stored in. How a design's colours
// are chosen is in roles.js.

import { own } from "./util.js";
import { DEFAULTS } from "./defaults.js";

/* ── arithmetic on #rrggbb colours ── */
/** a hex colour's red, green and blue, 0–255 */
export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** WCAG relative luminance of a hex colour, 0 (black) to 1 (white) */
export const luminance = (hex) => {
  const v = rgb(hex)
    .map((c) => c / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};

/** WCAG contrast ratio between two hex colours */
export const contrast = (a, b) => {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/**
 * The colour slot of text: `colour` (default ink), or, with `on`, whichever of `colour` and `light` (default base) contrasts
 * more with `on`. Each is a colour slot, and `hexOf` gives its hex value. A text node and a generator's textColour both use it.
 */
export const textSlotOf = (
  hexOf,
  { on, colour = DEFAULTS.text.colour, light = DEFAULTS.text.light },
) => {
  if (on == null) return colour;
  const dark = hexOf(colour),
    lighter = hexOf(light),
    under = hexOf(on);
  return contrast(lighter, under) > contrast(dark, under) ? light : colour;
};
/** the hex value of the slot textSlotOf gives */
export const textColourOf = (hexOf, opts) => hexOf(textSlotOf(hexOf, opts));

/**
 * The hex colours of a cutout's duotone, from shadows to highlights: `run` holds colour slots, `{ darkFirst: [slots] }`,
 * replaced by its slots from the lowest luminance to the highest (equal ones in the order written), and at most one list,
 * first or last, replaced by the first of its slots with a contrast of at least 3 with the run's other end, else the one
 * with the most. `hexOf` gives a slot's hex value.
 */
export const tonesOf = (hexOf, run) => {
  const tones = run.map((tone) =>
    tone.darkFirst
      ? tone.darkFirst
          .map((s) => hexOf(s))
          .sort((x, y) => luminance(x) - luminance(y))
      : [tone].flat().map((s) => hexOf(s)),
  );
  const at = run.findIndex(Array.isArray);
  if (at >= 0) {
    const other = at === 0 ? tones.at(-1).at(-1) : tones[0][0];
    tones[at] = [
      tones[at].find((c) => contrast(c, other) >= 3) ??
        tones[at].reduce((best, c) =>
          contrast(c, other) > contrast(best, other) ? c : best,
        ),
    ];
  }
  return tones.flat();
};

/* ── a design's colours ── */
// a design holds a colour for each role as `colours`, role → colour name; one stored before 0.5, as `base`, `accents` (the
// roles a, b, c …) and `contrast`
const OLD_FORM = ["base", "accents", "contrast"];
/** the role of the accent at a place: a, b, c … */
export const accentRole = (i) => String.fromCharCode(97 + i);

/** a design's colours, or those pinned for one, by role: only the roles it gives a colour, `{}` for none */
export function coloursIn(design) {
  if (design.colours == null) {
    const { base, accents, contrast } = design;
    return Object.fromEntries(
      Object.entries({
        base,
        ...(Array.isArray(accents) &&
          Object.fromEntries(accents.map((c, i) => [accentRole(i), c]))),
        contrast,
      })
        .filter(([, c]) => c != null)
        // a colour named with a number may be stored as one
        .map(([role, c]) => [role, typeof c === "number" ? String(c) : c]),
    );
  }
  const both = OLD_FORM.filter((k) => design[k] != null);
  if (both.length)
    throw new Error(
      `a design has both "colours" and "${both.join('", "')}", an earlier form of the same: keep one`,
    );
  if (typeof design.colours !== "object" || Array.isArray(design.colours))
    throw new Error("a design's colours must be an object: { role: colour }");
  const given = Object.entries(design.colours).filter(([, c]) => c != null);
  for (const [role, c] of given)
    if (typeof c !== "string")
      throw new Error(
        `a design's colours.${role} must be the name of a colour, not ${JSON.stringify(c)}`,
      );
  return Object.fromEntries(given);
}

/** the colours to keep of a design check refuses: those of coloursIn, but none when they can't be read, and only names */
export const coloursLeft = (design) => {
  const { colours } = design;
  if (colours === null || typeof colours !== "object" || Array.isArray(colours))
    return colours == null ? coloursIn(design) : {};
  return Object.fromEntries(
    Object.entries(colours).filter(([, c]) => typeof c === "string"),
  );
};

/** whether a design is whole, its colours chosen; one with `colours` and no `patterns` is a draft that keeps them */
export const hasColours = (design) =>
  design.colours != null ? design.patterns != null : design.base != null;

/** what a design that isn't whole holds, for errors */
export const short = (design) =>
  design.colours == null
    ? "holds only layout choices"
    : "has colours but no patterns";

/**
 * The fields a design's colours are hashed as in a drawing's ids: as stored in the earlier form, and in that form too for
 * `colours` whose roles are the ones it can hold, so that a design gives the same ids in either
 */
export function hashedColours(design) {
  if (design.colours == null)
    return Object.fromEntries(
      OLD_FORM.filter((k) => design[k] !== undefined).map((k) => [
        k,
        design[k],
      ]),
    );
  const { base, contrast, ...others } = coloursIn(design),
    slots = Object.keys(others).map((_, i) => accentRole(i));
  return base !== undefined && slots.every((s) => Object.hasOwn(others, s))
    ? {
        base,
        accents: slots.map((s) => others[s]),
        ...(contrast !== undefined && { contrast }),
      }
    : { colours: design.colours };
}

/** the hex value of a palette's colour by its name, for a palette whose colours are checked */
export function paletteHex(palette) {
  if (!palette || typeof palette.colours !== "object")
    throw new Error('a palette needs colours: { name: "#rrggbb", … }');
  for (const [name, hex] of Object.entries(palette.colours))
    if (!/^#[0-9a-f]{6}$/i.test(hex))
      throw new Error(`colour "${name}" must be a hex colour like #1d2a6b`);
  return (name) => {
    const hex = own(palette.colours, name);
    if (!hex) throw new Error(`"${name}" is not a colour in this palette`);
    return hex;
  };
}
