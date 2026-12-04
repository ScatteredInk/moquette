<p><img src=".github/readme/wordmark.svg" alt="moquette" width="420"></p>

One look. Endless designs. For whatever you make.

Use moquette when things need to look consistently good. Define your look and layouts, then generate designs that belong together, from records and books to social shares and event posters.

<p><img src=".github/readme/records.svg" alt="Four record sleeves from one look" width="100%"></p>

moquette produces unique but visually consistent SVG designs across a series of items. It is a JavaScript library and a command-line tool, and it runs in Node, Bun, Deno and the browser.

Documentation: [scatteredink.github.io/moquette](https://scatteredink.github.io/moquette/)

## How it works

- **Look:** the visual elements shared across a series, as JSON: a palette, fonts, patterns, and the shapes that patterns and cutouts may use.
- **Layouts:** where and how each item's patterns, colours, text and photos are placed. A series can have as many layouts as it needs: a sleeve and a disc, a poster and a ticket.
- **Generator:** applies a look and its layouts to a series of items. It gives each item a design composed after the designs of the items before it, so the series stays balanced: patterns are used evenly, and neighbouring items get different colours. Then it draws each item with the item's own text and photos.
- **Design:** one item's set of choices: a base colour, accents, a pattern for each slot, and a seed for the details. It draws the same in every layout, every time.
- **Series:** the thing you make: your record releases, your books, your posts. moquette keeps it as a collection: a list of your items in the series' order, each with its text, photos and design. Once an item has a design, it stays: adding, removing or reordering items, or correcting a title, leaves every other design as it is.
- **Grammar:** shapes, patterns and layouts are all written in one grammar of plain data. There is a library of built-in patterns and shapes, and you can write your own.

## Install

```sh
npm install moquette
```

The library is ES modules, with one dependency, [opentype.js](https://github.com/opentypejs/opentype.js), used to read fonts. The CLI needs Node 20 or later.

## Quick start

```js
import { writeFileSync } from 'node:fs';
import { createGenerator, formatCollection, split, fill, solid, over, cutout } from 'moquette';

const look = {
  palette: {
    colours: { indigo: '#22356b', sumi: '#1c1f26', kinari: '#f3ecdc', shu: '#d9452b', kin: '#c99a2e', sora: '#7fa7c9', matcha: '#7a9a4a', sakura: '#e9b2b5' },
    loud: ['shu', 'kin'],
    ink: '#14161b',
  },
  patterns: ['seigaiha', 'asanoha', 'dots', 'tiles'],
  motifs: ['semi', 'quarter', 'diamond'],
  windows: ['circle', 'hexagon'],
  layouts: {
    poster: split('y', [
      [.62, over(fill('primary'), cutout({ size: .6, stroke: 'ink', strokeWidth: 8 }, fill('secondary')))],
      ['*', solid('base')],
    ], { rule: 6 }),
  },
  sizes: { poster: [420, 594] },
};
const gen = createGenerator(look);

// a collection: the series' items, in order
const { collection } = gen.compose([{ id: 'first-post' }, { id: 'second-post' }]);
writeFileSync('first-post.svg', gen.draw(collection[0], 'poster').svg);
writeFileSync('posts.json', formatCollection(collection));
```

`compose` gives each item without a design one, composed after the items before it, and returns the collection with the designs. A design is plain data: stored with its item, in one file as here or in each item's own record, it is returned unchanged by later runs and draws the same. See [Getting started](https://scatteredink.github.io/moquette/guide/getting-started) and [Keeping a series](https://scatteredink.github.io/moquette/guide/series).

## CLI

```sh
npx moquette init                                      # writes a starter moquette.json
npx moquette compose moquette.json --items posts.json  # stores a design for each new item in posts.json
npx moquette render moquette.json --items posts.json -o covers/
npx moquette gallery moquette.json -o gallery.html
```

A config is the object passed to `createGenerator`, as JSON. It may also give `sizes` for each layout, and `fonts` as file paths relative to the config. The items file is the series, a collection: `compose` stores each item's design in it, and `render` draws each item with its own `text`, `content`, `params` and `sizes`. `moquette <command> --help` lists each command's options; see [CLI](https://scatteredink.github.io/moquette/guide/cli).

## Examples

Each example is a complete config in `examples/`, explained on its page:

- [Records](https://scatteredink.github.io/moquette/examples/records): a label's rare groove bootlegs, each a sleeve and a disc (`records.json`).
- [Books](https://scatteredink.github.io/moquette/examples/books): a small press's covers and spines in two inks (`books.json`).
- [Socials](https://scatteredink.github.io/moquette/examples/socials): a bouldering magazine's posts in every format, with duotone photos (`socials.json`).
- [Concerts](https://scatteredink.github.io/moquette/examples/concerts): a concert hall's posters, programmes, tickets, listing tiles and foyer screens (`concerts.json`).

`node examples/make-configs.mjs` rebuilds them from source. The fonts in `examples/fonts/` are under the SIL Open Font License.

## Development

```sh
npm test                       # Node
npm run test:engines           # Node, Bun and Deno
npm run snapshot               # re-pin the drawing snapshots after an intended change
npm run docs:dev               # the documentation site, locally
node scripts/readme-images.mjs # redraws this README's pictures
```

## Licence

MIT
