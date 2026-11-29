// One page for reviewing the library's output: the alternative generators across their layouts, the site's tapes before
// and after, and every recipe. node examples/review.mjs [out.html]
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import * as joins from './joins.mjs';
import * as alternatives from './alternatives/gallery.mjs';
import * as tapes from './tapes/compare.mjs';
import * as recipes from './gallery.mjs';

const out = process.argv[2] || new URL('./out/review.html', import.meta.url).pathname;
const html = `<title>Composer Review</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
/* layout: three stacked sections divided by heavy rules; the drawings carry the page */
:root { --bg: #e4e6ea; --rule: #111318; --sheet: #d3d6dc; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #16181d; --rule: #000000; --sheet: #23262d; color-scheme: dark } }
:root[data-theme="dark"] { --bg: #16181d; --rule: #000000; --sheet: #23262d; color-scheme: dark }
body { background: var(--bg); margin: 0; }
main { max-width: 1400px; margin: 0 auto; padding-block: 40px 80px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); display: grid; gap: 64px; }
main > section { display: grid; gap: 20px; }
main > section + section { border-top: 6px solid var(--rule); padding-top: 64px; }
${joins.css}
${alternatives.css}
${tapes.css}
${recipes.css}
</style>
<main>
<section>${joins.section()}</section>
<section>${alternatives.section()}</section>
<section>${tapes.section()}</section>
<section>${recipes.section()}</section>
</main>`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`${Math.round(html.length / 1024)} KB → ${out}`);
