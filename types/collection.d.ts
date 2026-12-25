/**
 * Checks a collection's shape: a list of items, each `{ id, variant, text, content, params, sizes, data, design }` with a unique,
 * non-empty string `id`. An optional field given as `null` counts as absent. Doesn't check designs against a look (a
 * generator's `check` does). Changes nothing.
 * @param {import('./types.js').Collection} collection
 * @returns {import('./types.js').Collection} the collection
 * @throws {Error} naming the item (by id, or by its place from 0): an item that isn't an object, an unknown key (including
 *   `pinned` and `seed`), a missing, repeated or empty id, a field of the wrong type (`variant`, `text`, `content`, `params`, `sizes`,
 *   `design`), an image named by a path with a `..` segment or a backslash, or an image `{ src, show, darkness }` with
 *   another key, a malformed `show` or `darkness`, a `darkness` whose `src` is `""`, or a `show` whose `src` is `""` or isn't a path beside the collection or a `data:` URL
 */
export function checkCollection(collection: import("./types.js").Collection): import("./types.js").Collection;
/**
 * Reads a collection from JSON text, and checks it as checkCollection does.
 * @param {string} text
 * @returns {import('./types.js').Collection}
 * @throws {Error} if the text isn't JSON, or isn't a collection
 */
export function parseCollection(text: string): import("./types.js").Collection;
/**
 * Writes a collection as JSON text: one item per line, its keys in the order id, variant, text, content, params, sizes, data, design,
 * so a new or changed design is a one-line change, and an image's in the order src, show, darkness; a field given as `null` is left out. parseCollection reads it back as
 * it was.
 * @param {import('./types.js').Collection} collection
 * @returns {string} the JSON, ending with a newline
 * @throws {Error} if it isn't a collection, as checkCollection
 */
export function formatCollection(collection: import("./types.js").Collection): string;
