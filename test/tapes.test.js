import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTapes } from '../examples/tapes/index.js';
import { migrateCover, migrateFrontmatter, parseCoverBlock } from '../examples/tapes/migrate.js';
import { createGenerator as createLegacy } from '../src/legacy/index.js';

// the site's palette (src/palette.js in side-projects)
const C = {
  red: '#e8402a', vermilion: '#ff6a13', orange: '#ff9f1c', yellow: '#ffd23f', lemon: '#f2ee6a', lime: '#9bd645', green: '#1f9e5a', teal: '#0fa3a3',
  cyan: '#3ec6e0', blue: '#2b59c3', navy: '#1d2a6b', violet: '#6a3fb5', magenta: '#e0368a', pink: '#ff8fb1', peach: '#ffc8a2', mint: '#86e3c3',
  lilac: '#b9a2ff', coolgrey: '#a3adbb', warmgrey: '#bcb0a2', white: '#ffffff',
};
const covers = createTapes({ colours: C, loud: ['red', 'vermilion', 'orange', 'yellow', 'magenta', 'blue', 'green', 'violet', 'teal', 'cyan', 'lime'], ink: '#000000' });

const legacy = createLegacy({ colours: C, loud: ['red', 'blue'] });
const SITE_COVER = { base: 'orange', accents: ['violet', 'white', 'lemon'], motifs: { top: 'circle', bottom: 'split', band: 'quarters', window: 'circle' }, shape: 'circle', variant: 993049 };
const PARTIAL = [{ base: 'navy' }, { motifs: { top: 'rings', band: 'sunset' } }, { shape: 'arch', variant: 12 }, { accents: ['lemon', 'pink', 'mint'], motifs: { window: 'diagonal' } }];

test('a v1 cover migrates to v2, keeping colours, names and variant', () => {
  assert.deepEqual(migrateCover(SITE_COVER), {
    base: 'orange', accents: ['violet', 'white', 'lemon'],
    patterns: { top: 'disc', bottom: 'split', band: 'quarters', window: 'disc' },
    shapes: { window: 'circle' }, variant: 993049,
  });
  assert.deepEqual(migrateCover(PARTIAL[1]), { patterns: { top: 'target', band: 'sunrise' } });
  assert.throws(() => migrateCover({ motifs: { top: 'plaid' } }), /"plaid" isn't a motif/);
  assert.throws(() => migrateCover({ edge: 'red' }), /"edge" isn't one/);
});

test('the site\'s saved cover and partial pins migrate and draw through every call the site makes', () => {
  const posts = [SITE_COVER, ...PARTIAL].map((c, i) => ({ seed: `post-${i}`, pinned: migrateCover(c) }));
  const looks = covers.compose(posts);
  assert.equal(looks[0].variant, 993049);
  assert.equal(looks[1].base, 'navy');
  assert.equal(looks[3].shapes.window, 'arch');
  looks.forEach((L, i) => {
    const spine = covers.spine(L, 60, 300, { inner: true, id: `s-${i}` });
    assert.ok(!spine.startsWith('<svg') && spine.includes('id="s-'));
    assert.match(covers.spine(L, 60, 300, { t: .2, b: .3 }), /^<svg[^>]*preserveAspectRatio="none"/);
    const face = covers.face(L, 200, 320, i ? undefined : '/cover.jpg', { inner: true, id: `t-${i}` });
    for (const [w, h] of [[200, 320], [150, 260]]) {   // the title starts where it does today
      const old = legacy.face(legacy.compose([{ seed: 'any' }])[0], w, h).titleTop, now = covers.face(L, w, h).titleTop;
      assert.ok(Math.abs(old - now) < .05, `${w}×${h}: titleTop ${now}, was ${old}`);
    }
    if (!i) assert.match(face.svg, /<image href="\/cover\.jpg"/);
    assert.match(covers.header(L, 1200, 300), /preserveAspectRatio="xMidYMid slice"/);
    assert.match(covers.frame(L, 400, 300, 10, { inner: true, id: 'sc' }), /id="sc-/);
    assert.match(covers.rule(L, 600, 14), /viewBox="0 0 600 14"/);
    assert.match(covers.hex(L.base), /^#[0-9a-f]{6}$/);
  });
});

test('the spine\'s end heights can be overridden, as the site does when it fits text', () => {
  const looks = covers.compose(Array.from({ length: 8 }, (_, i) => ({ seed: `p${i}` })));
  const ruled = looks.find((L) => /width="60" height="4"/.test(covers.spine(L, 60, 300)));
  assert.ok(ruled, 'no look with rules in eight');
  const rules = [...covers.spine(ruled, 60, 300, { t: .2, b: .3 }).matchAll(/<rect x="0" y="([\d.]+)" width="60" height="4"/g)].map((m) => +m[1]);
  assert.deepEqual(rules, [58, 208]);   // cuts at 20% and 70% of 300, less half the rule's width
});

test('vocabulary gives the names the site\'s content schema checks against', () => {
  assert.deepEqual(covers.vocabulary.patterns, ['bands', 'disc', 'target', 'zigzag', 'checker', 'sunrise', 'stripes', 'quarters', 'dots', 'split']);
  assert.deepEqual(covers.vocabulary.outlines, ['circle', 'square', 'diamond', 'hexagon', 'arch']);
  assert.equal(covers.vocabulary.colours.length, 20);
});

test('the migration rewrites only the cover: block of a post', () => {
  const before = readFileSync(new URL('./fixtures/site-post.md', import.meta.url), 'utf8'), after = migrateFrontmatter(before);
  const lines = after.split('\n');
  assert.deepEqual(lines.slice(lines.indexOf('cover:'), lines.indexOf('cover:') + 6), [
    'cover:', '  base: orange', '  accents: [ violet, white, lemon ]',
    '  patterns: { top: disc, bottom: split, band: quarters, window: disc }', '  shapes: { window: circle }', '  variant: 993049',
  ]);
  assert.equal(after.replace(/cover:[\s\S]*?\n---/, ''), before.replace(/cover:[\s\S]*?\n---/, ''));
  assert.equal(migrateFrontmatter(after.replace(/cover:[\s\S]*?(?=\n---)/, 'draft: false')), after.replace(/cover:[\s\S]*?(?=\n---)/, 'draft: false'));
  assert.deepEqual(parseCoverBlock(['  base: navy', '  variant: 7']), { base: 'navy', variant: 7 });
});
