/**
 * Read a font file.
 * @param {ArrayBuffer | Uint8Array} bytes  the file's contents
 * @param {{ variation?: Record<string, number> }} [opts]  for a variable font, the instance to draw, by axis tag,
 *   e.g. `{ variation: { wght: 700 } }`; unset axes keep their defaults
 * @returns {import('./types.js').Font}
 * @throws {Error} if the bytes aren't a font opentype.js can read
 */
export function loadFont(bytes: ArrayBuffer | Uint8Array, { variation }?: {
    variation?: Record<string, number>;
}): import("./types.js").Font;
