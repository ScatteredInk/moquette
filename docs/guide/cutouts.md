# Cutouts

A cutout is a region of a [layout](/guide/layouts) outlined by a shape. It shows a colour, a layout node such as a pattern's fill, or an image from the item. [Nodes](/guide/layouts#nodes) lists its options; `opacity` and `overprint`, which other nodes take too, are in [Opacity](/guide/layouts#opacity) and [Overprint](/guide/layouts#overprint).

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
- `shape` is a shape's name, or a value whose names are written in the look: `lookup`, [`byVariant`](/guide/variants#drawing-by-variant), [`byChoice`](/guide/choices#drawing-by-choice), [`byContrast`](/guide/colour#drawing-by-contrast), `pick`, `once`, `cycle`, `cycleBy` or `shared`. A `param` is refused, as every shape a cutout can name is checked when the generator is made. `windowSlot` and `content` are plain names, and `fit` a plain choice.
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
- The cutout holds a `text`, an `over` with at least one, or a `lookup`, `byVariant`, `byChoice` or `byContrast` whose every entry is one of these. An `over` inside the `over` is looked into, and such a table among an `over`'s entries may hold no text when another entry is one. With several texts, the outline goes round them all, each with its own `pad`. The other entries of the `over` fill the outline: a cutout with a child doesn't draw its `colour`, so a plain sheet has a `solid` under its text. Text in a `box`, a `split` or another cutout inside it is refused, and so is `content`.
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
cutout({ shape: 'circle', content: 'photo', duotone: ['ink', { darkFirst: ['a', 'b'] }] })      // ink, the darker of a and b, the lighter one
cutout({ shape: 'circle', content: 'photo', duotone: ['ink', ['a', 'b', 'c']] })                // ink, and the first of a, b and c that stands off it
```

`paper` here is one of the palette's `fixed` colours. Each entry is one of:

- a colour slot.
- `{ darkFirst: ['a', 'b'] }`: its slots, two or more, from the darkest to the lightest of the design's colours, by the luminance WCAG contrast is measured with. Slots of equal luminance keep the order written. It can be anywhere in the run, more than once, or be the whole run: `duotone: [{ darkFirst: ['a', 'b'] }]`.
- a list of slots to choose from, as the first or the last entry, not both. The first slot in the list whose contrast with the run's other end is at least 3 is used (if none is, the one with the highest contrast), so a design whose colour for `a` is dark still gets a readable image. When the other end is a `darkFirst`, the contrast is with its outermost colour: its darkest at the start of the run, its lightest at the end.

The whole run can be a [value](/guide/patterns#values), such as a [`lookup`](/guide/layouts#choosing-by-an-item-s-params) by the item's params; an entry of the run can't. `false` or `null` leaves the image in its own colours.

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
- The image is upright in the cutout, turning with it, and no edge of the outline enters it, the edges of holes included; it can touch the outline, and a curve of the outline can pass its edge by 1/1000 of the shape's box. An image that names a part, `{ src, show }`, has that part placed so, and nothing round the part shows.
- The image is centred on the outline's bounding box when an image there is within 1% of the largest possible: in a circle or a square it is in the middle. Otherwise it goes where the largest fits: in a disc with a bite it moves away from the bite. The search for that place is bounded, so in an outline of many narrow pieces, or for a very long image, it can stop at a smaller one. Every engine draws the same.
- An empty outline, or one no image fits in, shows no image.
- `draw` needs the image's width and height. It reads them from the image's bytes, or takes them from `images`, and throws without them ([The size of an image](/guide/drawing#the-size-of-an-image)).
- What the child reads is required whether or not the item gives the image. The image is optional with a child and required without one.
- `fit` without `content` is refused for `'contain'` when the generator is made, and a pattern's cutout takes neither.
