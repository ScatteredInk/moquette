import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
// TypeScript's own entry point, run with node: node_modules/.bin/tsc is a shell script, which Windows can't start
const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc');
const node = !(globalThis.Bun || globalThis.Deno);
const files = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));

// the committed declarations must match what `npm run types` would write now
test('types/ is up to date with the source', { skip: !node }, () => {
  const out = mkdtempSync(join(tmpdir(), 'cc-types-'));
  const r = spawnSync(process.execPath, [join(root, 'scripts', 'types.mjs'), out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const want = files(out).map((f) => relative(out, f)).sort(), have = files(join(root, 'types')).map((f) => relative(join(root, 'types'), f)).sort();
  assert.deepEqual(have, want, 'run npm run types');
  for (const f of want) assert.equal(readFileSync(join(root, 'types', f), 'utf8'), readFileSync(join(out, f), 'utf8'), `types/${f} is stale: run npm run types`);
});

// only what the package entries export is published, and every type the published declarations name resolves
test('the declarations publish only the package entries\' exports, and are complete', { skip: !node }, () => {
  const have = readdirSync(join(root, 'types')).sort();
  for (const internal of ['util.d.ts', 'validate.d.ts']) assert.ok(!have.includes(internal), `${internal} is not published`);
  const all = have.map((f) => readFileSync(join(root, 'types', f), 'utf8')).join('\n');
  for (const name of ['cellsOf', 'renderLayout', 'rolesOf', 'colourScheme', 'accentRoles', 'checkConfig', 'britishSpelling', 'resolve', 'shuffle', 'pathData', 'shapeCommands', 'PATTERN_SHAPES', 'deepFreeze']) {
    assert.doesNotMatch(all, new RegExp(`export (declare )?(function|const) ${name}\\b`), `${name} is internal`);
  }
  // without --skipLibCheck, so a declaration naming something that was removed fails
  const r = spawnSync(process.execPath, [tsc, '--noEmit', '--strict', '--module', 'NodeNext', '--moduleResolution', 'NodeNext', join(root, 'types', 'index.d.ts'), join(root, 'types', 'unstable.d.ts')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

// a TypeScript user of the package gets checked types
test('the declarations type-check a TypeScript consumer', { skip: !node }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'cc-consumer-'));
  // the import path is written with forward slashes: in a string, a Windows path's backslashes would be escapes
  writeFileSync(join(dir, 'use.ts'), `
import { createGenerator, fill, border, shape, text, type Design, type GeneratorConfig } from '${root.replace(/\\/g, '/')}types/index.js';
const config: GeneratorConfig = { palette: { colours: { a: '#000000' } }, layouts: { edge: border({ thickness: 10, slot: 'trim' }), divider: fill('trim') } };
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
  const r = spawnSync(process.execPath, [tsc, '--noEmit', '--strict', '--module', 'NodeNext', '--moduleResolution', 'NodeNext', '--skipLibCheck', join(dir, 'use.ts')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('the package entry exports the documented API; lower-level functions are in moquette/unstable; constants are frozen', async () => {
  const main = await import('../src/index.js'), unstable = await import('../src/unstable.js');
  for (const name of ['paint', 'region', 'fit', 'patternNamed', 'isOpen', 'checkShape', 'hash', 'rng', 'contrast', 'WALLPAPER', 'LATTICES', 'DEFAULT_RULES']) {
    assert.equal(main[name], undefined, `${name} is not in the main entry`);
    assert.ok(unstable[name] !== undefined, `${name} is in moquette/unstable`);
  }
  assert.ok(Object.isFrozen(main.PATTERNS) && Object.isFrozen(main.PATTERNS.dots) && Object.isFrozen(main.SHAPES) && Object.isFrozen(unstable.DEFAULT_RULES));
});
