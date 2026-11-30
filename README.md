# moquette

One look. Endless designs. For whatever you make.

moquette is a JavaScript library and command-line tool that generates SVG artwork for a series of items: records, books, link cards, posts, event posters. You define your **look** once, as a generator: a palette, fonts, and a selection of shapes, patterns and layouts. `compose` gives each item a **design**: a record of colour and pattern choices. `draw` renders a design into a named layout at a given size, so the same item looks like itself as a sleeve, a cover, a ticket or a 16-pixel favicon. The same design, layout and size produce the same SVG, byte for byte; this is tested in CI on Linux, macOS and Windows under Node, Bun and Deno, and in Chromium, Firefox and WebKit (see [Designs and determinism](https://scatteredink.github.io/moquette/guide/designs)).

Documentation: [scatteredink.github.io/moquette](https://scatteredink.github.io/moquette/) (source in `docs/`).

**Requirements:**
- The library is ES modules. Its one dependency is [opentype.js](https://github.com/opentypejs/opentype.js) (2.0.0), used to read fonts. It runs in Node 20+, Bun, Deno and browsers.
- The CLI requires Node 20+.

**Install:** `npm install moquette`

## Usage

```js
import { createGenerator, split, fill, solid, over, cutout, border } from 'moquette';

const gen = createGenerator({
  palette: {
    colours: { indigo: '#22356b', sumi: '#1c1f26', kinari: '#f3ecdc', shu: '#d9452b', kin: '#c99a2e', sora: '#7fa7c9', matcha: '#7a9a4a', sakura: '#e9b2b5' },
    loud: ['shu', 'kin'],
    ink: '#14161b',
  },
  patterns: ['seigaiha', 'asanoha', 'dots', 'tiles'],
  motifs: ['semi', 'quarter', 'diamond'],
  windows: ['circle', 'hexagon'],
  layouts: {
    poster: split('y', [[.62, over(fill('primary'), cutout({ size: .6, stroke: 'ink', strokeWidth: 8 }, fill('secondary')))], ['*', solid('base', { anchor: 'text' })]], { rule: 6 }),
    edge: border({ thickness: 18, slot: 'trim' }),
    divider: fill('trim'),
  },
});

const designs = gen.compose([
  { seed: 'first-post' },
  { seed: 'second-post', pinned: { base: 'indigo', patterns: { primary: 'asanoha' } } },
]);

const { svg, anchors } = gen.draw(designs[0], 'poster', 420, 594);   // anchors.text = { x, y, w, h }
```

`compose` processes items in order. Each design depends only on the items before it, so appending an item leaves existing designs unchanged. Patterns, shapes and layout alternatives are spread evenly over the sequence (`spread: false` turns this off). Pinned fields override generated ones.

Text is set in the user's own fonts and drawn as outlines:

```js
import { readFile } from 'node:fs/promises';
import { loadFont, box, text } from 'moquette';

const display = loadFont(await readFile('fonts/Anton-Regular.ttf'));
// config: fonts: { display }, and in a layout: box({ at: [.5, .06], size: [.44, .3] }, text({ field: 'title', font: 'display', lines: 3 }))
gen.draw(design, 'sleeve', 600, 600, { text: { title: 'Second Shift' } });
```

A design is JSON-serialisable and redraws identically:

```yaml
base: indigo
accents: [kinari, shu, sora]
patterns: { primary: asanoha, secondary: tiles(diamond), trim: dots }
windows: { window: hexagon }
variant: 412093
```

## CLI

```sh
npx moquette init                                    # writes moquette.json
npx moquette vocabulary moquette.json
npx moquette compose moquette.json first-post second-post > designs.json
npx moquette draw moquette.json --seed first-post --layout card -o card.svg
npx moquette render moquette.json --items posts.json -o covers/
npx moquette gallery moquette.json -o gallery.html
```

A config file contains the object passed to `createGenerator`, as JSON or as the default export of a JS module. It may also contain `sizes: { <layout>: [width, height] }`, which the CLI uses when `--size` is omitted, and `fonts` as file paths relative to the config (or `{ path, variation }` for a variable font). `moquette <command> --help` lists each command's options.

## Examples

Complete configs in `examples/`, each with its own palette, fonts and patterns:

| config | subject |
|---|---|
| `records.json` | a series of rare groove records: sleeve and disc |
| `books.json` | a press publishing books about networks and systems: two-ink moiré covers and spines |
| `socials.json` | a bouldering magazine's posts in several formats, with duotone photos |
| `concerts.json` | a concert hall's season: poster, programme handout, ticket, tile and screen for each concert, with duotone photos |
| `indigo.json`, `geometric.json` | two generators sharing the same layouts |

`node examples/make-configs.mjs` rebuilds `records.json`, `books.json`, `socials.json` and `concerts.json` from source. The fonts in `examples/fonts/` are under the SIL Open Font License.

## Terms

| term | definition |
|---|---|
| palette | `colours` (name → hex), optional `loud` (names) and `ink` (hex, used for rules and outlines). Designs refer to colours by name. |
| colour slots | `base`, accents `a`, `b`, `c` …, `contrast`, `ink`. Patterns refer to slots, never to colour names. |
| shape | a closed path in the unit box `[-.5, .5]²`, made of lines and circular arcs (and curves, for type). Built in: `square`, `circle`, `triangle`, `half`, `quarter`, `semi`, `diamond`, `chevron`, `bar`, `band`, `arc`, `hexagon`, `arch`, `star(n,k)`, `polygon(n)`. Further shapes can be supplied as path commands. |
| pattern | a tree of plain-object nodes that places shapes in a region: lattices (`row`, `square`, `rect`, `brick`, `hex`, `tri`) with symmetries (`cN`, `dN`), `concentric`, `rays`, `turn`, `skew`, `subdivide`, `ref`. Node settings accept values that vary by cell index or by seeded randomness. Patterns are chosen by name: the catalogue is built in, and `config.patterns` can add more. An open pattern has a motif that the generator's `motifs` fill, recorded in the design as e.g. `tiles(triangle)`. |
| layout | a tree of plain-object nodes that divides a surface into regions: `split`, `fill`, `solid`, `over`, `edge`, `cutout`, `panels`, `border`, `anchor`, `box`, `text`. A cutout can show an image from `draw(…, { content })`, optionally in duotone from two of the design's colours. |
| font | an object from `loadFont(bytes)`, given to the generator in `fonts`. The `text` node sets a field of `draw(…, { text })` in it, wrapped and fitted to its region. |
| pattern slot | a name used by `fill(slot)` in layouts. The design maps each pattern slot to a pattern, so every layout draws the same patterns. |
| design | `base`, `accents`, `patterns` (slot → pattern name), `windows` (window slot → shape), `layouts` (layout → alternative, if any) and `variant`, an integer seeding all other numbers. |

## Colour assignment

- **Base:** `rules.rhythm` (default `[0,1,0,0,1,0,1,0]`, where 1 = loud) sets whether the base is loud or quiet. The base is drawn at random from the three unused colours of that kind furthest (RGB distance) from the previous design's base. Bases don't repeat until every colour of that kind has been used.
- **Accents:** `accents` colours (default 3), each with WCAG contrast above `rules.minContrast` (default 1.5) against the base. A loud base takes at most one loud accent; a quiet base takes at most `rules.maxLoudAccents` (default 2). Accents exclude the previous design's base and accents unless `rules.neighboursShare` is true.
- **Contrast:** the remaining palette colour furthest from the base and accents.
- **Fixed colours:** `palette.fixed` names colours every design may use as colour slots (paper, vinyl) but that are never chosen as a base or accent.
- **Palette size:** the palette must contain at least `accents + 3` colours; `createGenerator` throws otherwise.

`DESIGN.md` records how the model and the grammar were designed.

## Development

```sh
npm test                 # Node
npm run test:engines     # Node, Bun and Deno
npm run snapshot         # re-pin the built-in patterns' SVG hashes after an intended rendering change
npm run gallery          # writes examples/out/review.html
npm run docs:dev         # the documentation site, locally
```

`examples/alternatives/` draws two generators across the same layouts.

## Licence

MIT
