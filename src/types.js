// JSDoc type definitions for the public API. The file has no runtime code; it is the source for the generated
// declarations (npm run types) and the API reference.

/**
 * The colours designs are drawn in.
 * @typedef {PaletteColours | { colors: Record<string, string> }} Palette
 */

/**
 * The colours of a Palette.
 * @typedef {object} PaletteColours
 * @property {Record<string, string>} colours  the colours: each key a colour's name, each value its hex, such as `{ "cream": "#f4f1ea" }`
 */

/**
 * A colour role: a hex colour, the same in every design, or a role whose colour is chosen for each design.
 * @typedef {string | ChosenRole} ColourRole
 */

/**
 * A colour role whose colour is chosen from the palette for each design.
 * @typedef {object} ChosenRole
 * @property {string[] | string[][]} [from]  the palette colours it may take, by name (default: every colour of the palette, in a variant of the variant's); with `rhythm`, several such lists
 * @property {Record<string, number>} [against]  the least WCAG contrast its colour has with other roles' colours: each key a role that is a hex colour or is listed earlier, each value a ratio from 1 to 21, such as `{ "base": 1.5 }`
 * @property {number[]} [rhythm]  which list of `from` it takes a colour from, counted from 0, cycled through the series in order
 */

/**
 * A value: a constant, or a value node.
 * @template T
 * @typedef {T | ValueNode} Value
 */

/**
 * A value node is an object whose `value` names its kind, such as `{ "value": "cycle", … }`.
 * @typedef {{ value: 'cycle' | 'pick' | 'range' | 'step' | 'chance' | 'once' | 'shared' | 'among' | 'param' | 'lookup' | 'byVariant' | 'byChoice' | 'byContrast', [key: string]: any }} ValueNode
 */

/**
 * A pattern node is an object whose `type` names its kind, such as `{ "type": "shape", … }`.
 * @typedef {{ type: string, [key: string]: any }} PatternNode
 */

/**
 * A layout node is an object whose `type` names its kind, such as `{ "type": "split", … }`.
 * @typedef {{ type: string, anchor?: string, [key: string]: any }} LayoutNode
 */

/**
 * What a pattern's region holds: a pattern node, a layout node, or a lookup(), byVariant(), byChoice() or byContrast() whose entries, `then` and `otherwise` included, are either.
 * @typedef {PatternNode | LayoutNode | ValueNode} RegionChild
 */

/** a colour slot, one of the look's roles (without `roles`: base, a, b, c, contrast and ink), or null: in a pattern's paint (ground, shape, line, rays), to draw nothing; for a rule's colour, ink; for a layout node's other colours, the option's default @typedef {string | null} ColourSlot */
/**
 * A matrix `[a, b, c, d, e, f]`, as SVG's `matrix(a b c d e f)`, about the drawing's top-left corner
 * @typedef {[number, number, number, number, number, number]} Matrix
 */
/** a point `[x, y]`, as fractions of the cell or region @typedef {[Value<number>, Value<number>]} Point */

/**
 * Options every pattern node takes.
 * @typedef {object} NodeOptions
 * @property {Value<boolean>} [when]  false leaves the node out
 * @property {Value<number>} [opacity]  from 0 to 1: fades the node, drawn whole, as one piece
 * @property {string} [key]  names the node for its random values
 */
/** @typedef {{ colour?: Value<ColourSlot>, color?: Value<ColourSlot> }} ColourOption */
/** @typedef {{ ruleColour?: ColourSlot, ruleColor?: ColourSlot }} RuleColourOption */

/**
 * A pattern node that fills the cell with a colour slot. Made by ground().
 * @typedef {object} GroundNode
 * @property {'ground'} type
 * @property {Value<ColourSlot>} [colour]  the colour slot
 * @property {Value<ColourSlot>} [color]
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 * @property {string} [key]
 */

/**
 * A pattern node that draws one shape, filled, outlined, or filled by its child. Made by shape().
 * @typedef {object} ShapeNode
 * @property {'shape'} type
 * @property {Value<string>} kind  the shape's name
 * @property {Value<ColourSlot>} [colour]  the fill's colour slot
 * @property {Value<ColourSlot>} [color]
 * @property {Point} [at]  the shape's centre, as fractions of the cell (default: the cell's centre)
 * @property {Value<number>} [size]  a fraction of the cell's shorter side
 * @property {boolean} [stretch]  scales the shape to the cell's width and height, not its shorter side
 * @property {Value<number>} [rotate]  degrees
 * @property {Value<'x' | 'y'>} [mirror]  flip across the x or y axis
 * @property {Value<ColourSlot>} [stroke]  the outline's colour slot (default: the shape's `colour`)
 * @property {Value<number>} [strokeWidth]  draws the shape as an outline of this width, a fraction of the cell's shorter side
 * @property {RegionChild} [child]  fills the shape in place of `colour`
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 * @property {string} [key]
 */

/**
 * A pattern node that draws a band of fixed width along an open path. Made by line().
 * @typedef {object} LineNode
 * @property {'line'} type
 * @property {Array<[number, number]>} points  at least two points, relative to the cell's centre
 * @property {Value<ColourSlot>} [colour]  the colour slot
 * @property {Value<ColourSlot>} [color]
 * @property {Value<number>} [width]  a fraction of the cell's shorter side
 * @property {'butt' | 'round' | 'square'} [cap]  the ends' shape
 * @property {Value<number[] | 0 | false | null>} [dash]  the dashes, `[on, off, …]`
 * @property {Value<number>} [dashOffset]  shifts the dashes along the line
 * @property {Point} [at]  where the points' origin is, as fractions of the cell (default: the cell's centre)
 * @property {Value<number>} [size]  scales the points
 * @property {Value<number>} [rotate]  degrees
 * @property {Value<'x' | 'y'>} [mirror]  flip across the x or y axis
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 * @property {string} [key]
 */

/**
 * A pattern node that draws its children in order, later ones on top. Made by layers().
 * @typedef {object} LayersNode
 * @property {'layers'} type
 * @property {RegionChild[]} children  the nodes, each drawn in the whole cell
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 * @property {string} [key]
 */

/**
 * A pattern node that repeats its child in the cells of a lattice. Made by repeat() and row().
 * @typedef {object} RepeatNode
 * @property {'repeat'} type
 * @property {Value<'row' | 'square' | 'rect' | 'brick' | 'hex' | 'tri'>} [lattice]  the cells' arrangement
 * @property {Value<number>} [across]  cells across the shorter side
 * @property {Value<number>} [cell]  a cell's width in page pixels, in place of `across`
 * @property {Value<number>} [aspect]  a rect cell's height as a multiple of its width
 * @property {Value<number>} [offset]  each row's shift, as a fraction of a cell
 * @property {number} [bleed]  rows drawn beyond the region above and below
 * @property {Value<string>} [symmetry]  the copies of the child in each cell: `'none'`, `'cN'` or `'dN'`
 * @property {'p4m' | 'p4' | 'p6m' | 'p6' | 'p3m1' | 'p3'} [group]  a wallpaper group, in place of `lattice` and `symmetry`
 * @property {boolean} [clip]  clips each cell's drawing to the cell
 * @property {Value<number>} [size]  a row cell's length, a fraction of the shorter side
 * @property {'along'} [of]  measures a row cell's `size` along the longer side
 * @property {boolean} [overlap]  overlaps row cells, so no seam shows
 * @property {RegionChild} child  drawn in each cell
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 * @property {string} [key]
 */

/**
 * A pattern node that draws nested copies of its child, largest first. Made by concentric().
 * @typedef {object} ConcentricNode
 * @property {'concentric'} type
 * @property {Point} [at]  the copies' centre, as fractions of the cell (default: the cell's centre)
 * @property {Value<number> | 'cover'} from  the largest copy's radius, a fraction of the cell's shorter side, or `'cover'` to reach the farthest corner
 * @property {Value<number>} [step]  each copy's radius is the last's less this, a fraction of the shorter side
 * @property {Value<number>} [ratio]  each copy's radius is the last's times this, in place of `step`
 * @property {Value<number>} [count]  the most copies
 * @property {RegionChild} child  drawn in each copy
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 * @property {string} [key]
 */

/**
 * A pattern node that draws wedges from a point, each filled with a colour or holding its child. Made by rays().
 * @typedef {object} RaysNode
 * @property {'rays'} type
 * @property {Point} [at]  the point, as fractions of the cell
 * @property {Value<number>} count  the number of wedges
 * @property {Value<number>} [from]  the first wedge's starting angle, in degrees
 * @property {Value<ColourSlot>} [colour]  each wedge's colour slot
 * @property {Value<ColourSlot>} [color]
 * @property {RegionChild} [child]  fills each wedge in place of `colour`
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 * @property {string} [key]
 */

/**
 * A pattern node that rotates the frame, growing it to cover the cell. Made by turn().
 * @typedef {object} TurnNode
 * @property {'turn'} type
 * @property {Value<number>} angle  degrees
 * @property {RegionChild} child  drawn in the turned frame
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 * @property {string} [key]
 */

/**
 * A pattern node that shears the frame along the longer side, growing it to cover the cell. Made by skew().
 * @typedef {object} SkewNode
 * @property {'skew'} type
 * @property {Value<number>} angle  degrees
 * @property {RegionChild} child  drawn in the sheared frame
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 * @property {string} [key]
 */

