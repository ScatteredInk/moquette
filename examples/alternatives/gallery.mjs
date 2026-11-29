// Each generator's looks across all of its layouts, one row per look.
// node examples/alternatives/gallery.mjs [out.html]
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createGenerator } from '../../src/index.js';
import { INDIGO, GEOMETRIC, SIZES } from './index.js';

const out = process.argv[2] || new URL('../out/alternatives.html', import.meta.url).pathname;
const rows = [INDIGO, GEOMETRIC].map((config, g) => {
  const gen = createGenerator(config);
  const looks = gen.compose(Array.from({ length: 5 }, (_, i) => ({ seed: `${g}-item-${i}` })));
  return looks.map((L, i) => {
    const art = (name) => { const [w, h] = SIZES[name]; return `<div class="${name}">${gen.draw(L, name, w, h, { id: `g${g}l${i}${name}` }).svg.replace(/ width="\d+" height="\d+"/, '')}</div>`; };
    return `<div class="row">${art('poster')}${art('page-edge')}<div class="col">${art('card-front')}${art('card-back')}</div><div class="col">${art('badge')}<div class="pair">${art('favicon')}${art('favicon').replace('class="favicon"', 'class="favicon small"')}</div></div>${art('tile')}<div class="wide">${art('banner')}${art('divider')}</div></div>`;
  }).join('');
});

const html = `<title>Alternative Layouts</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
/* layout: one row per look; each row shows every layout the generator has */
:root { --bg: #e4e6ea; --rule: #111318; --sheet: #d3d6dc; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #16181d; --rule: #000000; --sheet: #23262d; color-scheme: dark } }
:root[data-theme="dark"] { --bg: #16181d; --rule: #000000; --sheet: #23262d; color-scheme: dark }
body { background: var(--bg); margin: 0; }
main { max-width: 1400px; margin: 0 auto; padding-block: 40px 80px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); display: grid; gap: 64px; }
section { display: grid; gap: 16px; }
svg { display: block; width: 100%; height: auto; }
.row { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; padding: 16px; background: var(--sheet); }
.col { display: grid; gap: 12px; width: 170px; }
.poster, .page-edge { width: 150px; }
.tile { width: 160px; }
.badge { width: 120px; }
.pair { display: flex; gap: 12px; align-items: flex-end; }
.favicon { width: 32px; } .favicon.small { width: 16px; }
.wide { display: grid; gap: 12px; flex: 1 1 360px; min-width: 0; }
.poster, .card-front, .card-back, .tile, .favicon, .banner, .divider { outline: 2px solid var(--rule); }
</style>
<main>${rows.map((r) => `<section>${r}</section>`).join('')}</main>`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`${Math.round(html.length / 1024)} KB → ${out}`);
