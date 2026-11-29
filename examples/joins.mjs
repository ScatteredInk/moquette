// Ways a border's strips can meet at the corners, drawn for a few looks so they can be compared. Used by examples/review.mjs.
import { createGenerator, border } from '../src/index.js';
import { INDIGO, GEOMETRIC } from './alternatives/index.js';

const JOINS = { mitre: { join: 'mitre' }, butt: { join: 'butt' }, colour: { join: 'corner', corner: 'a' }, pattern: { join: 'corner', corner: 'pattern' } };
const layouts = Object.fromEntries(Object.entries(JOINS).map(([k, o]) => [k, border({ t: 24, role: 'trim', ...o })]));
const W = 300, H = 210;

export function section() {
  const rows = [];
  [[INDIGO, [0, 2]], [GEOMETRIC, [1, 3]]].forEach(([config, picks], g) => {
    const gen = createGenerator({ ...config, layouts });
    const looks = gen.compose(Array.from({ length: 4 }, (_, i) => ({ seed: `joins-${g}-${i}` })));
    for (const i of picks) {
      const L = looks[i];
      rows.push(`<div class="jn-row">${Object.keys(JOINS).map((k) => {
        const svg = gen.draw(L, k, W, H, { id: `jn${g}${i}${k}` }).svg.replace(/ width="\d+" height="\d+"/, '');
        const corner = svg.replace(/viewBox="[^"]*"/, `viewBox="0 0 70 70"`).replace(/id="jn/g, 'id="jz').replace(/#jn/g, '#jz');
        return `<div class="jn-cell"><div class="jn-full">${svg}</div><div class="jn-corner">${corner}</div></div>`;
      }).join('')}</div>`);
    }
  });
  return rows.join('');
}
export const css = `.jn-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 16px; padding: 16px; background: var(--sheet); }
.jn-cell { display: grid; grid-template-columns: minmax(0, 1fr) 90px; gap: 10px; align-items: start; }
.jn-cell svg { display: block; width: 100%; height: auto; }
.jn-corner { outline: 2px solid var(--rule); }`;
