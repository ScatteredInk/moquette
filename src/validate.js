// Validation of a config's patterns and layouts when a generator is made, so a misspelt option or a malformed node is
// refused with its path (e.g. `layouts.card.children[1]: shape has no option "colr"`) instead of drawing nothing; and the
// normalisation of American spellings in a config to British ones.

import {
  VALUE_KINDS,
  isValue,
  isLookup,
  isTable,
  isByChoice,
  isByContrast,
  isByDesign,
  tableEntries,
  chosenKeys,
  COUNTS,
} from "./values.js";
import {
  LATTICES,
  WALLPAPER,
  MAX_DEPTH,
  baseName,
  isLayoutNode,
  placedIn,
  refNames,
} from "./patterns.js";
import { DEFAULTS } from "./defaults.js";
import {
  checkRelief,
  isRelief,
  isThick,
  NOT_ROLLED,
  knownSettings,
  levelsProblem,
  isWrap,
  missingSetting,
  noPerturbation,
  noSetting,
  oneFor,
  perturbationOf,
  rangeProblem,
  settingsOf,
  sharesProblem,
  TAKES,
  valuesOf,
  whose,
} from "./perturbations.js";
import { brief, own } from "./util.js";

// Options each kind of node takes, besides `type`. `when` (draw the node only when true) is common to every node, and
// `opacity` (fade it as one piece) to every node that draws: all but a layout's anchor.
export const PATTERN_OPTIONS = {
  ground: ["colour"],
  shape: [
    "kind",
    "colour",
    "at",
    "size",
    "stretch",
    "rotate",
    "mirror",
    "stroke",
    "strokeWidth",
    "child",
  ],
  line: [
    "points",
    "colour",
    "width",
    "cap",
    "dash",
    "dashOffset",
    "at",
    "size",
    "rotate",
    "mirror",
  ],
  layers: ["children"],
  repeat: [
    "lattice",
    "across",
    "cell",
    "aspect",
    "offset",
    "bleed",
    "symmetry",
    "group",
    "clip",
    "size",
    "of",
    "overlap",
    "child",
  ],
  concentric: ["at", "from", "step", "ratio", "count", "child"],
  rays: ["at", "count", "from", "colour", "child"],
  turn: ["angle", "child"],
  skew: ["angle", "child"],
  subdivide: [
    "ratio",
    "depth",
    "min",
    "stop",
    "rule",
    "ruleColour",
    "clip",
    "child",
  ],
  ref: ["name", "depth", "else"],
  perturb: ["name", "settings", "child"],
};
export const PATTERN_REQUIRED = {
  shape: ["kind"],
  line: ["points"],
  layers: ["children"],
  repeat: ["child"],
  concentric: ["from", "child"],
  rays: ["count"],
  turn: ["angle", "child"],
  skew: ["angle", "child"],
  subdivide: ["depth", "child"],
  ref: ["name", "depth"],
  perturb: ["name", "child"],
};

export const LAYOUT_OPTIONS = {
  split: ["axis", "parts", "rule", "ruleColour"],
  fill: ["slot", "pattern", "key", "grid", "strip", "overprint"],
  solid: ["colour"],
  over: ["children"],
  around: ["strength", "reach", "children"],
  edge: ["side", "thickness", "colour"],
  cutout: [
    "shape",
    "windowSlot",
    "at",
    "size",
    "rotate",
    "mirror",
    "stroke",
    "strokeWidth",
    "colour",
    "duotone",
    "content",
    "fit",
    "child",
    "overprint",
  ],
  panels: ["slots", "count", "jitter", "rule", "ruleColour", "overprint"],
  border: [
    "thickness",
    "slot",
    "pattern",
    "key",
    "join",
    "corner",
    "overprint",
  ],
  anchor: [],
  text: [
    "field",
    "optional",
    "font",
    "size",
    "colour",
    "on",
    "light",
    "align",
    "valign",
    "case",
    "tracking",
    "leading",
    "lines",
    "fit",
    "stretch",
    "gap",
    "repeat",
    "slight",
    "equal",
    "bar",
    "pad",
    "rotate",
    "overprint",
  ],
  box: ["at", "size", "child"],
  perturb: ["name", "settings", "child"],
};
export const LAYOUT_REQUIRED = {
  split: ["axis", "parts"],
  over: ["children"],
  around: ["children"],
  panels: ["slots"],
  text: ["field"],
  box: ["child"],
  perturb: ["name", "child"],
};
/** the least and the most that an `around`'s options can be; a value that gives more or less is taken as the nearer */
export const AROUND_RANGES = { strength: [0, 1], reach: [0.05, 2] };
// what a node's inks print over, each other or everything under the node too; false or null for none
const OVERPRINTS = ["inks", "all"];
// fixed choices, checked when the option is a plain value (a value node is checked when it resolves)
export const CHOICES = {
  "split.axis": ["x", "y"],
  "edge.side": ["left", "right", "top", "bottom"],
  "border.join": ["mitre", "butt", "corner"],
  "fill.overprint": OVERPRINTS,
  "cutout.overprint": OVERPRINTS,
  "panels.overprint": OVERPRINTS,
  "border.overprint": OVERPRINTS,
  "text.overprint": OVERPRINTS,
  "text.align": ["left", "centre", "right"],
  "text.valign": ["top", "middle", "bottom"],
  "text.case": ["none", "upper"],
  "text.fit": ["shrink", "none", "fill"],
  "text.rotate": [0, 90, 270],
  "shape.mirror": ["x", "y"],
  "line.mirror": ["x", "y"],
  "cutout.mirror": ["x", "y"],
  "cutout.fit": ["cover", "contain"],
  "line.cap": ["butt", "round", "square"],
  "repeat.lattice": LATTICES,
  "repeat.group": Object.keys(WALLPAPER),
};
// choices that false or null turns off, checked in value nodes too
const CHOICE_OR_NONE = ["cutout.mirror"];

// options read as they are, never resolved: a value node there is refused
export const PLAIN = {
  shape: ["stretch", "at"],
  line: ["cap", "at"],
  repeat: ["bleed", "group", "of", "overlap", "clip"],
  concentric: ["at"],
  rays: ["at"],
  subdivide: ["depth", "min", "rule", "ruleColour", "clip"],
  ref: ["depth"],
  fill: ["strip"],
  cutout: ["windowSlot", "fit"],
  panels: ["count"],
  box: ["at", "size"],
};
// plain options that are true or false, checked here
const BOOLEANS = { subdivide: ["clip"] };
// options that take numbers (as constants, or from value nodes whose constants are numbers); some also take a word or a boolean
const NUMBERS = {
  shape: ["size", "rotate", "strokeWidth"],
  line: ["width", "dashOffset", "size", "rotate"],
  repeat: ["across", "cell", "aspect", "offset", "bleed", "size"],
  concentric: ["from", "step", "ratio", "count"],
  rays: ["count", "from"],
  turn: ["angle"],
  skew: ["angle"],
  subdivide: ["ratio", "depth", "min", "rule"],
  ref: ["depth"],
  split: ["rule"],
  edge: ["thickness"],
  cutout: ["size", "rotate", "strokeWidth"],
  panels: ["jitter", "rule"],
  border: ["thickness"],
};
const NUMBER_OR = {
  "concentric.from": ["cover"],
  "cutout.size": ["auto"],
  "split.rule": [true, false],
  "panels.rule": [true, false],
};
// options that take a number or a pair, [w, h]
const NUMBER_OR_PAIR = ["cutout.size"];
// options at least 0
const NOT_NEGATIVE = [
  "panels.jitter",
  "panels.rule",
  "split.rule",
  "subdivide.rule",
  "edge.thickness",
  "border.thickness",
  "shape.strokeWidth",
  "cutout.size",
  "cutout.strokeWidth",
];
// the most panels a panels node may draw
export const MAX_PANELS = 100;
// options that are points, [x, y] as fractions of the cell or region, or, where a value node is allowed, one value that
// gives a point
const POINTS = {
  shape: ["at"],
  line: ["at"],
  concentric: ["at"],
  rays: ["at"],
  cutout: ["at"],
  box: ["at", "size"],
};

export const VALUE_OPTIONS = {
  cycle: ["by", "values"],
  pick: ["values"],
  range: ["min", "max"],
  chance: ["probability"],
  step: ["from", "increment", "by"],
  once: ["of", "key"],
  shared: ["of", "key"],
  among: ["of"],
  param: ["name", "otherwise"],
  lookup: ["name", "values", "otherwise"],
  byVariant: ["values", "otherwise"],
  byChoice: ["name", "values", "otherwise"],
  byContrast: ["role", "against", "then", "otherwise"],
};
export const VALUE_REQUIRED = {
  cycle: ["by", "values"],
  pick: ["values"],
  range: ["min", "max"],
  chance: ["probability"],
  step: ["from", "increment", "by"],
  once: ["of"],
  shared: ["of", "key"],
  among: ["of"],
  param: ["name"],
  lookup: ["name", "values"],
  byVariant: ["values"],
  byChoice: ["name"],
  byContrast: ["role", "against", "then", "otherwise"],
};

// Both spellings are accepted for every British/American pair; configs are normalised to the British spelling once,
// when the generator is made. Keys, only on nodes (objects with a `type` or a `value`): color → colour, ruleColor → ruleColour;
// and the palette's own colors → colours. Values, only for the options that take them: text's align center → centre,
// border's join miter → mitre. Names (of layouts, patterns, slots, colours, fonts, shapes, alternatives, anchors and fields)
// are never changed.
export const KEY_ALIASES = { color: "colour", ruleColor: "ruleColour" };
export const VALUE_ALIASES = {
  "text.align": { center: "centre" },
  "border.join": { miter: "mitre" },
};
/** an option's value with its American spelling replaced by the British one, for values that reach a node at draw time (e.g. params) */
export const britishValue = (kind, k, x) => {
  const aliases = VALUE_ALIASES[`${kind}.${k}`];
  return aliases && typeof x === "string" && Object.hasOwn(aliases, x)
    ? aliases[x]
    : x;
};
const alias = (x, aliases) => {
  const out = {};
  for (const [k, v] of Object.entries(x)) {
    const key = Object.hasOwn(aliases, k) ? aliases[k] : k;
    if (key !== k && Object.hasOwn(x, key))
      throw new Error(`both "${k}" and "${key}" are given; use one`);
    out[key] = v;
  }
  return out;
};
/** a node's or a call's options with American spellings of keys replaced by British ones; throws if both are given */
export const britishKeys = (x) => alias(x, KEY_ALIASES);
/**
 * Layouts or patterns, or part of them, with American spellings replaced by British ones: the keys of every node, and the
 * values of the options that take them. The keys of other objects (layouts and patterns by name, alternatives) are kept.
 */
