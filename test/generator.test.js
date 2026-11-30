import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGenerator, split, fill, solid, over, edge, cutout, panels, border, range, pick, param, layers, ground, shape, line, repeat, text } from '../src/index.js';

const palette = {
  colours: {
    red: '#e8402a', vermilion: '#ff6a13', orange: '#ff9f1c', yellow: '#ffd23f', lemon: '#f2ee6a',
    lime: '#9bd645', green: '#1f9e5a', teal: '#0fa3a3', cyan: '#3ec6e0', blue: '#2b59c3',
    navy: '#1d2a6b', violet: '#6a3fb5', magenta: '#e0368a', pink: '#ff8fb1', peach: '#ffc8a2',
    mint: '#86e3c3', lilac: '#b9a2ff', coolgrey: '#a3adbb', warmgrey: '#bcb0a2', white: '#ffffff',
  },
  loud: ['red', 'vermilion', 'orange', 'yellow', 'magenta', 'blue', 'green', 'violet', 'teal', 'cyan', 'lime'],
  ink: '#000000',
};
const layouts = {
  spine: over(split('y', [[range(.15, .29), fill('primary')], ['*', solid('base')], [range(.2, .37), fill('secondary')]], { rule: true }),
    edge({ side: pick('left', 'right'), thickness: .1, colour: 'contrast', when: param('stripe') })),
  banner: panels({ slots: ['primary', 'secondary', 'trim'], count: { 0: 2, 600: 3, 1000: 4 }, jitter: .14, rule: true }),
  badge: over(solid('base'), cutout({ at: [.5, .45], size: .7, stroke: 'contrast', strokeWidth: 6, anchor: 'window' }, fill('primary'))),
  border: border({ thickness: 14, slot: 'trim', corner: layers(ground('c'), shape('circle', { size: .6, colour: 'a' })) }),
  divider: fill('trim'),
};
const config = { palette, layouts, motifs: ['triangle', 'quarter', 'diamond', 'circle', 'arch'], patterns: ['dots', 'checker', 'zigzag', 'target', 'tiles', 'seigaiha', 'asanoha'] };
const gen = createGenerator(config);
const items = (n) => Array.from({ length: n }, (_, i) => ({ seed: `post-${i}` }));
const SIZES = { spine: [60, 300], banner: [1200, 300], badge: [200, 200], border: [400, 300], divider: [600, 16] };
const drawAll = (L, g = gen) => Object.entries(SIZES).map(([name, [w, h]]) => g.draw(L, name, w, h, { params: { stripe: true } }).svg);

test('the same design gives the same SVG in every layout', () => {
  const [a] = gen.compose(items(1)), [b] = gen.compose(items(1));
  assert.deepEqual(a, b);
  assert.deepEqual(drawAll(a), drawAll(b));
});

test('a design is plain data and survives a JSON round trip', () => {
  const [L] = gen.compose(items(1));
  assert.deepEqual(drawAll(JSON.parse(JSON.stringify(L))), drawAll(L));
});

test('a design rebuilt from its saved fields draws identically', () => {
  const [L] = gen.compose(items(1));
  const [again] = gen.compose([{ seed: 'renamed', pinned: L }]);
  assert.deepEqual(again, L);
  assert.deepEqual(drawAll(again), drawAll(L));
});

test('a new item leaves earlier designs unchanged', () => {
  assert.deepEqual(gen.compose(items(13)).slice(0, 12), gen.compose(items(12)));
});

test('pinned fields win, and a pinned design still counts as a neighbour', () => {
  const pinned = { base: 'navy', accents: ['lemon', 'pink', 'mint'], patterns: { primary: 'tiles(arch)' }, windows: { window: 'diamond' }, variant: 7 };
  const out = gen.compose([{ seed: 'a' }, { seed: 'b', pinned }, { seed: 'c' }]);
  assert.equal(out[1].base, 'navy');
  assert.deepEqual(out[1].accents, ['lemon', 'pink', 'mint']);
  assert.equal(out[1].patterns.primary, 'tiles(arch)');
  assert.equal(out[1].windows.window, 'diamond');
  assert.equal(out[1].variant, 7);
  assert.notEqual(out[2].base, 'navy');
  for (const c of out[2].accents) assert.ok(![out[1].base, ...out[1].accents].includes(c));
});

