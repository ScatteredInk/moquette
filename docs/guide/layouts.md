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
| `split(axis, parts, { rule, ruleColour })` | cuts the region along `'x'` or `'y'`. Each part is `[size, child]` or `[size, child, { min }]`; `size` is a fraction of the length, 0 or more (or a value); a part with no length draws nothing; `'*'` parts share whatever is left; and an `'auto'` part takes the length its text needs (see [A region sized by its text](#a-region-sized-by-its-text)). `min`, a fraction of the length (or a value), is the least a part gives way to an `'auto'` part. `rule` draws a line of that width in px on each cut (`true` = 4), in `ruleColour` (default `'ink'`) |
| `fill(slot, { grid, strip })`, `fill({ pattern, key, grid, strip })` | fills the region with the design's pattern for `slot`, or with a pattern named in place of a slot (see [A pattern placed directly](#a-pattern-placed-directly)). `grid: [columns, rows]` lays a grid over the region, which a `subdivide` cuts along (see [A grid over a region](#a-grid-over-a-region)). In a long thin region the [strip rules](/guide/patterns#strips) apply; `strip: false` draws the pattern as it is |
| `solid(colour)` | fills the region with a colour slot |
| `over(...children)` | draws the children over the same region, in order |
| `edge({ side, thickness, colour, when })` | a stripe along `'left'`, `'right'`, `'top'` or `'bottom'` (default `'left'`); `thickness` is a fraction of the region's width (or height), default `.1`; `colour` defaults to `'contrast'` |
| `cutout({ shape \| windowSlot, content, fit, at, size, rotate, mirror, stroke, strokeWidth, colour, duotone }, child)` | a region outlined by a shape. `size` is the diameter as a fraction of the region's shorter side, default `.6` (a shape drawn beyond the unit box, such as a wide one, extends past it), or `[w, h]`, fractions of the region's width and height, or `'auto'`, round the text it holds (see [A cutout sized by its text](#a-cutout-sized-by-its-text)); `at` is its centre, default `[.5, .5]`; `rotate` and `mirror` turn it with everything in it (see [Placing a cutout](#placing-a-cutout)). The shape is `shape`, or the design's shape for `windowSlot` (default `'window'`). The region shows the item's image named by `content` (see [Cutout content](#cutout-content)); without one, or behind one with `fit: 'contain'`, it shows `child`, any layout node clipped to the outline, or `colour` (default `'base'`) when there is no child. A `fill` child fills a box 1.2 × `size` (each side of `[w, h]`) about the centre, grown to cover a shape that reaches past it, and its `when` is ignored, as before (its [`opacity`](#opacity) isn't); any other child is framed by the outline's bounding box, and with `when` false it leaves the cutout empty. `stroke` (a colour slot) and `strokeWidth` (px) draw its edge |
| `panels({ slots, count, jitter, rule, ruleColour })` | a row of panels along the longer side, filled with `slots` in turn: each entry is a pattern slot, or `{ pattern, key }` for a [pattern placed directly](#a-pattern-placed-directly). `count` maps minimum lengths to panel counts, e.g. `{ 0: 2, 600: 3, 1000: 4 }`: lengths are numbers of 0 or more, counts whole numbers from 1 to 100; the default is `{ 0: 3 }`. `jitter` (0 or more) moves each cut by up to ±jitter/2 of the length; above 1/count it counts as 1/count, so cuts never cross. `rule` draws a line of that width in px between panels (`true` = 6) |
| `border({ thickness, slot, join, corner })` | strips `thickness` px thick round all sides of the region, filled with `slot`, or with a [pattern placed directly](#a-pattern-placed-directly) (`pattern` and `key` in place of `slot`). See [Borders](#borders) |
| `anchor(name)` | an empty region whose box is reported |
| `box({ at, size }, child)` | a child region at `at` (top-left corner) with `size`, both as fractions of this region |
| `text({ field, optional, font, … })` | text from the item's `text`, set in one of the generator's fonts. See [Text](#text) |

Any node but `anchor` also takes [`opacity`](#opacity). `fill`, `cutout`, `panels` and `border` also take [`overprint`](#overprint).

Layout settings accept the same values as patterns (`range`, `pick`, `chance`, `once`, `param`, `lookup` …). They are seeded by the design's `seed`, so a design always gets the same proportions in a given layout. A `box`'s child, a cutout's child, a `split` part's child and an entry of `over` can be a `lookup` of layout nodes (see [Choosing by an item's params](#choosing-by-an-item-s-params)).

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
| `field` | (required) | key in the item's `text`. A field longer than 2000 characters is refused |
| `optional` | `false` | `true`: a missing or empty (`""`) field draws nothing. Otherwise the field is required: `draw` refuses an item without it (see [What a layout reads](#what-a-layout-reads)) |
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

## A region sized by its text

A split part whose size is `'auto'` takes the length its text needs along its lines, and the other parts give up room for it. Here the title of a book's spine takes the length it needs, and the patterned ends shrink to make room, each to no less than 7% of the spine:

```js
spine: split('y', [
  [range(.15, .29), fill('top'), { min: .07 }],
  ['auto', text({ field: 'spine', font: 'display', rotate: 90, case: 'upper', size: .45, pad: .16, align: 'centre', valign: 'middle', lines: 2 })],
  [range(.2, .37), fill('bottom'), { min: .07 }],
])
```

- A text node's need is its text on one line at its `size`, plus `pad` at each end, measured along its lines. At 60 × 300, "CONSECTETUR ADIPISCING" in Big Shoulders Display Black is set at 22.95px, 216.64px long; with 9.6px of pad at each end, the part needs 235.84px. When the text is shorter than the region is across, the pad is a fraction of the part's own length (`pad` is a fraction of the shorter side), and the need is the length at which the text just fits on one line at its size.
- Containers combine the needs inside them: `over` needs its largest child's need; `box` its child's need divided by its size along the axis; a `split` along the same axis, the largest of each part's need divided by its share (`'*'` and `'auto'` parts sharing what the numbered parts leave); a `split` across the axis, its largest part's need. A numbered part of size 0, a node whose `when` is false, a missing optional text and every other node need nothing.
- The parts give way in order. `'*'` parts share what the `'auto'` parts leave, each down to its `min` if it has one. Then numbered parts with a `min` shrink by one factor, each stopping at its min. Parts without a `min` keep their size. A `min` larger than the part's size keeps that size.
- `'auto'` parts that are still short of room share it in proportion to their needs; the text then fits in what it got, as text does in any region: it wraps up to `lines`, then shrinks. Without `'*'` parts, `'auto'` parts share what is left over equally.
- A `min` counts only when an `'auto'` part needs room: a split without `'auto'` parts draws as it would without it.
- The text decides how the layout is divided, never the layout's size: `reads[layout].size` is the look's size.
- An `'auto'` part is refused when the generator is made if it reaches no `text` node (through `over`, `box` and `split`), if a text node it reaches runs across the split's axis (its size is a fraction of its region across its lines), or if that text node's `rotate` isn't a constant. An `'auto'` part takes no `min`.

A page can set the text itself, as SVG text on moquette's lines: `draw` with `paintText: false` leaves the glyphs out, and [geometry](/guide/drawing#geometry) gives each text region's lines, `font`, `fontSize` and `rotate` ([Setting the text in the page](/guide/drawing#setting-the-text-in-the-page)).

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

For a cutout, the box is its size box: a square, or the rectangle a `size` of `[w, h]` or `'auto'` gives. In a cutout with `rotate` or `mirror`, the box is given before the turn, with a `transform` that puts it on the page ([Turned cutouts](/guide/drawing#turned-cutouts)). [Drawing](/guide/drawing#anchors) shows how to place HTML over a drawing with these boxes, and how to read a box that depends on the design.

## Placing a cutout

A `size` of one number is a fraction of the region's shorter side, so the outline keeps its proportions in any region. `[w, h]` are fractions of the region's width and height: the square then draws a rectangle, and `[1, 1]` is the region, edge to edge.

```js
cutout({ shape: 'square', size: [1, 1], content: 'photo' })             // the photo over the whole region
cutout({ shape: 'square', size: [.75, .5] }, fill('primary'))           // three quarters of the width, half the height
cutout({ shape: 'triangle', size: .5, rotate: range(-10, 10) })         // tilted, by its own angle in each design
cutout({ shape: once(pick('arch', 'semi'), 'form'), mirror: 'x' })      // a shape drawn from the seed, mirrored
```

- `[w, h]` sizes only a shape that doesn't keep its proportions, such as a square, a triangle or a polygon written as path commands. `createGenerator` refuses it, naming the shape, when any shape the cutout can name is curved, a star, a `polygon(n)`, a hexagon or a [built shape](/reference/shapes#built-shapes) that holds one; for a `windowSlot`, any of the look's `windows`.
- `at` and `size` are pairs or numbers whose numbers can be values, or one value that gives the whole: `size: lookup('grid', { blocks: [.75, .75] }, .5)`. Lists of one length under `once` with one key are drawn together: `at: once(pick([.3, .3], [.7, .7]), 'place')` and `size: once(pick(.6, .4), 'place')` give the first of both or the second of both.
- `shape` is a shape's name, or a value whose names are written in the look: `lookup`, [`byVariant`](/guide/variants#drawing-by-variant), [`byChoice`](/guide/choices#drawing-by-choice), `pick`, `once`, `cycle`, `cycleBy` or `shared`. A `param` is refused, as every shape a cutout can name is checked when the generator is made. `windowSlot` and `content` are plain names, and `fit` a plain choice.
- `rotate` is in degrees clockwise about the cutout's centre, default `0`. `mirror` is `'x'` (left and right swap), `'y'` (top and bottom swap), or `false` or `null` for none, the default. Both take any value. The outline is sized and mirrored, then turned.
- What the cutout holds turns and mirrors with it: its child, its image and its stroke, whose width stays in px. Mirrored text and pictures read backwards. For an upright picture in a turned outline, turn a part of a [built shape](/reference/shapes#built-shapes).
- A cutout isn't clipped to its region: a turned one can reach outside it.
- The design records none of this: a value's choice comes from the design's seed and the item's params.

## A cutout sized by its text

A cutout with `size: 'auto'` is cut round the text it holds, so a label or a sheet of paper is trimmed close to any title. Here the title sits on a tilted sheet of the base colour, in the lower left of a cover:

```js
box({ at: [0, .75], size: [2 / 3, .25] },
  cutout({ shape: 'square', size: 'auto', rotate: once(range(-2, 2), 'sheet') },
    over(solid('base'),
      text({ field: 'title', font: 'display', case: 'upper', size: .32, lines: 4, pad: .08, valign: 'bottom', on: 'base' }))))
```

- The text is set in the cutout's region, as it would be without the cutout: `size` and `pad` are fractions of that region, and a long title breaks onto up to `lines` lines, then shrinks until it fits. The region is the most room the text can have; a `box` round the cutout limits it.
- The outline goes round all the lines, from the first line's cap height to the last one's baseline and as wide as the longest, with the text's `pad` on every side. The child is clipped to it, as in any cutout, so the `pad` must hold the accents and descenders, which reach past the lines.
- The text's `align` and `valign` say which edges stay in place as the text grows: `left` and `bottom` keep the bottom-left corner. `at` is refused.
- The cutout holds a `text`, an `over` with at least one, or a `lookup`, `byVariant` or `byChoice` whose every entry is one of these. An `over` inside the `over` is looked into, and such a table among an `over`'s entries may hold no text when another entry is one. With several texts, the outline goes round them all, each with its own `pad`. The other entries of the `over` fill the outline: a cutout with a child doesn't draw its `colour`, so a plain sheet has a `solid` under its text. Text in a `box`, a `split` or another cutout inside it is refused, and so is `content`.
- A shape other than the square is drawn round the same rectangle, and can reach past the region. One that keeps its proportions is scaled evenly until the rectangle fits inside it, so a circle's diameter is the rectangle's diagonal; any other is stretched, so a diamond is twice the rectangle each way. The shape can be chosen by a value, or by the design for a `windowSlot`.
- `rotate` and `mirror` turn the outline and the text together about the outline's centre, after the text is set. A turned corner can pass the region's edge.
- With no text to go round (an optional text that is missing, or a text whose `when` is false), or a shape no rectangle fits in, the cutout draws nothing, its stroke and its other children included. A text of only spaces is still a line, and gets a sheet.
- `'auto'` is written plainly: a value can't give it. An `'auto'` split part doesn't measure a text inside a cutout.

A page can set the title on the sheet itself, as SVG text turned with it ([Setting the text in the page](/guide/drawing#setting-the-text-in-the-page)).

moquette measures only the text it sets, so the look needs the text's font. A page that measures the title itself can pass the sheet's size as params: `size: [param('w'), param('h')]`.

## Cutout content

A cutout shows an image from the item when it names one with `content`: the item's `content[name]`, a path beside the collection or a URL ([Image paths](/guide/drawing#image-paths)), cropped to fill the shape (`preserveAspectRatio="xMidYMid slice"`) or, with `fit: 'contain'`, whole inside it ([The whole image](#the-whole-image)). An image that names a part, `{ src, show }`, shows that part as large as fits in the shape ([The part of an image](/guide/drawing#the-part-of-an-image)). Only cutouts show images; a cutout without `content` shows none.

```js
cutout({ windowSlot: 'window', content: 'photo' }, fill('photo'))   // the photo, or the photo slot's pattern without one
cutout({ windowSlot: 'window', content: 'headshot' })                // the headshot, which every item must give
gen.draw({ id: 'quartet', content: { photo: '/quartet.jpg' }, design }, 'poster')
```

With a child, the image is optional: an item without it shows the child, and what the child reads is required only then (with `fit: 'contain'`, always). Without a child, the image is required: `draw` refuses an item without it.

### Duotone

`duotone` on the cutout recolours the image through two or more of the design's colour slots, listed from shadows to highlights. The image is made greyscale, then black takes the first colour, white the last, and the others are spaced evenly between.

```js
cutout({ shape: 'circle', content: 'photo', duotone: ['ink', 'a'] })                            // two tones
cutout({ shape: 'circle', content: 'photo', duotone: ['ink', 'base', 'paper'] })                // three, with the base in the midtones
cutout({ shape: 'circle', content: 'photo', duotone: ['ink', 'base', 'base', 'paper'] })        // a slot named twice covers more of the range
cutout({ shape: 'circle', content: 'photo', duotone: ['ink', { darkFirst: ['a', 'b'] }] })      // ink, the darker accent, the lighter one
cutout({ shape: 'circle', content: 'photo', duotone: ['ink', ['a', 'b', 'c']] })                // ink, and the first accent that stands off it
```

`paper` here is one of the palette's `fixed` colours. Each entry is one of:

- a colour slot.
- `{ darkFirst: ['a', 'b'] }`: its slots, two or more, from the darkest to the lightest of the design's colours, by the luminance WCAG contrast is measured with. Slots of equal luminance keep the order written. It can be anywhere in the run, more than once, or be the whole run: `duotone: [{ darkFirst: ['a', 'b'] }]`.
- a list of slots to choose from, as the first or the last entry, not both. The first slot in the list whose contrast with the run's other end is at least 3 is used (if none is, the one with the highest contrast), so a design whose first accent is dark still gets a readable image. When the other end is a `darkFirst`, the contrast is with its outermost colour: its darkest at the start of the run, its lightest at the end.

The whole run can be a [value](/guide/patterns#values), such as a [`lookup`](#choosing-by-an-item-s-params) by the item's params; an entry of the run can't. `false` or `null` leaves the image in its own colours.

```js
duotone: lookup('tones', { plain: false, light: [{ darkFirst: ['a', 'b'] }, 'paper'] }, ['ink', { darkFirst: ['a', 'b'] }])
```

`createGenerator` refuses a malformed run, or a slot the look lacks, in every run written in the look, including those inside values. A run that arrives through `param()` is checked when it is drawn. The design records nothing for a duotone: the order and the choice come from its colours.

### The whole image

`fit` says how the image sits in the outline: `'cover'`, the default, fills it; `'contain'` draws the whole image as large as fits inside it.

```js
// the whole sleeve photo in the design's window, with the base colour round it
cutout({ windowSlot: 'window', size: .8, content: 'sleeve', fit: 'contain', colour: 'base' })
// over a pattern
cutout({ shape: 'circle', content: 'sleeve', fit: 'contain' }, fill('primary'))
```

- Behind the image the cutout is drawn as it is without one: its child, else its `colour`. `colour: null` is the default, `'base'`, as in any cutout; an empty `over()` as the child leaves nothing behind the image. The order is child or colour, image, stroke. `duotone` recolours the image only.
- The image is upright in the cutout, turning with it, and no edge of the outline enters it, the edges of holes included; it can touch the outline. An image that names a part, `{ src, show }`, has that part placed so, and nothing round the part shows.
- The image is centred on the outline's bounding box when an image there is within 1% of the largest possible: in a circle or a square it is in the middle. Otherwise it goes where the largest fits: in a disc with a bite it moves away from the bite. The search for that place is bounded, so in an outline of many narrow pieces, or for a very long image, it can stop at a smaller one. Every engine draws the same.
- An empty outline, or one no image fits in, shows no image.
- `draw` needs the image's width and height. It reads them from the image's bytes, or takes them from `images`, and throws without them ([The size of an image](/guide/drawing#the-size-of-an-image)).
- What the child reads is required whether or not the item gives the image. The image is optional with a child and required without one.
- `fit` without `content` is refused for `'contain'` when the generator is made, and a pattern's cutout takes neither.

## Overprint

Pieces laid over each other cover what is under them. `overprint: 'inks'`, on a `fill`, `panels`, `border` or `cutout`, prints the node's colours over each other instead, as a risograph does: where two inks overlap, their colours multiply. `#9d7ad2` over `#6c5d80` gives `#422c69`, each channel's product. `overprint: 'all'` multiplies them with everything under the node too.

<div class="example">
<div v-html="ex.overprint.code"></div>
<div v-html="ex.overprint.svg"></div>
</div>

- Every colour slot but `base` is an ink: the accents, `contrast`, `ink` and the palette's `fixed` colours. An ink doesn't darken itself, but two slots with the same hex are two inks and darken each other; the order of the inks makes no difference. A light ink barely shows on a dark one.
- `base` is the stock, not an ink. Where an ink lies on it alone, the ink keeps its colour. A piece in the base colour covers the inks drawn before it. Over a pattern whose `ground` is an ink, every other ink multiplies with that ground.
- With `'inks'`, the node covers what is under it, as without `overprint`: its inks multiply with each other only.
- With `'all'`, the inks also multiply with everything drawn before the node, the stock included, and its pieces in the base colour aren't painted: they only clear the node's own inks, and what is under the node shows there. It reaches as far out as the nearest pattern, outline, faded node or overprinting node that holds the node, and never the page behind the drawing. A `fill` directly in a cutout reaches as far as the outline. To print what a cutout holds over what is under the cutout, say it on the cutout.
- It is said in a layout, not in a pattern, so the same pattern can overprint in one layout and not in another. It reaches everything drawn in the node: patterns drawn with `ref`, shapes in shapes, and layout nodes in a pattern's regions. An `overprint` inside a node that overprints isn't read.
- `false`, the default, or `null` is none. A value can switch it for an item: `overprint: lookup('kind', { plain: false }, 'inks')`. Another constant is refused when the generator is made; a value that gives another, when it is drawn.
- A cutout showing its image prints as one piece: the image and the edge are drawn as usual, then multiplied together by `'all'`; `'inks'` changes nothing. White changes nothing under it and black prints black, so an image that should vanish in its highlights ends its [`duotone`](#duotone) in a white, not in `base`: `cutout({ shape: 'square', content: 'drawing', duotone: ['ink', 'white'], overprint: 'all' })`, with `white` one of the palette's `fixed` colours.
- A cutout that overprints can't hold a `text` node, or another cutout with `content`, and is refused when the generator is made: put them in a cutout beside it. A cutout with `size: 'auto'` always holds text, so a `fill` in it takes `overprint` instead.
- Where two inks meet edge to edge, moquette's overlap of neighbouring pieces shows as a dark line up to a pixel wide. A `rule` along the cut hides it.
- With [`opacity`](#opacity), the node is overprinted, then faded. `overprint: 'all', opacity: .5` is a thinner ink, and a faded shape inside the node is a tint of its ink.
- The [colour rules](/guide/colour) take each colour alone on the base, so overlaps aren't checked. [`geometry`](/guide/drawing#geometry) doesn't report overprint.

In the SVG, each ink is a plate: a rectangle in its colour behind a mask that holds the node's pieces in that ink. [Content policies](/guide/drawing#content-policies) says what a page that refuses inline styles shows. The node is drawn once for the base and once for each ink, and once more where a base piece can lie on an ink, so it takes longer to draw, and the nodes of every plate count towards a drawing's [limits](/guide/patterns#output). `toPng` draws one more full-size layer for each ink and one for the base: three to seven times as long with `'inks'` on the example looks, and about half of that with `'all'`.

## Opacity

Every node that draws takes `opacity`, in a layout and in a pattern; `anchor` doesn't. It is a number from 0 to 1, default `1`, or a value: `opacity: .7` lets 30% of what is under the node show through.

<div class="example">
<div v-html="ex.opacity.code"></div>
<div v-html="ex.opacity.svg"></div>
</div>

- The node is drawn whole, with its image, child and edge, then faded as one piece, so its own overlapping parts don't show through each other. It is written as the `opacity` attribute on a group.
- `over` in a layout, and `ground`, `layers`, `turn` and `skew` in a pattern, take it in JSON, `{ "type": "over", "children": […], "opacity": 0.7 }`, or spread in code, `{ ...over(…), opacity: .7 }`.
- In a pattern, a value can differ from cell to cell: `shape('circle', { colour: 'a', opacity: range(.3, .9) })`.
- A constant outside 0 to 1 is refused when the generator is made, also one written inside a value (`pick(.5, 2)`). A value that gives one outside, from a param, a `range` or a `step`, counts as 0 or 1.
- It is written to three decimal places; one that rounds to 0 or 1 is drawn as 0 or 1.
- At 0 nothing is painted, but anchors, required fields and errors are as at 1. At 1 the SVG is as without it.
- Neighbouring pieces overlap by up to half a pixel, so that no gap shows between them. Faded one by one, they show the overlap: fade the node that holds them instead. So a mitred `border` whose pattern's outermost node is faded shows its strips' overlap along each corner's diagonal; `opacity` on the `border` doesn't.
- A pattern that doesn't repeat, tiled along a long region, is faded once, not tile by tile.
- The [colour rules](/guide/colour) take each colour as solid, so what a faded colour looks like over another isn't checked. [`geometry`](/guide/drawing#geometry) doesn't report opacity.

## Choosing by an item's params

`lookup(name, values, otherwise)` gives the entry of the table `values` whose key is the item's param `name`, else `otherwise`. In JSON it is `{ "value": "lookup", "name": …, "values": { … }, "otherwise": … }`.

```js
// a deck of cards: each card holds its suit and rank
{ id: 'spades-q', text: { index: 'Q' }, params: { suit: 'spade', rank: 12 } }
{ id: 'joker-1', text: { index: 'JOKER' }, params: { rank: 'joker' } }

box({ at: [.17, .12], size: [.66, .76] }, lookup('rank', { 11: jack, 12: queen, 13: king, joker: jester }, fill('face')))
box({ at: [.03, .03], size: [.12, .08], when: lookup('rank', { joker: false }, true) },
    text({ field: 'index', colour: lookup('suit', { spade: 'ink', heart: 'red' }) }))
```

- The param is read as `param` reads it: the item's `params`, with draw's `options.params` laid over them.
- Keys are text. A value matches the key that is its text form: `12` and `"12"` match the key `12`, `true` matches `"true"`. A param that isn't a string, a number or a boolean is refused where it is looked up, naming the param.
- `otherwise` is given when the param is missing or matches no key. Without `otherwise`, the param is required.
- An entry, or `otherwise`, can be a value node, resolved in its place, as in `pick`, or another lookup, reached only for that entry: `lookup('suit', { spade: false, heart: lookup('rank', { 12: true }, false) })` is true only for the queen of hearts.
- A lookup works wherever a value does: in layouts and patterns, in any option and in `when`.
- In place of a child, a lookup's entries and `otherwise` are layout nodes, and exactly one is drawn: a `box`'s child, a cutout's child, a `split` part's child or an entry of `over`. In a pattern, a lookup can stand for any child and for an entry of `layers` ([Regions](/guide/patterns#regions)). A layout and an alternative can't be a lookup; a lookup in a cutout's `shape` chooses between shapes' names ([Placing a cutout](#placing-a-cutout)). A `fill` a lookup chooses for a cutout fills the same box as the cutout's own `fill`. In an `'auto'` split part, each entry and `otherwise` must reach a `text` node, and the part's need is the chosen entry's.
- A table can't have the key `type` or `value`: `createGenerator` refuses it, naming the key, so a table is never taken for a node.
- The entry is chosen from params alone. The design records nothing for a lookup: changing a param changes the drawing, never the stored design. Alternatives are still chosen by `compose`. A table read by the item's variant is [`byVariant`](/guide/variants#drawing-by-variant), and one read by a choice the design records is [`byChoice`](/guide/choices#drawing-by-choice).
- A value no key of a lookup matches, when the lookup has no `otherwise`, is a problem, `unmatched` ([Missing fields](/guide/drawing#missing-fields)).

## What a layout reads

A layout reads three kinds of field from an item: text (from its `text` nodes), images (named by its cutouts' `content`) and params (from `param()` and `lookup()` anywhere in it, or in a pattern one of its slots can choose or it [places directly](#a-pattern-placed-directly)). Each is required unless the look gives a fallback:

| field | required unless |
|---|---|
| text | every `text` node reading it has `optional: true` |
| image | every cutout naming it has a child |
| param | every `param()` and `lookup()` reading it has an `otherwise` |

A field read only inside a cutout's child is required only of an item that doesn't give the cutout's image; with `fit: 'contain'`, which draws the child behind the image, it is required of every item.

`gen.reads[layout]` states what a layout reads, as plain data, in the look's order:

```js
gen.reads.card
// { size: [1200, 630],
//   text: { title: { required: true }, site: { required: true } },
//   content: { photo: { required: false } },
//   params: { photo: { required: false, default: false } },
//   alternatives: {},
//   variants: {} }
```

- `size` is the look's `sizes[layout]`, or `null`.
- `text`, `content` and `params` list every field the layout can reach, in any alternative, in any cutout's child, in any pattern its slots can choose or it places directly and in any entry of a lookup, each as `{ required }`. A param that isn't required also has `default` when every read gives the same constant `otherwise`; a lookup's `otherwise` is its result, not the param's default, so a param a lookup with `otherwise` reads has no `default`.
- A param a lookup reads also has `values`: the keys of every lookup reading it, each once. Whole numbers from 0 written plainly (`"1"`, `"12"`) come first, ascending, then the rest in the order given, as JSON orders keys (`"-1"`, `"1.5"` and `"07"` keep their place). A param no lookup reads has no `values`.
- A param every read of which is a lookup without `otherwise` also has `closed: true`: its `values` are all the look accepts. A param's type isn't declared: `12` and `"12"` match the same key.

```js
deck.reads.face.params.suit   // { required: true, values: ['spade', 'heart'], closed: true }
deck.reads.face.params.rank   // { required: true, values: ['1', …, '13', 'joker'] }   a pattern also reads it with param('rank')
```

- `alternatives` gives each alternative's `{ text, content, params }`, or `{}` for a layout without alternatives. A field is required at the top level if any alternative requires it.
- `variants` gives the same for each of the look's [variants](/guide/variants), or `{}` in a look without them.

An item with a design needs what its design reaches: the alternative it draws, the nodes whose `when` is true, the children of cutouts whose image isn't given or has `fit: 'contain'`, the entries its lookups choose by its params, the patterns it chose for the slots those nodes fill, and the patterns those nodes place directly. Every read in those counts, whatever a value later picks: `pick(.3, param('u'))` needs `u` for every design. A lookup under `pick`, `cycle` or another value that differs from cell to cell counts with all its entries. A draft, an item without a design, needs what its params and images reach in every alternative and in every pattern its slots allow: a `when` without a value drawn at random (`pick`, `range`, `chance`) and every lookup are resolved by its params, so a draft joker reaches the jester and not the pips. A `when` inside a pattern isn't resolved; a lookup standing for a child in a pattern is resolved by the params, like one in a layout. [Drawing](/guide/drawing#missing-fields) describes what `draw` does with a missing field, and `gen.problems(item)` lists an item's missing and unmatched fields and the fields no layout reads.

A [built shape](/reference/shapes#built-shapes) is read wherever it is reached: through a cutout's `shape`, also in a pattern's region, through the design's window (for a draft, every window), through a pattern `shape` node's kind, with or without a child, and through the motif of an open pattern (for a draft, every motif). Its parts' options count as the layout's reads, so a param read only by parts is read. A kind given by `param` reaches the shape the item's value names, and one given by `lookup` only the chosen entry; a kind given by `pick` reaches every shape it can name. `gen.reads[layout]`, which has no item, counts the parts of every built shape a kind given by `param` could name. Parts never vary from cell to cell: a part's `when` without a value drawn at random is resolved by the params, for designs and drafts, so only the parts it keeps are read.

## Borders

`border({ thickness, slot, join, corner })` draws a frame round its region: a strip along each side, `thickness` pixels deep (default 14), filled with the pattern for `slot`, or the one `pattern` names. Each strip's pattern starts from a corner and repeats along the side. `join` sets how the strips meet at the corners:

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

The generator's pattern slots are every `slot` used by `fill`, `panels` and `border` across its layouts, and in the layout nodes inside any pattern a filled slot can choose or a layout [places directly](#a-pattern-placed-directly), including through `ref`. Its window slots are every `windowSlot` used by a cutout without a `shape`, in the same places. `compose` fills each slot for every design, but for a slot only layouts with a [fixed design](#fixed-designs) reach; `gen.vocabulary.slots` lists the slots it fills. A design made before the look gained a slot still fits it: `draw` fills the slot from the design's seed. Without a palette, patterns aren't read, so the slots inside them aren't found.

A pattern that can draw a slot again, through `fill`, `ref`, a pattern placed directly or other slots' patterns, is not a choice for that slot, as if `look.slots` left it out. A slot left with no choices is refused when the generator is made, naming it. A design chooses one pattern per slot, however many regions draw it.

`look.slots` limits a pattern slot to some of the patterns:

```js
slots: { trim: ['dots', 'zigzag'] }
```

## A pattern placed directly

A slot is a choice: the look says what it may hold, and each design records what it holds. A pattern that never varies isn't a choice, so the layout names it in place of a slot, and no design mentions it. `fill` and `border` take `pattern` in place of `slot`, and an entry of `panels`' `slots` can be `{ pattern }` or `{ pattern, key }`:

```js
layouts: {
  masthead: over(fill({ pattern: 'waves', key: 'strip' }), text({ field: 'title', font: 'display' })),
  cover: over(fill('cover'), border({ pattern: 'zigzag', thickness: 14 })),
  spine: panels({ slots: ['cover', { pattern: 'waves' }] }),
},
patterns: { waves: { pattern: layers(…), choice: false }, dots: true, checker: true, zigzag: true },
slots: { cover: ['dots', 'checker'] },
// a composed design: patterns: { cover: 'dots' }
// in JSON: { "type": "fill", "pattern": "waves", "key": "strip" }
```

- Any place a slot can fill takes one, in a layout and in a [pattern's regions](/guide/patterns#regions). A `fill` or `border` with both `slot` and `pattern`, or with neither, is refused when the generator is made.
- `pattern` is the name of one of the look's patterns, with `choice: false` or without, or of a built-in pattern. It isn't a pattern written in place: a pattern used once is named in `patterns`. Placing a pattern doesn't take it out of the slots' choices; `choice: false` does.
- An open pattern is named with its motif, one of the look's `motifs`: `'tiles(triangle)'`.
- The name can be a value whose results are all written in the look: `lookup`, [`byVariant`](/guide/variants#drawing-by-variant), [`byChoice`](/guide/choices#drawing-by-choice), `cycle`, `cycleBy`, `pick`, `once` or `shared`, but not a `param`. `cycle` and `cycleBy` count as in any setting, so `cycle` works in a pattern's region that counts columns. A pattern picked at random this way isn't recorded in the design or balanced along the series; one that varies along the series belongs in a slot.
- The pattern is drawn in the colour slots of the design the layout is drawn with, and the [strip rules](/guide/patterns#strips) and `strip: false` apply. It starts its own counters and `depth`.
- Its random values come from the design's `seed` and its `key`; without a `key`, from the pattern's name, motif included. A pattern placed twice draws the same twice, in any layout, and two keys give two versions of it. A `border`'s `corner` pattern takes its random values from the same key as the strips. `key` is a plain name, and is refused without `pattern`.
- An unknown pattern, an open pattern without a motif or with one the look lacks, and a pattern using a colour slot or shape the look lacks are refused when the generator is made, naming the node. Without a palette, the name isn't checked.
- A pattern that can draw itself again through a pattern placed directly is refused. A pattern draws itself again only through [`ref`](/guide/patterns#recursion).
- `compose`, `options` and `choose` give no choice for it, and `gen.vocabulary.slots` doesn't list it. The slots filled inside it are the look's slots, and each design chooses them.

A slot that allows a single pattern can be replaced by the pattern. Give the slot's name as `key`, unless the pattern has that name, and every drawing stays the same:

```js
// a slot with one pattern
slots: { strip: ['waves'] }, layouts: { masthead: fill('strip') }
// the pattern placed directly, with the same drawings
layouts: { masthead: fill({ pattern: 'waves', key: 'strip' }) }
```

Without the `key`, the random values differ, and [`changes`](/guide/collections#changing-the-look) lists the items that draw differently. A stored design that holds the slot's entry keeps its default SVG ids. One that lacks it (a design made before the look had the slot) draws the same picture with other default ids; give `draw` an `id` where ids must not move. `changes` doesn't compare ids.

## A grid over a region

A title's panel and the pattern under it line up when both keep to the same lines. `grid: [columns, rows]` on a `fill` lays those lines over its region, evenly spaced. A [`subdivide`](/guide/patterns#recursion) that fills the region cuts along them, and whatever shares the region is placed on them by fractions of it:

```js
over(
  fill('cover', { grid: [8, 4] }),
  // from the first column line to the seventh, and from the first row line to the third
  box({ at: [1 / 8, 1 / 4], size: [6 / 8, 2 / 4] }, over(solid('base'), text({ field: 'title', font: 'display' }))),
)
// in JSON: { "type": "fill", "slot": "cover", "grid": [8, 4] }
```

Over 740 × 714 px, the cells of an 8 × 4 grid are 92.5 × 178.5 px.

- `columns` and `rows` are whole numbers from 1 to 64. The pair, or either number, can be a value: `grid: lookup('format', { tall: [4, 12] }, [8, 4])`. `createGenerator` refuses a wrong constant, including those inside values; `draw` and `geometry` refuse a wrong grid a value gives.
- It works with a slot or a pattern placed directly, in a layout or in a [pattern's region](/guide/patterns#regions). `panels` and `border` don't take it.
- The layout places nodes on the grid with the fractions they already take; nothing snaps to it. They line up when they share the `fill`'s region, as the entries of an `over` do. A cutout's own `fill` covers a box larger than the cutout ([Nodes](#nodes)), and its grid lies over that box.

**What `subdivide` does with it.**

- A block that spans several cells is cut only on a grid line: the one nearest to where `ratio` would cut, or the nearer to the block's start when two are as near. It is cut across its longer side in px, but not across a side one cell long while the other has a line left. A block of one cell goes on dividing as it does without a grid. So every cut lies on a grid line or inside one cell, at any size and with any `ratio`.
- `depth`, `min`, `stop`, `rule`, the smallest block drawn and the random values are those it has without a grid. An 8 × 4 grid has 32 cells, which takes 5 levels to reach; with a smaller `depth`, or in a block that `stop` ends early, some lines aren't cut. For a cut on every line, set `min` to `depth`.
- It applies to a `subdivide` that divides the whole region: the pattern itself, or one in its `layers` or reached through `ref`. One inside a cell, a shape or a turned frame ignores the grid.
- In a region more than 3:1, a `subdivide` that a `lookup` chooses in the pattern is drawn over the whole region, not tiled in square cells as the [strip rules](/guide/patterns#strips) tile it without a grid.

Other patterns draw as they do without a grid. A lattice sets its own cells; for even cells that fill the region, use a `subdivide` whose `min` is its `depth`. A `grid` on a `fill` none of whose patterns has such a `subdivide` is refused when the generator is made; without a palette this isn't checked. In a look with [variants](/guide/variants), each variant is checked as a look of its own, so a `grid` is refused for a variant whose pattern can't use it, though another variant's can.

[`geometry`](/guide/drawing#geometry) gives the `grid` on the `fill`'s region, so a page can place HTML on the same lines: the line after column `i` is at `x + w * i / columns` of the region's `box`. It doesn't say which lines the pattern cut. The design records nothing for a grid. Adding one redraws only the items whose cuts weren't already on its lines, and [`changes`](/guide/collections#changing-the-look) lists them.

## Fixed designs

A layout is drawn with the item's design. A layout that must be the same on every item, such as the back of a deck of cards, can be given a design of its own in the look's `fixed`: the fixed design. It is drawn with that design on every item, in place of the item's.

```js
layouts: {
  face: over(fill('primary'), text({ field: 'rank', font: 'serif' })),
  back: over(solid('paper'), box({ at: [.05, .035], size: [.9, .93] }, over(fill('back'), border({ thickness: 14, slot: 'back' })))),
},
fixed: {
  back: { base: 'plum', accents: ['saffron', 'cream', 'sky'], contrast: 'jade', patterns: { back: 'backfield' }, seed: 1 },
},
```

- A fixed design has the [design format](/guide/designs#format) and is checked by [`check`](/guide/concepts#checking-a-design)'s rules when the generator is made. A colour, pattern, window or alternative the look doesn't have is refused, naming the layout and the field: `fixed.back.base: …`. So is a fixed design for a layout the look doesn't have. Removing a colour from the palette that a fixed design names is refused in the same way. Every entry a fixed design gives is checked, for a slot its layout doesn't reach too; in a stored design, a pattern for a slot items' designs don't choose isn't read.
- It is given in full: `base`, `accents`, `contrast`, `seed`, a pattern for every pattern slot and a shape for every window slot the layout reaches with it, including the slots filled inside the patterns it names and those the layout [places directly](#a-pattern-placed-directly), and the layout's alternative if it has [alternatives](#alternatives). A missing one is refused, naming it: `fixed.back.contrast is missing: …`. It gives no entry for a pattern the layout places directly: `patterns: {}` if the layout reaches no slot. In a look with [named choices](/guide/choices#fixed-designs), it also gives each one the layout reaches. Taking an entry out of a fixed design changes the layout's default SVG ids, as any change to it does.
- Inside the layout, colour slots, pattern slots, window slots, the alternative and every random value come from the fixed design and its seed, as they would from an item's design.
- The layout reads nothing of the item but its size. A `text` node, `param()`, `lookup()`, a cutout's `content` and an `'auto'` part are refused when the generator is made, naming the node: in the layout, in each of its alternatives, in every pattern its fixed design names or the layout places directly and every pattern those draw with `ref` or through the slots filled inside them, and in every [built shape](/reference/shapes#built-shapes) those name. Counters and `anchor` are allowed.
- Its size is resolved as for any layout ([Size](/guide/drawing#size)), so it may come from the item. At equal sizes, every item's drawing is the same SVG, byte for byte, ids included.
- `draw` and `geometry` draw it for any item, a draft included.
- Items' designs don't choose a slot only layouts with fixed designs reach, or the alternative of a layout with a fixed design: `compose` and `options` give them no choice for it, and `gen.vocabulary.slots` doesn't list such a slot. A slot other layouts also reach is chosen by each item. A stored design that names such a slot or alternative still fits; its choice isn't drawn.
- `gen.reads[layout]` lists no field for it, and `gen.problems` finds none in it.
- `compose`, `options`, `choose` and `refit` don't read or change a fixed design.
- Without a palette, a fixed design holds layout choices only: `windows`, `layouts`, `seed` and `choices`.
- In a look with variants, it is written `{ variant, design }`; see [Variants](/guide/variants#fixed-designs).
- `changes` lists a layout both looks give a fixed design once, not per item; see [Changing the look](/guide/collections#changing-the-look).
