// A look's own perturbations, read from its `perturbations`: each is copied, so that a later change to the look doesn't reach
// the generator, and checked with those it uses.

import { PERTURBATIONS, settingsOf } from "./perturbations.js";

/**
 * how deep the lists and objects of a definition may lie in each other: one move of the library's is ten. What works out an
 * amount goes as deep, at every point
 */
const MAX_NESTED = 64;
/** how many lists and objects a definition may hold: one used twice counts twice */
const MAX_PARTS = 10000;

/** a copy of a definition, or of part of it; `round` are the lists and objects it lies in, and `made` how many are copied */
function copyOf(x, path, round = [], made = { n: 0 }) {
  if (x === null || typeof x !== "object") return x;
  if (round.includes(x)) throw new Error(`${path}: holds itself`);
  if (round.length >= MAX_NESTED)
    throw new Error(
      `${path}: is nested more than ${MAX_NESTED} deep; make it of others, with use`,
    );
  if (++made.n > MAX_PARTS)
    throw new Error(
      `${path}: holds more than ${MAX_PARTS} lists and objects; make it of others, with use`,
    );
  const inside = [...round, x],
    copy = (y) => copyOf(y, path, inside, made);
  return Array.isArray(x)
    ? Array.from(x, copy)
    : Object.fromEntries(Object.entries(x).map(([k, y]) => [k, copy(y)]));
}

/**
 * A look's own perturbations by name, each checked.
 * @param {unknown} given  the look's `perturbations`
 * @param {(name: string, what: string) => void} checkName  refuses what can't be a name
 * @param {(value: object, path: string, cells: string | null) => void} checkForm  checks the form of a value in a definition
 */
export function ownPerturbations(given, checkName, checkForm) {
  if (given === undefined) return {};
  if (given === null || typeof given !== "object" || Array.isArray(given))
    throw new Error(
      "perturbations must be an object of name: { settings, moves }",
    );
  for (const name of Object.keys(given)) {
    if (Object.hasOwn(PERTURBATIONS, name))
      throw new Error(
        `perturbations: "${name}" is in moquette's library; give yours another name`,
      );
    checkName(name, "perturbations");
  }
  const mine = Object.fromEntries(
    Object.entries(given).map(([name, def]) => [
      name,
      copyOf(def, `perturbations.${name}`),
    ]),
  );
  for (const [name, def] of Object.entries(mine))
    settingsOf(def, `perturbations.${name}`, checkForm, mine, name);
  return mine;
}
