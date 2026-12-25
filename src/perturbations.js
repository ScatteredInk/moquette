// Perturbations: what a `perturb` node bends a drawing by, as data. A perturbation is { settings, moves }: `settings` maps
// each setting's name to its default, and `moves` is a list of moves, made in the order written. A move slides every point
// of the drawing by its amount, `by`: one number, or a relief, a number worked out at each point. In `moves` a string is
// the name of a setting.
//
// A place is [x, y] in fractions of the region's width and height; a length is a fraction of its shorter side; an angle is
// in degrees, clockwise.

import { isTable, isValue } from "./values.js";
import { deepFreeze, own } from "./util.js";

/* ── moves ── */
/** slide along a direction by a length: `along` 0 is to the right, 90 down */
const push = ({ along, by }) => ({ move: "push", along, by });
/** away from a place by a length, or towards it below 0 */
const swell = ({ at, by }) => ({ move: "swell", at, by });
/** round a place, clockwise, by an angle */
const twist = ({ at, by }) => ({ move: "twist", at, by });

/* ── reliefs: where a point is ── */
/** how far a point is from the line through `at` that runs `along`: above 0 on the right hand, facing along it */
const beside = (along, at) => ({ relief: "beside", along, at });
/** how far a point is from a place or, with `radius`, from the circle round it, below 0 inside */
const distance = (at, radius) =>
  radius === undefined
    ? { relief: "distance", at }
    : { relief: "distance", at, radius };

/* ── reliefs: a shape laid over another ── */
/** 1 where `of` is 0, a half at `reach`, and never quite 0 */
const bump = (of, reach) => ({ relief: "bump", of, reach });
/** 1 where `of` is 0, and 0 from `reach` outward */
const dome = (of, reach) => ({ relief: "dome", of, reach });
/** a tooth at every `spacing`, a quarter as high at `reach` from it; with `alternate`, every other one below 0 */
const teeth = (of, { spacing, reach, alternate }) => ({
  relief: "teeth",
  of,
  spacing,
  reach,
  ...(alternate === undefined ? {} : { alternate }),
});
/** 0, 1, 0 and −1 over each `length` */
const wave = (of, length) => ({ relief: "wave", of, length });

/* ── reliefs: arithmetic, left to right ── */
const subtract = (...of) => ({ relief: "subtract", of });
const multiply = (...of) => ({ relief: "multiply", of });
const divide = (...of) => ({ relief: "divide", of });
const largest = (...of) => ({ relief: "largest", of });

/**
 * What each option of a move takes, and of a relief: `varies` (a number or a relief), one `number` for the whole region, a
 * `place` or a `flag`; `above` and `least` are what a number must be above, or at least
 */
const VARIES = { kind: "varies" },
  NUMBER = { kind: "number" },
  LENGTH = { kind: "number", above: 0 },
  PLACE = { kind: "place" };
export const MOVES = {
  push: { along: NUMBER, by: VARIES },
  swell: { at: PLACE, by: VARIES },
  twist: { at: PLACE, by: VARIES },
};
export const RELIEFS = {
  beside: { along: NUMBER, at: PLACE },
  distance: { at: PLACE, radius: { ...NUMBER, least: 0, optional: true } },
  bump: { of: VARIES, reach: LENGTH },
  dome: { of: VARIES, reach: LENGTH },
  teeth: {
    of: VARIES,
    spacing: LENGTH,
    reach: LENGTH,
    alternate: { kind: "flag", optional: true },
  },
  wave: { of: VARIES, length: LENGTH },
};
export const ARITHMETIC = [
  "add",
  "subtract",
  "multiply",
  "divide",
  "largest",
  "smallest",
];

