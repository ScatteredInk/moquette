/**
 * Draw an SVG to PNG bytes with resvg, compiled to WebAssembly. The same SVG and options give the same bytes in Node, Bun,
 * Deno and a browser. System fonts are not loaded (moquette draws text as outlines) and the background stays
 * transparent. The rasteriser is loaded on the first call and shared by later ones; importing moquette loads none of it.
 *
 * Each `<image>` is drawn with its image, read before drawing: a `data:` URL directly, any other href through
 * `options.images`. resvg reads PNG, JPEG and GIF.
 * @param {string} svg  any SVG, such as `draw`'s `svg`
 * @param {import('./types.js').PngOptions} [opts]
 * @returns {Promise<Uint8Array>}  the PNG file's bytes
 * @throws {Error} (as a rejection) if `svg` isn't a string resvg can read, if `options` has a key toPng doesn't have
 *   (the message names it) or a `width` that isn't a whole number above 0, if the WebAssembly file can't be loaded or,
 *   in a browser, isn't given as `wasm`, or if an image can't be read; the message names the image's href
 */
export function toPng(svg: string, opts?: import("./types.js").PngOptions): Promise<Uint8Array>;
