// Perturbations: what a `perturb` node bends a drawing by, as data. A perturbation is { settings, moves }: `settings` maps
// each setting's name to its default, and `moves` is a list of moves, made in the order written. A move slides every point
// of the drawing by its amount, `by`: one number, or a relief, a number worked out at each point. A wrap has no amount: it
// rolls the drawing round a place. In `moves` a string is the name of a setting.
//
// A place is [x, y] in fractions of the region's width and height; a length is a fraction of its shorter side; an angle is
// in degrees, clockwise.
//
// A look's own, under `perturbations`, are written as the library's are. Functions here that take `mine` are given them, by
// name, as src/own-perturbations.js reads them.

import { cycle, cycleBy, isTable, isValue, range } from "./values.js";
import { brief, deepFreeze, own } from "./util.js";

/* ── moves ── */
/**
 * a move that slides the drawing along a direction by a length: `along` 0 is to the right, 90 down
 * @param {{ along: import('./types.js').Setting<number>, by: import('./types.js').Relief }} opts
 * @returns {import('./types.js').MoveNode}
 */
export const push = ({ along, by } = {}) => ({ move: "push", along, by });
/**
 * a move that slides the drawing away from a place by a length, or towards it below 0
 * @param {{ at: import('./types.js').Setting<[number, number]>, by: import('./types.js').Relief }} opts
 * @returns {import('./types.js').MoveNode}
 */
export const swell = ({ at, by } = {}) => ({ move: "swell", at, by });
/**
 * a move that turns the drawing round a place, clockwise, by an angle
 * @param {{ at: import('./types.js').Setting<[number, number]>, by: import('./types.js').Relief }} opts
 * @returns {import('./types.js').MoveNode}
 */
export const twist = ({ at, by } = {}) => ({ move: "twist", at, by });
/**
 * a move that carries the drawing along the level lines of a relief, never across them, as a river goes round a hill; the
 * steeper the relief, the farther
 * @param {{ by: import('./types.js').Relief, steps?: import('./types.js').Setting<number> }} opts
 * @returns {import('./types.js').MoveNode}
 */
export const flow = ({ by, steps } = {}) =>
  steps === undefined ? { move: "flow", by } : { move: "flow", by, steps };
/**
 * a move that opens a hole: what is drawn so far is pushed out from under a shape's outline, the outline is cut out of it,
 * and what the hole holds is drawn there; the moves after it bend the hole and what it holds with the rest
 *
 * `at` is where the middle of the shape's box is, `size` its size, a share of the region's shorter side, and `rotate` its angle. `by`, from
 * 0 to 1, is how much of what lies under the outline is pushed out, counted from its edge inwards: the rest isn't drawn.
 * `reach` is how far past the outline anything moves. `shape` and `holds` are the names of settings: a shape's name is the
 * setting's default, and a pattern node is given where the perturbation is applied
 * @param {{ at: import('./types.js').Setting<[number, number]>, shape: string, size: import('./types.js').Setting<number>, rotate?: import('./types.js').Setting<number>, by: import('./types.js').Setting<number>, reach?: import('./types.js').Setting<number>, holds?: string | false }} opts
 * @returns {import('./types.js').MoveNode}
 */
export const hole = ({ at, shape, size, rotate, by, reach, holds } = {}) => ({
  move: "hole",
  at,
  shape,
  size,
  ...(rotate === undefined ? {} : { rotate }),
  by,
  ...(reach === undefined ? {} : { reach }),
  ...(holds === undefined ? {} : { holds }),
});
/**
 * a move that rolls a strip of the drawing round a place: `round` is how long the strip is, `inner` the radius of the circle
 * its bottom edge lies on, both in the region's shorter sides, and `from` the angle its ends meet at. The moves before it are
 * made in the strip
 * @param {{ at?: import('./types.js').Setting<[number, number]>, round?: import('./types.js').Setting<number>, inner?: import('./types.js').Setting<number>, from?: import('./types.js').Setting<number> }} [opts]
 * @returns {import('./types.js').MoveNode}
 */
export const wrap = ({ at, round, inner, from } = {}) => ({
  move: "wrap",
  ...(at === undefined ? {} : { at }),
  ...(round === undefined ? {} : { round }),
  ...(inner === undefined ? {} : { inner }),
  ...(from === undefined ? {} : { from }),
});
/**
 * a move that makes each piece of a pattern thicker or thinner about its own middle, until the ink there covers as much of
 * the paper as `to` asks: `lightest` of it where `to` is 0 and `darkest` where it is 1. `by` is how much of the way it goes: at 0
 * the pattern is as it was drawn
 * @param {{ by: import('./types.js').Relief, to: import('./types.js').Relief, lightest: import('./types.js').Setting<number>, darkest: import('./types.js').Setting<number> }} opts
 * @returns {import('./types.js').MoveNode}
 */
export const thicken = ({ by, to, lightest, darkest } = {}) => ({
  move: "thicken",
  by,
  to,
  lightest,
  darkest,
});
/**
 * a move that cuts what is drawn so far into parallel strips and slides each along itself, unbent; the moves after it bend the
 * strips and where they meet
 *
 * The strips run along `along`, `spacing` wide, and two of them meet on the line through `at`. `by` is a length, worked out
 * once for each strip: `cycle` and `step` count the strips
 * @param {{ along: import('./types.js').Setting<number>, at: import('./types.js').Setting<[number, number]>, spacing: import('./types.js').Setting<number>, by: import('./types.js').Relief }} opts
 * @returns {import('./types.js').MoveNode}
 */
