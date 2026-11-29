// Patterns: trees of plain objects that say how shapes fit together, and paint(), which draws one into a cell.
// A cell is a local box [0,w]×[0,h] with a matrix m to page space, and optionally a symmetry centre c.
// Every pattern is plain data (JSON-safe), so recipes can be written by hand, stored, and passed to a CLI.

import { resolve } from './values.js';
import {
  IDENTITY, mul, translate, scale, shear, rotate, scaleOf, round,
  polygonPath, shapeCommands, isCurved, pathData, lineData,
} from './geometry.js';

/* ── node constructors ── */
/** fill the cell with a colour role */
export const ground = (colour) => ({ n: 'ground', colour });
/** one shape: { colour, at:[x,y], size, stretch, rotate, mirror:'x'|'y', outline } — any of them can be a value */
export const shape = (kind, opts = {}) => ({ n: 'shape', kind, ...opts });
/** a band of fixed width along an open path, points relative to the cell's centre in units of its short side */
export const line = (points, opts = {}) => ({ n: 'line', points, ...opts });
/** draw nodes in z-order */
export const layers = (...kids) => ({ n: 'layers', kids });
/** lattice × symmetry: { lattice, across, aspect, offset, bleed, symmetry } or { group: 'p6m' } */
export const repeat = (opts, kid) => ({ n: 'repeat', ...opts, kid });
/** cells along the long axis: { size, of: 'along' } */
export const row = (opts, kid) => ({ n: 'repeat', lattice: 'row', ...opts, kid });
/** nested copies, largest first: { at, from: number | 'cover', step | ratio, count } */
export const concentric = (opts, kid) => ({ n: 'concentric', ...opts, kid });
/** wedges from a point: { at, count, from, colour } */
export const rays = (opts) => ({ n: 'rays', ...opts });
/** rotate the frame, growing it to cover the cell */
export const turn = (angle, kid) => ({ n: 'turn', angle, kid });
/** shear the frame along the long axis, growing it to cover the cell */
export const skew = (angle, kid) => ({ n: 'skew', angle, kid });
/** split in two across the long axis and recurse: { ratio, depth, min, stop, rule, ruleColour } */
export const subdivide = (opts, leaf) => ({ n: 'subdivide', ...opts, leaf });
/** draw a named recipe here (recursion when it names itself): { depth, else } */
export const ref = (name, opts = {}) => ({ n: 'ref', name, ...opts });

/** wallpaper groups as lattice + symmetry shorthands */
export const WALLPAPER = { p4m: ['square', 'd4'], p4: ['square', 'c4'], p6m: ['hex', 'd6'], p6: ['hex', 'c6'], p3m1: ['tri', 'd3'], p3: ['tri', 'c3'] };
export const LATTICES = ['row', 'square', 'rect', 'brick', 'hex', 'tri'];

const SQRT3 = Math.sqrt(3);
const MAX_CELLS = 20000;
const short = (c) => Math.min(c.w, c.h);
const centreOf = (c) => c.c || [c.w / 2, c.h / 2];
const sub = (cell, x, y, w, h) => ({ w, h, m: mul(cell.m, translate(x, y)) });
const boxPath = (cell) => pathData(polygonPath([0, 0], [cell.w, 0], [cell.w, cell.h], [0, cell.h]), cell.m);
const child = (ctx, suffix, idx) => ({
  ...ctx, idx,
  key: `${ctx.key}/${suffix}${idx.i ?? ''},${idx.j ?? ''},${idx.k ?? ''},${idx.p ?? ''}`,
  pkey: `${ctx.pkey}/${suffix}`,
});
const nested = (ctx, suffix) => ({ ...ctx, key: ctx.key + suffix, pkey: ctx.pkey + suffix });

/** a cell for a rectangle on the page */
export const region = (x, y, w, h) => ({ w, h, m: translate(x, y) });

