import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGenerator } from '../src/legacy/index.js';

const palette = {
  colours: {
    red: '#e8402a', vermilion: '#ff6a13', orange: '#ff9f1c', yellow: '#ffd23f', lemon: '#f2ee6a',
    lime: '#9bd645', green: '#1f9e5a', teal: '#0fa3a3', cyan: '#3ec6e0', blue: '#2b59c3',
    navy: '#1d2a6b', violet: '#6a3fb5', magenta: '#e0368a', pink: '#ff8fb1', peach: '#ffc8a2',
    mint: '#86e3c3', lilac: '#b9a2ff', coolgrey: '#a3adbb', warmgrey: '#bcb0a2', white: '#ffffff',
  },
  loud: ['red', 'vermilion', 'orange', 'yellow', 'magenta', 'blue', 'green', 'violet', 'teal', 'cyan', 'lime'],
};
const gen = createGenerator(palette);
const posts = (n) => Array.from({ length: n }, (_, i) => ({ seed: `post-${i}` }));

test('the same look gives the same SVG', () => {
  const [a] = gen.compose(posts(1)), [b] = gen.compose(posts(1));
  assert.deepEqual(a, b);
  for (const draw of [(L) => gen.spine(L, 60, 300), (L) => gen.face(L, 200, 320).svg, (L) => gen.header(L, 1200, 300), (L) => gen.frame(L, 400, 300), (L) => gen.rule(L, 500)]) {
    assert.equal(draw(a), draw(b));
  }
});

test('a look rebuilt from its saved fields draws identically', () => {
  const [L] = gen.compose(posts(1));
  const { base, accents, motifs, variant, shape } = L;
  const [again] = gen.compose([{ seed: 'renamed', pinned: { base, accents, motifs, variant, shape } }]);
  assert.equal(gen.spine(again, 60, 300), gen.spine(L, 60, 300));
  assert.equal(gen.face(again, 200, 320).svg, gen.face(L, 200, 320).svg);
});

test('a new post leaves earlier looks unchanged', () => {
  const before = gen.compose(posts(12)), after = gen.compose(posts(13));
  assert.deepEqual(after.slice(0, 12), before);
});

test('pinned fields win', () => {
  const pinned = { base: 'navy', accents: ['lemon', 'pink', 'mint'], motifs: { top: 'dots' }, shape: 'arch', variant: 7 };
  const out = gen.compose([{ seed: 'a' }, { seed: 'b', pinned }, { seed: 'c' }]);
  assert.equal(out[1].base, 'navy');
  assert.deepEqual(out[1].accents, ['lemon', 'pink', 'mint']);
  assert.equal(out[1].motifs.top, 'dots');
  assert.equal(out[1].shape, 'arch');
  assert.equal(out[1].variant, 7);
  // and the next tape still keeps clear of a pinned neighbour
  assert.notEqual(out[2].base, 'navy');
  for (const c of out[2].accents) assert.ok(![out[1].base, ...out[1].accents].includes(c));
});

test('neighbours share no colours and backgrounds do not repeat early', () => {
  const out = gen.compose(posts(8));
  out.forEach((L, i) => {
    assert.equal(L.accents.length, 3);
    if (i) for (const c of L.accents) assert.ok(![out[i - 1].base, ...out[i - 1].accents].includes(c));
  });
  assert.equal(new Set(out.map((L) => L.base)).size, 8);
});

test('names that are not in the vocabulary are refused', () => {
  assert.throws(() => gen.compose([{ seed: 'x', pinned: { base: 'teel' } }]), /teel/);
  assert.throws(() => gen.compose([{ seed: 'x', pinned: { motifs: { top: 'plaid' } } }]), /plaid/);
});

test('ids are unique within an SVG and can be kept apart across copies', () => {
  const [L] = gen.compose(posts(1));
  const ids = (s) => [...s.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
  const h = ids(gen.header(L, 1200, 300));
  assert.equal(new Set(h).size, h.length);
  const a = ids(gen.rule(L, 300, 14, { id: 'one' })), b = ids(gen.rule(L, 300, 14, { id: 'two' }));
  assert.ok(a.every((x) => !b.includes(x)));
});

test('an image fills the window instead of a pattern', () => {
  const [L] = gen.compose(posts(1));
  assert.match(gen.face(L, 200, 320, '/cover.jpg').svg, /<image href="\/cover\.jpg"/);
});

// Looks must come out the same in every JavaScript engine (a random comparator in sort() once broke this),
// and must not drift between versions without a deliberate migration of saved looks.
test('looks match a fixed snapshot', () => {
  const out = gen.compose(posts(6)).map((L) => [L.base, ...L.accents, L.variant]);
  assert.deepEqual(out, [
    ['coolgrey', 'blue', 'navy', 'red', 171875], ['orange', 'white', 'violet', 'lemon', 345962], ['lilac', 'blue', 'red', 'navy', 318609],
    ['lemon', 'warmgrey', 'coolgrey', 'pink', 581277], ['teal', 'blue', 'mint', 'navy', 256756], ['pink', 'magenta', 'red', 'lemon', 795411],
  ]);
});