export function britishSpelling(x) {
  if (Array.isArray(x)) return x.map(britishSpelling);
  if (!x || typeof x !== "object") return x;
  const node = typeof x.type === "string" || typeof x.value === "string";
  const out = {};
  for (const [k, v] of Object.entries(node ? alias(x, KEY_ALIASES) : x))
    out[k] =
      typeof x.type === "string"
        ? britishValue(x.type, k, britishSpelling(v))
        : britishSpelling(v);
  return out;
}
/** a palette with its own `colors` key spelt `colours`; the names of its colours are kept */
export const britishPalette = (p) =>
  isObject(p) ? alias(p, { colors: "colours" }) : p;
// A text node's options are checked whatever their source: plain values when the generator is made, and every resolved
// value (from a value node or a param) when the node is drawn. Colour slots and font names are checked where they're used.
const isNumber = (x) => typeof x === "number" && Number.isFinite(x);
const isAbove0 = (x) => isNumber(x) && x > 0;
const TEXT_VALUES = {
  size: [isAbove0, "a number above 0"],
  tracking: [isNumber, "a number"],
  leading: [isAbove0, "a number above 0"],
  lines: [(x) => Number.isInteger(x) && x >= 1, "a whole number, 1 or more"],
  pad: [
    (x) => isNumber(x) && x >= 0 && x < 0.5,
    "a number from 0 up to but not including 0.5",
  ],
  stretch: [
    (x) =>
      isAbove0(x) ||
      (Array.isArray(x) && x.length === 2 && x.every(isAbove0) && x[0] <= x[1]),
    "a number above 0, or [least, most], both above 0 and least no more than most",
  ],
  gap: [(x) => isNumber(x) && x > -1, "a number above -1"],
  repeat: [
    (x) =>
      typeof x === "boolean" || (Number.isInteger(x) && x >= 1 && x <= 360),
    "true, false or a whole number from 1 to 360",
  ],
  slight: [
    (x) => Array.isArray(x) && x.every((w) => typeof w === "string"),
    "a list of words",
  ],
  equal: [(x) => typeof x === "boolean", "true or false"],
};
/** why a text that doesn't fill can't take a pair as its `stretch`, and why one that fills can't size a split part */
export const STRETCH_PAIR =
  "a stretch of [least, most] is for text with fit: 'fill'; give one number";
export const UNMEASURED_FILL =
  "a text with fit: 'fill' is as long as its region, so it has no length to size an 'auto' part by";
/** why a node's `overprint` can't take a value, or null if it can */
export const overprintProblem = (kind, x) =>
  x === false || x === null || OVERPRINTS.includes(x)
    ? null
    : `${JSON.stringify(x)} is not a choice for ${kind}'s overprint; use one of ${OVERPRINTS.join(", ")}, or false or null for none`;
/** why a text node's option can't take a value, or null if it can */
export function textOptionProblem(k, x) {
  const choices = CHOICES[`text.${k}`];
  if (choices)
    return choices.includes(x)
      ? null
      : `${JSON.stringify(x)} is not a choice for text's ${k}; use one of ${choices.join(", ")}`;
  const rule = TEXT_VALUES[k];
  return rule && !rule[0](x)
    ? `text's ${k} must be ${rule[1]}, not ${JSON.stringify(x)}`
    : null;
}

/**
 * Why a cutout's duotone can't be drawn, as [where in the run (`[1].darkFirst`), message], or null if it can: a run is a
 * list of two or more tones, or one `darkFirst`. Whether the look has its slots is checked apart (see toneSlots)
 */
export function duotoneProblem(run) {
  const slots = (x, least) =>
    Array.isArray(x) &&
    x.length >= least &&
    x.every((s) => typeof s === "string");
  const isDarkFirst = (t) => isObject(t) && Object.hasOwn(t, "darkFirst");
  if (
    !Array.isArray(run) ||
    !(run.length >= 2 || (run.length === 1 && isDarkFirst(run[0])))
  )
    return [
      "",
      `cutout's duotone must be a list of two or more colour slots, from shadows to highlights, or false or null for none, not ${JSON.stringify(run)}`,
    ];
  const last = run.length - 1;
  for (const [i, tone] of run.entries()) {
    const at = `[${i}]`;
    if (Array.isArray(tone)) {
      if (i !== 0 && i !== last)
        return [
          at,
          "a list of slots to choose from can only be the first or the last tone",
        ];
      if (i === last && Array.isArray(run[0]))
        return [
          at,
          "only one end of duotone can be a list of slots to choose from",
        ];
      if (!slots(tone, 1))
        return [
          at,
          `a list to choose from must hold one or more colour slots, not ${JSON.stringify(tone)}`,
        ];
    } else if (isDarkFirst(tone)) {
      const other = Object.keys(tone).find((k) => k !== "darkFirst");
      if (other !== undefined)
        return [at, `darkFirst takes no other key beside it, not "${other}"`];
      if (!slots(tone.darkFirst, 2))
        return [
          `${at}.darkFirst`,
          `must be a list of two or more colour slots, not ${JSON.stringify(tone.darkFirst)}`,
        ];
    } else if (typeof tone !== "string")
      return [
        at,
        `a tone must be a colour slot, { darkFirst: [slots] } or, at one end only, a list of slots to choose from, not ${JSON.stringify(tone)}`,
      ];
  }
  return null;
}
// the most columns, and the most rows, of a fill's grid
const MAX_GRID = 64;
/**
 * Why a fill can't take a grid, as [where in the pair (`[0]`), message], or null if it can; `given` lists the constants
 * each number can be, itself once it is resolved
 */
export function gridProblem(grid, given = (n) => [n]) {
  if (!Array.isArray(grid) || grid.length !== 2)
    return [
      "",
      `fill's grid must be [columns, rows], not ${JSON.stringify(grid)}`,
    ];
  for (const [i, n] of grid.entries())
    for (const x of given(n))
      if (!(Number.isInteger(x) && x >= 1 && x <= MAX_GRID))
        return [
          `[${i}]`,
          `the ${i ? "rows" : "columns"} of a fill's grid must be a whole number from 1 to ${MAX_GRID}, not ${JSON.stringify(x)}`,
        ];
  return null;
}

/** the colour slots a well-formed duotone names, each as [slot, where in the run] */
export const toneSlots = (run) =>
  run.flatMap((tone, i) =>
    [tone.darkFirst ?? tone].flat().map((slot) => [slot, `[${i}]`]),
  );

const fail = (path, msg) => {
  throw new Error(`${path}: ${msg}`);
};
const isObject = (x) =>
  x !== null && typeof x === "object" && !Array.isArray(x);
const keysOf = (kind, table, extra) => [
  ...table[kind],
  "type",
  "when",
  ...(kind === "anchor" ? [] : ["opacity"]),
  ...extra,
];

function checkKeys(node, kind, allowed, required, path, what) {
  for (const k of Object.keys(node)) {
    if (!allowed.includes(k))
      fail(
        path,
        `${what} "${kind}" has no option "${k}"; its options are ${allowed.filter((a) => a !== "type").join(", ")}`,
      );
  }
  for (const k of required[kind] || [])
    if (node[k] === undefined) fail(path, `${what} "${kind}" needs "${k}"`);
}

// where a table (a lookup, a byVariant, a byChoice or a byContrast) may stand for a node, for messages
const tablePlaces = ({ value }) =>
  `a ${value} can stand for a node's child, a split part's child, or an entry of over or layers`;
/** a table's keys, the name of a lookup or byChoice included: a key is never `type` or `value`, so a table is never taken for a node */
function checkTable(v, path) {
  if (isLookup(v) && (typeof v.name !== "string" || !v.name))
    fail(`${path}.name`, "a lookup's name must be the name of a param");
  if (isByChoice(v) && (typeof v.name !== "string" || !v.name))
    fail(
      `${path}.name`,
      "a byChoice's name must be the name of one of the look's choices",
    );
  if (isByContrast(v)) return checkContrast(v, path);
  if (!isObject(v.values))
    fail(
      `${path}.values`,
      `a ${v.value}'s values must be an object of key: entry`,
    );
  for (const k of ["type", "value"])
    if (Object.hasOwn(v.values, k))
      fail(
        `${path}.values`,
        `a ${v.value}'s table can't have the key "${k}", which marks a node`,
      );
}
/** a byContrast's two colour slots and the contrast between them, each written as it is, never a value */
function checkContrast({ role, against }, path) {
  if (typeof role !== "string" || !role)
    fail(
      `${path}.role`,
      "a byContrast's role must be the name of a colour slot",
    );
  if (!isObject(against) || Object.keys(against).length !== 1)
    fail(
      `${path}.against`,
      "a byContrast's against must be one colour slot and a contrast, such as { ink: 9 }",
    );
  const [[other, min]] = Object.entries(against);
  if (!(isNumber(min) && min >= 1 && min <= 21))
    fail(
      `${path}.against.${other}`,
      "must be a contrast ratio, a number from 1 to 21",
    );
}
const entryPath = (path, k) => `${path}.values[${JSON.stringify(k)}]`;
// a table's entries, `then` and `otherwise` included, each with its config path
const branchesOf = (node, path) => [
  ...Object.entries(isObject(node.values) ? node.values : {}).map(([k, e]) => [
    e,
    entryPath(path, k),
  ]),
  ...["then", "otherwise"]
    .filter((k) => node[k] !== undefined)
    .map((k) => [node[k], `${path}.${k}`]),
];
/** the path of a node in the look as written: through each byVariant, byChoice or byContrast that chose it, in a look made for one variant or one design */
const nodePath = (node, path) => {
  const keys = chosenKeys(node);
  for (let i = 0; i < keys.length; i++)
    path =
      keys[i] === "values" ? entryPath(path, keys[++i]) : `${path}.${keys[i]}`;
  return path;
};