/**
 * A pattern node that splits the cell in two, recursively, and draws its child in each block. Made by subdivide().
 * @typedef {object} SubdivideNode
 * @property {'subdivide'} type
 * @property {Value<number>} [ratio]  where a block is split, as a fraction of its longer side
 * @property {number} depth  the most levels of splitting
 * @property {number} [min]  the levels split before `stop` is read
 * @property {Value<boolean>} [stop]  true stops splitting a block, from level `min`
 * @property {number} [rule]  the width of a line on each cut, a fraction of the cell's shorter side
 * @property {ColourSlot} [ruleColour]  the lines' colour slot
 * @property {ColourSlot} [ruleColor]
 * @property {boolean} [clip]  clips what is drawn in each block to the block
 * @property {RegionChild} child  drawn in each block
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 * @property {string} [key]
 */

/**
 * A pattern node that draws another pattern of the look by name, or the same one recursively. Made by ref().
 * @typedef {object} RefNode
 * @property {'ref'} type
 * @property {Value<string>} name  a pattern's name, or a value that gives one
 * @property {number} depth  how many times it may draw the same pattern inside itself
 * @property {PatternNode} [else]  drawn in its place where it stops
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 * @property {string} [key]
 */

/** The options of shape(). @typedef {Omit<ShapeNode, 'type' | 'kind' | 'child'>} ShapeOptions */
/** The options of line(). @typedef {Omit<LineNode, 'type' | 'points'>} LineOptions */
/** The options of repeat(). @typedef {Omit<RepeatNode, 'type' | 'child' | 'size' | 'of' | 'overlap'>} RepeatOptions */
/** The options of row(). @typedef {Pick<RepeatNode, 'when' | 'opacity' | 'key' | 'size' | 'of' | 'overlap' | 'clip'>} RowOptions */
/** The options of concentric(). @typedef {Omit<ConcentricNode, 'type' | 'child'>} ConcentricOptions */
/** The options of rays(). @typedef {Omit<RaysNode, 'type' | 'child'>} RaysOptions */
/** The options of subdivide(). @typedef {Omit<SubdivideNode, 'type' | 'child'>} SubdivideOptions */
/** The options of ref(). @typedef {Omit<RefNode, 'type' | 'name'>} RefOptions */

/**
 * What an option of a move or a relief is given, in a perturbation's definition: the thing itself, a value (`range`, `pick`,
 * `cycle`, `step` or `once`, with numbers) where it is a number, or the name of one of the definition's settings.
 * @template T
 * @typedef {T | ValueNode | string} Setting
 */

/**
 * An amount in a perturbation's definition: a number, the same at every point; a relief, a number worked out at each point;
 * a value; or the name of a setting.
 * @typedef {number | ReliefNode | ValueNode | string} Relief
 */

/**
 * A relief: a number worked out at each point of the drawing. `relief` is its kind, and the other options go with the kind.
 * Made by beside(), distance(), darkness(), bump(), dome(), teeth(), wave(), ramp(), add(), subtract(), multiply(), divide(), largest() and
 * smallest().
 * @typedef {object} ReliefNode
 * @property {'beside' | 'distance' | 'darkness' | 'bump' | 'dome' | 'teeth' | 'wave' | 'ramp' | 'add' | 'subtract' | 'multiply' | 'divide' | 'largest' | 'smallest'} relief
 * @property {Setting<number>} [along]  of beside: the direction of the line, in degrees
 * @property {Setting<[number, number]>} [at]  of beside: a place the line runs through; of distance: the place measured from
 * @property {Setting<boolean>} [whole]  of beside: measures in the region's whole length across the line, not in its shorter side (default false)
 * @property {Setting<number>} [radius]  of distance: measures from the circle of this radius round the place
 * @property {Relief | Relief[]} [of]  what a shape is laid over, or what arithmetic works on, a list of two or more
 * @property {Setting<number>} [reach]  of bump, dome and teeth: how wide the shape is
 * @property {Setting<number>} [spacing]  of teeth: from one tooth to the next
 * @property {Setting<boolean>} [alternate]  of teeth: every other tooth is below 0
 * @property {Setting<number>} [length]  of wave: how long each wave is
 * @property {Setting<number>} [from]  of ramp: where it is 0, and past it
 * @property {Setting<number>} [to]  of ramp: where it is 1, and past it
 * @property {string} [image]  of darkness, as are the options below: see DarknessReliefOptions. The image's name in the item's `content`; in a definition, the name of a setting whose default is `null`
 * @property {Setting<number>} [blur]
 * @property {Setting<number | [number, number]>} [levels]
 * @property {Setting<number>} [contrast]
 * @property {Setting<boolean>} [invert]
 * @property {Setting<number>} [steepest]
 * @property {Setting<boolean>} [optional]
 */

/**
 * The options of darkness(), each one for the whole region, applied in this order.
 * @typedef {object} DarknessReliefOptions
 * @property {Setting<number>} [blur]  how far each point is mixed with those round it, a length from 0 to .25 (default 0)
 * @property {Setting<number | [number, number]>} [levels]  the share of what shows that counts as white and as black, 0 or more and less than .5: with .05, the lightest twentieth is 0 and the darkest 1. Or `[white, black]`, the darknesses that become 0 and 1 (default .05)
 * @property {Setting<number>} [contrast]  darkens what is over a half and lightens what is under it; 0 leaves both (default 1)
 * @property {Setting<boolean>} [invert]  1 where the image is white and 0 where it is black (default false)
 * @property {Setting<number>} [steepest]  how fast it may climb: `13` is no faster than white to black over a thirteenth of the region's shorter side (default: as fast as the image does)
 * @property {Setting<boolean>} [optional]  an item without the image is drawn without the perturbation, where otherwise draw refuses it (default false)
 */

/**
 * The lattice `each` makes its moves in: a repeat's lattice options, each of which can be a setting but `lattice`.
 * @typedef {object} EachOptions
 * @property {'square' | 'rect' | 'brick' | 'hex'} [lattice]  the lattice (default 'square')
 * @property {Setting<number>} [across]  cells across the region's shorter side (default 2)
 * @property {Setting<number>} [cell]  a cell's width in units, in place of `across`
 * @property {Setting<number>} [aspect]  a cell's height over its width, in rect and brick (default 1)
 * @property {Setting<number>} [offset]  how far each row is shifted, in cells, in square and rect (default 0)
 * @property {Setting<number>} [bleed]  rows added beyond the region above and below (default 0)
 */

/**
 * A move of a perturbation: slides every point of the drawing, or cuts it into pieces and moves each of them. `move` is its kind, and the other options go with the kind.
 * Made by push(), swell(), twist(), flow(), hole(), wrap(), thicken(), slip(), spin(), reflect(), use() and each().
 * @typedef {object} MoveNode
 * @property {'push' | 'swell' | 'twist' | 'flow' | 'hole' | 'wrap' | 'thicken' | 'slip' | 'spin' | 'reflect' | 'use' | 'each'} move
 * @property {Relief} [by]  how far, at each point: a length for push and swell, degrees for twist, and for flow the relief whose level lines are followed; for hole one number from 0 to 1, how much of what lies under the outline is pushed out; for thicken how much of the way each piece goes, from 0, as drawn, to 1; for slip a length and for spin degrees, one number for each strip or ring, which `cycle` and `step` in it count. At 0 the move does nothing. A reflect has none
 * @property {Setting<number>} [along]  of push: the direction, in degrees; of slip: that of the strips; of reflect: that of the first mirror
 * @property {Setting<[number, number]>} [at]  of swell, twist and wrap: the centre (default for wrap [.5, .5]); of hole: where the middle of the shape stands; of slip: a point where two strips meet; of spin: the middle of the rings; of reflect: where the mirrors cross
 * @property {Setting<number>} [spacing]  of slip and spin: how wide a strip or a ring is, above 0. One under 8 units on the page isn't cut
 * @property {Setting<number>} [mirrors]  of reflect: how many mirrors there are, evenly spread, a whole number from 1 to 24
 * @property {Setting<number>} [turn]  of reflect: degrees the drawing is first turned round `at`, clockwise (default 0)
 * @property {Setting<number>} [steps]  of flow: how many steps it is made in, from 1 to 64 (default 8)
 * @property {string} [shape]  of hole: the setting that names the shape whose outline is cut out
 * @property {Setting<number>} [size]  of hole: the shape's size, as a fraction of the region's shorter side
 * @property {Setting<number>} [rotate]  of hole: degrees the shape is turned, clockwise (default 0)
 * @property {Setting<number>} [reach]  of hole: how far past the outline the drawing moves, from 0.05 to 2
 * @property {string | false} [holds]  of hole: the setting that gives the pattern node drawn in it, or `false` for nothing (default false)
 * @property {Setting<number>} [round]  of wrap: how long the strip is, in the region's shorter sides, above 0 and at most 64 (default 4)
 * @property {Setting<number>} [inner]  of wrap: the radius of the circle the strip's bottom edge lies on, of the shorter side, .001 or more (default .05)
 * @property {Setting<number>} [from]  of wrap: where the strip's ends meet, in degrees clockwise from the right (default 0)
 * @property {Relief} [to]  of thicken: how dark each piece is to be, from 0 to 1, read at its middle
 * @property {Setting<number>} [lightest]  of thicken: the share of the paper inked where `to` is 0, from 0 to 1
 * @property {Setting<number>} [darkest]  of thicken: the share inked where `to` is 1, no less than `lightest`
 * @property {string} [name]  of use: the perturbation whose moves are made
 * @property {Record<string, Setting<any> | Relief>} [settings]  of use: the settings that differ from its defaults
 * @property {EachOptions['lattice']} [lattice]  of each, as are the options below: see EachOptions
 * @property {Setting<number>} [across]
 * @property {Setting<number>} [cell]
 * @property {Setting<number>} [aspect]
 * @property {Setting<number>} [offset]
 * @property {Setting<number>} [bleed]
 * @property {MoveNode[]} [moves]  the moves made at every cell
 */

