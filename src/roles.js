// Colour roles: the jobs a design's colours do, such as the base or the paper of a label, as a look lists them. A role is
// one hex colour, the same in every design, or is chosen for each design from the palette: from the colours it may take, at
// least so far in contrast from other roles, the roles in the order written.

import {
  accentRole,
  coloursIn,
  coloursLeft,
  contrast,
  luminance,
  paletteHex,
} from "./colour.js";
import { hash, rng, shuffle } from "./random.js";
import { deepFreeze, own } from "./util.js";

const HEX = /^#[0-9a-f]{6}$/i;
export const ROLE_KEYS = ["from", "against", "rhythm"];
/**
 * The most steps taken to settle one question of which colours go together: for a look's roles as a whole, for a design,
 * or for the colours one role can have. In a look that reaches it, the colours composed depend on this number and on the
 * order the search goes in: changing either changes composed designs
 */
const MAX_STEPS = 100_000;
const isObject = (x) =>
  x !== null && typeof x === "object" && !Array.isArray(x);

/**
 * The colour roles of a look that lists none, name → role. Read-only.
 * @type {Readonly<Record<string, import('./types.js').ColourRole>>}
 */
export const DEFAULT_ROLES = deepFreeze({
  base: {},
  a: { against: { base: 1.5 } },
  b: { against: { base: 1.5 } },
  c: { against: { base: 1.5 } },
  contrast: { against: { base: 1.5 } },
  ink: "#000000",
});

