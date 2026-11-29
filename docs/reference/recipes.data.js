import { lib, svgOf, highlight } from '../.vitepress/render.js';
import { readFileSync } from 'node:fs';

// each recipe's source as written in src/recipes.js, with the comment lines above it
function sources() {
  const text = readFileSync(new URL('../../src/recipes.js', import.meta.url), 'utf8');
  const body = text.slice(text.indexOf('export const RECIPES = {') + 'export const RECIPES = {'.length, text.indexOf('\n};', text.indexOf('export const RECIPES = {')));
  const out = {};
  let pending = [], current = null;
  for (const line of body.split('\n')) {
    const key = /^  (?:'([\w-]+)'|(\w+)): /.exec(line);
    if (key) { current = key[1] || key[2]; out[current] = [...pending, line.slice(2)]; pending = []; }
    else if (/^  \/\/ /.test(line)) { pending.push(line.slice(2)); current = null; }
    else if (/^  \/\*/.test(line) || !line.trim()) { pending = []; current = null; }
    else if (current) out[current].push(line.slice(2));
  }
  return Object.fromEntries(Object.entries(out).map(([k, lines]) => [k, lines.join('\n').replace(/,\s*$/, '')]));
}

const FILL = { tiles: 'quarter', scatter: 'triangle', brick: 'square', steps: 'circle', mirrored: 'chevron', nested: 'square', ring: 'diamond' };

export default {
  async load() {
    const src = sources();
    return Promise.all(Object.keys(lib.RECIPES).map(async (name) => {
      const open = lib.isOpen(name);
      const shown = open ? `${name}(${FILL[name] || 'triangle'})` : name;
      const pattern = lib.recipe(shown);
      return {
        name, open, shown,
        square: svgOf(pattern, 160, 160, { seed: shown }),
        strip: svgOf(pattern, 480, 24, { seed: shown }),
        source: await highlight(src[name], 'js'),
      };
    }));
  },
};
