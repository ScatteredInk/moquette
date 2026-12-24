// Colour roles: the jobs a design's colours do, such as the base or the paper of a label, as a look lists them. A role is
// one hex colour, the same in every design, or is chosen for each design from the palette: from the colours it may take, at
// least so far in contrast from other roles, the roles in the order written.

import { coloursIn, coloursLeft, contrast, paletteHex } from "./colour.js";
import { hash, rng, shuffle } from "./random.js";
import { own } from "./util.js";

const HEX = /^#[0-9a-f]{6}$/i;
export const ROLE_KEYS = ["from", "against", "rhythm"];
const isObject = (x) =>
  x !== null && typeof x === "object" && !Array.isArray(x);

/** the roles of a look that lists none */
export const DEFAULT_ROLES = {
  base: {},
  a: { against: { base: 1.5 } },
  b: { against: { base: 1.5 } },
  c: { against: { base: 1.5 } },
  contrast: { against: { base: 1.5 } },
  ink: "#000000",
};

/** refuses a role named with a whole number: an object lists those first, and roles are chosen in the order written */
function checkName(name, at) {
  if (String(name >>> 0) === name)
    throw new Error(
      `${at}: a role can't be named with a whole number, as JavaScript lists those before other names and roles are chosen in the order written; name it with a word`,
    );
}

/** checks the form of `roles`, named `path` in errors; `names` are the colours a `from` may name, `whose` they are */
function checkRoles(roles, path, names, whose) {
  if (!isObject(roles))
    throw new Error(
      `${path} must be an object of role: "#rrggbb" or { ${ROLE_KEYS.join(", ")} }`,
    );
  const checkFrom = (list, at) => {
    if (!Array.isArray(list) || !list.length)
      throw new Error(
        `${at} must be a list of the names of ${whose} colours, at least one`,
      );
    for (const c of list)
      if (!names.includes(c))
        throw new Error(
          `${at}: ${JSON.stringify(c)} is not one of ${whose} colours`,
        );
  };
  for (const [name, role] of Object.entries(roles)) {
    const at = `${path}.${name}`;
    checkName(name, at);
    if (typeof role === "string" && HEX.test(role)) continue;
    if (!isObject(role))
      throw new Error(
        `${at} must be a hex colour like #1d2a6b, or { ${ROLE_KEYS.join(", ")} }`,
      );
    for (const k of Object.keys(role))
      if (!ROLE_KEYS.includes(k))
        throw new Error(`${at} has "${k}"; a role has ${ROLE_KEYS.join(", ")}`);
    const { from, against, rhythm } = role;
    if (rhythm !== undefined) {
      if (!Array.isArray(from) || !from.length || !from.every(Array.isArray))
        throw new Error(
          `${at}.from must be a list of lists of colour names, for its rhythm to turn between`,
        );
      if (
        !Array.isArray(rhythm) ||
        !rhythm.length ||
        !rhythm.every((n) => Number.isInteger(n) && own(from, n))
      )
        throw new Error(
          `${at}.rhythm must be a list of places in from, counted from 0, at least one`,
        );
      from.forEach((list, i) => {
        checkFrom(list, `${at}.from[${i}]`);
      });
    } else if (from !== undefined) checkFrom(from, `${at}.from`);
    if (against !== undefined && !isObject(against))
      throw new Error(`${at}.against must be an object of role: contrast`);
    for (const [other, min] of Object.entries(against ?? {}))
      if (!(typeof min === "number" && min >= 1 && min <= 21))
        throw new Error(
          `${at}.against.${other} must be a contrast ratio, a number from 1 to 21`,
        );
  }
}

/** the roles of a look, its own or the default ones, checked */
export function rolesOf(look) {
  paletteHex(look.palette);
  const { roles = DEFAULT_ROLES, palette } = look;
  checkRoles(roles, "roles", Object.keys(palette.colours), "the palette's");
  return structuredClone(roles);
}

/** whether a look, or one of its variants, lists roles */
export const listsRoles = ({ roles, variants }) =>
  roles !== undefined ||
  Object.values(variants ?? {}).some((v) => v.roles !== undefined);

