<script setup>
import { data as ex } from './perturbations.data.js'
</script>

# Perturbations

A perturbation moves every point of a drawing by a rule. `perturb(name, settings, child)` is a [pattern node](/guide/patterns) that draws its child and bends it by a perturbation of moquette's library: a comb dragged through it, a stir, a fisheye. In a layout it stands [round a fill](#round-a-fill).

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
| `tilt` | tips the page away at the top: what is above `at` draws in and shrinks, and what is below it grows | how fast. A shorter side above `at`, size is divided by 1 + `strength`; half of one, by 1 + half of it. Below, by 1 less as much, until `strength` times the distance is `.75` and size is four times what it was; farther down it goes on growing, more slowly: five times where that product is 1 |

Every setting and its default is in the [reference](/reference/looks#perturb). `gen.vocabulary.perturbations` and `moquette vocabulary` list the names.

## Settings

- A place, `at`, is `[x, y]` in fractions of the region's width and height: `[.5, .5]` is the middle. It may lie outside the region.
- What `at` places depends on the perturbation:
  - `tine`: the line that is dragged, which runs through `at` in the direction `along`.
  - `comb`: the line of one tine, as `tine`'s. The others lie beside it, `spacing` apart on both sides.
  - `wave`: a line through `at` in the direction `along`, which stays still. The waves are counted from it.
  - `stir`, `fisheye`: the centre of the circle or the disc.
  - `tilt`: the point that stays still and keeps its size.
- A length (`reach`, `radius`, `spacing`, `length`) is a fraction of the region's shorter side. `reach`, `spacing` and `length` are above 0, and `radius` is 0 or more.
- An angle is in degrees, clockwise. `along` is the way the drawing is dragged: `0` to the right, `90` down.
- `reach` is the distance from the line of a `tine`, or the circle of a `stir`, at which the drawing moves about half as far as on it; at three times that distance, about a quarter as far. For a `comb`, whose tines are narrower, it moves about a quarter as far at `reach`. So a small `reach` cuts a narrow furrow, and a large one moves everything near it.
- A `strength` below 0 bends the other way.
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

The first is drawn for an item whose `weather` is `storm`, and the second for any other. A layout with a [fixed design](/guide/layouts#fixed-designs) reads nothing of the item: give it a pattern of its own, bent, under another name.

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

How far it goes on is measured from the perturbation, up to twice the region's shorter side. A `tilt` makes what is far above `at` ever smaller, so a strong one ends its drawing below the top edge, at a horizon, and what lies under it shows above. With `at` in the middle that starts above a `strength` of 1.6 in a square, 1 in a region of 1:√2 and 0.65 in one of 1:2; in one of 3:1 it starts in the top corners, above 1.1. A `strength` below 0 does the same at the bottom.

A `ground` that is bent has an outline of half a unit in its own colour, as a shape has, so that no line shows between two that meet. So have a `solid` and a `cutout` that holds only a colour. Where each of those that meet is faded or overprints `'all'` by itself, or in a node inside its own cell or block, none has it, as two outlines would show darker where they overlap. Faint lines can show between them then, as they can round a lattice that is faded inside another's cell, or between cells that each overprint `'all'`: give the `opacity` or `overprint` to the node that holds the whole pattern, not to the one in the cell.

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

In a [strip](/guide/patterns#strips), longer than 5:1, that is less than 8 units thick, a pattern that repeats is drawn unbent.

One perturbation in another bends what the inner has already bent:

<div class="example">

<div v-html="ex.examples.nested.code"></div>

<div v-html="ex.examples.nested.svg"></div>
</div>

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
- In a long thin region the fill's pattern is laid out by the [strip rules](/guide/patterns#strips) and then bent once, over the whole region, whether it was tiled in squares or repeats by itself. In a strip longer than 5:1 and less than 8 units thick it is drawn unbent, unless the fill has `strip: false`.
- With a [`grid`](/guide/layouts#a-grid-over-a-region) on the fill, the blocks are cut along the grid and then bent.
- The settings' random values are drawn as the fill's own options are, by its place in the layout, and those of the pattern are as they are without the bend.
- `geometry` reports the fill, and nothing for the `perturb`.

Inside a pattern, a `perturb` round a `fill` is the pattern node, which takes `when` and `opacity`; but in a layout node there, such as a cutout, it is the layout's.

## What is bent

- Fills, lines, clips and the shapes of cutouts, and layout nodes in a pattern, such as `split` and `fill`.
- A line is bent along its middle and keeps its width and dashes.
- Inks that [overprint](/guide/layouts#overprint) are bent with the rest. One that overprints `'all'` still multiplies with what lies under it:

<div class="example">

<div v-html="ex.examples.overprint.code"></div>

<div v-html="ex.examples.overprint.svg"></div>
</div>

## Output

A bent outline is written as curves within about 0.15 of a unit of the true one, to one decimal place, and is the same in every engine. A bent drawing has more to write than its child, most of all a fine lattice of curved shapes. What it writes is kept down, with the picture as it was:

- Cells of a lattice that bend alike are written once and repeated with `<use>`: along the tines of a `comb` whose cells lie in step with it, say, or outside the disc of a `fisheye`. A `stir` moves every cell in its own way, so its drawings are the largest.
- Shapes of one colour share a path where nothing painted between them is in the way, and what paths beside each other share is said once, on a group.
- A shape drawn twice, or wholly hidden by later ones, is left out.

Bending has a limit on work for one drawing, counted over all its perturbations: 10 for each point an outline is followed to, 1 for each move of a point, or of one tried to find how far the edges go on, and 3 for each character of path data written, up to 40,000,000. Beyond it, `draw` stops with an error that names the layout and the pattern. Fewer cells `across`, or fewer levels of `depth`, take less.

Writing the drawing small has a limit of its own, 8,000,000, counted in the same way over the whole drawing. Past it, the rest is written as it stands: the file is larger, the picture is the same, and no drawing is refused for it.
