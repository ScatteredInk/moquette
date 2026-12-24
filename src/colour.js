// Colour: arithmetic on hex colours, and how a generator uses the palette it is given. The palette is always the user's; the
// scheme gives the colours their roles, such as the base, and decides which colour a design has in each, how many loud
// colours it may carry, and what neighbours may share.

import { shuffle } from "./random.js";
import { own } from "./util.js";
import { DEFAULTS, RULES } from "./defaults.js";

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

/** squared straight-line distance between two hex colours in RGB: an exact integer, so orderings are the same in every engine */
export const dist = (a, b) => {
  const x = rgb(a),
    y = rgb(b);
  return (x[0] - y[0]) ** 2 + (x[1] - y[1]) ** 2 + (x[2] - y[2]) ** 2;
};

/* ── the colour scheme ── */
/** the default ColourRules */
export const DEFAULT_RULES = RULES;

// accent slots are named by single letters, so a design has at most 26 accents
const MAX_ACCENTS = 26;
const slotOf = (i) => String.fromCharCode(97 + i);
/** accent slot names: a, b, c, … z */
export const accentSlots = (n) =>
  Array.from({ length: n }, (_, i) => slotOf(i));

/* ── a design's colours ── */
// a design holds a colour for each role as `colours`, role → colour name; one stored before 0.5, as `base`, `accents` (the
// roles a, b, c …) and `contrast`
const OLD_FORM = ["base", "accents", "contrast"];

