// Small object and string helpers shared by the modules.

/** a property only if the object itself has it, so names like "constructor" or "toString" don't reach the prototype */
export const own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : undefined);

const shown = (n) => (typeof n === "bigint" ? `${n}n` : String(n));
const BARE = ["number", "bigint", "symbol"];
/** a value as errors show it: as JSON, cut short when it is long */
export const brief = (x) => {
  // what JSON has no form for is shown as it is: NaN, the infinities, numbers with an n and symbols
  const text = BARE.includes(typeof x)
    ? shown(x)
    : (JSON.stringify(x, (_, y) =>
        typeof y === "bigint" ||
        typeof y === "symbol" ||
        (typeof y === "number" && !Number.isFinite(y))
          ? shown(y)
          : y,
      ) ?? String(x));
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
};

/** a value made safe for an XML attribute in double quotes */
export const attr = (v) =>
  String(v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");

/** an object and everything inside it made read-only, for constants shared by every generator */
export const deepFreeze = (o) => {
  if (o && typeof o === "object" && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
};

/** the options object of the call `who`, checked: an object whose keys are all among `keys`; the error names a key that isn't */
export const optionsOf = (opts, keys, who) => {
  if (opts === null || typeof opts !== "object" || Array.isArray(opts))
    throw new Error(
      `${who}${who.endsWith("s") ? "'" : "'s"} options must be an object: { ${keys.join(", ")} }`,
    );
  for (const k of Object.keys(opts))
    if (!keys.includes(k))
      throw new Error(
        `${who} has no option "${k}"; its options are ${keys.join(", ")}`,
      );
  return opts;
};
