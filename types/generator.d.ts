/**
 * Creates a generator from a look: a palette, fonts, the motifs, window shapes, patterns and layouts to use, and the size of each layout.
 * Without a palette, only what geometry needs is checked (layouts, fonts, shapes and sizes); colour slots, `patterns` and
 * `slots` are kept but neither checked nor read, designs hold only layout choices, and the calls that need colours throw.
 * @param {import('./types.js').GeneratorConfig} look
 * @returns {import('./types.js').Generator}
 * @throws {Error} if the palette has fewer than accents + 3 colours, or the look names an unknown pattern, shape, colour slot or layout
 */
export function createGenerator(look: import("./types.js").GeneratorConfig): import("./types.js").Generator;