/** a value: a constant, an array of values, or a value node; `copied` where among has copies to share a number among */
export function checkValue(v, path, copied = false) {
  if (Array.isArray(v)) {
    v.forEach((x, i) => {
      checkValue(x, `${path}[${i}]`, copied);
    });
    return;
  }
  if (!isObject(v)) return;
  if (typeof v.value === "string" && !VALUE_KINDS.includes(v.value))
    fail(
      path,
      `"${v.value}" is not a kind of value; use one of ${VALUE_KINDS.join(", ")}`,
    );
  if (!isValue(v)) return;
  if (v.value === "among" && !copied)
    fail(
      path,
      "among shares a number among the copies of a built shape's part: only the size and rotate of a part with copies can use it",
    );
  checkKeys(
    v,
    v.value,
    [...VALUE_OPTIONS[v.value], "value"],
    VALUE_REQUIRED,
    path,
    "value",
  );
  if (
    (v.value === "cycle" || v.value === "pick") &&
    !(Array.isArray(v.values) && v.values.length)
  )
    fail(path, `${v.value} needs at least one value`);
  if (
    (v.value === "cycle" || v.value === "step") &&
    !Object.hasOwn(COUNTS, v.by)
  )
    fail(
      `${path}.by`,
      `"${v.by}" is not something to ${v.value} by; use one of ${Object.keys(COUNTS).join(", ")}`,
    );
  if (isTable(v)) {
    checkTable(v, path);
    for (const [x, at] of branchesOf(v, path)) checkValue(x, at, copied);
    return;
  }
  for (const [k, x] of Object.entries(v))
    if (k !== "value") checkValue(x, `${path}.${k}`, copied);
}

/**
 * The constants a value can give: a constant itself, or the constants inside a value node (a param without `otherwise`
 * gives none that can be known before drawing; a chance gives true or false; a table, those of its entries
 * and `otherwise`)
 */
export function leaves(v) {
  if (!isValue(v)) return [v];
  switch (v.value) {
    case "cycle":
    case "pick":
      return (Array.isArray(v.values) ? v.values : []).flatMap(leaves);
    case "once":
    case "shared":
    case "among":
      return leaves(v.of);
    case "param":
      return v.otherwise === undefined ? [] : leaves(v.otherwise);
    case "lookup":
    case "byVariant":
    case "byChoice":
    case "byContrast":
      return tableEntries(v).flatMap(leaves);
    case "step":
      return [...leaves(v.from), v.increment];
    case "range":
      return [v.min, v.max];
    case "chance":
      return [true, false];
  }
  return [];
}

/**
 * The constants a value can give as they are: as leaves, without a step's increment or a range's bounds, which are not values
 * it gives (a tapering step or a range may still give a value out of bounds; that is checked when it is drawn)
 */
function givenLeaves(v) {
  if (!isValue(v)) return [v];
  switch (v.value) {
    case "cycle":
    case "pick":
      return (Array.isArray(v.values) ? v.values : []).flatMap(givenLeaves);
    case "once":
    case "shared":
      return givenLeaves(v.of);
    case "param":
      return v.otherwise === undefined ? [] : givenLeaves(v.otherwise);
    case "lookup":
    case "byVariant":
    case "byChoice":
    case "byContrast":
      return tableEntries(v).flatMap(givenLeaves);
    case "step":
      return givenLeaves(v.from);
  }
  return [];
}

/** whether a value can be drawn from a range */
const holdsRange = (v) =>
  Array.isArray(v)
    ? v.some(holdsRange)
    : isObject(v) &&
      ((isValue(v) && v.value === "range") ||
        Object.values(v).some(holdsRange));

/**
 * the runs written in a cutout's duotone, each with its config path: the run itself, or every one inside a value and the
 * values in it, without those that give none (false or null). A param's own run isn't known until it is drawn; a value
 * that can't give a run (a range, a chance, a step) counts as one, to be refused
 */
function duotoneRuns(v, path) {
  if (v === undefined || v === null || v === false) return [];
  if (isValue(v))
    switch (v.value) {
      case "cycle":
      case "pick":
        return v.values.flatMap((x, i) =>
          duotoneRuns(x, `${path}.values[${i}]`),
        );
      case "once":
      case "shared":
        return duotoneRuns(v.of, `${path}.of`);
      case "param":
        return duotoneRuns(v.otherwise, `${path}.otherwise`);
      case "byVariant":
      case "byChoice":
      case "byContrast":
      case "lookup":
        return branchesOf(v, path).flatMap(([x, at]) => duotoneRuns(x, at));
    }
  return [[v, path]];
}

/**
 * What an option is written as: itself, or each entry of a byChoice or byContrast, which is resolved before anything is
 * drawn, so a constant in it is checked as one written in its place
 */
const writtenIn = (x) =>
  isByDesign(x) ? tableEntries(x).flatMap(writtenIn) : [x];

function checkChoice(kind, k, x, path) {
  const choices = CHOICES[`${kind}.${k}`];
  if (CHOICE_OR_NONE.includes(`${kind}.${k}`)) {
    for (const leaf of leaves(x))
      if (leaf !== false && leaf !== null && !choices.includes(leaf))
        fail(
          `${path}.${k}`,
          `${JSON.stringify(leaf)} is not a choice for ${kind}'s ${k}; use one of ${choices.join(", ")}, or false or null for none`,
        );
    return;
  }
  if (isByDesign(x)) {
    // false and null, which turn an option off, are left to the drawing, as in a lookup
    for (const w of writtenIn(x))
      if (w !== false && w !== null) checkChoice(kind, k, w, path);
    return;
  }
  x = britishValue(kind, k, x);
  if (choices && !isObject(x) && !choices.includes(x))
    fail(
      `${path}.${k}`,
      `"${x}" is not a choice for ${kind}'s ${k}; use one of ${choices.join(", ")}`,
    );
}

/** the two numbers of a pair, each a constant or a value whose constants are numbers, at least 0 with `notNegative` */
function checkPairNumbers(pair, path, notNegative = false) {
  pair.forEach((n, i) => {
    for (const leaf of leaves(n))
      if (!isNumber(leaf))
        fail(`${path}[${i}]`, `must be a number, not ${JSON.stringify(leaf)}`);
    if (notNegative)
      for (const leaf of givenLeaves(n))
        if (leaf < 0) fail(`${path}[${i}]`, `must be 0 or more, not ${leaf}`);
  });
}

/** a node's opacity: every constant it can give is a number from 0 to 1; a range or a step may give one outside, when drawn */
function checkOpacity(kind, x, path) {
  const refuse = (leaf) =>
    fail(
      `${path}.opacity`,
      `${kind}'s opacity must be a number from 0 to 1, not ${JSON.stringify(leaf)}`,
    );
  for (const leaf of leaves(x)) if (!isNumber(leaf)) refuse(leaf);
  for (const leaf of givenLeaves(x)) if (leaf < 0 || leaf > 1) refuse(leaf);
}

/** an option's value: a fixed choice, a plain value where a value node can't be used, a number where one is needed */
function checkOption(kind, k, x, path) {
  const key = `${kind}.${k}`;
  if (PLAIN[kind]?.includes(k) && isValue(x))
    fail(
      `${path}.${k}`,
      `${kind}'s ${k} can't be a value node; give it as a plain value`,
    );
  if (BOOLEANS[kind]?.includes(k) && typeof x !== "boolean")
    fail(
      `${path}.${k}`,
      `${kind}'s ${k} must be true or false, not ${JSON.stringify(x)}`,
    );
  if (POINTS[kind]?.includes(k)) {
    for (const point of leaves(x)) {
      if (!Array.isArray(point) || point.length !== 2)
        fail(`${path}.${k}`, `must be a point: [x, y]`);
      checkPairNumbers(point, `${path}.${k}`);
    }
  } else if (NUMBERS[kind]?.includes(k)) {
    const or = NUMBER_OR[key] || [],
      pairs = NUMBER_OR_PAIR.includes(key),
      forms = `a number${pairs ? " or [w, h]" : ""}${or.map((o) => ` or ${JSON.stringify(o)}`).join("")}`;
    if (!(or.includes(x) && !isValue(x))) {
      for (const leaf of leaves(x)) {
        if (pairs && Array.isArray(leaf)) {
          if (leaf.length !== 2)
            fail(
              `${path}.${k}`,
              `${kind}'s ${k} must be ${forms}, not ${JSON.stringify(leaf)}`,
            );
          const word = leaf.findIndex((n) => or.includes(n));
          if (word >= 0)
            fail(
              `${path}.${k}[${word}]`,
              `${JSON.stringify(leaf[word])} can't stand in a pair; write it alone, as ${kind}'s ${k}`,
            );
          checkPairNumbers(leaf, `${path}.${k}`, NOT_NEGATIVE.includes(key));
        } else if (
          !isNumber(leaf) &&
          !(or.includes(leaf) && typeof leaf === "boolean")
        ) {
          if (or.includes(leaf))
            fail(
              `${path}.${k}`,
              `${kind}'s ${k} can't be given as ${JSON.stringify(leaf)} by a value; write it plainly`,
            );
          fail(
            `${path}.${k}`,
            `${kind}'s ${k} must be ${forms}, not ${JSON.stringify(leaf)}`,
          );
        }
      }
      if (NOT_NEGATIVE.includes(key))
        for (const leaf of givenLeaves(x))
          if (isNumber(leaf) && leaf < 0)
            fail(
              `${path}.${k}`,
              `${kind}'s ${k} must be 0 or more, not ${leaf}`,
            );
    }
  }
  if (k === "opacity") checkOpacity(kind, x, path);
  if (k === "overprint") {
    const problem = isValue(x) ? null : overprintProblem(kind, x);
    if (problem) fail(`${path}.overprint`, problem);
  } else checkChoice(kind, k, x, path);
  checkValue(x, `${path}.${k}`);
}

/**
 * an option that names something the look holds (`what` names a `kind`: "ref's name", "pattern"): a name, or a value whose
 * results are written in the look and are names; refNames holds the values that can give one
 */
function checkName(v, path, what, kind) {
  checkValue(v, path);
  refNames(v, {
    bad: (x) =>
      fail(
        path,
        `${what} must be a ${kind}'s name, or a value whose names are written in the look (lookup, byVariant, byChoice, byContrast, cycle, cycleBy, pick, once or shared), not ${JSON.stringify(x)}${isValue(x) && x.value === "param" ? "; a param can't give it" : ""}`,
      ),
  });
}

