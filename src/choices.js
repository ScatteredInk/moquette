// What a look's layouts, patterns and built shapes read of a design: its named choices, each with the values it can take,
// through byChoice tables, and its colours, through byContrast. A look is drawn for one design with each of these replaced
// by its entry (forDesign), as a variant's look has every byVariant replaced, so nothing that draws meets one.

import { isBuilt } from "./shapes.js";
import { isByChoice, isByContrast, chosenKeys, markChosen } from "./values.js";
import { own } from "./util.js";

const isObject = (x) =>
  x !== null && typeof x === "object" && !Array.isArray(x);

/** a choice's values, in the words of errors: `its values are now, apart` */
export const valuesAre = (values) => `its values are ${values.join(", ")}`;

/**
 * Checks a look's `choices`: each name one `checkName` takes, each a list of different values, at least one.
 * @returns {Record<string, string[]>} a copy; empty in a look without choices
 */
export function checkChoices(choices, checkName) {
  if (choices === undefined) return {};
  if (!isObject(choices))
    throw new Error("choices must be an object: { choice: [value, …] }");
  for (const [name, values] of Object.entries(choices)) {
    checkName(name, "choices");
    if (
      !Array.isArray(values) ||
      !values.length ||
      !values.every((v) => typeof v === "string" && v)
    )
      throw new Error(
        `choices.${name} must be a list of its values, each a name, at least one; a byChoice table turns them into numbers or nodes`,
      );
    const twice = values.find((v, i) => values.indexOf(v) !== i);
    if (twice !== undefined)
      throw new Error(`choices.${name} lists "${twice}" twice`);
    // a value is a key of byChoice's tables, which can't have these
    for (const v of ["type", "value"])
      if (values.includes(v))
        throw new Error(
          `choices.${name}: a value can't be named "${v}", which marks a node`,
        );
  }
  return Object.fromEntries(
    Object.entries(choices).map(([name, values]) => [name, [...values]]),
  );
}

// part of a look, each byChoice in it checked against the look's choices, and one without a table given the table of its
// values, each itself. One whose form is wrong is left for checkConfig to refuse. Without a palette, a byContrast is refused
function withTables(x, path, choices, coloured) {
  if (Array.isArray(x))
    return x.map((y, i) => withTables(y, `${path}[${i}]`, choices, coloured));
  if (!isObject(x)) return x;
  if (isByContrast(x) && !coloured)
    throw new Error(
      `${path}: byContrast reads a design's colours, and the look has no palette`,
    );
  if (isByChoice(x) && typeof x.name === "string" && x.name) {
    const values = own(choices, x.name),
      names = Object.keys(choices);
    if (!values)
      throw new Error(
        `${path}: byChoice reads the choice "${x.name}", which the look doesn't have; ${names.length ? `its choices are ${names.join(", ")}` : "it has no choices"}`,
      );
    if (x.values === undefined) {
      if (x.otherwise !== undefined)
        throw new Error(
          `${path}: a byChoice without values gives the choice's value itself, so it takes no otherwise`,
        );
      return { ...x, values: Object.fromEntries(values.map((v) => [v, v])) };
    }
    if (isObject(x.values)) {
      for (const k of Object.keys(x.values))
        if (!values.includes(k))
          throw new Error(
            `${path}.values: "${k}" is not one of the values of the choice "${x.name}"; ${valuesAre(values)}`,
          );
      const none = values.filter((v) => !Object.hasOwn(x.values, v));
      if (none.length && x.otherwise === undefined)
        throw new Error(
          `${path}.values has no entry for ${none.map((v) => JSON.stringify(v)).join(", ")}; a byChoice without otherwise needs one for every value of the choice "${x.name}"`,
        );
    }
  }
  return Object.fromEntries(
    Object.entries(x).map(([k, y]) => [
      k,
      withTables(y, `${path}.${k}`, choices, coloured),
    ]),
  );
}

/** a look with every byChoice in its layouts, its own patterns and its built shapes checked and given its table */
export function withChoiceTables(look, choices) {
  const each = (all, name, f) =>
    isObject(all)
      ? Object.fromEntries(
          Object.entries(all).map(([k, x]) => [k, f(x, `${name}.${k}`)]),
        )
      : all;
  const table = (x, path) => withTables(x, path, choices, look.palette != null);
  return {
    ...look,
    layouts: each(look.layouts, "layouts", table),
    // { pattern, choice } holds a pattern, named in errors as the pattern itself is
    patterns: each(look.patterns, "patterns", (x, path) =>
      isObject(x) && x.type === undefined && x.pattern !== undefined
        ? { ...x, pattern: table(x.pattern, path) }
        : table(x, path),
    ),
    // a shape written as path commands can't hold one, and is checked as it is
    userShapes: each(look.userShapes, "userShapes", (x, path) =>
      isBuilt(x) ? table(x, path) : x,
    ),
  };
}

/** what a byContrast asks of a design's colours, as a key no named choice can have */
const contrastKey = ({ role, against }) =>
  JSON.stringify([role, ...Object.entries(against)[0]]);
/** every byContrast in part of a look, by contrastKey: those that ask the same are answered as one */
export function contrastsIn(x, out = new Map()) {
  if (x === null || typeof x !== "object") return out;
  if (isByContrast(x)) out.set(contrastKey(x), x);
  for (const y of Object.values(x)) contrastsIn(y, out);
  return out;
}

/**
 * Part of a look with each byChoice replaced by its entry for the value `given` holds for its choice, or its `otherwise`, and
 * each byContrast by its `then` or `otherwise`, whichever `given` holds for its contrastKey. One `given` has nothing for is
 * kept, for a draft. What holds neither is returned as it is, not copied
 */
export function forDesign(x, given, keys = []) {
  if (Array.isArray(x)) {
    const out = x.map((y) => forDesign(y, given));
    return out.some((y, i) => y !== x[i]) ? out : x;
  }
  if (!isObject(x)) return x;
  // in a look made for one variant, this may itself be what a byVariant chose
  const at = [...keys, ...chosenKeys(x)];
  const entry = isByContrast(x) ? own(given, contrastKey(x)) : undefined;
  if (entry !== undefined) return forDesign(x[entry], given, [...at, entry]);
  const value = isByChoice(x) ? own(given, x.name) : undefined;
  if (value !== undefined)
    return Object.hasOwn(x.values, value)
      ? forDesign(x.values[value], given, [...at, "values", value])
      : forDesign(x.otherwise, given, [...at, "otherwise"]);
  const entries = Object.entries(x).map(([k, y]) => [k, forDesign(y, given)]);
  if (!keys.length && entries.every(([k, y]) => y === x[k])) return x;
  const out = Object.fromEntries(entries);
  if (at.length) markChosen(out, at);
  return out;
}