/** refuses a role named with a whole number: an object lists those first, and roles are chosen in the order written */
const isWhole = (name) => String(name >>> 0) === name;
function checkName(name, at) {
  if (isWhole(name))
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
    if (Array.isArray(list) && list.some(Array.isArray))
      throw new Error(
        `${at} is a list of lists: the role needs a rhythm, which says the one used at each place in the series`,
      );
    if (!Array.isArray(list) || !list.length)
      throw new Error(
        `${at} must be a list of the names of ${whose} colours, at least one`,
      );
    for (const c of list)
      if (!names.includes(c))
        throw new Error(
          `${at}: ${JSON.stringify(c)} is not one of ${whose} colours`,
        );
    const twice = list.find((c, i) => list.indexOf(c) < i);
    if (twice !== undefined)
      throw new Error(`${at} names ${JSON.stringify(twice)} twice`);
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

// the settings of 0.4 that roles take the place of, in a look or a variant, by the path of each it has
const OLD_KEYS = [
  "accents",
  "rules",
  "palette.loud",
  "palette.ink",
  "palette.fixed",
];
const oldIn = (x) => {
  const palette = isObject(x?.palette) ? x.palette : {};
  return OLD_KEYS.filter(
    (k) =>
      (k.startsWith("palette.") ? palette[k.slice(8)] : x?.[k]) !== undefined,
  );
};
// the roles of a look of that form that says nothing of its colours
const OLD_ROLES = {
  base: {},
  a: { against: { base: 1.5 } },
  b: { against: { base: 1.5 } },
  c: { against: { base: 1.5 } },
  contrast: {},
  ink: "#000000",
};
// `roles` with what a look or a variant of that form says laid over them, so that designs stored under it draw as they did.
// An accent added needs `min` against the base, in a look that has one
function rolesWritten(roles, { accents, rules, palette }, min) {
  const out = { ...roles },
    { minContrast } = isObject(rules) ? rules : {},
    { ink, fixed } = isObject(palette) ? palette : {},
    least = minContrast ?? min,
    accent =
      least > 1 && out.base ? { against: { base: Math.min(least, 21) } } : {};
  for (let i = 0; i < 26; i++) {
    const name = accentRole(i);
    if (Number.isInteger(accents) && i >= accents) delete out[name];
    else if (i < accents && !out[name]) out[name] = accent;
    if (out[name] && minContrast !== undefined) out[name] = accent;
  }
  if (ink !== undefined) out.ink = ink;
  Object.assign(out, fixed);
  // in the order they are filled: base, the accents, the others chosen, and the fixed ones
  const at = (name) =>
    typeof out[name] === "string"
      ? 3
      : name === "base"
        ? 0
        : /^[a-z]$/.test(name)
          ? 1
          : 2;
  return Object.fromEntries(
    Object.entries(out).sort(([x], [y]) => at(x) - at(y)),
  );
}
// why a palette has no design for the roles written for it, some of which 0.4 gave way on, as roleScheme refuses them, and
// what to do: colours enough without any `against` need a lower one. `where`: the variant, for the error. A palette or role
// refused for another reason is told of once the roles are written
function unmetBy(palette, roles, where = "") {
  try {
    rolesOf({ palette, roles });
  } catch {
    return;
  }
  try {
    roleScheme(palette, roles, true);
  } catch (e) {
    if (!e.message.startsWith('role "')) return;
    const why = `${where}${e.message}`;
    if (!e.message.includes(" has no colour "))
      return `The palette can't meet every against there, so lower the one it names: ${why}`;
    const free = Object.entries(roles).map(([name, role]) => [
      name,
      isObject(role) ? { ...role, against: undefined } : role,
    ]);
    try {
      roleScheme(palette, Object.fromEntries(free), true);
    } catch {
      return `The palette can't give every role there a colour: ${why}`;
    }
    return `The palette can't meet every against there together, so lower one: ${why}`;
  }
}
/** refuses a look, or a variant, that says its colours in the form of 0.4, with the roles to write in its place */
export function checkNotOldForm(look) {
  const variants = Object.entries(isObject(look.variants) ? look.variants : {}),
    found = [
      ...oldIn(look),
      ...variants.flatMap(([name, v]) =>
        oldIn(v).map((k) => `variants.${name}.${k}`),
      ),
    ];
  if (!found.length) return;
  const has = `the look has ${found.join(", ")}`;
  if (look.palette == null)
    throw new Error(`${has}, and no palette for them: leave them out`);
  const lines = [
    `${has}: a look lists its colour roles, as roles, in their place`,
  ];
  // those of the look, and of each variant laid over them, but for a part that has roles already
  const write = (path, roles) =>
    `${path}: {\n${Object.entries(roles)
      .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`)
      .join(",\n")}\n}`;
  const min = look.rules?.minContrast,
    own = isObject(look.roles)
      ? look.roles
      : rolesWritten(OLD_ROLES, look, 1.5),
    moved = [],
    parts = [],
    unmet = [];
  if (oldIn(look).length && !look.roles) {
    moved.push(look);
    parts.push(write("roles", own));
    if (!variants.length) unmet.push(unmetBy(look.palette, own));
  }
  for (const [name, v] of variants) {
    if (v?.roles) continue;
    const isFixed = (k) => typeof (roles[k] ?? own[k]) === "string";
    const roles = rolesWritten(
        own,
        v ?? {},
        min ?? own.a?.against?.base ?? 1.5,
      ),
      laid = Object.fromEntries(
        [...new Set([...Object.keys(own), ...Object.keys(roles)])]
          .filter((k) => JSON.stringify(own[k]) !== JSON.stringify(roles[k]))
          .sort((x, y) => isFixed(x) - isFixed(y))
          .map((k) => [k, roles[k] ?? null]),
      );
    if (oldIn(v).length) moved.push(v);
    if (Object.keys(laid).length)
      parts.push(write(`variants.${name}.roles`, laid));
    const names = v?.palette?.colours,
      { colours } = look.palette,
      why = unmetBy(
        {
          colours: Array.isArray(names)
            ? Object.fromEntries(names.map((c) => [c, colours?.[c]]))
            : colours,
        },
        roles,
        `variant "${name}": `,
      );
    unmet.push(why);
  }
  if (parts.length)
    lines.push("Stored designs draw as they did with", ...parts);
  const first = unmet.find(Boolean);
  if (first) lines.push(first);
  const numbered = [
    ...new Set(
      moved.flatMap((x) => Object.keys(x.palette?.fixed ?? {})).filter(isWhole),
    ),
  ];
  if (numbered.length)
    lines.push(
      `Rename ${numbered.map((n) => JSON.stringify(n)).join(", ")}, there and in the layouts and patterns: a role can't be named with a whole number`,
    );
  const lost = moved.flatMap((x) => [
    ...(x.palette?.loud === undefined ? [] : ["loud"]),
    ...["rhythm", "maxLoudAccents", "neighboursShare"].filter(
      (k) => x.rules?.[k] !== undefined,
    ),
  ]);
  if (lost.length)
    lines.push(
      `Not carried over: ${[...new Set(lost)].join(", ")}; a role's from and rhythm say which colours it may take, and when`,
    );
  throw new Error(lines.join("\n"));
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
 * The colour scheme of a look: its palette's colours in its roles. Each design's colours are chosen role by role, in the
 * order written; what a role needs always holds, and what makes a series varied gives way. With `spread`, a role takes the
 * colours it may as evenly as that allows. `byDefault`: the look lists no roles, which a refusal then says
 */