/**
 * what a pattern's region holds: a pattern node, a layout node (`inPattern`, so text, anchors, content and 'auto' parts
 * are refused), or a table standing for one, whose entries and `otherwise` are either
 */
function checkRegionChild(node, path, mine) {
  if (isTable(node)) {
    path = nodePath(node, path);
    checkKeys(
      node,
      node.value,
      [...VALUE_OPTIONS[node.value], "value"],
      VALUE_REQUIRED,
      path,
      "value",
    );
    checkTable(node, path);
    for (const [e, at] of branchesOf(node, path)) checkRegionChild(e, at, mine);
    return;
  }
  // a perturb there is the pattern node
  if (isLayoutNode(node)) return checkLayout(node, path, true, mine);
  checkPattern(node, path, mine);
}

/** checks a perturbation's definition, and works out what each of its settings takes (settingsOf) */
export const checkPerturbation = (def, path) =>
  settingsOf(def, path, checkMovesValue);

/** checks the form of a value in a definition's moves; `cells` is the path of the `each` it is in, or null */
export function checkMovesValue(v, path, cells) {
  checkValue(v, path);
  const problem =
    cells === null ? null : countProblem(v, path, LATTICE_COUNTERS.square);
  if (problem)
    fail(
      problem[0],
      `${problem[1]} counts by "${problem[2]}", which isn't counted in the cells of ${cells}; the counters there are ${[...LATTICE_COUNTERS.square, "checker", "depth"].join(", ")}`,
    );
}

/**
 * what a setting of a perturbation is given, or an option of a relief, written plainly or by a value: every constant it can
 * be is one the option takes. `what` names it in errors, before "must be"
 */
function checkGiven(x, option, what, at) {
  checkValue(x, at);
  const refuse = (leaf, kind = option.kind, where = at) =>
    fail(where, `${what}must be ${TAKES[kind]}, not ${brief(leaf)}`);
  const checkNumbers = (n, where) => checkNumbersIn(n, where, option);
  const checkNumbersIn = (n, where, range) => {
    for (const leaf of leaves(n)) {
      if (isRelief(leaf))
        fail(
          where,
          option.kind === "varies"
            ? "a value can't give a relief; use the value inside the relief, or put a table of two perturb nodes where a child stands"
            : `${what}must be ${oneFor(option)}, not a relief`,
        );
      if (!isNumber(leaf)) refuse(leaf, "number", where);
    }
    for (const leaf of givenLeaves(n)) {
      const problem =
        rangeProblem(leaf, range) ??
        // what a value gives past these is taken as the nearest end
        (leaf === n ? rangeProblem(leaf, range.plainly ?? {}) : null);
      if (problem) fail(where, `${what}${problem}`);
    }
  };
  if (option.kind === "image") {
    if (typeof x !== "string") refuse(x);
  } else if (option.kind === "levels")
    for (const leaf of leaves(x)) {
      if (!Array.isArray(leaf)) checkNumbers(leaf, at);
      else if (leaf.length !== 2) refuse(leaf);
      else {
        leaf.forEach((n, i) => {
          checkNumbersIn(n, `${at}[${i}]`, { least: 0, most: 1 });
        });
        const problem = leaf.every(isNumber) && levelsProblem(leaf, option);
        if (problem) fail(at, `${what}${problem}`);
      }
    }
  else if (option.kind === "place")
    for (const leaf of leaves(x)) {
      if (!Array.isArray(leaf) || leaf.length !== 2) refuse(leaf);
      leaf.forEach((n, i) => {
        checkNumbers(n, `${at}[${i}]`);
      });
    }
  else if (option.kind === "flag") {
    for (const leaf of leaves(x)) if (typeof leaf !== "boolean") refuse(leaf);
  } else checkNumbers(x, at);
}

/** what a hole holds: a pattern node, false for nothing, or a table standing for one, whose entries are either */
function checkHeld(x, path, what, mine) {
  if (isTable(x)) {
    checkValue(x, path);
    for (const [e, at] of branchesOf(x, path)) checkHeld(e, at, what, mine);
    return;
  }
  if (x === false) return;
  if (isLayoutNode(x))
    fail(
      path,
      `${what} must be a pattern node or false; a layout node can't stand in a hole`,
    );
  if (!isObject(x) || isValue(x))
    fail(
      path,
      `${what} must be a pattern node or false, not ${brief(x)}${typeof x === "string" ? `; a colour is ground('${x}')` : ""}`,
    );
  checkPattern(x, path, mine);
}
/** what is in a perturb's settings beside numbers: the nodes holes hold, or tables of them, each with its path */
export const heldNodes = ({ settings }, path) =>
  isObject(settings)
    ? Object.entries(settings).flatMap(([s, x]) =>
        isTable(x) || (isObject(x) && typeof x.type === "string")
          ? [[x, `${path}.settings.${s}`, s]]
          : [],
      )
    : [];

/** a perturb's settings: each one its perturbation has, and what it takes: a value, or a relief where it can vary */
function checkSettings(name, settings, path, mine) {
  if (!isObject(settings))
    fail(path, "must be an object of the perturbation's settings");
  const def = perturbationOf(name, mine),
    uses = knownSettings(def),
    missing = missingSetting(def, settings);
  for (const [s, x] of Object.entries(settings)) {
    const at = `${path}.${s}`,
      use = own(uses, s);
    if (!use) fail(path, noSetting(name, s, def));
    if (x === undefined) continue;
    if (use.kind === "outline") {
      checkName(x, at, `${name}'s ${s}`, "shape");
      continue;
    }
    if (use.kind === "node") {
      checkHeld(x, at, `${name}'s ${s}`, mine);
      continue;
    }
    if (use.kind === "varies" && isRelief(x))
      checkRelief(x, at, (v, option, where) => {
        checkGiven(v, option, "", where);
      });
    else checkGiven(x, use, `${whose(name)} ${s} `, at);
  }
  if (missing) fail(path, `"${name}" needs "${missing}"`);
  const problem = sharesProblem(def, settings);
  if (problem) fail(path, problem);
}

/** a perturb's name: one of a perturbation, written plainly */
function checkPerturbName(name, path, mine) {
  if (name !== undefined && !perturbationOf(name, mine))
    fail(
      `${path}.name`,
      isValue(name)
        ? "perturb's name must be written plainly, not given by a value; a table can choose between two perturbs where a node's child stands"
        : noPerturbation(name, mine),
    );
}

/** a pattern node, and everything inside it; `mine` are the look's own perturbations */
export function checkPattern(node, path, mine) {
  if (isTable(node))
    fail(
      path,
      `a ${node.value} can't stand for a pattern; ${tablePlaces(node)}, in a pattern as in a layout`,
    );
  path = nodePath(node, path);
  if (!isObject(node))
    fail(path, 'a pattern node must be an object with a "type"');
  if (!Object.hasOwn(PATTERN_OPTIONS, node.type))
    fail(
      path,
      `"${node.type}" is not a kind of pattern node; use one of ${Object.keys(PATTERN_OPTIONS).join(", ")}`,
    );
  if (node.type === "perturb") {
    if (node.key !== undefined)
      fail(`${path}.key`, "perturb takes no key; give it to the child");
    checkPerturbName(node.name, path, mine);
  }
  checkKeys(
    node,
    node.type,
    keysOf(node.type, PATTERN_OPTIONS, node.type === "perturb" ? [] : ["key"]),
    PATTERN_REQUIRED,
    path,
    "pattern node",
  );
  if (node.type === "perturb") {
    checkSettings(node.name, node.settings ?? {}, `${path}.settings`, mine);
  }
  for (const [k, x] of Object.entries(node)) {
    if (k === "type" || x === undefined) continue; // an option given as undefined is left out, as in JSON
    if (k === "child") checkRegionChild(x, `${path}.child`, mine);
    else if (k === "else") checkPattern(x, `${path}.else`, mine);
    else if (k === "children") {
      if (!Array.isArray(x))
        fail(`${path}.children`, "must be an array of pattern nodes");
      x.forEach((c, i) => {
        checkRegionChild(c, `${path}.children[${i}]`, mine);
      });
    } else if (node.type === "ref" && k === "name")
      checkName(x, `${path}.name`, "ref's name", "pattern");
    // checked above
    else if (node.type === "perturb" && ["name", "settings"].includes(k))
      continue;
    else if (
      (node.type === "subdivide" || node.type === "ref") &&
      k === "depth"
    ) {
      checkOption(node.type, k, x, path);
      if (!(Number.isInteger(x) && x >= 1 && x <= MAX_DEPTH))
        fail(
          `${path}.depth`,
          `${node.type}'s depth must be a whole number from 1 to ${MAX_DEPTH}, not ${JSON.stringify(x)}`,
        );
    } else if (node.type === "line" && k === "dash") {
      checkValue(x, `${path}.dash`);
      for (const leaf of leaves(x))
        if (
          !(
            leaf === null ||
            leaf === false ||
            leaf === 0 ||
            (Array.isArray(leaf) && leaf.every((d) => isNumber(d) && d >= 0))
          )
        )
          fail(
            `${path}.dash`,
            `line's dash must be a list of numbers of 0 or more, or null, false or 0 for none, not ${JSON.stringify(leaf)}`,
          );
    } else if (k === "points") {
      if (
        !Array.isArray(x) ||
        x.length < 2 ||
        x.some((p) => !Array.isArray(p) || p.length !== 2 || !p.every(isNumber))
      )
        fail(
          `${path}.points`,
          "must be a list of at least two [x, y] points, x and y numbers",
        );
    } else checkOption(node.type, k, x, path);
  }
}

/**
 * An 'auto' part of a split along `axis`: it must reach a text node, through over, box and split, and every text node it
 * reaches must run along the axis, with a constant rotate. A text's size is a fraction of its region across its lines, so
 * its length is known only along them.
 */
