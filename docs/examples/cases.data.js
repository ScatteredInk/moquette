// The use-case examples pages: each set, its config's source, and the code that draws it.
import { exampleSource, highlight, artify } from '../.vitepress/render.js';
import { records, books, posts, mark, concerts } from '../.vitepress/cases.js';

const CODE = {
  label: `import { readFile } from 'node:fs/promises';
import { createGenerator, loadFont } from 'moquette';

const config = JSON.parse(await readFile('examples/label.json', 'utf8'));
config.fonts.anton = loadFont(await readFile('examples/fonts/Anton-Regular.ttf'));
const gen = createGenerator(config);

const releases = [['Second Shift', 'Clarice Odom'], ['Telephone Exchange', 'Bev Lowery & Co.'] /* … */];
const designs = gen.compose(releases.map(([title]) => ({ seed: title })));

designs.forEach((design, i) => {
  const text = { title: releases[i][0], artist: releases[i][1] };
  const sleeve = gen.draw(design, 'sleeve', 600, 600, { text }).svg;
  const disc = gen.draw(design, 'disc', 600, 600, { text }).svg;
});`,
  press: `const config = JSON.parse(await readFile('examples/press.json', 'utf8'));
config.fonts.gloock = loadFont(await readFile('examples/fonts/Gloock-Regular.ttf'));
const gen = createGenerator(config);

const books = [['Feedback', 'Edwin Saar'], ['Many Hands', 'Hanna Kroll'] /* … */];
const designs = gen.compose(books.map(([title]) => ({ seed: title })));
const text = { title: books[0][0], author: books[0][1] };
const cover = gen.draw(designs[0], 'cover', 400, 600, { text }).svg;
const spine = gen.draw(designs[0], 'spine', 70, 600, { text }).svg;`,
  social: `const config = JSON.parse(await readFile('examples/social.json', 'utf8'));
config.fonts.barlow = loadFont(await readFile('examples/fonts/Barlow-Black.ttf'));
const gen = createGenerator(config);

const designs = gen.compose(posts.map(({ slug }) => ({ seed: slug })));
const opts = { text: { title: 'A night shift with the route setters', site: 'Problems' }, params: { photo: true }, content: { photo: '/photos/setters.jpg' } };
const card = gen.draw(designs[0], 'card', 1200, 630, opts).svg;
const story = gen.draw(designs[0], 'story', 1080, 1920, opts).svg;`,
  concerts: `const config = JSON.parse(await readFile('examples/concerts.json', 'utf8'));
// the fonts are variable: each is drawn at the instance the config names
for (const [name, { path, variation }] of Object.entries(config.fonts)) config.fonts[name] = loadFont(await readFile(\`examples/\${path}\`), { variation });
const gen = createGenerator(config);

const designs = gen.compose(concerts.map((c) => ({ seed: c.performer })));
const text = {
  hall: 'Wrenfield Hall', series: 'String quartets', performer: 'Aldous Quartet', composers: 'Haydn, Bartók, Schubert',
  date: 'Thursday 14 January, 7.30 pm', w1c: 'Joseph Haydn', w1d: '1732–1809', w1t: 'String Quartet in D major, Op. 76 No. 5', /* … */
};
// a programme of three works leaves the fourth slot empty and a deeper band of pattern at the foot of the handout
const opts = { text, params: { three: true, four: false }, content: { photo: '/photos/quartet.jpg' } };
const pieces = Object.fromEntries(Object.entries(config.sizes).map(([piece, [w, h]]) => [piece, gen.draw(designs[0], piece, w, h, opts).svg]));`,
};

export default {
  async load() {
    const out = {};
    for (const name of ['label', 'press', 'social', 'concerts']) out[name] = { config: await highlight(exampleSource(name).trim(), 'json'), code: await highlight(CODE[name]) };
    return { ...artify({ records: records(), books: books(), posts: posts(), season: concerts() }), mark: mark(), ...out };
  },
};