/**
 * A perturbation: its settings and its moves, as the library's are written in PERTURBATIONS and a look's own in
 * `perturbations`. In `moves`, a string is the name of a setting.
 * @typedef {object} Perturbation
 * @property {Record<string, number | [number, number] | boolean | string | null>} [settings]  each setting's name and default; `null` for one that must be given, as an image's name always is. One that a hole's `shape` takes is a shape's name, and one that its `holds` takes is `false`
 * @property {MoveNode[]} moves  one move or more, made in the order written
 */

/**
 * The settings of a perturbation that differ from its defaults, by name: each a number, a place `[x, y]`, `true` or
 * `false`, or a value that gives one; an image's name, written plainly; for the `shape` of a hole, a shape's name or a value
 * whose names are written in the look; and for what it `holds`, a pattern node, a table that gives one, or `false`. A
 * `strength` may also be a relief, a number that differs from point to point, but for a hole's. A place is a fraction of the
 * region's width and height, a length a fraction of its shorter side, and an angle in degrees, clockwise.
 * @typedef {Record<string, Value<number | boolean | string | [number, number]> | [Value<number>, Value<number>] | ReliefNode | PatternNode>} PerturbationSettings
 */

/**
 * A pattern node that bends what its child draws by a perturbation, one of the library or of the look, clipped to the cell.
 * Nested, the inner is made first. Its strength at 0 draws the child as it is without the node; a wrap has none. It takes no `key`: give it to
 * the child. Made by perturb().
 * @typedef {object} PerturbNode
 * @property {'perturb'} type
 * @property {string} name  the perturbation's name: one of the library, below, or of the look's `perturbations`
 * @property {PerturbationSettings} [settings]  the settings that differ from its defaults
 * @property {RegionChild} child  what is bent
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 */

/**
 * Options every layout node takes.
 * @typedef {object} LayoutOptions
 * @property {string} [anchor]  reports the node's box from draw under this name
 * @property {Value<boolean>} [when]  false leaves the node out
 * @property {Value<number>} [opacity]  from 0 to 1: fades the node, drawn whole, as one piece; `anchor` takes none
 */

/**
 * one of a split's parts @typedef {[Value<number> | '*' | 'auto', LayoutNode] | [Value<number> | '*' | 'auto', LayoutNode, { min?: Value<number> }]} SplitPart
 */

/**
 * A layout node that cuts the region along x or y into parts. Made by split().
 * @typedef {object} SplitNode
 * @property {'split'} type
 * @property {'x' | 'y'} axis  the direction the parts run in
 * @property {SplitPart[]} parts  the parts, in order, each child a layout node, lookup, byVariant, byChoice or byContrast
 * @property {Value<number | boolean>} [rule]  the width in px of a line on each cut
 * @property {ColourSlot} [ruleColour]  the lines' colour slot
 * @property {ColourSlot} [ruleColor]
 * @property {string} [anchor]
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 */

/**
 * A layout node that fills the region with the design's pattern for a pattern slot, or with a pattern named in its place. Made by fill().
 * @typedef {object} FillNode
 * @property {'fill'} type
 * @property {string} [slot]  the pattern slot; a fill has a `slot` or a `pattern`
 * @property {Value<string>} [pattern]  in place of `slot`: the name of a pattern, which no design records: one of the look's or a built-in one, an open one with its motif, such as `"tiles(triangle)"`; or a value whose names are written in the look, but not a param
 * @property {string} [key]  with `pattern`: the name its random values are drawn under (default: the pattern's name)
 * @property {Value<[number, number]> | [Value<number>, Value<number>]} [grid]  `[columns, rows]`, whole numbers from 1 to 64: a grid over the region, its lines evenly spaced. A `subdivide` that divides the region cuts along it; other patterns draw as they do without one
 * @property {boolean} [strip]  applies the strip rules in a long thin region
 * @property {Value<'inks' | 'all' | false | null>} [overprint]  `'inks'`: the inks, every colour slot but `base`, multiply where they overlap; `'all'`: they also multiply with everything under the node
 * @property {string} [anchor]
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 */

/**
 * A layout node that fills the region with a colour slot. Made by solid().
 * @typedef {object} SolidNode
 * @property {'solid'} type
 * @property {Value<ColourSlot>} [colour]  the colour slot
 * @property {Value<ColourSlot>} [color]
 * @property {string} [anchor]
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 */

/**
 * A layout node that draws its children over the same region, in order. Made by over().
 * @typedef {object} OverNode
 * @property {'over'} type
 * @property {Array<LayoutNode | ValueNode>} children  drawn in order over the region
 * @property {string} [anchor]
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 */

/**
 * A layout node that draws its children over the same region, in order, as an `over` does, with the pattern of every fill in
 * all but the last parting round the cutouts the last one holds. None of it is drawn inside their outlines, and the nearer it
 * is, the farther it is pushed out. A cutout that isn't drawn parts nothing. Made by around().
 * @typedef {object} AroundNode
 * @property {'around'} type
 * @property {Value<number>} [strength]  from 0 to 1: how much of what lies under a cutout is pushed out, counted from its outline inwards; the rest isn't drawn. At 0 the node draws as an `over`
 * @property {Value<number>} [reach]  from 0.05 to 2, a fraction of the region's shorter side: how far past a cutout's outline anything moves, and never less than a tenth of the cutout's longer side
 * @property {Array<LayoutNode | ValueNode>} children  two or more, drawn in order over the region; the last holds a cutout, itself or in a `box`, `over`, `split` or table
 * @property {string} [anchor]
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 */

/**
 * A layout node that draws a stripe along one side of the region. Made by edge().
 * @typedef {object} EdgeNode
 * @property {'edge'} type
 * @property {Value<'left' | 'right' | 'top' | 'bottom'>} [side]  the side
 * @property {Value<number>} [thickness]  a fraction of the region's width, or of its height for top and bottom
 * @property {Value<ColourSlot>} [colour]  the colour slot
 * @property {Value<ColourSlot>} [color]
 * @property {string} [anchor]
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 */

/**
 * A layout node: a region outlined by a shape. Made by cutout().
 * @typedef {object} CutoutNode
 * @property {'cutout'} type
 * @property {Value<string>} [shape]  the outline's shape, by name; a value's names must be written in the look, so `param` can't give it
 * @property {string} [windowSlot]  the window slot whose shape the design gives, when there is no `shape`
 * @property {string} [content]  the name of the item's image it shows; only a cutout shows images
 * @property {'cover' | 'contain'} [fit]  how the image sits in the outline: `'cover'` fills it, in place of the child; `'contain'` shows the whole image, or its `show`, in the largest rectangle inside it, over the child or `colour`
 * @property {[Value<number>, Value<number>] | Value<[number, number]>} [at]  the outline's centre, as fractions of the region; refused with `size: 'auto'`
 * @property {Value<number | [number, number]> | [Value<number>, Value<number>] | 'auto'} [size]  the outline's diameter, a fraction of the region's shorter side; or `[w, h]`, fractions of the region's width and height, for a shape that doesn't keep its proportions; or `'auto'`, sized by the text the cutout holds, with the text's `pad` round its lines
 * @property {Value<number>} [rotate]  degrees clockwise about the outline's centre; turns everything in the cutout
 * @property {Value<'x' | 'y' | false | null>} [mirror]  `'x'` swaps left and right, `'y'` top and bottom, before the turn; mirrors everything in the cutout
 * @property {Value<ColourSlot>} [stroke]  the edge's colour slot
 * @property {Value<number>} [strokeWidth]  the edge's width, in px
 * @property {Value<ColourSlot>} [colour]  fills the outline when there is no child, and no image or a contained one; `null` is the default
 * @property {Value<ColourSlot>} [color]
 * @property {Value<Array<string | string[] | { darkFirst: string[] }> | false | null>} [duotone]  recolours the image through two or more colour slots, from shadows to highlights: `['ink', 'base', 'paper']`. `{ darkFirst: ['a', 'b'] }` gives its slots darkest first; the first or the last entry may be a list, of which the first slot with a contrast of at least 3 with the other end is used, else the one with the most; `false` or `null` leaves the image in its own colours
 * @property {LayoutNode | ValueNode} [child]  shown in the outline when no image covers it
 * @property {Value<'inks' | 'all' | false | null>} [overprint]  `'inks'`: the inks, every colour slot but `base`, multiply where they overlap; `'all'`: they also multiply with everything under the node. A cutout showing its image prints as one piece, with `'all'` only; one that overprints holds no text, which takes its own, and no other cutout with `content`
 * @property {string} [anchor]
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 */

/**
 * A pattern a layout places directly, in place of a slot: no design records it.
 * @typedef {object} PlacedPattern
 * @property {Value<string>} pattern  the pattern's name: one of the look's or a built-in one, an open one with its motif, such as `"tiles(triangle)"`; or a value whose names are written in the look, but not a param
 * @property {string} [key]  the name its random values are drawn under (default: the pattern's name)
 */

/**
 * A layout node that draws a run of panels along the longer side, filled in turn with pattern slots, or patterns named in their place. Made by panels().
 * @typedef {object} PanelsNode
 * @property {'panels'} type
 * @property {Array<string | PlacedPattern>} slots  what fills the panels, in turn: a pattern slot, or `{ pattern, key }` to name a pattern in place of one, as `fill` does
 * @property {Record<number, number>} [count]  the number of panels by length: each key a length in px, each value the number of panels from that length, such as `{ "0": 2, "600": 3 }`
 * @property {Value<number>} [jitter]  how far each cut may move, a fraction of the length
 * @property {Value<number | boolean>} [rule]  the width in px of a line between panels
 * @property {ColourSlot} [ruleColour]  the lines' colour slot
 * @property {ColourSlot} [ruleColor]
 * @property {Value<'inks' | 'all' | false | null>} [overprint]  `'inks'`: the inks, every colour slot but `base`, multiply where they overlap; `'all'`: they also multiply with everything under the node
 * @property {string} [anchor]
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 */