test('neighbours share no colours, backgrounds do not repeat early, and slots change pattern from one design to the next', () => {
  const out = gen.compose(items(8));
  out.forEach((L, i) => {
    assert.equal(L.accents.length, 3);
    if (!i) return;
    for (const c of L.accents) assert.ok(![out[i - 1].base, ...out[i - 1].accents].includes(c));
    for (const role of ['primary', 'secondary', 'trim']) assert.notEqual(L.patterns[role], out[i - 1].patterns[role]);
  });
  assert.equal(new Set(out.map((L) => L.base)).size, 8);
});

test('every pattern slot and window slot the layouts use is filled', () => {
  assert.deepEqual(gen.vocabulary.slots, { patterns: ['primary', 'secondary', 'trim'], windows: ['window'] });
  for (const L of gen.compose(items(5))) {
    assert.deepEqual(Object.keys(L.patterns).sort(), ['primary', 'secondary', 'trim']);
    assert.ok(gen.vocabulary.windows.includes(L.windows.window));
  }
});

test('names outside the generator are refused', () => {
  const [L] = gen.compose(items(1));
  assert.throws(() => gen.compose([{ seed: 'x', pinned: { base: 'teel' } }]), /"teel" is not a colour/);
  assert.throws(() => gen.draw({ ...L, patterns: { ...L.patterns, primary: 'plaid' } }, 'spine', 60, 300), /"plaid" is not a pattern/);
  assert.throws(() => gen.draw({ ...L, patterns: { ...L.patterns, primary: 'stripes' } }, 'spine', 60, 300), /"stripes" is not one of this generator's patterns/);
  assert.throws(() => gen.draw({ ...L, patterns: { ...L.patterns, primary: 'tiles(chevron)' } }, 'spine', 60, 300), /"chevron" is not one of this generator's motifs/);
  assert.throws(() => gen.draw({ ...L, windows: { window: 'hexagon' } }, 'badge', 200, 200), /"hexagon" is not one of this generator's windows/);
  assert.throws(() => gen.draw(L, 'poster', 200, 300), /"poster" is not one of this generator's layouts/);
  assert.throws(() => gen.draw({ ...L, accents: ['red', 'blue'] }, 'spine', 60, 300), /exactly 3 accents/);
});

test('a design whose base is also one of its accents is refused', () => {
  const [L] = gen.compose(items(1));
  const clash = { ...L, accents: [L.base, ...L.accents.slice(1)] };
  assert.throws(() => gen.check(clash), new RegExp(`the design's base "${L.base}" is also one of its accents`));
  assert.throws(() => gen.draw(clash, 'spine', 60, 300), /base and accents must be different colours/);
  assert.throws(() => gen.compose([{ seed: 'x', pinned: { base: 'navy', accents: ['red', 'navy', 'teal'] } }]), /the design's base "navy" is also one of its accents/);
});

test('ids are unique within an SVG and can be kept apart across copies', () => {
  const [L] = gen.compose(items(1));
  const ids = (s) => [...s.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
  for (const svg of drawAll(L)) { const i = ids(svg); assert.equal(new Set(i).size, i.length); }
  const a = ids(gen.draw(L, 'divider', 300, 14, { id: 'one' }).svg), b = ids(gen.draw(L, 'divider', 300, 14, { id: 'two' }).svg);
  assert.ok(a.length && a.every((x) => !b.includes(x)));
});

test('content replaces a cutout\'s pattern', () => {
  const [L] = gen.compose(items(1));
  assert.match(gen.draw(L, 'badge', 200, 200, { content: { primary: '/cover.jpg' } }).svg, /<image href="\/cover\.jpg"/);
});

test('anchors report where a region landed', () => {
  const [L] = gen.compose(items(1));
  const { anchors } = gen.draw(L, 'badge', 200, 200);
  assert.deepEqual(anchors.window, { x: 30, y: 20, w: 140, h: 140 });
});

test('a palette below the minimum is refused, saying how many colours it needs', () => {
  const small = { colours: Object.fromEntries(Object.entries(palette.colours).slice(0, 5)) };
  assert.throws(() => createGenerator({ ...config, palette: small }), /at least 6 colours for 3 accents.*has 5/);
  assert.doesNotThrow(() => createGenerator({ ...config, palette: small, accents: 2, patterns: ['dots', 'checker'] }));
});

test('accents are a whole number from 0 to 26, one per slot a to z', () => {
  const big = { colours: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`c${i}`, `#${(i * 8).toString(16).padStart(2, '0')}4080`])) };
  const plain = { plain: solid('base') };
  const g = createGenerator({ palette: big, layouts: plain, accents: 26, rules: { minContrast: 1 } });
  const [L] = g.compose(items(1));
  assert.equal(L.accents.length, 26);
  for (const n of [27, -1, 2.5, '3']) assert.throws(() => createGenerator({ palette: big, layouts: plain, accents: n }), /accents must be a whole number from 0 to 26 \(accent slots a to z\)/);
});

test('open patterns need shapes, and every chosen pattern must exist', () => {
  assert.throws(() => createGenerator({ ...config, motifs: [], windows: ['circle'] }), /"tiles" needs motifs/);
  assert.throws(() => createGenerator({ ...config, patterns: ['dots', 'plaid'] }), /"plaid" is not a built-in pattern/);
  assert.throws(() => createGenerator({ ...config, motifs: ['blob'] }), /"blob" is not a shape/);
});

test('a generator can take its own patterns, shapes and layout alternatives', () => {
  const g = createGenerator({
    ...config,
    userShapes: { kite: [['M', 0, -.5], ['L', .35, 0], ['L', 0, .5], ['L', -.35, 0], ['Z']] },
    motifs: ['kite', 'triangle'],
    patterns: { kites: { type: 'layers', children: [{ type: 'ground', colour: 'base' }, { type: 'repeat', lattice: 'brick', across: 3, child: { type: 'shape', kind: '$motif', colour: 'a' } }] }, dots: true, checker: true },
    layouts: { ...layouts, card: { tall: split('y', [[.5, fill('primary')], ['*', fill('secondary')]]), wide: split('x', [[.5, fill('primary')], ['*', fill('secondary')]]) } },
  });
  assert.ok(g.vocabulary.patterns.includes('kites(kite)'));
  const designs = g.compose(items(6));
  assert.ok(designs.every((L) => ['tall', 'wide'].includes(L.layouts.card)));
  const tall = { ...designs[0], layouts: { card: 'tall' } }, wide = { ...designs[0], layouts: { card: 'wide' } };
  assert.notEqual(g.draw(tall, 'card', 200, 300).svg, g.draw(wide, 'card', 200, 300).svg);
  assert.throws(() => g.draw({ ...designs[0], layouts: { card: 'square' } }, 'card', 200, 300), /"square" is not an alternative/);
});

test('designs match a fixed snapshot', () => {
  const out = gen.compose(items(4)).map((L) => [L.base, ...L.accents, L.patterns.primary, L.windows.window, L.variant]);
  assert.deepEqual(out, SNAPSHOT);
});
const SNAPSHOT = [
  ["peach","coolgrey","blue","vermilion","tiles(circle)","quarter",459713],
  ["green","lemon","yellow","mint","dots","circle",151774],
  ["pink","navy","white","red","seigaiha","diamond",774404],
  ["navy","cyan","coolgrey","green","zigzag","arch",667435],
];

test('choices are spread evenly over a sequence', () => {
  const g = createGenerator({ ...config, slots: { primary: ['dots', 'checker', 'zigzag'] } });
  const designs = g.compose(items(9));
  const count = (pick) => designs.reduce((m, L) => m.set(pick(L), (m.get(pick(L)) || 0) + 1), new Map());
  assert.deepEqual([...count((L) => L.patterns.primary).values()], [3, 3, 3]);
  assert.ok([...count((L) => L.windows.window).values()].every((n) => n >= 1 && n <= 2));
  designs.slice(1).forEach((L, i) => assert.notEqual(L.patterns.primary, designs[i].patterns.primary));
  // a new item still never changes an earlier design
  assert.deepEqual(g.compose(items(10)).slice(0, 9), designs);
  // spread: false picks at random, avoiding only the previous item's choice
  const loose = createGenerator({ ...config, slots: { primary: ['dots', 'checker', 'zigzag'] }, spread: false }).compose(items(9));
  assert.notDeepEqual(loose.map((L) => L.patterns.primary), designs.map((L) => L.patterns.primary));
  loose.slice(1).forEach((L, i) => assert.notEqual(L.patterns.primary, loose[i].patterns.primary));
});

test('a slot can be limited to some of the patterns', () => {
  const g = createGenerator({ ...config, slots: { trim: ['dots', 'zigzag'] } });
  for (const L of g.compose(items(10))) assert.ok(['dots', 'zigzag'].includes(L.patterns.trim), L.patterns.trim);
  const [L] = g.compose(items(1));
  assert.throws(() => g.draw({ ...L, patterns: { ...L.patterns, trim: 'checker' } }, 'divider', 600, 16), /"checker" isn't one of the patterns allowed for "trim"/);
  assert.throws(() => createGenerator({ ...config, slots: { trim: ['plaid'] } }), /slots: "trim" lists "plaid"/);
});

test('a border\'s strips can meet mitred, butted or at corner squares', () => {
  const ways = { mitre: border({ thickness: 14, slot: 'trim', join: 'mitre' }), butt: border({ thickness: 14, slot: 'trim', join: 'butt' }), stone: border({ thickness: 14, slot: 'trim', corner: 'a' }), cell: border({ thickness: 14, slot: 'trim', corner: 'pattern' }) };
  const g = createGenerator({ ...config, layouts: { ...layouts, ...ways } });
  const [L] = g.compose(items(1));
  const svgs = Object.keys(ways).map((k) => g.draw(L, k, 300, 200).svg);
  assert.equal(new Set(svgs).size, 4);
  assert.match(svgs[0], /M300 0L0 0L14 14L286 14Z/);   // the top strip's clip is a trapezoid, cut at 45° at both ends
  assert.match(svgs[2], new RegExp(`<rect x="0" y="0" width="14" height="14" fill="${palette.colours[L.accents[0]]}"`));
  assert.throws(() => createGenerator({ ...config, layouts: { ...layouts, bad: border({ slot: 'trim', join: 'dovetail' }) } }).draw(L, 'bad', 300, 200), /"dovetail" is not a choice for border's join/);
});

test('fixed colours are slots for patterns and layouts, and are never given to a design', () => {
  const g = createGenerator({ ...config, palette: { ...palette, fixed: { vinyl: '#1a1a1a', paper: '#f4f1ea' } }, layouts: { ...layouts, plate: solid('paper') } });
  for (const L of g.compose(items(12))) assert.ok(![L.base, ...L.accents].some((c) => ['vinyl', 'paper'].includes(c)));
  const [L] = g.compose(items(1));
  assert.match(g.draw(L, 'plate', 10, 10).svg, /fill="#f4f1ea"/);
  assert.throws(() => createGenerator({ ...config, palette: { ...palette, fixed: { base: '#000000' } } }), /uses the name of a colour slot/);
  assert.throws(() => createGenerator({ ...config, palette: { ...palette, fixed: { vinyl: 'black' } } }), /must be a hex colour/);
});

test('a cutout can show its content image in duotone, from two of the design\'s colours', () => {
  const g = createGenerator({ ...config, layouts: { ...layouts, photo: cutout({ size: .8, duotone: ['ink', 'a'] }, fill('primary')) } });
  const [L] = g.compose(items(1));
  const svg = g.draw(L, 'photo', 200, 200, { content: { primary: 'p.jpg' } }).svg;
  const [ink, a] = [palette.ink, g.hex(L.accents[0])].map((h) => [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) / 255 * 1000) / 1000));
  assert.match(svg, new RegExp(`<feFuncR type="table" tableValues="${ink[0]} ${a[0]}"/>`));
  assert.match(svg, /<image href="p\.jpg"[^>]* filter="url\(#[^)]+\)"\/>/);
  // without content the pattern is drawn and no filter is written
  assert.doesNotMatch(g.draw(L, 'photo', 200, 200).svg, /<filter/);
  assert.throws(() => createGenerator({ ...config, layouts: { ...layouts, photo: cutout({ duotone: ['ink'] }, fill('primary')) } }).draw(L, 'photo', 200, 200, { content: { primary: 'p.jpg' } }), /two colour slots/);
  // a list end takes the first slot that stands off the other end
  const listed = createGenerator({ ...config, layouts: { ...layouts, photo: cutout({ size: .8, duotone: ['ink', ['ink', 'a']] }, fill('primary')) } });
  assert.match(listed.draw(L, 'photo', 200, 200, { content: { primary: 'p.jpg' } }).svg, new RegExp(`tableValues="${ink[0]} ${a[0]}"`));
});

test('draw params reach patterns, fill can skip the strip rules, and a cutout fills a shape wider than its box', () => {
  const sized = layers(ground('base'), repeat({ lattice: 'square', across: param('n', 2) }, shape('circle', { colour: 'a' })));
  const wide = [['M', -1.5, -.25], ['L', 1.5, -.25], ['L', 1.5, .25], ['L', -1.5, .25], ['Z']];
  const g = createGenerator({ ...config, patterns: { ...Object.fromEntries(config.patterns.map((p) => [p, true])), sized }, slots: { primary: ['sized'] }, userShapes: { wide },
    layouts: { ...layouts, sq: fill('primary'), long: fill('primary', { strip: false }), longStrip: fill('primary'), slot: cutout({ shape: 'wide', size: .2 }, fill('primary')) } });
  const [L] = g.compose(items(1));
  const radius = (svg) => +svg.match(/A([\d.]+) /)[1];
  assert.equal(radius(g.draw(L, 'sq', 240, 240).svg), 60);                         // two cells across, by default
  assert.equal(radius(g.draw(L, 'sq', 240, 240, { params: { n: 6 } }).svg), 20);   // six, from draw's params
  // a 12:1 strip: with the strip rules the lattice is one cell deep; without them it keeps two cells across
  const big = (svg) => Math.max(...[...svg.matchAll(/A([\d.]+) /g)].map((m) => +m[1]));
  assert.ok(big(g.draw(L, 'longStrip', 600, 50).svg) > big(g.draw(L, 'long', 600, 50).svg));
  // the pattern behind a wide shape reaches its ends: the fill's box spans the shape's full width
  const slot = g.draw(L, 'slot', 400, 400).svg;
  const box = slot.match(/<clipPath id="[^"]+"><path d="M([\d.]+) [\d.]+L([\d.]+) /);
  assert.ok(box && +box[1] <= 200 - 120 && +box[2] >= 200 + 120, 'the box covers x 80…320');
});

test('values written into SVG attributes are escaped or refused', () => {
  const g = createGenerator({ ...config, layouts: { ...layouts, photo: cutout({ size: .8 }, fill('primary')), 'poster "x"': fill('primary') } });
  const [L] = g.compose(items(1));
  const svg = g.draw(L, 'photo', 100, 100, { content: { primary: 'p.jpg?w=1&h=2"onload="x' } }).svg;
  assert.match(svg, /href="p\.jpg\?w=1&amp;h=2&quot;onload=&quot;x"/);
  assert.doesNotMatch(g.draw(L, 'poster "x"', 100, 100).svg, /id="[^"]*"x/);
  assert.throws(() => g.draw(L, 'photo', 100, 100, { id: 'a"b' }), /can't be an SVG id/);
  assert.throws(() => g.draw(L, 'photo', 100, 100, { preserveAspectRatio: 'none" onload="x' }), /preserveAspectRatio/);
  // one design drawn at two sizes gets distinct ids
  const ids = (s) => [...s.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
  const a = ids(g.draw(L, 'photo', 100, 100).svg), b = ids(g.draw(L, 'photo', 300, 300).svg);
  assert.equal(a.filter((x) => b.includes(x)).length, 0);
});

test('adding a layout with a new slot or alternatives leaves existing choices as they were', () => {
  const before = gen.compose(items(6));
  const more = createGenerator({ ...config, layouts: { ...layouts, extra: split('x', [[.5, fill('extra')], ['*', fill('another')]]), choice: { a: fill('primary'), b: fill('secondary') } } });
  const after = more.compose(items(6));
  after.forEach((L, i) => {
    const B = before[i];
    assert.equal(L.base, B.base); assert.deepEqual(L.accents, B.accents); assert.equal(L.variant, B.variant);
    for (const role of Object.keys(B.patterns)) if (role in L.patterns) assert.equal(L.patterns[role], B.patterns[role], role);
    assert.deepEqual(L.windows, B.windows);
  });
});

test('seeds differing only in characters beyond U+FFFF compose differently', async () => {
  const { hash } = await import('../src/random.js');
  assert.notEqual(hash('post-😀'), hash('post-😁'));
  assert.equal(hash('abc'), 440920331);   // characters below U+10000 hash as they always have
});

test('compose checks its items', () => {
  assert.deepEqual(gen.compose(['post-0']), gen.compose([{ seed: 'post-0' }]));
  assert.notDeepEqual(gen.compose(['a'])[0], gen.compose(['b'])[0]);
  assert.throws(() => gen.compose('abc'), /array of items/);
  assert.throws(() => gen.compose([{}]), /item 0 needs a seed/);
  assert.throws(() => gen.compose([null]), /item 0 must be an object/);
  assert.throws(() => gen.compose([{ seed: 'a', pin: {} }]), /has "pin"/);
  assert.throws(() => gen.compose([{ seed: 'a', pinned: { pattern: 'dots' } }]), /"pattern" can't be pinned/);
  assert.throws(() => gen.compose([{ seed: 'a', pinned: { patterns: { nope: 'dots' } } }]), /"nope" is not one of this generator's pattern slots/);
  assert.throws(() => gen.compose([{ seed: 'a', pinned: { windows: { porthole: 'circle' } } }]), /item 0: "porthole" is not one of this generator's window slots: window$/);
  assert.throws(() => gen.check(null), /a design must be an object/);
});

test('American spellings are accepted, and both spellings of one key are refused', () => {
  const brit = createGenerator({ ...config, layouts: { ...layouts, ruled: split('x', [[.5, solid('a')], ['*', solid('b')]], { rule: 4, ruleColour: 'c' }) } });
  const us = createGenerator({ ...config, layouts: { ...layouts, ruled: split('x', [[.5, solid('a')], ['*', solid('b')]], { rule: 4, ruleColor: 'c' }) } });
  const [L] = brit.compose(items(1));
  assert.equal(us.draw(L, 'ruled', 100, 100).svg, brit.draw(L, 'ruled', 100, 100).svg);
  assert.match(brit.draw(L, 'ruled', 100, 100).svg, new RegExp(brit.hex(L.accents[2])));
  assert.throws(() => createGenerator({ ...config, layouts: { ...layouts, x: solid('a', { colour: 'a', color: 'b' }) } }), /both "color" and "colour"/);
});

test('user shapes and patterns may not reuse built-in names', () => {
  assert.throws(() => createGenerator({ ...config, userShapes: { circle: [['M', 0, 0], ['L', .1, 0], ['L', 0, .1], ['Z']] } }), /"circle" is a built-in shape/);
  assert.throws(() => createGenerator({ ...config, patterns: { dots: ground('a') } }), /"dots" is a built-in pattern; use true to choose it/);
  assert.throws(() => createGenerator({ ...config, patterns: ['dots', 'mine'] }), /"mine" is not a built-in pattern; to add your own, give patterns as \{ name: pattern \}/);
});

test('without shapes, the default patterns leave out open patterns', () => {
  const g = createGenerator({ palette, layouts: { plain: fill('primary') } });
  assert.ok(g.vocabulary.patterns.length > 0);
  assert.ok(!g.vocabulary.patterns.some((p) => p.includes('(')));
});

test('stroke and strokeWidth draw outlines on shapes and cutouts', () => {
  const g = createGenerator({ ...config, layouts: { ...layouts, ring: cutout({ size: .5, stroke: 'c', strokeWidth: 3 }, fill('primary')) } });
  const [L] = g.compose(items(1));
  assert.match(g.draw(L, 'ring', 100, 100).svg, new RegExp(`fill="none" stroke="${g.hex(L.accents[2])}" stroke-width="3"`));
});

test('configs are validated when the generator is made, with the path of the problem', () => {
  const make = (extra) => () => createGenerator({ ...config, ...extra });
  assert.throws(make({ layouts: { ...layouts, x: solid('a', { colr: 'b' }) } }), /layouts\.x: layout node "solid" has no option "colr"/);
  assert.throws(make({ layouts: { ...layouts, x: over(fill('primary'), { type: 'nope' }) } }), /layouts\.x\.children\[1\]: "nope" is not a kind of layout node/);
  assert.throws(make({ layouts: { ...layouts, x: split('z', [[.5, fill('primary')], ['*', fill('secondary')]]) } }), /"z" is not a choice for split's axis/);
  assert.throws(make({ layouts: { ...layouts, x: split('x', [fill('primary')]) } }), /layouts\.x\.parts\[0\]: must be a \[size, layout node\] pair/);
  assert.throws(make({ layouts: { ...layouts, x: panels({}) } }), /layouts\.x: layout node "panels" needs "slots"/);
  assert.throws(make({ layouts: { ...layouts, x: panels({ slots: [] }) } }), /layouts\.x\.slots: must be a list of pattern slot names/);
  assert.throws(make({ layouts: { ...layouts, x: fill() } }), /layouts\.x: layout node "fill" needs "slot"/);
  assert.throws(make({ layouts: { ...layouts, x: cutout({}, solid('a')) } }), /a cutout is filled by a fill node/);
  assert.throws(make({ patterns: { dots: true, mine: layers(ground('a'), shape('circle', { color: 'b', colr: 'c' })) } }), /patterns\.mine\.children\[1\]: pattern node "shape" has no option "colr"/);
  assert.throws(make({ patterns: { mine: { type: 'layers' } } }), /patterns\.mine: pattern node "layers" needs "children"/);
  assert.throws(make({ patterns: { mine: line([[0, 0]]) } }), /patterns\.mine\.points: must be a list of at least two/);
  assert.throws(make({ patterns: { mine: ground(pick()) } }), /patterns\.mine\.colour: pick needs at least one value/);
  assert.throws(make({ patterns: { mine: ground({ value: 'random' }) } }), /"random" is not a kind of value/);
});

test('names from the object prototype are not mistaken for shapes, colours, patterns or layouts', () => {
  const [L] = gen.compose(items(1));
  assert.throws(() => gen.hex('toString'), /"toString" is not a colour/);
  assert.throws(() => gen.draw(L, 'constructor', 100, 100), /"constructor" is not one of this generator's layouts/);
  assert.throws(() => createGenerator({ ...config, patterns: ['constructor'] }), /"constructor" is not a built-in pattern/);
  assert.throws(() => createGenerator({ ...config, layouts: { ...layouts, x: text({ field: 't', align: 'constructor' }) } }), /"constructor" is not a choice for text's align/);
  assert.throws(() => createGenerator({ ...config, motifs: ['constructor'] }), /"constructor" is not a shape/);
});
