/**
 * The PNG file of an SVG string, drawn by resvg (WebAssembly), which is loaded on the first call. The same SVG and options
 * give the same bytes in Node, Bun, Deno and browsers. System fonts are not loaded; the background is transparent.
 * An `<image>` is drawn with its image (PNG, JPEG or GIF): a `data:` URL is decoded, any other href read with
 * `options.images` or its default.
 * @param {string} svg  any SVG, such as `draw`'s `svg`
 * @param {import('./types.js').PngOptions} [opts]
 * @returns {Promise<Uint8Array>}  the PNG file's bytes
 * @throws {Error} (as a rejection) if `svg` isn't an SVG resvg can read, or its shapes reach too far outside the picture
 *   to be drawn whole at the width, or resvg stops at it; if `options` has an unknown key or a `width`
 *   that isn't a whole number above 0; if the WebAssembly file can't be loaded, or isn't given as `wasm` in a browser;
 *   if an image can't be read or decoded (the message names its href)
 */
export function toPng(svg: string, opts?: import("./types.js").PngOptions): Promise<Uint8Array>;