/**
 * A layout node that draws strips round all four sides of the region, filled with a pattern slot, or a pattern named in its place. Made by border().
 * @typedef {object} BorderNode
 * @property {'border'} type
 * @property {Value<number>} [thickness]  in px
 * @property {string} [slot]  the pattern slot; a border has a `slot` or a `pattern`
 * @property {Value<string>} [pattern]  in place of `slot`: the name of a pattern, which no design records, as in `fill`
 * @property {string} [key]  with `pattern`: the name its random values are drawn under, the corner's too (default: the pattern's name)
 * @property {Value<'mitre' | 'miter' | 'butt' | 'corner'>} [join]  how the strips meet (default: `'corner'` when the node has a `corner`, else `'mitre'`)
 * @property {ColourSlot | 'pattern' | PatternNode} [corner]  the corner squares, with `join: 'corner'`
 * @property {Value<'inks' | 'all' | false | null>} [overprint]  `'inks'`: the inks, every colour slot but `base`, multiply where they overlap; `'all'`: they also multiply with everything under the node
 * @property {string} [anchor]
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 */

/**
 * A layout node: an empty region that only reports its box, under its `anchor`. Made by anchor().
 * @typedef {object} AnchorNode
 * @property {'anchor'} type
 * @property {string} [anchor]
 * @property {Value<boolean>} [when]
 */

/**
 * A layout node that sets a field of the item's `text`. Made by text().
 * @typedef {object} TextNode
 * @property {'text'} type
 * @property {string} field  the key in the item's `text`, which holds at most 2000 characters
 * @property {boolean} [optional]  a missing or empty field draws nothing
 * @property {Value<string>} [font]  a name in the look's `fonts` (default: the first)
 * @property {Value<number>} [size]  the cap height, a fraction of the region's height less padding
 * @property {Value<ColourSlot>} [colour]  the colour slot; `cycleBy('line', 'a', 'b')` gives the lines `a` and `b` in turn, and `cycleBy('copy', …)` the copies of a text with `fit: 'fill'`
 * @property {Value<ColourSlot>} [color]
 * @property {Value<ColourSlot>} [on]  the colour slot the text sits on
 * @property {Value<ColourSlot>} [light]  the alternative to `colour` on `on`
 * @property {Value<'left' | 'centre' | 'center' | 'right'>} [align]  how the lines are aligned across the region
 * @property {Value<'top' | 'middle' | 'bottom'>} [valign]  where the lines sit up and down the region
 * @property {Value<'none' | 'upper'>} [case]  `'upper'` sets capitals
 * @property {Value<number>} [tracking]  extra space between letters, a fraction of the font size
 * @property {Value<number>} [leading]  line spacing, a multiple of the font size
 * @property {Value<number>} [lines]  the most lines; text wraps at spaces, and newlines count as spaces
 * @property {Value<'shrink' | 'none' | 'fill'>} [fit]  `'shrink'` makes text that doesn't fit smaller; `'none'` leaves out the lines beyond `lines`; `'fill'` sets each line as wide as the region, less padding, and stretches the letters until the lines fill its height, whatever `size` and `leading` are
 * @property {Value<number | [number, number]>} [stretch]  how tall for its width a letter is drawn: `1` as the font has it. With `fit: 'fill'`, `[least, most]`, the limits, one number being both (default: `[.85, 1.7]` with `fit: 'fill'`, else `1`)
 * @property {Value<number>} [gap]  with `fit: 'fill'`, the space between two lines, a fraction of the shorter one's height; above −1, a negative one overlapping them
 * @property {Value<number | true | false>} [repeat]  with `fit: 'fill'`, `true` says the text as often as it takes to fill the region; a whole number from 1 to 360, at least so often; `false`, once
 * @property {Value<string[]>} [slight]  with `fit: 'fill'`, words that shouldn't have a line to themselves, such as `['a', 'of', 'the']`, whatever their case and punctuation
 * @property {Value<boolean>} [equal]  with `fit: 'fill'`, `true` shares the region's height equally between the lines, each stretched alone
 * @property {Value<ColourSlot | null>} [bar]  with `fit: 'fill'`, the colour slot of a bar across the whole region behind each line, counted as `colour` is; null for none
 * @property {Value<number>} [pad]  inset, a fraction of the region's shorter side, below .5
 * @property {Value<0 | 90 | 270>} [rotate]  turns the text to run along a tall region
 * @property {Value<'inks' | 'all' | false | null>} [overprint]  `'inks'`: the inks of the lines and bars, every colour slot but `base`, multiply where they overlap; `'all'`: they also multiply with everything under the text
 * @property {string} [anchor]
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 */

/**
 * A layout node that places its child at a position and size within the region. Made by box().
 * @typedef {object} BoxNode
 * @property {'box'} type
 * @property {Point} [at]  the child's top-left corner, as fractions of the region
 * @property {Point} [size]  the child's width and height, as fractions of the region
 * @property {LayoutNode | ValueNode} child  drawn in the box at `at` and `size`
 * @property {string} [anchor]
 * @property {Value<boolean>} [when]
 * @property {Value<number>} [opacity]
 */

/**
 * A layout node that stands round a fill and bends the pattern it is filled with by a perturbation of the library or of the
 * look, over the whole box the pattern is painted in. Nested, the inner is made first. Its strength at 0 draws the fill as it is without
 * the node. It takes no `anchor`, `when` or `opacity`, nor any option of a fill: give them to the fill. Made by perturb().
 * @typedef {object} LayoutPerturbNode
 * @property {'perturb'} type
 * @property {string} name  the perturbation's name, as a pattern's `perturb` takes it
 * @property {PerturbationSettings} [settings]  the settings that differ from its defaults
 * @property {FillNode | LayoutPerturbNode | ValueNode} child  what is bent
 */

/** The options of split(). @typedef {Omit<SplitNode, 'type' | 'axis' | 'parts'>} SplitOptions */
/** The options of fill(). @typedef {Omit<FillNode, 'type' | 'slot' | 'pattern' | 'key'>} FillOptions */
/** The options of around(). @typedef {Omit<AroundNode, 'type' | 'children'>} AroundOptions */
/** The options of edge(). @typedef {Omit<EdgeNode, 'type'>} EdgeOptions */
/** The options of cutout(). @typedef {Omit<CutoutNode, 'type' | 'child'>} CutoutOptions */
/** The options of panels(). @typedef {Omit<PanelsNode, 'type'>} PanelsOptions */
/** The options of border(). @typedef {Omit<BorderNode, 'type'>} BorderOptions */
/** The options of text(). @typedef {Omit<TextNode, 'type'>} TextOptions */
/** The options of box(). @typedef {Omit<BoxNode, 'type' | 'child' | 'at' | 'size'> & Required<Pick<BoxNode, 'at' | 'size'>>} BoxOptions */

/**
 * A value node that gives its values in turn by a count. Made by cycle() and cycleBy().
 * @typedef {object} CycleNode
 * @property {'cycle'} value
 * @property {'column' | 'row' | 'checker' | 'copy' | 'depth' | 'orientation' | 'line'} by  the counter the values turn by
 * @property {any[]} values  the values, in turn
 */

/**
 * A value node that gives a seeded random choice per cell. Made by pick().
 * @typedef {object} PickNode
 * @property {'pick'} value
 * @property {any[]} values  the values chosen from
 */

/**
 * A value node that gives a seeded random number per cell. Made by range().
 * @typedef {object} RangeNode
 * @property {'range'} value
 * @property {number} min  the lower bound, included
 * @property {number} max  the upper bound, not included
 */

/**
 * A value node that gives true with a probability, per cell. Made by chance().
 * @typedef {object} ChanceNode
 * @property {'chance'} value
 * @property {number} probability  from 0 to 1
 */

/**
 * A value node that gives `from + increment ×` a count. Made by step().
 * @typedef {object} StepNode
 * @property {'step'} value
 * @property {number | ValueNode} from  the first value
 * @property {number} increment  added for each count
 * @property {'column' | 'row' | 'checker' | 'copy' | 'depth' | 'orientation' | 'line'} by  the counter `increment` is multiplied by
 */

/**
 * A value node decided once for the whole pattern, not per cell. Made by once().
 * @typedef {object} OnceNode
 * @property {'once'} value
 * @property {any} of  the value decided
 * @property {string} [key]  nodes with the same key share the decision
 */

/**
 * A value node decided once per lattice cell and key. Made by shared().
 * @typedef {object} SharedNode
 * @property {'shared'} value
 * @property {any} of  the value decided
 * @property {string} key  nodes in the same cell with the same key get the same value
 */

/**
 * A value node that gives a number divided by how many copies a built shape's part has. Made by among().
 * @typedef {object} AmongNode
 * @property {'among'} value
 * @property {number | ValueNode} of  the number shared among the copies
 */

/**
 * A value node that gives one of the item's params. Made by param().
 * @typedef {object} ParamNode
 * @property {'param'} value
 * @property {string} name  the param's name in the item's `params`
 * @property {any} [otherwise]  the value when the item doesn't give the param
 */

/**
 * A value node that gives the entry of a table chosen by one of the item's params. Made by lookup().
 * @typedef {object} LookupNode
 * @property {'lookup'} value
 * @property {string} name  the param's name in the item's `params`
 * @property {Record<string, any>} values  the entries: each key a value of the param, as text, each value its entry
 * @property {any} [otherwise]  the entry when the param is missing or matches no key
 */

