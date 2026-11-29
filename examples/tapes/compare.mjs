// Today's tapes (src/legacy) beside the same looks migrated and drawn by the composer.
// node examples/tapes/compare.mjs [out.html]
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createGenerator as createLegacy } from '../../src/legacy/index.js';
import { createTapes } from './index.js';
import { migrateCover } from './migrate.js';

const out = process.argv[2] || new URL('../out/tapes.html', import.meta.url).pathname;
const palette = {
  colours: {
    red: '#e8402a', vermilion: '#ff6a13', orange: '#ff9f1c', yellow: '#ffd23f', lemon: '#f2ee6a', lime: '#9bd645', green: '#1f9e5a', teal: '#0fa3a3',
    cyan: '#3ec6e0', blue: '#2b59c3', navy: '#1d2a6b', violet: '#6a3fb5', magenta: '#e0368a', pink: '#ff8fb1', peach: '#ffc8a2', mint: '#86e3c3',
    lilac: '#b9a2ff', coolgrey: '#a3adbb', warmgrey: '#bcb0a2', white: '#ffffff',
  },
  loud: ['red', 'vermilion', 'orange', 'yellow', 'magenta', 'blue', 'green', 'violet', 'teal', 'cyan', 'lime'], ink: '#000000',
};
const legacy = createLegacy(palette), tapes = createTapes(palette);
// the site's saved cover first, then a run of generated ones, as the site composes them
const posts = [{ seed: 'consectetur-adipiscing', pinned: { base: 'orange', accents: ['violet', 'white', 'lemon'], motifs: { top: 'circle', bottom: 'split', band: 'quarters', window: 'circle' }, shape: 'circle', variant: 993049 } },
  ...Array.from({ length: 11 }, (_, i) => ({ seed: `post-${i}` }))];
const old = legacy.compose(posts);
const migrated = tapes.compose(old.map((L, i) => ({ seed: posts[i].seed, pinned: migrateCover({ base: L.base, accents: L.accents, motifs: L.motifs, shape: L.shape, variant: L.variant }) })));

const shelf = (svgs) => `<div class="shelf">${svgs.map((s) => `<div class="spine">${s}</div>`).join('')}</div>`;
const html = `<title>Tapes Compared</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
/* layout: today's shelf over the composer's, then pairs of faces, frames and headers */
:root { --bg: #e4e6ea; --rule: #111318; --shelf: #c9ccd3; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #16181d; --rule: #000000; --shelf: #23262d; color-scheme: dark } }
:root[data-theme="dark"] { --bg: #16181d; --rule: #000000; --shelf: #23262d; color-scheme: dark }
body { background: var(--bg); margin: 0; }
main { max-width: 1240px; margin: 0 auto; padding-block: 40px 80px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); display: grid; gap: 20px; }
svg { display: block; width: 100%; height: 100%; }
.shelf { display: flex; gap: 6px; padding: 14px 14px 0; background: var(--shelf); border-bottom: 10px solid var(--rule); overflow-x: auto; }
.spine { flex: 0 0 auto; width: 48px; height: 240px; outline: 2px solid var(--rule); }
.pairs { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 20px; }
.pair { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.pair > div { aspect-ratio: 200 / 320; outline: 2px solid var(--rule); }
.wide { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.wide > div { aspect-ratio: 400 / 240; }
.head { aspect-ratio: 1200 / 220; outline: 2px solid var(--rule); }
@media (max-width: 600px) { .wide { grid-template-columns: 1fr; } }
</style>
<main>
${shelf(old.map((L) => legacy.spine(L, 60, 300)))}
${shelf(migrated.map((L) => tapes.spine(L, 60, 300)))}
<div class="pairs">${old.slice(0, 6).map((L, i) => `<div class="pair"><div>${legacy.face(L, 200, 320).svg}</div><div>${tapes.face(migrated[i], 200, 320).svg}</div></div>`).join('')}</div>
<div class="wide"><div>${legacy.frame(old[0], 400, 240)}</div><div>${tapes.frame(migrated[0], 400, 240)}</div></div>
<div class="head">${legacy.header(old[0], 1200, 220)}</div>
<div class="head">${tapes.header(migrated[0], 1200, 220)}</div>
</main>`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`${Math.round(html.length / 1024)} KB → ${out}`);
