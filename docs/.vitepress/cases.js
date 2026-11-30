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
// the four concerts shown are pinned designs from the hall's season; each concert's text fills all of its pieces
const concert = (performer, series, photo, [day, dayNum, month, time], players, works, times, [row, seat, price], [base, stock, primary, window, variant]) =>
  ({ performer, series, photo, day, dayNum, month, time, players, works, times, row, seat, price, design: { base, accents: [stock], patterns: { primary, perf: 'perf', photo: 'plate' }, windows: { window }, variant } });
export const HALL = 'Wrenfield Hall';
export const CONCERTS = [
  concert('Aldous Quartet', 'String quartets', 'AAnoZVR6vm8', ['Thursday', '14', 'January', '7.30 pm'],
    'Ines Marlow violin, Pieter Haas violin, Joan Arkwright viola, Samuel Teo cello', [
      ['Joseph Haydn', '1732–1809', 'String Quartet in D major, Op. 76 No. 5', 'Allegretto – Largo. Cantabile e mesto – Menuetto. Allegro – Finale. Presto'],
      ['Béla Bartók', '1881–1945', 'String Quartet No. 4, Sz. 91', 'Allegro – Prestissimo, con sordino – Non troppo lento – Allegretto pizzicato – Allegro molto'],
      ['Franz Schubert', '1797–1828', 'String Quartet in G major, D. 887', 'Allegro molto moderato – Andante un poco moto – Scherzo. Allegro vivace – Allegro assai'],
    ], ['7.30 pm', '8.25 pm', '8.45 pm', '9.35 pm'], ['F', '12', '£24'], ['oxblood', 'heather', 'modes', 'square', 743260]),
  concert('Harrow Trio', 'Piano trios', 'tU8OJ5pdCUQ', ['Thursday', '11', 'March', '7.30 pm'],
    'Lise Andrade violin, Felix Narbonne cello, Ruth Ellery piano', [
      ['Joseph Haydn', '1732–1809', 'Piano Trio in G major, Hob. XV:25', 'Andante – Poco adagio, cantabile – Rondo all’Ongarese. Presto'],
      ['Dmitri Shostakovich', '1906–1975', 'Piano Trio No. 2 in E minor, Op. 67', 'Andante – Allegro con brio – Largo – Allegretto'],
      ['Ludwig van Beethoven', '1770–1827', 'Piano Trio in B flat major, Op. 97, Archduke', 'Allegro moderato – Scherzo. Allegro – Andante cantabile ma però con moto – Allegro moderato'],
    ], ['7.30 pm', '8.20 pm', '8.40 pm', '9.25 pm'], ['H', '14', '£22'], ['aubergine', 'sky', 'phrases', 'circle', 361862]),
  concert('Mira Castell', 'Piano', 'aDOBzWkFI4E', ['Saturday', '23', 'January', '7.30 pm'],
    'Mira Castell piano', [
      ['Johann Sebastian Bach', '1685–1750', 'Partita No. 6 in E minor, BWV 830', 'Toccata – Allemanda – Corrente – Air – Sarabande – Tempo di Gavotta – Gigue'],
      ['Leoš Janáček', '1854–1928', 'In the Mists', 'Andante – Molto adagio – Andantino – Presto'],
      ['Robert Schumann', '1810–1856', 'Kreisleriana, Op. 16', 'Eight fantasies'],
    ], ['7.30 pm', '8.15 pm', '8.35 pm', '9.10 pm'], ['C', '7', '£28'], ['prussian', 'mint', 'metre', 'circle', 116267]),
  concert('Ilse Brandt and Oren Lask', 'Cello and piano', 'rfVkYXHoGEo', ['Tuesday', '13', 'April', '7.30 pm'],
    'Ilse Brandt cello, Oren Lask piano', [
      ['Claude Debussy', '1862–1918', 'Cello Sonata in D minor', 'Prologue – Sérénade – Finale'],
      ['Benjamin Britten', '1913–1976', 'Cello Sonata in C major, Op. 65', 'Dialogo – Scherzo-pizzicato – Elegia – Marcia – Moto perpetuo'],
      ['Johannes Brahms', '1833–1897', 'Cello Sonata No. 1 in E minor, Op. 38', 'Allegro non troppo – Allegretto quasi menuetto – Allegro'],
    ], ['7.30 pm', '8.05 pm', '8.25 pm', '8.55 pm'], ['D', '9', '£20'], ['umber', 'shell', 'metre', 'tall', 602709]),
];
/** the text fields of one concert's pieces: two works before the interval, one or two after it */
function concertText(c) {
  const surname = (name) => name.split(' ').pop();
  const duo = c.performer.includes(' and ') ? [c.performer.replace(/ and .*/, ' and'), c.performer.replace(/.* and /, '')] : null;
  const before = c.works.slice(0, 2).map((w) => surname(w[0])).join(', '), after = c.works.slice(2).map((w) => surname(w[0])).join(', ');
  const text = {
    hall: HALL, series: c.series, performer: c.performer, players: c.players,
    composers: [...new Set(c.works.map((w) => surname(w[0])))].join(', '),
    date: `${c.day} ${c.dayNum} ${c.month}, ${c.time}`, dateShort: `${c.day.slice(0, 3)} ${c.dayNum} ${c.month.slice(0, 3)}`,
    when: `${c.day} ${c.dayNum} ${c.month}, ${c.time.replace(' pm', '')} to about ${c.times[3]}`,
    day: c.day, dayNum: c.dayNum, month: c.month, time: c.time, dateOnly: `${c.day} ${c.dayNum} ${c.month}`,
    // on the handout a single name sits on the lower of its two lines; on the screen, on the upper
    name1: duo ? duo[0] : '', name2: duo ? duo[1] : c.performer, duo1: duo ? duo[0] : c.performer, duo2: duo ? duo[1] : '',
    interval: 'Interval of twenty minutes', tonight: 'This evening',
    area: 'Stalls', row: c.row, seat: c.seat, price: c.price, areaLabel: 'Area', rowLabel: 'Row', seatLabel: 'Seat', priceLabel: 'Price',
  };
  c.works.forEach(([composer, dates, title, movements], i) => Object.assign(text, { [`w${i + 1}c`]: composer, [`w${i + 1}d`]: dates, [`w${i + 1}t`]: title, [`w${i + 1}m`]: movements }));
  [[c.times[0], before], [c.times[1], 'Interval'], [c.times[2], after], [c.times[3], 'Ends']].forEach(([at, part], i) => Object.assign(text, { [`at${i}`]: at, [`part${i}`]: part }));
  return text;
}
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

