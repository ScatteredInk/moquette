import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const tsc = join(root, 'node_modules', '.bin', 'tsc');
const node = !(globalThis.Bun || globalThis.Deno);
const files = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));

// the committed declarations must match what `npm run types` would write now
test('types/ is up to date with the source', { skip: !node }, () => {
  const out = mkdtempSync(join(tmpdir(), 'cc-types-'));
  const r = spawnSync(tsc, ['-p', join(root, 'tsconfig.json'), '--outDir', out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const want = files(out).map((f) => relative(out, f)).sort(), have = files(join(root, 'types')).map((f) => relative(join(root, 'types'), f)).sort();
  assert.deepEqual(have, want, 'run npm run types');
  for (const f of want) assert.equal(readFileSync(join(root, 'types', f), 'utf8'), readFileSync(join(out, f), 'utf8'), `types/${f} is stale: run npm run types`);
});

// a TypeScript user of the package gets checked types
test('the declarations type-check a TypeScript consumer', { skip: !node }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'cc-consumer-'));
  writeFileSync(join(dir, 'use.ts'), `
import { createGenerator, fill, border, shape, text, type Design, type GeneratorConfig } from '${root}types/index.js';
const config: GeneratorConfig = { palette: { colours: { a: '#000000' } }, layouts: { edge: border({ thickness: 10, role: 'trim' }), divider: fill('trim') } };
const gen = createGenerator(config);
const designs: Design[] = gen.compose([{ seed: 'x' }]);
const svg: string = gen.draw(designs[0], 'divider', 100, 10).svg;
// @ts-expect-error: draw needs a size
gen.draw(designs[0], 'divider');
// @ts-expect-error: options are checked: there is no "colr"
shape('circle', { colr: 'a' });
// @ts-expect-error: and fixed choices are checked
text({ field: 'title', align: 'justify' });
shape('circle', { colour: 'a', strokeWidth: .1 });
export { svg };
`);
  const r = spawnSync(tsc, ['--noEmit', '--strict', '--module', 'NodeNext', '--moduleResolution', 'NodeNext', '--skipLibCheck', join(dir, 'use.ts')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('the package entry exports the documented API; lower-level functions are in moquette/unstable; constants are frozen', async () => {
  const main = await import('../src/index.js'), unstable = await import('../src/unstable.js');
  for (const name of ['paint', 'region', 'fit', 'recipe', 'isOpen', 'checkShape', 'hash', 'rng', 'contrast', 'WALLPAPER', 'LATTICES', 'DEFAULT_RULES']) {
    assert.equal(main[name], undefined, `${name} is not in the main entry`);
    assert.ok(unstable[name] !== undefined, `${name} is in moquette/unstable`);
  }
  assert.ok(Object.isFrozen(main.RECIPES) && Object.isFrozen(main.RECIPES.dots) && Object.isFrozen(main.SHAPES) && Object.isFrozen(unstable.DEFAULT_RULES));
});
