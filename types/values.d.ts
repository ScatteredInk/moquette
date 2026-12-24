/**
 * Values in turn by column: the first value for the first column, the second for the next, starting again after the
 * last. A single line of things (a fan's rays, a band's stripes, a subdivision's blocks) is one row, each item its own
 * column. In JSON, `{ value: 'cycle', by: 'column', values }`.
 * @param {...any} values
 * @returns {import('./types.js').ValueNode}
 */
export function cycle(...values: any[]): import("./types.js").ValueNode;
/**
 * Values in turn by another count: 'column' (in a single line of things, each ray, stripe or block in turn), 'row' a grid's row, 'checker' column plus row (alternating like a checkerboard), 'copy' each copy (a ring of
 * concentric, a copy of a symmetry), 'depth' the level of subdivide or ref recursion, 'orientation' whether a triangle in a
 * triangle grid points up (0) or down (1). In a text node's `colour` and `bar`, 'line' counts its lines, and 'copy' the copies
 * of a text that fills its region.
 * @param {'column'|'row'|'checker'|'copy'|'depth'|'orientation'|'line'} by
 * @param {...any} values
 * @returns {import('./types.js').ValueNode}
 */
export function cycleBy(by: "column" | "row" | "checker" | "copy" | "depth" | "orientation" | "line", ...values: any[]): import("./types.js").ValueNode;
/**
 * A seeded random choice per cell.
 * @param {...any} values
 * @returns {import('./types.js').ValueNode}
 */
export function pick(...values: any[]): import("./types.js").ValueNode;
/**
 * A seeded random number in [min, max) per cell.
 * @param {number} min
 * @param {number} max
 * @returns {import('./types.js').ValueNode}
 */
export function range(min: number, max: number): import("./types.js").ValueNode;
/**
 * Progression: from + increment × the count named by `by` (see cycleBy; default 'column').
 * @param {number | import('./types.js').ValueNode} from
 * @param {number} increment
 * @param {'column'|'row'|'checker'|'copy'|'depth'|'orientation'|'line'} [by]
 * @returns {import('./types.js').ValueNode}
 */
export function step(from: number | import("./types.js").ValueNode, increment: number, by?: "column" | "row" | "checker" | "copy" | "depth" | "orientation" | "line"): import("./types.js").ValueNode;
/**
 * True with the given probability, per cell.
 * @param {number} probability
 * @returns {import('./types.js').ValueNode}
 */
export function chance(probability: number): import("./types.js").ValueNode;
/**
 * Decided once per pattern rather than per cell; a key shares the decision between nodes.
 * @param {any} value
 * @param {string} [key]
 * @returns {import('./types.js').ValueNode}
 */
export function once(value: any, key?: string): import("./types.js").ValueNode;
/**
 * A random value drawn once per lattice cell and key: every node in the same cell that uses the same key gets the same value
 * (e.g. one corner shared by two ring systems). Outside any lattice, once per pattern.
 * @param {any} value  a value node or plain value
 * @param {string} key
 * @returns {import('./types.js').ValueNode}
 */
export function shared(value: any, key: string): import("./types.js").ValueNode;
/**
 * A number divided by how many copies a built shape's part has, for a width that shrinks as the copies grow: `among(5)` is 1
 * with five copies and 1.25 with four. Only the `size` and `rotate` of a part with `copies` can hold it. In JSON,
 * `{ value: 'among', of }`.
 * @param {number | import('./types.js').ValueNode} value  a number, or a value that gives one
 * @returns {import('./types.js').ValueNode}
 */
export function among(value: number | import("./types.js").ValueNode): import("./types.js").ValueNode;
/**
 * A value the caller supplies at draw time (DrawOptions.params), or `otherwise` (itself a value) when it doesn't.
 * @param {string} name
 * @param {any} [otherwise]
 * @returns {import('./types.js').ValueNode}
 */
export function param(name: string, otherwise?: any): import("./types.js").ValueNode;
/**
 * The entry of a table chosen by one of the item's params: the entry of `values` whose key is the param's value as text
 * (`12` matches `"12"`, `true` matches `"true"`), else `otherwise`. The param is read as `param` reads it, and is required
 * unless `otherwise` is given. An entry, or `otherwise`, may be a value node, resolved in its place, or another lookup.
 * Where a node takes a child (a box's or a cutout's child, a split part's child, an entry of `over`; in a pattern, any child
 * and an entry of `layers`), a lookup may stand for it, its entries and `otherwise` being nodes. In JSON,
 * `{ value: 'lookup', name, values, otherwise }`.
 * @param {string} name
 * @param {Record<string, any>} values  key → entry; a key can't be `type` or `value`
 * @param {any} [otherwise]
 * @returns {import('./types.js').ValueNode}
 */
export function lookup(name: string, values: Record<string, any>, otherwise?: any): import("./types.js").ValueNode;
/**
 * The entry of a table for the item's variant, else `otherwise`. It is resolved from the variant alone, so only that entry
 * is reached. `values` needs an entry for every variant of the look unless `otherwise` is given, and has no other key. It can
 * be used wherever `lookup` can, its entries and `otherwise` being what a lookup's can be. In JSON,
 * `{ value: 'byVariant', values, otherwise }`.
 * @param {Record<string, any>} values  variant → entry
 * @param {any} [otherwise]
 * @returns {import('./types.js').ValueNode}
 */
export function byVariant(values: Record<string, any>, otherwise?: any): import("./types.js").ValueNode;
/**
 * The entry of a table for the value the design holds for one of the look's named choices, else `otherwise`; or, without a
 * table, the value itself, which can name a shape, a pattern or a colour slot. It is resolved from the design alone, so only
 * that entry is reached. `values` needs an entry for every value of the choice unless `otherwise` is given, and has no other
 * key. It can be used wherever `lookup` can, its entries and `otherwise` being what a lookup's can be. In JSON,
 * `{ value: 'byChoice', name, values, otherwise }`.
 * @param {string} name  one of the look's `choices`
 * @param {Record<string, any>} [values]  the choice's value → entry
 * @param {any} [otherwise]
 * @returns {import('./types.js').ValueNode}
 */
export function byChoice(name: string, values?: Record<string, any>, otherwise?: any): import("./types.js").ValueNode;
/**
 * One of two entries, chosen by how far one of the design's colours stands off another: `then` when the colour of `role`
 * has at least the WCAG contrast given with that of another role, else `otherwise`. It is resolved from the design's
 * colours alone, so only that entry is reached. It can be used wherever `lookup` can, `then` and `otherwise` being what a
 * lookup's entries can be. In JSON, `{ value: 'byContrast', role, against, then, otherwise }`.
 * @param {string} role  a colour slot
 * @param {Record<string, number>} against  the other colour slot, and the contrast from 1 to 21, such as `{ ink: 9 }`
 * @param {any} then
 * @param {any} otherwise
 * @returns {import('./types.js').ValueNode}
 */
export function byContrast(role: string, against: Record<string, number>, then: any, otherwise: any): import("./types.js").ValueNode;