/**
 * A value node that gives the entry of a table for the item's variant. Made by byVariant().
 * @typedef {object} ByVariantNode
 * @property {'byVariant'} value
 * @property {Record<string, any>} values  the entries: each key one of the look's variants, each value its entry
 * @property {any} [otherwise]  the entry of the variants `values` leaves out; without it, `values` has an entry for every variant
 */

/**
 * A value node that gives the entry of a table for the value the design holds for one of the look's `choices`; without
 * `values`, the value itself, as a name. Made by byChoice().
 * @typedef {object} ByChoiceNode
 * @property {'byChoice'} value
 * @property {string} name  the choice's name in the look's `choices`
 * @property {Record<string, any>} [values]  the entries: each key one of the choice's values, each value its entry (default: each value itself)
 * @property {any} [otherwise]  the entry of the values `values` leaves out; without it, `values` has an entry for every value
 */

/**
 * A value node that gives `then` when two of the design's colours stand far enough apart, else `otherwise`. Made by
 * byContrast().
 * @typedef {object} ByContrastNode
 * @property {'byContrast'} value
 * @property {ColourSlot} role  a colour slot of the look
 * @property {Record<string, number>} against  one other colour slot, and the WCAG contrast ratio from 1 to 21 at which `then` is given, such as `{ "ink": 9 }`
 * @property {any} then  the entry when the contrast between the two colours is at least the ratio
 * @property {any} otherwise  the entry when it is less
 */

/**
 * A shape as path commands in a box from -.5 to .5 on each axis, x to the right and y down; the first command is `M`.
 * @typedef {Array<[string, ...number[]]>} ShapeCommands
 */

/**
 * A shape built from other shapes, `{ parts: [ … ] }`: each part is placed in the box, and joined to the shape so far or cut
 * from it, in order.
 * @typedef {object} BuiltShape
 * @property {ShapePart[]} parts
 */

/**
 * One part of a built shape.
 * @typedef {object} ShapePart
 * @property {Value<string>} shape  a shape's name
 * @property {[Value<number>, Value<number>] | Value<[number, number]>} [at]  the part's centre, as fractions of the box from its top-left corner
 * @property {Value<number | [number, number]> | [Value<number>, Value<number>]} [size]  a fraction of the box, or [w, h]
 * @property {Value<number>} [rotate]  degrees about the part's centre
 * @property {Value<'x' | 'y' | false>} [mirror]  flips the part across its centre
 * @property {Value<boolean>} [cut]  true cuts the part from the area; false joins it
 * @property {Value<boolean>} [when]  false leaves the part out
 * @property {Value<number>} [copies]  how many times the part is drawn, from 1 to 360, each copy turned a further 1/copies of a turn about the box's centre
 * @property {boolean} [own]  true draws the random values of the built shape it names for this part alone
 * @property {string} [key]  names the part for its random values
 */

/**
 * A look's own shapes, an object: each key a shape's name, used wherever a shape is named (a `shape` node's `kind`, a cutout's
 * `shape`, `motifs`, `windows`), each value the shape, such as `{ "kite": [['M', 0, -.5], ['L', .35, 0], ['L', 0, .5],
 * ['L', -.35, 0], ['Z']] }`. A shape is either path commands or built from other shapes.
 * @typedef {Record<string, ShapeCommands | BuiltShape>} UserShapes
 */

/**
 * One variant of a look: settings of its own, in place of the look's. What it leaves out is the look's, and so is
 * everything else.
 * @typedef {object} Variant
 * @property {Record<string, ColourRole | null>} [roles]  colour roles, laid over the look's: each replaces the look's role of that name, null takes the role away, and a new name is added after the others
 * @property {string[]} [patterns]  the patterns its designs choose from, a list of names from the look's
 * @property {Record<string, string[]>} [slots]  the patterns a slot may choose from, laid over the look's slot by slot; a list of the look's loses the patterns the variant leaves out
 * @property {VariantPalette} [palette]  its colours
 */

/**
 * The colours of a Variant, chosen from the look's palette.
 * @typedef {object} VariantPalette
 * @property {string[]} [colours]  the colours its designs use, a list of names from the look's (`colors` is accepted)
 */

/**
 * The options of a call that takes a design without its item.
 * @typedef {object} VariantOption
 * @property {string | null} [variant]  the design's variant, in a look with variants (default: the look's `defaultVariant`); ignored in a look without
 */

/**
 * A look: the argument to `createGenerator`.
 * @typedef {object} GeneratorConfig
 * @property {Palette} [palette]  the colours designs are drawn in; without one, a look is laid out but not drawn
 * @property {Record<string, LayoutNode | Record<string, LayoutNode>>} layouts  the layouts: each key a layout's name, each value a layout node, or an object of alternatives, such as `{ "left": …, "right": … }`, one of which each design records
 * @property {string[] | Record<string, true | PatternNode | { pattern: PatternNode, choice: boolean }>} [patterns]  the patterns designs may use: a list of built-in names, such as `["dots", "zigzag"]`, or an object, each key a pattern's name, each value `true` (the built-in pattern), a pattern node or `{ pattern, choice }` (default: every built-in pattern this generator can draw, leaving out open ones when there are no motifs and ones that use colour slots the look lacks)
 * @property {string[]} [motifs]  shapes that fill open patterns' motif
 * @property {string[]} [windows]  shapes a cutout may take from the design (default: `motifs`, without bar, arc, band and lens)
 * @property {Record<string, Font>} [fonts]  the fonts `text` nodes set text in: each key a font's name, each value a font from loadFont
 * @property {Record<string, string[]>} [slots]  the patterns a slot may choose from: each key a pattern slot, each value a list of patterns, such as `{ "trim": ["dots", "zigzag"] }`
 * @property {Record<string, Perturbation>} [perturbations]  the look's own perturbations, which `perturb` applies as it does the library's: each key a perturbation's name, each value `{ settings, moves }`
 * @property {UserShapes} [userShapes]  the look's own shapes
 * @property {Record<string, ColourRole>} [roles]  the colour slots, chosen in the order written: each key a slot's name, each value a hex colour, the same in every design, or how each design's is chosen, such as `{ "from": ["cream", "sand"], "against": { "ink": 5 } }` (default: `base`, `a`, `b`, `c`, `contrast` and `ink`, black, the middle four at least 1.5 against `base`)
 * @property {boolean} [spread]  spreads choices evenly over the series
 * @property {Record<string, [number, number]>} [sizes]  the size each layout is drawn at, unless the item or the call gives one: each key a layout's name, each value its `[width, height]`
 * @property {Record<string, Design | FixedInVariant>} [fixed]  the designs layouts are drawn with on every item: each key a layout's name, each value a design; items' designs don't choose the slots only such layouts reach, or their alternatives. In a look with variants, a value is `{ variant, design }`, or a design for `defaultVariant`
 * @property {Record<string, string[]>} [choices]  choices with names, one value of each for every design: each key a choice's name, each value the list of its values, such as `{ "treatment": ["black", "duo"] }`, read with byChoice
 * @property {Record<string, Variant>} [variants]  kinds of item with settings of their own: each key a variant's name, each value the settings it has in place of the look's; an item names its own as `variant`.
 * @property {string} [defaultVariant]  the variant of an item that names none; without it, such an item is refused
 * @property {string} [moquette]  the major.minor version of moquette the look's designs were approved under, such as "0.5"
 */

/**
 * Options of createGenerator.
 * @typedef {object} CreateGeneratorOptions
 * @property {boolean} [upgrading]  make the generator for a look whose `moquette` names another version, which is otherwise refused (default false)
 */

/**
 * The choices for one item. JSON-serialisable; drawing the same design again gives identical output. A design without
 * colours holds only layout choices (`windows`, `layouts`, `seed` and `choices`): in a look with a palette, its item is a draft with
 * those choices pinned; in a look without a palette, every design is one, and is whole.
 * @typedef {object} Design
 * @property {Record<string, string>} [colours]  role → colour name, for each of the look's roles whose colour is chosen; an entry for a role the look lacks is kept and not drawn, and a role without one is drawn with a colour chosen from the seed. With `colours` and no `patterns`, a design is a draft that keeps them
 * @property {string} [base]  in a design stored before 0.5, which has no `colours`: the colour of the role `base`
 * @property {string[]} [accents]  in such a design, the colours of the roles `a`, `b`, `c` … in turn
 * @property {Record<string, string>} [patterns]  pattern slot → pattern name ("dots", or "tiles(triangle)" for an open pattern)
 * @property {Record<string, string>} [windows]  window slot (e.g. "window") → shape name, for cutouts shaped by the design
 * @property {Record<string, string>} [layouts]  layout name → chosen alternative, for layouts that have alternatives
 * @property {Record<string, string> | null} [choices]  the look's named choices → the value of each; a choice left out is drawn as its first value
 * @property {number} seed  integer seed for all other numbers (layout proportions, pattern details)
 * @property {string} [contrast]  in such a design, the colour of the role `contrast`
 */

/**
 * An image in an item's `content`: a string, a path beside the collection or a URL, or `{ src, show, darkness }`: the image;
 * the part of it every cutout shows as large as fits in its outline (whole, in a cutout with `fit: 'contain'`), and every
 * relief covers its region with; and how dark it is, for the patterns that read it as a relief. `{ src }`, or `show: null`,
 * is the string `src`.
 * @typedef {object} ImagePart
 * @property {string} src  the image: a path beside the collection or a URL, as a string in `content` is; with a `show`, a
 *   path or a `data:` URL, whose size draw reads from its bytes
 * @property {[number, number, number, number] | null} [show]  the part, `[x, y, width, height]`: fractions of the image's
 *   width and height from its top-left; `x` and `y` at least 0, `width` and `height` above 0, `x + width` and
 *   `y + height` at most 1. `[0, 0, 1, 1]` is the whole image
 * @property {ImageDarkness | null} [darkness]  how dark the image is, as `toDarkness` gives it; draw needs it where a
 *   pattern reads the image as a relief, and reads it nowhere else
 */

