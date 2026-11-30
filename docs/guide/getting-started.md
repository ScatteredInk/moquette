# Getting started

## Install

```sh
npm install moquette
```

- **Library:** ES modules. Its one dependency is [opentype.js](https://github.com/opentypejs/opentype.js), used to read fonts. It runs in Node 20+, Bun, Deno and browsers.
- **CLI:** requires Node 20+.
- **Types:** TypeScript declarations are included (`types/`).
- **Lower-level functions** (`paint`, `region`, `fit`, `patternNamed`, `isOpen`, `checkShape`, `hash`, `rng`, `contrast`, `WALLPAPER`, `LATTICES`, `DEFAULT_RULES`) are exported from `moquette/unstable`. They may change in any 0.x release, including a patch.

## Create a generator

`createGenerator` takes a palette and the motifs, patterns and layouts to use. Layouts are built from layout nodes. Each `fill(slot)` names a pattern slot, and every design assigns a pattern to each slot.

```js
import { createGenerator, split, fill, solid, over, cutout, border } from 'moquette';

const gen = createGenerator({
  palette: {
    colours: { indigo: '#22356b', sumi: '#1c1f26', kinari: '#f3ecdc', shu: '#d9452b', kin: '#c99a2e', sora: '#7fa7c9', matcha: '#7a9a4a', sakura: '#e9b2b5' },
    loud: ['shu', 'kin'],
    ink: '#14161b',
  },
  patterns: ['seigaiha', 'asanoha', 'dots', 'tiles'],
  motifs: ['semi', 'quarter', 'diamond'],   // fill the motif of open patterns such as `tiles`
  windows: ['circle', 'hexagon'],           // shapes a cutout may take
  layouts: {
    poster: split('y', [
      [.62, over(fill('primary'), cutout({ size: .6, stroke: 'ink', strokeWidth: 8 }, fill('secondary')))],
      ['*', solid('base', { anchor: 'text' })],
    ], { rule: 6 }),
    edge: border({ thickness: 18, slot: 'trim' }),
    divider: fill('trim'),
  },
});
```

`createGenerator` throws if the palette has fewer than `accents + 3` colours (default 6), or if the config names an unknown pattern, shape or layout.

## Compose designs

```js
const designs = gen.compose([
  { seed: 'first-post' },
  { seed: 'second-post', pinned: { base: 'indigo', patterns: { primary: 'asanoha' } } },
]);
```

- **Order:** items are processed in order, and each design depends only on the items before it. Appending an item leaves existing designs unchanged.
- **Pinning:** `pinned` fields override generated ones. A pinned design still counts as the previous design for the next item's colour rules.
- **Seeds:** `seed` should be stable for the item, for example a slug.

## Draw

```js
const { svg, anchors } = gen.draw(designs[0], 'poster', 420, 594);
// svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 594" …>…</svg>'
// anchors: { text: { x: 0, y: 368.28, w: 420, h: 225.72 } }
```

`draw(design, layout, width, height, options)` returns the SVG and the boxes of any regions the layout names with `anchor`. The options are:

| option | type | effect |
|---|---|---|
| `id` | string | prefix for element ids: letters, digits, `_`, `.` and `-`, starting with a letter or `_`. The default is built from the layout, the design and the size, so one design drawn at two sizes on a page doesn't clash; give an `id` to place two copies of the same drawing on one page |
| `content` | `{ slot: url }` | an image shown in the cutout filled by that pattern slot, instead of its pattern |
| `params` | object | values for `param()` in the layout and its patterns |
| `text` | `{ field: string }` | text for the layout's `text` nodes |
| `minCell` | number | the smallest cell, in px, that patterns subdivide or recurse into (default 1); larger values give smaller files |
| `inner` | boolean | return the drawing without its `<svg>` wrapper |
| `preserveAspectRatio` | string | set on the `<svg>` element; must be a valid SVG value such as `xMidYMid slice` or `none` |

## Save a design

A design is plain data. Store it, for example in a post's frontmatter, and pass it to `draw` later, or pin it in `compose`:

```yaml
base: indigo
accents: [kinari, shu, sora]
patterns: { primary: asanoha, secondary: tiles(diamond), trim: dots }
windows: { window: hexagon }
variant: 412093
```

`gen.check(design)` throws if a saved design names a colour, pattern, shape or layout alternative that the generator doesn't have. `gen.vocabulary` lists the accepted names.
