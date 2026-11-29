# cover-composer

One consistent style across many layouts, drawn as deterministic SVG from a palette you supply.

You build a **generator** from your palette and your choice of shapes, patterns and layouts. It turns a list of items (posts, products, people) into **looks**, small records of named choices, and draws any look into any of your layouts: a book spine, a banner, a badge, a border, a favicon. The same look gives the same SVG, byte for byte, in every JavaScript engine.

```js
import { createGenerator, split, fill, solid, over, cutout, border } from 'cover-composer';

const gen = createGenerator({
  palette: {
    colours: { indigo: '#22356b', sumi: '#1c1f26', kinari: '#f3ecdc', shu: '#d9452b', kin: '#c99a2e', sora: '#7fa7c9', matcha: '#7a9a4a', sakura: '#e9b2b5' },
    loud: ['shu', 'kin'],          // used sparingly
    ink: '#14161b',                // rules and outlines
  },
  patterns: ['seigaiha', 'asanoha', 'dots', 'tiles'],
  shapes: ['semi', 'quarter', 'diamond'],      // fill open patterns such as tiles
  outlines: ['circle', 'hexagon'],             // shapes a cutout may take
  layouts: {
    poster: split('y', [[.62, over(fill('primary'), cutout({ size: .6, outline: 'ink', width: 8 }, fill('secondary')))], ['*', solid('base', { anchor: 'text' })]], { rules: 6 }),
    edge: border({ t: 18, role: 'trim' }),
    divider: fill('trim'),
  },
});

const looks = gen.compose([          // oldest first: a new item never changes the looks before it
  { seed: 'first-post' },
  { seed: 'second-post', pinned: { base: 'indigo', patterns: { primary: 'asanoha' } } },
]);

const { svg, anchors } = gen.draw(looks[0], 'poster', 420, 594);   // anchors.text: where a title can go
gen.draw(looks[0], 'edge', 420, 594).svg;
gen.draw(looks[1], 'divider', 800, 18).svg;
```

A look is plain data, so it can be saved and drawn again exactly:

```yaml
base: indigo
accents: [kinari, shu, sora]
patterns: { primary: asanoha, secondary: tiles(diamond), trim: dots }
shapes: { window: hexagon }
variant: 412093
```

## From the command line

```sh
npx cover-composer init                                   # a starter config to edit: cover-composer.json
npx cover-composer gallery cover-composer.json -o gallery.html
npx cover-composer compose cover-composer.json first-post second-post > looks.json
npx cover-composer draw cover-composer.json --seed first-post --layout card -o card.svg
npx cover-composer render cover-composer.json --items posts.json -o covers/
```

A config is the same plain data `createGenerator` takes, as JSON (or a JS module), plus optional `sizes: { layout: [width, height] }`. `examples/indigo.json` and `examples/geometric.json` are complete ones. Run `cover-composer --help` for every option.

## The parts

- **Palette:** always yours. The library only decides how colours are used: one base, a few accents, a derived contrast colour, how many loud colours a look carries, and what neighbouring looks may share.
- **Shapes:** geometric primitives in a unit box: `square`, `circle`, `triangle`, `half`, `quarter`, `semi`, `diamond`, `chevron`, `bar`, `band`, `arc`, `hexagon` and `arch`, plus `star(n,k)`, `polygon(n)` and shapes of your own.
- **Patterns:** how shapes fit together. A lattice (`row`, `square`, `rect`, `brick`, `hex`, `tri`) combined with a symmetry (`cN`, `dN`), plus `concentric`, `rays`, `turn`, `skew`, `subdivide` and recursion. Any setting can alternate, progress, or vary at random within limits. The library ships recipes from `dots` and `checker` to asanoha, seigaiha, shippō and Islamic star patterns, and you can write your own as data.
- **Layouts:** how a surface is divided into regions: `split`, `fill`, `solid`, `over`, `edge`, `cutout`, `panels`, `border` and `anchor`. Regions are filled by **roles** you name (`primary`, `trim`…), and the look decides which pattern plays each role, which keeps every layout consistent.

`docs/design.md` has the full grammar and the reasoning behind it.

## Examples

- `examples/review.mjs` draws one page for review: two generators across nine layouts, the side-projects tapes before and after, and every recipe. Run `npm run gallery`.
- `examples/alternatives/`: two generators with their own palettes and subsets.
- `examples/tapes/`: the side-projects site's covers as a generator, an adapter that keeps the site's current calls, and `migrate.js`, which converts its saved covers to the new format.

The first generator, which the site still uses, remains available as `cover-composer/legacy` until the site switches over.

```sh
npm test                 # Node
npm run test:engines     # Node, Bun and Deno
npm run snapshot         # after a deliberate change to how recipes draw
```

## Licence

MIT