/**
 * How dark an image is, cell by cell. toDarkness makes it from the image, and the `moquette darkness` command in a
 * collection's file.
 * @typedef {object} ImageDarkness
 * @property {[number, number]} size  the width and height in pixels of the image measured; only their proportions are used
 * @property {number} columns  cells across the width
 * @property {string} cells  a character a cell, row by row from the top-left, at most 32,768 of them: 0-9, A-Z, a-z, - and _
 *   stand for 0, white or transparent, to 63, black
 */

/**
 * The options of `toDarkness`.
 * @typedef {object} DarknessOptions
 * @property {number} [across]  cells along the image's shorter side, a whole number from 8 to 128 (default 64); fewer where the image would have more than 32,768 cells
 * @property {string | URL | Response | ArrayBuffer | Uint8Array} [wasm]  resvg's WebAssembly file, as `toPng` takes it
 */

/**
 * One item of a collection: its information and, once composed, its design. Every field but `id` is optional, and `null`
 * counts as absent; any other key is refused.
 * @typedef {object} Item
 * @property {string} id  the item's identity, unique in the collection, e.g. a post's slug; an item without a stored design
 *   is composed from it
 * @property {string | null} [variant]  the item's variant, one of the look's `variants`; without one, the look's `defaultVariant`; a look without variants doesn't read it
 * @property {Record<string, string> | null} [text]  field → text, set by the layout's `text` nodes
 * @property {Record<string, string | ImagePart> | null} [content]  image name → a path beside the collection (`images/a.png`, read with draw's `images`) or a URL (with a scheme, or starting with `/`), or `{ src, show, darkness }` with the part to show and the numbers a relief reads; shown in the cutouts whose `content` names it; a path with a `..` segment or a backslash is refused
 * @property {Record<string, any> | null} [params]  values for param() in the layouts
 * @property {Record<string, [number, number]> | null} [sizes]  layout name → [width, height] to draw this item at; in place of the look's `sizes`
 * @property {any} [data]  the application's own; kept and not read
 * @property {Design | null} [design]  the item's design; an item without one is a draft, given one by compose
 */

/**
 * A series as data: its items in the series' order. The order is the list's; nothing else stores it. A collection is JSON:
 * parseCollection reads it, formatCollection writes it, and checkCollection checks its shape.
 * @typedef {Item[]} Collection
 */

/**
 * Options of a generator's compose.
 * @typedef {object} ComposeOptions
 * @property {boolean} [strict]  throw, naming every item without a design (in a look with a palette, also every item whose design holds only layout choices), in place of composing (default false)
 */

/**
 * What a generator's compose returns.
 * @typedef {object} ComposeResult
 * @property {Collection} collection  a new collection: every item that had no design has one; the others are the items given
 * @property {string[]} added  the ids of the items given designs, in the series' order
 */

/**
 * A part of a design that a generator's options can keep: `colours` (every role's), one role's colour, such as `colours.base`, `patterns`, `windows`,
 * `layouts`, `seed`, `choices` (every named choice) or one named choice, such as `choices.treatment`. `colors` is accepted for `colours`.
 * @typedef {'colours' | 'colors' | 'patterns' | 'windows' | 'layouts' | 'seed' | 'choices' | `choices.${string}` | `colours.${string}`} DesignPart
 */

/**
 * Options of a generator's options.
 * @typedef {object} OptionsOptions
 * @property {number} [count]  the most designs to return, a whole number from 1 (default 6)
 * @property {number} [roll]  a whole number; another roll gives another set of designs (default 0)
 * @property {DesignPart[]} [keep]  parts that are the same in every design, taken from `current`, else from the item's stored design; a named choice the look doesn't have is refused, and one the item's variant doesn't reach keeps nothing
 * @property {Design | null} [current]  a design to keep parts from in place of the item's stored design, e.g. one not stored yet; it must pass check
 * @property {number | null} [at]  for a new item, its place from 0, before the item now at that place (default: the end); refused for an item in the collection
 * @property {string | null} [variant]  for a new item in a look with variants, its variant (default: the look's `defaultVariant`); refused for an item in the collection
 */

/**
 * Options of a generator's choose.
 * @typedef {object} ChooseOptions
 * @property {number | null} [at]  for a new item, its place from 0 (default: the end); refused for an item in the collection
 * @property {string | null} [variant]  for a new item in a look with variants, its variant (default: the look's `defaultVariant`), stored on the item when given; refused for an item in the collection
 */

/**
 * Options of a generator's changes.
 * @typedef {object} ChangesOptions
 * @property {Record<string, Array<[number, number]>>} [sizes]  layout name → sizes [width, height] at which both generators also draw every item, besides the size each resolves (the item's `sizes[layout]`, else its own look's)
 */

/**
 * A layout one of the two generators changes or changesSince compares can't draw, or an item's whole design.
 * @typedef {object} ChangeError
 * @property {string} [layout]  the layout; left out when the generator can't draw the item's design at all, which stands for every layout
 * @property {string} error  why, beginning with the generator that fails: "the current look" or "the new look" (changes), "the previous version" or "this version" (changesSince); for a layout, at the first size it fails at
 */

/**
 * A layout's fixed design in a look with variants.
 * @typedef {object} FixedInVariant
 * @property {string} [variant]  the variant the layout is drawn in, on every item (default: the look's `defaultVariant`)
 * @property {Design} design
 */

/**
 * What changes and changesSince list for the layouts compared once, not per item: those with a fixed design in both looks
 * (changes) or in this generator's look (changesSince).
 * @typedef {object} FixedChange
 * @property {string[]} layouts  the layouts whose drawings differ, including, for changes, those the new generator has no size for
 * @property {ChangeError[]} errors  the layouts a generator can't draw, at most one error for each layout and generator
 * @property {string[]} unsized  the layouts not compared because the current generator's look, the stored items and the options' `sizes` give them no size
 */

/**
 * One item listed by a generator's changes, named by its id: at least one of its lists has an entry.
 * @typedef {object} LookChange
 * @property {string} id  the item's id
 * @property {string[]} layouts  the layouts whose drawings differ, including those the new generator doesn't have or has no size for
 * @property {ChangeError[]} errors  the layouts a generator can't draw, at most one error for each layout and generator; or one error without `layout` for each generator that can't draw the item's design at all, and then `layouts` and `unsized` are empty
 * @property {string[]} unsized  the layouts not compared because the item, the current generator's look and the options' `sizes` give them no size
 * @property {Problem[]} problems  the item's problems against the new look, as its `problems` gives them; when the new look
 *   can't check the item's design, against its layouts as a whole, as for a draft
 */

/**
 * The result of a generator's changes.
 * @typedef {object} LookChanges
 * @property {FixedChange} fixed  the layouts both looks give a fixed design; its lists are empty when no item has a stored design
 * @property {LookChange[]} items  the items listed, in the series' order
 */

/**
 * Options of a generator's changesSince.
 * @typedef {object} ChangesSinceOptions
 * @property {Record<string, Array<[number, number]>>} [sizes]  layout name → sizes [width, height] at which both generators also draw every item, besides the size this generator resolves (the item's `sizes[layout]`, else the look's)
 */

/**
 * One item listed by a generator's changesSince, named by its id: at least one of its lists has an entry.
 * @typedef {object} VersionChange
 * @property {string} id  the item's id
 * @property {string[]} layouts  the layouts whose drawings differ, in the order of this generator's layouts
 * @property {ChangeError[]} errors  the layouts a generator can't draw, at most one error for each layout and generator; or one error without `layout` for each generator that can't draw the item's design at all, and then `layouts` and `unsized` are empty
 * @property {string[]} unsized  the layouts not compared because the item, this generator's look and the options' `sizes` give them no size
 */

/**
 * The result of a generator's changesSince.
 * @typedef {object} VersionChanges
 * @property {FixedChange} fixed  the layouts this generator's look gives a fixed design; its lists are empty when no item has a stored design
 * @property {VersionChange[]} items  the items listed, in the series' order
 */

/**
 * The result of a generator's refit.
 * @typedef {object} RefitResult
 * @property {Collection} collection  a new collection, with every stored design one the generator can draw
 * @property {string[]} renewed  the ids of the items given new designs, in the series' order
 */

/**
 * Values of one drawing. They apply to that drawing only and aren't stored. `content`, `params` and `text` are plain
 * objects, laid over the item's field by field: a field given here replaces the item's, a field given as `null` is left
 * out of this drawing, and the item's other fields are kept. Only their own properties are read.
 * @typedef {object} DrawOptions
 * @property {[number, number] | null} [size]  [width, height] of this drawing (default: the item's `sizes[layout]`, else the look's `sizes[layout]`)
 * @property {string} [id]  id prefix, to keep two copies of a drawing on one page apart
 * @property {Record<string, string | ImagePart | null> | null} [content]  image name → a path beside the collection, a URL or `{ src, show, darkness }`, shown in the cutouts whose `content` names it; a value replaces the item's whole, `show` included
 * @property {Record<string, any> | null} [params]  values for param() in the layout; a number must be a number, not text such as "0.5"
 * @property {Record<string, string | null> | null} [text]  field → text, set by the layout's `text` nodes
 * @property {(path: string) => Uint8Array | string | { href: string, size: [number, number] }} [images]  reads a path beside the collection the drawing shows, once a drawing: its bytes (PNG, JPEG or GIF), written as a `data:` URL; a URL written as the href; or `{ href, size }`, the URL and the image's [width, height] in pixels. For an image with a `show`, or in a cutout with `fit: 'contain'`, its size is read from the bytes' header, or given as `size`; a plain URL throws. Without it, a path throws
 * @property {boolean} [inner]  return the drawing without its `<svg>` wrapper
 * @property {string} [preserveAspectRatio]  set on the `<svg>` element
 * @property {number} [minCell]  subdivide and a ref to a pattern that refers to itself stop at a cell smaller than twice this, in pixels (default 1)
 * @property {boolean} [placeholders]  draw a drawing that misses required fields instead of throwing: missing text as the field's name in its node's style, a missing image as its cutout's outline; a missing required param still throws (default false)
 * @property {boolean} [paintText]  `false` leaves the text nodes' glyphs and their `<defs>` out of the drawing; the rest of the SVG, ids included, is the same (default true)
 */