/** The library, by name */
export const PERTURBATIONS = deepFreeze({
  tine: {
    settings: { along: 90, at: [0.5, 0.5], strength: 0.2, reach: 0.06 },
    moves: [
      push({
        along: "along",
        by: multiply("strength", bump(beside("along", "at"), "reach")),
      }),
    ],
  },
  comb: {
    settings: {
      along: 90,
      at: [0.5, 0.5],
      spacing: 0.25,
      strength: 0.14,
      reach: 0.06,
      alternate: false,
    },
    moves: [
      push({
        along: "along",
        by: multiply(
          "strength",
          teeth(beside("along", "at"), {
            spacing: "spacing",
            reach: "reach",
            alternate: "alternate",
          }),
        ),
      }),
    ],
  },
  wave: {
    settings: { along: 0, at: [0.5, 0.5], strength: 0.04, length: 0.3 },
    moves: [
      push({
        along: "along",
        by: multiply("strength", wave(beside("along", "at"), "length")),
      }),
    ],
  },
  stir: {
    settings: { at: [0.5, 0.5], radius: 0.26, strength: 130, reach: 0.11 },
    moves: [
      twist({
        at: "at",
        // the farther out, the smaller the angle, so that what is dragged past the circle isn't wound up
        by: multiply(
          "strength",
          bump(distance("at", "radius"), "reach"),
          divide("radius", largest(distance("at"), multiply(0.35, "radius"))),
        ),
      }),
    ],
  },
  fisheye: {
    settings: { at: [0.5, 0.5], radius: 0.46, strength: 0.8 },
    moves: [
      swell({
        at: "at",
        by: multiply(
          "strength",
          distance("at"),
          dome(distance("at"), "radius"),
        ),
      }),
    ],
  },
  tilt: {
    settings: { at: [0.5, 0.5], strength: 0.6 },
    moves: [
      swell({
        at: "at",
        by: divide(
          multiply("strength", beside(0, "at"), distance("at")),
          largest(0.25, subtract(1, multiply("strength", beside(0, "at")))),
        ),
      }),
    ],
  },
});

/** the perturbation of a name, or undefined when there is none: every reader of a perturbation gets it here */
export const perturbationOf = (name) =>
  typeof name === "string" ? own(PERTURBATIONS, name) : undefined;
/** the names perturbationOf knows, in the order they are listed */
export const perturbationNames = () => Object.keys(PERTURBATIONS);

/* ── reading a definition ── */
const isObject = (x) =>
  x !== null && typeof x === "object" && !Array.isArray(x);
const isNumber = (x) => typeof x === "number" && Number.isFinite(x);
const isPlace = (x) => Array.isArray(x) && x.length === 2 && x.every(isNumber);
/** the values a definition may hold: those that need nothing of the item, the design or the cells round the node */
const VALUES = ["range", "pick", "cycle", "step", "once"];
/** whether a setting's value is a relief */
export const isRelief = (x) => isObject(x) && typeof x.relief === "string";
/** what each kind of setting takes, in the words of errors */
export const TAKES = {
  varies: "a number",
  number: "a number",
  place: "a place, [x, y]",
  flag: "true or false",
};
/** why a number can't be given to an option or a setting that has a least, or null if it can */
export const rangeProblem = (n, { above, least }) =>
  above !== undefined && !(n > above)
    ? `must be above ${above}, not ${n}`
    : least !== undefined && !(n >= least)
      ? `must be ${least} or more, not ${n}`
      : null;

/**
 * Checks a definition, and works out what each of its settings takes from the options it is used in: setting → `{ kind,
 * above, least, move }`, `move` the place of the first move that uses it. One used both where a number may vary and where
 * one is wanted is a number.
 * @param {{ settings?: object, moves: object[] }} def
 * @param {string} path  the definition's config path, for errors
 * @param {(value: object, path: string) => void} [checkForm]  checks the form of a value
 */