function autoPart(axis, child, path) {
  const texts = [];
  const walk = (node, at) => {
    if (!isObject(node)) return;
    // a table: each entry and `otherwise` may be drawn, so each must reach a text node
    if (isTable(node)) {
      for (const [e, eat] of branchesOf(node, at)) {
        const before = texts.length;
        walk(e, eat);
        if (texts.length === before)
          fail(
            eat,
            `an 'auto' part takes the length of its text, and this entry of its ${node.value} holds no text node`,
          );
      }
      return;
    }
    if (node.type === "text") texts.push([node, at]);
    else if (
      (node.type === "over" || node.type === "around") &&
      Array.isArray(node.children)
    )
      node.children.forEach((c, i) => {
        walk(c, `${at}.children[${i}]`);
      });
    else if (node.type === "box") walk(node.child, `${at}.child`);
    else if (node.type === "split" && Array.isArray(node.parts))
      node.parts.forEach((p, i) => {
        if (Array.isArray(p)) walk(p[1], `${at}.parts[${i}][1]`);
      });
  };
  walk(child, `${path}[1]`);
  if (!texts.length)
    fail(
      `${path}[0]`,
      "an 'auto' part takes the length of its text, and this part holds no text node",
    );
  for (const [t, at] of texts) {
    if (isValue(t.rotate))
      fail(
        `${at}.rotate`,
        "a text node in an 'auto' part needs a constant rotate, so the direction of its lines is known",
      );
    if (leaves(t.fit).includes("fill")) fail(`${at}.fit`, UNMEASURED_FILL);
    const along = !t.rotate ? "x" : "y";
    if (along !== axis)
      fail(
        at,
        `a text node in an 'auto' part must run along the split's axis ("${axis}"); its lines run along "${along}", and a text's size is a fraction of its region across its lines`,
      );
  }
}

const isText = (node) => node.type === "text";

/** the first node inside a layout node or a table that `is` holds for, itself included, as [node, config path], or null */
function firstInside(node, path, is) {
  if (!isObject(node)) return null;
  if (is(node)) return [node, path];
  const inside = isTable(node)
    ? branchesOf(node, path)
    : [
        [node.child, `${path}.child`],
        ...(node.children ?? []).map((c, i) => [c, `${path}.children[${i}]`]),
        ...(node.parts ?? []).map((p, i) => [p[1], `${path}.parts[${i}][1]`]),
      ];
  for (const [x, at] of inside) {
    const found = firstInside(x, at, is);
    if (found) return found;
  }
  return null;
}

/**
 * A cutout with size 'auto', its child checked: its child is a text node, an `over` that holds one, or a table whose every
 * entry is one of these. A text inside any other node there is refused, as its place would depend on the cutout's size
 */
function fittedCutout(node, path) {
  for (const [k, why] of [
    ["at", "its text's align and valign say where it is"],
    ["content", "an image would stand in for the text that sizes it"],
  ])
    if (node[k] !== undefined)
      fail(`${path}.${k}`, `a cutout with size 'auto' takes no ${k}: ${why}`);
  const none = [
    `${path}.size`,
    "a cutout with size 'auto' goes round its text, and it holds no text node",
  ];
  // null when a node reaches a text to go round, else the refusal, as [config path, message]. Every node is looked into, so
  // a text where none may be is refused wherever it is
  const lack = (x, at) => {
    if (x?.type === "text") return null;
    if (x?.type === "over") {
      const lacks = x.children.map((c, i) => lack(c, `${at}.children[${i}]`));
      return lacks.includes(null)
        ? null
        : (lacks.find((l) => l !== none) ?? none);
    }
    if (isTable(x)) {
      const without = branchesOf(x, at).filter(([e, eat]) => lack(e, eat));
      return without.length
        ? [
            without[0][1],
            `a cutout with size 'auto' goes round its text, and this entry of its ${x.value} holds no text node`,
          ]
        : null;
    }
    const text = firstInside(x, at, isText);
    if (text)
      fail(
        text[1],
        `text inside ${x.type === "around" ? "an" : "a"} ${x.type} can't size a cutout with size 'auto', as its place would depend on that size; put it in the cutout itself, or in an over there`,
      );
    return none;
  };
  const lacks = lack(node.child, `${path}.child`);
  if (lacks) fail(...lacks);
}

/** a layout node in a child's place, or a table standing for one, whose entries and `otherwise` are layout nodes */
function checkChild(node, path, inPattern, mine) {
  if (!isTable(node)) return checkLayout(node, path, inPattern, mine);
  path = nodePath(node, path);
  checkKeys(
    node,
    node.value,
    [...VALUE_OPTIONS[node.value], "value"],
    VALUE_REQUIRED,
    path,
    "value",
  );
  checkTable(node, path);
  for (const [e, at] of branchesOf(node, path))
    checkChild(e, at, inPattern, mine);
}

/** the key of a pattern placed directly: a plain name, given only with `pattern` */
function checkKey(x, path) {
  if (x.key === undefined) return;
  if (x.pattern === undefined)
    fail(
      `${path}.key`,
      "key names the random values of a pattern given by \"pattern\"; a slot's pattern uses the slot's name",
    );
  if (typeof x.key !== "string" || !x.key)
    fail(`${path}.key`, "must be a name");
}

/** an entry of panels' slots: a pattern slot's name, or `{ pattern, key }` */
function checkPanel(x, path) {
  if (typeof x === "string") return;
  if (!isObject(x) || x.pattern === undefined)
    fail(path, "must be a pattern slot's name, or { pattern, key }");
  for (const k of Object.keys(x))
    if (k !== "pattern" && k !== "key")
      fail(
        path,
        `a pattern in slots has no option "${k}"; its options are pattern, key`,
      );
  checkName(x.pattern, `${path}.pattern`, "a panel's pattern", "pattern");
  checkKey(x, path);
}

// what can't be drawn inside a pattern: geometry, which equals draw, doesn't read patterns, so it couldn't report them
const NOT_IN_PATTERN =
  "can't be drawn inside a pattern, where geometry can't report it; text inside a shape goes in a cutout";

/**
 * a perturb in a layout: its name, no option that is the fill's, and round it only what a layout can bend; `mine` are the
 * look's own perturbations
 */
function checkPerturbRound(node, path, mine) {
  checkPerturbName(node.name, path, mine);
  for (const k of [
    "when",
    "opacity",
    "overprint",
    "grid",
    "key",
    "strip",
    "anchor",
  ])
    if (node[k] !== undefined)
      fail(
        `${path}.${k}`,
        `a perturb in a layout takes no ${k}; give it to the fill it holds`,
      );
  const check = (x, at) => {
    if (isTable(x)) for (const [e, eat] of branchesOf(x, at)) check(e, eat);
    else if (isObject(x) && x.type !== "fill" && x.type !== "perturb")
      fail(
        nodePath(x, at),
        `a perturb in a layout stands round a fill, another perturb or a table of them, not ${brief(x.type)}; ${
          Object.hasOwn(PATTERN_OPTIONS, x.type)
            ? "to bend a pattern node, put the perturb in the pattern, or round a fill that draws the pattern"
            : "border and panels are bent where their patterns are written"
        }`,
      );
  };
  check(node.child, `${path}.child`);
}

/** an `around` in a layout: something to part, and a last child that can hold what it parts round */
function checkAround({ children }, path) {
  if (!Array.isArray(children)) return;
  if (children.length < 2)
    fail(
      `${path}.children`,
      "around takes the patterns and then, last, what they part round",
    );
  const holds = (x) =>
    isTable(x)
      ? branchesOf(x, "").some(([e]) => holds(e))
      : isObject(x) &&
        (x.type === "cutout" ||
          (x.type === "box" && holds(x.child)) ||
          ((x.type === "over" || x.type === "around") &&
            Array.isArray(x.children) &&
            x.children.some(holds)) ||
          (x.type === "split" &&
            Array.isArray(x.parts) &&
            x.parts.some((p) => Array.isArray(p) && holds(p[1]))));
  if (!holds(children.at(-1)))
    fail(
      `${path}.children[${children.length - 1}]`,
      "around's last child holds no cutout to part round; a text or a solid needs a cutout round it",
    );
}

/** whether a value can give anything but false or null: a param may give anything */
const canGive = (v) =>
  isValue(v)
    ? v.value === "param" ||
      Object.entries(v).some(
        ([k, x]) =>
          (k === "of" && canGive(x)) ||
          (k === "otherwise" && canGive(x)) ||
          (k === "values" && Object.values(x).some(canGive)),
      )
    : v !== false && v !== null && v !== undefined;

/**
 * a layout node, and everything inside it; `inPattern` for one in a pattern's region, and `mine` the look's own
 * perturbations
 */
