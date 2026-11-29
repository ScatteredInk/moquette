import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cycle, cycleBy, pick, range, chance, once, param } from '../src/values.js';
import { hankin, star, checkShape, apply } from '../src/geometry.js';
import { ground, shape, line, layers, repeat, row, concentric, rays, turn, skew, subdivide, ref, paint, region, cellsOf, fit, flows } from '../src/patterns.js';

const colours = { base: '#111111', a: '#aa0000', b: '#00aa00', c: '#0000aa', ink: '#000000' };
const draw = (pattern, w = 120, h = 120, more = {}) => paint(pattern, region(0, 0, w, h), { colours, seed: 's', id: 'x', ...more });
const paths = (svg) => [...svg.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]).slice(1); // drop the clip path
const numbers = (svg) => [...svg.matchAll(/-?\d+(\.\d+)?/g)].map((m) => m[0]);

const busy = layers(ground('base'),
  repeat({ lattice: 'brick', across: pick(2, 3), aspect: .5 }, shape('circle', { size: range(.3, .9), colour: pick('a', 'b', null) })),
  turn(30, row({ size: range(.1, .3) }, ground(cycle('c', null)))));

test('the same pattern and seed give the same SVG', () => {
  assert.equal(draw(busy), draw(busy));
  assert.notEqual(draw(busy), paint(busy, region(0, 0, 120, 120), { colours, seed: 'other', id: 'x' }));
});

test('a pattern survives a JSON round trip unchanged', () => {
  assert.equal(draw(JSON.parse(JSON.stringify(busy))), draw(busy));
});

test('adding a layer on top leaves the layers below exactly as they were', () => {
  const before = draw(busy), after = draw({ ...busy, kids: [...busy.kids, shape('star(8,3)', { colour: 'a' })] });
  assert.ok(after.startsWith(before.slice(0, before.lastIndexOf('</g>'))));
});

test('a keyed layer keeps its randomness when another layer is inserted before it', () => {
  const dots = { ...repeat({ lattice: 'square', across: 3 }, shape('circle', { size: range(.2, .9), colour: 'a' })), key: 'dots' };
  const one = paths(draw(layers(dots))), two = paths(draw(layers(shape('square', { colour: 'b' }), dots)));
  assert.deepEqual(two.slice(1), one);
});

test('coordinates are rounded to two decimal places', () => {
  for (const n of numbers(draw(busy, 97, 131))) assert.ok(!/\.\d{3}/.test(n), n);
});

test('every lattice covers its region', () => {
  const inside = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
  const outline = (kind, c) => {
    const pts = kind === 'hex' ? Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 3 * k + Math.PI / 6, s = c.cell.h / 2; return [c.cell.w / 2 + s * Math.cos(a), c.cell.h / 2 + s * Math.sin(a)]; })
      : kind === 'tri' ? [[0, c.cell.h], [c.cell.w / 2, 0], [c.cell.w, c.cell.h]]
      : [[0, 0], [c.cell.w, 0], [c.cell.w, c.cell.h], [0, c.cell.h]];
    return pts.map(([x, y]) => apply(c.cell.m, x, y));
  };
  for (const kind of ['row', 'square', 'rect', 'brick', 'hex', 'tri']) for (const [w, h] of [[200, 120], [60, 300], [360, 22]]) {
    const cells = cellsOf({ lattice: kind, across: 3, aspect: .6 }, w, h).map((c) => outline(kind, c));
    for (let x = 1; x < w; x += w / 23) for (let y = 1; y < h; y += h / 19) {
      assert.ok(cells.some((poly) => inside([x, y], poly)), `${kind} ${w}×${h} misses (${x.toFixed(1)}, ${y.toFixed(1)})`);
    }
  }
});

test('lattice cells are drawn row by row, top to bottom', () => {
  const cells = cellsOf({ lattice: 'brick', across: 4, aspect: .25, bleed: 2 }, 200, 200);
  const rows = cells.map((c) => c.idx.j);
  assert.deepEqual(rows, [...rows].sort((a, b) => a - b));
  assert.equal(rows[0], -2);
});

test('dN symmetry draws a mirror-symmetric cell', () => {
  const seg = (d) => { const n = d.match(/-?[\d.]+/g).map(Number); return [[n[0], n[1]], [n[2], n[3]]]; };
  const near = (s, t) => [[0, 1], [1, 0]].some(([a, b]) => Math.hypot(s[0][0] - t[a][0], s[0][1] - t[a][1]) < .05 && Math.hypot(s[1][0] - t[b][0], s[1][1] - t[b][1]) < .05);
  for (const [lattice, sym, w, h] of [['square', 'd4', 100, 100], ['hex', 'd6', 100 * Math.sqrt(3) / 2, 100]]) {
    const svg = paint(repeat({ lattice, across: 1, symmetry: sym }, line(hankin(+sym.slice(1), 60), { colour: 'a' })), region(0, 0, w, h), { colours, seed: 's', id: 'x' });
    const segs = paths(svg).map(seg);
    for (const s of segs) {
      if (!s.every(([x, y]) => x > -1 && x < w + 1 && y > -1 && y < h + 1)) continue;
      const mirrored = s.map(([x, y]) => [w - x, y]);
      assert.ok(segs.some((t) => near(mirrored, t)), `${sym}: no mirror image of ${JSON.stringify(s)}`);
    }
  }
});

