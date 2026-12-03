// A collection: a series as data, a list of items in the series' order. The order is the list's; nothing else stores it.
// An item is { id, text, content, params, sizes, data, design }; it has a design once composed.

// the keys an item may have, in the order formatCollection writes them: the design last
const ITEM_KEYS = [
  "id",
  "text",
  "content",
  "params",
  "sizes",
  "data",
  "design",
];
const isObject = (x) =>
  x !== null && typeof x === "object" && !Array.isArray(x);
const isId = (x) => typeof x === "string" && x !== "";

/** An item in messages: by its id, or by its place (from 0) when it has no usable id; without a place, "the item". */
export const itemName = (item, n) =>
  isObject(item) && isId(item.id)
    ? `item ${JSON.stringify(item.id)}`
    : n === undefined
      ? "the item"
      : `the item at place ${n}`;

/**
 * Internal: one item's shape, as compose checks it; `n` is its place, for messages (without one, it is "the item"). An
 * optional field given as null counts as absent. With `values`, the values of the fields compose doesn't read (text,
 * content, params, sizes) are checked too, as checkCollection checks them.
 * @param {unknown} item
 * @param {number} [n]
 * @param {boolean} [values]
 */
export function checkItem(item, n, values) {
  if (!isObject(item))
    throw new Error(
      `${n === undefined ? "the item" : `the item at place ${n}`} is ${JSON.stringify(item) ?? String(item)}, not an object; an item is { ${ITEM_KEYS.join(", ")} }`,
    );
  const name = itemName(item, n);
  for (const k of Object.keys(item)) {
    if (ITEM_KEYS.includes(k)) continue;
    if (k === "pinned")
      throw new Error(
        `${name} has "pinned"; an item has a whole design or none: store it as "design", and fix fields with options when choosing one`,
      );
    if (k === "seed")
      throw new Error(`${name} has "seed"; an item is named by "id"`);
    throw new Error(`${name} has "${k}"; an item has ${ITEM_KEYS.join(", ")}`);
  }
  if (item.id == null)
    throw new Error(`${name} has no id; an id is a non-empty string`);
  if (!isId(item.id))
    throw new Error(
      `${name} has id ${JSON.stringify(item.id) ?? String(item.id)}; an id is a non-empty string`,
    );
  if (item.design != null && !isObject(item.design))
    throw new Error(
      `${name}: design must be an object, as compose gives; leave it out for an item without a design`,
    );
  if (!values) return;
  for (const [k, what] of [
    ["text", "field: text"],
    ["content", "pattern slot: image URL"],
  ]) {
    if (item[k] == null) continue;
    if (!isObject(item[k]))
      throw new Error(`${name}: ${k} must be an object of ${what}`);
    for (const [field, v] of Object.entries(item[k]))
      if (typeof v !== "string")
        throw new Error(`${name}: ${k}.${field} must be a string`);
  }
  if (item.params != null && !isObject(item.params))
    throw new Error(`${name}: params must be an object of name: value`);
  if (item.sizes != null) {
    if (!isObject(item.sizes))
      throw new Error(
        `${name}: sizes must be an object of layout: [width, height]`,
      );
    for (const [layout, s] of Object.entries(item.sizes))
      if (
        !Array.isArray(s) ||
        s.length !== 2 ||
        !s.every((x) => typeof x === "number" && x > 0 && Number.isFinite(x))
      )
        throw new Error(
          `${name}: sizes.${layout} must be [width, height], numbers above 0`,
        );
  }
}

/**
 * Checks a collection as compose reads it: a list of items, each an object with no unknown keys, a unique, non-empty string
 * `id` and, if any, an object as its design. Internal; checkCollection also checks the other fields' values.
 * @param {unknown} collection
 * @param {boolean} [values]  also check the values of text, content, params and sizes
 * @returns {import('./types.js').Collection}
 */
export function checkItems(collection, values = false) {
  if (!Array.isArray(collection))
    throw new Error(
      `a collection must be a list of items in the series' order; got ${collection === null ? "null" : typeof collection}`,
    );
  const places = new Map();
  // an index loop, not forEach, so that a hole in the list is refused as an item that isn't an object
  for (let n = 0; n < collection.length; n++) {
    const item = collection[n];
    checkItem(item, n, values);
    if (places.has(item.id))
      throw new Error(
        `item ${JSON.stringify(item.id)} appears twice, at places ${places.get(item.id)} and ${n}; each item's id must differ`,
      );
    places.set(item.id, n);
  }
  return collection;
}

/**
 * Checks a collection's shape: a list of items, each `{ id, text, content, params, sizes, data, design }` with a unique,
 * non-empty string `id`. An optional field given as `null` counts as absent. Doesn't check designs against a look (a
 * generator's `check` does). Changes nothing.
 * @param {import('./types.js').Collection} collection
 * @returns {import('./types.js').Collection} the collection
 * @throws {Error} naming the item (by id, or by its place from 0): an item that isn't an object, an unknown key (including
 *   `pinned` and `seed`), a missing, repeated or empty id, or a field of the wrong type (`text`, `content`, `params`, `sizes`,
 *   `design`)
 */
export function checkCollection(collection) {
  return checkItems(collection, true);
}

/**
 * Reads a collection from JSON text, and checks it as checkCollection does.
 * @param {string} text
 * @returns {import('./types.js').Collection}
 * @throws {Error} if the text isn't JSON, or isn't a collection
 */
export function parseCollection(text) {
  if (typeof text !== "string")
    throw new Error("parseCollection takes JSON text");
  let value;
  try {
    value = JSON.parse(text);
  } catch (e) {
    throw new Error(`the collection isn't valid JSON: ${e.message}`);
  }
  return checkCollection(value);
}

/**
 * Writes a collection as JSON text: one item per line, its keys in the order id, text, content, params, sizes, data, design,
 * so a new or changed design is a one-line change; a field given as `null` is left out. parseCollection reads it back as
 * it was.
 * @param {import('./types.js').Collection} collection
 * @returns {string} the JSON, ending with a newline
 * @throws {Error} if it isn't a collection, as checkCollection
 */
export function formatCollection(collection) {
  checkCollection(collection);
  if (!collection.length) return "[]\n";
  const line = (item) =>
    JSON.stringify(
      Object.fromEntries(
        ITEM_KEYS.filter((k) => item[k] != null).map((k) => [k, item[k]]),
      ),
    );
  return `[\n${collection.map((item) => `  ${line(item)}`).join(",\n")}\n]\n`;
}
