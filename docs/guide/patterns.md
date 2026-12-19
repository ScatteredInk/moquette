<script setup>
import { data as ex } from './patterns.data.js'
</script>

# Patterns

Patterns are written in a grammar of nodes. A pattern fills a region with shapes and colour: its nodes draw shapes, repeat them, and turn or divide the space they sit in, and its values vary it from cell to cell and from design to design. The [Pattern library](/reference/patterns) is written in the same grammar.

The examples below are written with the constructor functions, which return the same objects you would write in a look stored as JSON: `shape('circle', { colour: 'a' })` is `{ "type": "shape", "kind": "circle", "colour": "a" }`. Their colour slots are `base` navy, `a` amber, `b` cream and `c` red.

## Cells and units

A pattern is drawn into a **cell**: a rectangle with its own coordinate frame. The region a layout gives a pattern is the first cell; repetition nodes create child cells. Within a cell:

- `at: [x, y]` is a position as fractions of the cell's width and height (default: the centre).
- `size` is a fraction of the cell's **shorter side** (default 1).
- Lattices count `across` cells over the shorter side.
- `row` and `skew` run along the cell's **longer side**.

In a cell 300 wide and 100 tall, the shorter side is the height: `size: .5` is 50 pixels, and a `row` of stripes runs along the width. Because sizes follow the shorter side and repetition the longer one, the same pattern fits a square, a tall panel or a thin strip.

## Paint nodes

| node | draws |
|---|---|
| `ground(colour)` | fills the cell |
| `shape(kind, { colour, at, size, rotate, mirror, stretch, stroke, strokeWidth })` | one shape. `rotate` is in degrees; `mirror` is `'x'` or `'y'`; `stretch` scales to the cell's width and height instead of its shorter side; `strokeWidth` draws the shape as an outline of that width (a fraction of the shorter side) in `stroke` (default: `colour`) instead of a fill; 0 or less draws nothing |
| `line(points, { colour, width, cap, dash, dashOffset })` | an open polyline. Points are relative to the cell's centre, in units of its shorter side. The width is never less than 1 px. `dash: [on, off, …]` dashes it, in the same units as `width`, and `null`, `false` or `0` leaves it solid; `dashOffset` shifts the dashes along the line |
| `layers(...nodes)` | the nodes in order, later ones on top. A node in a layer may carry `key: name`, so its randomness stays the same when layers are added before it |

<div class="example">

<div v-html="ex.shape.code"></div>

<div v-html="ex.shape.svg"></div>
</div>

Stretching keeps curved shapes, stars, polygons and hexagons in proportion; other shapes stretch to the cell. Any node accepts `when: value`; the node is drawn only when the value is true.

## Values

Most settings accept a constant or a value node. These take plain values only: repeat's `bleed`, `group`, `of`, `overlap` and `clip`; shape's `stretch`; line's `cap`; subdivide's `depth`, `min`, `rule` and `ruleColour`; ref's `name` and `depth`; and the `at` arrays, whose elements can be values. Number settings must be numbers. Thicknesses, sizes, stroke widths and rules can't be given below 0; one that a value node or param resolves below 0 counts as 0. A shape whose `strokeWidth` is 0 or less is not drawn.

