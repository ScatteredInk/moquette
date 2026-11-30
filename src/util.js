// Seeded randomness and colour arithmetic shared by every generator.

/** FNV-1a: a string to a 32-bit seed */
export const hash = (str) => {
  let h = 2166136261;
  // each code point mixed in as up to three 21-bit-safe bytes; characters below U+10000 mix exactly as one code unit did before
  for (const ch of str) {
    const c = ch.codePointAt(0);
    if (c > 0xffff) { h ^= c >>> 16; h = Math.imul(h, 16777619); }
    h ^= c & 0xffff; h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/** mulberry32: a seed to a stream of numbers in [0, 1) */
export const rng = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (hex) => { const v = rgb(hex).map((c) => c / 255).map((c) => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };

/** WCAG contrast ratio between two hex colours */
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

/** squared straight-line distance between two hex colours in RGB: an exact integer, so orderings are the same in every engine */
export const dist = (a, b) => { const x = rgb(a), y = rgb(b); return (x[0] - y[0]) ** 2 + (x[1] - y[1]) ** 2 + (x[2] - y[2]) ** 2; };

/** a property only if the object itself has it, so names like "constructor" or "toString" don't reach the prototype */
export const own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : undefined);

/** a value made safe for an XML attribute in double quotes */
export const attr = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** an object and everything inside it made read-only, for constants shared by every generator */
export const deepFreeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); } return o; };
