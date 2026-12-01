import { lib, svgOf, highlight } from '../.vitepress/render.js';
import { readFileSync } from 'node:fs';

// each built-in pattern's source as written in src/catalogue.js, with the comment lines above it
function sources() {
  const text = readFileSync(new URL('../../src/catalogue.js', import.meta.url), 'utf8');
  const start = 'export const PATTERNS = deepFreeze({';
  const body = text.slice(text.indexOf(start) + start.length, text.indexOf('\n});', text.indexOf(start)));
  const out = {};
  let pending = [], current = null;
  for (const line of body.split('\n')) {
    const key = /^ {2}(?:'([\w-]+)'|(\w+)): /.exec(line);
    if (key) { current = key[1] || key[2]; out[current] = [...pending, line.slice(2)]; pending = []; }
    else if (/^ {2}\/\/ /.test(line)) { pending.push(line.slice(2)); current = null; }
    else if (/^ {2}\/\*/.test(line) || !line.trim()) { pending = []; current = null; }
    else if (current) out[current].push(line.slice(2));
  }
  // the file's two shorthands are written out, so each source reads on its own
  const expand = (code) => code.replace(/\bring4\b/g, "cycle('a', 'b', 'c', 'base')").replace(/shape\(\$,/g, "shape('$motif',");
  return Object.fromEntries(Object.entries(out).map(([k, lines]) => [k, expand(lines.join('\n').replace(/,\s*$/, ''))]));
}

const FILL = { tiles: 'quarter', scatter: 'triangle', brick: 'square', steps: 'circle', mirrored: 'chevron', nested: 'square', ring: 'diamond' };

export default {
  async load() {
    const src = sources();
    return Promise.all(Object.keys(lib.PATTERNS).map(async (name) => {
      const open = lib.isOpen(name);
      const shown = open ? `${name}(${FILL[name] || 'triangle'})` : name;
      const pattern = lib.patternNamed(shown);
      return {
        name, open, shown,
        square: svgOf(pattern, 160, 160, { seed: shown }),
        strip: svgOf(pattern, 480, 24, { seed: shown }),
        source: await highlight(src[name], 'js'),
      };
    }));
  },
};