export const slip = ({ along, at, spacing, by } = {}) => ({
  move: "slip",
  along,
  at,
  spacing,
  by,
});
/**
 * a move that cuts what is drawn so far into rings round a place, `spacing` wide, the innermost a disc, and turns each round
 * the place, unbent; the moves after it bend the rings and where they meet. `by` is an angle, worked out once for each ring:
 * `cycle` and `step` count the rings
 * @param {{ at: import('./types.js').Setting<[number, number]>, spacing: import('./types.js').Setting<number>, by: import('./types.js').Relief }} opts
 * @returns {import('./types.js').MoveNode}
 */
export const spin = ({ at, spacing, by } = {}) => ({
  move: "spin",
  at,
  spacing,
  by,
});
/**
 * a move that mirrors what is drawn so far in lines through a place: `mirrors` of them, from 1 to 24, evenly spread, the first
 * along `along`. The wedge on the right hand of the first, facing along it, is shown in every wedge; with one mirror it is a
 * half. What is drawn is first turned round the place by `turn` degrees
 * @param {{ at: import('./types.js').Setting<[number, number]>, along: import('./types.js').Setting<number>, mirrors: import('./types.js').Setting<number>, turn?: import('./types.js').Setting<number> }} opts
 * @returns {import('./types.js').MoveNode}
 */
export const reflect = ({ at, along, mirrors, turn } = {}) => ({
  move: "reflect",
  at,
  along,
  mirrors,
  ...(turn === undefined ? {} : { turn }),
});
/**
 * the moves of another perturbation in this one's place: one of the library, or of the look, by its name, with the settings
 * that differ from its defaults
 * @param {string} name
 * @param {Record<string, import('./types.js').Setting<any>>} [settings]
 * @returns {import('./types.js').MoveNode}
 */
export const use = (name, settings) =>
  settings === undefined || !Object.keys(settings).length
    ? { move: "use", name }
    : { move: "use", name, settings };
/**
 * moves made once for every cell of a lattice, whose region is then the cell; each still moves the whole drawing
 * @param {import('./types.js').EachOptions} lattice  a repeat's lattice options
 * @param {...import('./types.js').MoveNode} moves
 * @returns {import('./types.js').MoveNode}
 */
export const each = (lattice, ...moves) => ({
  move: "each",
  ...lattice,
  moves,
});

/* ── reliefs: where a point is ── */
/**
 * a relief: how far a point is from the line through `at` that runs `along`, above 0 on the right hand, facing along it;
 * with `whole`, as a fraction of the region's whole length across the line, not of its shorter side
 * @param {import('./types.js').Setting<number>} along
 * @param {import('./types.js').Setting<[number, number]>} at
 * @param {{ whole?: import('./types.js').Setting<boolean> }} [opts]
 * @returns {import('./types.js').ReliefNode}
 */
export const beside = (along, at, { whole } = {}) =>
  whole === undefined
    ? { relief: "beside", along, at }
    : { relief: "beside", along, at, whole };
/**
 * a relief: how far a point is from a place or, with `radius`, from the circle round it, below 0 inside
 * @param {import('./types.js').Setting<[number, number]>} at
 * @param {import('./types.js').Setting<number>} [radius]
 * @returns {import('./types.js').ReliefNode}
 */
export const distance = (at, radius) =>
  radius === undefined
    ? { relief: "distance", at }
    : { relief: "distance", at, radius };

/**
 * a relief: how dark an image of the item is, 0 where it is white and 1 where it is black, laid over the region so that it
 * covers it. The image needs its `darkness`, which `toDarkness` makes. `image` is the image's name in the item's `content`
 * or, in a perturbation's moves, the name of a setting that gives it
 * @param {string} image
 * @param {import('./types.js').DarknessReliefOptions} [options]
 * @returns {import('./types.js').ReliefNode}
 */
export const darkness = (image, options = {}) => ({
  relief: "darkness",
  image,
  ...Object.fromEntries(
    Object.entries(options).filter(([, v]) => v !== undefined),
  ),
});

/* ── reliefs: a shape laid over another ── */
/**
 * a relief that is 1 where another, `of`, is 0, a half at `reach`, and never quite 0
 * @param {import('./types.js').Relief} of
 * @param {import('./types.js').Setting<number>} reach
 * @returns {import('./types.js').ReliefNode}
 */
export const bump = (of, reach) => ({ relief: "bump", of, reach });
/**
 * a relief that is 1 where another, `of`, is 0, and 0 from `reach` outward
 * @param {import('./types.js').Relief} of
 * @param {import('./types.js').Setting<number>} reach
 * @returns {import('./types.js').ReliefNode}
 */
export const dome = (of, reach) => ({ relief: "dome", of, reach });
/**
 * a relief with a tooth at every `spacing` of another, `of`, a quarter as high at `reach` from it; with `alternate`, every
 * other one is below 0
 * @param {import('./types.js').Relief} of
 * @param {{ spacing: import('./types.js').Setting<number>, reach: import('./types.js').Setting<number>, alternate?: import('./types.js').Setting<boolean> }} opts
 * @returns {import('./types.js').ReliefNode}
 */
export const teeth = (of, { spacing, reach, alternate } = {}) => ({
  relief: "teeth",
  of,
  spacing,
  reach,
  ...(alternate === undefined ? {} : { alternate }),
});
/**
 * a relief that is 0, 1, 0 and −1 over each `length` of another, `of`
 * @param {import('./types.js').Relief} of
 * @param {import('./types.js').Setting<number>} length
 * @returns {import('./types.js').ReliefNode}
 */
export const wave = (of, length) => ({ relief: "wave", of, length });
/**
 * a relief that is 0 while another, `of`, is up to `from`, 1 once it is `to`, and smooth between; `from` may be above `to`
 * @param {import('./types.js').Relief} of
 * @param {import('./types.js').Setting<number>} from
 * @param {import('./types.js').Setting<number>} to
 * @returns {import('./types.js').ReliefNode}
 */