export function checkLayout(node, path, inPattern = false, mine = {}) {
  if (isTable(node))
    fail(
      path,
      `a ${node.value} can't stand for this node; ${tablePlaces(node)}`,
    );
  path = nodePath(node, path);
  if (!isObject(node))
    fail(path, 'a layout node must be an object with a "type"');
  if (!Object.hasOwn(LAYOUT_OPTIONS, node.type))
    fail(
      path,
      `"${node.type}" is not a kind of layout node; use one of ${Object.keys(LAYOUT_OPTIONS).join(", ")}`,
    );
  if (node.type === "perturb") checkPerturbRound(node, path, mine);
  checkKeys(
    node,
    node.type,
    node.type === "perturb"
      ? ["type", ...LAYOUT_OPTIONS.perturb]
      : keysOf(node.type, LAYOUT_OPTIONS, ["anchor"]),
    LAYOUT_REQUIRED,
    path,
    "layout node",
  );
  if (node.type === "fill" || node.type === "border") {
    const given = ["slot", "pattern"].filter((k) => node[k] !== undefined);
    if (given.length !== 1)
      fail(
        path,
        given.length
          ? `layout node "${node.type}" has both "slot" and "pattern"; give one`
          : `layout node "${node.type}" needs "slot" or "pattern"`,
      );
    checkKey(node, path);
  }
  if (node.type === "around") {
    if (inPattern)
      fail(
        path,
        "around can't stand inside a pattern: its sheet belongs to the layout",
      );
    checkAround(node, path);
  }
  if (inPattern) {
    if (node.type === "text" || node.type === "anchor")
      fail(path, `${node.type} ${NOT_IN_PATTERN}`);
    if (node.anchor !== undefined)
      fail(`${path}.anchor`, `an anchor ${NOT_IN_PATTERN}`);
    if (node.type === "cutout" && node.content !== undefined)
      fail(`${path}.content`, `a cutout's content ${NOT_IN_PATTERN}`);
    if (node.type === "cutout" && node.fit !== undefined)
      fail(
        `${path}.fit`,
        `a cutout's image, and so its fit, ${NOT_IN_PATTERN}`,
      );
    if (node.type === "split" && Array.isArray(node.parts))
      node.parts.forEach((p, i) => {
        if (Array.isArray(p) && p[0] === "auto")
          fail(`${path}.parts[${i}][0]`, `an 'auto' part ${NOT_IN_PATTERN}`);
      });
  }
  if (
    node.type === "cutout" &&
    node.fit === "contain" &&
    node.content === undefined
  )
    fail(
      `${path}.fit`,
      "fit: 'contain' places the cutout's image, and it names none; give it content",
    );
  if (node.type === "perturb") {
    checkSettings(node.name, node.settings ?? {}, `${path}.settings`, mine);
  }
  for (const [k, x] of Object.entries(node)) {
    if (k === "type" || k === "anchor" || x === undefined) continue;
    // checked above
    if (node.type === "perturb" && ["name", "settings"].includes(k)) continue;
    if (k === "child") checkChild(x, `${path}.child`, inPattern, mine);
    else if (k === "children") {
      if (!Array.isArray(x))
        fail(`${path}.children`, "must be an array of layout nodes");
      x.forEach((c, i) => {
        checkChild(c, `${path}.children[${i}]`, inPattern, mine);
      });
    } else if (k === "parts") {
      if (!Array.isArray(x) || !x.length)
        fail(`${path}.parts`, "must be a list of [size, layout node] pairs");
      x.forEach((p, i) => {
        if (!Array.isArray(p) || (p.length !== 2 && p.length !== 3))
          fail(
            `${path}.parts[${i}]`,
            "must be a [size, layout node] pair, or [size, layout node, { min }]",
          );
        const sizeProblem = (leaf) =>
          `a part's size must be a number of 0 or more, '*' for the rest or 'auto' for its text's length, not ${JSON.stringify(leaf)}`;
        if (p[0] !== "*" && p[0] !== "auto") {
          checkValue(p[0], `${path}.parts[${i}][0]`);
          for (const leaf of leaves(p[0]))
            if (!isNumber(leaf))
              fail(`${path}.parts[${i}][0]`, sizeProblem(leaf));
          for (const leaf of givenLeaves(p[0]))
            if (leaf < 0) fail(`${path}.parts[${i}][0]`, sizeProblem(leaf));
        }
        checkChild(p[1], `${path}.parts[${i}][1]`, inPattern, mine);
        if (p.length === 3) {
          const at = `${path}.parts[${i}][2]`;
          if (!isObject(p[2]))
            fail(at, "a part's third element must be { min }");
          for (const key of Object.keys(p[2]))
            if (key !== "min")
              fail(at, `a part has no option "${key}"; its option is min`);
          if (p[0] === "auto" && p[2].min !== undefined)
            fail(
              `${at}.min`,
              "an 'auto' part takes its text's length and doesn't give way; min is for parts that do",
            );
          if (p[2].min !== undefined) {
            checkValue(p[2].min, `${at}.min`);
            for (const leaf of leaves(p[2].min))
              if (!isNumber(leaf) || leaf < 0)
                fail(
                  `${at}.min`,
                  `a part's min must be a number of 0 or more, not ${JSON.stringify(leaf)}`,
                );
          }
        }
        if (p[0] === "auto") autoPart(node.axis, p[1], `${path}.parts[${i}]`);
      });
    } else if (node.type === "around" && Object.hasOwn(AROUND_RANGES, k)) {
      checkValue(x, `${path}.${k}`);
      const [least, most] = AROUND_RANGES[k];
      for (const n of [...leaves(x), ...givenLeaves(x)])
        if (
          !isNumber(n) ||
          (givenLeaves(x).includes(n) && (n < least || n > most))
        )
          fail(
            `${path}.${k}`,
            `around's ${k} must be a number from ${least} to ${most}, not ${brief(n)}`,
          );
    } else if (k === "slots") {
      if (!Array.isArray(x) || !x.length)
        fail(
          `${path}.slots`,
          "must be a list of pattern slot names or { pattern, key }",
        );
      x.forEach((s, i) => {
        checkPanel(s, `${path}.slots[${i}]`);
      });
    } else if (k === "pattern") {
      checkName(x, `${path}.pattern`, `${node.type}'s pattern`, "pattern");
    } else if (node.type === "panels" && k === "count") {
      const ok =
        isObject(x) &&
        Object.keys(x).length &&
        Object.entries(x).every(
          ([min, n]) =>
            min.trim() !== "" &&
            Number.isFinite(Number(min)) &&
            Number(min) >= 0 &&
            Number.isInteger(n) &&
            n >= 1 &&
            n <= MAX_PANELS,
        );
      if (!ok)
        fail(
          `${path}.count`,
          `must map minimum lengths to panel counts, e.g. { 0: 2, 600: 3 }: lengths numbers of 0 or more, counts whole numbers from 1 to ${MAX_PANELS}; not ${JSON.stringify(x)}`,
        );
    } else if (
      k === "slot" ||
      k === "field" ||
      (node.type === "cutout" && k === "content")
    ) {
      if (typeof x !== "string" || !x) fail(`${path}.${k}`, "must be a name");
    } else if (node.type === "text" && k === "optional") {
      if (typeof x !== "boolean")
        fail(`${path}.optional`, "must be true or false");
    } else if (node.type === "cutout" && k === "shape" && isValue(x))
      checkName(x, `${path}.shape`, "cutout's shape", "shape");
    else if (k === "corner" && isByDesign(x)) {
      checkValue(x, `${path}.corner`);
      for (const w of writtenIn(x))
        if (isObject(w) && typeof w.type === "string")
          checkPattern(w, `${path}.corner`, mine);
    } else if (k === "corner" && isObject(x) && typeof x.type === "string")
      checkPattern(x, `${path}.corner`, mine);
    else if (node.type === "cutout" && k === "duotone") {
      checkValue(x, `${path}.duotone`);
      for (const [run, at] of duotoneRuns(x, `${path}.duotone`)) {
        const problem = duotoneProblem(run);
        if (problem) fail(`${at}${problem[0]}`, problem[1]);
      }
    } else if (k === "grid") {
      checkValue(x, `${path}.grid`);
      for (const grid of leaves(x).filter(Array.isArray))
        grid.forEach((n, i) => {
          if (holdsRange(n))
            fail(
              `${path}.grid[${i}]`,
              "a range gives fractions, and a fill's grid takes whole numbers; pick chooses between numbers",
            );
        });
      // a step's increment isn't a value it gives, so it need only be a number
      const given = (n) => [
        ...givenLeaves(n),
        ...leaves(n).filter((leaf) => !isNumber(leaf)),
      ];
      for (const grid of leaves(x)) {
        const problem = gridProblem(grid, given);
        if (problem) fail(`${path}.grid${problem[0]}`, problem[1]);
      }
    } else if (node.type === "text" && k !== "opacity" && k !== "overprint") {
      checkValue(x, `${path}.${k}`);
      for (const w of writtenIn(x)) {
        const problem = isValue(w)
          ? null
          : textOptionProblem(k, britishValue("text", k, w));
        if (problem) fail(`${path}.${k}`, problem);
        // a fit given by a value may be 'fill': whether it is, the drawing says
        if (
          k === "stretch" &&
          Array.isArray(w) &&
          node.fit !== "fill" &&
          !isValue(node.fit)
        )
          fail(`${path}.${k}`, STRETCH_PAIR);
      }
    } else checkOption(node.type, k, x, path);
  }
  if (node.type === "cutout" && node.size === "auto") fittedCutout(node, path);
  if (node.type === "cutout" && canGive(node.overprint)) {
    const found = firstInside(
      node.child,
      `${path}.child`,
      (n) => isText(n) || (n.type === "cutout" && n.content),
    );
    if (found)
      fail(
        `${path}.overprint`,
        `a cutout that overprints can't hold ${isText(found[0]) ? "text" : "another cutout with content"} (${found[1]}); ${isText(found[0]) ? "give the text its own overprint, or a fill in the cutout, instead" : "put it in a cutout beside this one, with its own overprint"}`,
      );
  }
}

/** a generator's layouts (single layouts, or sets of named alternatives) and its own patterns; `mine` are its own perturbations */
export function checkConfig(layouts, patterns, mine) {
  for (const [name, l] of Object.entries(layouts || {})) {
    if (isTable(l))
      fail(
        `layouts.${name}`,
        `a layout can't be a ${l.value}; ${tablePlaces(l)}`,
      );
    if (isObject(l) && typeof l.type === "string")
      checkLayout(l, `layouts.${name}`, false, mine);
    else if (isObject(l) && Object.keys(l).length)
      for (const [alt, a] of Object.entries(l)) {
        if (isTable(a))
          fail(
            `layouts.${name}.${alt}`,
            `an alternative can't be a ${a.value}; compose chooses the alternative, and ${tablePlaces(a)}`,
          );
        checkLayout(a, `layouts.${name}.${alt}`, false, mine);
      }
    else
      fail(
        `layouts.${name}`,
        "must be a layout node, or named alternatives { name: layout node }",
      );
  }
  for (const [name, r] of Object.entries(patterns || {}))
    checkPattern(r, `patterns.${name}`, mine);
}

