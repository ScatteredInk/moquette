// The use-case examples pages: each set, its config's source, and the code that draws it.
import { exampleSource, highlight } from '../.vitepress/render.js';
import { records, books, posts } from '../.vitepress/cases.js';

const CODE = {
  label: `import { readFile } from 'node:fs/promises';
import { createGenerator, loadFont } from 'moquette';

const config = JSON.parse(await readFile('examples/label.json', 'utf8'));
config.fonts.groove = loadFont(await readFile('examples/fonts/Shrikhand-Regular.ttf'));
const gen = createGenerator(config);

const releases = [['Heat Wave', 'The Sundown Players'], ['Night Bus to Peckham', 'Unit Five'] /* … */];
const looks = gen.compose(releases.map(([title]) => ({ seed: title })));

looks.forEach((look, i) => {
  const text = { title: releases[i][0], artist: releases[i][1] };
  const sleeve = gen.draw(look, 'sleeve', 600, 600, { text }).svg;
  const disc = gen.draw(look, 'disc', 600, 600, { text }).svg;
});`,
  press: `const config = JSON.parse(await readFile('examples/press.json', 'utf8'));
config.fonts.caslon = loadFont(await readFile('examples/fonts/LibreCaslonDisplay-Regular.ttf'));
const gen = createGenerator(config);

const looks = gen.compose(books.map(({ title }) => ({ seed: title })));
const cover = gen.draw(looks[0], 'cover', 400, 600, { text: { title: 'The Paper Garden', author: 'Ana Moreno' } }).svg;
const spine = gen.draw(looks[0], 'spine', 44, 600, { text: { title: 'The Paper Garden' } }).svg;`,
  social: `const config = JSON.parse(await readFile('examples/social.json', 'utf8'));
config.fonts.archivo = loadFont(await readFile('examples/fonts/ArchivoBlack-Regular.ttf'));
const gen = createGenerator(config);

const looks = gen.compose(posts.map(({ slug }) => ({ seed: slug })));
const card = gen.draw(looks[0], 'card', 1200, 630, { text: { title: 'A week of bread', site: 'kitchen diary' } }).svg;
const avatar = gen.draw(looks[0], 'avatar', 200, 200).svg;`,
};

export default {
  async load() {
    const out = {};
    for (const name of ['label', 'press', 'social']) out[name] = { config: await highlight(exampleSource(name).trim(), 'json'), code: await highlight(CODE[name]) };
    return { records: records(), books: books(), posts: posts(), ...out };
  },
};
