<script setup>
import { data as ex } from './layouts.data.js'
</script>

# Layouts

A layout is one format an item is drawn in, such as a record sleeve, a poster or a social card. It divides the drawing into regions and says what fills each one: a pattern, a colour, text or an image. A look can define multiple layouts. Layouts that use the same design use the same colours and patterns.

A layout is a tree of nodes, registered by name in `look.layouts`. An item is drawn into it with `gen.draw(item, name)`.

In the examples, the design has the colours `kinari` (`base`), `indigo` (`a`), `shu` (`b`) and `kin` (`c`), and the patterns `seigaiha` (primary), `dots` (secondary) and `zigzag` (trim).

## Nodes

| node | effect |
|---|---|
| `split(axis, parts, { rule, ruleColour })` | cuts the region along `'x'` or `'y'`. Each part is `[size, child]` or `[size, child, { min }]`; `size` is a fraction of the length, 0 or more (or a value); a part with no length draws nothing; `'*'` parts share whatever is left; and an `'auto'` part takes the length its text needs (see [A region sized by its text](#a-region-sized-by-its-text)). `min`, a fraction of the length (or a value), is the least a part gives way to an `'auto'` part. `rule` draws a line of that width in px on each cut (`true` = 4), in `ruleColour` (default `'ink'`) |
| `fill(slot, { grid, strip })`, `fill({ pattern, key, grid, strip })` | fills the region with the design's pattern for `slot`, or with a pattern named in place of a slot (see [A pattern placed directly](#a-pattern-placed-directly)). `grid: [columns, rows]` lays a grid over the region, which a `subdivide` cuts along (see [A grid over a region](#a-grid-over-a-region)). In a long thin region the [strip rules](/guide/patterns#strips) apply; `strip: false` draws the pattern as it is |
| `perturb(name, settings, child)` | bends the pattern of the `fill` it stands round, by a perturbation of the library. Its child is a `fill`, another `perturb` or a table of them (see [Round a fill](/guide/perturbations#round-a-fill)) |
| `solid(colour)` | fills the region with a colour slot |
| `over(...children)` | draws the children over the same region, in order |
| `around({ strength, reach }, ...children)` | draws the children over the same region, in order, as `over` does, and the patterns in all but the last part round the cutouts the last one holds (see [Patterns that part round a cutout](#patterns-that-part-round-a-cutout)) |
| `edge({ side, thickness, colour, when })` | a stripe along `'left'`, `'right'`, `'top'` or `'bottom'` (default `'left'`); `thickness` is a fraction of the region's width (or height), default `.1`; `colour` defaults to `'contrast'` |
| `cutout({ shape \| windowSlot, content, fit, at, size, rotate, mirror, stroke, strokeWidth, colour, duotone }, child)` | a region outlined by a shape. `size` is the diameter as a fraction of the region's shorter side, default `.6` (a shape drawn beyond the unit box, such as a wide one, extends past it), or `[w, h]`, fractions of the region's width and height, or `'auto'`, round the text it holds (see [A cutout sized by its text](/guide/cutouts#a-cutout-sized-by-its-text)); `at` is its centre, default `[.5, .5]`; `rotate` and `mirror` turn it with everything in it (see [Placing a cutout](/guide/cutouts#placing-a-cutout)). The shape is `shape`, or the design's shape for `windowSlot` (default `'window'`). The region shows the item's image named by `content` (see [Cutout content](/guide/cutouts#cutout-content)); without one, or behind one with `fit: 'contain'`, it shows `child`, any layout node clipped to the outline, or `colour` (default `'base'`) when there is no child. A `fill` child fills a box 1.2 × `size` (each side of `[w, h]`) about the centre, grown to cover a shape that reaches past it, and its `when` is ignored (its [`opacity`](#opacity) isn't); any other child is framed by the outline's bounding box, and with `when` false it leaves the cutout empty. `stroke` (a colour slot) and `strokeWidth` (px) draw its edge |
| `panels({ slots, count, jitter, rule, ruleColour })` | a row of panels along the longer side, filled with `slots` in turn: each entry is a pattern slot, or `{ pattern, key }` for a [pattern placed directly](#a-pattern-placed-directly). `count` maps minimum lengths to panel counts, e.g. `{ 0: 2, 600: 3, 1000: 4 }`: lengths are numbers of 0 or more, counts whole numbers from 1 to 100; the default is `{ 0: 3 }`. `jitter` (0 or more) moves each cut by up to ±jitter/2 of the length; above 1/count it counts as 1/count, so cuts never cross. `rule` draws a line of that width in px between panels (`true` = 6) |
| `border({ thickness, slot, join, corner })` | strips `thickness` px thick round all sides of the region, filled with `slot`, or with a [pattern placed directly](#a-pattern-placed-directly) (`pattern` and `key` in place of `slot`). See [Borders](#borders) |
| `anchor(name)` | an empty region whose box is reported |
| `box({ at, size }, child)` | a child region at `at` (top-left corner) with `size`, both as fractions of this region |
| `text({ field, optional, font, … })` | text from the item's `text`, set in one of the generator's fonts. See [Text](#text) |

Any node but `anchor` and `perturb` also takes [`opacity`](#opacity). `fill`, `cutout`, `panels`, `border` and `text` also take [`overprint`](#overprint).

Layout settings accept the same values as patterns (`range`, `pick`, `chance`, `once`, `param`, `lookup` …). They are seeded by the design's `seed`, so a design always gets the same proportions in a given layout. A `box`'s child, a cutout's child, a `perturb`'s child, a `split` part's child and an entry of `over` or `around` can be a `lookup` of layout nodes (see [Choosing by an item's params](#choosing-by-an-item-s-params)).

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
| `colour` | `'ink'` | colour slot, or [one for each line](#a-colour-for-each-line) |
| `on` | none | a colour slot the text sits on. The text takes `colour` or `light`, whichever contrasts more with it |
| `light` | `'base'` | the light alternative for `on` |
| `align` | `'left'` | `'left'`, `'centre'` or `'right'` |
| `valign` | `'top'` | `'top'`, `'middle'` or `'bottom'` |
| `case` | `'none'` | `'upper'` converts to capitals |
| `tracking` | `0` | extra space between letters, as a fraction of the font size |
| `leading` | `1.15` | line spacing, as a multiple of the font size |
| `lines` | `3` | maximum number of lines; text wraps at spaces |
| `fit` | `'shrink'` | reduce the size until the text fits `lines` and the region; `'none'` keeps the size and drops extra lines; `'fill'` fits the lines to the region (see [Text that fills its region](#text-that-fills-its-region)) |
| `stretch` | `1` | how tall for its width a letter is drawn. At `1.4`, a word has the height `size` gives and 1 / 1.4 of its length, and it wraps, shrinks and sizes an `'auto'` part by that length. With `fit: 'fill'`, the limits |
| `pad` | `0` | inset, as a fraction of the region's shorter side |
| `rotate` | `0` | runs the text along a tall region, e.g. a book spine: `90` reads from top to bottom, `270` from bottom to top |
| `overprint` | `false` | prints the inks of the lines and bars over each other, `'inks'`, or over everything under the text too, `'all'` (see [Overprint](#overprint)) |

**Loading fonts:**
- `loadFont(bytes)` reads TrueType, OpenType (CFF) and WOFF files with [opentype.js](https://github.com/opentypejs/opentype.js) and applies the font's kerning. It throws if the bytes aren't a font.
- `loadFont(bytes, { variation: { wght: 700 } })` draws a variable font at that instance; axes left out keep their defaults. It throws if the font isn't variable or has no such axis.
- In a CLI config, `fonts` may give file paths, relative to the config file, or `{ path, variation }`.
- Any font the user is licensed to use works. Fonts in Google Fonts are under the SIL Open Font License or Apache 2.0.

**Limits:**
- Glyphs are set left to right with the font's kerning and ligatures, without complex shaping or bidirectional layout. Complex scripts and right-to-left text are not supported. Ligatures apply only where opentype.js supports the font's substitutions; otherwise the text is set one character at a time.
- Newlines and other whitespace count as spaces. Lines break only where the text wraps.
- With `fit: 'none'`, lines beyond `lines` are dropped without an error.

## Text that fills its region

With `fit: 'fill'`, each line is as wide as the region, so a short line is tall and a long one low. The lines are stacked from the top, and all the letters are stretched by the same amount until the last baseline is at the bottom. A text too short for that is said again, whole. Here is one layout with the titles "Notes from the tea house" and "Tea":

<div class="example">
<div v-html="ex.filling.code"></div>
<div v-html="ex.filling.svg"></div>
</div>

<div class="example">
<div v-html="ex.repeated.code"></div>
<div v-html="ex.repeated.svg"></div>
</div>

| option | default | meaning |
|---|---|---|
| `lines` | `3` | the most lines in one copy of the text |
| `stretch` | `[.85, 1.7]` | the least and the most a letter may be stretched: how tall for its width it is drawn, `1` as the font has it. One number is both |
| `repeat` | `true` | the text is said as often as it takes to fill the region. A whole number from 1 to 360 is the fewest copies; `false` is one copy only |
| `gap` | `0` | the space between a line and the next, and between copies, as a fraction of the shorter line's height. A negative gap overlaps them; it is above −1 |
| `slight` | none | words that shouldn't have a line to themselves, such as `['a', 'and', 'of', 'the']`, compared without case or punctuation. moquette has no list of its own |
| `equal` | `false` | `true` shares the region's height equally between the lines |
| `bar` | none | the colour slot of a bar behind each line (see [A colour for each line](#a-colour-for-each-line)) |

- `size` and `leading` aren't read. `gap`, `repeat`, `slight`, `equal` and `bar` aren't read with another `fit`.
- Lines break between words only. For each number of lines, moquette tries the break whose lines are nearest each other in length, and the most even of those with the fewest lines of `slight` words. Among these and the numbers of copies it takes, in this order: a stretch within the limits, the fewest copies, the fewest lines of `slight` words only, and the stretch nearest 1. The same text, font and region are always set the same, and the design records nothing.
- When nothing is within the limits, the nearest is taken and held at the limit. At the most, the lines stop short of the region's height, and `valign` places them; at the least, they are narrower than the region, and `align` places them. `align` and `valign` do nothing else.
- The copies hold at most 5000 characters together, spaces not counted, or the fewest copies `repeat` asks for if that is more.
- With `equal: true`, the lines share the region's whole height, and `pad` insets them at the sides only. Each line is in the middle of its share, as tall as the share less its gap (share ÷ (1 + `gap`)), and is stretched alone. moquette then avoids a line held at the most, which would be low in its share, before it counts copies; a line held at the least is narrower than the region.
- A line is measured from cap height to baseline. Accents, descenders and lower-case letters reach past that, into the `pad`, the gap or the next line, and aren't clipped to the region. Lower case at the foot of a page needs a `pad`, or a `box` that stops short of it.
- A text of only spaces sets no line, and neither does one tracked so close that a line has no length.
- A cutout with `size: 'auto'` goes round the lines of a filling text as round any text's. An `'auto'` split part can't be sized by one, as it has no length of its own, and is refused.
- A `stretch` of `[least, most]` is refused with another `fit`.

### A colour for each line

A text's `colour` can count its lines, with any `fit`: `cycleBy('line', 'a', 'b')` gives them `a` and `b` in turn, from the first line and on through the copies. `cycleBy('copy', 'a', 'a', 'b')` counts the copies of a filling text: the third is in `b`. A filling text also takes `bar`, a colour slot for a bar across the whole region behind each line, counted in the same way, or `null` for none:

<div class="example">
<div v-html="ex.bars.code"></div>
<div v-html="ex.bars.svg"></div>
</div>

Lines that overlap can print over each other, with [`overprint`](#overprint):

<div class="example">
<div v-html="ex.inks.code"></div>
<div v-html="ex.inks.svg"></div>
</div>

- `'line'`, and `'copy'` outside a pattern, count in a text's `colour` and `bar` only; anywhere else in a layout they are refused when the generator is made. In a text that doesn't fill its region, every line is in the first copy.
- With `on`, each line takes its `colour` or `light`, whichever contrasts more with `on`.
- A bar runs from halfway to the line above to halfway to the line below, the first and last to the region's edges, `pad` included. With `equal`, it is the line's share. The bars are drawn under all the lines, and `paintText: false` keeps them.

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

A page can set the text itself, as SVG text on moquette's lines: `draw` with `paintText: false` leaves the glyphs out, and [geometry](/guide/drawing#geometry) gives each text region's lines, `font`, `fontSize`, `stretch` and `rotate` ([Setting the text in the page](/guide/drawing#setting-the-text-in-the-page)).

## Anchors

A layout node with `anchor: 'name'` reports its region's box from `draw`, in `anchors`. Every layout constructor that takes options accepts `anchor`: `split`, `fill`, `solid`, `edge`, `cutout`, `panels`, `border`, `box`, `text` and `around`, as in `solid('base', { anchor: 'text' })` or `cutout({ …, anchor: 'window' }, fill('primary'))`. `over` takes no options; in JSON, any node can carry `"anchor"`. `anchor(name)` is a node that draws nothing and only reports its box.

<div class="example">
<div v-html="ex.cutout.code"></div>
<div v-html="ex.cutout.svg"></div>
</div>

`anchors` for this layout:

```json-vue
{{ ex.cutout.anchors }}
```

For a cutout, the box is its size box: a square, or the rectangle a `size` of `[w, h]` or `'auto'` gives. In a cutout with `rotate` or `mirror`, the box is given before the turn, with a `transform` that puts it on the page ([Turned cutouts](/guide/drawing#turned-cutouts)). [Drawing](/guide/drawing#anchors) shows how to place HTML over a drawing with these boxes, and how to read a box that depends on the design.

## Cutout content

[Cutouts](/guide/cutouts) covers placing, sizing and turning a cutout, cutting one round its text, and the image it shows: recoloured in the design's colours, or whole.

## Patterns that part round a cutout

In an `over`, a title's sheet covers the pattern behind it. In an `around`, the pattern is pushed out from under the sheet and runs round it. The sheet is a cutout in the last child, and the patterns are those of the fills in the children before it.

<div class="example">
<div v-html="ex.around.code"></div>
<div v-html="ex.around.svg"></div>
</div>

| option | default | effect |
|---|---|---|
| `strength` | `.5` | how much of what lies under a cutout is pushed out, from 0 to 1, counted from its outline inwards; the rest isn't drawn. At 1 the pattern's lines trace a second border round a wide sheet; at 0 the node draws as an `over` |
| `reach` | `.4` | how far past the outline anything moves, from .05 to 2, as a fraction of the shorter side of the node's region. It is never less than a tenth of the longer side of the cutout |

- Every `fill` in the children before the last parts, also one in a `box`, a `split`, a table, a `perturb` or another cutout. Colours, text, images, `panels` and `border` are drawn as they are.
- It parts round every cutout the last child reaches through `box`, `over`, `split` and tables, by its outline as it is turned. A cutout inside another doesn't count. An `around` whose last child can hold no cutout is refused: a text or a colour needs a cutout round it.
- None of the pattern is drawn inside the outline, so a cutout that is faded or holds no colour shows what is painted under the fill.
- A cutout with [`size: 'auto'`](/guide/cutouts#a-cutout-sized-by-its-text) grows with its text, and a larger one moves more of the pattern. `geometry` reports the cutout and its text as it does in an `over`.
- With nothing to part round, the node draws as an `over`: when the cutout's `when` is false, or when it is sized by a text that is missing and so isn't drawn. A cutout of a set size is drawn without its text, and the pattern parts round it.
- Several cutouts push one after another, in the order they are drawn. An `around` in another's earlier child parts its fills first.
- A pattern bent by a [`perturb`](/guide/perturbations) is bent first and then parted. Text and the cutout's own content are never bent.
- `strength` and `reach` can be values, such as a `param`. One that comes out beyond its range counts as the nearest end of it.
- In a strip longer than 5:1 and less than 8 units thick, the node draws as an `over`. It can't stand inside a pattern.

It suits fine, filled patterns and a cutout up to about half the region's width. On a few large pieces only an edge or two wobbles, and close stroked lines run together, as a line keeps its width. A cutout in one of the pattern's own colours is easier to see with a `stroke`. A small one can take `strength: 1`; for a wide one, .25 to .5 with a `reach` of .4 to .6 works better.

A parted drawing of a detailed pattern is several times the size of the covered one, as the shapes near the cutout are each written out. Those beyond the reach are written as usual, so a shorter `reach` makes a smaller file.

## Overprint

Pieces laid over each other cover what is under them. `overprint: 'inks'`, on a `fill`, `panels`, `border`, `cutout` or `text`, prints the node's colours over each other instead, as a risograph does: where two inks overlap, their colours multiply. `#9d7ad2` over `#6c5d80` gives `#422c69`, each channel's product. `overprint: 'all'` multiplies them with everything under the node too.

<div class="example">
<div v-html="ex.overprint.code"></div>
<div v-html="ex.overprint.svg"></div>
</div>

- Every colour slot but `base` is an ink: every role of the look, fixed or chosen. An ink doesn't darken itself, but two slots with the same hex are two inks and darken each other; the order of the inks makes no difference. A light ink barely shows on a dark one.
- `base` is the stock, not an ink. Where an ink lies on it alone, the ink keeps its colour. A piece in the base colour covers the inks drawn before it. Over a pattern whose `ground` is an ink, every other ink multiplies with that ground.
- With `'inks'`, the node covers what is under it, as without `overprint`: its inks multiply with each other only.
- With `'all'`, the inks also multiply with everything drawn before the node, the stock included, and its pieces in the base colour aren't painted: they only clear the node's own inks, and what is under the node shows there. It reaches as far out as the nearest pattern, outline, clipped block of `subdivide`, faded node or overprinting node that holds the node, and never the page behind the drawing. A `fill` directly in a cutout reaches as far as the outline. To print what a cutout holds over what is under the cutout, say it on the cutout.
- It is said in a layout, not in a pattern, so the same pattern can overprint in one layout and not in another. It reaches everything drawn in the node: patterns drawn with `ref`, shapes in shapes, and layout nodes in a pattern's regions. An `overprint` inside a node that overprints isn't read.
- `false`, the default, or `null` is none. A value can switch it for an item: `overprint: lookup('kind', { plain: false }, 'inks')`. Another constant is refused when the generator is made; a value that gives another, when it is drawn.
- A cutout showing its image prints as one piece: the image and the edge are drawn as usual, then multiplied together by `'all'`; `'inks'` changes nothing. White changes nothing under it and black prints black, so an image that should vanish in its highlights ends its [`duotone`](/guide/cutouts#duotone) in a white, not in `base`: `cutout({ shape: 'square', content: 'drawing', duotone: ['ink', 'white'], overprint: 'all' })`, with `white` one of the palette's `fixed` colours.
- A text's lines and bars print over each other, each ink a plate: in a [filling text](#text-that-fills-its-region) with a negative `gap` and a [colour for each line](#a-colour-for-each-line), the inks mix where the lines overlap. With `paintText: false` the plates stay, without the letters.
- A cutout that overprints can't hold a `text` node, or another cutout with `content`, and is refused when the generator is made. A text takes `overprint` itself; another cutout goes beside it.
- Where two inks meet edge to edge, moquette's overlap of neighbouring pieces shows as a dark line up to a pixel wide. A `rule` along the cut hides it.
- With [`opacity`](#opacity), the node is overprinted, then faded. `overprint: 'all', opacity: .5` is a thinner ink, and a faded shape inside the node is a tint of its ink.
- A role's [`against`](/guide/colour#roles) takes each colour alone, so overlaps aren't checked. [`geometry`](/guide/drawing#geometry) doesn't report overprint.

In the SVG, each ink is a plate: a rectangle in its colour behind a mask that holds the node's pieces in that ink. [Content policies](/guide/drawing#content-policies) says what a page that refuses inline styles shows. The node is drawn once for the base and once for each ink, and once more where a base piece can lie on an ink, so it takes longer to draw, and the nodes of every plate count towards a drawing's [limits](/guide/patterns#output). `toPng` draws one more full-size layer for each ink and one for the base: three to seven times as long with `'inks'` on the example looks, and about half of that with `'all'`.

## Opacity

Every node that draws takes `opacity`, in a layout and in a pattern; `anchor` doesn't, nor does a `perturb` [round a fill](/guide/perturbations#round-a-fill), whose fill takes it. It is a number from 0 to 1, default `1`, or a value: `opacity: .7` lets 30% of what is under the node show through.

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
- A role's [`against`](/guide/colour#roles) takes each colour as solid, so what a faded colour looks like over another isn't checked. [`geometry`](/guide/drawing#geometry) doesn't report opacity.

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
- In place of a child, a lookup's entries and `otherwise` are layout nodes, and exactly one is drawn: a `box`'s child, a cutout's child, a `perturb`'s child (each entry a `fill` or a `perturb`), a `split` part's child or an entry of `over`. In a pattern, a lookup can stand for any child and for an entry of `layers` ([Regions](/guide/patterns#regions)). A layout and an alternative can't be a lookup; a lookup in a cutout's `shape` chooses between shapes' names ([Placing a cutout](/guide/cutouts#placing-a-cutout)). A `fill` a lookup chooses for a cutout fills the same box as the cutout's own `fill`. In an `'auto'` split part, each entry and `otherwise` must reach a `text` node, and the part's need is the chosen entry's.
- A table can't have the key `type` or `value`: `createGenerator` refuses it, naming the key, so a table is never taken for a node.
- The entry is chosen from params alone. The design records nothing for a lookup: changing a param changes the drawing, never the stored design. Alternatives are still chosen by `compose`. A table read by the item's variant is [`byVariant`](/guide/variants#drawing-by-variant), one read by a choice the design records is [`byChoice`](/guide/choices#drawing-by-choice), and an entry chosen by how far two of its colours stand apart is [`byContrast`](/guide/colour#drawing-by-contrast).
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
- The name can be a value whose results are all written in the look: `lookup`, [`byVariant`](/guide/variants#drawing-by-variant), [`byChoice`](/guide/choices#drawing-by-choice), [`byContrast`](/guide/colour#drawing-by-contrast), `cycle`, `cycleBy`, `pick`, `once` or `shared`, but not a `param`. `cycle` and `cycleBy` count as in any setting, so `cycle` works in a pattern's region that counts columns. A pattern picked at random this way isn't recorded in the design or balanced along the series; one that varies along the series belongs in a slot.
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
  back: { colours: { base: 'plum', a: 'saffron', b: 'cream', c: 'sky', contrast: 'jade' }, patterns: { back: 'backfield' }, seed: 1 },
},
```

- A fixed design has the [design format](/guide/designs#format) and is checked by [`check`](/guide/concepts#checking-a-design)'s rules when the generator is made. A colour, pattern, window or alternative the look doesn't have is refused, naming the layout and the field: `fixed.back.colours.base: …`. So is a fixed design for a layout the look doesn't have. Removing a colour from the palette that a fixed design names is refused in the same way. Every entry a fixed design gives is checked, for a slot its layout doesn't reach too; in a stored design, a pattern for a slot items' designs don't choose isn't read.
- It is given in full: `colours`, with one for each role the look chooses a colour for, `seed`, a pattern for every pattern slot and a shape for every window slot the layout reaches with it, including the slots filled inside the patterns it names and those the layout [places directly](#a-pattern-placed-directly), and the layout's alternative if it has [alternatives](#alternatives). A missing one is refused, naming it: `fixed.back.colours.contrast is missing: …`. It gives no entry for a pattern the layout places directly: `patterns: {}` if the layout reaches no slot. In a look with [named choices](/guide/choices#fixed-designs), it also gives each one the layout reaches. Taking an entry out of a fixed design changes the layout's default SVG ids, as any change to it does.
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