export const ramp = (of, from, to) => ({ relief: "ramp", of, from, to });

/* ── reliefs: arithmetic, left to right ── */
/**
 * reliefs and numbers added together
 * @param {...import('./types.js').Relief} of
 * @returns {import('./types.js').ReliefNode}
 */
export const add = (...of) => ({ relief: "add", of });
/**
 * the first of reliefs and numbers, less each of the others
 * @param {...import('./types.js').Relief} of
 * @returns {import('./types.js').ReliefNode}
 */
export const subtract = (...of) => ({ relief: "subtract", of });
/**
 * reliefs and numbers multiplied together
 * @param {...import('./types.js').Relief} of
 * @returns {import('./types.js').ReliefNode}
 */
export const multiply = (...of) => ({ relief: "multiply", of });
/**
 * the first of reliefs and numbers, divided by each of the others
 * @param {...import('./types.js').Relief} of
 * @returns {import('./types.js').ReliefNode}
 */
export const divide = (...of) => ({ relief: "divide", of });
/**
 * the largest of reliefs and numbers at each point
 * @param {...import('./types.js').Relief} of
 * @returns {import('./types.js').ReliefNode}
 */
export const largest = (...of) => ({ relief: "largest", of });
/**
 * the smallest of reliefs and numbers at each point
 * @param {...import('./types.js').Relief} of
 * @returns {import('./types.js').ReliefNode}
 */
export const smallest = (...of) => ({ relief: "smallest", of });

/**
 * What each option of a move takes, and of a relief: `varies` (a number or a relief), one `number` for the whole region, a
 * `place`, a `flag`, an `outline`, a shape's name, a `node`, a pattern node or false, or a `word`, one of `words` and never a
 * setting's name; `above`, `least` and `most` are what a number must be above, at least or at most, `under` what it must be
 * less than, and `whole` is one without a fraction; `relief` is one that can't be a number. In `plainly` they are what a
 * number written there must be, while one that a value gives past them is taken as the nearest that isn't. An `image` is an
 * image's name, written plainly, and `levels` a number or a pair of them. `piece` is what a move cuts, when a number is worked
 * out once for each
 */
const VARIES = { kind: "varies" },
  NUMBER = { kind: "number" },
  LENGTH = { kind: "number", above: 0 },
  PLACE = { kind: "place" },
  SHARE = { kind: "number", least: 0, most: 1 };
/** the moves that aren't made of others: those that slide a point, one that opens a hole as well, a wrap, one that works on
 * whole shapes, and those that cut the drawing into pieces */
export const MOVES = {
  push: { along: NUMBER, by: VARIES },
  swell: { at: PLACE, by: VARIES },
  twist: { at: PLACE, by: VARIES },
  flow: {
    // one number has no level lines
    by: { ...VARIES, relief: true },
    steps: { ...NUMBER, whole: true, least: 1, most: 64, optional: true },
  },
  hole: {
    at: PLACE,
    shape: { kind: "outline" },
    size: { ...NUMBER, plainly: { above: 0 } },
    rotate: { ...NUMBER, optional: true },
    by: { ...NUMBER, plainly: { least: 0, most: 1 } },
    reach: { ...NUMBER, plainly: { least: 0.05, most: 2 }, optional: true },
    holds: { kind: "node", optional: true },
  },
  wrap: {
    at: { ...PLACE, optional: true },
    round: { ...NUMBER, above: 0, most: 64, optional: true },
    inner: { ...NUMBER, least: 0.001, optional: true },
    from: { ...NUMBER, optional: true },
  },
  thicken: { by: VARIES, to: VARIES, lightest: SHARE, darkest: SHARE },
  slip: {
    along: NUMBER,
    at: PLACE,
    spacing: { ...NUMBER, plainly: { above: 0 } },
    by: { ...NUMBER, piece: "strip" },
  },
  spin: {
    at: PLACE,
    spacing: { ...NUMBER, plainly: { above: 0 } },
    by: { ...NUMBER, piece: "ring" },
  },
  reflect: {
    at: PLACE,
    along: NUMBER,
    mirrors: { ...NUMBER, plainly: { whole: true, least: 1, most: 24 } },
    turn: { ...NUMBER, optional: true },
  },
};
/** what a wrap is given for an option left out */
export const WRAP = { at: [0.5, 0.5], round: 4, inner: 0.05, from: 0 };
/** the moves made of others: `use`, another perturbation's, and `each`, its own at every cell of a lattice */
const MADE_OF = ["use", "each"];
/** what `each` takes beside its moves: a repeat's lattice options, for the lattices whose cells' boxes are all alike */
export const EACH = {
  lattice: {
    kind: "word",
    words: ["square", "rect", "brick", "hex"],
    optional: true,
  },
  across: { ...LENGTH, optional: true },
  cell: { ...LENGTH, optional: true },
  aspect: { ...LENGTH, optional: true },
  offset: { ...NUMBER, optional: true },
  bleed: { ...NUMBER, whole: true, least: 0, optional: true },
};
export const RELIEFS = {
  beside: {
    along: NUMBER,
    at: PLACE,
    whole: { kind: "flag", optional: true },
  },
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
  ramp: { of: VARIES, from: NUMBER, to: NUMBER },
  darkness: {
    image: { kind: "image" },
    blur: { ...NUMBER, least: 0, most: 0.25, optional: true },
    levels: { kind: "levels", least: 0, under: 0.5, optional: true },
    contrast: { ...NUMBER, optional: true },
    invert: { kind: "flag", optional: true },
    steepest: { ...LENGTH, optional: true },
    optional: { kind: "flag", optional: true },
  },
};
export const ARITHMETIC = [
  "add",
  "subtract",
  "multiply",
  "divide",
  "largest",
  "smallest",
];

