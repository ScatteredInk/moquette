// Each generator's designs across all of its layouts, one row per design.
// Used by examples/review.mjs.
import { createGenerator } from "../../src/index.js";
import { INDIGO, GEOMETRIC, SIZES } from "./index.js";

/** one row per design, every layout the generator has */
export function section() {
  const rows = [INDIGO, GEOMETRIC].map((config, g) => {
    const gen = createGenerator(config);
    const designs = gen
      .compose(Array.from({ length: 5 }, (_, i) => ({ id: `${g}-item-${i}` })))
      .collection.map((item) => item.design);
    return designs
      .map((L, i) => {
        const art = (name) => {
          const [w, h] = SIZES[name];
          return `<div class="${name}">${gen.draw(L, name, w, h, { id: `g${g}l${i}${name}` }).svg.replace(/ width="\d+" height="\d+"/, "")}</div>`;
        };
        return `<div class="alt-row">${art("poster")}${art("page-edge")}<div class="alt-col">${art("card-front")}${art("card-back")}</div><div class="alt-col">${art("badge")}<div class="alt-pair">${art("favicon")}${art("favicon").replace('class="favicon"', 'class="favicon small"')}</div></div>${art("tile")}<div class="alt-wide">${art("banner")}${art("divider")}</div></div>`;
      })
      .join("");
  });

  return rows.map((r) => `<div class="alt-gen">${r}</div>`).join("");
}
export const css = `.alt-gen { display: grid; gap: 16px; }
.alt-gen svg { display: block; width: 100%; height: auto; }
.alt-row { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; padding: 16px; background: var(--sheet); }
.alt-col { display: grid; gap: 12px; width: 170px; }
.alt-row .poster { width: 150px; } .alt-row .page-edge { width: 280px; }
.alt-row .tile { width: 160px; }
.alt-row .badge { width: 120px; }
.alt-pair { display: flex; gap: 12px; align-items: flex-end; }
.alt-row .favicon { width: 32px; } .alt-row .favicon.small { width: 16px; }
.alt-wide { display: grid; gap: 12px; flex: 1 1 360px; min-width: 0; }
.alt-row .poster, .alt-row .card-front, .alt-row .card-back, .alt-row .tile, .alt-row .favicon, .alt-row .banner, .alt-row .divider { outline: 2px solid var(--rule); }`;
