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
| `shape(kind, { colour, at, size, rotate, mirror, stretch, stroke, strokeWidth }, child)` | one shape. `rotate` is in degrees; `mirror` is `'x'` or `'y'`; `stretch` scales to the cell's width and height instead of its shorter side; `strokeWidth` draws the shape as an outline of that width (a fraction of the shorter side) in `stroke` (default: `colour`) instead of a fill; 0 or less draws nothing. With a `child`, the shape is filled by the child instead, and `strokeWidth` draws its edge over the child; 0 or less draws the child without an edge (see [Regions](#regions)) |
| `line(points, { colour, width, cap, dash, dashOffset })` | an open polyline. Points are relative to the cell's centre, in units of its shorter side. The width is never less than 1 px. `dash: [on, off, …]` dashes it, in the same units as `width`, and `null`, `false` or `0` leaves it solid; `dashOffset` shifts the dashes along the line |
| `layers(...nodes)` | the nodes in order, later ones on top. A node in a layer may carry `key: name`, so its randomness stays the same when layers are added before it |

<div class="example">

<div v-html="ex.shape.code"></div>

<div v-html="ex.shape.svg"></div>
</div>

Stretching keeps curved shapes, stars, polygons and hexagons in proportion; other shapes stretch to the cell. Any node accepts `when: value`; the node is drawn only when the value is true. Any node also accepts `opacity`, a number from 0 to 1 or a value, which fades the node as one piece ([Opacity](/guide/layouts#opacity)).

## Values

Most settings accept a constant or a value node. These take plain values only: repeat's `bleed`, `group`, `of`, `overlap` and `clip`; shape's `stretch`; line's `cap`; subdivide's `depth`, `min`, `rule`, `ruleColour` and `clip`; ref's `depth`; and the `at` arrays, whose elements can be values. Number settings must be numbers. Thicknesses, sizes, stroke widths and rules can't be given below 0; one that a value node or param resolves below 0 counts as 0. `opacity` is kept from 0 to 1 in the same way. A shape without a child whose `strokeWidth` is 0 or less is not drawn; a shape with a child draws the child without an edge.

| value | result |
|---|---|
| `cycle(v1, v2, …)` | the values in turn by column: the first value for the first column, the second for the next, starting again after the last. A single line of things (a fan's rays, a band's stripes, a subdivision's blocks) is one row, each item its own column. In JSON: `{ "value": "cycle", "by": "column", "values": […] }` |
| `cycleBy(by, v1, …)` | the same, counting by `by`: `'column'`, `'row'`, `'checker'` (column plus row, so neighbours alternate), `'copy'` (each copy of `concentric` or a symmetry), `'depth'` (the level of `subdivide` or `ref` recursion), `'orientation'` (whether a triangle in a `tri` lattice points up or down). A counter the context doesn't provide, such as `'row'` in a `row` lattice or any counter but `'depth'` in a layout outside a pattern, is refused when the generator is made. In a text's `colour` and `bar`, `'line'` counts its lines and `'copy'` its copies ([A colour for each line](/guide/layouts#a-colour-for-each-line)) |
| `pick(v1, v2, …)` | a seeded random choice per cell; in a [built shape](/reference/shapes#built-shapes), once per design |
| `range(min, max)` | a seeded random number in `[min, max)` per cell; in a built shape, once per design |
| `chance(p)` | `true` with probability `p`, per cell; in a built shape, once per design |
| `step(from, increment, by)` | `from + increment ×` the count named by `by` (default `'column'`), which grows without bound |
| `once(value, key)` | decided once for the whole pattern, not per cell. Nodes using the same `key` share the decision ([where a key holds](#where-a-key-holds)). In a built shape, `once` needs a `key` |
| `shared(value, key)` | decided once per lattice cell: every node in the same cell that uses the same `key` gets the same value, e.g. one corner for two ring systems |
| `among(value)` | in a built shape, a number divided by how many [copies](/reference/shapes#copies-of-a-part) the part has; only a part's `size` and `rotate` can use it |
| `param(name, otherwise)` | a value from the item's `params` (with draw's `options.params` laid over them), or `otherwise`. `otherwise` can be a value node, such as `param('t', range(.15, .29))`, resolved as if it stood in the param's place. It works in patterns and in layouts. A number must be given as a number, not as text |
| `lookup(name, values, otherwise)` | the entry of the table `values` whose key is the item's param `name` as text (`12` matches the key `12`), or `otherwise` when the param is missing or matches no key; without `otherwise`, the param is required. An entry can be a value node or another lookup. It works in patterns and in layouts, as a value or in place of a child (see [Regions](#regions)). In JSON: `{ "value": "lookup", "name": "suit", "values": { "spade": "ink", "heart": "red" } }`. See [Choosing by an item's params](/guide/layouts#choosing-by-an-item-s-params) |
| `byVariant(values, otherwise)` | the entry of the table `values` for the item's [variant](/guide/variants#drawing-by-variant), or `otherwise`; without `otherwise`, the table has an entry for every variant |
| `byChoice(name, values, otherwise)` | the entry of the table `values` for the design's value of the [named choice](/guide/choices#drawing-by-choice) `name`, or `otherwise`; without a table, the value itself |
| `byContrast(role, { other: n }, then, otherwise)` | `then` when the design's colours in the slots `role` and `other` have a contrast of at least `n`, else `otherwise`. See [Drawing by contrast](/guide/colour#drawing-by-contrast) |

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

### Where a key holds

`once(value, key)` gives one value to every place that uses the key, within these bounds:

| written in | one value for |
|---|---|
| a layout | that key in every layout of the design |
| a pattern | that key in everything drawn for one slot, or for one pattern [placed directly](/guide/layouts#a-pattern-placed-directly) under one `key`, through `ref` and layout nodes in its regions included |
| a built shape | that key in the parts of that shape |

The same key in a layout, a pattern and a built shape gives three values, and so does one key in the patterns of three slots. The design doesn't record them. To share a value between a layout, a pattern and a shape, use a [named choice](/guide/choices).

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
| `rays({ at, count, from, colour }, child)` | `count` wedges from a point; `from` is the starting angle in degrees. Each wedge is filled with `colour`, or holds the `child` (see [Regions](#regions)). Counts `column` and `copy` |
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

[`perturb`](/guide/perturbations) bends what its child draws: a comb dragged through it, a stir, a fisheye.

## Regions

A region is the part of a drawing a node gives its child. It has a **frame**, a rectangle with its own axes in which sizes and lattices are measured, and a shape, a wedge or a block of `subdivide` also has an **outline** that clips the child (a block's doesn't with [`clip: false`](#recursion)).

| node | its child's regions |
|---|---|
| `repeat` | each cell, and each copy its symmetry makes |
| `concentric` | each copy |
| `subdivide` | each block it leaves |
| `turn`, `skew` | the turned or sheared frame |
| `rays` | each wedge |
| `shape` | the shape |
| `perturb` | its region |
| `layers` | its region, given to each entry |

Each takes one child (each entry, for `layers`), which can be a pattern node or a layout node, so a pip can hold a layout of the design's patterns. In these examples, `spade` and `heart` are the look's own shapes, given in `look.userShapes`:

```js
patterns: {
  pips: layers(ground('paper'),
    repeat({ lattice: 'square', across: param('rank') },
      shape(lookup('suit', { spade: 'spade', heart: 'heart' }), { size: .7, stroke: 'ink', strokeWidth: .02 },
        split('y', [[.5, fill('inside')], ['*', solid(cycleBy('checker', 'a', 'b'))]])))),
  sectors: layers(ground('a'),
    rays({ count: param('rank'), from: range(0, 30) }, ref(cycle('stripes', 'checker', 'zigzag'), { depth: 1 }))),
}
```

**Frames and outlines:**
- A shape's child is framed by the outline's bounding box at its drawn size, turned, mirrored and stretched with the shape: in `shape('hexagon', { size: .5 }, child)` in a 100 × 100 cell, the frame is 43.3 × 50.
- A wedge's frame is turned along its ray. x runs from the ray's point along the middle of the wedge, for one length for every wedge: the distance from the point to the region's farthest corner. y runs across, as wide as the wedge is at that length. A wedge of 180° or more (`count` 1 or 2) holds nothing.
- The child is clipped to the outline grown by a quarter pixel on each side of its box, so neighbouring shapes, wedges and blocks meet without a seam. The other regions don't clip: a lattice's cells do with `clip: true`, and what `turn`, `skew` and `concentric` hold reaches as far as the outline round them. With a child, a shape or wedge needs no `colour`. A shape's `strokeWidth` draws its edge over the child, in `stroke`, else `colour`; with neither, or a `strokeWidth` of 0 or less, it draws no edge. Without a child, both draw as before.

**Counters.** A region's child gets its counters from the nearest node that gives them: `repeat`'s cells give its lattice's counters, plus `copy` when its symmetry makes copies; `concentric`'s copies and `rays`' wedges give `column` and `copy`; `subdivide`'s blocks give `column`. `layers`, `turn`, `skew`, `shape`, `ref` and layout nodes pass on what they were given, and `depth` works everywhere.

**Layout nodes in a region** draw the design's choices: `fill('inside')` draws the design's pattern for the slot `inside`, `solid` a colour slot, and a cutout without a `shape` its window slot. They keep their units: fractions are of the frame, pixels are page pixels, and `fill` applies the [strip rules](#strips) to its frame. Their values see the pattern's counters, and random values are keyed by place, as in patterns. Text, anchors (as a node or an option), a cutout's `content` and `'auto'` split parts can't be drawn inside a pattern, and are refused when the generator is made; text inside a shape goes in a cutout ([Layouts](/guide/layouts#nodes)).

**A slot's pattern draws the same in every region** it fills: it is seeded by the design and the slot, and starts its own counters and `depth`. So does a pattern [placed directly](/guide/layouts#a-pattern-placed-directly), as in `fill({ pattern: 'stripes' })`, seeded by the design and its `key`, else its name. `ref` instead continues the pattern around it, with its counters and random values. What varies by region is written in the region: `ref` by a value, counters, and random values.

**Lookups.** A `lookup` can stand for any child, and for an entry of `layers`. It is chosen by the item's params alone, so only its chosen entry's reads count. A pattern itself can't be a lookup. A [`byVariant`](/guide/variants#drawing-by-variant) can stand in the same places, chosen by the item's variant, and so can a [`byChoice`](/guide/choices#drawing-by-choice) and a [`byContrast`](/guide/colour#drawing-by-contrast), chosen by the design.

```js
layers(ground('base'), lookup('suit', { spade: shape('spade', { colour: 'ink' }), heart: shape('heart', { colour: 'red' }) }))
```

## Recursion

- `subdivide({ ratio, depth, min, stop, rule, ruleColour, clip }, child)` splits a cell in two across its longer side and recurses into each half. A cell stops splitting at `depth` (a whole number from 1 to 64), when `stop` resolves true (once at least `min` levels deep), or when it is smaller than two pixels (twice `minCell`). `child` fills the cells that are left, the blocks. `rule` draws a line of that width (a fraction of the first cell's shorter side) along each cut, over the blocks. When the layout lays a [grid](/guide/layouts#a-grid-over-a-region) over the region, the cuts keep to its lines. Inside `child`, `depth` counts the levels and `column` numbers the blocks in drawing order, so `ground(cycle('a', 'b', 'c'))` gives neighbouring blocks different colours.
- `clip` on a `subdivide` is `true` or `false`:
  - `true`, the default: what `child` draws in a block is clipped to the block, so a turned screen in one doesn't reach the next.
  - `false`: blocks clip nothing. What reaches past one is drawn over the blocks and rules drawn before it, and under those drawn after.
  - Each `subdivide` has its own setting. One with `clip: false` in a block of one that clips runs over its own blocks, and is cut at the edge of the block that holds it.
- `ref(name, { depth, else })` draws the named pattern in the current cell. `name` can be a value whose results are written in the look, resolved in each region: `ref(cycle('stripes', 'dots'), { depth: 1 })` draws stripes and dots in turn by column, and `ref(lookup('suit', { spade: 'stripes', heart: 'dots' }), { depth: 1 })` chooses by the item's params. `lookup`, `byVariant`, `byChoice`, `byContrast`, `cycle`, `cycleBy`, `pick`, `once` and `shared` can give it; a `param` can't. Every name it can give must be a pattern. A pattern that refers to itself, directly or through other patterns (a ref recurses when any name it can give can reach it), is drawn inside itself up to `depth` times (a whole number from 1 to 64) or until the cell is smaller than two pixels (twice `minCell`); after that, `else` is drawn. Patterns that refer to each other in a loop are each drawn up to their `depth` times, so a loop through several patterns nests that many levels for each pattern in it, within the limits below. Other patterns are drawn at any size and are not stopped by `depth`. The `depth` counter that `cycleBy('depth', …)` reads is not the same count: it counts every enclosing `ref`, whatever it names (1 for the first), or the `subdivide` level, so `cycleBy('depth', …)` varies colours or sizes by level.
- Grounds that meet at fractional coordinates show antialiasing seams between them. A ground laid beneath the recursion, as in the `ref` example below, hides them.

<div class="example">

<div v-html="ex.subdivide.code"></div>

<div v-html="ex.subdivide.svg"></div>
</div>

<div class="example">

<div v-html="ex.overrun.code"></div>

<div v-html="ex.overrun.svg"></div>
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

Give `look.patterns` as an object to add patterns of your own. Each key is a name; the value is a pattern node, `true` to choose the built-in pattern of that name, or `{ pattern, choice: false }` for a pattern no slot can choose, drawn only where the look names it: through `ref`, or [placed directly](/guide/layouts#a-pattern-placed-directly) by a layout. Names use letters, digits, `_`, `-` and `.`.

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

- Every pattern given is a choice for every pattern slot; `look.slots` limits a slot to some of them. A pattern that can draw a slot again, through `fill`, `ref`, a pattern placed directly or other slots' patterns, is not a choice for that slot; a slot left with no choices is refused when the generator is made.
- Using `'$motif'` makes the pattern open; designs record it as `kites(diamond)` and so on.
- Patterns can use only the colour slots the generator defines: the look's [roles](/guide/colour#roles). An unknown colour slot, shape, `ref` target or pattern placed directly is refused when the generator is made.
- The [Pattern library](/reference/patterns) shows the source of every built-in pattern.

## Output

**Limits.** One drawing may write at most 250,000 pattern nodes across all its patterns, counting the layout nodes in their regions, the slot patterns those draw and the parts of built shapes, not counting lattice cells drawn outside the region or the clipped block that holds them, or written as copies of an identical cell, and may visit at most 2,500,000; a symmetry has at most 360 copies, `rays` at most 3600 rays, a lattice at most 20,000 cells, and `subdivide` levels and `ref`s may nest at most 256 deep in total. Beyond these, drawing stops with an error that says which limit was reached. Each part of a built shape counts every time the shape is drawn, in a pattern or a cutout, with the parts of the built shapes it names. A built shape whose curves, `copies` or `own` take [too much work to join](/reference/shapes#built-shapes) is refused as well. The other limits bound the output's size, not drawing time: a pattern whose identical lattice cells each hold a large body is counted once per cell written, so it can stay within them and still take tens of seconds to draw. What bending does has [a limit of its own](/guide/perturbations#output).

- Coordinates are rounded to two decimal places, and right-angle rotations use exact values.
- Filled shapes, and grounds inside `subdivide`, carry a 0.5-unit outline in their own colour, which closes antialiasing seams between neighbouring cells.
- Within the outermost lattice, identical cells are written once and repeated with `<use>`. Lattice cells drawn wholly outside the region, or the clipped block of `subdivide` that holds the lattice, are omitted.
- Unless its `clip` is `false`, a block of `subdivide` is written with a clip only if something in it can reach past the block. It has none when it holds only `ground`s, shapes and lines whose box, with their stroke, lies within it, and further blocks.