/** how far below `at` a point is, in the region's height: a tall region is tipped as a square is, and no farther */
const tilted = beside(0, "at", { whole: true });
/** one of the waves `drift` flows along: its height, its direction, a place on it and its length are each at random */
const driftWave = () =>
  multiply(
    range(0.027, 0.06),
    wave(beside(range(0, 360), [range(0, 1), range(0, 1)]), range(0.55, 1.35)),
  );

/**
 * The library's perturbations by name, each `{ settings, moves }`, as a look writes its own. Read-only.
 * @type {Record<string, import('./types.js').Perturbation>}
 */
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
          multiply("strength", tilted, distance("at")),
          largest(0.25, subtract(1, multiply("strength", tilted))),
        ),
      }),
    ],
  },
  curls: {
    settings: { across: 3, radius: 0.2, strength: 250, reach: 0.11 },
    moves: [
      each(
        { lattice: "square", across: "across" },
        use("stir", {
          radius: "radius",
          // none reaches past the cells beside its own, so that a point is moved by few of them
          strength: multiply(
            "strength",
            cycleBy("checker", 1, -1),
            dome(distance([0.5, 0.5]), 1.5),
          ),
          reach: "reach",
        }),
      ),
    ],
  },
  drift: {
    settings: { strength: 0.08 },
    moves: [
      flow({
        by: multiply(
          "strength",
          add(driftWave(), driftWave(), driftWave(), driftWave()),
        ),
      }),
    ],
  },
  drop: {
    settings: {
      at: [0.5, 0.5],
      shape: "circle",
      size: 0.3,
      rotate: 0,
      strength: 0.5,
      reach: 0.4,
      holds: false,
    },
    moves: [
      hole({
        at: "at",
        shape: "shape",
        size: "size",
        rotate: "rotate",
        by: "strength",
        reach: "reach",
        holds: "holds",
      }),
    ],
  },
  sprinkle: {
    settings: {
      across: 4,
      shape: "circle",
      size: 0.4,
      rotate: 0,
      strength: 0.5,
      reach: 0.4,
      holds: false,
    },
    moves: [
      each(
        { lattice: "hex", across: "across" },
        use("drop", {
          shape: "shape",
          size: "size",
          rotate: "rotate",
          strength: "strength",
          reach: "reach",
          holds: "holds",
        }),
      ),
    ],
  },
  wrap: {
    settings: { ...WRAP },
    moves: [wrap({ at: "at", round: "round", inner: "inner", from: "from" })],
  },
  engrave: {
    settings: {
      image: null,
      strength: 1,
      lightest: 0.06,
      darkest: 0.94,
      invert: false,
      blur: 0,
      levels: 0.05,
      contrast: 1,
      optional: false,
    },
    moves: [
      thicken({
        by: "strength",
        to: darkness("image", {
          blur: "blur",
          levels: "levels",
          contrast: "contrast",
          invert: "invert",
          optional: "optional",
        }),
        lightest: "lightest",
        darkest: "darkest",
      }),
    ],
  },
  lift: {
    settings: {
      image: null,
      strength: 0.06,
      along: -90,
      blur: 0.008,
      levels: 0.05,
      contrast: 1,
      invert: false,
      slope: 0.8,
      optional: false,
    },
    moves: [
      push({
        along: "along",
        by: multiply(
          "strength",
          darkness("image", {
            blur: "blur",
            levels: "levels",
            contrast: "contrast",
            invert: "invert",
            // two lines keep a share of their spacing, whatever the strength
            steepest: divide("slope", "strength"),
            optional: "optional",
          }),
        ),
      }),
    ],
  },
  slices: {
    settings: { along: 0, at: [0.5, 0.5], spacing: 0.1, strength: 0.1 },
    moves: [
      slip({
        along: "along",
        at: "at",
        spacing: "spacing",
        by: multiply("strength", range(-1, 1)),
      }),
    ],
  },
  rings: {
    settings: { at: [0.5, 0.5], spacing: 0.1, strength: 20 },
    moves: [
      spin({
        at: "at",
        spacing: "spacing",
        by: multiply("strength", cycle(1, -1)),
      }),
    ],
  },
  bookmatch: {
    settings: { at: [0.5, 0.5], along: 90, turn: 15 },
    moves: [reflect({ at: "at", along: "along", mirrors: 1, turn: "turn" })],
  },
  kaleidoscope: {
    settings: { at: [0.5, 0.5], along: 0, mirrors: 6, turn: 15 },
    moves: [
      reflect({ at: "at", along: "along", mirrors: "mirrors", turn: "turn" }),
    ],
  },
});

/** the perturbation of a name, or undefined when there is none: every reader of a perturbation gets it here */
export const perturbationOf = (name, mine) =>
  typeof name === "string"
    ? (own(PERTURBATIONS, name) ?? own(mine, name))
    : undefined;
/** the names perturbationOf knows, in the order they are listed */
export const perturbationNames = (mine = {}) => [
  ...Object.keys(PERTURBATIONS),
  ...Object.keys(mine),
];
/** why a name is no perturbation's, for errors */
export const noPerturbation = (name, mine = {}) => {
  const others = Object.keys(mine);
  return `${brief(name)} is not a perturbation; the library has ${Object.keys(PERTURBATIONS).join(", ")}${others.length ? `, and the look ${others.join(", ")}` : ""}`;
};

/* ── reading a definition ── */
const isObject = (x) =>
  x !== null && typeof x === "object" && !Array.isArray(x);
