<script setup>
import { data as ex } from './layouts.data.js'
</script>

# Layouts

A layout is one format an item is drawn in, such as a record sleeve, a poster or a social card. It divides the drawing into regions and says what fills each one: a pattern, a colour, text or an image. A look can define multiple layouts. Layouts that use the same design use the same colours and patterns.

A layout is a tree of nodes, registered by name in `look.layouts`. An item is drawn into it with `gen.draw(item, name)`.

In the examples, the design has the base `kinari`, the accents `indigo`, `shu` and `kin`, and the patterns `seigaiha` (primary), `dots` (secondary) and `zigzag` (trim).

## Nodes

| node | effect |
|---|---|
| `split(axis, parts, { rule, ruleColour })` | cuts the region along `'x'` or `'y'`. Each part is `[size, child]`; `size` is a fraction of the length, 0 or more (or a value); a part with no length draws nothing; and `'*'` parts share whatever is left. `rule` draws a line of that width in px on each cut (`true` = 4), in `ruleColour` (default `'ink'`) |
| `fill(slot, { strip })` | fills the region with the design's pattern for `slot`. In a long thin region the [strip rules](/guide/patterns#strips) apply; `strip: false` draws the pattern as it is |
| `solid(colour)` | fills the region with a colour slot |
| `over(...children)` | draws the children over the same region, in order |
| `edge({ side, thickness, colour, when })` | a stripe along `'left'`, `'right'`, `'top'` or `'bottom'` (default `'left'`); `thickness` is a fraction of the region's width (or height), default `.1`; `colour` defaults to `'contrast'` |
| `cutout({ shape \| windowSlot, at, size, stroke, strokeWidth, colour, duotone }, child)` | a region outlined by a shape. `size` is the diameter as a fraction of the region's shorter side, default `.6` (a shape drawn beyond the unit box, such as a wide one, extends past it); `at` is its centre, default `[.5, .5]`. The shape is `shape`, or the design's shape for `windowSlot` (default `'window'`). The region is filled by `child` (a `fill`), or with `colour` (default `'base'`) when there is no child. `stroke` (a colour slot) and `strokeWidth` (px) draw its edge |
| `panels({ slots, count, jitter, rule, ruleColour })` | a row of panels along the longer side, filled with `slots` in turn. `count` maps minimum lengths to panel counts, e.g. `{ 0: 2, 600: 3, 1000: 4 }`: lengths are numbers of 0 or more, counts whole numbers from 1 to 100; the default is `{ 0: 3 }`. `jitter` (0 or more) moves each cut by up to ±jitter/2 of the length; above 1/count it counts as 1/count, so cuts never cross. `rule` draws a line of that width in px between panels (`true` = 6) |
| `border({ thickness, slot, join, corner })` | strips `thickness` px thick round all sides of the region, filled with `slot`. See [Borders](#borders) |
| `anchor(name)` | an empty region whose box is reported |
| `box({ at, size }, child)` | a child region at `at` (top-left corner) with `size`, both as fractions of this region |
| `text({ field, font, … })` | text from the item's `text`, set in one of the generator's fonts. See [Text](#text) |

Layout settings accept the same values as patterns (`range`, `pick`, `chance`, `once`, `param` …). They are seeded by the design's `seed`, so a design always gets the same proportions in a given layout.

<div class="example">
<div v-html="ex.split.code"></div>
<div v-html="ex.split.svg"></div>
</div>

<div class="example">
<div v-html="ex.edge.code"></div>
<div v-html="ex.edge.svg"></div>
</div>

<div v-html="ex.panels.code"></div>
<div class="art" v-html="ex.panels.svg"></div>

## Text

`text` sets a field of the item's `text` (`{ field: '…' }`, with draw's `options.text` laid over it) in its region, using a font from `look.fonts`, and draws it as outlines. The output is the same wherever it is viewed and needs no fonts installed. Each glyph's outline is written once per drawing, in `<defs>`, and reused for every occurrence, which keeps files small.

```js
import { readFile } from 'node:fs/promises';
import { createGenerator, loadFont, over, fill, box, text } from 'moquette';

const display = loadFont(await readFile('fonts/Shrikhand-Regular.ttf'));
const gen = createGenerator({
  …,
  fonts: { display },
  sizes: { sleeve: [600, 600] },
  layouts: {
    sleeve: over(fill('primary'), box({ at: [.52, .06], size: [.42, .3] }, text({ field: 'title', font: 'display', size: .3, lines: 3, align: 'right' }))),
  },
});
gen.draw({ id: 'heat-wave', text: { title: 'Heat Wave' }, design }, 'sleeve');
```

| option | default | meaning |
|---|---|---|
| `field` | (required) | key in the item's `text`. A missing or empty field draws nothing; a field longer than 2000 characters is refused |
| `font` | the first font | name in `look.fonts`; an unknown name is refused when the generator is made. In a generator with no fonts, a text node with text to set is refused when drawn |
| `size` | `.5` | cap height, as a fraction of the region's height (less padding) |
| `colour` | `'ink'` | colour slot |
| `on` | none | a colour slot the text sits on. The text takes `colour` or `light`, whichever contrasts more with it |
| `light` | `'base'` | the light alternative for `on` |
| `align` | `'left'` | `'left'`, `'centre'` or `'right'` |
| `valign` | `'top'` | `'top'`, `'middle'` or `'bottom'` |
| `case` | `'none'` | `'upper'` converts to capitals |
| `tracking` | `0` | extra space between letters, as a fraction of the font size |
| `leading` | `1.15` | line spacing, as a multiple of the font size |
| `lines` | `3` | maximum number of lines; text wraps at spaces |
| `fit` | `'shrink'` | reduce the size until the text fits `lines` and the region; `'none'` keeps the size and drops extra lines |
| `pad` | `0` | inset, as a fraction of the region's shorter side |
| `rotate` | `0` | runs the text along a tall region, e.g. a book spine: `90` reads from top to bottom, `270` from bottom to top |

**Loading fonts:**
- `loadFont(bytes)` reads TrueType, OpenType (CFF) and WOFF files with [opentype.js](https://github.com/opentypejs/opentype.js) and applies the font's kerning. It throws if the bytes aren't a font.
- `loadFont(bytes, { variation: { wght: 700 } })` draws a variable font at that instance; axes left out keep their defaults. It throws if the font isn't variable or has no such axis.
- In a CLI config, `fonts` may give file paths, relative to the config file, or `{ path, variation }`.
- Any font the user is licensed to use works. Fonts in Google Fonts are under the SIL Open Font License or Apache 2.0.

**Limits:**
- Glyphs are set left to right with the font's kerning and ligatures, without complex shaping or bidirectional layout. Complex scripts and right-to-left text are not supported. Ligatures apply only where opentype.js supports the font's substitutions; otherwise the text is set one character at a time.
- Newlines and other whitespace count as spaces. Lines break only where the text wraps.
- With `fit: 'none'`, lines beyond `lines` are dropped without an error.

## Anchors

A layout node with `anchor: 'name'` reports its region's box from `draw`, in `anchors`. Every layout constructor that takes options accepts `anchor`: `split`, `fill`, `solid`, `edge`, `cutout`, `panels`, `border`, `box` and `text`, as in `solid('base', { anchor: 'text' })` or `cutout({ …, anchor: 'window' }, fill('primary'))`. `over` takes no options; in JSON, any node can carry `"anchor"`. `anchor(name)` is a node that draws nothing and only reports its box.

<div class="example">
<div v-html="ex.cutout.code"></div>
<div v-html="ex.cutout.svg"></div>
</div>

`anchors` for this layout:

```json-vue
{{ ex.cutout.anchors }}
```

For a cutout, the box is the outline's bounding square. [Drawing](/guide/drawing#anchors) shows how to place HTML over a drawing with these boxes, and how to read a box that depends on the design.

## Cutout content

A cutout is a shaped window, and what shows through it is usually a slot's pattern. Give an image for that slot in the item's `content`, and the window shows the image instead, cropped to fill it (`preserveAspectRatio="xMidYMid slice"`):

```js
cutout({ shape: 'circle' }, fill('photo'))                 // in the layout: a circle showing the photo slot
gen.draw({ id: 'quartet', content: { photo: '/quartet.jpg' }, design }, 'poster')   // the circle shows the photo
```

Any slot can carry an image. Only cutouts show images; a plain `fill` region draws its pattern.

`duotone: [dark, light]` on the cutout recolours the image in two of the design's colour slots: it is made greyscale, then its tones are mapped from the `dark` colour (shadows) to the `light` colour (highlights).

One end may be a list of slots. The first slot in the list whose contrast with the other end is at least 3 is used (if none is, the one with the highest contrast), so a design whose first accent is dark still gets a readable image: `duotone: ['ink', ['a', 'b', 'c']]`.

```js
cutout({ shape: 'circle', size: .6, duotone: ['ink', 'a'] }, fill('primary'))
```

## Borders

`border({ thickness, slot, join, corner })` draws a frame round its region: a strip along each side, `thickness` pixels deep (default 14), filled with the pattern for `slot`. Each strip's pattern starts from a corner and repeats along the side. `join` sets how the strips meet at the corners:

| `join` | corners |
|---|---|
| `'mitre'` (default) | full-length strips cut at 45° where they meet |
| `'butt'` | the top and bottom strips run the full width; the sides stop at them |
| `'corner'` | the strips stop at `t × t` corner squares. `corner` is a colour slot, `'pattern'` (one cell of the strip's pattern), or a pattern node. Setting `corner` implies `join: 'corner'` |

<div class="art-grid">
  <figure><div v-html="ex.mitre.svg"></div><figcaption>join: 'mitre'</figcaption></figure>
  <figure><div v-html="ex.butt.svg"></div><figcaption>join: 'butt'</figcaption></figure>
  <figure><div v-html="ex.corner.svg"></div><figcaption>corner: 'b'</figcaption></figure>
</div>

Strips use the [strip rules](/guide/patterns#strips): patterns without repetition are tiled in clipped squares, and lattices are drawn one cell deep.

## Alternatives

A layout in `layouts` can be a set of named alternatives instead of a single layout:

```js
layouts: {
  card: {
    tall: split('y', [[.5, fill('primary')], ['*', fill('secondary')]]),
    wide: split('x', [[.5, fill('primary')], ['*', fill('secondary')]]),
  },
}
```

`compose` chooses an alternative for each design and records it (`layouts: { card: 'wide' }`). `gen.options` with `keep: ['layouts']` keeps a design's alternatives.

## Slots

The generator's pattern slots are every `slot` used by `fill`, `panels` and `border` across its layouts. Its window slots are every `windowSlot` used by a cutout without a fixed `shape`. `compose` fills each slot for every design; `gen.vocabulary.slots` lists them.

`look.slots` limits a pattern slot to some of the patterns:

```js
slots: { trim: ['dots', 'zigzag'] }
```