/* ── lattices: yield cells covering the region, rows top to bottom, then along each row ── */
function* latticeCells(node, kind, cell, ctx) {
  const v = (name, dflt) => resolve(node[name] ?? dflt, ctx, name);
  if (kind === 'row') {
    const alongX = cell.w >= cell.h, along = alongX ? cell.w : cell.h, cross = alongX ? cell.h : cell.w;
    const ov = node.overlap ? .5 : 0;
    let pos = 0;
    for (let i = 0; pos < along; i++) {
      if (i > MAX_CELLS) throw new Error('a row would draw more than 20000 cells');
      const size = (node.of === 'along' ? along : cross) * resolve(node.size ?? 1, child(ctx, 'g', { i }), 'size');
      if (!(size > 0)) throw new Error('a row cell must have a size above 0');
      yield { cell: alongX ? sub(cell, pos, 0, size + ov, cross) : sub(cell, 0, pos, cross, size + ov), idx: { i } };
      pos += size;
    }
    return;
  }
  const across = v('across', 2), sh = short(cell), bleed = node.bleed ?? 0;
  if (!(across > 0)) throw new Error('a lattice needs "across" above 0');
  const guard = (cw, ch) => { if ((cell.w / cw + 2) * (cell.h / ch + 2 + bleed) > MAX_CELLS) throw new Error('a lattice would draw more than 20000 cells'); };
  if (kind === 'square' || kind === 'rect' || kind === 'brick') {
    const cw = sh / across, ch = cw * (kind === 'square' ? 1 : v('aspect', 1)), off = kind === 'brick' ? .5 : v('offset', 0);
    guard(cw, ch);
    for (let j = -bleed; j * ch < cell.h; j++) {
      const o = ((((off * j) % 1) + 1) % 1) * cw;
      for (let i = o ? -1 : 0; i * cw + o < cell.w; i++) yield { cell: sub(cell, i * cw + o, j * ch, cw, ch), idx: { i, j } };
    }
  } else if (kind === 'hex') {          // pointy-top hexagons; `across` of them over the short side
    const w = sh / across, s = w / SQRT3, h = 2 * s;
    guard(w, 1.5 * s);
    for (let j = -1 - bleed; j * 1.5 * s - s < cell.h; j++) {
      const o = (j & 1) ? w / 2 : 0;
      for (let i = -1; i * w + o - w / 2 < cell.w; i++) yield { cell: sub(cell, i * w + o - w / 2, j * 1.5 * s - s, w, h), idx: { i, j } };
    }
  } else if (kind === 'tri') {          // equilateral triangles, alternately point up (p = 0) and point down (p = 1)
    const s = sh / across, h = s * SQRT3 / 2;
    guard(s / 2, h);
    for (let j = -bleed; j * h < cell.h; j++) for (let i = -1; i * s / 2 < cell.w; i++) {
      const up = ((i + j) & 1) === 0;
      const m = up ? mul(cell.m, translate(i * s / 2, j * h)) : mul(cell.m, mul(translate(i * s / 2, (j + 1) * h), scale(1, -1)));
      yield { cell: { w: s, h, m, c: [s / 2, h * 2 / 3] }, idx: { i, j, p: up ? 0 : 1 } };
    }
  } else throw new Error(`"${kind}" is not a lattice; use one of ${LATTICES.join(', ')}`);
}

function parseSymmetry(sym) {
  if (!sym || sym === 'none') return { N: 1, mirror: false };
  const m = /^([cd])(\d+)$/.exec(sym);
  if (!m || +m[2] < 1) throw new Error(`"${sym}" is not a symmetry; use none, cN or dN`);
  return { N: +m[2], mirror: m[1] === 'd' };
}

/* ── drawing ── */
function colourOf(node, name, ctx) {
  const role = resolve(node[name], ctx, name);
  if (role == null || role === false) return null;
  const hex = ctx.colours[role];
  if (!hex) throw new Error(`"${role}" is not a colour role here; roles are ${Object.keys(ctx.colours).join(', ')}`);
  return hex;
}

