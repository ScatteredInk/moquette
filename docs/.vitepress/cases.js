// The use cases shown on the home page and the examples pages: the items, and how each set is drawn.
import { loadExample, fluid, lib } from './render.js';

// the four releases shown are pinned designs, chosen from a longer run of the series
const design = (base, accents, primary, sleeve, variant) => ({ base, accents, patterns: { primary, secondary: 'grille', grooves: 'grooves' }, layouts: { sleeve }, variant });
export const RECORDS = [
  ['Second Shift', 'Clarice Odom', design('pink', ['teal', 'brick', 'chocolate'], 'wave', 'right', 377890)],
  ['Telephone Exchange', 'Bev Lowery & Co.', design('plum', ['sky', 'tan', 'burnt'], 'rainbow', 'right', 446444)],
  ['For Auntie Lorna', 'Winston Abara Quintet', design('burnt', ['denim', 'chocolate', 'pink'], 'petals', 'right', 922094)],
  ['Low Tide at Margate', 'Gerald Pike Trio', design('cream', ['forest', 'denim', 'pink'], 'arches', 'left', 844601)],
];
// the four books shown are pinned designs
const book = (base, ink, primary, variant) => ({ base, accents: [ink], patterns: { primary }, variant });
export const BOOKS = [
  ['Feedback', 'Edwin Saar', book('black', 'federal', 'rays', 650538)],
  ['Many Hands', 'Hanna Kroll', book('red', 'blue', 'squares', 815629)],
  ['How Ideas Spread', 'Mila Ferrante', book('burgundy', 'teal', 'targets', 396148)],
  ['Open Standards', 'Lena Moravec', book('federal', 'orange', 'moire', 348652)],
];
// the four posts shown are pinned designs; three carry a photo (Unsplash), shown in duotone
const post = (base, accents, primary, variant) => ({ base, accents, patterns: { primary, photo: 'blank', mark: 'badge' }, variant });
export const POSTS = [
  ['A night shift with the route setters', 'xpkVVBbVk9U', post('blue', ['tangerine', 'cyan', 'white'], 'route', 563004)],
  ['Ten problems that taught me to read a wall', 'XSEazbZB0WY', post('cyan', ['pink', 'white', 'night'], 'macro', 601889)],
  ['What chalk actually does to your skin', 'ZHsG61qr5ak', post('violet', ['pink', 'lime', 'night'], 'volumes', 376057)],
  ['Should the grades go on the wall at all?', null, post('green', ['violet', 'stone', 'lime'], 'route', 78977)],
];
// the four tea cartons shown are pinned designs; each tea's text fills the faces of its carton
const tea = (name, kind, origin, notes, [dose, temp, time], base, ink, primary, variant) => ({
  design: { base, accents: [ink], patterns: { primary }, variant },
  text: {
    brand: 'Ostra', weight: '100 g', name, kind, origin, notes, dose, temp, time,
    ingredients: `${kind} from ${origin}.`, maker: 'Ostra, Lund, Sweden',
    about: 'Blended in small batches and packed the same week.',
    batch: `Batch ${variant}`, best: 'Best before 11 2027',
  },
});
export const PACKS = [
  tea('Hojicha', 'Roasted green tea', 'Kyoto, Japan', 'Toasted rice, caramel', ['3 g to 250 ml', '90 °C', '2 minutes'], 'rose', 'rust', 'weave', 4103),
  tea('Morning', 'Black tea', 'Assam and Ceylon', 'Malt, honey, cocoa', ['3 g to 250 ml', '95 °C', '4 minutes'], 'slate', 'navy', 'graph', 4101),
  tea('Bergamot', 'Black tea', 'Ceylon with bergamot oil', 'Citrus, bright', ['3 g to 250 ml', '95 °C', '3 minutes'], 'stone', 'navy', 'pinstripe', 4105),
  tea('Pine Smoke', 'Black tea', 'Lapsang souchong, Fujian', 'Smoke, resin, longan', ['3 g to 250 ml', '95 °C', '3 minutes'], 'pine', 'oat', 'pane', 4107),
];
export const SITE = 'Problems';
const BASE = process.env.DOCS_BASE || '/moquette/';

let n = 0;
const id = (p) => `${p}${(n++).toString(36)}`;