| value | result |
|---|---|
| `cycle(v1, v2, …)` | the values in turn by column: the first value for the first column, the second for the next, starting again after the last. A single line of things (a fan's rays, a band's stripes, a subdivision's blocks) is one row, each item its own column. In JSON: `{ "value": "cycle", "by": "column", "values": […] }` |
| `cycleBy(by, v1, …)` | the same, counting by `by`: `'column'`, `'row'`, `'checker'` (column plus row, so neighbours alternate), `'copy'` (each copy of `concentric` or a symmetry), `'depth'` (the level of `subdivide` or `ref` recursion), `'orientation'` (whether a triangle in a `tri` lattice points up or down). A counter the context doesn't provide, such as `'row'` in a `row` lattice or any counter but `'depth'` in a layout, is refused when the generator is made |
| `pick(v1, v2, …)` | a seeded random choice per cell |
| `range(min, max)` | a seeded random number in `[min, max)` per cell |
| `chance(p)` | `true` with probability `p`, per cell |
| `step(from, increment, by)` | `from + increment ×` the count named by `by` (default `'column'`), which grows without bound |
| `once(value, key)` | decided once for the whole pattern, not per cell. Nodes using the same `key` share the decision. A `key` holds across a design's layouts: layout settings that use the same `key` get the same value in every layout, and a slot's pattern gets the same value wherever the slot is drawn |
| `shared(value, key)` | decided once per lattice cell: every node in the same cell that uses the same `key` gets the same value, e.g. one corner for two ring systems |
| `param(name, otherwise)` | a value from the item's `params` (with draw's `options.params` laid over them), or `otherwise`. `otherwise` can be a value node, such as `param('t', range(.15, .29))`, resolved as if it stood in the param's place. It works in patterns and in layouts. A number must be given as a number, not as text |
| `lookup(name, values, otherwise)` | the entry of the table `values` whose key is the item's param `name` as text (`12` matches the key `12`), or `otherwise` when the param is missing or matches no key; without `otherwise`, the param is required. An entry can be a value node or another lookup. It works in patterns and in layouts; in a pattern it gives a value, not a node. In JSON: `{ "value": "lookup", "name": "suit", "values": { "spade": "ink", "heart": "red" } }`. See [Choosing by an item's params](/guide/layouts#choosing-by-an-item-s-params) |

Value nodes nest: `cycleBy('copy', true, once(chance(.6)))`.

Randomness is keyed by the value's position in the pattern and the cell's position, not by drawing order. Adding a layer on top of a pattern therefore leaves the numbers drawn for the existing layers unchanged. A layer with its own `key` property keeps its numbers even when layers are inserted before it.

<div class="example">

<div v-html="ex.checker.code"></div>

<div v-html="ex.checker.svg"></div>
</div>

<div class="example">

<div v-html="ex.random.code"></div>

<div v-html="ex.random.svg"></div>
</div>

<div class="example">

<div v-html="ex.progression.code"></div>

<div v-html="ex.progression.svg"></div>
</div>

<div class="example">

<div v-html="ex.once.code"></div>

<div v-html="ex.once.svg"></div>
</div>

## Repetition: lattice × symmetry

`repeat({ lattice, across, cell, aspect, offset, bleed, symmetry }, child)` places cells on a lattice and draws `child` in each. The `symmetry` defines how the child is copied within a cell.

`across` sets the number of cells over the region's shorter side, so a pattern scales with its region. `cell` instead fixes the cell's width in page pixels (`cell: 12`), so the pattern has the same scale in regions of any size: the faces of a box, a card and its banner. When every region is a whole number of cells, a lattice with `cell` lines up across neighbouring regions.

| lattice | cells | counts |
|---|---|---|
| `row` | along the longer side; `size` (fraction of the shorter side, or of the longer side with `of: 'along'`) may vary per cell; `overlap: true` extends each cell half a pixel over the next, so no seam shows between them | `column` |
| `square` | squares, `across` over the shorter side | `column`, `row`, `checker` |
| `rect` | rectangles of height `aspect` × width | `column`, `row`, `checker` |
| `brick` | rectangles with alternate rows offset by half a cell | `column`, `row`, `checker` |
| `hex` | pointy-top hexagons, `across` over the shorter side | `column`, `row`, `checker` |
| `tri` | equilateral triangles, alternately pointing up (orientation 0) and down (orientation 1) | `column`, `row`, `checker`, `orientation` |

| symmetry | effect |
|---|---|
| `none` | the child is drawn once per cell |
| `cN` | the child is drawn N times, rotated by 360°/N about the cell's centre (a triangle's centroid on `tri`) |
| `dN` | as `cN`, plus a mirror image of each copy. The child is drawn in one wedge of the cell |

`lattice` and `symmetry` accept values, so `lattice: once(pick('rect', 'brick'))` chooses one per design.

Copies made by a symmetry share the cell's random values, so a symmetric cell stays symmetric. `group` names a wallpaper group as shorthand: `p4m` (square + d4), `p4` (square + c4), `p6m` (hex + d6), `p6` (hex + c6), `p3m1` (tri + d3), `p3` (tri + c3).

**Placement:**
- Lattices are centred in their region, so opposite edges are cut the same way.
- The outermost lattice draws one row of cells beyond every edge, plus `bleed` extra rows, so shapes that overhang their cell appear at every edge. A lattice nested inside another lattice's cell covers only that cell.
- Cells are drawn row by row, top to bottom, which fixes how overlapping shapes stack.

<div class="example">

<div v-html="ex.brick.code"></div>

<div v-html="ex.brick.svg"></div>
</div>

<div class="example">

<div v-html="ex.hex.code"></div>

<div v-html="ex.hex.svg"></div>
</div>

`hankin(n, angle)` returns the line used in Hankin's construction of Islamic star patterns. The line starts from the midpoint of one edge of a regular n-gon, at `angle` degrees to that edge, and ends where it meets its own mirror image. Drawn with `dN` symmetry, this one line produces the star.

<div class="example">

<div v-html="ex.hankin.code"></div>

<div v-html="ex.hankin.svg"></div>
</div>

<div class="example">

<div v-html="ex.asanoha.code"></div>

<div v-html="ex.asanoha.svg"></div>
</div>

## Other repetition and frames

