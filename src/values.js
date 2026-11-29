// Values: anything a pattern or layout option takes can be a constant or one of these.
// Randomness is keyed by where a value is used (seed | path | option name), never by the order things are drawn,
// so adding a node to a pattern never changes the numbers another node gets.

import { hash, rng } from './util.js';

/**
 * Values in turn by the cell's position along the repetition (i).
 * @param {...any} values
 * @returns {import('./types.js').ValueNode}
 */
export const cycle = (...values) => ({ $: 'cycle', by: 'i', values });
/**
 * Values in turn by another index: 'i' column (inside subdivide, the block number), 'j' row, 'k' copy number, 'd' recursion depth, 'p' triangle parity, 'i+j' checkerboard parity.
 * @param {'i'|'j'|'k'|'d'|'p'|'i+j'} by
 * @param {...any} values
 * @returns {import('./types.js').ValueNode}
 */
export const cycleBy = (by, ...values) => ({ $: 'cycle', by, values });
/**
 * A seeded random choice per cell.
 * @param {...any} values
 * @returns {import('./types.js').ValueNode}
 */
export const pick = (...values) => ({ $: 'pick', values });
/**
 * A seeded random number in [lo, hi) per cell.
 * @param {number} lo
 * @param {number} hi
 * @returns {import('./types.js').ValueNode}
 */
export const range = (lo, hi) => ({ $: 'range', lo, hi });
/**
 * Progression: from + by × index.
 * @param {number | import('./types.js').ValueNode} from
 * @param {number} by
 * @param {'i'|'j'|'k'|'d'} [axis]
 * @returns {import('./types.js').ValueNode}
 */
export const step = (from, by, axis = 'i') => ({ $: 'step', from, by, axis });
/**
 * True with probability p, per cell.
 * @param {number} p
 * @returns {import('./types.js').ValueNode}
 */
export const chance = (p) => ({ $: 'chance', p });
/**
 * Decided once per pattern rather than per cell; a key shares the decision between nodes.
 * @param {any} value
 * @param {string} [key]
 * @returns {import('./types.js').ValueNode}
 */
export const once = (value, key) => (key === undefined ? { $: 'once', value } : { $: 'once', value, key });
/**
 * A value the caller supplies at draw time (DrawOptions.params), or `otherwise` (itself a value) when it doesn't.
 * @param {string} name
 * @param {any} [otherwise]
 * @returns {import('./types.js').ValueNode}
 */
export const param = (name, otherwise) => (otherwise === undefined ? { $: 'param', name } : { $: 'param', name, otherwise });

const INDEX = {
  i: (x) => x.i, j: (x) => x.j, k: (x) => x.k, d: (x) => x.d, p: (x) => x.p,
  'i+j': (x) => (x.i ?? 0) + (x.j ?? 0),
};

const isValue = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && typeof v.$ === 'string';

/**
 * Resolve a value in a context: `{ seed, key, pkey, idx, params }`.
 * key identifies the cell (path plus index), pkey the node regardless of cell (for once()).
 */
export function resolve(v, ctx, name) {
  if (!isValue(v)) return v;
  const rand = () => rng(hash(`${ctx.seed}|${ctx.key}|${name}`))();
  switch (v.$) {
    case 'cycle': {
      const by = INDEX[v.by];
      if (!by) throw new Error(`"${v.by}" is not an index to cycle by`);
      const n = by(ctx.idx) ?? 0, len = v.values.length;
      return resolve(v.values[((n % len) + len) % len], ctx, name);
    }
    case 'pick': return resolve(v.values[Math.floor(rand() * v.values.length)], ctx, name);
    case 'range': return v.lo + rand() * (v.hi - v.lo);
    case 'chance': return rand() < v.p;
    case 'step': return resolve(v.from, ctx, name) + v.by * (INDEX[v.axis](ctx.idx) ?? 0);
    case 'once': return resolve(v.value, { ...ctx, key: v.key === undefined ? ctx.pkey : '#', idx: {} }, v.key ?? name);
    case 'param': {
      if (ctx.params && ctx.params[v.name] !== undefined) return ctx.params[v.name];
      if (v.otherwise !== undefined) return resolve(v.otherwise, ctx, name);
      throw new Error(`no value supplied for param "${v.name}"`);
    }
  }
  throw new Error(`"${v.$}" is not a kind of value`);
}
