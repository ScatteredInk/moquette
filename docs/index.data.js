// The home page: a wall of generated artwork in several styles, and one item followed from its look to several layouts.
import { readFileSync } from 'node:fs';
import { lib, fluid } from './.vitepress/render.js';
import { LAYOUTS as TAPE_LAYOUTS, PATTERNS as TAPE_PATTERNS, OUTLINES as TAPE_OUTLINES } from '../examples/tapes/index.js';

const json = (name) => JSON.parse(readFileSync(new URL(`../examples/${name}.json`, import.meta.url), 'utf8'));
const indigo = json('indigo'), geometric = json('geometric');
const { layouts, sizes } = indigo;   // the nine shared layouts: poster, card, badge, tile, banner, divider …

// two more styles, made for this page from the same layouts
const STYLES = {
  indigo,
  geometric,
  bauhaus: {
    palette: { colours: { red: '#d7261e', blue: '#1f4e9c', yellow: '#f5c518', black: '#161616', white: '#f4f1ea', grey: '#a6a49d', sky: '#8fb8de' }, loud: ['red', 'blue', 'yellow'], ink: '#161616' },
    shapes: ['quarter', 'half', 'circle', 'semi'], outlines: ['circle', 'square'],
    patterns: ['quarters', 'checker', 'mondrian', 'tiles', 'split', 'target', 'stripes', 'bands'], layouts, sizes,
  },
  confetti: {
    palette: { colours: { mint: '#86e3c3', pink: '#ff8fb1', lemon: '#f2ee6a', lilac: '#b9a2ff', peach: '#ffc8a2', navy: '#1d2a6b', cream: '#fff8ec', coral: '#ff6f59' }, loud: ['pink', 'coral', 'navy'], ink: '#1d2a6b' },
    shapes: ['triangle', 'circle', 'diamond', 'star(5,2)', 'semi'], outlines: ['circle', 'arch', 'star(8,2)'],
    patterns: ['scatter', 'truchet', 'dots', 'scales', 'zigzag', 'steps', 'burst', 'ring'], layouts, sizes,
  },
};

// the tapes: the side-projects site's covers, drawn as spine and face
const TAPES = {
  palette: {
    colours: { red: '#e8402a', vermilion: '#ff6a13', orange: '#ff9f1c', yellow: '#ffd23f', lemon: '#f2ee6a', lime: '#9bd645', green: '#1f9e5a', teal: '#0fa3a3', cyan: '#3ec6e0', blue: '#2b59c3', navy: '#1d2a6b', violet: '#6a3fb5', magenta: '#e0368a', pink: '#ff8fb1', peach: '#ffc8a2', mint: '#86e3c3', lilac: '#b9a2ff', coolgrey: '#a3adbb', warmgrey: '#bcb0a2', white: '#ffffff' },
    loud: ['red', 'vermilion', 'orange', 'yellow', 'magenta', 'blue', 'green', 'violet', 'teal', 'cyan', 'lime'], ink: '#000000',
  },
  layouts: TAPE_LAYOUTS, patterns: TAPE_PATTERNS, outlines: TAPE_OUTLINES,
};

// the layouts shown on the wall, in turn; banners go in a strip of their own below it
const ON_WALL = ['poster', 'tile', 'badge', 'card-front', 'tile', 'poster', 'card-back', 'badge', 'tile'];

export default {
  load() {
    let n = 0;
    const id = () => `w${(n++).toString(36)}`;
    const wall = [], banners = [];
    const names = Object.keys(STYLES);
    names.forEach((style, s) => {
      const gen = lib.createGenerator(STYLES[style]);
      const looks = gen.compose(Array.from({ length: 10 }, (_, i) => ({ seed: `wall-${style}-${i}` })));
      looks.forEach((look, i) => {
        if (i === 9) { banners.push(fluid(gen.draw(look, 'banner', 1500, 300, { id: id() }).svg)); return; }
        const layout = ON_WALL[(i + s * 2) % ON_WALL.length], [w, h] = sizes[layout];
        wall.push({ style, layout, svg: fluid(gen.draw(look, layout, w, h, { id: id() }).svg) });
      });
    });
    // interleave the styles so the wall mixes them
    const mixed = [];
    for (let i = 0; i < 9; i++) for (let s = 0; s < names.length; s++) mixed.push(wall[s * 9 + i]);

    const tapes = lib.createGenerator(TAPES);
    const shelf = tapes.compose(Array.from({ length: 14 }, (_, i) => ({ seed: `shelf-${i}` })))
      .map((look) => fluid(tapes.draw(look, 'spine', 60, 300, { id: id(), preserveAspectRatio: 'none' }).svg));

    // one item, followed through: its saved look, then the same look in several layouts
    const gen = lib.createGenerator(STYLES.indigo);
    const [look] = gen.compose([{ seed: 'how-to-build-a-kite' }]);
    const one = [['poster', 150], ['card-front', 250], ['tile', 150], ['badge', 120], ['favicon', 32]]
      .map(([layout, width]) => { const [w, h] = sizes[layout]; return { layout, width, svg: fluid(gen.draw(look, layout, w, h, { id: id() }).svg) }; });
    const divider = fluid(gen.draw(look, 'divider', 800, 18, { id: id() }).svg);
    const record = ['base', 'accents', 'patterns', 'shapes', 'variant'].map((k) => `${k}: ${k === 'accents' ? `[${look[k].join(', ')}]` : typeof look[k] === 'object' ? `{ ${Object.entries(look[k]).map(([a, b]) => `${a}: ${b}`).join(', ')} }` : look[k]}`).join('\n');

    return { wall: mixed, banners, shelf, one, divider, record };
  },
};
