// Values: anything a pattern or layout option takes can be a constant or one of these.
// Randomness is keyed by where a value is used (seed | path | option name), never by the order things are drawn,
// so adding a node to a pattern never changes the numbers another node gets.

import { hash, rng } from './random.js';

/**
 * Values in turn by the cell's position along the repetition (i).
 * @param {...any} values
 * @returns {import('./types.js').ValueNode}
 */
export const cycle = (...values) => ({ value: 'cycle', index: 'i', values });
/**
 * Values in turn by another index: 'i' column (inside subdivide, the block number), 'j' row, 'k' copy number, 'd' depth (subdivide's, or ref recursion's), 'p' triangle parity, 'i+j' checkerboard parity.
 * @param {'i'|'j'|'k'|'d'|'p'|'i+j'} index
 * @param {...any} values
 * @returns {import('./types.js').ValueNode}
 */
export const cycleBy = (index, ...values) => ({ value: 'cycle', index, values });
/**
 * A seeded random choice per cell.
 * @param {...any} values
 * @returns {import('./types.js').ValueNode}
 */
export const pick = (...values) => ({ value: 'pick', values });
/**
 * A seeded random number in [min, max) per cell.
 * @param {number} min
 * @param {number} max
 * @returns {import('./types.js').ValueNode}
 */
export const range = (min, max) => ({ value: 'range', min, max });
/**
 * Progression: from + increment × the value of `index`.
 * @param {number | import('./types.js').ValueNode} from
 * @param {number} increment
 * @param {'i'|'j'|'k'|'d'|'p'|'i+j'} [index]
 * @returns {import('./types.js').ValueNode}
 */
export const step = (from, increment, index = 'i') => ({ value: 'step', from, increment, index });
/**
 * True with the given probability, per cell.
 * @param {number} probability
 * @returns {import('./types.js').ValueNode}
 */
export const chance = (probability) => ({ value: 'chance', probability });
/**
 * Decided once per pattern rather than per cell; a key shares the decision between nodes.
 * @param {any} value
 * @param {string} [key]
 * @returns {import('./types.js').ValueNode}
 */
export const once = (value, key) => (key === undefined ? { value: 'once', of: value } : { value: 'once', of: value, key });
/**
 * A random value drawn once per lattice cell and key: every node in the same cell that uses the same key gets the same value
 * (e.g. one corner shared by two ring systems). Outside any lattice, once per pattern.
 * @param {any} value  a value node or plain value
 * @param {string} key
 * @returns {import('./types.js').ValueNode}
 */
export const shared = (value, key) => ({ value: 'shared', of: value, key });
/**
 * A value the caller supplies at draw time (DrawOptions.params), or `otherwise` (itself a value) when it doesn't.
 * @param {string} name
 * @param {any} [otherwise]
 * @returns {import('./types.js').ValueNode}
 */
export const param = (name, otherwise) => (otherwise === undefined ? { value: 'param', name } : { value: 'param', name, otherwise });

const INDEX = {
  i: (x) => x.i, j: (x) => x.j, k: (x) => x.k, d: (x) => x.d, p: (x) => x.p,
  'i+j': (x) => (x.i ?? 0) + (x.j ?? 0),
};

// `d` is subdivide's depth, or failing that the depth of ref recursion
const indices = (ctx) => (ctx.idx?.d === undefined && ctx.depth ? { ...ctx.idx, d: ctx.depth } : ctx.idx || {});

export const VALUE_KINDS = ['cycle', 'pick', 'range', 'chance', 'step', 'once', 'shared', 'param'];
export const isValue = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && VALUE_KINDS.includes(v.value);

/**
 * Resolve a value in a context: `{ seed, key, pkey, idx, params }`.
 * key identifies the cell (path plus index), pkey the node regardless of cell (for once()).
 */
export function resolve(v, ctx, name) {
  if (!isValue(v)) return v;
  const rand = () => rng(hash(`${ctx.seed}|${ctx.key}|${name}`))();
  switch (v.value) {
    case 'cycle': {
      const by = INDEX[v.index];
      if (!by) throw new Error(`"${v.index}" is not an index to cycle by; use one of ${Object.keys(INDEX).join(', ')}`);
      if (!v.values?.length) throw new Error('cycle needs at least one value');
      const n = by(indices(ctx)) ?? 0, len = v.values.length;
      return resolve(v.values[((n % len) + len) % len], ctx, name);
    }
    case 'pick':
      if (!v.values?.length) throw new Error('pick needs at least one value');
      return resolve(v.values[Math.floor(rand() * v.values.length)], ctx, name);
    case 'range': return v.min + rand() * (v.max - v.min);
    case 'chance': return rand() < v.probability;
    case 'step': {
      const by = INDEX[v.index ?? 'i'];
      if (!by) throw new Error(`"${v.index}" is not an index to step by; use one of ${Object.keys(INDEX).join(', ')}`);
      return resolve(v.from, ctx, name) + v.increment * (by(indices(ctx)) ?? 0);
    }
    case 'once': return resolve(v.of, { ...ctx, key: v.key === undefined ? ctx.pkey : '#', idx: {} }, v.key ?? name);
    case 'shared': return resolve(v.of, { ...ctx, key: `${ctx.ckey ?? ''}#` }, v.key);
    case 'param': {
      if (ctx.params && ctx.params[v.name] !== undefined) return ctx.params[v.name];
      if (v.otherwise !== undefined) return resolve(v.otherwise, ctx, name);
      throw new Error(`no value supplied for param "${v.name}"`);
    }
  }
  throw new Error(`"${v.value}" is not a kind of value`);
}
