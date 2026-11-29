// The three use cases shown on the home page and the examples pages: the items, and how each set is drawn.
import { loadExample, fluid, lib } from './render.js';

// the four releases shown are pinned looks, chosen from a longer run of the series
const look = (base, accents, primary, sleeve, variant) => ({ base, accents, patterns: { primary, secondary: 'grille', grooves: 'grooves' }, layouts: { sleeve }, variant });
export const RECORDS = [
  ['Second Shift', 'Clarice Odom', look('pink', ['teal', 'brick', 'chocolate'], 'wave', 'right', 377890)],
  ['Telephone Exchange', 'Bev Lowery & Co.', look('plum', ['sky', 'tan', 'burnt'], 'rainbow', 'right', 446444)],
  ['For Auntie Lorna', 'Winston Abara Quintet', look('burnt', ['denim', 'chocolate', 'pink'], 'petals', 'right', 922094)],
  ['Low Tide at Margate', 'Gerald Pike Trio', look('cream', ['forest', 'denim', 'pink'], 'arches', 'left', 844601)],
];
// the four books shown are pinned looks
const book = (base, ink, primary, variant) => ({ base, accents: [ink], patterns: { primary }, variant });
export const BOOKS = [
  ['Feedback', 'Edwin Saar', book('black', 'federal', 'rays', 650538)],
  ['Many Hands', 'Hanna Kroll', book('red', 'blue', 'squares', 815629)],
  ['How Ideas Spread', 'Mila Ferrante', book('burgundy', 'teal', 'targets', 396148)],
  ['Open Standards', 'Lena Moravec', book('federal', 'orange', 'moire', 348652)],
];
// the four posts shown are pinned looks; three carry a photo (Unsplash), shown in duotone
const post = (base, accents, primary, variant) => ({ base, accents, patterns: { primary, photo: 'blank', mark: 'badge' }, variant });
export const POSTS = [
  ['A night shift with the route setters', 'xpkVVBbVk9U', post('blue', ['tangerine', 'cyan', 'white'], 'route', 563004)],
  ['Ten problems that taught me to read a wall', 'XSEazbZB0WY', post('cyan', ['pink', 'white', 'night'], 'macro', 601889)],
  ['What chalk actually does to your skin', 'ZHsG61qr5ak', post('violet', ['pink', 'lime', 'night'], 'volumes', 376057)],
  ['Should the grades go on the wall at all?', null, post('green', ['violet', 'stone', 'lime'], 'route', 78977)],
];
export const SITE = 'Problems';
const BASE = process.env.DOCS_BASE || '/cover-composer/';

let n = 0;
const id = (p) => `${p}${(n++).toString(36)}`;

/** each record: its sleeve and its disc, drawn from one look */
export function records() {
  const config = loadExample('label'), gen = lib.createGenerator(config);
  return gen.compose(RECORDS.map(([title, , pinned]) => ({ seed: title, pinned }))).map((look, i) => {
    const text = { title: RECORDS[i][0], artist: RECORDS[i][1] };
    return { title: text.title, look,
      sleeve: fluid(gen.draw(look, 'sleeve', ...config.sizes.sleeve, { text, id: id('rs') }).svg),
      disc: fluid(gen.draw(look, 'disc', ...config.sizes.disc, { text, id: id('rd') }).svg) };
  });
}
/** each book: its cover and its spine */
export function books() {
  const config = loadExample('press'), gen = lib.createGenerator(config);
  return gen.compose(BOOKS.map(([title, , pinned]) => ({ seed: title, pinned }))).map((look, i) => {
    const text = { title: BOOKS[i][0], author: BOOKS[i][1] };
    return { title: text.title, look,
      cover: fluid(gen.draw(look, 'cover', ...config.sizes.cover, { text, id: id('bc'), minCell: 6 }).svg),
      spine: fluid(gen.draw(look, 'spine', ...config.sizes.spine, { text, id: id('bs'), minCell: 6 }).svg) };
  });
}
/** each post in the four formats a publisher needs, from one look; and the site's mark */
export const FORMATS = ['card', 'square', 'story', 'banner'];
export function posts() {
  const config = loadExample('social'), gen = lib.createGenerator(config);
  return gen.compose(POSTS.map(([title, , pinned]) => ({ seed: title, pinned }))).map((look, i) => {
    const [title, photo] = POSTS[i];
    const opts = { text: { title, site: SITE }, params: { photo: !!photo }, content: photo ? { photo: `${BASE}photos/${photo}.jpg` } : {} };
    return { title, look, ...Object.fromEntries(FORMATS.map((f) => [f, fluid(gen.draw(look, f, ...config.sizes[f], { ...opts, id: id(`p${f[0]}`) }).svg)])) };
  });
}
/** the site's mark */
export function mark() {
  const config = loadExample('social'), gen = lib.createGenerator(config);
  const look = { base: 'blue', accents: ['pink', 'lime', 'night'], patterns: { primary: 'route', photo: 'blank', mark: 'badge' }, variant: 1 };
  return fluid(gen.draw(look, 'mark', ...config.sizes.mark, { text: { initial: SITE[0] }, id: id('pm') }).svg);
}
