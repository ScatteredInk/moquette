// Seeded randomness: string hashing, a seeded number stream, and a shuffle that orders alike in every JavaScript engine.

/** FNV-1a: a string to a 32-bit seed */
export const hash = (str) => {
  let h = 2166136261;
  // each code point mixed in as up to three 21-bit-safe bytes; characters below U+10000 mix exactly as one code unit did before
  for (const ch of str) {
    const c = ch.codePointAt(0);
    if (c > 0xffff) {
      h ^= c >>> 16;
      h = Math.imul(h, 16777619);
    }
    h ^= c & 0xffff;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/** mulberry32: a seed to a stream of numbers in [0, 1) */
export const rng = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** a shuffled copy of an array, by Fisher-Yates with numbers from R (a random comparator in sort() orders differently in different JavaScript engines) */
export const shuffle = (a, R) => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(R() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
