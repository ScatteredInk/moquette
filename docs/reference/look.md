# What a look can contain

This page lists everything a look can contain, every kind of node and value, what an item carries, and what moquette can't do. Each entry links to the page that documents it. It is written to be read as plain text: its source is published beside this page, at [https://scatteredink.github.io/moquette/reference/look.md](https://scatteredink.github.io/moquette/reference/look.md) for the latest release and [https://scatteredink.github.io/moquette/next/reference/look.md](https://scatteredink.github.io/moquette/next/reference/look.md) for unreleased changes.

A look is plain data: the object given to `createGenerator`, and the config file the [CLI](../guide/cli.html) reads. The constructor functions (`shape()`, `split()`, `pick()` …) return the same objects written as JSON. A node's arguments are stored under their names, beside its options: `shape('circle', { colour: 'a' }, child)` is `{ "type": "shape", "kind": "circle", "colour": "a", "child": … }`. Where the JSON differs from that, the entry gives it.

## The look

Every key a look can have. Only `layouts` is required; any other key is refused. See [Concepts](../guide/concepts.html#generator) and [GeneratorConfig](api/interfaces/GeneratorConfig.html).

- `palette`: the colours designs are drawn in: `colours` (name → `#rrggbb`), `loud` (names of strong colours, used sparingly as bases), `ink` (the colour of rules and outlines, default `#000000`) and `fixed` (name → `#rrggbb`, colours every design shares, never chosen as a base or accent). It needs at least `accents` + 3 colours. Optional: a look without a palette gives geometry only. See [Palette](../guide/colour.html#palette) and [A look without a palette](../guide/concepts.html#a-look-without-a-palette).
- `layouts`: layout name → a layout node, or → `{ alternative: layout node }` for a choice the design records. See [Layouts](../guide/layouts.html) and [Alternatives](../guide/layouts.html#alternatives).
- `patterns`: the patterns designs may use: a list of built-in names, or `{ name: true | pattern node | { pattern, choice: false } }` to add patterns of your own. Default: every built-in pattern the look can draw. See [Adding your own](../guide/patterns.html#adding-your-own) and the [Pattern library](patterns.html).
- `motifs`: shape names that fill open patterns (patterns that draw the shape `'$motif'`). See [Patterns](../guide/concepts.html#patterns).
- `windows`: shape names a cutout may take from the design (default: `motifs`, without `bar`, `arc`, `band` and `lens`). See [Using a shape](shapes.html#using-a-shape).
- `fonts`: font name → a font loaded with `loadFont`; in a CLI config, a file path or `{ path, variation }`. See [Text](../guide/layouts.html#text).
- `slots`: pattern slot → the pattern names it may choose from, such as `{ trim: ['dots', 'zigzag'] }`. See [Slots](../guide/layouts.html#slots).
- `userShapes`: shape name → path commands, or a built shape `{ parts: [...] }`. See [Your own shapes](shapes.html#your-own-shapes).
- `accents`: accent colours per design, 0 to 26, in the colour slots `a` to `z` (default 3). See [Colour slots](../guide/colour.html#colour-slots).
- `rules`: colour rules: `rhythm`, `maxLoudAccents`, `minContrast`, `neighboursShare`. See [Rules](../guide/colour.html#rules).
- `spread`: `true` (default) gives each item the patterns, window shapes and alternatives used least by earlier items; `false` picks at random. See [Spread](../guide/designs.html#spread).
- `sizes`: layout name → `[width, height]`, the size `draw` uses when neither the item nor the call gives one. See [Size](../guide/drawing.html#size).
- `fixed`: layout name → a design that layout is drawn with on every item, such as the back of a card. See [Fixed designs](../guide/layouts.html#fixed-designs).
- `moquette`: the major.minor version of moquette the look's designs were approved under, such as `"0.4"`. See [The look's version](../guide/designs.html#the-look-s-version).

## Colour slots

Patterns and layouts never name colours or hex values; they name colour slots, which each design fills from the palette. See [Colour slots](../guide/colour.html#colour-slots).

- `base`: the design's base colour.
- `a`, `b`, `c` …: the design's accents, as many as `accents`.
- `contrast`: the palette colour furthest from the base and accents.
- `ink`: the palette's `ink`.
- a fixed colour, by its name in `palette.fixed`.
- `null`: draw nothing.

## Pattern nodes

A pattern is a tree of pattern nodes, `{ "type": …, … }`. Every pattern node takes `when` (draw it only when true) and `key` (keeps its random values when nodes are inserted before it). See [Patterns](../guide/patterns.html).

- `ground`: fills the cell with a colour slot. Made by `ground(colour)`. See [Paint nodes](../guide/patterns.html#paint-nodes).
- `shape`: one shape by name (`kind`), filled, or outlined with `stroke` and `strokeWidth`; with a child, the shape is a region the child fills. Made by `shape(kind, options, child)`. See [Paint nodes](../guide/patterns.html#paint-nodes).
- `line`: an open polyline through `points`, with `width`, `cap`, `dash` and `dashOffset`. Made by `line(points, options)`; `hankin(n, angle)` gives the points of Hankin's construction. See [Paint nodes](../guide/patterns.html#paint-nodes).
- `layers`: its children in order, later ones on top. Made by `layers(...children)`; in JSON, `{ "type": "layers", "children": [ … ] }`. See [Paint nodes](../guide/patterns.html#paint-nodes).
- `repeat`: cells on a `lattice` (`row`, `square`, `rect`, `brick`, `hex`, `tri`) with a `symmetry` (`none`, `cN`, `dN`) or a wallpaper `group` (`p4m`, `p4`, `p6m`, `p6`, `p3m1`, `p3`), the child drawn in each. Made by `repeat(options, child)`, and by `row(options, child)`, which is `{ "type": "repeat", "lattice": "row", …options, "child": … }`. See [Repetition](../guide/patterns.html#repetition-lattice-×-symmetry).
- `concentric`: nested copies of the child, largest first. Made by `concentric(options, child)`. See [Other repetition and frames](../guide/patterns.html#other-repetition-and-frames).
- `rays`: wedges from a point, each filled with a colour or holding the child. Made by `rays(options, child)`. See [Other repetition and frames](../guide/patterns.html#other-repetition-and-frames).
- `turn`: rotates the frame by an angle. Made by `turn(angle, child)`. See [Other repetition and frames](../guide/patterns.html#other-repetition-and-frames).
- `skew`: shears the frame along its longer side. Made by `skew(angle, child)`. See [Other repetition and frames](../guide/patterns.html#other-repetition-and-frames).
- `subdivide`: splits the cell in two, recursively, and fills the blocks left with the child. Made by `subdivide(options, child)`. See [Recursion](../guide/patterns.html#recursion).
- `ref`: draws another pattern by name, or the same one recursively up to `depth` times. Made by `ref(name, options)`. See [Recursion](../guide/patterns.html#recursion).

## Layout nodes

A layout is a tree of layout nodes, `{ "type": …, … }`. Every layout node takes `when` (draw it only when true) and `anchor` (report its box from `draw`). See [Layouts](../guide/layouts.html#nodes).

- `split`: cuts the region along `x` or `y` into parts, each a fraction, `'*'` (a share of the rest) or `'auto'` (the length its text needs); `rule` draws lines on the cuts. Made by `split(axis, parts, options)`. See [Nodes](../guide/layouts.html#nodes) and [A region sized by its text](../guide/layouts.html#a-region-sized-by-its-text).
- `fill`: fills the region with the design's pattern for a pattern slot. Made by `fill(slot, options)`. See [Nodes](../guide/layouts.html#nodes).
- `solid`: fills the region with a colour slot. Made by `solid(colour, options)`. See [Nodes](../guide/layouts.html#nodes).
- `over`: draws its children over the same region, in order. Made by `over(...children)`; in JSON, `{ "type": "over", "children": [ … ] }`. See [Nodes](../guide/layouts.html#nodes).
- `edge`: a stripe along one side of the region. Made by `edge(options)`. See [Nodes](../guide/layouts.html#nodes).
- `cutout`: a region outlined by a shape (`shape`, or the design's shape for `windowSlot`), showing the item's image named by `content`, else its child, else a colour; `duotone` recolours the image in two colour slots. Made by `cutout(options, child)`. See [Nodes](../guide/layouts.html#nodes) and [Cutout content](../guide/layouts.html#cutout-content).
- `panels`: a row of panels along the longer side, filled with pattern slots in turn. Made by `panels(options)`. See [Nodes](../guide/layouts.html#nodes).
- `border`: strips round the region filled with a pattern slot, joined at the corners by `join` or `corner`. Made by `border(options)`. See [Borders](../guide/layouts.html#borders).
- `anchor`: an empty region whose box `draw` reports. Made by `anchor(name)`; in JSON, `{ "type": "anchor", "anchor": name }`. See [Anchors](../guide/layouts.html#anchors).
- `text`: a field of the item's `text`, set in one of the look's fonts and drawn as outlines. Made by `text(options)`. See [Text](../guide/layouts.html#text).
- `box`: a child region at a position and size within this one. Made by `box(options, child)`. See [Nodes](../guide/layouts.html#nodes).

A layout can also be a set of named alternatives, one of which each design records ([Alternatives](../guide/layouts.html#alternatives)), and can be drawn with a fixed design on every item ([Fixed designs](../guide/layouts.html#fixed-designs)).

## What a region can hold

A region is the part of a drawing a node gives its child. See [Regions](../guide/patterns.html#regions).

- In a pattern, the child of `shape`, `repeat`, `concentric`, `rays`, `turn`, `skew` and `subdivide`, and each entry of `layers`, can be a pattern node, a layout node or a `lookup` whose entries are either. Layout nodes there draw the design's slots and see the pattern's counters; `text`, anchors, a cutout's `content` and `'auto'` split parts can't be drawn inside a pattern.
- In a layout, a `box`'s child, a `cutout`'s child, a `split` part's child and an entry of `over` can be a layout node or a `lookup` of layout nodes. See [Choosing by an item's params](../guide/layouts.html#choosing-by-an-item-s-params).
- A pattern and a layout can't themselves be a lookup.

## Values

Most options take a constant or a value node, `{ "value": …, … }`. Value nodes nest. See [Values](../guide/patterns.html#values).

- `cycle`: values in turn by a counter (`column`, `row`, `checker`, `copy`, `depth`, `orientation`). Made by `cycle(...values)`, counting by `column`, or `cycleBy(by, ...values)`; in JSON, `{ "value": "cycle", "by": "column", "values": [ … ] }`. See [Values](../guide/patterns.html#values).
- `pick`: a seeded random choice per cell. Made by `pick(...values)`; in JSON, `{ "value": "pick", "values": [ … ] }`. See [Values](../guide/patterns.html#values).
- `range`: a seeded random number in `[min, max)` per cell. Made by `range(min, max)`. See [Values](../guide/patterns.html#values).
- `chance`: `true` with a probability, per cell. Made by `chance(probability)`. See [Values](../guide/patterns.html#values).
- `step`: `from + increment ×` a counter. Made by `step(from, increment, by)`, where `by` defaults to `column`; in JSON, `by` is required. See [Values](../guide/patterns.html#values).
- `once`: decided once for the whole pattern; with a `key`, shared across a design's layouts and patterns. Made by `once(value, key)`; in JSON, `{ "value": "once", "of": value, "key": key }`. See [Values](../guide/patterns.html#values).
- `shared`: decided once per lattice cell, shared by the nodes with the same `key`. Made by `shared(value, key)`; in JSON, `{ "value": "shared", "of": value, "key": key }`. See [Values](../guide/patterns.html#values).
- `param`: a value from the item's `params`, or `otherwise`. Made by `param(name, otherwise)`. See [Values](../guide/patterns.html#values).
- `lookup`: the entry of a table chosen by one of the item's params, or `otherwise`; as a value, or in place of a child node. Made by `lookup(name, values, otherwise)`. See [Choosing by an item's params](../guide/layouts.html#choosing-by-an-item-s-params).

## Shapes

A shape is a closed outline in the unit box `[-.5, .5]²`, made of straight lines and circular arcs, used by name in a pattern's `shape`, a cutout's `shape`, `motifs` and `windows`. See the [Shape library](shapes.html).

- Built-in shapes: listed in the [Shape library](shapes.html#built-in-shapes), and in `SHAPES`.
- Parametric shapes: `star(n,k)` and `polygon(n)`, by name; the functions `star(n, k)` and `polygon(n)` return their path commands. See [Parametric shapes](shapes.html#parametric-shapes).
- Your own shapes, in `userShapes`: path commands `['M', x, y]`, `['L', x, y]`, `['A', r, large, sweep, x, y]` and `['Z']`. See [Your own shapes](shapes.html#your-own-shapes).
- Built shapes, in `userShapes`: `{ parts: [...] }`, other shapes placed in the box and joined or cut in turn; a part's options can vary by design. See [Built shapes](shapes.html#built-shapes).

## Built-in patterns

`PATTERNS` holds the built-in patterns by name, as pattern nodes. A look names them in `patterns`; each is shown with its source in the [Pattern library](patterns.html).

## An item

An item is one thing in a series; a collection is a list of items in the series' order. Only `id` is required; any other key is refused. See [Items](../guide/concepts.html#items) and [Collections and changes](../guide/collections.html).

- `id`: the item's identity, unique in the collection; a draft's design is composed from it. See [Composing](../guide/concepts.html#composing).
- `text`: field → string, set by the layout's `text` nodes. See [Text](../guide/layouts.html#text).
- `content`: image name → a path beside the collection, a URL, or `{ src, show }` naming the part of the image to show; shown in the cutouts whose `content` names it. See [Image paths](../guide/drawing.html#image-paths) and [The part of an image](../guide/drawing.html#the-part-of-an-image).
- `params`: name → value, read by `param` and `lookup`. See [Choosing by an item's params](../guide/layouts.html#choosing-by-an-item-s-params).
- `sizes`: layout name → `[width, height]`, in place of the look's `sizes`. See [Size](../guide/drawing.html#size).
- `data`: the application's own; kept and never read. See [Items](../guide/concepts.html#items).
- `design`: the item's design; an item without one is a draft. See [Designs](../guide/concepts.html#designs).

A design holds `base`, `accents`, `contrast`, `patterns` (pattern slot → pattern name), `windows` (window slot → shape name), `layouts` (layout → alternative) and `seed`. See [Designs and determinism](../guide/designs.html#format).

## Calls

Besides the constructors above, the package exports these. See the [API reference](api/index.html).

- `createGenerator(look, options)`: makes a generator from a look; the generator composes, checks, offers options for and draws designs. See [Generator](../guide/concepts.html#generator).
- `loadFont(bytes, options)`: reads a font for the look's `fonts`. See [Text](../guide/layouts.html#text).
- `toPng(svg, options)`: draws an SVG as a PNG. See [PNG](../guide/drawing.html#png).
- `checkCollection(collection)`, `parseCollection(json)` and `formatCollection(collection)`: check, read and write a collection. See [The collection format](../guide/collections.html#the-collection-format).
- `version`: the package's version. See [version](api/variables/version.html).

`moquette/unstable` exports lower-level functions that may change in any 0.x release.

## What moquette can't do

A look can't ask for these; don't offer them.

- Gradients: every area is filled with one flat colour.
- Opacity or transparency: no node has an opacity, and palette colours are `#rrggbb` only, without alpha. Shapes cover what is beneath them.
- Blend modes, shadows and blur. The only filter is a cutout's `duotone`, on images.
- Colours outside the palette: nodes name colour slots, not hex values or CSS colour names, and an item can't give a colour of its own.
- A look of an item's own: an item gives its text, images, params, sizes and design, never its own layout, pattern or palette. It varies the look only through the params the look reads with `param` and `lookup`.
- Bézier or elliptical curves: shapes are made of straight lines and circular arcs (`M`, `L`, `A`, `Z`), and `line` draws straight segments.
- Strokes that vary in width along their length, dashed outlines of shapes (only `line` takes `dash`), and joins other than mitred.
- Images anywhere but in a cutout: an image can't be drawn by a pattern or by `fill`, and a cutout inside a pattern can't show one. An image beside the collection must be PNG, JPEG or GIF, so not SVG or WebP; an image with a `show` must not be a JPEG whose EXIF orientation is other than 1.
- SVG of your own: a look is made of nodes, and can't hold SVG markup or path data.
- Text at any angle but 0, 90 and 270 degrees, text along a path, text inside a pattern, or mixed fonts, sizes or colours within one text node. Complex scripts and right-to-left text aren't supported.
- Fonts by name: text is set only in fonts loaded into the look's `fonts` and drawn as outlines; system fonts and web fonts aren't used. A text node has no weight, style or underline: bold or italic is another font file.
- Outlined text: `text` has no stroke.
- Line breaks of your own: newlines and other whitespace count as spaces, and lines break only where the text wraps. A text field holds at most 2000 characters.
- Animation, interaction, or output other than SVG and PNG.

## For people building agent tools

- The look and the collection are the only state an agent needs: designs are stored on the items, and drawing an item with the same look, layout and size always gives the same SVG.
- The agent needs to know when the state it is shown was taken, so it can tell whether the look or the collection has changed since.
- A tool's result should say what changed, before and after, such as the designs or drawings `changes` lists, rather than only that the call succeeded.