const isNumber = (x) => typeof x === "number" && Number.isFinite(x);
const isPlace = (x) => Array.isArray(x) && x.length === 2 && x.every(isNumber);
/** the values a definition may hold: those that need nothing of the item, the design or the cells round the node */
const VALUES = ["range", "pick", "cycle", "step", "once"];
/** a setting's name: a string with a sign or a space in it is never one */
const SETTING = /^\p{L}[\p{L}\p{N}]*$/u,
  MARKS = ["move", "relief", "value", "type"];
/** how many perturbations deep one may use others */
const MAX_USES = 32;
/** whether a setting's value is a relief */
export const isRelief = (x) => isObject(x) && typeof x.relief === "string";
/** what each kind of setting takes, in the words of errors */
export const TAKES = {
  varies: "a number",
  number: "a number",
  place: "a place, [x, y]",
  flag: "true or false",
  outline: "a shape's name",
  node: "a pattern node or false",
  image: "an image's name, written plainly",
  levels: "a number or a pair of them, [white, black]",
};
/** the kinds of setting, as errors say what one is used as */
const USED_AS = {
  varies: "a number",
  number: "a number",
  place: "a place",
  flag: "a flag",
  outline: "a shape",
  node: "a pattern",
  image: "an image",
  levels: "levels",
};
/** why a number can't be given to an option or a setting that has a least, a most or no fractions, or null if it can */
export const rangeProblem = (n, { above, least, most, under, whole }) =>
  above !== undefined && !(n > above)
    ? `must be above ${above}, not ${n}`
    : whole && !(Number.isInteger(n) && n >= least && n <= (most ?? n))
      ? `must be a whole number ${most === undefined ? `of ${least} or more` : `from ${least} to ${most}`}, not ${n}`
      : under !== undefined && !(n >= least && n < under)
        ? `must be ${least} or more and less than ${under}, not ${n}`
        : least !== undefined && !(n >= least)
          ? `must be ${most === undefined ? `${least} or more` : `from ${least} to ${most}`}, not ${n}`
          : most !== undefined && !(n <= most)
            ? `must be ${least === undefined ? `${most} or less` : `from ${least} to ${most}`}, not ${n}`
            : null;
/** a number that a value gave, taken as the nearest an option's `plainly` allows, if it has one */
export const nearestIn = (
  n,
  { plainly: { above, least, most, whole } = {} },
) => {
  const from = above ?? least,
    to = Math.min(Math.max(n, from ?? n), most ?? Infinity);
  return whole ? Math.round(to) : to;
};
/** what a pair of levels must be */
const LEVEL = { least: 0, most: 1 };
/** why levels can't be a number or a pair, or null if they can: a value in either is left to be checked once it is known */
export const levelsProblem = (levels, option) => {
  if (!Array.isArray(levels)) return rangeProblem(levels, option);
  const problem = levels.map((n) => rangeProblem(n, LEVEL)).find(Boolean);
  return problem
    ? `of [white, black] ${problem}`
    : levels[0] >= levels[1]
      ? `must be [white, black] with white below black, not ${brief(levels)}`
      : null;
};
/** why a relief can't be made of the numbers of its options, or null if it can */
export const reliefProblem = ({ relief, from, to }) =>
  relief === "ramp" && isNumber(from) && from === to
    ? `ramp's from and to must differ, not both be ${from}`
    : null;
/** why a thicken can't be made between two shares of the paper, or null if it can */
export const shareProblem = ({ move, lightest, darkest }) =>
  move === "thicken" &&
  isNumber(lightest) &&
  isNumber(darkest) &&
  lightest > darkest
    ? `thicken's lightest must be no more than its darkest, not ${lightest} and ${darkest}`
    : null;
/** why a thicken and a wrap aren't made in one list, and what to do */
export const NOT_ROLLED =
  "a wrap and a thicken can't be made in one list of moves; leave one of them out, or show the image with lift, which goes with a wrap";
/** a thicken's shares once settings are given, or stand at their defaults: one that is still a setting's is its name */
const sharesGiven = (shares, settings, given) =>
  Object.fromEntries(
    Object.entries(shares).map(([k, x]) => [
      k,
      typeof x === "string" ? (own(given, x) ?? settings[x]) : x,
    ]),
  );
/** whose something is: "drop's", "slices'" */
export const whose = (name) => `${name}'${name.endsWith("s") ? "" : "s"}`;
/** what a number is one of */
export const oneFor = ({ piece }) =>
  `one number for ${piece ? `each ${piece}` : "the whole region"}`;
/** the stricter of two bounds, either of which may be left out: the larger, or the smaller, as `pick` says */
const stricter = (a, b, pick = Math.max) =>
  a === undefined || b === undefined ? (a ?? b) : pick(a, b);
/** the stricter of two options' bounds on a number written plainly */
const strictest = (a, b) => {
  if (!a || !b) return a ?? b;
  const { most: p = Infinity } = a,
    { most: q = Infinity } = b,
    most = Math.min(p, q);
  return {
    above: stricter(a.above, b.above),
    least: stricter(a.least, b.least),
    most: most === Infinity ? undefined : most,
    whole: a.whole || b.whole,
  };
};
/** whether an amount can be more than one number for the whole region: it holds a relief, or a setting that may be given one */
const canVary = (x) =>
  typeof x === "string" ||
  (isRelief(x) &&
    (!ARITHMETIC.includes(x.relief) ||
      (Array.isArray(x.of) && x.of.some(canVary))));

const fail = (at, msg) => {
  throw new Error(`${at}: ${msg}`);
};
/**
 * What checks the options of moves and reliefs: `options` those of one node, by its table and the names of others it has, and
 * `read` one of them. `setting(name, option, path)` is given each string, and `value(value, option, path)` each value where
 * the kind of option is one that `takes` them
 */