/** each record: its sleeve and its disc, drawn from one design */
export function records() {
  const config = loadExample('label'), gen = lib.createGenerator(config);
  return gen.compose(RECORDS.map(([title, , pinned]) => ({ seed: title, pinned }))).map((design, i) => {
    const text = { title: RECORDS[i][0], artist: RECORDS[i][1] };
    return { title: text.title, design,
      sleeve: fluid(gen.draw(design, 'sleeve', ...config.sizes.sleeve, { text, id: id('rs') }).svg),
      disc: fluid(gen.draw(design, 'disc', ...config.sizes.disc, { text, id: id('rd') }).svg) };
  });
}
/** each book: its cover and its spine */
export function books() {
  const config = loadExample('press'), gen = lib.createGenerator(config);
  return gen.compose(BOOKS.map(([title, , pinned]) => ({ seed: title, pinned }))).map((design, i) => {
    const text = { title: BOOKS[i][0], author: BOOKS[i][1] };
    return { title: text.title, design,
      cover: fluid(gen.draw(design, 'cover', ...config.sizes.cover, { text, id: id('bc'), minCell: 6 }).svg),
      spine: fluid(gen.draw(design, 'spine', ...config.sizes.spine, { text, id: id('bs'), minCell: 6 }).svg) };
  });
}
/** each post in the four formats a publisher needs, from one design; and the site's mark */
export const FORMATS = ['card', 'square', 'story', 'banner'];
export function posts() {
  const config = loadExample('social'), gen = lib.createGenerator(config);
  return gen.compose(POSTS.map(([title, , pinned]) => ({ seed: title, pinned }))).map((design, i) => {
    const [title, photo] = POSTS[i];
    const opts = { text: { title, site: SITE }, params: { photo: !!photo }, content: photo ? { photo: `${BASE}photos/${photo}.jpg` } : {} };
    return { title, design, ...Object.fromEntries(FORMATS.map((f) => [f, fluid(gen.draw(design, f, ...config.sizes[f], { ...opts, id: id(`p${f[0]}`) }).svg)])) };
  });
}
/** the site's mark */
export function mark() {
  const config = loadExample('social'), gen = lib.createGenerator(config);
  const design = { base: 'blue', accents: ['pink', 'lime', 'night'], patterns: { primary: 'route', photo: 'blank', mark: 'badge' }, variant: 1 };
  return fluid(gen.draw(design, 'mark', ...config.sizes.mark, { text: { initial: SITE[0] }, id: id('pm') }).svg);
}

/** each tea's carton: one SVG per face and flap, all drawn from the tea's design */
export const FACES = ['front', 'back', 'sideL', 'sideR', 'lid', 'base', 'tuck', 'dust', 'glue'];
export function packs() {
  const config = loadExample('packaging'), gen = lib.createGenerator(config);
  return gen.compose(PACKS.map(({ text, design }) => ({ seed: text.name, pinned: design }))).map((design, i) => {
    const { text } = PACKS[i];
    const face = (f) => fluid(gen.draw(design, f, ...config.sizes[f], { text, id: id('k'), preserveAspectRatio: 'none' }).svg).replace('<svg ', '<svg aria-hidden="true" ');
    return { title: text.name, label: `${text.name}, ${text.kind.toLowerCase()}`, design, html: carton(face) };
  });
}
/**
 * The carton's markup: each face in a box that turns about the edge it shares with its parent (see custom.css, "tea cartons").
 * The front holds the lid, both walls and, through the right wall, the back; flaps hang off the faces they fold from.
 */
function carton(face) {
  const f = (cls, svg, kids = '') => `<div class="cf cf-${cls}"><div class="cf-o">${svg}</div><div class="cf-i"></div><div class="cf-sh"></div>${kids}</div>`;
  const dusts = () => f('dust', face('dust')) + f('dust cf-b', face('dust'));
  const body = f('front', face('front'),
    f('lid', face('lid'), f('tuck', face('tuck'))) +
    f('sideL', face('sideL'), dusts() + f('glue', face('glue'))) +
    f('sideR', face('sideR'), dusts() + f('back', face('back'), f('base', face('base'), f('tuck cf-b', face('tuck'))))));
  return `<div class="carton-stage"><div class="carton-floor"></div><div class="carton-rig">${body}</div></div>`;
}
