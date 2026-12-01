// compact JSON: arrays and objects that fit on a line and hold no nested objects stay on one line
const flat = (v) =>
  Array.isArray(v)
    ? `[${v.map(flat).join(", ")}]`
    : v && typeof v === "object"
      ? `{ ${Object.entries(v)
          .map(([k, x]) => `${JSON.stringify(k)}: ${flat(x)}`)
          .join(", ")} }`
      : JSON.stringify(v);
const depth = (v) =>
  v && typeof v === "object"
    ? 1 + Math.max(0, ...Object.values(v).map(depth))
    : 0;
export function compact(v, ind = "") {
  const one = flat(v);
  if (one.length + ind.length <= 110 && depth(v) <= 2) return one;
  if (Array.isArray(v))
    return `[\n${v.map((x) => `${ind}  ${compact(x, `${ind}  `)}`).join(",\n")}\n${ind}]`;
  if (v && typeof v === "object")
    return `{\n${Object.entries(v)
      .map(
        ([k, x]) => `${ind}  ${JSON.stringify(k)}: ${compact(x, `${ind}  `)}`,
      )
      .join(",\n")}\n${ind}}`;
  return one;
}