function checkerOf({ setting, value, takes }) {
  const read = (x, option, at) => {
    const { kind } = option;
    if (kind === "word") {
      if (!option.words.includes(x))
        fail(
          at,
          `must be one of ${option.words.join(", ")}, written plainly, not ${brief(x)}`,
        );
      return;
    }
    if (kind === "image" && typeof x !== "string")
      fail(at, `must be ${TAKES.image}, not ${brief(x)}`);
    if (typeof x === "string") return setting(x, option, at);
    if (kind === "outline")
      fail(
        at,
        `must be the name of a setting, whose default is a shape's name, not ${brief(x)}`,
      );
    if (kind === "node") {
      if (x === false) return;
      fail(
        at,
        `must be the name of a setting, or false, not ${brief(x)}; a pattern node is given where the perturbation is applied`,
      );
    }
    if (isValue(x) && takes.includes(kind)) return value(x, option, at);
    if (kind === "place") {
      if (!Array.isArray(x) || x.length !== 2)
        fail(at, `must be a place, [x, y], not ${brief(x)}`);
      return x.forEach((n, i) => {
        read(n, NUMBER, `${at}[${i}]`);
      });
    }
    if (kind === "flag") {
      if (typeof x !== "boolean")
        fail(at, `must be true or false, not ${brief(x)}`);
      return;
    }
    if (kind === "levels" && Array.isArray(x)) {
      if (x.length !== 2) fail(at, `must be ${TAKES.levels}, not ${brief(x)}`);
      x.forEach((n, i) => {
        read(n, NUMBER, `${at}[${i}]`);
      });
      if (x.every(isNumber)) {
        const problem = levelsProblem(x, option);
        if (problem) fail(at, problem);
      }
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
          read(
            y,
            { kind, piece: option.piece, once: option.once },
            `${at}.of[${i}]`,
          );
        });
      }
      if (!Object.hasOwn(RELIEFS, x.relief))
        fail(
          at,
          `"${x.relief}" is not a relief; use one of ${[...Object.keys(RELIEFS), ...ARITHMETIC].join(", ")}`,
        );
      if (kind === "number" || kind === "levels")
        fail(at, `must be ${oneFor(option)}, not a relief (${x.relief})`);
      return options(x, RELIEFS[x.relief], "relief", at);
    }
    if (!isNumber(x))
      fail(
        at,
        `must be a number${kind === "varies" ? " or a relief" : ""}, not ${brief(x)}`,
      );
    const problem =
      rangeProblem(x, option) ?? rangeProblem(x, option.plainly ?? {});
    if (problem) fail(at, problem);
  };
  const options = (x, table, mark, at, also = []) => {
    for (const k of Object.keys(x))
      if (k !== mark && !Object.hasOwn(table, k) && !also.includes(k))
        fail(
          at,
          `${x[mark]} has no option "${k}"; its options are ${[...Object.keys(table), ...also].join(", ")}`,
        );
    for (const [k, option] of Object.entries(table))
      if (x[k] !== undefined) read(x[k], option, `${at}.${k}`);
      else if (!option.optional) fail(at, `${x[mark]} needs "${k}"`);
    const problem = reliefProblem(x) ?? shareProblem(x);
    if (problem) fail(at, problem);
  };
  return { read, options };
}

/**
 * Checks a relief given as a setting where a perturbation is applied. It names no settings, and holds any value that gives
 * what an option takes.
 * @param {object} relief
 * @param {string} path  its config path, for errors
 * @param {(value: object, option: object, path: string) => void} value  checks a value, and what it can give
 */
export function checkRelief(relief, path, value) {
  const setting = (name, option, at) =>
    option.kind === "image" ||
    fail(
      at,
      `must be ${TAKES[option.kind]}, not ${brief(name)}${["number", "varies"].includes(option.kind) ? ": a relief given to a perturbation can't name its settings" : ""}`,
    );
  const takes = Object.keys(TAKES);
  checkerOf({ setting, value, takes }).read(relief, VARIES, path);
}

/** what is known of each definition that has been checked, as `define` gives it */
const KNOWN = new WeakMap();
/** what is known of the definition of a name, checked when it is first asked for; `using` are the names that led to it */
function known(name, context) {
  const def = perturbationOf(name, context.mine);
  if (KNOWN.has(def)) return KNOWN.get(def);
  const { using } = context,
    path = `perturbations.${name}`;
  if (using.includes(name))
    throw new Error(
      `${path}: uses itself: ${[...using.slice(using.indexOf(name)), name].join(" → ")}`,
    );
  return define(def, path, { ...context, using: [...using, name] });
}

/**
 * Checks a definition, and works out what a drawing needs to know of it:
 *
 * - `uses`: what each of its settings takes, from the options it is used in, through `use` as well: setting → `{ kind, above,
 *   least, most, whole, plainly, move, inCells, outside }`, `move` the place of the first move that uses it, and the last two
 *   whether it is used in the cells of an `each`, and outside every one. One used both where a number may vary and
 *   where one is wanted is a number;
 * - `length`: how many moves it is, each `use` counted as the moves it names, and an `each` as one;
 * - `depth`: how deep it uses others;
 * - `rolls`: whether a wrap is among its moves, its own or used;
 * - `thickens`: the shares of the paper its thicken is made between, `{ lightest, darkest }`, each as written: a number, a
 *   value or the name of one of its settings; or null when no thicken is among its moves;
 * - `values`: the values in its moves outside every `each`, each with its path, and `others`, the definitions used there.
 */