function draw(node, cell, ctx) {
  if (!node || typeof node !== 'object') throw new Error('a pattern node must be an object');
  if (node.when !== undefined && !resolve(node.when, ctx, 'when')) return '';
  const v = (name, dflt) => resolve(node[name] ?? dflt, ctx, name);
  switch (node.n) {
    case 'ground': {
      const c = colourOf(node, 'colour', ctx);
      return c ? `<path d="${boxPath(cell)}" fill="${c}"/>` : '';
    }
    // a layer's randomness is keyed by its position, or by its own `key` if it has one, so layers can be added without repainting others
    case 'layers': return node.kids.map((k, n) => draw(k, cell, nested(ctx, `.${k && k.key !== undefined ? k.key : n}`))).join('');
    case 'shape': case 'line': {
      const c = colourOf(node, 'colour', ctx);
      if (!c) return '';
      const [c0, c1] = centreOf(cell), at = node.at;
      const cx = at ? resolve(at[0], ctx, 'x') * cell.w : c0, cy = at ? resolve(at[1], ctx, 'y') * cell.h : c1;
      const size = v('size', 1), mir = v('mirror'), rot = rotate(v('rotate', 0));
      let sx = size * short(cell), sy = sx;
      if (node.stretch) { sx = size * cell.w; sy = size * cell.h; }
      if (node.n === 'line') {
        const m = mul(cell.m, mul(translate(cx, cy), mul(rot, scale(mir === 'x' ? -sx : sx, mir === 'y' ? -sx : sx))));
        return `<path d="${lineData(node.points, m)}" fill="none" stroke="${c}" stroke-width="${round(v('width', .06) * scaleOf(m))}" stroke-linecap="${node.cap || 'butt'}" stroke-linejoin="miter"/>`;
      }
      const cmds = shapeCommands(v('kind'), ctx.shapes);
      if (isCurved(cmds)) sx = sy = Math.min(sx, sy);       // arcs stay circular
      const m = mul(cell.m, mul(translate(cx, cy), mul(rot, scale(mir === 'x' ? -sx : sx, mir === 'y' ? -sy : sy))));
      const ow = v('outline');
      return ow
        ? `<path d="${pathData(cmds, m)}" fill="none" stroke="${c}" stroke-width="${round(ow * short(cell) * scaleOf(cell.m))}" stroke-linejoin="miter"/>`
        : `<path d="${pathData(cmds, m)}" fill="${c}"/>`;
    }
    case 'repeat': {
      let lattice = node.lattice || 'square', symmetry = node.symmetry;
      if (node.group) {
        if (!WALLPAPER[node.group]) throw new Error(`"${node.group}" is not a wallpaper group here; use one of ${Object.keys(WALLPAPER).join(', ')}`);
        [lattice, symmetry] = WALLPAPER[node.group];
      }
      const { N, mirror } = parseSymmetry(symmetry);
      let s = '';
      for (const { cell: c, idx } of latticeCells(node, lattice, cell, ctx)) {
        const kc = child(ctx, 'g', idx);
        if (N === 1 && !mirror) { s += draw(node.kid, c, kc); continue; }
        const [cx, cy] = centreOf(c);
        for (let r = 0; r < N; r++) for (const flip of mirror ? [1, -1] : [1]) {
          const m = mul(c.m, mul(translate(cx, cy), mul(rotate(360 / N * r), mul(scale(1, flip), translate(-cx, -cy)))));
          s += draw(node.kid, { ...c, m }, { ...kc, idx: { ...idx, k: r } });   // copies share the cell's randomness, so a symmetric cell stays symmetric
        }
      }
      return s;
    }
    case 'concentric': {
      const [c0, c1] = centreOf(cell), at = node.at;
      const cx = at ? resolve(at[0], ctx, 'x') * cell.w : c0, cy = at ? resolve(at[1], ctx, 'y') * cell.h : c1;
      let r = node.from === 'cover'
        ? Math.max(Math.hypot(cx, cy), Math.hypot(cell.w - cx, cy), Math.hypot(cx, cell.h - cy), Math.hypot(cell.w - cx, cell.h - cy))
        : v('from') * short(cell);
      const count = node.count ?? 200, floor = short(cell) * .02;
      if (node.ratio === undefined && node.step === undefined) throw new Error('concentric needs a step or a ratio');
      let s = '';
      for (let k = 0; r > floor && k < count; k++) {
        const kc = child(ctx, 'c', { i: k, k });
        s += draw(node.kid, sub(cell, cx - r, cy - r, 2 * r, 2 * r), kc);
        const next = node.ratio !== undefined ? r * resolve(node.ratio, kc, 'ratio') : r - resolve(node.step, kc, 'step') * short(cell);
        if (!(next < r)) throw new Error('concentric copies must get smaller');
        r = next;
      }
      return s;
    }
    case 'rays': {
      const at = node.at || [.5, .5], cx = resolve(at[0], ctx, 'x') * cell.w, cy = resolve(at[1], ctx, 'y') * cell.h;
      const n = v('count'), R = Math.hypot(cell.w, cell.h) * 2, a0 = v('from', 0);
      let s = '';
      for (let k = 0; k < n; k++) {
        const c = colourOf(node, 'colour', child(ctx, 'y', { i: k, k }));
        if (!c) continue;
        const a = (a0 + 360 / n * k) * Math.PI / 180, b = (a0 + 360 / n * (k + 1)) * Math.PI / 180;
        s += `<path d="${pathData(polygonPath([cx, cy], [cx + R * Math.cos(a), cy + R * Math.sin(a)], [cx + R * Math.cos(b), cy + R * Math.sin(b)]), cell.m)}" fill="${c}"/>`;
      }
      return s;
    }
    case 'turn': {
      const D = Math.hypot(cell.w, cell.h);
      const m = mul(cell.m, mul(translate(cell.w / 2, cell.h / 2), mul(rotate(v('angle')), translate(-D / 2, -D / 2))));
      return draw(node.kid, { w: D, h: D, m }, nested(ctx, '~'));
    }
    case 'skew': {
      const t = Math.tan(v('angle') * Math.PI / 180);
      const base = cell.w >= cell.h ? cell : { w: cell.h, h: cell.w, m: mul(cell.m, [0, 1, 1, 0, 0, 0]) };
      const m = mul(base.m, mul(translate(t > 0 ? -base.h * t : 0, 0), shear(t)));
      return draw(node.kid, { w: base.w + base.h * Math.abs(t), h: base.h, m }, nested(ctx, '/'));
    }
    case 'subdivide': {
      if (!(node.depth >= 1)) throw new Error('subdivide needs a depth of at least 1');
      const lw = node.rule ? node.rule * short(cell) : 0, ink = lw ? ctx.colours[node.ruleColour || 'ink'] : '';
      if (lw && !ink) throw new Error(`"${node.ruleColour || 'ink'}" is not a colour role here`);
      const bar = (c, x, y, w, h) => (lw ? `<path d="${pathData(polygonPath([x, y], [x + w, y], [x + w, y + h], [x, y + h]), c.m)}" fill="${ink}"/>` : '');
      const go = (c, d, path) => {
        const cc = { ...ctx, key: ctx.key + path, idx: { d } };
        const tiny = short(c) * scaleOf(c.m) < ctx.minCell * 2;
        if (d >= node.depth || tiny || (d >= (node.min ?? 1) && resolve(node.stop, cc, 'stop'))) return draw(node.leaf, c, cc);
        const r = resolve(node.ratio ?? .5, cc, 'ratio');
        return c.w >= c.h
          ? go(sub(c, 0, 0, c.w * r, c.h), d + 1, path + 'a') + go(sub(c, c.w * r, 0, c.w * (1 - r), c.h), d + 1, path + 'b') + bar(c, c.w * r - lw / 2, 0, lw, c.h)
          : go(sub(c, 0, 0, c.w, c.h * r), d + 1, path + 'a') + go(sub(c, 0, c.h * r, c.w, c.h * (1 - r)), d + 1, path + 'b') + bar(c, 0, c.h * r - lw / 2, c.w, lw);
      };
      return go(cell, 0, '|');
    }
    case 'ref': {
      const target = ctx.recipes[node.name];
      if (!target) throw new Error(`"${node.name}" is not a recipe`);
      const depth = (ctx.depth || 0) + 1;
      if (!(node.depth >= 1)) throw new Error(`ref("${node.name}") needs a depth of at least 1`);
      if (depth > node.depth || short(cell) * scaleOf(cell.m) < ctx.minCell) return node.else ? draw(node.else, cell, ctx) : '';
      return draw(target, cell, { ...nested(ctx, '@'), depth });
    }
  }
  throw new Error(`"${node.n}" is not a kind of pattern node`);
}

