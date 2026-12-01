// moquette/unstable: lower-level functions the library is built from. They are exported for experiments and tools, and may
// change in any 0.x release, including a patch release.
export { paint, region, fit, WALLPAPER, LATTICES } from "./patterns.js";
export { patternNamed, isOpen } from "./catalogue.js";
export { checkShape } from "./geometry.js";
export { DEFAULT_RULES, contrast } from "./colour.js";
export { hash, rng } from "./random.js";
