<script setup>
import { data as ex } from './perturbations.data.js'
</script>

# Perturbations

A perturbation moves every point of a drawing by a rule. `perturb(name, settings, child)` is a [pattern node](/guide/patterns) that draws its child and bends it by a perturbation of moquette's library: a comb dragged through it, a stir, a fisheye.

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
| `tilt` | tips the page away at the top: what is above `at` draws in and shrinks, and what is below it grows | how fast. A shorter side above `at`, size is divided by 1 + `strength`; half of one, by 1 + half of it. Below, by 1 less as much, up to four times the size |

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

A `ground` ends at the region's edge, so where a bend draws that edge inward, what lies under the node shows; a lattice's cells go on past it. Lay a `ground` beneath the node, in [`layers`](/guide/patterns#paint-nodes), to colour what is left bare.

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

## What is bent

- Fills, lines, clips and the shapes of cutouts, and layout nodes in a pattern, such as `split` and `fill`.
- A line is bent along its middle and keeps its width and dashes.
- Inks that [overprint](/guide/layouts#overprint) are bent with the rest. One that overprints `'all'` still multiplies with what lies under it:

<div class="example">

<div v-html="ex.examples.overprint.code"></div>

<div v-html="ex.examples.overprint.svg"></div>
</div>

## Output

A bent outline is written as curves within about 0.15 of a unit of the true one, to one decimal place, and is the same in every engine. A bent drawing has more to write than its child, most of all a fine lattice of curved shapes, and identical cells of a lattice inside the node are each written out. Cells of a lattice round the node are still written once and repeated.

Bending has a limit on work for one drawing, counted over all its perturbations: 10 for each point an outline is followed to, 1 for each move of the point and 3 for each character of path data written, up to 40,000,000. Beyond it, `draw` stops with an error that names the layout and the pattern. Fewer cells `across`, or fewer levels of `depth`, take less.