/** the cells a lattice lays over a w×h region, as page-space boxes with their index (for tests and tools) */
export function cellsOf(opts, w, h) {
  const ctx = { params: {}, seed: '', key: '', pkey: '', idx: {} };
  return [...latticeCells(opts, opts.lattice || 'square', { w, h, m: IDENTITY }, ctx)];
}

/** does a pattern repeat along its region by itself? If not, a long strip tiles it in square cells. */
export function flows(node) {
  if (!node || typeof node !== 'object') return false;
  if (['repeat', 'skew', 'turn', 'subdivide', 'ref'].includes(node.n)) return true;
  if (node.n === 'layers') return node.kids.some(flows);
  return false;
}
/** the pattern as it should be drawn in a w×h region: tiled in square cells when the region is a strip and the pattern doesn't repeat */
export const fit = (pattern, w, h) => (Math.max(w, h) / Math.min(w, h) > 3 && !flows(pattern) ? row({ size: 1 }, pattern) : pattern);

/**
 * Draw a pattern into a cell, clipped to it (or to `clip`, SVG path data in page space).
 * opts: { colours: role → hex, seed, id, params, recipes, shapes, minCell, clip }
 */
export function paint(pattern, cell, opts) {
  const { colours, seed, id, params = {}, recipes = {}, shapes = {}, minCell = 1, clip } = opts;
  if (!id) throw new Error('paint needs an id for its clip path');
  const ctx = { colours, params, recipes, shapes, minCell, seed: String(seed), key: '', pkey: '', idx: {}, depth: 0 };
  const body = draw(pattern, { m: IDENTITY, ...cell }, ctx);
  return `<clipPath id="${id}"><path d="${clip || boxPath({ m: IDENTITY, ...cell })}"/></clipPath><g clip-path="url(#${id})">${body}</g>`;
}