/** refuses, in a look that lists its roles, the settings they take the place of */
export function checkNoOther(look) {
  const others = ({ accents, rules, palette }, path) =>
    Object.entries({
      accents,
      rules,
      "palette.loud": palette?.loud,
      "palette.ink": palette?.ink,
      "palette.fixed": palette?.fixed,
    })
      .filter(([, v]) => v !== undefined)
      .map(([k]) => path + k);
  const found = [
    ...others(look, ""),
    ...Object.entries(look.variants ?? {}).flatMap(([name, v]) =>
      others(v, `variants.${name}.`),
    ),
  ];
  if (found.length)
    throw new Error(
      `the look lists its colour roles, which take the place of ${found.join(", ")}: say it in roles, or leave roles out`,
    );
}

/**
 * A look's roles with a variant's, named `path` in errors, laid over them: an entry replaces the role of its name, null
 * takes it away, and a new name comes after the others. `names` are the variant's colours: a list of the look's loses those
 * the variant leaves out, and one of its own can't name them
 */
export function variantRoles(roles, given, names, path) {
  const kept = (list) =>
    list
      .map((c) => (Array.isArray(c) ? kept(c) : c))
      .filter((c) => Array.isArray(c) || names.includes(c));
  const out = Object.fromEntries(
    Object.entries(roles).map(([name, role]) => [
      name,
      role.from ? { ...role, from: kept(role.from) } : role,
    ]),
  );
  if (given === undefined) return out;
  const gone = isObject(given)
    ? Object.keys(given).filter((name) => given[name] === null)
    : [];
  const laid = isObject(given) ? { ...given } : given;
  for (const name of gone) delete laid[name];
  checkRoles(laid, path, names, "the variant's");
  for (const name of gone) delete out[name];
  return { ...out, ...structuredClone(laid) };
}

/**
 * The colour scheme of a look that lists its roles: what colourScheme gives a look with accents and rules. Each design's
 * colours are chosen role by role, in the order written; what a role needs always holds, and what makes a series varied
 * gives way. With `spread`, a role takes the colours it may as evenly as that allows
 */
