/**
 * How dark an image is in each cell of a grid laid over it, as numbers to keep beside it in an item's `content`:
 * `{ src, darkness }`. A look's patterns then read them with `darkness`, `engrave` or `lift`, and drawing needs neither the
 * image nor a wait. Transparent parts count as white. The same bytes give the same numbers in Node, Bun, Deno and browsers.
 * The rasteriser (resvg, WebAssembly) is loaded on the first call, as toPng loads it.
 * @param {Uint8Array} image  the bytes of a PNG, JPEG or GIF
 * @param {import('./types.js').DarknessOptions} [opts]
 * @returns {Promise<import('./types.js').ImageDarkness>}
 * @throws {Error} (as a rejection) if `image` isn't the bytes of a PNG, JPEG or GIF whose size can be read, is a JPEG with an
 *   EXIF orientation other than 1, has more than 74 million pixels, can't be decoded or is wholly transparent; if `options` has an unknown key or
 *   an `across` that isn't a whole number from 8 to 128; or if the WebAssembly file can't be loaded, or isn't given as
 *   `wasm` in a browser
 */
export function toDarkness(image: Uint8Array, opts?: import("./types.js").DarknessOptions): Promise<import("./types.js").ImageDarkness>;