export function roleScheme(palette, roles, spread, byDefault) {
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
  const mayTake = (role, colours, n, list = listAt(role, n)) => {
    const used = Object.values(colours),
      needs = role.needs
        .map(([other, min]) => [hexIn(colours, other), min])
        .filter(([to]) => to);
    return list.filter(
      (c) =>
        !used.includes(c) &&
        needs.every(([to, min]) => ratio(hex(c), to) >= min),
    );
  };
  /** a colour from each of the lists that no other gives, moving those given before to make room, or null */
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
    if (!lists.every((_, i) => give(i, new Set()))) return null;
    const out = [];
    for (const [c, i] of to) out[i] = c;
    return out;
  };
  // the colours from the darkest to the lightest, and how light each is: contrast grows with the distance between two
  const sorted = names
      .map((c) => [c, luminance(hex(c)) + 0.05])
      .sort((x, y) => x[1] - y[1]),
    light = sorted.map(([, l]) => l),
    position = new Map(sorted.map(([c], i) => [c, i])),
    positions = (list) =>
      [...new Set(list)].map((c) => position.get(c)).sort((x, y) => x - y);
  // for a contrast, the first and the last colour that each has less than it with, itself at least
  const spans = new Map();
  const spansOf = (min) => {
    if (!spans.has(min))
      spans.set(
        min,
        light.map((l, i) => {
          let [first, last] = [i, i];
          while (first && l / light[first - 1] < min) first--;
          while (last < light.length - 1 && light[last + 1] / l < min) last++;
          return [first, last];
        }),
      );
    return spans.get(min);
  };
  const needOf = (role, other) => role.needs.find(([o]) => o === other)?.[1];
  /**
   * The roles of `left` that can run out of colours, `kept` among them, and then the `spare` ones, in the order set aside:
   * one with more colours, in each list `listsOf` gives it, than the others can take from it whatever theirs are, always
   * has one left. A colour another role takes is gone, and so are those too near it for the contrast the two need
   */
  const contested = (left, listsOf, kept) => {
    const lists = new Map(left.map((r) => [r, listsOf(r)])),
      taken = new Map();
    // how many of a list's colours come before each place in the palette's
    const upTo = (list) => {
      const out = new Array(light.length + 1).fill(0);
      for (const i of list) out[i + 1] = 1;
      for (let i = 0; i < light.length; i++) out[i + 1] += out[i];
      return out;
    };
    // the most that each other role can take from each of a role's lists
    const mostOf = (role) => {
      if (!taken.has(role))
        taken.set(
          role,
          lists.get(role).map((list) => {
            const before = upTo(list);
            return new Map(
              left.map((other) => {
                const min = needOf(role, other.name);
                if (!min) return [other, 1];
                const near = spansOf(min);
                let most = 0;
                for (const l of lists.get(other))
                  for (const i of l)
                    most = Math.max(
                      most,
                      before[near[i][1] + 1] - before[near[i][0]],
                    );
                return [other, most];
              }),
            );
          }),
        );
      return taken.get(role);
    };
    const scarce = [...left],
      spare = [];
    for (let i = 0; i < scarce.length; i++) {
      const role = scarce[i],
        others = scarce.filter((r) => r !== role);
      if (
        role === kept ||
        lists
          .get(role)
          .some(
            (list, at) =>
              list.length <=
              others.reduce((sum, r) => sum + mostOf(role)[at].get(r), 0),
          )
      )
        continue;
      spare.push(...scarce.splice(i, 1));
      i = -1;
    }
    return { scarce, spare };
  };
  /**
   * A design's colours for `left`, going with `colours`: null when there are none, and undefined when `count.steps` runs
   * out before that is settled. The colours are given out from the darkest to the lightest: whichever role comes next does
   * best with the darkest it may still take, as that leaves the most to those after it. So only the order of the roles is
   * open, roles alike in every way are one, and what is left to give out is tried once
   */
  const search = (colours, left, n, count) => {
    count.steps -= left.length;
    if (count.steps < 0) return undefined;
    const all = new Map(
      left.map((r) => [r, positions(mayTake(r, colours, n))]),
    );
    if ([...all.values()].some((list) => !list.length)) return null;
    const { scarce, spare } = contested(left, (r) => [all.get(r)]),
      lists = scarce.map((r) => all.get(r)),
      needs = scarce.map((r) => scarce.map((s) => needOf(r, s.name)));
    let given = matched(lists);
    if (!given) return null;
    // roles that need nothing of each other have colours by the match alone
    if (needs.some((row) => row.some(Boolean))) {
      // for each role, the first with its list and its needs of all the others
      const alike = scarce.map((_, r) =>
        scarce.findIndex(
          (_, s) =>
            lists[s].join() === lists[r].join() &&
            needs[s].every(
              (need, i) => i === r || i === s || need === needs[r][i],
            ),
        ),
      );
      const dead = new Set();
      given = [];
      /** whether the roles `rest`, each `[role, the place in its list of the darkest colour it may still take]`, all have one */
      const give = (rest) => {
        if (!rest.length) return true;
        const key = rest.map(([r, at]) => `${alike[r]}:${at}`).join();
        if (dead.has(key) || --count.steps < 0) return false;
        for (const [i, [r, at]] of rest.entries()) {
          if (rest.some(([s], j) => j < i && alike[s] === alike[r])) continue;
          const taken = lists[r][at],
            after = [];
          for (const [s, from] of rest) {
            if (s === r) continue;
            const list = lists[s],
              need = needs[r][s] ?? 0;
            let next = from;
            while (
              list[next] <= taken ||
              light[list[next]] / light[taken] < need
            )
              next++;
            if (next === list.length) break;
            after.push([s, next]);
          }
          given[r] = taken;
          if (after.length === rest.length - 1 && give(after)) return true;
        }
        dead.add(key);
        return false;
      };
      const last = (r) => lists[r].at(-1);
      const found = give(
        scarce
          .map((_, r) => [r, 0])
          .sort(([x], [y]) => last(x) - last(y) || alike[x] - alike[y]),
      );
      if (!found) return count.steps < 0 ? undefined : null;
    }
    const out = Object.fromEntries(
      scarce.map((r, i) => [r.name, sorted[given[i]][0]]),
    );
    // each spare role has a colour whatever those after it in the list were given
    for (const role of spare.reverse())
      [out[role.name]] = mayTake(role, { ...colours, ...out }, n);
    return out;
  };
  /**
   * `colours` with one for each of `left`, roles without one: null when there is no such design, and undefined when that
   * isn't settled in time. Each role takes the first of its colours, in the order `prefer(role, list, all)` gives them, that
   * leaves every role after it one. A design found on the way is kept: when time runs out, each role left takes its colour
   */
  const fill = (colours, left, n, prefer) => {
    const count = { steps: MAX_STEPS };
    let all = colours,
      found = search(colours, left, n, count);
    if (!found) return found;
    for (const [i, role] of left.entries()) {
      for (const c of prefer(role, mayTake(role, all, n), all)) {
        const next = { ...all, [role.name]: c },
          rest =
            c === found[role.name]
              ? found
              : search(next, left.slice(i + 1), n, count);
        if (!rest) continue;
        [all, found] = [next, rest];
        break;
      }
    }
    return all;
  };
  const lacking = (colours) => chosen.filter((r) => !own(colours, r.name));
  /** why no design is possible: the first role that can't have a colour, and what it needs */
  const why = (colours, left, n) => {
    const count = { steps: MAX_STEPS },
      role =
        left.find(
          (_, i) => search(colours, left.slice(0, i + 1), n, count) === null,
        ) ?? left.at(-1),
      list = listAt(role, n);
    if (!names.length)
      return `role "${role.name}" has no colour to take: the palette has no colours`;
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

  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  /**
   * Places in the series that give `among`, some of the chosen roles, each combination of their lists that comes up. Two
   * rhythms meet at two of their beats when these are as far apart as a multiple of what their lengths share, so of a
   * rhythm's beats with the same list, those that differ only by what it shares with no other are one
   */
  function* placesOf(among) {
    const beats = among.map(({ rhythm }, i) => {
      const shared = among.reduce((m, r, j) => {
        const g = i === j ? 1 : gcd(rhythm.length, r.rhythm.length);
        return (m * g) / gcd(m, g);
      }, 1);
      const seen = new Set();
      return rhythm.flatMap((list, at) => {
        const key = `${at % shared} ${list}`;
        if (seen.has(key)) return [];
        seen.add(key);
        return [at];
      });
    });
    // `n` is the first place that gives the roles before `i` their beats, and they come round together every `cycle`
    function* from(i, n, cycle) {
      if (i === among.length) return yield n;
      const { length } = among[i].rhythm,
        share = gcd(cycle, length);
      for (const at of beats[i]) {
        if ((at - n) % share) continue;
        let m = n;
        while (m % length !== at) m += cycle;
        yield* from(i + 1, m, (cycle * length) / share);
      }
    }
    yield* from(0, 0, 1);
  }
  const listsIn = (role) =>
    role.lists.map((list) => positions(mayTake(role, {}, undefined, list)));

  // a look in which no design is possible is refused, with the first place of its rhythms that has none
  const { scarce } = contested(chosen, listsIn),
    tried = new Map(),
    count = { steps: MAX_STEPS };
  const possibleAt = (n) => {
    const lists = scarce.map((r) => r.rhythm[n % r.rhythm.length]).join();
    count.steps--;
    if (!tried.has(lists)) tried.set(lists, search({}, chosen, n, count));
    return tried.get(lists);
  };
  const turning = chosen.some((r) => r.rhythm.length > 1);
  for (const n of placesOf(scarce)) {
    const found = possibleAt(n);
    if (found) continue;
    if (found === undefined) {
      const needy = scarce.filter((r) =>
          r.needs.some(([o]) => scarce.some((s) => s.name === o)),
        ),
        some = needy.length ? needy : scarce;
      throw new Error(
        `roles: whether every design can have its colours takes too long to work out: ${some.length} roles ${needy.length ? "need contrast with each other" : "have few colours to spare"} (${some.map((r) => r.name).join(", ")}); give fewer of them an against, or lower ratios${turning ? ", or give rhythms one length" : ""}`,
      );
    }
    let first = 0;
    while (first < n && count.steps > 0 && possibleAt(first)) first++;
    if (possibleAt(first) !== null) first = n;
    throw new Error(
      `${why({}, chosen, first)}${turning ? ` (at place ${first + 1} of its rhythm)` : ""}${byDefault && names.length ? `; the look lists no roles, so it has the default ones, ${Object.keys(DEFAULT_ROLES).join(", ")}: list its own in roles` : ""}`,
    );
  }

  // the colours some design can have in each role, looked for once, when first asked for; one not settled in time is among
  // them. A design found for one colour shows others: each that a role could have in it in place of its own
  let canTake;
  const takes = () => {
    if (!canTake) {
      const shown = new Map(chosen.map((r) => [r.name, new Set()]));
      const show = (design, n) => {
        for (const role of chosen) {
          const { [role.name]: _, ...others } = design;
          for (const c of mayTake(role, others, n)) shown.get(role.name).add(c);
        }
      };
      canTake = new Map(
        chosen.map((role) => {
          const { name } = role,
            count = { steps: MAX_STEPS },
            others = chosen.filter((r) => r !== role),
            { scarce } = contested(chosen, listsIn, role);
          const can = (c) => {
            if (shown.get(name).has(c)) return true;
            let anywhere;
            for (const n of placesOf(scarce)) {
              if (--count.steps < 0) return true;
              if (!mayTake(role, {}, n).includes(c)) continue;
              const found = search({ [name]: c }, others, n, count);
              if (found) show({ [name]: c, ...found }, n);
              if (found !== null) return true;
              // none from all their lists together is none at any place
              anywhere ??= search({ [name]: c }, others, undefined, count);
              if (anywhere === null) return false;
            }
            return false;
          };
          return [name, listAt(role).filter(can)];
        }),
      );
    }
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
  // them none that meets what they need, or that isn't settled in time, each takes one of its own that is free, else any
  // that is: a stored design draws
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
   * from its random streams `R(key)`, its neighbours and what is pinned. `before` is what `drawn` gave for the design before
   * it in the series, `prev` that for the one before it with these roles (the same one, in a look without variants): the
   * colours of its own roles, without those stored for others. Of the colours a role may take, it prefers one neither has in that role, then the one the role has used least, then one neither has in another
   */
  function composer() {
    const counts = new Map(chosen.map(({ name }) => [name, new Map()])),
      // how often a role's colour has been in a design with another's
      together = new Map(),
      pair = (...of) => JSON.stringify(of);
    let n = 0,
      prev = {};
    return ({ R, before = {}, pinned = {} }) => {
      const near = [before, prev],
        colours = read(pinned),
        left = lacking(colours);
      const prefer = ({ name }, list, all) => {
        const used = counts.get(name),
          beside = (c) =>
            Object.entries(all).reduce(
              (sum, [other, o]) =>
                sum + (together.get(pair(name, c, other, o)) || 0),
              0,
            ),
          rank = new Map(
            list.map((c) => [
              c,
              [
                ...near.map((d) => own(d, name) === c),
                spread ? used.get(c) || 0 : 0,
                spread ? beside(c) : 0,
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
      if (!all) {
        const kept = Object.entries(colours).map((c) => c.join(" "));
        throw new Error(
          all === undefined
            ? `the colours kept, ${kept.join(", ")}: whether they leave every role one takes too long to work out; keep others`
            : kept.length
              ? `the colours kept, ${kept.join(", ")}, leave a role none: ${why(colours, left, n)}`
              : why(colours, left, n),
        );
      }
      n++;
      for (const { name } of chosen) {
        tally(counts.get(name), all[name]);
        for (const [other, o] of Object.entries(all))
          if (other !== name) tally(together, pair(name, all[name], other, o));
      }
      // a colour kept for a role this look lacks stays on the design, and isn't drawn
      const others = Object.entries(coloursIn(pinned)).filter(
        ([name, c]) => c !== undefined && !own(all, name),
      );
      prev = all;
      return {
        colours: { ...asWritten(all), ...Object.fromEntries(others) },
        drawn: all,
      };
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
    /** the colours that fix a design's while others are composed, and those of roles this look lacks, which compose keeps */
    pins: (design, seed) => ({
      colours: {
        ...coloursIn(design),
        ...asWritten(complete(read(design), seed)),
      },
    }),
    /**
     * A design in place of one check refuses, given by `compose(pinned)`, which keeps the colours pinned: for each role,
     * its colour if that is one of the palette's and no earlier role's. Those of roles this look fixes or lacks stay too
     */
    renew(design, compose) {
      const given = coloursLeft(design),
        undrawn = Object.fromEntries(
          Object.entries(given).filter(
            ([name]) => !chosen.some((r) => r.name === name),
          ),
        ),
        colours = {};
      for (const { name } of chosen) {
        const c = own(given, name);
        if (own(palette.colours, c) && !Object.values(colours).includes(c))
          colours[name] = c;
      }
      // when the colours kept leave another role none, one of them is chosen again too, or else as many as it takes: the
      // last first
      const last = Object.keys(colours).reverse(),
        without = (gone) =>
          Object.fromEntries(
            Object.entries(colours).filter(([name]) => !gone.includes(name)),
          );
      let error;
      for (const gone of [
        [],
        ...last.map((name) => [name]),
        ...last.slice(1).map((_, i) => last.slice(0, i + 2)),
      ])
        try {
          return compose({ colours: { ...undrawn, ...without(gone) } });
        } catch (e) {
          error = e;
        }
      throw error;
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
