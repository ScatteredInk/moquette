# Looks

A look is what every item in a series shares: the object given to `createGenerator`, and the config file the [CLI](../guide/cli.html) reads. Nodes are given in their JSON form; the constructor functions, linked from each node, return the same objects. A type that ends "or a value" also takes a value node. American spellings are accepted: `color` for `colour`, `ruleColor` for `ruleColour`, `'center'` for `'centre'` and `'miter'` for `'mitre'`.

## The look

A look: the argument to `createGenerator`.

| key | type | default | what it does |
|---|---|---|---|
| `palette` | [palette](#palette) |  | the colours designs are drawn in; without one, a look is laid out but not drawn. Explained in [Palette](../guide/colour.html#palette) and [A look without a palette](../guide/concepts.html#a-look-without-a-palette). |
| `layouts` | object | required | the layouts: each key a layout's name, each value a layout node, or an object of alternatives, such as `{ "left": …, "right": … }`, one of which each design records. Explained in [Layouts](../guide/layouts.html). |
| `patterns` | list of string or object |  | the patterns designs may use: a list of built-in names, such as `["dots", "zigzag"]`, or an object, each key a pattern's name, each value `true` (the built-in pattern), a pattern node or `{ pattern, choice }` (default: every built-in pattern this generator can draw, leaving out open ones when there are no motifs and ones that use colour slots the look lacks). Explained in [Adding your own](../guide/patterns.html#adding-your-own). |
| `motifs` | list of string |  | shapes that fill open patterns' motif. Explained in [Patterns](../guide/concepts.html#patterns). |
| `windows` | list of string |  | shapes a cutout may take from the design (default: `motifs`, without bar, arc, band and lens). Explained in [Using a shape](shapes.html#using-a-shape). |
| `fonts` | object |  | the fonts `text` nodes set text in: each key a font's name, each value a font from loadFont. Explained in [Text](../guide/layouts.html#text). |
| `slots` | object |  | the patterns a slot may choose from: each key a pattern slot, each value a list of patterns, such as `{ "trim": ["dots", "zigzag"] }`. Explained in [Slots](../guide/layouts.html#slots). |
| `perturbations` | object |  | the look's own perturbations, which `perturb` applies as it does the library's: each key a perturbation's name, each value `{ settings, moves }`. Explained in [Writing your own](../guide/perturbations.html#writing-your-own). |
| `userShapes` | [object](#usershapes) |  | the look's own shapes. Explained in [Your own shapes](shapes.html#your-own-shapes). |
| `roles` | object |  | the colour slots, chosen in the order written: each key a slot's name, each value a hex colour, the same in every design, or how each design's is chosen, such as `{ "from": ["cream", "sand"], "against": { "ink": 5 } }` (default: `base`, `a`, `b`, `c`, `contrast` and `ink`, black, the middle four at least 1.5 against `base`). Explained in [Roles](../guide/colour.html#roles). |
| `spread` | `true` or `false` | `true` | spreads choices evenly over the series. Explained in [Spread](../guide/designs.html#spread). |
| `sizes` | object |  | the size each layout is drawn at, unless the item or the call gives one: each key a layout's name, each value its `[width, height]`. Explained in [Size](../guide/drawing.html#size). |
| `fixed` | object |  | the designs layouts are drawn with on every item: each key a layout's name, each value a design; items' designs don't choose the slots only such layouts reach, or their alternatives. In a look with variants, a value is `{ variant, design }`, or a design for `defaultVariant`. Explained in [Fixed designs](../guide/layouts.html#fixed-designs). |
| `choices` | object |  | choices with names, one value of each for every design: each key a choice's name, each value the list of its values, such as `{ "treatment": ["black", "duo"] }`, read with byChoice. Explained in [Named choices](../guide/choices.html). |
| `variants` | object |  | kinds of item with settings of their own: each key a variant's name, each value the settings it has in place of the look's; an item names its own as `variant`. Explained in [Variants](../guide/variants.html). |
| `defaultVariant` | string |  | the variant of an item that names none; without it, such an item is refused. Explained in [Variants](../guide/variants.html#the-item-s-variant). |
| `moquette` | string |  | the major.minor version of moquette the look's designs were approved under, such as "0.6". Explained in [The look's version](../guide/designs.html#the-look-s-version). |

### `palette`

The colours designs are drawn in.

| key | type | default | what it does |
|---|---|---|---|
| `colours` | object | required | the colours: each key a colour's name, each value its hex, such as `{ "cream": "#f4f1ea" }` |

### `roles`

A colour role: a hex colour, the same in every design, or a role whose colour is chosen for each design. Explained in [Roles](../guide/colour.html#roles).

| key | type | default | what it does |
|---|---|---|---|
| `from` | list of string or list of list of string |  | the palette colours it may take, by name (default: every colour of the palette, in a variant of the variant's); with `rhythm`, several such lists |
| `against` | object |  | the least WCAG contrast its colour has with other roles' colours: each key a role that is a hex colour or is listed earlier, each value a ratio from 1 to 21, such as `{ "base": 1.5 }` |
| `rhythm` | list of number |  | which list of `from` it takes a colour from, counted from 0, cycled through the series in order |

### `variants`

One variant of a look: settings of its own, in place of the look's. What it leaves out is the look's, and so is everything else. Explained in [Variants](../guide/variants.html).

| key | type | default | what it does |
|---|---|---|---|
| `roles` | object |  | colour roles, laid over the look's: each replaces the look's role of that name, null takes the role away, and a new name is added after the others |
| `patterns` | list of string |  | the patterns its designs choose from, a list of names from the look's |
| `slots` | object |  | the patterns a slot may choose from, laid over the look's slot by slot; a list of the look's loses the patterns the variant leaves out |
| `palette` | object, below |  | its colours |

`palette`: the colours of a Variant, chosen from the look's palette.

| key | type | default | what it does |
|---|---|---|---|
| `colours` | list of string |  | the colours its designs use, a list of names from the look's (`colors` is accepted) |

### `perturbations`

A perturbation: its settings and its moves, as the library's are written in PERTURBATIONS and a look's own in `perturbations`. In `moves`, a string is the name of a setting. Explained in [Writing your own](../guide/perturbations.html#writing-your-own).

| key | type | default | what it does |
|---|---|---|---|
| `settings` | object |  | each setting's name and default; `null` for one that must be given, as an image's name always is. One that a hole's `shape` takes is a shape's name, and one that its `holds` takes is `false` |
| `moves` | list of move | required | one move or more, made in the order written |

A move is `{ move: kind, … }`:

| move | options | what it does |
|---|---|---|
| [`push`](api/functions/push.html) | `along`: number; `by`: number or relief | slides the drawing in the direction `along` by the length `by` |
| [`swell`](api/functions/swell.html) | `at`: place; `by`: number or relief | slides the drawing away from `at` by the length `by`, or towards it below 0 |
| [`twist`](api/functions/twist.html) | `at`: place; `by`: number or relief | turns the drawing round `at` by `by` degrees, clockwise |
| [`flow`](api/functions/flow.html) | `by`: relief; `steps`: whole number from 1 to 64, optional | carries the drawing along the level lines of the relief `by`, farther where it is steeper, in `steps` steps (8 if left out) |
| [`hole`](api/functions/hole.html) | `at`: place; `shape`: a setting that gives a shape's name; `size`: number above 0; `rotate`: number, optional; `by`: number from 0 to 1; `reach`: number from 0.05 to 2, optional; `holds`: a setting that gives a pattern node, or `false`, optional | pushes the drawing out from under the outline of `shape`, by as much of it as `by` says and as far as `reach` past it, cuts the outline out, and draws there what `holds` is, clipped to it |
| [`wrap`](api/functions/wrap.html) | `at`: place, optional; `round`: number above 0, at most 64, optional; `inner`: number, 0.001 or more, optional; `from`: number, optional | rolls a strip of the drawing round `at`, in which the moves before it are made, as the library's `wrap` does; an option left out is as there |
| [`thicken`](api/functions/thicken.html) | `by`: number or relief; `to`: number or relief; `lightest`: number from 0 to 1; `darkest`: number from 0 to 1 | makes each piece of the drawing thicker or thinner about its own middle, until ink covers from `lightest` of the paper, where `to` is 0, to `darkest`, where it is 1 |
| [`slip`](api/functions/slip.html) | `along`: number; `at`: place; `spacing`: number above 0; `by`: number for each strip | cuts the drawing into strips along `along`, `spacing` wide, two of them meeting on the line through `at`, and slides each along itself by the length `by` |
| [`spin`](api/functions/spin.html) | `at`: place; `spacing`: number above 0; `by`: number for each ring | cuts the drawing into rings round `at`, `spacing` wide, and turns each round `at` by `by` degrees, clockwise |
| [`reflect`](api/functions/reflect.html) | `at`: place; `along`: number; `mirrors`: whole number from 1 to 24; `turn`: number, optional | turns the drawing round `at` by `turn` degrees (0 if left out), and mirrors it in `mirrors` lines through `at`, evenly spread, the first along `along`: the wedge on the right hand of that one is shown in every wedge |
| [`use`](api/functions/use.html) | `name`: a perturbation's name; `settings`: object | makes the moves of another perturbation, `name`, with the `settings` that differ from its defaults |
| [`each`](api/functions/each.html) | `lattice`: `'square'`, `'rect'`, `'brick'` or `'hex'`, optional; `across`: number above 0, optional; `cell`: number above 0, optional; `aspect`: number above 0, optional; `offset`: number, optional; `bleed`: whole number, 0 or more, optional; `moves`: list of moves | makes its `moves` once for every cell of a lattice, whose region is then the cell; its other options are a `repeat`'s |

A relief is `{ relief: kind, … }`, a number worked out at each point of the drawing:

| relief | options | what it is |
|---|---|---|
| [`beside`](api/functions/beside.html) | `along`: number; `at`: place; `whole`: `true` or `false`, optional | how far the point is from the line through `at` that runs `along`: above 0 on the right hand, facing along it; with `whole`, as a fraction of the region's whole length across the line, not of its shorter side |
| [`distance`](api/functions/distance.html) | `at`: place; `radius`: number, 0 or more, optional | how far the point is from `at` or, with `radius`, from the circle round it, below 0 inside |
| [`bump`](api/functions/bump.html) | `of`: number or relief; `reach`: number above 0 | 1 where `of` is 0, a half where it is `reach`, and never quite 0 |
| [`dome`](api/functions/dome.html) | `of`: number or relief; `reach`: number above 0 | 1 where `of` is 0, and 0 from `reach` outward |
| [`teeth`](api/functions/teeth.html) | `of`: number or relief; `spacing`: number above 0; `reach`: number above 0; `alternate`: `true` or `false`, optional | a tooth, 1 high, at every `spacing` of `of`, a quarter as high at `reach` from it; with `alternate`, every other one is below 0 |
| [`wave`](api/functions/wave.html) | `of`: number or relief; `length`: number above 0 | 0, 1, 0 and −1 over each `length` of `of` |
| [`ramp`](api/functions/ramp.html) | `of`: number or relief; `from`: number; `to`: number | 0 where `of` is up to `from`, 1 once it is `to`, and smooth between; `from` may be above `to`, and then it falls |
| [`darkness`](api/functions/darkness.html) | `image`: an image's name; `blur`: number from 0 to .25, optional; `levels`: number, 0 or more and less than .5, or `[white, black]`, optional; `contrast`: number, optional; `invert`: `true` or `false`, optional; `steepest`: number above 0, optional; `optional`: `true` or `false`, optional | how dark the item's image `image` is, 0 at white and 1 at black, laid over the region; it needs the image's `darkness` |
| [`add`](api/functions/add.html) | `of`: list of two or more numbers and reliefs | the sum of the list `of` |
| [`subtract`](api/functions/subtract.html) | `of`: list of two or more numbers and reliefs | the first of the list `of`, less each of the others |
| [`multiply`](api/functions/multiply.html) | `of`: list of two or more numbers and reliefs | the product of the list `of` |
| [`divide`](api/functions/divide.html) | `of`: list of two or more numbers and reliefs | the first of the list `of`, divided by each of the others |
| [`largest`](api/functions/largest.html) | `of`: list of two or more numbers and reliefs | the largest of the list `of` |
| [`smallest`](api/functions/smallest.html) | `of`: list of two or more numbers and reliefs | the smallest of the list `of` |

### `userShapes`

A look's own shapes, an object: each key a shape's name, used wherever a shape is named (a `shape` node's `kind`, a cutout's `shape`, `motifs`, `windows`), each value the shape, such as `{ "kite": [['M', 0, -.5], ['L', .35, 0], ['L', 0, .5], ['L', -.35, 0], ['Z']] }`. A shape is either path commands or built from other shapes. Explained in [Your own shapes](shapes.html#your-own-shapes).

#### Path commands

A shape as path commands in a box from -.5 to .5 on each axis, x to the right and y down; the first command is `M`.

| command | draws |
|---|---|
| `['M', x, y]` | starts an outline at (x, y) |
| `['L', x, y]` | a straight line to (x, y) |
| `['A', r, large, sweep, x, y]` | a circular arc of radius r to (x, y): `large` 1 takes the longer of the two arcs, 0 the shorter; `sweep` 1 runs clockwise, 0 anticlockwise |
| `['C', x1, y1, x2, y2, x, y]` | a cubic curve to (x, y), pulled towards (x1, y1), then (x2, y2) |
| `['Q', x1, y1, x, y]` | a quadratic curve to (x, y), pulled towards (x1, y1) |
| `['Z']` | closes the outline |

#### Built from other shapes

A shape built from other shapes, `{ parts: [ … ] }`: each part is placed in the box, and joined to the shape so far or cut from it, in order. Explained in [Built shapes](shapes.html#built-shapes).

| option | type | default | what it does |
|---|---|---|---|
| `shape` | string, or a value | required | a shape's name |
| `at` | point `[x, y]`, or a value | `[.5, .5]` | the part's centre, as fractions of the box from its top-left corner |
| `size` | number or `[w, h]`, or a value | `1` | a fraction of the box, or [w, h] |
| `rotate` | number, or a value | `0` | degrees about the part's centre |
| `mirror` | `'x'`, `'y'` or `false`, or a value | `false` | flips the part across its centre |
| `cut` | `true` or `false`, or a value | `false` | true cuts the part from the area; false joins it |
| `when` | `true` or `false`, or a value |  | false leaves the part out |
| `copies` | number, or a value |  | how many times the part is drawn, from 1 to 360, each copy turned a further 1/copies of a turn about the box's centre |
| `own` | `true` or `false` | `false` | true draws the random values of the built shape it names for this part alone |
| `key` | string |  | names the part for its random values |

## Colour slots

A colour slot, one of the look's roles (without `roles`: base, a, b, c, contrast and ink), or null: in a pattern's paint (ground, shape, line, rays), to draw nothing; for a rule's colour, ink; for a layout node's other colours, the option's default. Explained in [Colour slots](../guide/colour.html#roles).

## Pattern nodes

A pattern node is an object whose `type` names its kind, such as `{ "type": "shape", … }`. Explained in [Patterns](../guide/patterns.html). Every pattern node also takes:

| option | type | default | what it does |
|---|---|---|---|
| `when` | `true` or `false`, or a value |  | false leaves the node out |
| `opacity` | number, or a value | `1` | from 0 to 1: fades the node, drawn whole, as one piece |
| `key` | string |  | names the node for its random values |

### `ground`

A pattern node that fills the cell with a colour slot. In code: [`ground()`](api/functions/ground.html). Explained in [Paint nodes](../guide/patterns.html#paint-nodes).

| option | type | default | what it does |
|---|---|---|---|
| `colour` | colour slot, or a value |  | the colour slot |

### `shape`

A pattern node that draws one shape, filled, outlined, or filled by its child. In code: [`shape()`](api/functions/shape.html). Explained in [Paint nodes](../guide/patterns.html#paint-nodes) and [Regions](../guide/patterns.html#regions).

| option | type | default | what it does |
|---|---|---|---|
| `kind` | string, or a value | required | the shape's name |
| `colour` | colour slot, or a value |  | the fill's colour slot |
| `at` | point `[x, y]` |  | the shape's centre, as fractions of the cell (default: the cell's centre) |
| `size` | number, or a value | `1` | a fraction of the cell's shorter side |
| `stretch` | `true` or `false` | `false` | scales the shape to the cell's width and height, not its shorter side |
| `rotate` | number, or a value | `0` | degrees |
| `mirror` | `'x'` or `'y'`, or a value |  | flip across the x or y axis |
| `stroke` | colour slot, or a value |  | the outline's colour slot (default: the shape's `colour`) |
| `strokeWidth` | number, or a value |  | draws the shape as an outline of this width, a fraction of the cell's shorter side |
| `child` | pattern node, layout node, lookup, byVariant, byChoice or byContrast |  | fills the shape in place of `colour` |

### `line`

A pattern node that draws a band of fixed width along an open path. In code: [`line()`](api/functions/line.html). Explained in [Paint nodes](../guide/patterns.html#paint-nodes).

| option | type | default | what it does |
|---|---|---|---|
| `points` | list of `[number, number]` | required | at least two points, relative to the cell's centre |
| `colour` | colour slot, or a value |  | the colour slot |
| `width` | number, or a value | `.06` | a fraction of the cell's shorter side |
| `cap` | `'butt'`, `'round'` or `'square'` | `'butt'` | the ends' shape |
| `dash` | list of number, `0`, `false` or `null`, or a value | `false` | the dashes, `[on, off, …]` |
| `dashOffset` | number, or a value | `0` | shifts the dashes along the line |
| `at` | point `[x, y]` |  | where the points' origin is, as fractions of the cell (default: the cell's centre) |
| `size` | number, or a value | `1` | scales the points |
| `rotate` | number, or a value | `0` | degrees |
| `mirror` | `'x'` or `'y'`, or a value |  | flip across the x or y axis |

### `layers`

A pattern node that draws its children in order, later ones on top. In code: [`layers()`](api/functions/layers.html). Explained in [Paint nodes](../guide/patterns.html#paint-nodes) and [Regions](../guide/patterns.html#regions).

| option | type | default | what it does |
|---|---|---|---|
| `children` | list of pattern node, layout node, lookup, byVariant, byChoice or byContrast | required | the nodes, each drawn in the whole cell |

### `repeat`

A pattern node that repeats its child in the cells of a lattice. In code: [`repeat()`](api/functions/repeat.html) or [`row()`](api/functions/row.html). Explained in [Repetition](../guide/patterns.html#repetition-lattice-×-symmetry) and [Regions](../guide/patterns.html#regions).

| option | type | default | what it does |
|---|---|---|---|
| `lattice` | `'row'`, `'square'`, `'rect'`, `'brick'`, `'hex'` or `'tri'`, or a value | `'square'` | the cells' arrangement |
| `across` | number, or a value | `2` | cells across the shorter side |
| `cell` | number, or a value |  | a cell's width in page pixels, in place of `across` |
| `aspect` | number, or a value | `1` | a rect cell's height as a multiple of its width |
| `offset` | number, or a value | `0` | each row's shift, as a fraction of a cell |
| `bleed` | number | `0` | rows drawn beyond the region above and below |
| `symmetry` | string, or a value | `'none'` | the copies of the child in each cell: `'none'`, `'cN'` or `'dN'` |
| `group` | `'p4m'`, `'p4'`, `'p6m'`, `'p6'`, `'p3m1'` or `'p3'` |  | a wallpaper group, in place of `lattice` and `symmetry` |
| `clip` | `true` or `false` | `false` | clips each cell's drawing to the cell |
| `size` | number, or a value | `1` | a row cell's length, a fraction of the shorter side |
| `of` | `'along'` |  | measures a row cell's `size` along the longer side |
| `overlap` | `true` or `false` | `false` | overlaps row cells, so no seam shows |
| `child` | pattern node, layout node, lookup, byVariant, byChoice or byContrast | required | drawn in each cell |

### `concentric`

A pattern node that draws nested copies of its child, largest first. In code: [`concentric()`](api/functions/concentric.html). Explained in [Other repetition and frames](../guide/patterns.html#other-repetition-and-frames) and [Regions](../guide/patterns.html#regions).

| option | type | default | what it does |
|---|---|---|---|
| `at` | point `[x, y]` |  | the copies' centre, as fractions of the cell (default: the cell's centre) |
| `from` | `Value<number> \| 'cover'` | required | the largest copy's radius, a fraction of the cell's shorter side, or `'cover'` to reach the farthest corner |
| `step` | number, or a value |  | each copy's radius is the last's less this, a fraction of the shorter side |
| `ratio` | number, or a value |  | each copy's radius is the last's times this, in place of `step` |
| `count` | number, or a value | `200` | the most copies |
| `child` | pattern node, layout node, lookup, byVariant, byChoice or byContrast | required | drawn in each copy |

### `rays`

A pattern node that draws wedges from a point, each filled with a colour or holding its child. In code: [`rays()`](api/functions/rays.html). Explained in [Other repetition and frames](../guide/patterns.html#other-repetition-and-frames) and [Regions](../guide/patterns.html#regions).

| option | type | default | what it does |
|---|---|---|---|
| `at` | point `[x, y]` | `[.5, .5]` | the point, as fractions of the cell |
| `count` | number, or a value | required | the number of wedges |
| `from` | number, or a value | `0` | the first wedge's starting angle, in degrees |
| `colour` | colour slot, or a value |  | each wedge's colour slot |
| `child` | pattern node, layout node, lookup, byVariant, byChoice or byContrast |  | fills each wedge in place of `colour` |

### `turn`

A pattern node that rotates the frame, growing it to cover the cell. In code: [`turn()`](api/functions/turn.html). Explained in [Other repetition and frames](../guide/patterns.html#other-repetition-and-frames) and [Regions](../guide/patterns.html#regions).

| option | type | default | what it does |
|---|---|---|---|
| `angle` | number, or a value | required | degrees |
| `child` | pattern node, layout node, lookup, byVariant, byChoice or byContrast | required | drawn in the turned frame |

### `skew`

A pattern node that shears the frame along the longer side, growing it to cover the cell. In code: [`skew()`](api/functions/skew.html). Explained in [Other repetition and frames](../guide/patterns.html#other-repetition-and-frames) and [Regions](../guide/patterns.html#regions).

| option | type | default | what it does |
|---|---|---|---|
| `angle` | number, or a value | required | degrees |
| `child` | pattern node, layout node, lookup, byVariant, byChoice or byContrast | required | drawn in the sheared frame |

### `subdivide`

A pattern node that splits the cell in two, recursively, and draws its child in each block. In code: [`subdivide()`](api/functions/subdivide.html). Explained in [Recursion](../guide/patterns.html#recursion) and [Regions](../guide/patterns.html#regions).

| option | type | default | what it does |
|---|---|---|---|
| `ratio` | number, or a value | `.5` | where a block is split, as a fraction of its longer side |
| `depth` | number | required | the most levels of splitting |
| `min` | number | `1` | the levels split before `stop` is read |
| `stop` | `true` or `false`, or a value | `false` | true stops splitting a block, from level `min` |
| `rule` | number | `0` | the width of a line on each cut, a fraction of the cell's shorter side |
| `ruleColour` | colour slot | `'ink'` | the lines' colour slot |
| `clip` | `true` or `false` | `true` | clips what is drawn in each block to the block |
| `child` | pattern node, layout node, lookup, byVariant, byChoice or byContrast | required | drawn in each block |

### `ref`

A pattern node that draws another pattern of the look by name, or the same one recursively. In code: [`ref()`](api/functions/ref.html). Explained in [Recursion](../guide/patterns.html#recursion).

| option | type | default | what it does |
|---|---|---|---|
| `name` | string, or a value | required | a pattern's name, or a value that gives one |
| `depth` | number | required | how many times it may draw the same pattern inside itself |
| `else` | pattern node |  | drawn in its place where it stops |

### `perturb`

A pattern node that bends what its child draws by a perturbation, one of the library or of the look, clipped to the cell. Nested, the inner is made first. Its strength at 0 draws the child as it is without the node; a wrap has none. It takes no `key`: give it to the child. In code: [`perturb()`](api/functions/perturb.html). Explained in [Perturbations](../guide/perturbations.html) and [Regions](../guide/patterns.html#regions).

| option | type | default | what it does |
|---|---|---|---|
| `name` | string | required | the perturbation's name: one of the library, below, or of the look's `perturbations` |
| `settings` | object |  | the settings that differ from its defaults |
| `child` | pattern node, layout node, lookup, byVariant, byChoice or byContrast | required | what is bent |

The library, each perturbation with its settings and their defaults. A `strength` can also [differ from point to point](../guide/perturbations.html#a-strength-that-varies); every other setting is one for the whole region.

| name | does | settings and defaults | strength is |
|---|---|---|---|
| `tine` | drags the drawing along one line, less the farther from it | `along` `90`, `at` `[.5, .5]`, `strength` `.2`, `reach` `.06` | how far the line itself is dragged, of the shorter side |
| `comb` | a row of tines; with `alternate`, every other one goes the other way | `along` `90`, `at` `[.5, .5]`, `spacing` `.25`, `strength` `.14`, `reach` `.06`, `alternate` `false` | as `tine`'s, for each |
| `wave` | slides the drawing from side to side | `along` `0`, `at` `[.5, .5]`, `strength` `.04`, `length` `.3` | the wave's height, of the shorter side |
| `stir` | turns the drawing about a circle | `at` `[.5, .5]`, `radius` `.26`, `strength` `130`, `reach` `.11` | degrees turned on the circle |
| `fisheye` | swells the middle of a disc and squeezes its rim | `at` `[.5, .5]`, `radius` `.46`, `strength` `.8` | how much larger the very middle is: `.8` is 1.8 times |
| `tilt` | tips the page away at the top | `at` `[.5, .5]`, `strength` `.6` | how fast size changes up the page, counted in the region's height |
| `curls` | a `stir` at every cell of a square lattice, turning by turns one way and the other | `across` `3`, `radius` `.2`, `strength` `250`, `reach` `.11` | as `stir`'s, for each |
| `drift` | carries the drawing along slow currents, different for each seed | `strength` `.08` | about how far the farthest point goes, of the shorter side |
| `drop` | opens a hole: the drawing parts round the outline of `shape`, which is cut out of it, and shows in it the pattern node `holds`, or with `false` what lies under the pattern | `at` `[.5, .5]`, `shape` `'circle'`, `size` `.3`, `rotate` `0`, `strength` `.5`, `reach` `.4`, `holds` `false` | how much of what lies under the outline is pushed out, from 0 to 1; the rest isn't drawn |
| `sprinkle` | a `drop` at every cell of a hexagonal lattice; `size` and `reach` are of a cell | `across` `4`, `shape` `'circle'`, `size` `.4`, `rotate` `0`, `strength` `.5`, `reach` `.4`, `holds` `false` | as `drop`'s, for each |
| `wrap` | rolls a strip of the drawing, `round` shorter sides long, round `at`, from a circle of radius `inner` outward; its ends meet at the angle `from` | `at` `[.5, .5]`, `round` `4`, `inner` `.05`, `from` `0` | none: a table turns it off |
| `engrave` | prints an image of the item: each stripe, dot or line is thicker where the image is dark and thinner where it is light | `image` `null`, `strength` `1`, `lightest` `.06`, `darkest` `.94`, `invert` `false`, `blur` `0`, `levels` `.05`, `contrast` `1`, `optional` `false` | how much of the way each goes, from `0`, as drawn, to `1` |
| `lift` | raises the drawing where an image of the item is dark | `image` `null`, `strength` `.06`, `along` `-90`, `blur` `.008`, `levels` `.05`, `contrast` `1`, `invert` `false`, `slope` `.8`, `optional` `false` | how far black is raised, of the shorter side |
| `slices` | cuts the drawing into strips along `along`, `spacing` wide, two of them meeting on the line through `at`, and slides each along itself by a random length of its own | `along` `0`, `at` `[.5, .5]`, `spacing` `.1`, `strength` `.1` | how far a strip is slid at most, either way, of the shorter side |
| `rings` | cuts the drawing into rings round `at`, `spacing` wide, and turns them by turns clockwise and the other way | `at` `[.5, .5]`, `spacing` `.1`, `strength` `20` | how many degrees each is turned |
| `bookmatch` | shows one half of the drawing, on the right hand of the line through `at` along `along`, and mirrors it in that line; the drawing is first turned round `at` by `turn` degrees | `at` `[.5, .5]`, `along` `90`, `turn` `15` | it has none |
| `kaleidoscope` | shows one wedge of the drawing between `mirrors` lines through `at`, 1 to 24 of them, evenly spread, the first along `along`, and mirrors it in each; the drawing is first turned round `at` by `turn` degrees | `at` `[.5, .5]`, `along` `0`, `mirrors` `6`, `turn` `15` | it has none |

## Layout nodes

A layout node is an object whose `type` names its kind, such as `{ "type": "split", … }`. Explained in [Nodes](../guide/layouts.html#nodes). Every layout node also takes:

| option | type | default | what it does |
|---|---|---|---|
| `anchor` | string |  | reports the node's box from draw under this name |
| `when` | `true` or `false`, or a value |  | false leaves the node out |
| `opacity` | number, or a value | `1` | from 0 to 1: fades the node, drawn whole, as one piece; `anchor` takes none |

### `split`

A layout node that cuts the region along x or y into parts. In code: [`split()`](api/functions/split.html). Explained in [A region sized by its text](../guide/layouts.html#a-region-sized-by-its-text).

| option | type | default | what it does |
|---|---|---|---|
| `axis` | `'x'` or `'y'` | required | the direction the parts run in |
| `parts` | list of `[size, child]` or `[size, child, { min }]` | required | the parts, in order, each child a layout node, lookup, byVariant, byChoice or byContrast |
| `rule` | `number \| boolean`, or a value | `0` | the width in px of a line on each cut |
| `ruleColour` | colour slot | `'ink'` | the lines' colour slot |

### `fill`

A layout node that fills the region with the design's pattern for a pattern slot, or with a pattern named in its place. In code: [`fill()`](api/functions/fill.html). Explained in [A grid over a region](../guide/layouts.html#a-grid-over-a-region) and [Strips](../guide/patterns.html#strips).

| option | type | default | what it does |
|---|---|---|---|
| `slot` | string |  | the pattern slot; a fill has a `slot` or a `pattern` |
| `pattern` | string, or a value |  | in place of `slot`: the name of a pattern, which no design records: one of the look's or a built-in one, an open one with its motif, such as `"tiles(triangle)"`; or a value whose names are written in the look, but not a param |
| `key` | string |  | with `pattern`: the name its random values are drawn under (default: the pattern's name) |
| `grid` | `[columns, rows]`, or a value |  | `[columns, rows]`, whole numbers from 1 to 64: a grid over the region, its lines evenly spaced. A `subdivide` that divides the region cuts along it; other patterns draw as they do without one |
| `strip` | `true` or `false` | `true` | applies the strip rules in a long thin region |
| `overprint` | `'inks'`, `'all'`, `false` or `null`, or a value | `false` | `'inks'`: the inks, every colour slot but `base`, multiply where they overlap; `'all'`: they also multiply with everything under the node |

### `solid`

A layout node that fills the region with a colour slot. In code: [`solid()`](api/functions/solid.html). Explained in [Nodes](../guide/layouts.html#nodes).

| option | type | default | what it does |
|---|---|---|---|
| `colour` | colour slot, or a value |  | the colour slot |

### `over`

A layout node that draws its children over the same region, in order. In code: [`over()`](api/functions/over.html). Explained in [Nodes](../guide/layouts.html#nodes).

| option | type | default | what it does |
|---|---|---|---|
| `children` | list of layout node, lookup, byVariant, byChoice or byContrast | required | drawn in order over the region |

### `around`

A layout node that draws its children over the same region, in order, as an `over` does, with the pattern of every fill in all but the last parting round the cutouts the last one holds. None of it is drawn inside their outlines, and the nearer it is, the farther it is pushed out. A cutout that isn't drawn parts nothing. In code: [`around()`](api/functions/around.html). Explained in [Patterns that part round a cutout](../guide/layouts.html#patterns-that-part-round-a-cutout).

| option | type | default | what it does |
|---|---|---|---|
| `strength` | number, or a value | `.5` | from 0 to 1: how much of what lies under a cutout is pushed out, counted from its outline inwards; the rest isn't drawn. At 0 the node draws as an `over` |
| `reach` | number, or a value | `.4` | from 0.05 to 2, a fraction of the region's shorter side: how far past a cutout's outline anything moves, and never less than a tenth of the cutout's longer side |
| `children` | list of layout node, lookup, byVariant, byChoice or byContrast | required | two or more, drawn in order over the region; the last holds a cutout, itself or in a `box`, `over`, `split` or table |

### `edge`

A layout node that draws a stripe along one side of the region. In code: [`edge()`](api/functions/edge.html). Explained in [Nodes](../guide/layouts.html#nodes).

| option | type | default | what it does |
|---|---|---|---|
| `side` | `'left'`, `'right'`, `'top'` or `'bottom'`, or a value | `'left'` | the side |
| `thickness` | number, or a value | `.1` | a fraction of the region's width, or of its height for top and bottom |
| `colour` | colour slot, or a value | `'contrast'` | the colour slot |

### `cutout`

A layout node: a region outlined by a shape. In code: [`cutout()`](api/functions/cutout.html). Explained in [Placing a cutout](../guide/cutouts.html#placing-a-cutout), [A cutout sized by its text](../guide/cutouts.html#a-cutout-sized-by-its-text) and [Cutout content](../guide/cutouts.html#cutout-content).

| option | type | default | what it does |
|---|---|---|---|
| `shape` | string, or a value |  | the outline's shape, by name; a value's names must be written in the look, so `param` can't give it |
| `windowSlot` | string | `'window'` | the window slot whose shape the design gives, when there is no `shape` |
| `content` | string |  | the name of the item's image it shows; only a cutout shows images |
| `fit` | `'cover'` or `'contain'` | `'cover'` | how the image sits in the outline: `'cover'` fills it, in place of the child; `'contain'` shows the whole image, or its `show`, in the largest rectangle inside it, over the child or `colour` |
| `at` | point `[x, y]`, or a value | `[.5, .5]` | the outline's centre, as fractions of the region; refused with `size: 'auto'` |
| `size` | number or `[w, h]`, or a value; or `'auto'` | `.6` | the outline's diameter, a fraction of the region's shorter side; or `[w, h]`, fractions of the region's width and height, for a shape that doesn't keep its proportions; or `'auto'`, sized by the text the cutout holds, with the text's `pad` round its lines |
| `rotate` | number, or a value | `0` | degrees clockwise about the outline's centre; turns everything in the cutout |
| `mirror` | `'x'`, `'y'`, `false` or `null`, or a value | `false` | `'x'` swaps left and right, `'y'` top and bottom, before the turn; mirrors everything in the cutout |
| `stroke` | colour slot, or a value |  | the edge's colour slot |
| `strokeWidth` | number, or a value | `0` | the edge's width, in px |
| `colour` | colour slot, or a value | `'base'` | fills the outline when there is no child, and no image or a contained one; `null` is the default |
| `duotone` | list of two or more colour slots, `{ darkFirst: [slots] }` or a list of slots, or a value |  | recolours the image through two or more colour slots, from shadows to highlights: `['ink', 'base', 'paper']`. `{ darkFirst: ['a', 'b'] }` gives its slots darkest first; the first or the last entry may be a list, of which the first slot with a contrast of at least 3 with the other end is used, else the one with the most; `false` or `null` leaves the image in its own colours |
| `child` | layout node, lookup, byVariant, byChoice or byContrast |  | shown in the outline when no image covers it |
| `overprint` | `'inks'`, `'all'`, `false` or `null`, or a value | `false` | `'inks'`: the inks, every colour slot but `base`, multiply where they overlap; `'all'`: they also multiply with everything under the node. A cutout showing its image prints as one piece, with `'all'` only; one that overprints holds no text, which takes its own, and no other cutout with `content` |

### `panels`

A layout node that draws a run of panels along the longer side, filled in turn with pattern slots, or patterns named in their place. In code: [`panels()`](api/functions/panels.html). Explained in [Nodes](../guide/layouts.html#nodes).

| option | type | default | what it does |
|---|---|---|---|
| `slots` | list of string or `{ pattern, key }` | required | what fills the panels, in turn: a pattern slot, or `{ pattern, key }` to name a pattern in place of one, as `fill` does |
| `count` | object | `{ 0: 3 }` | the number of panels by length: each key a length in px, each value the number of panels from that length, such as `{ "0": 2, "600": 3 }` |
| `jitter` | number, or a value | `0` | how far each cut may move, a fraction of the length |
| `rule` | `number \| boolean`, or a value | `0` | the width in px of a line between panels |
| `ruleColour` | colour slot | `'ink'` | the lines' colour slot |
| `overprint` | `'inks'`, `'all'`, `false` or `null`, or a value | `false` | `'inks'`: the inks, every colour slot but `base`, multiply where they overlap; `'all'`: they also multiply with everything under the node |

### `border`

A layout node that draws strips round all four sides of the region, filled with a pattern slot, or a pattern named in its place. In code: [`border()`](api/functions/border.html). Explained in [Borders](../guide/layouts.html#borders).

| option | type | default | what it does |
|---|---|---|---|
| `thickness` | number, or a value | `14` | in px |
| `slot` | string |  | the pattern slot; a border has a `slot` or a `pattern` |
| `pattern` | string, or a value |  | in place of `slot`: the name of a pattern, which no design records, as in `fill` |
| `key` | string |  | with `pattern`: the name its random values are drawn under, the corner's too (default: the pattern's name) |
| `join` | `'mitre'`, `'miter'`, `'butt'` or `'corner'`, or a value |  | how the strips meet (default: `'corner'` when the node has a `corner`, else `'mitre'`) |
| `corner` | colour slot, `'pattern'` or pattern node | `'ink'` | the corner squares, with `join: 'corner'` |
| `overprint` | `'inks'`, `'all'`, `false` or `null`, or a value | `false` | `'inks'`: the inks, every colour slot but `base`, multiply where they overlap; `'all'`: they also multiply with everything under the node |

### `anchor`

A layout node: an empty region that only reports its box, under its `anchor`. In code: [`anchor()`](api/functions/anchor.html). Explained in [Anchors](../guide/layouts.html#anchors).

### `text`

A layout node that sets a field of the item's `text`. In code: [`text()`](api/functions/text.html). Explained in [Text](../guide/layouts.html#text) and [Text that fills its region](../guide/layouts.html#text-that-fills-its-region).

| option | type | default | what it does |
|---|---|---|---|
| `field` | string | required | the key in the item's `text`, which holds at most 2000 characters |
| `optional` | `true` or `false` | `false` | a missing or empty field draws nothing |
| `font` | string, or a value |  | a name in the look's `fonts` (default: the first) |
| `size` | number, or a value | `.5` | the cap height, a fraction of the region's height less padding |
| `colour` | colour slot, or a value | `'ink'` | the colour slot; `cycleBy('line', 'a', 'b')` gives the lines `a` and `b` in turn, and `cycleBy('copy', …)` the copies of a text with `fit: 'fill'` |
| `on` | colour slot, or a value |  | the colour slot the text sits on |
| `light` | colour slot, or a value | `'base'` | the alternative to `colour` on `on` |
| `align` | `'left'`, `'centre'`, `'center'` or `'right'`, or a value | `'left'` | how the lines are aligned across the region |
| `valign` | `'top'`, `'middle'` or `'bottom'`, or a value | `'top'` | where the lines sit up and down the region |
| `case` | `'none'` or `'upper'`, or a value | `'none'` | `'upper'` sets capitals |
| `tracking` | number, or a value | `0` | extra space between letters, a fraction of the font size |
| `leading` | number, or a value | `1.15` | line spacing, a multiple of the font size |
| `lines` | number, or a value | `3` | the most lines; text wraps at spaces, and newlines count as spaces |
| `fit` | `'shrink'`, `'none'` or `'fill'`, or a value | `'shrink'` | `'shrink'` makes text that doesn't fit smaller; `'none'` leaves out the lines beyond `lines`; `'fill'` sets each line as wide as the region, less padding, and stretches the letters until the lines fill its height, whatever `size` and `leading` are |
| `stretch` | number or `[least, most]`, or a value |  | how tall for its width a letter is drawn: `1` as the font has it. With `fit: 'fill'`, `[least, most]`, the limits, one number being both (default: `[.85, 1.7]` with `fit: 'fill'`, else `1`) |
| `gap` | number, or a value | `0` | with `fit: 'fill'`, the space between two lines, a fraction of the shorter one's height; above −1, a negative one overlapping them |
| `repeat` | number, `true` or `false`, or a value | `true` | with `fit: 'fill'`, `true` says the text as often as it takes to fill the region; a whole number from 1 to 360, at least so often; `false`, once |
| `slight` | list of string, or a value | `[]` | with `fit: 'fill'`, words that shouldn't have a line to themselves, such as `['a', 'of', 'the']`, whatever their case and punctuation |
| `equal` | `true` or `false`, or a value | `false` | with `fit: 'fill'`, `true` shares the region's height equally between the lines, each stretched alone |
| `bar` | colour slot or `null`, or a value |  | with `fit: 'fill'`, the colour slot of a bar across the whole region behind each line, counted as `colour` is; null for none |
| `pad` | number, or a value | `0` | inset, a fraction of the region's shorter side, below .5 |
| `rotate` | `0`, `90` or `270`, or a value | `0` | turns the text to run along a tall region |
| `overprint` | `'inks'`, `'all'`, `false` or `null`, or a value | `false` | `'inks'`: the inks of the lines and bars, every colour slot but `base`, multiply where they overlap; `'all'`: they also multiply with everything under the text |

### `box`

A layout node that places its child at a position and size within the region. In code: [`box()`](api/functions/box.html). Explained in [Nodes](../guide/layouts.html#nodes).

| option | type | default | what it does |
|---|---|---|---|
| `at` | point `[x, y]` | `[0, 0]` | the child's top-left corner, as fractions of the region |
| `size` | point `[x, y]` | `[1, 1]` | the child's width and height, as fractions of the region |
| `child` | layout node, lookup, byVariant, byChoice or byContrast | required | drawn in the box at `at` and `size` |

### `perturb` round a fill

A layout node that stands round a fill and bends the pattern it is filled with by a perturbation of the library or of the look, over the whole box the pattern is painted in. Nested, the inner is made first. Its strength at 0 draws the fill as it is without the node. It takes no `anchor`, `when` or `opacity`, nor any option of a fill: give them to the fill. In code: [`perturb()`](api/functions/perturb.html). Explained in [Perturbations](../guide/perturbations.html).

| option | type | default | what it does |
|---|---|---|---|
| `name` | string | required | the perturbation's name, as a pattern's `perturb` takes it |
| `settings` | object |  | the settings that differ from its defaults |
| `child` | fill, perturb, lookup, byVariant, byChoice or byContrast | required | what is bent |

## Values

A value: a constant, or a value node. A value node is an object whose `value` names its kind, such as `{ "value": "cycle", … }`. Explained in [Values](../guide/patterns.html#values).

### `cycle`

A value node that gives its values in turn by a count. In code: [`cycle()`](api/functions/cycle.html) or [`cycleBy()`](api/functions/cycleBy.html). Explained in [Values](../guide/patterns.html#values).

| option | type | default | what it does |
|---|---|---|---|
| `by` | `'column'`, `'row'`, `'checker'`, `'copy'`, `'depth'`, `'orientation'` or `'line'` | required | the counter the values turn by |
| `values` | list of any value | required | the values, in turn |

### `pick`

A value node that gives a seeded random choice per cell. In code: [`pick()`](api/functions/pick.html). Explained in [Values](../guide/patterns.html#values).

| option | type | default | what it does |
|---|---|---|---|
| `values` | list of any value | required | the values chosen from |

### `range`

A value node that gives a seeded random number per cell. In code: [`range()`](api/functions/range.html). Explained in [Values](../guide/patterns.html#values).

| option | type | default | what it does |
|---|---|---|---|
| `min` | number | required | the lower bound, included |
| `max` | number | required | the upper bound, not included |

### `chance`

A value node that gives true with a probability, per cell. In code: [`chance()`](api/functions/chance.html). Explained in [Values](../guide/patterns.html#values).

| option | type | default | what it does |
|---|---|---|---|
| `probability` | number | required | from 0 to 1 |

### `step`

A value node that gives `from + increment ×` a count. In code: [`step()`](api/functions/step.html). Explained in [Values](../guide/patterns.html#values).

| option | type | default | what it does |
|---|---|---|---|
| `from` | number or value node | required | the first value |
| `increment` | number | required | added for each count |
| `by` | `'column'`, `'row'`, `'checker'`, `'copy'`, `'depth'`, `'orientation'` or `'line'` | required | the counter `increment` is multiplied by |

### `once`

A value node decided once for the whole pattern, not per cell. In code: [`once()`](api/functions/once.html). Explained in [Values](../guide/patterns.html#values).

| option | type | default | what it does |
|---|---|---|---|
| `of` | any value | required | the value decided |
| `key` | string |  | nodes with the same key share the decision |

### `shared`

A value node decided once per lattice cell and key. In code: [`shared()`](api/functions/shared.html). Explained in [Values](../guide/patterns.html#values).

| option | type | default | what it does |
|---|---|---|---|
| `of` | any value | required | the value decided |
| `key` | string | required | nodes in the same cell with the same key get the same value |

### `among`

A value node that gives a number divided by how many copies a built shape's part has. In code: [`among()`](api/functions/among.html). Explained in [Copies of a part](shapes.html#copies-of-a-part).

| option | type | default | what it does |
|---|---|---|---|
| `of` | number or value node | required | the number shared among the copies |

### `param`

A value node that gives one of the item's params. In code: [`param()`](api/functions/param.html). Explained in [Values](../guide/patterns.html#values).

| option | type | default | what it does |
|---|---|---|---|
| `name` | string | required | the param's name in the item's `params` |
| `otherwise` | any value |  | the value when the item doesn't give the param |

### `lookup`

A value node that gives the entry of a table chosen by one of the item's params. In code: [`lookup()`](api/functions/lookup.html). Explained in [Choosing by an item's params](../guide/layouts.html#choosing-by-an-item-s-params).

| option | type | default | what it does |
|---|---|---|---|
| `name` | string | required | the param's name in the item's `params` |
| `values` | object | required | the entries: each key a value of the param, as text, each value its entry |
| `otherwise` | any value |  | the entry when the param is missing or matches no key |

### `byVariant`

A value node that gives the entry of a table for the item's variant. In code: [`byVariant()`](api/functions/byVariant.html). Explained in [Drawing by variant](../guide/variants.html#drawing-by-variant).

| option | type | default | what it does |
|---|---|---|---|
| `values` | object | required | the entries: each key one of the look's variants, each value its entry |
| `otherwise` | any value |  | the entry of the variants `values` leaves out; without it, `values` has an entry for every variant |

### `byChoice`

A value node that gives the entry of a table for the value the design holds for one of the look's `choices`; without `values`, the value itself, as a name. In code: [`byChoice()`](api/functions/byChoice.html). Explained in [Drawing by choice](../guide/choices.html#drawing-by-choice).

| option | type | default | what it does |
|---|---|---|---|
| `name` | string | required | the choice's name in the look's `choices` |
| `values` | object |  | the entries: each key one of the choice's values, each value its entry (default: each value itself) |
| `otherwise` | any value |  | the entry of the values `values` leaves out; without it, `values` has an entry for every value |

### `byContrast`

A value node that gives `then` when two of the design's colours stand far enough apart, else `otherwise`. In code: [`byContrast()`](api/functions/byContrast.html). Explained in [Drawing by contrast](../guide/colour.html#drawing-by-contrast).

| option | type | default | what it does |
|---|---|---|---|
| `role` | colour slot | required | a colour slot of the look |
| `against` | object | required | one other colour slot, and the WCAG contrast ratio from 1 to 21 at which `then` is given, such as `{ "ink": 9 }` |
| `then` | any value | required | the entry when the contrast between the two colours is at least the ratio |
| `otherwise` | any value | required | the entry when it is less |

## Shapes

Explained in [Shape library](shapes.html).

- Built-in: `square`, `circle`, `triangle`, `half`, `quarter`, `semi`, `diamond`, `chevron`, `bar`, `band`, `arc`, `hexagon`, `arch`
- Parametric: `star(n,k)` and `polygon(n)`, by name. Explained in [Parametric shapes](shapes.html#parametric-shapes).

## Built-in patterns

`bands`, `disc`, `target`, `zigzag`, `checker`, `sunrise`, `stripes`, `quarters`, `dots`, `split`, `burst`, `truchet`, `herringbone`, `scales`, `progression`, `tiles`, `scatter`, `brick`, `steps`, `mirrored`, `nested`, `ring`, `star-and-cross`, `hankin-8`, `hankin-6`, `rosette-12`, `seigaiha`, `asanoha`, `shippo`, `mondrian`, `carpet`. Explained in [Pattern library](patterns.html).

## Limitations

- Gradients.
- Alpha in colours; a node takes `opacity`.
- Blend modes, except the multiply `overprint` gives; shadows or blur.
- Elliptical arcs and relative path commands: shapes use straight lines, circular arcs, and cubic and quadratic curves with absolute points.
- Dashed shape outlines, strokes of varying width, or joins other than mitred.
- Text at angles other than 0, 90 and 270, except in a turned cutout; text along a path, outlined, or in right-to-left or complex scripts.
- System or web fonts, or bold and italic other than by another font file.
- Animation, or output other than SVG and PNG.
