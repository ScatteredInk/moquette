/**
 * Read a font file.
 * @param {ArrayBuffer | Uint8Array} bytes  the file's contents
 * @returns {import('./types.js').Font}
 * @throws {Error} if the bytes aren't a font opentype.js can read
 */
export function loadFont(bytes: ArrayBuffer | Uint8Array): import("./types.js").Font;