/** a design's colours, or those pinned for one, by role: only the roles it gives a colour, `{}` for none */
export function coloursIn(design) {
  if (design.colours == null) {
    const { base, accents, contrast } = design;
    return Object.fromEntries(
      Object.entries({
        base,
        ...(Array.isArray(accents) &&
          Object.fromEntries(accents.map((c, i) => [slotOf(i), c]))),
        contrast,
      }).filter(([, c]) => c != null),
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
    slots = accentSlots(Object.keys(others).length);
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

/**
 * The colour scheme for a palette: its roles, each a colour slot. `roles` holds them in order: a hex value for one that is
 * the same in every design, or {} for one a design has a palette colour for
 */
export function colourScheme(
  palette,
  accents = DEFAULTS.look.accents,
  rules = {},
) {
  if (!rules || typeof rules !== "object" || Array.isArray(rules))
    throw new Error(
      "rules must be an object: { rhythm, maxLoudAccents, minContrast, neighboursShare }",
    );
  for (const k of Object.keys(rules))
    if (!Object.hasOwn(DEFAULT_RULES, k))
      throw new Error(
        `rules has "${k}"; the rules are ${Object.keys(DEFAULT_RULES).join(", ")}`,
      );
  const r = { ...DEFAULT_RULES, ...rules };
  if (
    !Array.isArray(r.rhythm) ||
    !r.rhythm.length ||
    !r.rhythm.every((x) => x === 0 || x === 1)
  )
    throw new Error("rules.rhythm must be a list of 0s and 1s, at least one");
  if (!(typeof r.maxLoudAccents === "number" && r.maxLoudAccents >= 0))
    throw new Error("rules.maxLoudAccents must be a number of 0 or more");
  if (!(typeof r.minContrast === "number" && Number.isFinite(r.minContrast)))
    throw new Error("rules.minContrast must be a number");
  if (typeof r.neighboursShare !== "boolean")
    throw new Error("rules.neighboursShare must be true or false");
  if (!(Number.isInteger(accents) && accents >= 0 && accents <= MAX_ACCENTS)) {
    throw new Error(
      `accents must be a whole number from 0 to ${MAX_ACCENTS} (accent slots a to z); got ${JSON.stringify(accents)}`,
    );
  }
  const hex = paletteHex(palette),
    names = Object.keys(palette.colours);
  const need = accents + 3;
  if (names.length < need)
    throw new Error(
      `a palette needs at least ${need} colours for ${accents} accents (base, accents, contrast and one spare); this one has ${names.length}`,
    );
  for (const n of palette.loud || []) hex(n);
  const ink = palette.ink || DEFAULTS.palette.ink;
  if (!/^#[0-9a-f]{6}$/i.test(ink))
    throw new Error("palette.ink must be a hex colour");
  // fixed colours: slots of their own (vinyl black, paper white …), available to patterns and layouts but never given to a design
  const fixed = palette.fixed || {};
  const reserved = new Set([
    "base",
    "contrast",
    "ink",
    ...accentSlots(accents),
  ]);
  for (const [slot, hex] of Object.entries(fixed)) {
    if (reserved.has(slot))
      throw new Error(
        `fixed colour "${slot}" uses the name of a colour slot; choose another name`,
      );
    if (!/^#[0-9a-f]{6}$/i.test(hex))
      throw new Error(
        `fixed colour "${slot}" must be a hex colour like #1a1a1a`,
      );
  }
  // a map, as an object lists names that are whole numbers first
  const roles = new Map([
    ...["base", ...accentSlots(accents), "contrast"].map((slot) => [slot, {}]),
    ["ink", ink],
    ...Object.entries(fixed),
  ]);
  const LOUD = (palette.loud || []).filter((n) => names.includes(n)),
    QUIET = names.filter((n) => !LOUD.includes(n));
  const loud = (n) => LOUD.includes(n);
  const far = (n, from) => Math.min(...from.map((k) => dist(hex(n), hex(k))));

  // `keep`: colours never given as accents (a pinned contrast)
  // `last`: those to avoid that are given last, when too few others are left
  function accentsFor(R, base, avoid, last, keep = []) {
    const pool = shuffle(
        names.filter(
          (c) => c !== base && !avoid.includes(c) && !keep.includes(c),
        ),
        R,
      ),
      acc = [];
    for (const c of pool) {
      if (acc.length === accents) break;
      if (contrast(hex(c), hex(base)) <= r.minContrast) continue;
      if (loud(c) && loud(base) && acc.some(loud)) continue;
      if (loud(c) && acc.filter(loud).length >= r.maxLoudAccents) continue;
      acc.push(c);
    }
    for (const c of pool) {
      if (acc.length === accents) break;
      if (!acc.includes(c) && contrast(hex(c), hex(base)) > 1.3) acc.push(c);
    }
    for (const c of pool) {
      if (acc.length === accents) break;
      if (!acc.includes(c)) acc.push(c);
    }
    // a small palette can run out once the neighbours' colours are excluded; then reuse them rather than fail
    const again = shuffle(
      names.filter((x) => x !== base && !keep.includes(x)),
      R,
    );
    for (const c of [
      ...again.filter((x) => !last.includes(x)),
      ...again.filter((x) => last.includes(x)),
    ]) {
      if (acc.length === accents) break;
      if (!acc.includes(c)) acc.push(c);
    }
    return acc;
  }

  /** the contrast colour a design without one is given: the palette colour, other than its base and accents, furthest from them */
  function contrastOf(design) {
    const taken = [design.base, ...design.accents];
    return names
      .filter((c) => !taken.includes(c))
      .sort((x, y) => far(y, taken) - far(x, taken) || (x < y ? -1 : 1))[0];
  }

  /**
   * Chooses the colours of a series' designs, one design at a time: a function that gives the next its base, accents and
   * contrast, from its random streams `R(key)`, its neighbours and what is pinned. `before` is the design before it in the
   * series, `prev` the one before it with these colours (the same one, in a look without variants), and `hexOf` the hex
   * value of a colour of `before`, which may not be one of these colours
   */
  function composer() {
    const used = new Set();
    let n = 0;
    return ({ R, before, prev, hexOf, pinned: given = {} }) => {
      const pinned = inOldForm(given);
      // the base and the accents have separate streams, so a pinned base doesn't shift the accents' draws
      const Rb = R("base"),
        Ra = R("accents");
      if (pinned.accents) {
        if (!Array.isArray(pinned.accents) || pinned.accents.length !== accents)
          throw new Error(`a design needs exactly ${accents} accents`);
        const lacks = pinned.accents.indexOf(undefined);
        if (given.colours != null && lacks >= 0)
          throw new Error(
            `the colours pinned have no "${slotOf(lacks)}"; accents are pinned all together`,
          );
        pinned.accents.forEach(hex);
        if (new Set(pinned.accents).size !== accents)
          throw new Error(
            `a design's accents must be different colours; got ${pinned.accents.join(", ")}`,
          );
      }
      const keep = pinned.contrast ? [pinned.contrast] : [];
      let base = pinned.base;
      if (base === undefined) {
        // pinned accents and a pinned contrast are never drawn as the base
        const taken = [...(pinned.accents || []), ...keep];
        const free = (list) =>
          taken.length ? list.filter((c) => !taken.includes(c)) : list;
        const loudFree = free(LOUD),
          quietFree = free(QUIET);
        const want =
          r.rhythm[n % r.rhythm.length] && loudFree.length
            ? loudFree
            : quietFree.length
              ? quietFree
              : free(names);
        let pool = want.filter((c) => !used.has(c));
        if (!pool.length) {
          used.clear();
          pool = want.slice();
        }
        // after an item of another variant, neither neighbour's base while another is free
        if (prev !== before)
          for (const d of [before, prev])
            if (d && pool.some((c) => c !== d.base))
              pool = pool.filter((c) => c !== d.base);
        if (before) {
          const near = hexOf(before.base);
          pool.sort(
            (a, b) =>
              dist(hex(b), near) - dist(hex(a), near) || (a < b ? -1 : 1),
          );
        } else pool = shuffle(pool, Rb);
        base = pool[Math.floor(Rb() * Math.min(3, pool.length))];
      } else {
        hex(base);
        // a drawn base is a used one only after `used` has been cleared, so a pinned base that is in `used` clears it too:
        // a pinned design moves the cycle as the same design does when it is composed
        if (used.has(base)) used.clear();
      }
      const coloursOf = (d) =>
        d && !r.neighboursShare ? [d.base, ...d.accents] : [];
      let acc;
      if (pinned.accents) acc = pinned.accents.slice();
      else
        acc = accentsFor(
          Ra,
          base,
          [...coloursOf(before), ...coloursOf(prev)],
          coloursOf(before),
          keep,
        );
      used.add(base);
      n++;
      return {
        base,
        accents: acc,
        contrast: pinned.contrast ?? contrastOf({ base, accents: acc }),
      };
    };
  }

  // a design's colours, or those pinned, as `base`, `accents` and `contrast`: `colours` for the roles of this palette
  const inOldForm = (design) => {
    if (design.colours == null) return design;
    const { base, contrast, ...others } = coloursIn(design),
      acc = accentSlots(accents).map((slot) => own(others, slot));
    return {
      base,
      contrast,
      ...((!accents || acc.some((c) => c !== undefined)) && { accents: acc }),
    };
  };

  /** refuses a design whose colours aren't one of the palette's for each role, all of them different */
  function check(design) {
    if (design.colours != null) {
      const given = coloursIn(design),
        holder = new Map();
      for (const role of ["base", ...accentSlots(accents), "contrast"]) {
        const c = own(given, role);
        // a design without a contrast is given one
        if (c === undefined && role === "contrast") continue;
        if (c === undefined)
          throw new Error(`the design's colours have none for "${role}"`);
        hex(c);
        if (holder.has(c))
          throw new Error(
            `the design's colours give "${c}" to both "${holder.get(c)}" and "${role}"; each role has a colour of its own`,
          );
        holder.set(c, role);
      }
      return;
    }
    hex(design.base);
    if (!Array.isArray(design.accents) || design.accents.length !== accents)
      throw new Error(
        `a design needs exactly ${accents} accents${Array.isArray(design.accents) ? `; this one has ${design.accents.length}` : ""}`,
      );
    design.accents.forEach(hex);
    if (new Set(design.accents).size !== design.accents.length)
      throw new Error(
        `a design's accents must be different colours; got ${design.accents.join(", ")}`,
      );
    if (design.accents.includes(design.base))
      throw new Error(
        `the design's base "${design.base}" is also one of its accents; a design's base and accents must be different colours`,
      );
    if (design.contrast != null) {
      hex(design.contrast);
      if (
        design.contrast === design.base ||
        design.accents.includes(design.contrast)
      )
        throw new Error(
          `the design's contrast "${design.contrast}" is also its ${design.contrast === design.base ? "base" : "accent"}; a design's contrast must differ from its base and accents`,
        );
    }
  }

  /**
   * A design in place of one check refuses, given by `compose(pinned)`, which keeps the colours pinned: with its base, its
   * contrast and each accent in its place, as far as these are colours of the palette, all different
   */
  function renew(stored, compose) {
    const design =
      stored.colours == null
        ? stored
        : inOldForm({ colours: coloursLeft(stored) });
    const has = (c) => own(palette.colours, c) !== undefined;
    const pins = {};
    if (has(design.base)) pins.base = design.base;
    if (design.contrast !== pins.base && has(design.contrast))
      pins.contrast = design.contrast;
    let fresh,
      keptContrast = pins.contrast !== undefined;
    try {
      fresh = compose(pins);
    } catch {
      // the kept colours don't go together: they are chosen again
      fresh = compose({});
      keptContrast = false;
    }
    // each old accent of the palette stays in its place; the others are taken, in order, from the fresh design's
    const old = Array.isArray(design.accents) ? design.accents : [];
    const kept = [];
    for (let i = 0; i < accents; i++)
      kept.push(
        typeof old[i] === "string" &&
          has(old[i]) &&
          old[i] !== fresh.base &&
          (!keptContrast || old[i] !== fresh.contrast) &&
          !kept.includes(old[i])
          ? old[i]
          : null,
      );
    const spare = fresh.accents.filter((c) => !kept.includes(c));
    const out = { ...fresh, accents: kept.map((c) => c ?? spare.shift()) };
    // a contrast that wasn't kept is derived from the accents as they are now
    if (!keptContrast) out.contrast = contrastOf(out);
    try {
      check(out);
      return out;
    } catch {
      return fresh;
    }
  }

  return {
    names,
    hex,
    roles,
    check,
    composer,
    renew,
    /** the colour slot → hex map a design draws with */
    slots(stored) {
      const design = inOldForm(stored),
        out = { ...fixed, base: hex(design.base), ink };
      accentSlots(accents).forEach((slot, i) => {
        out[slot] = hex(design.accents[i]);
      });
      out.contrast = hex(design.contrast ?? contrastOf(design));
      return out;
    },
    /** what each role can have: a fixed one its hex value, any other the palette's colours */
    takes: () =>
      Object.fromEntries(
        [...roles].map(([name, role]) => [
          name,
          typeof role === "string" ? role : names.slice(),
        ]),
      ),
    // the rules give way without a report
    problems: () => [],
    /** a design with its contrast stored: its own or, without one, the one it is drawn with */
    whole(design) {
      if (coloursIn(design).contrast !== undefined) return design;
      const contrast = contrastOf(inOldForm(design));
      return design.colours == null
        ? { ...design, contrast }
        : { ...design, colours: { ...design.colours, contrast } };
    },
    /** the fields of a design that fix its colours while others are composed */
    pins: ({ colours, base, accents, contrast }) =>
      colours != null
        ? { colours }
        : { base, accents, ...(contrast != null && { contrast }) },
    /** the colours a design gives, each `[its field, the colour]`; one it lacks has none */
    fields(design) {
      if (design.colours != null) {
        const given = coloursIn(design);
        return ["base", ...accentSlots(accents), "contrast"].map((role) => [
          `colours.${role}`,
          own(given, role),
        ]);
      }
      const { base, accents: acc, contrast } = design;
      return [
        ["base", base],
        ...(Array.isArray(acc)
          ? // only the whole list can be missing: null in it is no colour of the palette
            acc.map((c, i) => [`accents[${i}]`, String(c)])
          : acc == null
            ? [["accents", acc]]
            : []),
        ["contrast", contrast],
      ];
    },
  };
}