// options that name a colour slot
const COLOUR_OPTIONS = {
  ground: ["colour"],
  shape: ["colour", "stroke"],
  line: ["colour"],
  rays: ["colour"],
  subdivide: ["ruleColour"],
  split: ["ruleColour"],
  solid: ["colour"],
  edge: ["colour"],
  cutout: ["colour", "stroke"],
  panels: ["ruleColour"],
  text: ["colour", "on", "light", "bar"],
};
// what null means for those of each type, as a message says it; solid and a duotone refuse it
const NULLS = {
  ground: "none",
  shape: "none",
  line: "none",
  rays: "none",
  subdivide: "the default",
  split: "the default",
  edge: "the default",
  cutout: "the default",
  panels: "the default",
  border: "the default",
  text: "the default",
};
// the slot a node draws in when an option isn't given or is null, as [option, slot], for the nodes that then use one
function defaultSlots(node) {
  const drawn = (v, all) => possible(v, [all]).some(Boolean);
  switch (node.type) {
    case "subdivide":
    case "split":
    case "panels":
      return drawn(node.rule, true)
        ? [["ruleColour", DEFAULTS[node.type].ruleColour]]
        : [];
    case "edge":
      return [["colour", DEFAULTS.edge.colour]];
    case "cutout":
      return node.child === undefined
        ? [["colour", DEFAULTS.cutout.colour]]
        : [];
    case "border":
      return possible(node.join, ["corner"]).includes("corner")
        ? [["corner", DEFAULTS.border.corner]]
        : [];
    case "text":
      return [
        ["colour", DEFAULTS.text.colour],
        ...(drawn(node.on, true) ? [["light", DEFAULTS.text.light]] : []),
      ];
  }
  return [];
}
/** adds the two colour slots a byContrast compares, each with its config path */
function comparedIn(v, path, out) {
  if (isByContrast(v))
    out.push(
      [v.role, `${path}.role`],
      [Object.keys(v.against)[0], `${path}.against`],
    );
}
/** adds those of every byContrast in a node's option; a node inside it has its own options read apart */
function compared(x, path, out) {
  if (Array.isArray(x))
    x.forEach((y, i) => {
      compared(y, `${path}[${i}]`, out);
    });
  else if (isTable(x)) {
    comparedIn(x, path, out);
    for (const [y, at] of branchesOf(x, path)) compared(y, at, out);
  } else if (isObject(x) && typeof x.type !== "string")
    for (const [k, y] of Object.entries(x)) compared(y, `${path}.${k}`, out);
}
/**
 * The names a pattern or layout uses, each with its config path: colour slots, shape kinds, patterns it draws with `ref`,
 * patterns its layout nodes place directly, and fonts; `pairs`, the shapes each cutout sized [w, h] can name, null for a
 * window; and `grids`, the fills with a grid. A colour slot also has what null means there, unless null is refused (NULLS),
 * and whether it is the option's default, which the node leaves it to.
 * Constants inside value nodes count; a param's value can't be known until it is drawn.
 */
export function namesIn(
  node,
  path,
  out = {
    colours: [],
    shapes: [],
    refs: [],
    placed: [],
    fonts: [],
    pairs: [],
    grids: [],
  },
) {
  if (!isObject(node)) return out;
  path = nodePath(node, path);
  // a table standing for a layout node: the names of each of its entries and its otherwise
  if (isTable(node)) {
    comparedIn(node, path, out.colours);
    for (const [e, at] of branchesOf(node, path)) namesIn(e, at, out);
    return out;
  }
  for (const [k, x] of Object.entries(node))
    if (!["child", "children", "else"].includes(k))
      compared(x, `${path}.${k}`, out.colours);
  for (const k of COLOUR_OPTIONS[node.type] || [])
    if (node[k] !== undefined)
      for (const c of leaves(node[k]))
        out.colours.push([
          c,
          `${path}.${k}`,
          k === "bar" ? "none" : NULLS[node.type],
        ]);
  for (const [k, slot] of defaultSlots(node))
    if (node[k] === undefined || writtenIn(node[k]).includes(null))
      out.colours.push([slot, `${path}.${k}`, null, true]);
  if (node.type === "shape")
    for (const kind of leaves(node.kind))
      out.shapes.push([kind, `${path}.kind`]);
  if (node.type === "cutout") {
    const shapes = node.shape ? leaves(node.shape) : null;
    if (node.shape !== undefined)
      for (const kind of shapes ?? [node.shape])
        out.shapes.push([kind, `${path}.shape`]);
    if (leaves(node.size).some(Array.isArray))
      out.pairs.push([shapes, `${path}.size`]);
    for (const [run, at] of duotoneRuns(node.duotone, `${path}.duotone`))
      for (const [slot, where] of toneSlots(run))
        out.colours.push([slot, `${at}${where}`]);
  }
  if (node.type === "ref")
    for (const r of refNames(node.name)) out.refs.push([r, `${path}.name`]);
  if (node.type === "perturb") {
    for (const [held, at] of heldNodes(node, path)) namesIn(held, at, out);
    // the only names written in settings are those of shapes and of images, and what a setting takes says which
    if (isObject(node.settings))
      for (const [s, x] of Object.entries(node.settings))
        for (const kind of refNames(x))
          out.shapes.push([kind, `${path}.settings.${s}`, [node.name, s]]);
  }
  for (const [v, at] of placedIn(node))
    for (const p of refNames(v)) out.placed.push([p, `${path}.${at}`]);
  if (node.type === "fill" && node.grid !== undefined)
    out.grids.push([node, `${path}.grid`]);
  if (node.type === "text" && node.font !== undefined)
    for (const f of leaves(node.font)) out.fonts.push([f, `${path}.font`]);
  if (node.type === "border" && node.corner !== undefined)
    for (const corner of writtenIn(node.corner))
      if (isObject(corner)) namesIn(corner, `${path}.corner`, out);
      else if (corner !== "pattern")
        out.colours.push([corner, `${path}.corner`, NULLS.border]);
  for (const k of ["child", "else"])
    if (isObject(node[k])) namesIn(node[k], `${path}.${k}`, out);
  if (Array.isArray(node.children))
    node.children.forEach((c, i) => {
      namesIn(c, `${path}.children[${i}]`, out);
    });
  if (node.type === "split" && Array.isArray(node.parts))
    node.parts.forEach((p, i) => {
      namesIn(p[1], `${path}.parts[${i}][1]`, out);
    });
  return out;
}

/**
 * Why a wrap can't be drawn, or null: another wrap, or a fill with a grid, is reached from it with no lattice's cell between.
 * Its strip has no region of its own for either: a wrap is rolled in a region, and a grid is laid over one.
 * @param {Array<[object, string]>} roots  the layouts and patterns, each with its config path
 * @param {(node: object) => Array<[object, string]>} filled  the patterns a layout node can draw, each with its path
 * @param {(name: string) => [object, string]} named  a pattern a ref names, with its path
 * @param {Record<string, object>} mine  the look's own perturbations
 * @returns {string | null}
 */
export function wrapProblem(roots, filled, named, mine) {
  // `outer`: the path of the wrap in whose strip the node is drawn. A pattern is walked once outside any, and once in one
  const walked = new Set();
  const pattern = ([node, path], outer) => {
    const key = `${outer !== null} ${path}`;
    if (!node || walked.has(key)) return null;
    walked.add(key);
    return walk(node, path, outer);
  };
  const first = (list, look) => {
    for (const x of list) {
      const problem = look(x);
      if (problem) return problem;
    }
    return null;
  };
  function walk(node, path, outer) {
    if (!isObject(node)) return null;
    path = nodePath(node, path);
    if (isTable(node))
      return first(branchesOf(node, path), ([x, at]) => walk(x, at, outer));
    if (node.type === "perturb" && isWrap(node.name, mine)) {
      if (outer !== null)
        return `${path}: a wrap can't be drawn in the strip of another (${outer}); put a repeat between them, whose cells are regions of their own`;
      outer = path;
    }
    if (node.type === "fill" && node.grid !== undefined && outer !== null)
      return `${path}.grid: a wrap (${outer}) can't roll a fill with a grid, which is laid over a region, not a strip; leave the grid out, or draw the fill without the wrap`;
    const inside = node.type === "repeat" ? null : outer;
    const parts = [
      ...["child", "else", "corner"].map((k) => [node[k], `${path}.${k}`]),
      ...(Array.isArray(node.children) ? node.children : []).map((x, i) => [
        x,
        `${path}.children[${i}]`,
      ]),
      ...(node.type === "split" && Array.isArray(node.parts)
        ? node.parts
        : []
      ).map((p, i) => [p[1], `${path}.parts[${i}][1]`]),
    ];
    return (
      first(parts, ([x, at]) => walk(x, at, inside)) ??
      first(
        node.type === "ref"
          ? refNames(node.name).map(named)
          : isLayoutNode(node) && placedOrSlotted(node)
            ? filled(node)
            : [],
        (one) => pattern(one, inside),
      )
    );
  }
  return first(roots, (one) => pattern(one, null));
}
/**
 * Why a thicken can't be made, or null: what is bent as one, a perturb and those nested in it with nothing but a table or a fill
 * between them, holds one thicken, and none with a wrap. The options are wrapProblem's
 * @param {Array<[object, string]>} roots
 * @param {(node: object) => Array<[object, string]>} filled
 * @param {Record<string, object>} mine
 * @returns {string | null}
 */
export function thickenProblem(roots, filled, mine) {
  const walked = new Set();
  // `round`: the perturbs that are bent as one with a node, outermost first, each `[name, path]`
  const walk = (node, path, round) => {
    if (!isObject(node)) return null;
    path = nodePath(node, path);
    const key = [path, ...round.map(([, at]) => at)].join(" ");
    if (walked.has(key)) return null;
    walked.add(key);
    if (isTable(node))
      return first(branchesOf(node, path), ([x, at]) => walk(x, at, round));
    if (node.type === "perturb") {
      const found = problemOf(node.name, path, round, mine);
      if (found) return found;
      const inside = [...round, [node.name, path]];
      return (
        walk(node.child, `${path}.child`, inside) ??
        first(heldNodes(node, path), ([x, at]) => walk(x, at, []))
      );
    }
    if (node.type === "fill" && round.length)
      return first(filled(node), ([x, at]) => walk(x, at, round));
    return first(
      [
        ...["child", "else", "corner"].map((k) => [node[k], `${path}.${k}`]),
        ...(Array.isArray(node.children) ? node.children : []).map((x, i) => [
          x,
          `${path}.children[${i}]`,
        ]),
        ...(node.type === "split" && Array.isArray(node.parts)
          ? node.parts
          : []
        ).map((p, i) => [p[1], `${path}.parts[${i}][1]`]),
      ],
      ([x, at]) => walk(x, at, []),
    );
  };
  return first(roots, ([node, path]) => walk(node, path, []));
}
/** why a perturb can't be bent as one with those `round` it, or null */
function problemOf(name, path, round, mine) {
  const def = perturbationOf(name, mine),
    thick = def !== undefined && isThick(def),
    rolls = isWrap(name, mine);
  for (const [other, at] of round) {
    const second = isThick(perturbationOf(other, mine));
    if (thick && second)
      return `${path}: "${name}" is inside "${other}" (${at}), and each thickens the pattern; perturbs one straight inside another hold one thicken`;
    if ((thick && isWrap(other, mine)) || (rolls && second))
      return `${path}: "${name}" is inside "${other}" (${at}); ${NOT_ROLLED}`;
  }
  return null;
}
/** what `look` first finds a problem with in a list, or null */
const first = (list, look) => {
  for (const x of list) {
    const problem = look(x);
    if (problem) return problem;
  }
  return null;
};
/** whether a layout node draws a pattern of its own: a fill, a border or panels */
const placedOrSlotted = ({ type }) =>
  type === "fill" || type === "border" || type === "panels";

