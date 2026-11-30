# Internals

Agreed and built 2026-11-29. A scratchpad sketch proved the grammar against the acceptance targets first; what changed while building is recorded at the end.

## What it is for

The library draws **one consistent style across many layouts**. A **design** is a style identity: colours plus patterns. A **layout** is one way of dividing a surface. Drawing the same design into any layout, at any size, gives output that is clearly the same thing.

The library defines no surfaces or region names of its own. Book spines, cover faces, banners, borders and dividers are all layouts a user writes or chooses.

## The model

- **Generator** (your look) = a palette + fonts + a chosen subset of motifs, window shapes, patterns and layouts + colour rules.
- **Design** = colour choices, a pattern for each **slot**, and a `variant` number. Every other number comes from the variant, so the design alone redraws any layout.
- **Slot** = a name the user picks, such as `primary` or `trim`. Layouts fill regions by slot, and the design says which pattern goes in each slot. The generator's roles are the union of the roles its layouts use.

```
palette ──┐                               ┌─ draw(design, 'spine',  60, 300)
motifs ───┤                               ├─ draw(design, 'banner', 1200, 300)
patterns ─┼─ createGenerator(...) ─ design ─┼─ draw(design, 'border', 400, 300)
layouts ──┤          │                    └─ … any layout the generator has
rules ────┘    compose(items) → designs
```

`draw` returns the SVG plus any **anchors** the layout names, such as the box text can go in.

## Shapes

Each shape is a closed path in the unit box `[-.5, .5]²`, made of lines and circular arcs only. Because of that, any rotation, mirror or uniform scale keeps it exact.

| shape | notes |
|---|---|
| `square` `circle` `triangle` `diamond` `hexagon` | |
| `half` | a half-square triangle |
| `quarter` | a quarter circle centred on a corner |
| `semi` | a semicircle on one edge |
| `chevron` `bar` | |
| `arc` | a Truchet tile: quarter rings in opposite corners, meeting each edge at its midpoint |
| `arch` | |

**User shapes** can be supplied as data: a closed path of lines and arcs in the unit box. There are also parametric shapes, starting with `star(n, k)` for star polygons and `polygon(n)`.

**Lines**: `line(points, { width })` is a band of fixed width along an open path. Its ends are cut square at cell edges, so lines placed on a lattice join up across cells (strapwork, Truchet bands). Lines that weave over and under each other are out of scope for now.

**Outlines**: any shape can be drawn as an outline instead of a fill (`strokeWidth: width`). Overlapping outlined circles give shippō, for example.

Shapes are used in two ways:
- **Inside patterns**, where the shape node takes `at`, `size`, `rotate`, `mirror`, `stretch` and `colour`. Each of these can be a varying value (see below).
- **As outlines of layout regions**: a cutout is shaped by a shape.

## Data format

Patterns, layouts and values are plain objects, so a config can be written as JSON. A pattern or layout node names its kind in `type` and holds its contents in `child`, `children` or (for `split`) `parts`: `{ type: 'repeat', lattice: 'hex', across: 3, child: { type: 'shape', kind: 'circle', colour: 'a' } }`. A value names its kind in `value`: `{ value: 'range', min: .2, max: .8 }`. The constructors (`repeat`, `shape`, `range` …) build these objects.

## Patterns

A pattern is a tree of plain objects, so it can be written as JSON for the CLI or with builder functions in JS. It has three kinds of node and one kind of value.

**Paint**
- `ground(colour)`: fill the cell.
- `shape(kind, opts)`: draw one shape in the cell.
- `layers(...)`: stack nodes in z-order.

**Repetition** is a **lattice** combined with a **symmetry**:
- the lattice says where the cells go;
- the symmetry says how one drawn piece becomes the whole cell.

```js
repeat({ lattice: 'hex', across: 3, symmetry: 'd6' }, wedge)
```

| lattice | cells | counts |
|---|---|---|
| `row` | along the long axis; `size` can vary per cell | `column` |
| `square` / `rect` | `across` columns over the short side | `column`, `row`, `checker` |
| `brick` | rows offset by half a cell | `column`, `row`, `checker` |
| `hex` | hexagonal cells | `column`, `row`, `checker` |
| `tri` | triangular cells, alternating point up and point down | `column`, `row`, `checker`, `orientation` |