function define(def, path, context) {
  const { mine, checkForm, using } = context;
  const tooDeep = () =>
    fail(
      path,
      `uses others more than ${MAX_USES} deep, one inside another; write some of their moves in it instead`,
    );
  if (using.length > MAX_USES + 1) tooDeep();
  if (!isObject(def))
    fail(path, "a perturbation must be an object: { settings, moves }");
  for (const k of Object.keys(def))
    if (k !== "settings" && k !== "moves")
      fail(path, `has "${k}"; a perturbation is { settings, moves }`);
  const { settings = {}, moves } = def;
  if (!isObject(settings))
    fail(`${path}.settings`, "must be an object of name: default");
  for (const name of Object.keys(settings))
    if (!SETTING.test(name) || MARKS.includes(name))
      fail(
        `${path}.settings`,
        `"${name}" can't be a setting's name; use letters and digits, beginning with a letter, and not ${MARKS.join(", ")}`,
      );
  const names = Object.keys(settings),
    // a setting may be called `constructor`, so what is found is kept without a prototype
    found = Object.create(null),
    values = [],
    others = new Set();
  // the shares of the thicken that has been read
  let thickens = null,
    thickened = null;
  const thickenAt = ({ lightest, darkest }, at) => {
    if (cells)
      fail(
        at,
        "thicken can't be made in the cells of each: it works on whole pieces of the drawing",
      );
    if (thickens)
      fail(at, "a list of moves holds one thicken, and this is a second");
    if (rolled !== null)
      fail(at, `a thicken follows a wrap (${rolled}); ${NOT_ROLLED}`);
    thickens = { lightest, darkest };
    thickened = at;
  };
  // the place of the move being read, that of the move its settings set, and the path of the `each` it is in, or null
  let place = 0,
    sets = 0,
    cells = null,
    depth = 0,
    rolled = null;
  // the strip one wrap rolls holds what is drawn, and no other: `rolled` is the path of the one there is
  const roll = (at) => {
    if (cells)
      fail(
        at,
        `a wrap can't be made at the cells of an each (${cells}): it rolls the whole drawing`,
      );
    if (rolled !== null)
      fail(
        at,
        `a wrap can't be drawn in the strip of another (${rolled}); give each to a pattern of its own, with a repeat between them`,
      );
    if (thickens)
      fail(at, `a wrap follows a thicken (${thickened}); ${NOT_ROLLED}`);
    rolled = at;
  };
  const setting = (name, option, at) => {
    if (!Object.hasOwn(settings, name))
      fail(
        at,
        names.length
          ? `no setting "${name}"; its settings are ${names.join(", ")}`
          : `no setting "${name}"; it has none`,
      );
    const { kind, above, least, most, under, whole, plainly } = option,
      // a setting of what it uses may be used in cells there
      { inCells = cells !== null, outside = cells === null } = cells
        ? {}
        : option,
      was = found[name];
    if (!was) {
      found[name] = {
        kind,
        above,
        least,
        most,
        under,
        whole,
        plainly,
        piece: option.piece,
        move: sets,
        inCells,
        outside,
      };
      return;
    }
    was.inCells ||= inCells;
    was.outside ||= outside;
    const numbers = [was.kind, kind].every(
      (k) => k === "number" || k === "varies",
    );
    if (was.kind !== kind && !numbers)
      fail(
        at,
        `setting "${name}" is used as ${[was.kind, kind].map((k) => USED_AS[k]).join(" and as ")}`,
      );
    if (was.kind !== kind) was.kind = "number";
    was.above = stricter(was.above, above);
    was.least = stricter(was.least, least);
    was.most = stricter(was.most, most, Math.min);
    was.under ??= under;
    was.whole ||= whole;
    was.plainly = strictest(was.plainly, plainly);
    if (was.piece !== option.piece) was.piece = undefined;
    was.move = Math.min(was.move, sets);
  };
  // a value's own entries are numbers; `once` holds a value, or a number
  const value = (v, at, outermost = true, inPiece = false) => {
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
    // one worked out for each piece counts the pieces, wherever the node stands
    checkForm(v, at, inPiece ? null : cells);
    if (outermost && !cells && !inPiece) values.push([v, at]);
    for (const k of ["min", "max", "from", "increment", "of"])
      if (v[k] !== undefined) value(v[k], `${at}.${k}`, false, inPiece);
    if (Array.isArray(v.values))
      v.values.forEach((x, i) => {
        value(x, `${at}.values[${i}]`, false, inPiece);
      });
  };
  const { read, options } = checkerOf({
    setting,
    value: (v, { piece, once }, at) =>
      value(v, at, true, piece !== undefined && !once),
    takes: ["number", "varies"],
  });
  /** the moves of another perturbation: its settings are checked as options are, against what it takes; how many they are */
  const used = (m, at) => {
    options(m, {}, "move", at, ["name", "settings"]);
    if (m.name === undefined) fail(at, 'use needs "name"');
    const its = perturbationOf(m.name, mine);
    if (!its) fail(`${at}.name`, noPerturbation(m.name, mine));
    const info = known(m.name, context),
      given = m.settings ?? {};
    depth = Math.max(depth, info.depth + 1);
    if (depth > MAX_USES) tooDeep();
    if (info.rolls) roll(at);
    if (cells)
      for (const [v, where] of valuesOf(its)) checkForm(v, where, cells);
    else others.add(its);
    if (!isObject(given))
      fail(`${at}.settings`, `must be an object of ${m.name}'s settings`);
    for (const [s, x] of Object.entries(given)) {
      const option = info.uses[s];
      if (!option) fail(`${at}.settings`, noSetting(m.name, s, its));
      if (x === undefined) continue;
      if (!cells) sets = place + option.move;
      // a setting is one number for the node, whatever takes it
      read(x, { ...option, once: true }, `${at}.settings.${s}`);
    }
    const missing = missingSetting(its, given);
    if (missing) fail(`${at}.settings`, `"${m.name}" needs "${missing}"`);
    if (info.thickens) {
      const problem = sharesProblem(its, given);
      if (problem) fail(at, problem);
      thickenAt(sharesGiven(info.thickens, its.settings, given), at);
    }
    return info.length;
  };
  const readMoves = (list, at) => {
    if (!Array.isArray(list) || !list.length)
      fail(at, "must be a list of one move or more");
    list.forEach((m, i) => {
      const here = `${at}[${i}]`,
        kind = isObject(m) ? m.move : undefined;
      if (!cells) sets = place;
      let long = 1;
      if (kind === "use") long = used(m, here);
      else if (kind === "each") {
        options(m, EACH, "move", here, ["moves"]);
        const round = cells;
        cells ??= here;
        readMoves(m.moves, `${here}.moves`);
        cells = round;
      } else {
        if (typeof kind !== "string" || !Object.hasOwn(MOVES, kind))
          fail(
            here,
            `${brief(kind ?? m)} is not a move; use one of ${[...Object.keys(MOVES), ...MADE_OF].join(", ")}`,
          );
        if (kind === "thicken") thickenAt(m, here);
        options(m, MOVES[kind], "move", here);
        if (kind === "wrap") roll(here);
        if (kind === "flow" && !canVary(m.by))
          fail(
            `${here}.by`,
            "a flow follows the level lines of a relief, and one number has none: use a relief, or a setting",
          );
      }
      if (!cells) place += long;
    });
  };
  readMoves(moves, `${path}.moves`);
  for (const [name, x] of Object.entries(settings)) {
    const at = `${path}.settings.${name}`,
      use = found[name];
    if (!use) fail(at, "is never used");
    // null: the setting has no default, and must be given
    if (x === null) continue;
    const { kind } = use;
    if (kind === "image")
      fail(
        at,
        `an image has no default: it must be null, and is given where the perturbation is applied; not ${brief(x)}`,
      );
    const fits =
      kind === "place"
        ? isPlace(x)
        : kind === "flag"
          ? typeof x === "boolean"
          : kind === "outline"
            ? typeof x === "string" && x !== ""
            : kind === "node"
              ? x === false
              : isNumber(x) || (kind === "levels" && isPlace(x));
    if (!fits)
      fail(
        at,
        `a default must be ${kind === "node" ? "false" : TAKES[kind]}, or null for none, not ${brief(x)}${kind === "node" ? "; a pattern node is given where the perturbation is applied" : ""}`,
      );
    const problem =
      kind === "number"
        ? (rangeProblem(x, use) ?? rangeProblem(x, use.plainly ?? {}))
        : kind === "levels"
          ? levelsProblem(x, use)
          : null;
    if (problem) fail(at, problem);
  }
  const result = {
    uses: found,
    length: place,
    depth,
    rolls: rolled !== null,
    thickens,
    values,
    others,
  };
  KNOWN.set(def, result);
  return result;
}