export function settingsOf(def, path, checkForm = () => {}) {
  const fail = (at, msg) => {
    throw new Error(`${at}: ${msg}`);
  };
  if (!isObject(def))
    fail(path, "a perturbation must be an object: { settings, moves }");
  for (const k of Object.keys(def))
    if (k !== "settings" && k !== "moves")
      fail(path, `has "${k}"; a perturbation is { settings, moves }`);
  const { settings = {}, moves } = def;
  if (!isObject(settings))
    fail(`${path}.settings`, "must be an object of name: default");
  if (!Array.isArray(moves) || !moves.length)
    fail(`${path}.moves`, "must be a list of one move or more");
  const names = Object.keys(settings),
    found = {};
  let place = 0;
  const setting = (name, option, at) => {
    if (!Object.hasOwn(settings, name))
      fail(
        at,
        names.length
          ? `no setting "${name}"; its settings are ${names.join(", ")}`
          : `no setting "${name}"; it has none`,
      );
    const { kind, above, least } = option,
      was = found[name];
    if (!was) {
      found[name] = { kind, above, least, move: place };
      return;
    }
    const numbers = [was.kind, kind].every(
      (k) => k === "number" || k === "varies",
    );
    if (was.kind !== kind && !numbers)
      fail(
        at,
        `setting "${name}" is used as ${[was.kind, kind].map((k) => (k === "varies" ? "a number" : `a ${k}`)).join(" and as ")}`,
      );
    if (was.kind !== kind) was.kind = "number";
    was.above ??= above;
    was.least ??= least;
  };
  // a value's own entries are numbers; `once` holds a value, or a number
  const value = (v, at) => {
    if (!isValue(v)) {
      if (!isNumber(v))
        fail(
          at,
          "a value in a perturbation holds numbers; use multiply or add to combine it with a setting",
        );
      return;
    }
    if (v.value === "param" || isTable(v))
      fail(
        at,
        `a perturbation can't use ${v.value}: give it a setting, and use ${v.value} where the perturbation is applied`,
      );
    if (!VALUES.includes(v.value))
      fail(
        at,
        `a perturbation can't use ${v.value}; it can use ${VALUES.join(", ")}`,
      );
    checkForm(v, at);
    for (const k of ["min", "max", "from", "increment", "of"])
      if (v[k] !== undefined) value(v[k], `${at}.${k}`);
    if (Array.isArray(v.values))
      v.values.forEach((x, i) => {
        value(x, `${at}.values[${i}]`);
      });
  };
  const read = (x, option, at) => {
    if (typeof x === "string") return setting(x, option, at);
    const { kind } = option;
    if (isValue(x) && (kind === "number" || kind === "varies"))
      return value(x, at);
    if (kind === "place") {
      if (!Array.isArray(x) || x.length !== 2)
        fail(at, `must be a place, [x, y], not ${JSON.stringify(x)}`);
      return x.forEach((n, i) => {
        read(n, NUMBER, `${at}[${i}]`);
      });
    }
    if (kind === "flag") {
      if (typeof x !== "boolean")
        fail(at, `must be true or false, not ${JSON.stringify(x)}`);
      return;
    }
    if (isRelief(x)) {
      if (ARITHMETIC.includes(x.relief)) {
        for (const k of Object.keys(x))
          if (k !== "relief" && k !== "of")
            fail(at, `${x.relief} has no option "${k}"; its option is of`);
        if (!Array.isArray(x.of) || x.of.length < 2)
          fail(at, `${x.relief} needs two or more to work on`);
        // arithmetic on numbers is a number; the bounds are those of what it gives
        return x.of.forEach((y, i) => {
          read(y, { kind }, `${at}.of[${i}]`);
        });
      }
      if (!Object.hasOwn(RELIEFS, x.relief))
        fail(
          at,
          `"${x.relief}" is not a relief; use one of ${[...Object.keys(RELIEFS), ...ARITHMETIC].join(", ")}`,
        );
      if (kind === "number")
        fail(
          at,
          `must be one number for the whole region, not a relief (${x.relief})`,
        );
      return options(x, RELIEFS[x.relief], "relief", at);
    }
    if (!isNumber(x))
      fail(
        at,
        `must be a number${kind === "varies" ? " or a relief" : ""}, not ${JSON.stringify(x)}`,
      );
    const problem = rangeProblem(x, option);
    if (problem) fail(at, problem);
  };
  const options = (x, table, mark, at) => {
    for (const k of Object.keys(x))
      if (k !== mark && !Object.hasOwn(table, k))
        fail(
          at,
          `${x[mark]} has no option "${k}"; its options are ${Object.keys(table).join(", ")}`,
        );
    for (const [k, option] of Object.entries(table))
      if (x[k] !== undefined) read(x[k], option, `${at}.${k}`);
      else if (!option.optional) fail(at, `${x[mark]} needs "${k}"`);
  };
  moves.forEach((m, i) => {
    const at = `${path}.moves[${i}]`;
    place = i;
    if (!isObject(m) || !Object.hasOwn(MOVES, m.move ?? ""))
      fail(
        at,
        `${JSON.stringify(m?.move ?? m)} is not a move; use one of ${Object.keys(MOVES).join(", ")}`,
      );
    options(m, MOVES[m.move], "move", at);
  });
  for (const [name, x] of Object.entries(settings)) {
    const at = `${path}.settings.${name}`,
      use = found[name];
    if (!use) fail(at, "is never used");
    // null: the setting has no default, and must be given
    if (x === null) continue;
    const { kind } = use,
      fits =
        kind === "place"
          ? isPlace(x)
          : kind === "flag"
            ? typeof x === "boolean"
            : isNumber(x);
    if (!fits)
      fail(
        at,
        `a default must be ${TAKES[kind]}, or null for none, not ${JSON.stringify(x)}`,
      );
    const problem = kind === "number" ? rangeProblem(x, use) : null;
    if (problem) fail(at, problem);
  }
  return found;
}

const KNOWN = new WeakMap();
/** settingsOf for a definition already checked, worked out once */
export function knownSettings(def) {
  if (!KNOWN.has(def)) KNOWN.set(def, settingsOf(def, "perturbation"));
  return KNOWN.get(def);
}