// The counters (see COUNTS) a value can count by in each context: a lattice's cells count by those of their lattice, the
// copies of a symmetry by copy, and so on; checker needs both column and row, which it is made from. depth is counted
// everywhere: outside subdivide and ref recursion it is 0, not nested.
const LATTICE_COUNTERS = {
  row: ["column"],
  square: ["column", "row"],
  rect: ["column", "row"],
  brick: ["column", "row"],
  hex: ["column", "row"],
  tri: ["column", "row", "orientation"],
};
const NEEDS = {
  column: ["column"],
  row: ["row"],
  checker: ["column", "row"],
  copy: ["copy"],
  depth: [],
  orientation: ["orientation"],
  line: ["line"],
};
// a text node's options that count its lines and its copies
const LINE_COUNTERS = { colour: ["line", "copy"], bar: ["line", "copy"] };
const COUNTERS = ["column", "row", "copy", "orientation"];
const both = (a, b) => a.filter((c) => b.includes(c));
// the values an option may take: its constants, or any value at all when a param gives it without `otherwise`
const possible = (v, all) => {
  const given = leaves(v);
  return isValue(v) && !given.length ? all : given;
};
/** the counters a repeat's cells count by: those every lattice and symmetry it may take provides */
function repeatCounters(node) {
  let lattices, copies;
  if (Object.hasOwn(WALLPAPER, node.group ?? "")) {
    lattices = [WALLPAPER[node.group][0]];
    copies = true;
  } else {
    lattices = possible(node.lattice, LATTICES).map(
      (l) => l || DEFAULTS.repeat.lattice,
    );
    copies = possible(node.symmetry ?? DEFAULTS.repeat.symmetry, [
      "none",
    ]).every((s) => {
      const m = /^([cd])(\d+)$/.exec(s);
      return m && (m[1] === "d" || +m[2] > 1);
    });
  }
  let out = COUNTERS;
  for (const l of lattices) out = both(out, LATTICE_COUNTERS[l] || []);
  return copies ? [...out, "copy"] : out;
}

/** a value that counts by a counter `have` doesn't provide, as [config path, its kind, what it counts by] */
function countProblem(v, path, have) {
  if (Array.isArray(v)) {
    for (const [i, x] of v.entries()) {
      const p = countProblem(x, `${path}[${i}]`, have);
      if (p) return p;
    }
    return null;
  }
  if (!isValue(v)) return null;
  if (isTable(v)) {
    for (const [x, at] of branchesOf(v, path)) {
      const p = countProblem(x, at, have);
      if (p) return p;
    }
    return null;
  }
  if (
    (v.value === "cycle" || v.value === "step") &&
    !(NEEDS[v.by] || []).every((c) => have.includes(c))
  )
    return [`${path}.by`, v.value, v.by];
  for (const [k, x] of Object.entries(v)) {
    if (k === "value") continue;
    // once decides its value once per pattern, outside every cell
    const p = countProblem(
      x,
      `${path}.${k}`,
      v.value === "once" && k === "of" ? [] : have,
    );
    if (p) return p;
  }
  return null;
}

/** whether a text node's colour counts its lines or copies */
export const countsLines = (x) => countProblem(x, "", []) !== null;

/**
 * The first value in a look that counts by a counter its context doesn't provide, wherever it is drawn, as [config path,
 * message]; or null. `roots` are the layouts and the patterns drawn directly in slots, as [node, path, 'layout'|'pattern'];
 * a pattern drawn with ref is checked with the counters of each place that draws it, and one a layout node places directly
 * with none, as it starts its own. The values in a perturbation's moves are worked out where it is applied; `mine` are the
 * look's own.
 */
export function counterProblem(roots, library, mine) {
  const done = new Set();
  const report = ([path, kind, by], have, place) => [
    path,
    `${kind} counts by "${by}", which isn't counted ${place ? `where ${place} draws it with ref` : "here"}; the counters ${place ? "there" : "here"} are ${[...have, "depth"].join(", ")}${by === "line" ? `; "line" is counted in a text's colour and bar` : ""}`,
  ];
  const options = (node, path, have, place, own = {}) => {
    for (const [k, x] of Object.entries(node)) {
      if (["type", "child", "children", "else", "parts", "corner"].includes(k))
        continue;
      const settings =
        k === "settings" && isObject(x) ? Object.entries(x) : null;
      for (const [v, at] of settings?.map(([s, v]) => [v, `${k}.${s}`]) ?? [
        [x, k],
      ]) {
        const p = countProblem(v, `${path}.${at}`, own[k] ?? have);
        if (p) return report(p, own[k] ?? have, place);
      }
    }
    if (node.type === "perturb")
      for (const [v, at] of valuesOf(perturbationOf(node.name, mine))) {
        const p = countProblem(v, at, have);
        if (p)
          return [
            p[0],
            `${p[1]} counts by "${p[2]}", which isn't counted where ${path} applies it; the counters there are ${[...have, "depth"].join(", ")}`,
          ];
      }
    return null;
  };
  // what holes hold is drawn in the cells of an `each` the hole is in, whose counters it has
  const held = (node, path, have, place) => {
    if (node.type !== "perturb") return null;
    const uses = knownSettings(perturbationOf(node.name, mine));
    for (const [x, at, s] of heldNodes(node, path)) {
      const { kind, inCells, outside } = own(uses, s);
      if (kind !== "node") continue;
      const q =
        (inCells ? pattern(x, at, LATTICE_COUNTERS.square, null) : null) ??
        (outside ? pattern(x, at, have, place) : null);
      if (q) return q;
    }
    return null;
  };
  // a pattern node drawn where the counters `have` are provided; `place` is the ref that draws it, if any. A region's child
  // may be a layout node, which sees the counters, or a table standing for either
  function pattern(node, path, have, place) {
    if (!isObject(node)) return null;
    if (isLayoutNode(node)) return layout(node, path, have, place);
    path = nodePath(node, path);
    if (isTable(node)) {
      for (const [e, at] of branchesOf(node, path)) {
        const q = pattern(e, at, have, place);
        if (q) return q;
      }
      return null;
    }
    let own = {},
      inner = have;
    if (node.type === "repeat") {
      inner = repeatCounters(node);
      own = { size: ["column"] };
    } else if (node.type === "concentric") {
      inner = ["column", "copy"];
      own = { ratio: inner, step: inner };
    } else if (node.type === "rays") {
      inner = ["column", "copy"];
      own = { colour: inner };
    } else if (node.type === "subdivide") {
      inner = ["column"];
      own = { stop: [], ratio: [] };
    }
    const p =
      options(node, path, have, place, own) ?? held(node, path, have, place);
    if (p) return p;
    if (node.type === "ref")
      for (const name of refNames(node.name)) {
        const target = Object.hasOwn(library, name) ? library[name] : undefined;
        const key = `${name}|${have.join()}`;
        if (target && !done.has(key)) {
          done.add(key);
          const q = pattern(target, `patterns.${name}`, have, path);
          if (q) return q;
        }
      }
    for (const k of ["child", "else"])
      if (node[k] !== undefined) {
        const q = pattern(
          node[k],
          `${path}.${k}`,
          k === "child" ? inner : have,
          place,
        );
        if (q) return q;
      }
    if (Array.isArray(node.children))
      for (const [i, c] of node.children.entries()) {
        const q = pattern(c, `${path}.children[${i}]`, inner, place);
        if (q) return q;
      }
    return null;
  }
  // a layout node: in a layout, every layout value is resolved with no counters; in a pattern's region, with the
  // pattern's (`have`)
  function layout(node, path, have = [], place = null) {
    if (!isObject(node)) return null;
    path = nodePath(node, path);
    if (isTable(node)) {
      for (const [e, at] of branchesOf(node, path)) {
        const q = layout(e, at, have, place);
        if (q) return q;
      }
      return null;
    }
    const p =
      options(
        node,
        path,
        have,
        place,
        node.type === "text" ? LINE_COUNTERS : {},
      ) ?? held(node, path, [], null);
    if (p) return p;
    for (const [v, at] of placedIn(node)) {
      const c = countProblem(v, `${path}.${at}`, have);
      if (c) return report(c, have, place);
      for (const name of refNames(v).map(baseName)) {
        const key = `${name}|`;
        if (!Object.hasOwn(library, name) || done.has(key)) continue;
        done.add(key);
        const q = pattern(library[name], `patterns.${name}`, [], null);
        if (q) return q;
      }
    }
    if (
      isByDesign(node.corner) ||
      (isObject(node.corner) && typeof node.corner.type === "string")
    ) {
      const q = pattern(node.corner, `${path}.corner`, [], null);
      if (q) return q;
    }
    if (isObject(node.child)) {
      const q = layout(node.child, `${path}.child`, have, place);
      if (q) return q;
    }
    for (const [i, c] of (node.children || []).entries()) {
      const q = layout(c, `${path}.children[${i}]`, have, place);
      if (q) return q;
    }
    for (const [i, part] of (node.parts || []).entries()) {
      const q =
        countProblem(part[0], `${path}.parts[${i}][0]`, have) ||
        (part[2]?.min === undefined
          ? null
          : countProblem(part[2].min, `${path}.parts[${i}][2].min`, have)) ||
        layout(part[1], `${path}.parts[${i}][1]`, have, place);
      if (q) return q.length === 3 ? report(q, have, place) : q;
    }
    return null;
  }
  for (const [node, path, kind] of roots) {
    const p =
      kind === "layout" ? layout(node, path) : pattern(node, path, [], null);
    if (p) return p;
  }
  return null;
}