test('symmetric copies share randomness', () => {
  const svg = draw(repeat({ lattice: 'square', across: 1, symmetry: 'c4' }, shape('circle', { at: [.5, .2], size: range(.1, .3), colour: pick('a', 'b', 'c') })));
  const fills = [...svg.matchAll(/fill="(#\w+)"/g)].map((m) => m[1]);
  assert.equal(new Set(fills).size, 1);
});

test('subdivide stops at its depth', () => {
  const leaves = (depth) => paths(draw(subdivide({ depth, stop: false }, ground('a')))).length;
  assert.equal(leaves(1), 2);
  assert.equal(leaves(3), 8);
});

test('ref recursion stops at its depth, and at the pixel floor', () => {
  const recipes = {};
  recipes.carpet = repeat({ lattice: 'square', across: 3 }, layers(ref('carpet', { depth: 1, else: ground('b'), when: cycleBy('i', true, cycleBy('j', true, false, true), true) }), ground(cycleBy('i', null, cycleBy('j', null, 'a', null), null))));
  const svg = draw(recipes.carpet, 90, 90, { recipes });
  assert.equal(paths(svg).length, 1 + 8 * (1 + 8));   // depth 1: the centre, then 8 nested carpets, each a centre and 8 leaves
  recipes.deep = repeat({ lattice: 'square', across: 3 }, ref('deep', { depth: 50, else: ground('a') }));
  const deep = paths(draw(recipes.deep, 81, 81, { recipes, minCell: 3 })).length;
  assert.ok(deep > 0 && deep <= 3 ** 8, `${deep} cells`);
});

test('once() decides a value once per pattern, and a key shares it between nodes', () => {
  const x = once(range(0, 1), 'x');
  const svg = draw(layers(shape('circle', { at: [x, .3], size: .2, colour: 'a' }), shape('square', { at: [x, .7], size: .2, colour: 'b' })));
  const [circle, square] = paths(svg);
  const cx = Number(circle.match(/^M(-?[\d.]+)/)[1]) + 12, sx = Number(square.match(/^M(-?[\d.]+)/)[1]) + 12;
  assert.ok(Math.abs(cx - sx) < .02, `${cx} ${sx}`);
});

test('strips tile patterns that do not repeat by themselves', () => {
  const disc = layers(ground('base'), concentric({ from: .5, ratio: .5, count: 2 }, shape('circle', { colour: cycleBy('k', 'a', 'b') })));
  assert.equal(flows(disc), false);
  assert.equal(fit(disc, 400, 20).n, 'repeat');
  assert.equal(fit(disc, 100, 80), disc);
  const dots = repeat({ lattice: 'square', across: 2 }, shape('circle', { colour: 'a' }));
  assert.equal(fit(dots, 400, 20), dots);
});

test('every node kind draws', () => {
  for (const p of [rays({ count: 12, colour: cycle('a', null) }), skew(45, row({ size: .3 }, ground(cycle('a', null)))),
    concentric({ from: 'cover', step: .2 }, shape('circle', { colour: cycle('a', 'b') })), shape('star(8,3)', { colour: 'a', outline: .05 }),
    repeat({ group: 'p3m1', across: 3 }, line([[0, 0], [0, -.6]], { colour: 'a' })), shape('polygon(7)', { colour: 'b' })]) {
    assert.ok(paths(draw(p)).length > 0);
  }
});

test('names that are not in the grammar are refused', () => {
  assert.throws(() => draw(shape('blob', { colour: 'a' })), /"blob" is not a shape/);
  assert.throws(() => draw({ n: 'spiral' }), /"spiral" is not a kind of pattern node/);
  assert.throws(() => draw(repeat({ lattice: 'penrose' }, ground('a'))), /"penrose" is not a lattice/);
  assert.throws(() => draw(repeat({ symmetry: 'x5' }, ground('a'))), /"x5" is not a symmetry/);
  assert.throws(() => draw(repeat({ group: 'p2' }, ground('a'))), /"p2" is not a wallpaper group/);
  assert.throws(() => draw(ground('teal')), /"teal" is not a colour role/);
  assert.throws(() => draw(ground(param('missing'))), /param "missing"/);
  assert.throws(() => draw(ref('nowhere', { depth: 1 })), /"nowhere" is not a recipe/);
  assert.throws(() => star(8, 4), /not a star polygon/);
  assert.throws(() => checkShape('bad', [['L', 0, 0]]), /shape "bad"/);
});

test('user shapes draw', () => {
  const lens = checkShape('lens', [['M', 0, -.5], ['A', .7071, 0, 1, 0, .5], ['A', .7071, 0, 1, 0, -.5], ['Z']]);
  assert.match(draw(shape('lens', { colour: 'a' }), 120, 120, { shapes: { lens } }), /A84\.85 84\.85/);
});

test('a Hankin line ends on the ray to the vertex between its two edges', () => {
  for (const [n, a] of [[4, 67.5], [6, 60], [8, 45]]) {
    const [, [x, y]] = hankin(n, a);
    assert.ok(Math.abs(y / x + Math.tan(Math.PI / n)) < 1e-5, `${n} ${a}`);
  }
});

test('a pattern stays within the cell budget', () => {
  assert.throws(() => draw(repeat({ lattice: 'square', across: 2000 }, ground('a')), 120, 120), /more than 20000 cells/);
});
