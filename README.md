# cover-composer

A deterministic SVG generator for consistent graphics across several layouts.

A generator is built from a palette plus a selection of shapes, patterns and layouts. `compose` assigns each item in a sequence a **look**: a record of colour and pattern choices. `draw` renders a look into a named layout at a given size. The same look, layout and size produce byte-identical SVG in Node, Bun, Deno and browsers.

**Requirements:**
- The library is ES modules with no dependencies. It runs in Node 20+, Bun, Deno and browsers.
- The CLI requires Node 20+.

**Install:** `npm install github:ScatteredInk/cover-composer`

## Usage

```js
import { createGenerator, split, fill, solid, over, cutout, border } from 'cover-composer';

const gen = createGenerator({
  palette: {
    colours: { indigo: '#22356b', sumi: '#1c1f26', kinari: '#f3ecdc', shu: '#d9452b', kin: '#c99a2e', sora: '#7fa7c9', matcha: '#7a9a4a', sakura: '#e9b2b5' },
    loud: ['shu', 'kin'],
    ink: '#14161b',
  },
  patterns: ['seigaiha', 'asanoha', 'dots', 'tiles'],
  shapes: ['semi', 'quarter', 'diamond'],
  outlines: ['circle', 'hexagon'],
  layouts: {
    poster: split('y', [[.62, over(fill('primary'), cutout({ size: .6, outline: 'ink', width: 8 }, fill('secondary')))], ['*', solid('base', { anchor: 'text' })]], { rules: 6 }),
    edge: border({ t: 18, role: 'trim' }),
    divider: fill('trim'),
  },
});

const looks = gen.compose([
  { seed: 'first-post' },
  { seed: 'second-post', pinned: { base: 'indigo', patterns: { primary: 'asanoha' } } },
]);

const { svg, anchors } = gen.draw(looks[0], 'poster', 420, 594);   // anchors.text = { x, y, w, h }
```

`compose` processes items in order. Each look depends only on the items before it, so appending an item leaves existing looks unchanged. Pinned fields override generated ones.

A look is JSON-serialisable and redraws identically:

```yaml
base: indigo
accents: [kinari, shu, sora]
patterns: { primary: asanoha, secondary: tiles(diamond), trim: dots }
shapes: { window: hexagon }
variant: 412093
```

## CLI

```sh
npx cover-composer init                                    # writes cover-composer.json
npx cover-composer vocabulary cover-composer.json
npx cover-composer compose cover-composer.json first-post second-post > looks.json
npx cover-composer draw cover-composer.json --seed first-post --layout card -o card.svg
npx cover-composer render cover-composer.json --items posts.json -o covers/
npx cover-composer gallery cover-composer.json -o gallery.html
```

A config file contains the object passed to `createGenerator`, as JSON or as the default export of a JS module. It may also contain `sizes: { <layout>: [width, height] }`, which the CLI uses when `--size` is omitted. `examples/indigo.json` and `examples/geometric.json` are complete configs. `cover-composer <command> --help` lists each command's options.

## Terms

| term | definition |
|---|---|
| palette | `colours` (name → hex), optional `loud` (names) and `ink` (hex, used for rules and outlines). Looks refer to colours by name. |
| colour roles | `base`, accents `a`, `b`, `c` …, `contrast`, `ink`. Patterns refer to roles, never to colour names. |
| shape | a closed path in the unit box `[-.5, .5]²`, made of lines and circular arcs. Built in: `square`, `circle`, `triangle`, `half`, `quarter`, `semi`, `diamond`, `chevron`, `bar`, `band`, `arc`, `hexagon`, `arch`, `star(n,k)`, `polygon(n)`. Further shapes can be supplied as path commands. |
| pattern | a tree of plain-object nodes that places shapes in a region: lattices (`row`, `square`, `rect`, `brick`, `hex`, `tri`) with symmetries (`cN`, `dN`), `concentric`, `rays`, `turn`, `skew`, `subdivide`, `ref`. Node settings accept values that vary by cell index or by seeded randomness. |
| recipe | a named pattern. 38 are built in. An open recipe has a shape slot that the generator's `shapes` fill, recorded in the look as e.g. `tiles(triangle)`. |
| layout | a tree of plain-object nodes that divides a surface into regions: `split`, `fill`, `solid`, `over`, `edge`, `cutout`, `panels`, `border`, `anchor`. |
| pattern role | a name used by `fill(role)` in layouts. The look maps each pattern role to a recipe, so every layout draws the same patterns. |
| look | `base`, `accents`, `patterns` (role → recipe), `shapes` (cutout role → shape), `layouts` (layout → alternative, if any) and `variant`, an integer seeding all other numbers. |

## Colour assignment

- **Base:** `rules.rhythm` (default `[0,1,0,0,1,0,1,0]`, where 1 = loud) sets whether the base is loud or quiet. The base is drawn at random from the three unused colours of that kind furthest (RGB distance) from the previous look's base. Bases don't repeat until every colour of that kind has been used.
- **Accents:** `accents` colours (default 3), each with WCAG contrast above `rules.minContrast` (default 1.5) against the base. A loud base takes at most one loud accent; a quiet base takes at most `rules.maxLoudAccents` (default 2). Accents exclude the previous look's base and accents unless `rules.neighboursShare` is true.
- **Contrast:** the remaining palette colour furthest from the base and accents.
- **Palette size:** the palette must contain at least `accents + 3` colours; `createGenerator` throws otherwise.

`docs/design.md` specifies the full grammar.

## Development

```sh
npm test                 # Node
npm run test:engines     # Node, Bun and Deno
npm run snapshot         # re-pin recipe SVG hashes after an intended rendering change
npm run gallery          # writes examples/out/review.html
```

**Examples:**
- `examples/alternatives/`: two generators drawn across nine layouts.
- `examples/tapes/`: the side-projects site's covers as a generator, with an adapter for the site's current API and `migrate.js` for converting its saved covers.

The previous generator is exported as `cover-composer/legacy` until the site migrates.

## Licence

MIT
