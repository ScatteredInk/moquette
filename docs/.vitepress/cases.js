// The three use cases shown on the home page and the examples pages: the items, and how each set is drawn.
import { loadExample, fluid, lib } from './render.js';

// the four releases shown are pinned looks, chosen from a longer run of the series
const look = (base, accents, primary, sleeve, variant) => ({ base, accents, patterns: { primary, secondary: 'grille', grooves: 'grooves' }, layouts: { sleeve }, variant });
export const RECORDS = [
  ['Second Shift', 'Clarice Odom', look('pink', ['teal', 'brick', 'chocolate'], 'wave', 'right', 377890)],
  ['For Auntie Lorna', 'Winston Abara Quintet', look('burnt', ['denim', 'chocolate', 'pink'], 'petals', 'right', 922094)],
  ['Telephone Exchange', 'Bev Lowery & Co.', look('plum', ['sky', 'tan', 'burnt'], 'rainbow', 'right', 446444)],
  ['Low Tide at Margate', 'Gerald Pike Trio', look('cream', ['forest', 'denim', 'pink'], 'arches', 'left', 844601)],
];
export const BOOKS = [['The Paper Garden', 'Ana Moreno'], ['Notes on Weaving', 'Ruth Okafor'], ['Small Hours', 'Jonas Lindqvist'], ['The Lighthouse Year', 'Mei Sato']];
// the rest of the list, on the shelf only
export const SHELF = [['A Field Guide to Fog', 'Iris Delacroix'], ['The Glass Orchard', 'Tomás Vey'], ['Winter Letters', 'Hanne Brask'], ['The Salt Road', 'Oyelaran Adé'], ['Quiet Machines', 'Lena Park'], ['Harbour Lights', 'Edith Crane'], ['The Copper Year', 'Samir Haddad'], ['After the Flood', 'Nell Ashby']];
export const POSTS = [['How we rebuilt the search index', 'field notes'], ['A week of bread', 'kitchen diary'], ['Ten maps of the river', 'walks & maps'], ['Why the tram is late', 'city desk']];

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
/** each book: its cover and its spine; the shelf holds the whole list */
export function books() {
  const config = loadExample('press'), gen = lib.createGenerator(config), list = [...BOOKS, ...SHELF];
  return gen.compose(list.map(([title]) => ({ seed: title }))).map((look, i) => ({
    title: list[i][0], look, onShelfOnly: i >= BOOKS.length,
    cover: i < BOOKS.length ? fluid(gen.draw(look, 'cover', ...config.sizes.cover, { text: { title: list[i][0], author: list[i][1] }, id: id('bc') }).svg) : '',
    spine: fluid(gen.draw(look, 'spine', ...config.sizes.spine, { text: { title: list[i][0] }, id: id('bs') }).svg),
  }));
}
/** each post: its link-preview card and its avatar */
export function posts() {
  const config = loadExample('social'), gen = lib.createGenerator(config);
  return gen.compose(POSTS.map(([title]) => ({ seed: title }))).map((look, i) => ({
    title: POSTS[i][0], look,
    card: fluid(gen.draw(look, 'card', ...config.sizes.card, { text: { title: POSTS[i][0], site: POSTS[i][1] }, id: id('pc') }).svg),
    avatar: fluid(gen.draw(look, 'avatar', ...config.sizes.avatar, { id: id('pa') }).svg),
  }));
}
