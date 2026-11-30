// Renders every built-in pattern in real browsers and compares the hashes with test/catalogue.snapshot.json.
// Run in CI: node scripts/browser-snapshot.mjs (needs playwright and its browsers installed).
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium, firefox, webkit } from 'playwright';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const snapshot = JSON.parse(readFileSync(here('../test/catalogue.snapshot.json'), 'utf8'));

// the page renders every built-in pattern at every size, as test/catalogue-render.js does, and returns the SVG strings
const entry = `
import { PATTERNS, PATTERN_SHAPES, patternNamed, isOpen } from ${JSON.stringify(here('../src/catalogue.js'))};
import { paint, region, fit } from ${JSON.stringify(here('../src/patterns.js'))};
const colours = { base: '#1d2a6b', a: '#ff9f1c', b: '#f2ee6a', c: '#e0368a', ink: '#000000' };
const SIZES = [[160, 160], [50, 160], [480, 20], [1200, 300]];
const names = Object.keys(PATTERNS).map((n) => (isOpen(n) ? n + '(triangle)' : n));
window.renders = Object.fromEntries(names.map((name) => [name,
  SIZES.map(([w, h]) => paint(fit(patternNamed(name), w, h), region(0, 0, w, h), { colours, seed: name, id: 'r', patterns: PATTERNS, shapes: PATTERN_SHAPES }))]));
`;
const bundle = (await build({ stdin: { contents: entry, resolveDir: here('.'), loader: 'js' }, bundle: true, write: false, format: 'iife', platform: 'browser' })).outputFiles[0].text;

let failed = 0;
for (const type of [chromium, firefox, webkit]) {
  const browser = await type.launch();
  const page = await browser.newPage();
  await page.addScriptTag({ content: bundle });
  const renders = await page.evaluate(() => window.renders);
  await browser.close();
  for (const [name, svgs] of Object.entries(renders)) {
    const h = createHash('sha256'); for (const s of svgs) h.update(s);
    const got = h.digest('hex').slice(0, 16);
    if (got !== snapshot[name]) { failed++; console.error(`${type.name()}: ${name} is ${got}, expected ${snapshot[name]}`); }
  }
  console.log(`${type.name()}: ${Object.keys(renders).length} patterns checked`);
}
if (failed) process.exit(1);