/**
 * The options of `toPng`.
 * @typedef {object} PngOptions
 * @property {number} [width]  PNG width in pixels, a whole number above 0; the height keeps the SVG's aspect ratio (default: the SVG's `width`)
 * @property {string | URL | Response | ArrayBuffer | Uint8Array} [wasm]  resvg's WebAssembly file, `@resvg/resvg-wasm/index_bg.wasm`; required in a browser, read from disk in Node, Bun and Deno; used on the first call only
 * @property {(href: string) => Promise<Uint8Array>} [images]  the bytes of an `<image>`'s href, for any href but a `data:` URL (default: `http(s)` with `fetch`, file paths and `file:` URLs from disk; in a browser, `fetch` relative to the page)
 */

/**
 * @typedef {object} Box
 * @property {number} x
 * @property {number} y
 * @property {number} w
 * @property {number} h
 * @property {Matrix} [transform]  in a cutout with `rotate` or `mirror`, the matrix that puts the box on the page
 */

/**
 * @typedef {object} DrawResult
 * @property {string} svg  the SVG (or its contents, with `inner`)
 * @property {Record<string, Box>} anchors  the boxes of regions the layout named with `anchor`
 * @property {Problem[]} problems  with `placeholders`, the required fields this drawing reaches that are missing; otherwise `[]`
 */

/**
 * Options of a generator's geometry: as draw's, laid over the item's fields for this geometry only.
 * @typedef {object} GeometryOptions
 * @property {[number, number] | null} [size]  [width, height] (default: the item's `sizes[layout]`, else the look's `sizes[layout]`)
 * @property {Record<string, string | ImagePart | null> | null} [content]  image name → a path beside the collection, a URL or `{ src, show, darkness }`; a `show` doesn't change what geometry places
 * @property {Record<string, any> | null} [params]  values for param() in the layout
 * @property {Record<string, string | null> | null} [text]  field → text, set by the layout's `text` nodes
 */

/**
 * Options of a generator's textColour: colour slots, as a `text` node's options of the same names.
 * @typedef {object} TextColourOptions
 * @property {string} on  the slot the text sits on
 * @property {string} [colour]  the text's colour (default ink)
 * @property {string} [color]  `colour`, in American spelling
 * @property {string} [light]  the colour used instead when it contrasts more with `on` (default base)
 * @property {string | null} [variant]  the design's variant, in a look with variants (default: the look's `defaultVariant`)
 */

/**
 * One line of a text node, as set in its font: the text (after `case`) and its box from cap height to baseline, turned
 * with the node's `rotate`.
 * @typedef {object} TextLine
 * @property {string} text
 * @property {[number, number, number, number]} box  [x, y, width, height]
 * @property {number} [fontSize]  in a text with `fit: 'fill'`, the line's font size, in px
 * @property {number} [stretch]  in a text with `fit: 'fill'`, how much taller than at `fontSize` its letters are drawn, upwards from the baseline
 * @property {string} [colour]  the line's `colour`, a colour slot, when the node's counts lines or copies
 * @property {number} [copy]  in a text with `fit: 'fill'` said more than once, which repeat the line is in: `1` in the second copy, and none in the first
 */

/**
 * One node a layout places. `path` is the list of keys that locate the node in the look, e.g.
 * `["layouts", "sleeve", "right", "parts", 0, 1]`; it is not a stable id. `box` is the region the node is drawn in; for a
 * `box` node, the box it places its child in; for a cutout, its size box, as its anchor: a square, or the rectangle a
 * `size` of `[w, h]` or `'auto'` gives. With `size: 'auto'`, a cutout with no text to go round has a box of no size and an
 * `outline` of `""`, with no regions inside it, and a text in it is set in the cutout's region but its box is that of any
 * child. A cutout's child is a region of
 * its own (its path ends in `"child"`), clipped by the cutout's outline. When the item gives the image the cutout's
 * `content` names, the child isn't drawn: its box is the cutout's 1.2 × `size` box, whatever the child is, with no regions
 * inside it; with a part (`show`), draw writes the image larger and the outline clips it, and the box is still the
 * 1.2 × `size` box. With `fit: 'contain'` the regions are those of the child behind the image, as without it; the image's
 * place isn't given, as geometry reads no image. A lookup that chooses no child for the item's params gives no child
 * region behind an image that covers the cutout. Otherwise a `fill` child has the 1.2 × `size` box its pattern is painted
 * in, and any other child the outline's bounding box, with the regions inside it. Nothing inside a pattern has a region.
 * A node a lookup chooses has a path through the lookup's `values` and its key, or through `otherwise`, e.g.
 * `[…, "child", "values", "12"]`; the lookup has no region of its own. A node a byVariant, a byChoice or a byContrast chooses has such a path too.
 * In a cutout with `rotate` or `mirror`, boxes, lines and outlines, the cutout's own included, are given before the turn,
 * and `transform` puts them on the page.
 * Numbers are rounded to 2 decimal places, a `transform`'s and a `stretch` to 6.
 * @typedef {object} Region
 * @property {Array<string | number>} path
 * @property {string} type  the node's type: split, fill, solid, over, edge, cutout, panels, border, anchor, text or box
 * @property {string} [slot]  as the node names it
 * @property {string} [pattern]  the pattern a `fill` or `border` places directly, its name resolved. A name given by a value is left out when the node's `when` is false, and for a fill behind an image that covers its cutout when the item's params don't give it
 * @property {[number, number]} [grid]  a `fill`'s grid, `[columns, rows]`, resolved: its lines divide `box` evenly. One given by a value is left out as `pattern` is
 * @property {Array<string | { pattern?: string }>} [slots]  as a `panels` node names them, a pattern placed directly as `{ pattern }`, as above
 * @property {string} [field]  as the node names it
 * @property {string} [content]  as the node names it
 * @property {string} [shape]  the shape drawn, by name; left out for a window, and where a value gives it and `when` is false
 * @property {[number, number, number, number]} box  [x, y, width, height]
 * @property {TextLine[]} [lines]  a text node's lines; `[]` when it sets nothing
 * @property {string} [font]  a text node's font, as its name in the look's `fonts`; given when the node sets text
 * @property {number} [fontSize]  a text node's fitted font size, in px; given when the node sets text, except with `fit: 'fill'`, whose lines have their own
 * @property {number} [stretch]  how much taller than at `fontSize` a text node's letters are drawn, when that isn't 1; a text with `fit: 'fill'` gives it for each line
 * @property {0 | 90 | 270} [rotate]  a text node's rotation: which edge of each line's box is its baseline
 * @property {string} [outline]  a cutout's outline, as SVG path data
 * @property {Matrix} [transform]  in a cutout with `rotate` or `mirror`, the matrix that puts the region on the page
 * @property {true} [missing]  a required text field or image the item doesn't give: the lines are the field's name, as
 *   draw's placeholders set it
 * @property {false} [when]  the node's `when` is false: the box is the one it would have had, and no regions inside it follow
 */

/**
 * What a generator's geometry returns.
 * @typedef {object} Geometry
 * @property {[number, number]} size  [width, height]
 * @property {string | null} alternative  the alternative drawn, or null for a layout without alternatives
 * @property {Record<string, Box>} anchors  the boxes of regions the layout named with `anchor`, as draw gives them
 * @property {Problem[]} problems  the required text fields and images the layout reaches that are missing
 * @property {Region[]} regions  every node placed, in the order draw walks them: each node before the nodes inside it
 */

/**
 * A problem of an item against a look. `missing`: a required field a layout reaches that the item (and draw's options)
 * don't give. `unmatched`: a param whose value matches no key of a lookup without `otherwise` that a layout reaches.
 * `unread`: a field of the item's text, content or params that no layout reads. The item's variant is a problem of the kind
 * `variant`, with the field `variant`: `missing` when it names none and the look has no `defaultVariant`, `unmatched` when
 * the look doesn't have it, `unread` in a look without variants.
 *
 * `from` and `against`: a colour of the item's design that its role in the look doesn't allow, `from` when the role's `from`
 * doesn't list it, `against` when it has too little contrast with another role's colour. The item draws with it.
 * @typedef {object} Problem
 * @property {string} item  the item's id
 * @property {string} [layout]  for a missing or unmatched field, the layout that reads it
 * @property {string} [alternative]  for a missing or unmatched field of a layout with alternatives, the alternative the
 *   design draws
 * @property {'text' | 'content' | 'params' | 'variant' | 'colour'} kind
 * @property {string} field  for a colour, its role
 * @property {any} [value]  for an unmatched param or variant, its value; for a colour, its name
 * @property {'missing' | 'darkness' | 'unmatched' | 'unread' | 'from' | 'against'} problem  `darkness`: the item has the image, but not
 *   the numbers a relief reads
 * @property {string} [against]  for `against`, the role the colour has too little contrast with
 * @property {number} [needs]  for `against`, the least contrast the look gives
 * @property {number} [contrast]  for `against`, the contrast the colour has, rounded down to two decimals
 */