| symmetry | what it does |
|---|---|
| `none` | the child fills the cell as it is |
| `cN` | rotate the child N times about the cell's centre (a triangle's centroid on `tri`) |
| `dN` | rotate N times and mirror. The child is drawn in one wedge (the fundamental region) and that wedge is reflected and rotated to fill the cell |

Copies made by a symmetry share the cell's random values, so a symmetric cell stays symmetric. Shapes and lines are placed relative to the symmetry centre.

A helper, `hankin(n, angle)`, gives the wedge line for Hankin's construction, which is how many Islamic patterns are drawn. Rotated and mirrored with `dn`, that one line makes the whole star.

`dN` on a `hex` or `square` lattice gives the classic Islamic star families. A user writes one wedge, and the lattice and symmetry make the rest. A full wallpaper group is just a lattice paired with a symmetry, so a pattern can name one directly as shorthand (`p6m` = `hex` + `d6`, `p4m` = `square` + `d4`).

Two other repetitions don't fit this model and stay as their own nodes:

| node | what it does | counts |
|---|---|---|
| `concentric({at, from, step \| ratio})` | nested copies, largest first | `copy` |
| `rays({at, count, colour})` | wedges from a point (`c`N symmetry around a point rather than a lattice) | |

Checker, dots, Truchet, scales and the radial ring are all `repeat` with particular settings.

**Placement**: lattices are centred, so opposite edges are cut alike. The outermost lattice runs at least one cell past every edge of the region, so shapes that overhang their cell show from beyond each edge as well; the region's clip trims them. Cells too far outside to show are skipped. A lattice nested inside another's cell just fills that cell.

**Draw order**: cells are drawn in lattice order: rows top to bottom, then left to right along each row. Overlap is therefore predictable; in seigaiha, for example, each row of waves sits over the row above.

**Recursion**:
- `subdivide({ ratio, axis, depth, stop }, child)` splits a cell in two and recurses into each half. By default the axis alternates between along and across. `stop` is a value, usually `chance(p)`, deciding whether a cell splits further, and `child` fills the cells that end up undivided. Mondrian-style blocks come from this.
- More generally, a named pattern can refer to itself with `ref(name)` inside any repetition, which gives Sierpiński-like patterns. `depth` is required; recursion stops there whatever `stop` says.

Substitution tilings whose cells aren't rectangles (Penrose) are out of scope for now.

**Frame transforms**: change the coordinates every child below them is drawn in.
- `turn(angle)`: rotate, growing the frame to cover the cell.
- `skew(angle)`: shear.

Stripes are a `row` inside a `turn` or a `skew`.

**Values**: any option takes a constant or one of these.

| value | gives | so it expresses |
|---|---|---|
| `cycle(…)` / `cycleBy('row' \| 'copy' \| 'checker', …)` | values in turn by a count | alternation and parity, e.g. a checkerboard |
| `step(from, increment, by)` | a linear change by a count | progression: sizes that grow, rotation that turns |
| `pick(…)` / `range(min, max)` / `chance(probability)` | a seeded random choice per cell | controlled randomness |
| `once(v, key?)` | the value decided once per pattern rather than per cell; a key shares it between nodes | |
| `param(name)` | a value supplied by the layout or design | |

**Orientation and units**: these are what keep a pattern consistent across layouts.
- **Along and across, not x and y.** `row` and `skew` run along the cell's long axis. A lattice's `across` counts cells over the short side.
- **Positions stay x/y.** `at` is still given in x and y, so motifs that should stay upright (a sunrise, waves) stay upright.
- **Lengths are fractions of the cell's short side.**
- **Strips tile patterns that don't repeat.** In a region more than three times longer than it is wide, a pattern that doesn't repeat by itself (`disc`, `target`, `split`) is tiled in square cells. Patterns that repeat (rows, lattices, stripes, subdivisions) just carry on.
- **Strips are one cell deep.** In a region more than five times longer than it is wide (a border, a divider), the outermost lattice puts one cell across the strip's thickness: the largest motif that fits whole, so the pattern reads as a motif rather than texture. Lines are never drawn thinner than 1 px.
- **Slots can be limited.** A generator can restrict a slot to some of its patterns (`slots: { trim: [...] }`), for instance to keep fine patterns out of a role that only appears in strips.

So one pattern fills a square, a tall panel, a wide band or a 16-unit border strip and stays recognisably the same. There are no separate strip versions of patterns; a test draws every built-in pattern as a square, a tall panel, a strip and a banner.