| node | effect |
|---|---|
| `concentric({ at, from, step \| ratio, count }, child)` | nested copies of the child, largest first. `from` (required) is a radius (fraction of the shorter side) or `'cover'`; each copy shrinks by `step` or by the factor `ratio`. Counts `copy` |
| `rays({ at, count, from, colour })` | `count` wedges from a point; `from` is the starting angle in degrees |
| `turn(angle, child)` | rotates the frame, enlarged to cover the cell |
| `skew(angle, child)` | shears the frame along the longer side, enlarged to cover the cell |

<div class="example">

<div v-html="ex.concentric.code"></div>

<div v-html="ex.concentric.svg"></div>
</div>

<div class="example">

<div v-html="ex.rays.code"></div>

<div v-html="ex.rays.svg"></div>
</div>

<div class="example">

<div v-html="ex.stripes.code"></div>

<div v-html="ex.stripes.svg"></div>
</div>

<div class="example">

<div v-html="ex.skew.code"></div>

<div v-html="ex.skew.svg"></div>
</div>

## Recursion

- `subdivide({ ratio, depth, min, stop, rule, ruleColour }, child)` splits a cell in two across its longer side and recurses into each half. A cell stops splitting at `depth` (a whole number from 1 to 64), when `stop` resolves true (once at least `min` levels deep), or when it is smaller than two pixels (twice `minCell`). `child` fills the cells that are left; `rule` draws a line of that width (a fraction of the first cell's shorter side) along each cut. Inside `child`, `depth` counts the levels and `column` numbers the blocks in drawing order, so `ground(cycle('a', 'b', 'c'))` gives neighbouring blocks different colours.
- `ref(name, { depth, else })` draws the named pattern in the current cell. A pattern that refers to itself, directly or through other patterns, recurses up to `depth` levels (a whole number from 1 to 64) or until the cell is smaller than two pixels (twice `minCell`); after that, `else` is drawn. Other patterns are drawn at any size. `depth` counts every enclosing `ref`, whatever it names (1 for the first), so `cycleBy('depth', …)` varies colours or sizes by level.
- Grounds that meet at fractional coordinates show antialiasing seams between them. A ground laid beneath the recursion, as in the `ref` example below, hides them.

<div class="example">

<div v-html="ex.subdivide.code"></div>

<div v-html="ex.subdivide.svg"></div>
</div>

<div class="example">

<div v-html="ex.recursion.code"></div>

<div v-html="ex.recursion.svg"></div>
</div>

## Strips

`fit(pattern, w, h)` (in `moquette/unstable`) adapts a pattern to a long region; layouts apply it to every region they fill.

- **More than 3:1:** a pattern that contains no repetition (such as `disc`, `target` or `split`) is tiled in square cells, each clipped to its square. Clipped cells overlap by half a pixel, so no seam shows between them. `repeat({ clip: true })` clips any lattice's cells in the same way.
- **More than 5:1:** the outermost lattice is drawn one cell deep across the strip's thickness.

<div class="example">

<div v-html="ex.strip.code"></div>

<div v-html="ex.strip.svg"></div>
</div>

<div class="art strip" v-html="ex.strip.strip"></div>

## Adding your own

Give `look.patterns` as an object to add patterns of your own. Each key is a name; the value is a pattern node, `true` to choose the built-in pattern of that name, or `{ pattern, choice: false }` for a pattern drawn only through `ref` and never chosen for a slot. Names use letters, digits, `_`, `-` and `.`.

```js
createGenerator({
  …,
  patterns: {
    kites: layers(ground('base'), repeat({ lattice: 'brick', across: 3 }, shape('$motif', { colour: 'a' }))),
    dots: true,
  },
  motifs: ['diamond', 'triangle'],
});
```

- Every pattern given is a choice for every pattern slot; `look.slots` limits a slot to some of them.
- Using `'$motif'` makes the pattern open; designs record it as `kites(diamond)` and so on.
- Patterns can use only the colour slots the generator defines: `base`, the accent slots, `contrast`, `ink`, and the palette's `fixed` colours. An unknown colour slot, shape or `ref` target is refused when the generator is made.
- The [Pattern library](/reference/patterns) shows the source of every built-in pattern.

## Output

**Limits.** One drawing may write at most 250,000 pattern nodes across all its patterns, not counting lattice cells drawn outside the region or written as copies of an identical cell, and may visit at most 2,500,000; a symmetry has at most 360 copies, `rays` at most 3600 rays, a lattice at most 20,000 cells, and `subdivide` levels and `ref`s may nest at most 256 deep in total. Beyond these, drawing stops with an error that says which limit was reached. The limits bound the output's size, not drawing time: a pattern whose identical lattice cells each hold a large body is counted once per cell written, so it can stay within them and still take tens of seconds to draw.

- Coordinates are rounded to two decimal places, and right-angle rotations use exact values.
- Filled shapes, and grounds inside `subdivide`, carry a 0.5-unit outline in their own colour, which closes antialiasing seams between neighbouring cells.
- Within the outermost lattice, identical cells are written once and repeated with `<use>`, and cells drawn wholly outside the region are omitted.
