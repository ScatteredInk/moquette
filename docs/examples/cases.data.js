// The use-case examples pages: each set, its config's source, and the code that draws it.
import { exampleSource, highlight } from '../.vitepress/render.js';
import { records, books, packs, posts, mark } from '../.vitepress/cases.js';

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
  packaging: `const config = JSON.parse(await readFile('examples/packaging.json', 'utf8'));
config.fonts.albert = loadFont(await readFile('examples/fonts/AlbertSans.ttf'));
const gen = createGenerator(config);

const teas = [{ name: 'Hojicha', kind: 'Roasted green tea', origin: 'Kyoto, Japan' /* … */ }, /* … */];
const designs = gen.compose(teas.map((t) => ({ seed: t.name })));
const text = { brand: 'Ostra', weight: '100 g', ...teas[0] };
// one SVG per face and flap, each at its own size
const faces = Object.fromEntries(Object.entries(config.sizes).map(([face, [w, h]]) => [face, gen.draw(designs[0], face, w, h, { text }).svg]));`,
  social: `const config = JSON.parse(await readFile('examples/social.json', 'utf8'));
config.fonts.barlow = loadFont(await readFile('examples/fonts/Barlow-Black.ttf'));
const gen = createGenerator(config);

const designs = gen.compose(posts.map(({ slug }) => ({ seed: slug })));
const opts = { text: { title: 'A night shift with the route setters', site: 'Problems' }, params: { photo: true }, content: { photo: '/photos/setters.jpg' } };
const card = gen.draw(designs[0], 'card', 1200, 630, opts).svg;
const story = gen.draw(designs[0], 'story', 1080, 1920, opts).svg;`,
};

export default {
  async load() {
    const out = {};
    for (const name of ['label', 'press', 'packaging', 'social']) out[name] = { config: await highlight(exampleSource(name).trim(), 'json'), code: await highlight(CODE[name]) };
    return { records: records(), books: books(), packs: packs(), nets: packs(), posts: posts(), mark: mark(), ...out };
  },
};
