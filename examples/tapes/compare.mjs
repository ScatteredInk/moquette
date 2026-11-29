// Today's tapes (src/legacy) beside the same looks migrated and drawn by the composer.
// Used by examples/review.mjs.
import { createGenerator as createLegacy } from '../../src/legacy/index.js';
import { createTapes } from './index.js';
import { migrateCover } from './migrate.js';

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

const shelf = (svgs) => `<div class="cmp-shelf">${svgs.map((x) => `<div class="cmp-spine">${x}</div>`).join('')}</div>`;

/** today's shelf over the composer's, then pairs of faces, a frame pair and a header pair */
export function section() {
  return `${shelf(old.map((L) => legacy.spine(L, 60, 300)))}
${shelf(migrated.map((L) => tapes.spine(L, 60, 300)))}
<div class="cmp-pairs">${old.slice(0, 6).map((L, i) => `<div class="cmp-pair"><div>${legacy.face(L, 200, 320).svg}</div><div>${tapes.face(migrated[i], 200, 320).svg}</div></div>`).join('')}</div>
<div class="cmp-wide"><div>${legacy.frame(old[0], 400, 240)}</div><div>${tapes.frame(migrated[0], 400, 240)}</div></div>
<div class="cmp-head">${legacy.header(old[0], 1200, 220)}</div>
<div class="cmp-head">${tapes.header(migrated[0], 1200, 220)}</div>`;
}
export const css = `.cmp-shelf { display: flex; gap: 6px; padding: 14px 14px 0; background: var(--sheet); border-bottom: 10px solid var(--rule); overflow-x: auto; }
.cmp-shelf svg, .cmp-pair svg, .cmp-wide svg, .cmp-head svg { display: block; width: 100%; height: 100%; }
.cmp-spine { flex: 0 0 auto; width: 48px; height: 240px; outline: 2px solid var(--rule); }
.cmp-pairs { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 20px; }
.cmp-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.cmp-pair > div { aspect-ratio: 200 / 320; outline: 2px solid var(--rule); }
.cmp-wide { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.cmp-wide > div { aspect-ratio: 400 / 240; }
.cmp-head { aspect-ratio: 1200 / 220; outline: 2px solid var(--rule); }
@media (max-width: 600px) { .cmp-wide { grid-template-columns: 1fr; } }`;
