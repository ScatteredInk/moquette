<script setup>
import { data as ex } from './perturbations.data.js'
</script>

# Perturbations

A perturbation moves every point of a drawing by a rule. `perturb(name, settings, child)` is a [pattern node](/guide/patterns) that draws its child and bends it by a perturbation of moquette's library, such as a comb dragged through it, a stir, a [hole](#holes) it parts round or a [cut](#cuts) into pieces, or by one [of your own](#writing-your-own). In a layout it stands [round a fill](#round-a-fill).

<div class="example">

<div v-html="ex.examples.comb.code"></div>

<div v-html="ex.examples.comb.svg"></div>
</div>

In JSON: `{ "type": "perturb", "name": "comb", "settings": { "along": 0, "strength": 0.2 }, "child": … }`. `settings` holds those that differ from the defaults, and may be left out.

## The library

<div class="art-grid">
<figure v-for="p in ex.library" :key="p.name"><div v-html="p.svg"></div><figcaption>{{ p.name }}</figcaption></figure>
</div>

| name | does | `strength` is |
|---|---|---|
| `tine` | drags the drawing along one line, less the farther from it | how far the line itself is dragged, as a fraction of the shorter side |
| `comb` | a row of tines, `spacing` apart. With `alternate`, every other one goes the other way | as `tine`'s, for each |
| `wave` | slides the drawing from side to side, over and over, each wave `length` long | the wave's height, as a fraction of the shorter side |
| `stir` | turns the drawing about a circle of `radius`, less the farther from it | how many degrees the circle is turned |
| `fisheye` | swells the middle of a disc of `radius` and squeezes its rim. Nothing outside the disc moves | how much larger the very middle is: `.8` is 1.8 times |
| `tilt` | tips the page away at the top: what is above `at` draws in and shrinks, and what is below it grows | how fast. The region's height above `at`, size is divided by 1 + `strength`; half its height above, by 1 + half of it. Below, by 1 less as much, until `strength` times the distance, in heights, is `.75` and size is four times what it was; farther down it goes on growing, more slowly: five times where that product is 1 |
| `curls` | a `stir` at every cell of a square lattice, `across` cells to the shorter side, turning by turns one way and the other | as `stir`'s, for each |
| `drift` | carries the drawing along slow currents, which differ from one seed to another | about how far the farthest point goes, as a fraction of the shorter side |
| `drop` | opens a [hole](#holes): the drawing parts round the outline of `shape`, which can hold a pattern | how much of what lies under the outline is pushed out, from 0 to 1 |
| `sprinkle` | a `drop` at every cell of a hexagonal lattice, `across` cells to the shorter side | as `drop`'s, for each |
| [`wrap`](#wrap) | rolls a strip of the drawing round `at`: along the strip becomes round, and up it becomes outward | it has none |
| `engrave` | prints an [image](#images) by weight: each stripe, dot or line is made thicker where the image is dark and thinner where it is light | how much of the way each goes: at `1` the ink matches the image, at `.5` it is half way there |
| `lift` | raises the drawing where an [image](#images) is dark, as cloth is raised by what lies under it | how far black is raised, as a fraction of the shorter side |
| `slices` | [cuts](#cuts) the drawing into strips along `along`, `spacing` wide, and slides each by a length of its own | how far a strip is slid at most, either way, as a fraction of the shorter side |
| `rings` | cuts it into rings round `at`, `spacing` wide, and turns them by turns one way and the other | how many degrees each is turned |
| `bookmatch` | shows one half of the drawing on both sides of a line, mirrored in it, as two leaves of veneer are laid | it has none |
| `kaleidoscope` | the same with several lines through `at`, as many as `mirrors`: one wedge is shown in all of them | it has none |

Every setting and its default is in the [reference](/reference/looks#perturb). `gen.vocabulary.perturbations` and `moquette vocabulary` list the names.

## Settings

- A place, `at`, is `[x, y]` in fractions of the region's width and height: `[.5, .5]` is the middle. It may lie outside the region.
- What `at` places depends on the perturbation (`curls`, `drift`, `sprinkle`, `engrave` and `lift` have none):
  - `tine`: the line that is dragged, which runs through `at` in the direction `along`.
  - `comb`: the line of one tine, as `tine`'s. The others lie beside it, `spacing` apart on both sides.
  - `wave`: a line through `at` in the direction `along`, which stays still. The waves are counted from it.
  - `stir`, `fisheye`: the centre of the circle or the disc.
  - `tilt`: the point that stays still and keeps its size.
  - `drop`: the middle of the shape.
  - `wrap`: the centre the strip is rolled round.
  - `slices`: a point on a line between two strips.
  - `rings`: the middle of the rings.
  - `bookmatch`, `kaleidoscope`: the point the mirrors run through.
- A length (`reach`, `radius`, `spacing`, `length`, and a `drop`'s `size`) is a fraction of the region's shorter side; in `curls` and `sprinkle`, of a cell's. `reach`, `spacing` and `length` are above 0, and `radius` is 0 or more.
- An angle is in degrees, clockwise. `along` is the way the drawing is dragged, or a strip or a mirror runs: `0` to the right, `90` down.
- `reach` is the distance from the line of a `tine`, or the circle of a `stir`, at which the drawing moves about half as far as on it; at three times that distance, about a quarter as far. For a `comb`, whose tines are narrower, it moves about a quarter as far at `reach`. So a small `reach` cuts a narrow furrow, and a large one moves everything near it.
- A `strength` below 0 bends the other way. That of a `drop` or a `sprinkle` is from 0 to 1, and one number.
- Any other `strength` can [differ from point to point](#a-strength-that-varies).
- A setting can be a [value](/guide/patterns#values), worked out once for the node. The name can't be one: to choose between two perturbations, give a table of two `perturb` nodes where a child stands.

<div class="example">

<div v-html="ex.examples.random.code"></div>

<div v-html="ex.examples.random.svg"></div>
</div>

## Strength

<div class="art-grid">
<figure v-for="s in ex.strengths" :key="s.strength"><div v-html="s.svg"></div><figcaption>strength: {{ s.strength }}</figcaption></figure>
</div>

At a strength of 0 the SVG is the child's own, as if the node weren't there. So a look can gain a perturbation without changing any drawing, and a param can bend some of a series:

```js
perturb('comb', { strength: param('storm', 0) }, child)
```

An item without the param `storm` is drawn unbent, and `{ params: { storm: .2 } }` bends one. `when: false` leaves out the child as well, so it doesn't turn bending off. A table can choose between the bent child and the child itself, by a param that isn't a number:

<div class="example">

<div v-html="ex.examples.table.code"></div>

<div class="art">
<div v-html="ex.examples.table.svg"></div>
<div v-html="ex.examples.table.other"></div>
</div>
</div>

The first is drawn for an item whose `weather` is `storm`, and the second for any other. A table is also how to turn off a [`wrap`](#wrap), which has no strength. A layout with a [fixed design](/guide/layouts#fixed-designs) reads nothing of the item: give it a pattern of its own, bent, under another name.

## Wrap

`wrap` draws its child in a strip, and rolls the strip round a centre. The strip's bottom edge is a small circle round the centre, and what touches it is drawn in to the centre. What is higher in the strip lies farther out and is larger, in the same proportion from each row to the next. Shapes keep their angles.

<div class="example">

<div v-html="ex.examples.wrap.code"></div>

<div v-html="ex.examples.wrap.svg"></div>
</div>

| setting | type | default | what it does |
|---|---|---|---|
| `at` | place | `[.5, .5]` | the centre. It may lie outside the region |
| `round` | number above 0, at most 64 | `4` | how long the strip is, in the region's shorter sides. With more, there are more cells round, and each ring is nearer in size to the next |
| `inner` | number, at least `.001` | `.05` | the radius of the circle the first row stands on, as a fraction of the shorter side |
| `from` | degrees, clockwise from the right | `0` | where the strip's ends meet |

Nothing is mirrored: with `from: -90`, what is upright in the strip stands upright at the top.

<div class="art-grid">
<figure v-for="s in ex.rounds" :key="s.round"><div v-html="s.svg"></div><figcaption>round: {{ s.round }}</figcaption></figure>
</div>

### What goes round

- The outermost lattice (`repeat` or `row`), itself or in `layers`, `ref` or `skew`, goes round with no join. Its cells are resized to a whole number of them, the nearest to `round` times `across`, and keep their proportions; a `row`'s sizes are scaled to fill once round.
- The number is a multiple of the length of each `cycle` by column or `cycleBy('checker', …)` in the cell. So a checker of two colours with 3 cells round has 4.
- Rows are counted outward from the inner circle, so a larger region has more rings and the inner ones stay as they are. No row stands inside the circle.
- A pattern that doesn't repeat, such as a single `shape`, `rays`, `concentric` or `subdivide`, is drawn in squares of the region's shorter side: the nearest whole number to `round` of them go round.

What can't go round is cut at the strip's ends and leaves a join, a straight line from the centre at the angle `from`: a lattice in a `turn`, a value that never comes round such as `step` by column, and a `subdivide`, `concentric`, `rays` or single shape beside a lattice in `layers`.

<div class="example">

<div v-html="ex.examples.join.code"></div>

<div v-html="ex.examples.join.svg"></div>
</div>

### Lines

A line's width and dashes are scaled with what is round it, by how much the middle of its box is, so lines are finer near the centre. One line has one width throughout. The outline in a shape's own colour that closes the seam between neighbours isn't scaled: it is half a unit wide at every size, or a twelfth of the shape's shorter side where that is less. A shape less than 0.1 of a unit across, once rolled, isn't written. With a large `round`, a faint web can show near the centre where neighbours are all of one colour.

### With other perturbations

One round a wrap bends the rolled picture. One inside it bends the strip: its lengths are still fractions of the region's shorter side, a place's `x` is a fraction of once round, and its `y` is counted outward from the inner circle, in shorter sides. It joins where it is the same at both ends of the strip, as a `comb` or `wave` is whose `spacing` or `length` divides `round`:

<div class="example">

<div v-html="ex.examples.inside.code"></div>

<div v-html="ex.examples.inside.svg"></div>
</div>

The pattern goes on past both ends of the strip, so that a bend there pulls in more of it, and is cut at the ends once it is bent. What isn't the same at both leaves a join: a `drift` never comes round, as its waves have directions and lengths of their own, so its pattern jumps there.

`curls`, and any [`each`](#at-every-cell-of-a-lattice), goes round as a lattice does, its cells resized to a whole number of them.

A [hole](#holes) inside a wrap, as of `drop` or `sprinkle`, is cut in the strip and rolled with it and what it holds. The holes of a `sprinkle` are whole where the strip's ends meet. A lone `drop` there is cut off at the end, and shows half its shape: keep the `x` of its `at` away from 0 and 1. The `from` of the wrap then turns the whole picture, to bring the hole to where it is wanted. A hole round a wrap is cut in the rolled picture.

With a hole or another move inside a wrap, a pattern whose shapes overlap, such as `seigaiha`, can show a hairline where the strip's ends meet.

Cells of one colour that meet in a wrap, as those of a `repeat` round a `ground`, can show faint lines where they meet. A `ground` of one colour, on its own or under the rest of the wrap's child, is drawn as one and shows none.

In a perturbation [of a look's own](#writing-your-own), the moves written before a `wrap` are made in the strip, and those after it in the region.

A wrap can't be drawn in the strip of another, unless a `repeat` stands between them, in whose cells it is drawn. Nor can it stand round a `fill` with a `grid`, or straight round or inside an [`engrave`](#engrave); a [`lift`](#lift) goes with a wrap. `createGenerator` refuses all of these, and a perturbation of a look's own that holds two wraps, or one at the cells of an `each`.

### Size

Equal cells of a wrap, and equal rings of them, are written once and repeated with `<use>`. Cells that differ by a random value or a colour are each written, and with another perturbation on the same child, inside or round it, everything is. In a region 240 units square, in bytes:

| pattern | as it is | wrapped | wrapped, then stirred |
|---|---|---|---|
| `seigaiha` | 4,500 | 5,700 | 179,000 |
| `hankin-8`, `round: 6` | 2,100 | 2,900 | 53,000 |

## A strength that varies

`strength` can be a relief: a number worked out at every point, from where the point is. The bend is then calm in one part of the region and strong in another. Here none of the comb shows on the left, and all of it on the right:

<div class="example">

<div v-html="ex.examples.fade.code"></div>

<div v-html="ex.examples.fade.svg"></div>
</div>

`beside(270, [0, 0])` is how far a point is from the region's left edge. `ramp` turns that into 0 up to `.3` and 1 from `.9`, rising smoothly between, and `multiply` makes 1 a strength of `.14`. In JSON: `{ "relief": "multiply", "of": [0.14, { "relief": "ramp", "of": { "relief": "beside", "along": 270, "at": [0, 0] }, "from": 0.3, "to": 0.9 }] }`.

`dome` and `bump` gather a bend round a place:

<div class="example">

<div v-html="ex.examples.dome.code"></div>

<div v-html="ex.examples.dome.svg"></div>
</div>

The other [reliefs](#reliefs) are listed below, with the way each reads `along`.

- Places and lengths are of the region the perturbation bends, as its settings' are.
- Any number or place in a relief can be a [value](/guide/patterns#values), worked out once for the node: `multiply(param('storm', 0), ramp(…))` leaves an item without the param as it was, byte for byte. A value can't give a relief.
- Of the library's settings, only `strength` can be a relief, except a `drop`'s or a `sprinkle`'s, and in a perturbation of [your own](#writing-your-own), a setting used only in amounts. Every other is one number, or one place, for the whole region.
- It names no settings: a string in it is refused.
- A strength that grows without end across the region, such as `multiply(-3, beside(0, [0, 0]))` on a `tine`, can leave part of the page bare: what it brings in lies farther out than the drawing is carried past its edges. A relief that stays between two values, such as `ramp` or `dome`, doesn't.

### Folds

Where a strength changes faster than the drawing has room for, the drawing is laid over itself, like cloth:

<div class="example">

<div v-html="ex.examples.fold.code"></div>

<div v-html="ex.examples.fold.svg"></div>
</div>

This happens where a push, such as a comb's, weakens quickly in the direction it drags, and in a `fisheye` stronger than 1.25. Shapes keep the order they are painted in, so a later one lies on top on both sides of the fold. A shape folded over itself is painted whole, unless the fold is narrower than about a hundredth of the region, as a `wave` with a very short `length` makes: what is under the shape can show there. The pieces an [`engrave`](#engrave) or a [`thicken`](#thicken) makes thicker aren't mended: what is under them shows where a fold lays them over each other. A ramp over a longer distance, or a lower strength, unfolds it.

A hole isn't cut where a strong fold lays it double, so some of the drawing round it can show in it. One that holds nothing shows it as it is, and overprinting inks in a hole mix with it. A pattern in the hole that doesn't overprint, and has a ground, covers it.

## Holes

`drop` opens a hole in the drawing. What lies under the outline of a shape is pushed out from under it, the drawing round it closes up to make room, and the outline is cut out. `sprinkle` opens one at every cell of a lattice.

<div class="example">

<div v-html="ex.examples.drop.code"></div>

<div v-html="ex.examples.drop.svg"></div>
</div>

- `shape` is any [shape](/reference/shapes), of moquette's or the look's own, or a value whose names are written in the look, as a [cutout's](/guide/cutouts) is; a `param` can't give it. `size` and `rotate` are as a pattern's `shape` takes them.
- `holds` is a pattern node, drawn in the box of the outline, turned with it, as a shape's child is; a table that gives one; or `false`, the default, and what lies under the pattern shows through. It can hold any pattern, one with holes of its own too. A layout node can't stand there.
- `reach` is how far past the outline anything moves, from `.05` to `2`, and never less than a tenth of the outline's longer side. Beyond it the drawing is as it was.
- `size`, `strength`, `rotate` and `reach` are each one number for the hole. A value that gives a `strength` or a `reach` out of its range is taken as the nearest end of it.
- A shape that isn't seen whole from its middle, such as a crescent, a ring or an L, is parted round the smallest outline without hollows that holds it. Its hollow shows the drawing from under its middle, enlarged; at a strength of 1 that is one flat colour of it.
- An outline less than a unit across, either way, makes no hole.

With `strength`, more of what lies under the outline is kept. At 1 all of it is: every line runs round the hole, close together. At less, only the part of it nearest the edge is pushed out, and what is farther in isn't drawn:

<div class="art-grid">
<figure v-for="s in ex.holes" :key="s.strength"><div v-html="s.svg"></div><figcaption>strength: {{ s.strength }}</figcaption></figure>
</div>

What a `sprinkle` holds is drawn for each hole, and `cycle`, `cycleBy` and `step` in it count the holes:

<div class="example">

<div v-html="ex.examples.sprinkle.code"></div>

<div v-html="ex.examples.sprinkle.svg"></div>
</div>

A hole is made in its turn, as any perturbation is. One put round it, a `comb` say, bends the hole and what it holds; a hole put round a `comb` keeps its shape. Where two meet, the later is cut out of the first and of what it holds.

The drawing is cut half a unit inside the outline, so that no seam shows between it and what the hole holds. Where the pattern overprints, the two print over each other in that half unit, as a fine dark line.

## Images

An image of the item can be what a pattern follows, so that a photograph is printed in the pattern's own flat colours, sharp at any size:

<div class="example">

<div v-html="ex.examples.portrait.code"></div>

<div v-html="ex.examples.portrait.svg"></div>
</div>

`image` names an image in the item's [`content`](/guide/drawing#image-paths), as a cutout's `content` does. The image isn't read when the item is drawn. Its darkness is measured once and kept beside it:

```js
import { toDarkness } from 'moquette';

const darkness = await toDarkness(readFileSync('photos/tide.jpg'));
const item = { id: 'tide', content: { photo: { src: 'photos/tide.jpg', darkness } } };
```

`moquette darkness look.json --items items.json` does the same for a series in a file ([CLI](/guide/cli#darkness)). [An image's darkness](/guide/drawing#an-image-s-darkness) says what is stored. An image without it is refused by `draw`.

Photo from Unsplash (Unsplash License): [Vidar Nordli-Mathisen](https://unsplash.com/photos/rfVkYXHoGEo).

### engrave

`engrave` makes each piece of the pattern, a stripe, a dot or a line, thicker or thinner about its own middle, until the ink there covers as much of the paper as the image is dark. The paper is the pattern's ground, and every other colour is ink and stays the colour it is.

The pattern has to be fine: about 48 cells across for a face, 24 for a silhouette. The [built-in patterns](/reference/patterns) are far coarser, and show no picture. These show one, and can be copied:

<div class="example">

<div v-html="ex.fine.code"></div>

<div class="art-grid">
<figure v-for="p in ex.fine.drawn" :key="p.name"><div v-html="p.svg"></div><figcaption>{{ p.name }}</figcaption></figure>
</div>
</div>

Give `engrave` a pattern written for it, as these are, not a slot's choice among the library's patterns. What `engrave` can weigh depends on what is drawn, and a pattern that places a few large shapes by its seed, as `disc` does, is drawn for one item and refused for the next.

No two pieces of the picture are alike, so the SVG is larger than the pattern's own, and the more edges a pattern has the larger it is. These are the sizes of an SVG of 240 by 240 units with a photograph, about 48 cells across, before any compression:

| pattern | kB |
|---|---|
| stripes | 25 to 45 |
| dots | 20 |
| checker | 25 |
| lines | 15 to 30 |
| `herringbone` | 95 |
| `quarters` | 80 |
| `star-and-cross` | 545 |
| `rosette-12` | 915 |

Stripes, dots, lines and a checker give the clearest picture as well as the smallest file. A pattern isn't refused for its size.

| setting | default | |
|---|---|---|
| `image` | must be given | the image's name, written plainly |
| `strength` | `1` | `0` leaves the pattern as it is drawn, and reads no image |
| `lightest`, `darkest` | `.06`, `.94` | the share of the paper that is ink where the image is white, and where it is black, so that the pattern neither vanishes nor closes |
| `invert` | `false` | prints the light parts, for light ink on dark paper |
| `blur` | `0` | smooths the image, by a length up to `.25` |
| `levels` | `.05` | the lightest twentieth of what shows counts as white and the darkest as black; or `[white, black]`, two darknesses from `0` to `1` |
| `contrast` | `1` | darkens what is darker than the middle and lightens what is lighter; `0` leaves both |
| `optional` | `false` | an item without the image is drawn with the pattern as it is, instead of being refused |

`draw` refuses a pattern whose ink it can't weigh:

- one with no ground, a fill that covers the region, or with nothing else;
- one whose pieces, each counted by itself, cover more than 1.25 times the region, as the scales of `seigaiha` do, which lie over each other;
- one that holds a node that overprints. A fill round `engrave` may [overprint](/guide/layouts#overprint).

A [hole](#holes) and `engrave` go together in either order. In a `drop` inside `engrave`, what the hole holds is printed with the rest, from the same image, unless it is one plain colour. Round `engrave`, a `drop` parts the picture, and what it holds stays as it is drawn. So does a layout's `around`, round its sheet. Dots that another perturbation moves are written as outlines, and take several times the room; the rest are written as they are without it. A small hole with a short `reach` moves few.

A `line` is never drawn thinner than 1 unit, so lines closer than about 4 units start dark; `engrave` thins them to as little as .4.

With a node between them, such as `layers`, `engrave` and a [`wrap`](#wrap) can be used together. Round the wrap, `engrave` suits compact shapes, as a checker's; long stripes, which the wrap curls, come out broken. Inside it, the image is rolled with the pattern, and a pattern of many cells can take seconds to draw.

### lift

`lift` pushes the pattern in the direction `along`, upwards unless given, the farther the darker the image is. It shows an image's shapes and not its tones, best on lines:

<div class="example">

<div v-html="ex.examples.lift.code"></div>

<div v-html="ex.examples.lift.svg"></div>
</div>

Its other settings are those of `engrave`, without `lightest` and `darkest`, and `slope`. So that no line crosses the next, the image's edges are made gentler where they are steeper than the pattern has room for: with a `slope` of `.8`, the middles of two lines keep at least a fifth of the space between them, whatever the `strength`, when they are pushed up, down, left or right; a `line`, which keeps its width, can touch the next. On a diagonal, the middles keep apart with a `slope` of `.7` or less.

### An image in other settings

`darkness(image, options)` is a [relief](#reliefs), 0 where the image is white and 1 where it is black, and stands wherever one does. This comb is stronger where the image is dark:

<div class="example">

<div v-html="ex.examples.combed.code"></div>

<div v-html="ex.examples.combed.svg"></div>
</div>

Its options are `blur`, `levels`, `contrast`, `invert` and `optional`, as `engrave`'s, and `steepest`: `13` lets it climb no faster than from white to black over a thirteenth of the shorter side.

- The image covers the region, as it does a cutout: its middle, or the part its [`show`](/guide/drawing#the-part-of-an-image) names, as large as fits.
- In a pattern that is [tiled in squares](#long-regions), it is laid in each. Round a `fill` it is laid once.
- Directly inside a [`wrap`](#wrap), as in `perturb('wrap', {}, perturb('lift', …))`, it is laid in the strip: once round, and one shorter side outward, its top outward. Farther out, the image's edge goes on.
- What is bent inside `engrave` is printed by an unbent image; what bends `engrave` from outside bends the image with it.
- A `strength` that is 0 by the item's params reads no image: `strength: param('weight', 0)`. One that is 0 only by a random value still does.
- With [`placeholders`](/guide/drawing#missing-fields), a pattern whose image or darkness is missing is drawn as it is.
- A layout with a [fixed design](/guide/layouts#fixed-designs) reads nothing of the item, and refuses it.
## Cuts

`slices`, `rings`, `bookmatch` and `kaleidoscope` cut the drawing into pieces and move each one stiffly: it is slid, turned or mirrored, and nothing in it is bent.

<div class="example">

<div v-html="ex.examples.slices.code"></div>

<div v-html="ex.examples.slices.svg"></div>
</div>

- Every strip of `slices` has a random length of its own, up to `strength`. The strips are counted from `at`, so a strip keeps its length in a larger region.
- A strip or a ring less than 8 units thick isn't cut: with `spacing: .1`, that is in any region less than 80 units on its shorter side, and the child is drawn as it is.
- `mirrors` is a whole number from 1 to 24. A value that gives another is taken as the nearest.
- A piece shows what the drawing would have had there, and what lies past the region's edge is drawn in as for a [bend](#edges).

`bookmatch` and `kaleidoscope` first turn the drawing round `at` by `turn` degrees, 15 unless given. Most patterns are the same on both sides of a line down their middle, and mirrored in it would look as they were. `turn: 0` leaves the drawing upright:

<div class="art-grid">
<figure v-for="s in ex.turns" :key="s.name"><div v-html="s.svg"></div><figcaption>{{ s.name }}</figcaption></figure>
</div>

The half or the wedge that is shown is the one on the right hand of the line along `along`, facing along it. These two have no `strength`: to draw some items without them, let a [table](#strength) choose between the `perturb` and its child.

A cut is made in its turn. One put round a `stir` cuts the stirred drawing, and its pieces meet in straight lines or circles; a `stir` put round a cut bends the pieces and the lines between them:

<div class="example">

<div v-html="ex.examples.cutThenBent.code"></div>

<div v-html="ex.examples.cutThenBent.svg"></div>
</div>

Put round a [`wrap`](#wrap), a cut moves pieces of the rolled picture. Inside one, it cuts the strip: a strip or a ring that has been moved shows where the strip's ends meet, as the drawing doesn't join there, and every piece is written by itself: at 240 units, `seigaiha` in a wrap is 6 kB, with `slices` round the wrap 19 kB, and with them inside it 310 kB. Put round an [`engrave`](#engrave), a cut moves pieces of the printed picture. Inside one, the pattern is cut and the image is printed through it whole:

<div class="art-grid">
<figure v-for="s in ex.cutOrders" :key="s.name"><div v-html="s.svg"></div><figcaption>{{ s.name }}</figcaption></figure>
</div>

`draw` refuses an `engrave` round a cut that is itself round a hole, or round another cut with a bend between them.

A bend that [folds](#folds) pieces lays a later one over an earlier one, and paints each whole. Faded shapes are darker where the two overlap.

Pieces overlap, so that no line shows between them, in a drawing shown as small as a quarter of a pixel a unit too. That takes a child painted all over in one plain colour under the rest, such as by a `ground`. Any other overlaps by a unit: fine lines of what lies under it can show along the cuts where it is drawn smaller than a pixel a unit, its shapes run on that far past a cut, and what is faded in it prints twice there. Give an `opacity` to the `perturb` rather than to what is in it. A cut inside a `wrap` can also show a fine line where the ends of the strip meet, and specks near its middle.

## Where it stands

A perturbation bends what its child draws in the node's region, and nothing else: in a lattice's cell, a block or a shape, that is the cell, the block or the shape. Its region's own edge isn't bent.

<div class="example">

<div v-html="ex.examples.cells.code"></div>

<div v-html="ex.examples.cells.svg"></div>
</div>

## Edges

A bend draws in what lies beyond the region's edge, so what touches the edge goes on past it:

<div class="example">

<div v-html="ex.examples.edges.code"></div>

<div v-html="ex.examples.edges.svg"></div>
</div>

What is drawn inside the region is what it was: no block or cell moves, and none gets another value. Beyond it:

| node | past the edge |
|---|---|
| `ground` | is larger |
| `repeat`, `row` | has more cells, numbered on from its own: the one before the first is -1. The cells of a `row` are longer across it. Where the sizes of a `row` step down to nothing, the last one above 0 is kept |
| `subdivide` | isn't divided further: the blocks at the edge reach outward with what they hold, and so does a `rule` |
| `concentric` with `from: 'cover'` | has more rings outward |
| `turn`, `skew`, `layers`, `ref`, `perturb`, `rays` with a child | goes on as its child does |
| `solid`, `fill`, `over` | is larger, as is a `cutout` that is a square of the region's size, holding a colour alone |

Anything else ends where it did: a single `shape` or `line`, `concentric` from a radius, any other `cutout`, and the other layout nodes. What a cell, a shape or a ring holds isn't repeated either. Where one of those is drawn inward, what lies under it shows: lay a `ground` beneath it, in [`layers`](/guide/patterns#paint-nodes).

A `skew` leaves a round shape round and shears the box of what it holds, so a bend in the shape goes on past that box to fill it. In a very steep `skew`, past about 75 degrees, or about 55 with a `turn` between the two, the bend ends at the box and leaves part of the shape bare. A `ground` in the shape ends at that box at any angle: lay the same shape in one colour beneath it instead.

How far it goes on is measured from the perturbation, up to twice the region's shorter side. A `tilt` makes what is far above `at` ever smaller, so a strong one ends its drawing below the top edge, at a horizon, and what lies under it shows above. With `at` in the middle that starts above a `strength` of 1.6 in a square, 1.45 in a region of 1:√2, 1.3 in one of 1:2 and 1 in one of 1:4; in one of 3:1 it starts in the top corners, above 1.1. It starts sooner with `at` lower down. A `strength` below 0 does the same at the bottom.

A `ground` that is bent has an outline of half a unit in its own colour, as a shape has, so that no line shows between two that meet. So have a `solid` and a `cutout` that holds only a colour. Where each of those that meet is faded or overprints `'all'` by itself, or in a node inside its own cell or block, none has it, as two outlines would show darker where they overlap. Faint lines can show between them then, as they can round a lattice that is faded inside another's cell, or between cells that each overprint `'all'`: give the `opacity` or `overprint` to the node that holds the whole pattern, not to the one in the cell. Clipped cells under about 8 units wide, and narrow wedges of `rays` near their point, can show one too.

Inside a bend, clipped cells, the wedges of `rays` and straight-sided shapes that hold a pattern reach up to a unit past themselves on each side, and at most a twelfth of their width, so that no line shows between them. It is a quarter of a unit, as outside a bend, round a shape that is hollow, curved or has a `stroke` of its own, and where what they hold is faded or overprints.

## Long regions

In a region longer than 3:1, a pattern that holds no repetition is [tiled in squares](/guide/patterns#strips), and each square is bent by itself. One that repeats is bent once, over the whole region:

<div class="example">

<div v-html="ex.examples.squares.code"></div>

<div v-html="ex.examples.squares.svg"></div>
</div>

<div class="art strip" v-html="ex.examples.squares.strip"></div>

<div class="example">

<div v-html="ex.examples.whole.code"></div>

<div v-html="ex.examples.whole.svg"></div>
</div>

<div class="art strip" v-html="ex.examples.whole.strip"></div>

In a [strip](/guide/patterns#strips), longer than 5:1, that is less than 8 units thick, a pattern that repeats is drawn unbent, unless it is wrapped.

One perturbation in another bends what the inner has already bent:

<div class="example">

<div v-html="ex.examples.nested.code"></div>

<div v-html="ex.examples.nested.svg"></div>
</div>

The random numbers of a perturbation, such as `drift`'s currents, go by its place among those nested. So `drift` put round a `stir` has other currents than `drift` round the child alone, even where the `stir` has a strength of 0; what is put round `drift` never changes them.

`perturb` takes `when` and [`opacity`](/guide/layouts#opacity), which fades the bent drawing as one piece. It takes no `key`: give it to the child.

## Round a fill

In a [layout](/guide/layouts), `perturb` stands round a `fill` and bends whatever pattern the design chose for the slot. So one layout can bend a pattern that another draws as it is. Here are two layouts of one item:

<div class="example">

<div v-html="ex.examples.layouts.code"></div>

<div class="art">
<div v-html="ex.examples.layouts.plain"></div>
<div v-html="ex.examples.layouts.bent"></div>
</div>
</div>

- Its child is a `fill`, another `perturb`, or a table (`lookup`, `byVariant`, `byChoice`, `byContrast`) whose entries are either. Anything else is refused, `text`, `border` and `panels` among them. The patterns of a border or of panels are bent where they are written.
- It takes no option but `name`, `settings` and `child`. `when`, `opacity`, `overprint`, `grid`, `key`, `strip` and `anchor` go on the fill.
- It bends the whole box the pattern is painted in: the fill's region or, for a cutout's fill, the box [1.2 times the cutout's size](/guide/layouts#nodes). The cutout's outline isn't bent.
- In a long thin region the fill's pattern is laid out by the [strip rules](/guide/patterns#strips) and then bent once, over the whole region, whether it was tiled in squares or repeats by itself. In a strip longer than 5:1 and less than 8 units thick it is drawn unbent, unless the fill has `strip: false`. A `wrap` is itself tiled in squares, one to each, round a pattern that doesn't repeat.
- With a [`grid`](/guide/layouts#a-grid-over-a-region) on the fill, the blocks are cut along the grid and then bent.
- The settings' random values are drawn as the fill's own options are, by its place in the layout, and those of the pattern are as they are without the bend.
- `geometry` reports the fill, and nothing for the `perturb`.

Inside a pattern, a `perturb` round a `fill` is the pattern node, which takes `when` and `opacity`; but in a layout node there, such as a cutout, it is the layout's.

## Writing your own

A look can hold perturbations of its own, under `perturbations`, each by a name. `perturb` applies one as it does the library's, in a pattern or round a fill.

### From others

This one marbles paper as a nonpareil is made: lines of colour are combed with a wide comb, every other tine the other way, and then across it with a fine one.

<div class="example">

<div v-html="ex.examples.nonpareil.code"></div>

<div v-html="ex.examples.nonpareil.svg"></div>
</div>

- `moves` is what is done to the drawing, in order. `use(name, settings)` makes another perturbation's moves, one of the library's or of the look's own.
- `settings` names what can be set where it is applied, each with its default: `perturb('nonpareil', { strength: .1 }, child)`. A default of `null` means it must be given.
- In `moves`, a string is the name of a setting: `strength: 'strength'` hands the outer strength to the comb. A `use` that leaves one out takes the default of the perturbation it names.
- `subtract('along', 90)` is a sum on a setting, here a quarter turn from it. Both combs take their strength from `strength`, so at 0 neither moves anything and the drawing is the child's own.

### Moves

A perturbation the library has nothing like is written with moves of its own. A move slides every point of the drawing, by the amount `by`:

| move | slides a point |
|---|---|
| `push({ along, by })` | in the direction `along`, by a length |
| `swell({ at, by })` | away from the place `at`, by a length; below 0, towards it |
| `twist({ at, by })` | round the place `at`, by an angle, clockwise |
| `flow({ by, steps })` | along the [level lines](#flow) of `by` |
| `hole({ at, shape, size, rotate, by, reach, holds })` | out from under an outline, which is [cut out](#a-hole) |
| `wrap({ at, round, inner, from })` | round `at`, rolled in a strip as by the library's [`wrap`](#wrap), whose defaults it takes; it has no `by` |
| `thicken({ by, to, lightest, darkest })` | from its own piece's middle, or towards it, as `engrave` does ([Thicken](#thicken)) |
| `slip({ along, at, spacing, by })`, `spin({ at, spacing, by })`, `reflect({ at, along, mirrors, turn })` | with the [piece](#a-cut) it is in |
| `use(name, settings)` | as another perturbation does |
| `each(lattice, …moves)` | by its moves, once for [every cell of a lattice](#at-every-cell-of-a-lattice) |

Places, lengths and angles are as in [Settings](#settings). With one number as its amount, `push({ along: 90, by: .1 })`, a move slides every point alike. This one lets the middle of the drawing hang:

<div class="example">

<div v-html="ex.examples.sag.code"></div>

<div v-html="ex.examples.sag.svg"></div>
</div>

Its amount is read from the inside out:

- `beside(90, [.5, .5])` is how far a point is from the upright line through the middle;
- `dome(…, 'reach')` makes that 1 on the line, falling to 0 at a distance of `reach`;
- `multiply('strength', …)` makes the 1 a length: on the line a point goes down by `strength`, and beyond `reach` it stays.

### Reliefs

An amount that differs from point to point is a relief: a number worked out at each point, from where the point is. Here each pushes lines down, by .08 of the shorter side for every 1:

<div class="art-grid">
<figure v-for="r in ex.reliefs" :key="r.code"><div v-html="r.svg"></div><figcaption><code>{{ r.code }}</code></figcaption></figure>
</div>

| relief | is |
|---|---|
| `beside(along, at, { whole })` | how far the point is from the line through `at` in the direction `along`: above 0 on the right hand of someone facing along it, below 0 on the left |
| `distance(at, radius)` | how far the point is from `at` or, with `radius`, from the circle round it, below 0 inside |
| `bump(of, reach)` | 1 where `of` is 0, a half where it is `reach`, and never quite 0 |
| `dome(of, reach)` | 1 where `of` is 0, and 0 from `reach` outward |
| `teeth(of, { spacing, reach, alternate })` | a tooth at every `spacing`, 1 high and a quarter as high at `reach` from it; with `alternate`, every other one is below 0 |
| `wave(of, length)` | 0, 1, 0 and −1 over each `length` |
| `ramp(of, from, to)` | 0 where `of` is up to `from`, 1 once it is `to`, and smooth between. With `from` above `to`, it falls |
| `darkness(image, options)` | how dark an [image](#images) of the item is, from 0 to 1 |
| `add`, `subtract`, `multiply`, `divide`, `largest`, `smallest` | a sum on two or more numbers and reliefs, from the left |

`beside` gives the four sides of a place:

| | is above 0 |
|---|---|
| `beside(270, at)` | to the right of `at` |
| `beside(90, at)` | to the left of it |
| `beside(0, at)` | below it |
| `beside(180, at)` | above it |

It is measured in the region's shorter side, as every length is. With `whole`, `beside(0, at, { whole: true })`, it is a fraction of the region's whole length across the line: the height for a line running along `0` or `180`, the width for `90` or `270`. From the top edge to the bottom one is then 1 in a region of any shape. `tilt` is counted so.

A relief stands in `by`, in another relief's `of` and in the sums there, and [where the perturbation is applied](#a-strength-that-varies). Every other option, such as `along`, `at` or `reach`, is one thing for the whole region: written plainly, a setting or a sum on settings, but not a relief.

The amount must be a finite number at every point, so what a `divide` divides by is kept away from 0: `divide('strength', largest(distance('at'), .05))`.

### At every cell of a lattice

`each(lattice, …moves)` lays a lattice over the region and makes its moves once for each cell. It takes the [lattice options](/guide/patterns#repetition-lattice-×-symmetry) of `repeat`, for the lattices `square`, `rect`, `brick` and `hex`. Inside it the region is the cell: `[.5, .5]` is the cell's middle, and a length is a fraction of the cell's shorter side.

<div class="example">

<div v-html="ex.examples.lenses.code"></div>

<div v-html="ex.examples.lenses.svg"></div>
</div>

- The `fisheye` is given no `at`, so it takes its own default, the middle of each cell. A place given by one of the outer settings stays where that setting puts it in the whole region.
- `cycle`, `cycleBy` and `step` count the cells: `curls` turns by turns with `multiply('strength', cycleBy('checker', 1, -1))`.
- Each cell's moves slide the whole drawing, not only what lies in the cell, so an `each` of many cells takes as many times the [work](#output): the cells in the region and those just past its edges, 25 for 3 `across` a square, and hundreds along a thin strip. There are more where a bend [reaches farther past the edges](#edges).
- To keep a move near its cell, and the work small, multiply its amount by a `dome` of a `distance`. It is then 0 outside a circle, and is made only for the points inside. A `fisheye` is written so, and each stir of `curls` ends a cell and a half from its cell's middle: `multiply('strength', dome(distance([.5, .5]), 1.5))`.

### Flow

`flow` takes its amount as a landscape, and carries each point along the slope at one height, never up or down, as a path keeps level round a hill. It goes farther where the slope is steeper. What it carries keeps its area and is never laid over itself. Here one hill and one hollow, each a `dome`, turn opposite ways:

<div class="example">

<div v-html="ex.examples.eddies.code"></div>

<div v-html="ex.examples.eddies.svg"></div>
</div>

The landscape has to be smooth. A `dome` of a `distance` is, and so is a `wave`. A `bump` comes to a point where its `of` is 0, and so does a bare `distance` at its place: the drawing is torn into shards there. A `dome` of a `distance` with a `radius` above 0 comes to a point at the place as well, unless the radius is at least the dome's `reach`.

It is made in `steps` short steps, 8 unless given and at most 64. More follow a strong flow more closely, and each takes the [work](#output) of eight moves, since it reads the amount at eight places round the point.

### A hole

`hole` is the move of `drop`: the drawing parts round an outline, by as much as `by` says, and the outline is cut out of it. The moves after it bend the hole with the rest.

<div class="example">

<div v-html="ex.examples.windows.code"></div>

<div v-html="ex.examples.windows.svg"></div>
</div>

- `shape` and `holds` are each the name of a setting. The setting's default is a shape's name, `form: 'arch'`, and for what it holds, `false`: a definition holds no pattern or colour, so a node is given where the perturbation is applied. `holds` can be left out.
- `size`, `rotate`, `by` and `reach` are each one number for the whole hole, not a relief: `size` is above 0, `by` from 0 to 1 and `reach` from .05 to 2. `rotate` can be left out.

### Thicken

`thicken` is the move `engrave` is made of. The others slide each point by where it stands; this one works on whole pieces, each scaled about its middle until ink covers the share of the paper that is asked for: `lightest` where `to` is 0, `darkest` where it is 1, and between them in proportion. `to` is a relief of any kind, or a number:

<div class="example">

<div v-html="ex.examples.halftone.code"></div>

<div v-html="ex.examples.halftone.svg"></div>
</div>

- `by` is how much of the way it goes, from 0, as the pattern is drawn, to 1.
- A long piece is a strip, and is made thicker all along it, each part by the relief at its middle line. Any other is made larger or smaller as a whole.
- A line changes its width in short steps, and keeps its dashes.
- Moves before it bend the pattern alone; moves after it bend what it has made.
- A list of moves holds one `thicken`, and none stands inside `each`. A `thicken` and a [`wrap`](#wrap) can't be made in one list.
### A cut

Three moves cut the drawing so far into pieces, and the moves after them bend the pieces and the lines between them:

- `slip` cuts it into strips and slides each along itself by the length `by`;
- `spin` cuts it into rings and turns each round `at` by the angle `by`;
- `reflect` mirrors it in lines through `at`. It has no `by`, and its `turn` can be left out: 0.

This one slides strips down and up by turns:

<div class="example">

<div v-html="ex.examples.shuffle.code"></div>

<div v-html="ex.examples.shuffle.svg"></div>
</div>

- `by` is one number for each piece, not a relief. A value there, such as `range` or `cycle`, is worked out for each piece, and `cycle` and `step` count the pieces: strip 0 lies on the right hand of the line through `at`, facing along it, 1 beyond it and -1 on the left; ring 0 is the disc in the middle.
- `spacing` is above 0, and `mirrors` a whole number from 1 to 24.

### In a look

A definition is plain data, so a look with one can be stored as JSON, and the constructors return the same objects:

```json
"sag": {
  "settings": { "strength": 0.2, "reach": 0.4 },
  "moves": [
    { "move": "push", "along": 90, "by": {
      "relief": "multiply", "of": ["strength", {
        "relief": "dome", "reach": "reach",
        "of": { "relief": "beside", "along": 90, "at": [0.5, 0.5] }
      }]
    } }
  ]
}
```

- Every move and relief, with its options, is in the [reference](/reference/looks#perturbations). `PERTURBATIONS` holds the library in the same form, to read or copy.
- A name uses letters, digits, `_`, `-` and `.`, and can't be one of the library's. A setting's name is letters and digits, beginning with a letter, and not `move`, `relief`, `value` or `type`.
- A definition reads nothing of the item or the design but the [images](#images) it is given: it names one by a setting whose default is `null`, `darkness('image')`. For a drawing that follows them, give it a setting, and a value where it is applied: `perturb('sag', { strength: param('weight', 0) }, child)`.
- It can hold `range`, `pick`, `cycle`, `step` and `once`, with numbers, wherever it takes a number. Each is worked out once for the node, once for each cell inside an `each`, or once for each piece in the `by` of a `slip` or a `spin`.
- It is checked when the generator is made. A misspelt or unused setting, an unknown move, or a perturbation that uses itself is refused, with the place in the look: `perturbations.sag.moves[0].by.of[0]: no setting "strenght"; its settings are strength, reach`.
- A [variant](/guide/variants) holds no perturbations: vary a setting with `byVariant`.
- A changed definition changes the drawings of the items it bends, which `gen.changes` and `moquette changes` list.

## What is bent

- Fills, lines, clips, what a [hole](#holes) holds and the shapes of cutouts, and layout nodes in a pattern, such as `split` and `fill`.
- A line is bent along its middle and keeps its width and dashes; a [`wrap`](#lines) scales them, and `engrave` changes its width.
- Inks that [overprint](/guide/layouts#overprint) are bent with the rest. One that overprints `'all'` still multiplies with what lies under it:

<div class="example">

<div v-html="ex.examples.overprint.code"></div>

<div v-html="ex.examples.overprint.svg"></div>
</div>

## Output

A bent outline is written as curves within about 0.15 of a unit of the true one, to one decimal place, and is the same in every engine. A bent drawing has more to write than its child, most of all a fine lattice of curved shapes. What it writes is kept down, with the picture as it was:

- Cells of a lattice that bend alike are written once and repeated with `<use>`: along the tines of a `comb` whose cells lie in step with it, say, or outside the disc of a `fisheye`. A `stir` moves every cell in its own way, so its drawings are the largest. The rings of a [`wrap`](#size) are repeated turned and scaled.
- Shapes of one colour share a path where nothing painted between them is in the way, and what paths beside each other share is said once, on a group.
- A shape drawn twice, or wholly hidden by later ones, is left out.
- A piece of a [cut](#cuts) that no bend follows is a copy of what reaches into it, under a mask, and what is in several pieces is written once. A bend after a cut has each piece to write, so the file is several times as large as without.

Bending has a limit on work for one drawing, counted over all its perturbations, up to 40,000,000:

- 10 for each point an outline is followed to, and 3 for each character of path data written.
- 1 for each move of a point, or of one tried to find how far the edges go on, and 8 for each step of a `flow`. A move that ends at a circle, as those of `curls` do, counts only for the points inside it, and finding which moves reach a point counts 1.
- For a hole, 1 for every five edges of the outline it parts round, for each point it can reach. What it holds counts as any drawing does.
- For a cut with no bend after it, only the path data written.

Beyond it, `draw` stops with an error that names the layout and the pattern. Fewer cells `across`, or fewer levels of `depth`, take less. `drift` takes the most of the library's perturbations, and can pass the limit in a long, thin strip of a fine pattern: a coarser pattern or a thicker strip takes less. Two cuts followed by a bend can pass it too, as each piece of a piece is bent by itself: wider pieces, or one cut fewer, take less.

Where a fill is folded over itself, the part turned over is written a second time where what is under the fill would show, so such a fill can take twice the room or more. That counts in the same way, but no drawing is refused for it: near the limit the rest of the folds are left as they are, and what is under a fill shows where it lies double.

Writing the drawing small has a limit of its own, 8,000,000, counted in the same way over the whole drawing. Past it, the rest is written as it stands: the file is larger, the picture is the same, and no drawing is refused for it.
