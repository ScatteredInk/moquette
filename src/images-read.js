// Which of an item's images a perturb reads as a relief: found from its settings and its perturbation's moves, without
// drawing. A move whose amount is 0 by the item's params is left out when it is drawn, and so reads no image.

import {
  ARITHMETIC,
  isRelief,
  MOVES,
  perturbationOf,
} from "./perturbations.js";
import { own } from "./util.js";
import { isValue, resolve } from "./values.js";

const isNumber = (x) => typeof x === "number" && Number.isFinite(x);
const isObject = (x) =>
  x !== null && typeof x === "object" && !Array.isArray(x);
/** how many moves and amounts are read of one perturb: one whose definitions use each other so often passes the limit on work */
const MOST_READ = 20_000;
/** the values an item's params decide; any other may differ from cell to cell or is drawn at random */
const DECIDED = ["param", "lookup"];
const isDecided = (v) =>
  Array.isArray(v)
    ? v.every(isDecided)
    : !isObject(v) ||
      ((!isValue(v) || DECIDED.includes(v.value)) &&
        Object.values(v).every(isDecided));

/** what a value written where a perturbation is applied is, or undefined when the params don't decide it */
const decided = (v, params) => {
  if (!isValue(v)) return v;
  if (!params || !isDecided(v)) return undefined;
  try {
    return resolve(v, { seed: "", key: "", pkey: "", idx: {}, params }, "");
  } catch {
    return undefined;
  }
};

/**
 * The images a perturb reads, each `{ image, optional }`, one entry for every relief that reads one.
 * @param {{ name: string, settings?: object }} node
 * @param {Record<string, object> | undefined} mine  the look's own perturbations
 * @param {object | null} params  the item's, or null for every image it could read
 */
export function imagesRead({ name, settings = {} }, mine, params) {
  const found = [];
  let left = MOST_READ;
  /** the one number an amount is, or undefined; `given(name)` is what a setting is, and what its strings name */
  const constant = (x, given) => {
    if (--left < 0) return undefined;
    if (typeof x === "string") {
      const it = given?.(x);
      return it && constant(it.value, it.given);
    }
    if (!isRelief(x)) {
      const n = decided(x, params);
      return isNumber(n) ? n : undefined;
    }
    if (!ARITHMETIC.includes(x.relief)) return undefined;
    const of = x.of.map((y) => constant(y, given));
    if (
      (x.relief === "multiply" && of.includes(0)) ||
      (x.relief === "divide" && of[0] === 0)
    )
      return 0;
    return undefined;
  };
  const plain = (x, given) => {
    if (typeof x !== "string" || !given) return decided(x, params);
    const it = given(x);
    return it && plain(it.value, it.given);
  };
  /** the images an amount reads, unless it is a number whatever the image */
  const amount = (x, given) => {
    if (left < 0) return;
    if (typeof x === "string") {
      const it = given?.(x);
      if (it) amount(it.value, it.given);
      return;
    }
    if (!isRelief(x) || constant(x, given) !== undefined) return;
    if (x.relief === "darkness")
      found.push({
        image: plain(x.image, given),
        optional: plain(x.optional, given) === true,
      });
    else if (Array.isArray(x.of)) for (const y of x.of) amount(y, given);
    else amount(x.of, given);
  };
  const moves = (list, given) => {
    for (const move of list) {
      if (--left < 0) return;
      if (move.move === "use") {
        const def = perturbationOf(move.name, mine);
        moves(def.moves, settingOf(def, move.settings, given));
      } else if (move.move === "each") moves(move.moves, given);
      else if (constant(move.by, given) !== 0)
        for (const [option, { kind }] of Object.entries(MOVES[move.move]))
          if (kind === "varies") amount(move[option], given);
    }
  };
  const settingOf =
    (def, values = {}, given) =>
    (s) => {
      const value = own(values, s);
      return value === undefined
        ? { value: own(def.settings ?? {}, s), given: undefined }
        : { value, given };
    };
  const def = perturbationOf(name, mine);
  // what isn't a perturbation is refused where the look is checked
  if (def) moves(def.moves, settingOf(def, settings, undefined));
  return found.filter(({ image }) => typeof image === "string");
}