**Open patterns** have a motif that the generator's motifs fill. The design records the pattern with its shape filled in, for example `tiles(triangle)`. The same pattern therefore looks different in a generator whose shapes differ, which is where most of each generator's uniqueness comes from.

**Recipes** are named patterns. The library ships a starter set:
- `bands`, `disc`, `target`, `zigzag`, `checker`, `sunrise`, `stripes`, `quarters`, `dots` and `split`;
- `burst`, `truchet`, `herringbone`, `scales` and `progression`;
- the open patterns `tiles`, `scatter`, `brick`, `steps`, `mirrored`, `nested` and `ring`;
- geometric traditions: `star-and-cross`, `hankin-8`, `hankin-6`, `rosette-12`, `seigaiha`, `asanoha`, `shippo`, `mondrian` and `carpet`.

Users can add their own patterns as data, and their own shapes as path commands.

### Worked example: `target`

```js
concentric({ at: [once(pick(.5, range(0, 1))), once(range(.2, .8))], from: 'cover', step: range(.12, .24) },
  shape('circle', { colour: cycle('a', 'b', 'c', 'base') }))
```

## Layouts

A layout divides a surface into regions. Each region is filled by a pattern slot (`fill('primary')`) or a colour.

| node | what it does |
|---|---|
| `split(axis, [[size, child], …, ['*', child]], {rule, ruleColour})` | cut the surface; `rule` draws lines on the cuts |
| `fill(slot)` / `solid(colour)` / `over(...)` | fill a region with a slot's pattern or a colour, or stack layout nodes |
| `edge({side, size, colour})` | a stripe along one side |
| `cutout({shape \| windowSlot, at, size, stroke, strokeWidth}, child)` | a region outlined by a shape, filled by a slot's pattern (or, with no child, a colour). Content passed in for that role, such as an image, replaces the pattern |
| `panels({slots, count: {minWidth: n}, jitter, rule, ruleColour})` | a run of panels along the long axis; the count depends on length |
| `border({thickness, slot, join})` | strips round all four sides. They meet mitred at 45° by default, or butted, or at corner squares (a colour, or a cell of the strip's pattern). Each strip starts from a corner, so a larger border shows more of the same pattern |
| `anchor(name)` | an empty region that only reports its box |

Any layout node can carry `anchor: 'name'`; `draw` returns that region's box (a cutout reports its outline's box), e.g. where text can go.

A generator's layout can also be a set of named alternatives (`card: { tall: …, wide: … }`); the design records which it uses (`layouts: { card: 'wide' }`).

Layout settings take the same values as patterns: `range`, `pick`, `param` and so on. They draw from the design's variant, so a design always gets the same proportions in the same layout.

The cutout's shape is either fixed in the layout or a slot-like choice in the design (`windows: { window: 'arch' }`), so a design can carry its outline across every layout that has a cutout.

## Colour

Patterns never name colours. They use colour slots:
- `base`;
- the accents `a`, `b`, `c` …, whose count the generator sets (default 3);
- `contrast`: derived, the palette colour furthest from all the others;
- `ink`: rules and outlines;
- `null`: draw nothing.

The design maps these slots to palette names.

**Palette size**: a generator needs at least `accents + 3` colours: base, the accents, contrast, and one spare, so that neighbours can differ. With 3 accents that is 6. `createGenerator` refuses a smaller palette and says how many colours it needs.

Colour **rules** are generator config:

```js
rules: { rhythm: [0,1,0,0,1,0,1,0], maxLoudAccents: 2, minContrast: 1.5, neighboursShare: false }
```

`compose(items)` builds a sequence of designs. Each depends only on the items before it, pinned fields win, and a pinned design still counts as a neighbour.

## Saved design

```yaml
base: orange
accents: [violet, white, lemon]
patterns: { primary: disc, secondary: split, trim: tiles(quarter) }
windows: { window: circle }
variant: 993049
# layouts: { card: wide }   only for layouts with alternatives
```

## Generator config and API