/**
 * Checks a definition, and gives what each of its settings takes (define).
 * @param {{ settings?: object, moves: object[] }} def
 * @param {string} path  the definition's config path, for errors
 * @param {(value: object, path: string, cells: string | null) => void} [checkForm]  checks the form of a value; `cells` is
 *   the path of the `each` whose cells it is worked out for
 * @param {Record<string, object>} [mine]  the look's own perturbations
 * @param {string} [name]  its name, when it is one of those
 */
export const settingsOf = (def, path, checkForm = () => {}, mine, name) =>
  (
    KNOWN.get(def) ??
    define(def, path, {
      mine,
      checkForm,
      using: name === undefined ? [] : [name],
    })
  ).uses;

/** what is known of a definition: a look's own is checked when its generator is made, and the library's when first asked for */
const knownOf = (def) =>
  KNOWN.get(def) ??
  define(def, "perturbation", { checkForm: () => {}, using: [] });
/** settingsOf for a definition already checked */
export const knownSettings = (def) => knownOf(def).uses;
/** whether the perturbation of a name rolls its child round a place, by a wrap of its own or one it uses */
export const isWrap = (name, mine) => {
  const def = perturbationOf(name, mine);
  return def !== undefined && knownOf(def).rolls;
};
/** whether a perturbation's setting takes an image's name */
export const takesImage = (name, setting, mine) => {
  const def = perturbationOf(name, mine);
  return (
    def !== undefined && own(knownSettings(def), setting)?.kind === "image"
  );
};
/** how many places a definition's moves take in a list of moves */
export const lengthOf = (def) => knownOf(def).length;
/** whether a thicken is among a definition's moves, those of what it uses included */
export const isThick = (def) => knownOf(def).thickens !== null;
/** why a perturbation can't be given settings that are constants, its defaults counted, or null if it can */
export const sharesProblem = (def, given) => {
  const { thickens } = knownOf(def);
  return (
    thickens &&
    shareProblem({
      move: "thicken",
      ...sharesGiven(thickens, def.settings ?? {}, given),
    })
  );
};
/** the values in a definition's moves that are worked out for the node, those of what it uses included, each with its path */
export function valuesOf(def, seen = new Set()) {
  if (seen.has(def)) return [];
  seen.add(def);
  const { values, others } = knownOf(def);
  return [...values, ...[...others].flatMap((other) => valuesOf(other, seen))];
}
/** why a perturbation can't be given a setting it doesn't have */
export const noSetting = (name, setting, { settings = {} }) => {
  const names = Object.keys(settings);
  return `"${name}" has no setting "${setting}"${names.length ? `; its settings are ${names.join(", ")}` : ", nor any other"}`;
};
/** a setting without a default that isn't given, or undefined */
export const missingSetting = ({ settings = {} }, given) =>
  Object.keys(settings).find(
    (s) => settings[s] === null && own(given, s) === undefined,
  );