/** each concert's pieces, all drawn from the concert's design: the poster, the programme handout, the ticket, the listing tile
 * and the foyer screen (or the pieces named) */
export const PIECES = ['poster', 'handout', 'ticket', 'tile', 'screen'];
export function concerts(pieces = PIECES) {
  const config = loadExample('concerts'), gen = lib.createGenerator(config);
  return gen.compose(CONCERTS.map((c) => ({ seed: c.performer, pinned: c.design }))).map((design, i) => {
    const c = CONCERTS[i], four = c.works.length === 4;
    const opts = { text: concertText(c), params: { three: !four, four }, content: { photo: `${BASE}photos/${c.photo}.jpg` } };
    return { title: c.performer, design, ...Object.fromEntries(pieces.map((p) => [p, fluid(gen.draw(design, p, ...config.sizes[p], { ...opts, id: id(`c${p[0]}`) }).svg)])) };
  });
}

/**
 * How it works, followed through one record: the look's parts, the layouts before any design is drawn into them, and
 * one release's design drawn into each layout
 */
export function howItWorks(pick = 'For Auntie Lorna') {
  const config = loadExample('label'), gen = lib.createGenerator(config);
  const i = RECORDS.findIndex(([title]) => title === pick), [title, artist, pinned] = RECORDS[i];
  const [design] = gen.compose([{ seed: title, pinned }]), text = { title, artist };
  // the look: its colours, its font and its patterns, each pattern drawn in this release's colours
  const colours = Object.entries(config.palette.colours).map(([name, hex]) => ({ name, hex }));
  const swatchGen = lib.createGenerator({ ...config, layouts: Object.fromEntries(Object.keys(config.slots).map((s) => [s, lib.fill(s)])) });
  const patterns = Object.entries(config.slots).flatMap(([slot, names]) => names.map((name) =>
    ({ name, svg: fluid(swatchGen.draw({ ...design, layouts: undefined, patterns: { ...design.patterns, [slot]: name } }, slot, 160, 160, { id: id('hp') }).svg) })));
  const fontGen = lib.createGenerator({ ...config, layouts: { specimen: lib.text({ field: 't', font: 'anton', size: .62, lines: 1, colour: 'ink', valign: 'middle' }) } });
  const font = fluid(fontGen.draw({ ...design, layouts: undefined }, 'specimen', 300, 90, { text: { t: 'Aa Bb Cc 123' }, id: id('hf') }).svg);
  const label = (field, size) => lib.text({ field, font: 'anton', size, lines: 1, align: 'centre', valign: 'top', pad: .07, colour: 'label' });
  // the layouts with nothing drawn in them: each slot a tint carrying its name, the text set as placeholders
  const blank = (node) => {
    if (Array.isArray(node)) return node.map(blank);
    if (!node || typeof node !== 'object') return node;
    if (node.type === 'fill') return lib.over(lib.solid('slot'), label(node.slot, node.slot === 'secondary' ? .1 : .045));   // secondary's band is 0.4 of the height
    // a cutout holding a pattern: the shape in the slot's tint, its name in the box the shape sits in (cutouts are square-centred)
    if (node.type === 'cutout' && node.child?.type === 'fill') {
      const { child, ...shape } = node, d = shape.size ?? .6;
      return lib.over({ ...shape, colour: 'slot', stroke: 'edge', strokeWidth: 1.5 }, lib.box({ at: [(1 - d) / 2, (1 - d) / 2], size: [d, d] }, label(child.slot, .045 / d * .6)));
    }
    return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, blank(v)]));
  };
  const greys = { g1: '#e6e1d6', g2: '#d8d2c4', g3: '#cbc4b4', g4: '#bdb5a3', g5: '#a39d90', g6: '#8f887b' };
  const blankGen = lib.createGenerator({ ...config, palette: { colours: greys, ink: '#8f887b', fixed: { vinyl: '#c9c2b2', groove: '#c9c2b2', paper: '#ece8de', slot: '#ddd7ca', label: '#8f887b', edge: '#a39d90' } },
    layouts: blank(config.layouts) });
  const [plain] = blankGen.compose([{ seed: 'blank', pinned: { base: 'g1', accents: ['g2', 'g3', 'g4'], layouts: design.layouts } }]);
  const slotText = Object.fromEntries(Object.keys(config.slots).map((s) => [s, s]));
  const draw = (g, d, layout, t) => fluid(g.draw(d, layout, ...config.sizes[layout], { text: t, id: id('hb') }).svg);
  const layouts = ['sleeve', 'disc'];
  return {
    title, colours, patterns, font,
    blank: layouts.map((l) => ({ layout: l, svg: draw(blankGen, plain, l, { ...slotText, title: 'title', artist: 'artist' }) })),
    drawn: layouts.map((l) => ({ layout: l, svg: draw(gen, design, l, text) })),
    design: `base: ${design.base}\naccents: [${design.accents.join(', ')}]\npatterns:\n${Object.keys(config.slots).map((k) => `  ${k}: ${design.patterns[k]}`).join('\n')}\nlayouts: { ${Object.entries(design.layouts || {}).map(([a, b]) => `${a}: ${b}`).join(', ')} }\nvariant: ${design.variant}`,
  };
}
