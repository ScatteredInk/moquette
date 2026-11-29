// The home page: the wordmark, then three rows of examples (LP covers, book covers, link-preview cards), each drawn by its own
// generator in its own style, and one item followed from its saved look to several layouts.
import { readFileSync } from 'node:fs';
import { lib, fluid } from './.vitepress/render.js';
import { wordmark } from './.vitepress/wordmark.js';

const { split, fill, solid, over, cutout } = lib;
const json = (name) => JSON.parse(readFileSync(new URL(`../examples/${name}.json`, import.meta.url), 'utf8'));
const indigo = json('indigo'), geometric = json('geometric');

// LP covers: a Bauhaus palette, with three sleeve layouts the looks choose between
const LPS = {
  palette: { colours: { red: '#d7261e', blue: '#1f4e9c', yellow: '#f5c518', black: '#161616', white: '#f8f5ee', grey: '#a6a49d', sky: '#8fb8de' }, loud: ['red', 'blue', 'yellow'], ink: '#161616' },
  shapes: ['quarter', 'half', 'circle', 'semi'], outlines: ['circle'],
  patterns: ['quarters', 'checker', 'mondrian', 'tiles', 'target', 'stripes', 'bands', 'sunrise'],
  layouts: { sleeve: {
    record: over(fill('primary'), cutout({ shape: 'circle', size: .74, outline: 'ink', width: 5 }, fill('secondary')), cutout({ shape: 'circle', size: .05, colour: 'ink' })),
    halves: split('x', [[.5, fill('primary')], ['*', fill('secondary')]], { rules: 5 }),
    band: split('y', [[.68, fill('primary')], ['*', fill('secondary')]], { rules: 5 }),
  } },
};
// book covers: the Japanese palette; a patterned top with a window, and a plain panel for the title
const BOOKS = {
  ...indigo,
  layouts: { cover: split('y', [[.62, over(fill('primary'), cutout({ at: [.5, .55], size: .56, outline: 'ink', width: 5 }, fill('secondary')))], ['*', solid('base', { anchor: 'text' })]], { rules: 4 }) },
};
// link-preview cards: the geometric palette; a pattern panel beside the post's title, with a trim strip below it
const CARDS = {
  ...geometric,
  layouts: { card: split('x', [[.4, fill('primary')], ['*', split('y', [['*', solid('base', { anchor: 'text' })], [.1, fill('trim')]], { rules: 5 })]], { rules: 6 }) },
};

const BOOK_TITLES = [['The Paper Garden', 'Ana Moreno'], ['Notes on Weaving', 'Ruth Okafor'], ['Small Hours', 'Jonas Lindqvist'], ['The Lighthouse Year', 'Mei Sato']];
const CARD_TITLES = [['How we rebuilt the search index', 'field notes'], ['A week of bread', 'kitchen diary'], ['Ten maps of the river', 'walks & maps'], ['Why the tram is late', 'city desk']];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** dark or light text, whichever contrasts more with the panel behind it */
const textOn = (hex) => (lib.contrast(hex, '#111111') >= lib.contrast(hex, '#ffffff') ? '#111111' : '#ffffff');

/** add a title, wrapped to fit the anchor box, and a smaller line under it */
function withText(svg, box, title, small, colour, size) {
  const pad = size * .9, perLine = Math.max(8, Math.floor((box.w - 2 * pad) / (size * .56)));
  const lines = [];
  for (const word of title.split(' ')) {
    const last = lines[lines.length - 1];
    if (last && (last + ' ' + word).length <= perLine) lines[lines.length - 1] = last + ' ' + word; else lines.push(word);
  }
  const x = box.x + pad, y = box.y + pad + size;
  const font = 'font-family="Inter, system-ui, sans-serif"';
  const text = lines.map((line, i) => `<text x="${x}" y="${y + i * size * 1.15}" ${font} font-weight="700" font-size="${size}" fill="${colour}">${esc(line)}</text>`).join('')
    + `<text x="${x}" y="${y + (lines.length - 1) * size * 1.15 + size * 1.1}" ${font} font-size="${size * .6}" fill="${colour}" opacity=".8">${esc(small)}</text>`;
  return svg.replace('</svg>', `${text}</svg>`);
}

export default {
  load() {
    let n = 0;
    const id = () => `h${(n++).toString(36)}`;

    const lpGen = lib.createGenerator(LPS);
    const lps = lpGen.compose(Array.from({ length: 4 }, (_, i) => ({ seed: `lp-${i}` })))
      .map((look) => fluid(lpGen.draw(look, 'sleeve', 300, 300, { id: id() }).svg));

    const bookGen = lib.createGenerator(BOOKS);
    const books = bookGen.compose(BOOK_TITLES.map(([t]) => ({ seed: t }))).map((look, i) => {
      const { svg, anchors } = bookGen.draw(look, 'cover', 200, 300, { id: id() });
      return fluid(withText(svg, anchors.text, BOOK_TITLES[i][0], BOOK_TITLES[i][1], textOn(bookGen.hex(look.base)), 14));
    });

    const cardGen = lib.createGenerator(CARDS);
    const cards = cardGen.compose(CARD_TITLES.map(([t]) => ({ seed: t }))).map((look, i) => {
      const { svg, anchors } = cardGen.draw(look, 'card', 1200, 630, { id: id() });
      return fluid(withText(svg, anchors.text, CARD_TITLES[i][0], CARD_TITLES[i][1], textOn(cardGen.hex(look.base)), 72));
    });

    // one item, followed through: its saved look, then the same look in several layouts
    const gen = lib.createGenerator(indigo), sizes = indigo.sizes;
    const [look] = gen.compose([{ seed: 'how-to-build-a-kite' }]);
    const one = [['poster', 150], ['card-front', 250], ['tile', 150], ['badge', 120], ['favicon', 32]]
      .map(([layout, width]) => { const [w, h] = sizes[layout]; return { layout, width, svg: fluid(gen.draw(look, layout, w, h, { id: id() }).svg) }; });
    const divider = fluid(gen.draw(look, 'divider', 800, 18, { id: id() }).svg);
    const record = ['base', 'accents', 'patterns', 'shapes', 'variant'].map((k) => `${k}: ${k === 'accents' ? `[${look[k].join(', ')}]` : typeof look[k] === 'object' ? `{ ${Object.entries(look[k]).map(([a, b]) => `${a}: ${b}`).join(', ')} }` : look[k]}`).join('\n');

    return { mark: wordmark({ id: 'hero' }), lps, books, cards, one, divider, record };
  },
};
