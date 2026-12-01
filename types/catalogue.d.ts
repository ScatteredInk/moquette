/**
 * Look a pattern up by the name a design stores: "dots", or "tiles(triangle)" for an open pattern.
 * patterns: the generator's patterns by name (built-in plus its own); motifs: shape names allowed to fill the motif (optional).
 */
export function patternNamed(name: any, patterns: Readonly<Record<string, import("./types.js").PatternNode>> | undefined, motifs: any): any;
/**
 * The built-in patterns, by name. Read-only.
 * @type {Readonly<Record<string, import('./types.js').PatternNode>>}
 */
export const PATTERNS: Readonly<Record<string, import("./types.js").PatternNode>>;
export function isOpen(name: any, patterns?: Readonly<Record<string, import("./types.js").PatternNode>>): boolean;
