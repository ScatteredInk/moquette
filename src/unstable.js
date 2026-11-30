// moquette/unstable: lower-level functions the library is built from. They are exported for experiments and tools, and may
// change in any 0.x release, including a patch release.
export { paint, region, fit, WALLPAPER, LATTICES } from './patterns.js';
export { recipe, isOpen } from './recipes.js';
export { checkShape } from './geometry.js';
export { DEFAULT_RULES } from './colour.js';
export { hash, rng, contrast } from './util.js';