/**
 * One field a layout reads. A text field is required unless every text node reading it is optional; an image, when a
 * cutout naming it has no child; a param, unless every read (param() or lookup()) has `otherwise`. What a cutout's child
 * reads is listed as any other read; an item that gives an image that covers the cutout doesn't need it for that child.
 * @typedef {object} FieldRead
 * @property {boolean} required
 * @property {true} [darkness]  for an image a pattern reads as a relief, so that it needs its `darkness`
 * @property {any} [default]  for a param that isn't required, its `otherwise`, when every read gives the same constant;
 *   never given for a param a lookup with `otherwise` reads
 * @property {string[]} [values]  for a param a lookup reads, the keys of every lookup reading it, each once: whole numbers
 *   from 0 written plainly first, ascending, then the rest in the order given
 * @property {true} [closed]  for a param every read of which is a lookup without `otherwise`: `values` are all the look
 *   accepts
 */

/**
 * The fields one alternative of a layout reads, by kind, each in the look's order.
 * @typedef {object} AlternativeReads
 * @property {Record<string, FieldRead>} text  text field → read
 * @property {Record<string, FieldRead>} content  image name → read
 * @property {Record<string, FieldRead>} params  param name → read
 */

/**
 * What a layout reads from an item: every field it can reach, in any alternative and in any pattern its slots can choose
 * or it places directly, by kind, in the look's order. A field is required if any alternative requires it. `size` is the
 * look's `sizes[layout]`, or null; `alternatives` gives each alternative's reads, `{}` for a layout without them;
 * `variants`, each variant's, what the layout reads of its items, `{}` in a look without them, the rest covering every
 * variant. A layout with a fixed design reads nothing.
 * @typedef {AlternativeReads & { size: [number, number] | null, alternatives: Record<string, AlternativeReads>, variants: Record<string, AlternativeReads> }} LayoutReads
 */

/**
 * The names a generator accepts in a design.
 * @typedef {object} Vocabulary
 * @property {string[]} colours  `[]` in a look without a palette
 * @property {string[]} patterns  every pattern a design can choose, open ones once per shape; `[]` in a look without a palette
 * @property {string[]} motifs
 * @property {string[]} windows
 * @property {string[]} layouts
 * @property {string[]} fonts
 * @property {{ patterns: string[], windows: string[] }} slots  the pattern slots and window slots items' designs choose: those the layouts use, but for those only layouts with a fixed design reach
 * @property {Record<string, string[]>} choices  the look's named choices, each with its values; `{}` in a look without them
 * @property {string[]} perturbations  the perturbations `perturb` takes: the library's, then the look's own
 * @property {string[]} variants  the look's variants, `[]` in a look without them; in a look with them, the other lists cover every variant
 */

/**
 * What createGenerator returns.
 * @typedef {object} Generator
 * @property {(collection: Collection, options?: ComposeOptions) => ComposeResult} compose  gives every item without a design one (in a look with a palette, also every item whose design holds only layout choices, with those choices pinned), composed after the items before it; reads each item's `id` and `design` only, and its `variant` in a look with variants, and doesn't change the collection given
 * @property {(collection: Collection, id: string, options?: OptionsOptions) => Design[]} options  up to `count` distinct designs for one item, each composed after the items before it; the same arguments give the same designs, and nothing is stored; throws "the look has no palette" in a look without one
 * @property {(collection: Collection, id: string, design: Design, options?: ChooseOptions) => Collection} choose  a new collection with `design` stored on the item; a new id is added at `at`, the end by default; an item whose design lacks `patterns`, such as one that holds only some colours, is a draft, which compose gives the rest; throws if the design doesn't pass check
 * @property {(collection: Collection, next: Generator, options?: ChangesOptions) => LookChanges} changes  the stored items whose drawings `next`, a generator with a changed look, would change (their geometry, when either look has no palette), as `{ fixed, items }`: for each listed item, the layouts that differ, those either can't draw and those with no size, and its problems; `fixed` lists the same for the layouts both looks give a fixed design, compared once when the collection holds a stored design; changes nothing
 * @property {(collection: Collection, previous: Generator, options?: ChangesSinceOptions) => VersionChanges} changesSince  the stored items whose drawings differ between `previous`, a generator from the version of moquette their designs were drawn with (0.2 or later), made from the look as that version drew it, and this generator, made from the same look with the edits this version needs, if any, each drawn as stored in every layout at the size this generator resolves and at each size in `options.sizes` (their geometry, in a look without a palette), as `{ fixed, items }`: for each listed item, the layouts that differ, those either can't draw and those with no size; `fixed` lists the same for the layouts this look gives a fixed design, compared once when the collection holds a stored design; skips drafts and, in a look with a palette, designs of layout choices only; throws for a 0.1 generator; changes nothing
 * @property {(collection: Collection) => RefitResult} refit  applies a look change (throws "the look has no palette" in a look without one): leaves a design of layout choices only as it is, keeps every stored design this generator can draw, storing the choices filled in for slots it lacks, the first value of each named choice it lacks and the colour drawn for each role it lacks, and gives a new design, composed in its place, to each it can't draw, keeping every choice it accepts
 * @property {(item: Item, layout: string, options?: DrawOptions) => DrawResult} draw  render an item with its design into a named layout, filling a pattern slot or window slot the design lacks from its seed; throws, naming the item, if it has no design, a design of layout choices only, or no size for the layout; throws, naming the item, the layout and every field, with `error.problems`, if a required field the drawing reaches is missing (with `placeholders`, only a param), or a param matches no entry of a lookup it reaches (with `placeholders` too); throws, naming the item, the image and the path, for a path beside the collection that `images` doesn't read (no `images`, an error, nothing, or bytes that aren't PNG, JPEG or GIF), for an image with a `show` whose size it can't read (a plain URL from `images`, a header it can't read, a JPEG whose EXIF orientation isn't 1, a `data:` URL that isn't PNG, JPEG or GIF), and for a value in `options.content` checkCollection would refuse; in a look with variants, throws, naming the item and listing the variants, if the item names none and the look has no `defaultVariant`, or names one the look doesn't have; throws, naming the key, if options has a key draw doesn't have; throws "the look has no palette" in a look without one
 * @property {(item: Item, layout: string, options?: GeometryOptions) => Geometry} geometry  what a layout places for an item, as data, without drawing: each region with its box, text lines and cutout outlines, the anchors and the alternative drawn; equal to draw with `placeholders: true`; reads only the design's layout choices and needs no palette; throws, naming the item, if it has no design or no size for the layout, and if a required param is missing or a param matches no entry of a lookup on a layout node it reaches, and, as draw does, for the item's variant; throws, naming the key, if options has a key geometry doesn't have
 * @property {(design: Design, options?: VariantOption) => Record<string, string>} colours  the colour slot → hex map draw paints a design with, one for each of the look's roles; in a look with variants, those of `options.variant`, or `defaultVariant`, and throws if there is neither; throws if the design doesn't pass check or holds only layout choices; throws "the look has no palette" in a look without one
 * @property {(options?: VariantOption) => Record<string, string | string[]>} roles  what each colour role can have: a role that is a hex colour, that colour; any other, the names of the palette's colours some design can have there; in a look with variants, the roles of `options.variant`, or `defaultVariant`, and throws if there is neither; throws "the look has no palette" in a look without one
 * @property {(design: Design, options: TextColourOptions) => string} textColour  the hex colour a `text` node with the same `on`, `colour` and `light` draws in: `colour` (default ink), or `light` (default base) if that contrasts more with `on`; throws if `on` is missing, if options has another key or both `colour` and `color` or a value isn't a colour slot, if the design doesn't pass check or holds only layout choices; throws "the look has no palette" in a look without one
 * @property {(item: Item) => Problem[]} problems  the item's missing fields and unmatched params, layout by layout, and the fields no layout reads; an item with a design is checked against what its design reaches, a draft against what its params reach in every alternative of each layout and every pattern its slots allow, and a design of layout choices only, in a look with a palette, against what its params reach in the alternative it names; a cutout's child is reached only when the item doesn't give the cutout's image; throws if the item's design doesn't fit
 * @property {Record<string, LayoutReads>} reads  layout name → what it reads from an item
 * @property {(design: Design, options?: VariantOption) => Design} check  returns the design; throws if it names a colour, pattern, shape or layout the generator doesn't have, if two of its roles have the same colour, or if it holds both `colours` and any of `base`, `accents` and `contrast`. A pattern for a slot items' designs don't choose isn't read. A design may lack a pattern slot or window slot the generator has; draw fills it from the design's seed. A design without colours, and any design in a look without a palette, is checked for its layout choices only. In a look with variants, the design is checked against `options.variant`, or `defaultVariant`: its roles' colours and the patterns of the slots the variant reaches; throws, listing the variants, if there is neither
 * @property {(name: string) => string} hex  a palette colour's hex value; throws "the look has no palette" in a look without one
 * @property {Vocabulary} vocabulary
 */

/**
 * A font loaded with loadFont. Text is set from its outlines.
 * @typedef {object} Font
 * @property {'moquette-font'} kind
 * @property {string} name
 * @property {number} unitsPerEm
 * @property {number} ascender
 * @property {number} descender
 * @property {number} capHeight
 * @property {(text: string, size: number, options?: { tracking?: number }) => { commands: Array<[string, ...number[]]>, advance: number }} layout  outlines for one line of text, baseline at y = 0
 * @property {(text: string, options?: { tracking?: number }) => { glyphs: Array<{ id: number, x: number }>, advance: number }} glyphRun  the glyphs for one line of text in font units: each glyph's id and x position, and the line's advance
 * @property {(id: number) => Array<[string, ...number[]]>} glyphOutline  one glyph's outline in font units, baseline at y = 0, y increasing downwards; empty for a space
 */

export {};