export function roleScheme(palette, roles, spread) {
  const hex = paletteHex(palette),
    names = Object.keys(palette.colours),
    chosen = [];
  for (const [name, role] of Object.entries(roles)) {
    if (typeof role === "string") continue;
    const { from = names, against = {}, rhythm } = role;
    for (const other of Object.keys(against)) {
      if (
        typeof own(roles, other) === "string" ||
        chosen.some((r) => r.name === other)
      )
        continue;
      throw new Error(
        `roles.${name}.against: ${
          own(roles, other)
            ? `"${other}" isn't written before "${name}"; a role's contrast is with a fixed role or an earlier one`
            : `the look has no role "${other}"; its roles are ${Object.keys(roles).join(", ")}`
        }`,
      );
    }
    chosen.push({
      name,
      lists: rhythm ? from : [from],
      rhythm: rhythm ?? [0],
      against: Object.entries(against),
    });
  }
  // what each role needs of the others, and they of it
  for (const role of chosen)
    role.needs = [
      ...role.against,
      ...chosen.flatMap(({ name, against }) =>
        against.filter(([o]) => o === role.name).map(([, min]) => [name, min]),
      ),
    ];

  const ratios = new Map();
  const ratio = (a, b) => {
    const key = a < b ? a + b : b + a;
    if (!ratios.has(key)) ratios.set(key, contrast(a, b));
    return ratios.get(key);
  };
  // the hex value a role has in a design's colours, or undefined for a role without one yet
  const hexIn = (colours, role) =>
    typeof roles[role] === "string"
      ? roles[role]
      : own(colours, role) && hex(colours[role]);
  // the colours a role may take: of its list at the place `n` in the series or, without a place, of any of its lists
  const listAt = ({ lists, rhythm }, n) =>
    n === undefined
      ? [...new Set(lists.flat())]
      : lists[rhythm[n % rhythm.length]];
  const mayTake = (role, colours, n) => {
    const used = Object.values(colours),
      needs = role.needs
        .map(([other, min]) => [hexIn(colours, other), min])
        .filter(([to]) => to);
    return listAt(role, n).filter(
      (c) =>
        !used.includes(c) &&
        needs.every(([to, min]) => ratio(hex(c), to) >= min),
    );
  };
  /** whether each of the lists can give a colour none of the others gives, moving those given before to make room */
  const matched = (lists) => {
    const to = new Map();
    const give = (i, tried) =>
      lists[i].some((c) => {
        if (tried.has(c)) return false;
        tried.add(c);
        if (to.has(c) && !give(to.get(c), tried)) return false;
        to.set(c, i);
        return true;
      });
    return lists.every((_, i) => give(i, new Set()));
  };
  /**
   * Whether a design can hold `colours` and one for each of `left`. The role with the fewest colours is tried first, and a
   * colour that leaves another role none that goes with it is passed over at once: the order written could take very long
   */
  const possible = (colours, left, n) => {
    if (!left.length) return true;
    const lists = new Map(left.map((r) => [r.name, mayTake(r, colours, n)]));
    for (let before = -1, size = 0; before !== size; ) {
      before = size;
      size = 0;
      for (const { name, needs } of left) {
        const kept = lists.get(name).filter((c) =>
          needs.every(([other, min]) => {
            const others = lists.get(other);
            return !others || others.some((o) => ratio(hex(c), hex(o)) >= min);
          }),
        );
        lists.set(name, kept);
        size += kept.length;
      }
    }
    if (!matched([...lists.values()])) return false;
    // roles that need nothing of each other have colours by the match alone
    if (!left.some((r) => r.needs.some(([other]) => lists.has(other))))
      return true;
    const role = left.reduce((x, y) =>
        lists.get(y.name).length < lists.get(x.name).length ? y : x,
      ),
      rest = left.filter((r) => r !== role);
    return lists
      .get(role.name)
      .some((c) => possible({ ...colours, [role.name]: c }, rest, n));
  };
  /**
   * `colours` with one for each of `left`, roles without one, or null when there is no such design. Each role takes the
   * first of its colours, in the order `prefer(role, list)` gives them, that leaves every role after it one
   */
  const fill = (colours, left, n, prefer) => {
    let all = colours;
    for (const [i, role] of left.entries()) {
      const c = prefer(role, mayTake(role, all, n)).find((c) =>
        possible({ ...all, [role.name]: c }, left.slice(i + 1), n),
      );
      if (!c) return null;
      all = { ...all, [role.name]: c };
    }
    return all;
  };
  const lacking = (colours) => chosen.filter((r) => !own(colours, r.name));
  /** why no design is possible: the first role that can't have a colour, and what it needs */
  const why = (colours, left, n) => {
    const at = left.findIndex(
        (_, i) => !possible(colours, left.slice(0, i + 1), n),
      ),
      role = left[at],
      list = listAt(role, n);
    if (!list.length)
      return `role "${role.name}" has no colour to take: its from names none of the variant's colours`;
    for (const [other, min] of role.against) {
      const fixed = hexIn(colours, other),
        others = fixed
          ? [fixed]
          : listAt(
              chosen.find((r) => r.name === other),
              n,
            ).map(hex);
      if (!list.some((c) => others.some((o) => ratio(hex(c), o) >= min)))
        return `role "${role.name}" needs ${min} against ${other}; no colour of its ${list.length} reaches it${fixed ? "" : ` on any ${other}`}`;
    }
    return `role "${role.name}" has no colour left: none of its ${list.length} is free and meets what the roles need of each other`;
  };

  // a look in which no design is possible is refused, at any place of its rhythms
  const seen = new Map(),
    beats = chosen.map((r) => r.rhythm.length),
    gcd = (a, b) => (b ? gcd(b, a % b) : a),
    places = beats.reduce((a, b) => (a * b) / gcd(a, b), 1);
  for (let n = 0; n < places; n++) {
    const lists = chosen.map((r) => r.rhythm[n % r.rhythm.length]).join();
    if (seen.has(lists)) continue;
    seen.set(lists, n);
    if (!possible({}, chosen, n))
      throw new Error(
        `${why({}, chosen, n)}${places > 1 ? ` (at place ${n + 1} of its rhythm)` : ""}`,
      );
  }

  // the colours some design can have in each role, looked for once, when first asked for
  let canTake;
  const takes = () => {
    canTake ??= new Map(
      chosen.map((role) => {
        const others = chosen.filter((r) => r !== role);
        const possibleAt = (c, n) =>
          mayTake(role, {}, n).includes(c) &&
          possible({ [role.name]: c }, others, n);
        return [
          role.name,
          listAt(role).filter((c) =>
            [...seen.values()].some((n) => possibleAt(c, n)),
          ),
        ];
      }),
    );
    return Object.fromEntries(
      Object.entries(roles).map(([name, role]) => [
        name,
        typeof role === "string" ? role : [...canTake.get(name)],
      ]),
    );
  };

  /**
   * What a stored design's colours don't keep to, as `{ field, value, problem }`: the role, its colour, and 'from' for a
   * colour none of its lists has, or 'against' with the role it is measured with, the contrast it needs and has. A role
   * the design lacks is judged by the colour it is drawn with
   */
  function problems(design, seed) {
    const colours = complete(read(design), seed);
    return chosen.flatMap((role) => {
      const field = role.name,
        value = colours[field];
      return [
        ...(listAt(role).includes(value)
          ? []
          : [{ field, value, problem: "from" }]),
        ...role.against
          .map(([against, needs]) => ({
            field,
            value,
            problem: "against",
            against,
            needs,
            contrast: ratio(hex(value), hexIn(colours, against)),
          }))
          .filter(({ needs, contrast }) => contrast < needs)
          // rounded down, so that it reads as less than the contrast needed
          .map((p) => ({ ...p, contrast: Math.floor(p.contrast * 100) / 100 })),
      ];
    });
  }

  /** a design's colours, or those pinned for one, for this look's chosen roles; each is a colour, and no two are the same */
  const read = (design) => {
    if (design.accents != null && !Array.isArray(design.accents))
      throw new Error("a design's accents must be a list of colour names");
    const given = coloursIn(design),
      out = {},
      holder = new Map();
    for (const { name } of chosen) {
      const c = own(given, name);
      if (c === undefined) continue;
      hex(c);
      if (holder.has(c))
        throw new Error(
          `the design's colours give "${c}" to both "${holder.get(c)}" and "${name}"; each role has a colour of its own`,
        );
      holder.set(c, name);
      out[name] = c;
    }
    return out;
  };

  // colours for the roles a stored design lacks, from its seed alone, as draw fills a pattern slot. Where its own leave
  // them none that meets what they need, each takes one of its own that is free, else any that is: a stored design draws
  const complete = (colours, seed) => {
    const left = lacking(colours);
    if (!left.length) return colours;
    const inOrder = ({ name }, list) =>
      shuffle(list, rng(hash(`~fill~${seed}\u0000colour:${name}`)));
    const prefer = (role, list) =>
      inOrder(role, listAt(role)).filter((c) => list.includes(c));
    const all = fill(colours, left, undefined, prefer);
    if (all) return all;
    const out = { ...colours };
    for (const role of left) {
      const free = (list) => {
        const used = Object.values(out);
        return inOrder(role, list).find((c) => !used.includes(c));
      };
      out[role.name] =
        prefer(role, mayTake(role, out))[0] ??
        free(listAt(role)) ??
        free(names);
      if (!out[role.name])
        throw new Error(
          `the design has no colour for "${role.name}", and holds every colour of the palette`,
        );
    }
    return out;
  };

  /**
   * Chooses the colours of a series' designs, one design at a time: a function that gives the next a colour for each role,
   * from its random streams `R(key)`, its neighbours and what is pinned. `before` is the design before it in the series,
   * `prev` the one before it with these roles (the same one, in a look without variants). Of the colours a role may take,
   * it prefers one neither has in that role, then the one the role has used least, then one neither has in another
   */
  function composer() {
    const counts = new Map(chosen.map(({ name }) => [name, new Map()]));
    let n = 0;
    return ({ R, before, prev, pinned = {} }) => {
      const near = [before, prev].map((d) => (d ? coloursIn(d) : {})),
        colours = read(pinned),
        left = lacking(colours);
      const prefer = ({ name }, list) => {
        const used = counts.get(name),
          rank = new Map(
            list.map((c) => [
              c,
              [
                ...near.map((d) => own(d, name) === c),
                spread ? used.get(c) || 0 : 0,
                ...near.map((d) => Object.values(d).includes(c)),
              ].map(Number),
            ]),
          );
        return shuffle(list, R(`colour:${name}`)).sort((x, y) => {
          const [a, b] = [rank.get(x), rank.get(y)],
            i = a.findIndex((v, k) => v !== b[k]);
          return i < 0 ? 0 : a[i] - b[i];
        });
      };
      const all = fill(colours, left, n, prefer);
      if (!all)
        throw new Error(
          Object.keys(colours).length
            ? `the colours kept, ${Object.entries(colours)
                .map((c) => c.join(" "))
                .join(", ")}, leave a role none: ${why(colours, left, n)}`
            : why(colours, left, n),
        );
      n++;
      for (const { name } of chosen) tally(counts.get(name), all[name]);
      return { colours: asWritten(all) };
    };
  }
  const tally = (m, c) => m.set(c, (m.get(c) || 0) + 1);
  const asWritten = (colours) =>
    Object.fromEntries(chosen.map(({ name }) => [name, colours[name]]));

  /** a design with a colour stored for every role: its own and, for those it lacks, the ones it is drawn with */
  function whole(design, seed) {
    const held = read(design);
    if (!lacking(held).length) return design;
    const {
      colours: _,
      base: __,
      accents: ___,
      contrast: ____,
      ...rest
    } = design;
    return {
      colours: { ...asWritten(complete(held, seed)), ...coloursIn(design) },
      ...rest,
    };
  }

  return {
    names,
    hex,
    roles: new Map(Object.entries(roles)),
    chosen: chosen.map(({ name }) => name),
    check: (design) => void complete(read(design), ""),
    composer,
    whole,
    takes,
    problems,
    /** the colour a design gives each chosen role, `[its field, the colour]`; one it lacks has none */
    fields(design) {
      const given = coloursIn(design);
      return chosen.map(({ name }) => [`colours.${name}`, own(given, name)]);
    },
    /** the colours that fix a design's while others are composed: for this look's roles only */
    pins: (design, seed) => ({
      colours: asWritten(complete(read(design), seed)),
    }),
    /**
     * A design in place of one check refuses, given by `compose(pinned)`, which keeps the colours pinned: for each role,
     * its colour if that is one of the palette's and no earlier role's
     */
    renew(design, compose) {
      const given = coloursLeft(design),
        colours = {};
      for (const { name } of chosen) {
        const c = own(given, name);
        if (own(palette.colours, c) && !Object.values(colours).includes(c))
          colours[name] = c;
      }
      // while the colours kept leave another role none, the last of them is chosen again too
      for (;;)
        try {
          return compose({ colours });
        } catch (e) {
          const last = Object.keys(colours).pop();
          if (last === undefined) throw e;
          delete colours[last];
        }
    },
    /** the colour slot → hex map a design draws with, in the order overprinted inks are laid: ink after the other fixed ones */
    slots(design, seed) {
      const { ink, ...fixed } = Object.fromEntries(
        Object.entries(roles).filter(([, role]) => typeof role === "string"),
      );
      const colours = complete(read(design), seed);
      return {
        ...fixed,
        ...(ink && { ink }),
        ...Object.fromEntries(
          chosen.map(({ name }) => [name, hex(colours[name])]),
        ),
      };
    },
  };
}