```js
const gen = createGenerator({
  palette:    { colours, loud, ink },
  motifs:     ['triangle', 'chevron', 'square'],     // fill open patterns' motif
  windows:    ['diamond', 'arch'],                   // shapes a cutout may take (defaults to motifs)
  patterns:   { zigzag: true, tiles: true, mirrored: true, kites: … },   // built-ins by name, and the user's own as data
  slots:      { trim: ['zigzag', 'tiles'] },         // optional: limit a slot to some patterns
  userShapes: { kite: [['M', 0, -.5], …] },          // optional: the user's own shapes
  layouts:    { spine: mySpine, banner: myBanner, edge: border({ thickness: 18, slot: 'trim' }) },
  accents:    3,
  rules:      { … },
});
gen.compose(items) → designs
gen.draw(design, layoutName, w, h, { id, content, params, inner, preserveAspectRatio }) → { svg, anchors }
gen.vocabulary → { colours, patterns, motifs, windows, layouts, fonts, slots }
```

The side-projects site is one user of this library. Its spine, face, header, frame and rule become layouts defined in the site, with a thin adapter that keeps its current calls (`spine(design, w, h)` and so on). Its saved covers are migrated at switch-over. This repo keeps a copy of that generator as an example and test fixture, not as library definitions.

## Determinism and stability

- **Randomness is keyed by path, not by draw order.** Each value draws from `hash(variant/layout/region/node-path/cell-index/option)`. Adding a layer on top never shifts another node's numbers. A layer can also carry its own `key`, which keeps its numbers fixed when another layer is inserted before it.
- **Output coordinates are rounded to 2 dp.** Right-angle rotations come from a table rather than `Math.cos`. Together these keep tiny differences in floating point between engines out of the SVG.
- **Output size has a budget.** Identical lattice cells are written once and placed with `<use>`; cells drawn wholly outside the region are dropped; recursion stops at a pixel floor. Every built-in pattern at every test size stays within 100 KB, and a test holds it there.
- Ids are stable for each call, and the `id` option keeps two copies on a page apart.
- **Tests** run under Node, Bun and Deno (`npm run test:engines`), and in CI on Linux, macOS and Windows and in browsers. They pin an SVG hash for every built-in pattern and a snapshot of composed designs, so any change to drawing has to be deliberate (`npm run snapshot` refreshes after one).

## Acceptance targets

The grammar is judged by whether it can write these as named patterns:

| target | what it exercises |
|---|---|
| Islamic star patterns (8- and 12-fold) | `hex` and `square` lattices, `dN` symmetry, `star`, lines |
| Seigaiha (waves) | `brick` lattice, `concentric` semicircles, draw order |
| Asanoha (hemp leaf) | `tri` and `hex` lattices, lines |
| Shippō (seven treasures) | `square` lattice, outlined circles, a lens as a user shape |
| Mondrian blocks | `subdivide` |
| A Sierpiński-like pattern | `ref` recursion, `depth` |
| The starter patterns | everything already there |

## Decisions so far

- **Migration:** designs move to the new format. Pattern details may change.
- **User-written patterns and layouts:** accepted as data, alongside choosing from the built-in sets.
- **Field names:** `base` and `accents` stay.
- **Islamic geometry is a target:** hexagonal and triangular lattices, symmetry operators, user and parametric shapes, and lines. Weaving lines over and under each other is deferred.
- **Japanese patterns and recursion are targets.** Op art, scatter, tartan, guilloche and Penrose are not.
- **Palette:** a minimum size, enforced; no special handling for very small palettes.
- **Strip forms:** none. Patterns are written along/across, in units of the cell's short side, so they work in strips unchanged.

## Changes during the build

Found while reviewing rendered output, and settled in the grammar rather than in single patterns:

- **Cell reuse.** The outermost lattice writes each distinct cell once and places repeats with `<use>`; cells drawn wholly outside the region are dropped.
- **Placement.** Lattices are centred and the outermost one bleeds past every edge, so opposite edges are cut alike and overhanging shapes show from beyond each edge. Nested lattices just fill their cell.
- **Rigid shapes.** Stretching scales circles, stars, polygons and hexagons to fit rather than distorting them. Stars point up.
- **Seams.** Filled shapes get a 0.5-unit outline of their own colour, closing antialiasing seams between neighbouring cells.
- **Strips.** Patterns that don't repeat are tiled in square cells, each clipped to its square; lattices are one cell deep; lines are at least 1 px wide.
- **Borders** meet mitred at the corners by default.
- **Flush shapes.** `band` is a diagonal band cut flush with the cell's edges, so neighbouring cells join without notches (herringbone).
- **Small additions.** `param(name, otherwise)`; `slots` to limit a slot's patterns; layout alternatives; `windows`; `anchor` on any layout node; `rules` may be a value.
