import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RECIPES, recipe, isOpen } from '../src/recipes.js';
import { names, render, digest, SIZES } from './recipes-render.js';

const snapshot = JSON.parse(readFileSync(new URL('./recipes.snapshot.json', import.meta.url)));

test('every recipe draws in a square, a tall panel, a strip and a banner', () => {
  for (const name of names()) for (const [w, h] of SIZES) {
    const svg = render(name, w, h);
    assert.ok(svg.includes('<path') || svg.includes('<use'), `${name} at ${w}×${h} drew nothing`);
  }
});

// Drawing must not drift between versions or engines without a deliberate refresh: node test/recipes-render.js --refresh
test('recipes match the pinned snapshot', () => {
  assert.deepEqual(Object.keys(snapshot).sort(), names().sort(), 'the snapshot lists a different set of recipes');
  for (const name of names()) assert.equal(digest(name), snapshot[name], `${name} has changed`);
});

// Output stays small enough to inline in a page: each recipe, at each test size, within 100 KB (the largest is about 83 KB)
test('every recipe stays within the output budget', () => {
  for (const name of names()) for (const [w, h] of SIZES) {
    const kb = render(name, w, h).length / 1024;
    assert.ok(kb <= 100, `${name} at ${w}×${h} is ${kb.toFixed(0)} KB`);
  }
});

test('open patterns need a shape, and fixed ones refuse one', () => {
  assert.ok(isOpen('tiles') && !isOpen('dots'));
  assert.throws(() => recipe('tiles'), /needs a motif, like "tiles\(circle\)"/);
  assert.throws(() => recipe('dots(circle)'), /doesn't take a motif/);
  assert.throws(() => recipe('plaid'), /"plaid" is not a pattern/);
  assert.throws(() => recipe('tiles(blob)', RECIPES, ['circle']), /"blob" is not one of this generator's motifs/);
  assert.equal(JSON.stringify(recipe('tiles(star(5,2))')).includes('$motif'), false);
});

test('recipes are plain data', () => {
  for (const [name, pattern] of Object.entries(RECIPES)) assert.deepEqual(JSON.parse(JSON.stringify(pattern)), pattern, name);
});
