export function britishSpelling(x: any): any;
/**
 * Creates a generator from a palette and a selection of motifs, window shapes, patterns and layouts.
 * @param {import('./types.js').GeneratorConfig} config
 * @returns {import('./types.js').Generator}
 * @throws {Error} if the palette has fewer than accents + 3 colours, or the config names an unknown pattern, shape or layout
 */
export function createGenerator(config: import("./types.js").GeneratorConfig): import("./types.js").Generator;
