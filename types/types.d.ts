/**
 * The colours designs are drawn in.
 */
export type Palette = PaletteColours | {
    colors: Record<string, string>;
};
/**
 * The colours of a Palette.
 */
export type PaletteColours = {
    /**
     * the colours: each key a colour's name, each value its hex, such as `{ "cream": "#f4f1ea" }`
     */
    colours: Record<string, string>;
};
/**
 * A colour role: a hex colour, the same in every design, or a role whose colour is chosen for each design.
 */
export type ColourRole = string | ChosenRole;
/**
 * A colour role whose colour is chosen from the palette for each design.
 */
export type ChosenRole = {
    /**
     * the palette colours it may take, by name (default: every colour of the palette, in a variant of the variant's); with `rhythm`, several such lists
     */
    from?: string[] | string[][] | undefined;
    /**
     * the least WCAG contrast its colour has with other roles' colours: each key a role that is a hex colour or is listed earlier, each value a ratio from 1 to 21, such as `{ "base": 1.5 }`
     */
    against?: Record<string, number> | undefined;
    /**
     * which list of `from` it takes a colour from, counted from 0, cycled through the series in order
     */
    rhythm?: number[] | undefined;
};
/**
 * A value: a constant, or a value node.
 */
export type Value<T> = T | ValueNode;
/**
 * A value node is an object whose `value` names its kind, such as `{ "value": "cycle", … }`.
 */
export type ValueNode = {
    value: "cycle" | "pick" | "range" | "step" | "chance" | "once" | "shared" | "among" | "param" | "lookup" | "byVariant" | "byChoice" | "byContrast";
    [key: string]: any;
};
/**
 * A pattern node is an object whose `type` names its kind, such as `{ "type": "shape", … }`.
 */
export type PatternNode = {
    type: string;
    [key: string]: any;
};
/**
 * A layout node is an object whose `type` names its kind, such as `{ "type": "split", … }`.
 */
export type LayoutNode = {
    type: string;
    anchor?: string;
    [key: string]: any;
};
/**
 * What a pattern's region holds: a pattern node, a layout node, or a lookup(), byVariant(), byChoice() or byContrast() whose entries, `then` and `otherwise` included, are either.
 */
export type RegionChild = PatternNode | LayoutNode | ValueNode;
/**
 * a colour slot, one of the look's roles (without `roles`: base, a, b, c, contrast and ink), or null: in a pattern's paint (ground, shape, line, rays), to draw nothing; for a rule's colour, ink; for a layout node's other colours, the option's default
 */
export type ColourSlot = string | null;
/**
 * A matrix `[a, b, c, d, e, f]`, as SVG's `matrix(a b c d e f)`, about the drawing's top-left corner
 */
export type Matrix = [number, number, number, number, number, number];
/**
 * a point `[x, y]`, as fractions of the cell or region
 */
export type Point = [Value<number>, Value<number>];
/**
 * Options every pattern node takes.
 */
export type NodeOptions = {
    /**
     * false leaves the node out
     */
    when?: Value<boolean> | undefined;
    /**
     * from 0 to 1: fades the node, drawn whole, as one piece
     */
    opacity?: Value<number> | undefined;
    /**
     * names the node for its random values
     */
    key?: string | undefined;
};
export type ColourOption = {
    colour?: Value<ColourSlot>;
    color?: Value<ColourSlot>;
};
export type RuleColourOption = {
    ruleColour?: ColourSlot;
    ruleColor?: ColourSlot;
};
/**
 * A pattern node that fills the cell with a colour slot. Made by ground().
 */
export type GroundNode = {
    type: "ground";
    /**
     * the colour slot
     */
    colour?: Value<ColourSlot> | undefined;
    color?: Value<ColourSlot> | undefined;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
    key?: string | undefined;
};
/**
 * A pattern node that draws one shape, filled, outlined, or filled by its child. Made by shape().
 */
export type ShapeNode = {
    type: "shape";
    /**
     * the shape's name
     */
    kind: Value<string>;
    /**
     * the fill's colour slot
     */
    colour?: Value<ColourSlot> | undefined;
    color?: Value<ColourSlot> | undefined;
    /**
     * the shape's centre, as fractions of the cell (default: the cell's centre)
     */
    at?: Point | undefined;
    /**
     * a fraction of the cell's shorter side
     */
    size?: Value<number> | undefined;
    /**
     * scales the shape to the cell's width and height, not its shorter side
     */
    stretch?: boolean | undefined;
    /**
     * degrees
     */
    rotate?: Value<number> | undefined;
    /**
     * flip across the x or y axis
     */
    mirror?: Value<"x" | "y"> | undefined;
    /**
     * the outline's colour slot (default: the shape's `colour`)
     */
    stroke?: Value<ColourSlot> | undefined;
    /**
     * draws the shape as an outline of this width, a fraction of the cell's shorter side
     */
    strokeWidth?: Value<number> | undefined;
    /**
     * fills the shape in place of `colour`
     */
    child?: RegionChild | undefined;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
    key?: string | undefined;
};
/**
 * A pattern node that draws a band of fixed width along an open path. Made by line().
 */
export type LineNode = {
    type: "line";
    /**
     * at least two points, relative to the cell's centre
     */
    points: Array<[number, number]>;
    /**
     * the colour slot
     */
    colour?: Value<ColourSlot> | undefined;
    color?: Value<ColourSlot> | undefined;
    /**
     * a fraction of the cell's shorter side
     */
    width?: Value<number> | undefined;
    /**
     * the ends' shape
     */
    cap?: "butt" | "round" | "square" | undefined;
    /**
     * the dashes, `[on, off, …]`
     */
    dash?: Value<false | 0 | number[] | null> | undefined;
    /**
     * shifts the dashes along the line
     */
    dashOffset?: Value<number> | undefined;
    /**
     * where the points' origin is, as fractions of the cell (default: the cell's centre)
     */
    at?: Point | undefined;
    /**
     * scales the points
     */
    size?: Value<number> | undefined;
    /**
     * degrees
     */
    rotate?: Value<number> | undefined;
    /**
     * flip across the x or y axis
     */
    mirror?: Value<"x" | "y"> | undefined;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
    key?: string | undefined;
};
/**
 * A pattern node that draws its children in order, later ones on top. Made by layers().
 */
export type LayersNode = {
    type: "layers";
    /**
     * the nodes, each drawn in the whole cell
     */
    children: RegionChild[];
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
    key?: string | undefined;
};
/**
 * A pattern node that repeats its child in the cells of a lattice. Made by repeat() and row().
 */
export type RepeatNode = {
    type: "repeat";
    /**
     * the cells' arrangement
     */
    lattice?: Value<"square" | "row" | "rect" | "brick" | "hex" | "tri"> | undefined;
    /**
     * cells across the shorter side
     */
    across?: Value<number> | undefined;
    /**
     * a cell's width in page pixels, in place of `across`
     */
    cell?: Value<number> | undefined;
    /**
     * a rect cell's height as a multiple of its width
     */
    aspect?: Value<number> | undefined;
    /**
     * each row's shift, as a fraction of a cell
     */
    offset?: Value<number> | undefined;
    /**
     * rows drawn beyond the region above and below
     */
    bleed?: number | undefined;
    /**
     * the copies of the child in each cell: `'none'`, `'cN'` or `'dN'`
     */
    symmetry?: Value<string> | undefined;
    /**
     * a wallpaper group, in place of `lattice` and `symmetry`
     */
    group?: "p4m" | "p4" | "p6m" | "p6" | "p3m1" | "p3" | undefined;
    /**
     * clips each cell's drawing to the cell
     */
    clip?: boolean | undefined;
    /**
     * a row cell's length, a fraction of the shorter side
     */
    size?: Value<number> | undefined;
    /**
     * measures a row cell's `size` along the longer side
     */
    of?: "along" | undefined;
    /**
     * overlaps row cells, so no seam shows
     */
    overlap?: boolean | undefined;
    /**
     * drawn in each cell
     */
    child: RegionChild;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
    key?: string | undefined;
};
/**
 * A pattern node that draws nested copies of its child, largest first. Made by concentric().
 */
export type ConcentricNode = {
    type: "concentric";
    /**
     * the copies' centre, as fractions of the cell (default: the cell's centre)
     */
    at?: Point | undefined;
    /**
     * the largest copy's radius, a fraction of the cell's shorter side, or `'cover'` to reach the farthest corner
     */
    from: Value<number> | "cover";
    /**
     * each copy's radius is the last's less this, a fraction of the shorter side
     */
    step?: Value<number> | undefined;
    /**
     * each copy's radius is the last's times this, in place of `step`
     */
    ratio?: Value<number> | undefined;
    /**
     * the most copies
     */
    count?: Value<number> | undefined;
    /**
     * drawn in each copy
     */
    child: RegionChild;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
    key?: string | undefined;
};
/**
 * A pattern node that draws wedges from a point, each filled with a colour or holding its child. Made by rays().
 */
export type RaysNode = {
    type: "rays";
    /**
     * the point, as fractions of the cell
     */
    at?: Point | undefined;
    /**
     * the number of wedges
     */
    count: Value<number>;
    /**
     * the first wedge's starting angle, in degrees
     */
    from?: Value<number> | undefined;
    /**
     * each wedge's colour slot
     */
    colour?: Value<ColourSlot> | undefined;
    color?: Value<ColourSlot> | undefined;
    /**
     * fills each wedge in place of `colour`
     */
    child?: RegionChild | undefined;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
    key?: string | undefined;
};
/**
 * A pattern node that rotates the frame, growing it to cover the cell. Made by turn().
 */
export type TurnNode = {
    type: "turn";
    /**
     * degrees
     */
    angle: Value<number>;
    /**
     * drawn in the turned frame
     */
    child: RegionChild;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
    key?: string | undefined;
};
/**
 * A pattern node that shears the frame along the longer side, growing it to cover the cell. Made by skew().
 */
export type SkewNode = {
    type: "skew";
    /**
     * degrees
     */
    angle: Value<number>;
    /**
     * drawn in the sheared frame
     */
    child: RegionChild;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
    key?: string | undefined;
};
/**
 * A pattern node that splits the cell in two, recursively, and draws its child in each block. Made by subdivide().
 */
export type SubdivideNode = {
    type: "subdivide";
    /**
     * where a block is split, as a fraction of its longer side
     */
    ratio?: Value<number> | undefined;
    /**
     * the most levels of splitting
     */
    depth: number;
    /**
     * the levels split before `stop` is read
     */
    min?: number | undefined;
    /**
     * true stops splitting a block, from level `min`
     */
    stop?: Value<boolean> | undefined;
    /**
     * the width of a line on each cut, a fraction of the cell's shorter side
     */
    rule?: number | undefined;
    /**
     * the lines' colour slot
     */
    ruleColour?: ColourSlot | undefined;
    ruleColor?: ColourSlot | undefined;
    /**
     * clips what is drawn in each block to the block
     */
    clip?: boolean | undefined;
    /**
     * drawn in each block
     */
    child: RegionChild;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
    key?: string | undefined;
};
/**
 * A pattern node that draws another pattern of the look by name, or the same one recursively. Made by ref().
 */
export type RefNode = {
    type: "ref";
    /**
     * a pattern's name, or a value that gives one
     */
    name: Value<string>;
    /**
     * how many times it may draw the same pattern inside itself
     */
    depth: number;
    /**
     * drawn in its place where it stops
     */
    else?: PatternNode | undefined;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
    key?: string | undefined;
};
/**
 * The options of shape().
 */
export type ShapeOptions = Omit<ShapeNode, "type" | "kind" | "child">;
/**
 * The options of line().
 */
export type LineOptions = Omit<LineNode, "type" | "points">;
/**
 * The options of repeat().
 */
export type RepeatOptions = Omit<RepeatNode, "type" | "child" | "size" | "of" | "overlap">;
/**
 * The options of row().
 */
export type RowOptions = Pick<RepeatNode, "when" | "opacity" | "key" | "size" | "of" | "overlap" | "clip">;
/**
 * The options of concentric().
 */
export type ConcentricOptions = Omit<ConcentricNode, "type" | "child">;
/**
 * The options of rays().
 */
export type RaysOptions = Omit<RaysNode, "type" | "child">;
/**
 * The options of subdivide().
 */
export type SubdivideOptions = Omit<SubdivideNode, "type" | "child">;
/**
 * The options of ref().
 */
export type RefOptions = Omit<RefNode, "type" | "name">;
/**
 * What an option of a move or a relief is given, in a perturbation's definition: the thing itself, a value (`range`, `pick`,
 * `cycle`, `step` or `once`, with numbers) where it is a number, or the name of one of the definition's settings.
 */
export type Setting<T> = T | ValueNode | string;
/**
 * An amount in a perturbation's definition: a number, the same at every point; a relief, a number worked out at each point;
 * a value; or the name of a setting.
 */
export type Relief = number | ReliefNode | ValueNode | string;
/**
 * A relief: a number worked out at each point of the drawing. `relief` is its kind, and the other options go with the kind.
 * Made by beside(), distance(), darkness(), bump(), dome(), teeth(), wave(), ramp(), add(), subtract(), multiply(), divide(), largest() and
 * smallest().
 */
export type ReliefNode = {
    relief: "beside" | "distance" | "darkness" | "bump" | "dome" | "teeth" | "wave" | "ramp" | "add" | "subtract" | "multiply" | "divide" | "largest" | "smallest";
    /**
     * of beside: the direction of the line, in degrees
     */
    along?: Setting<number> | undefined;
    /**
     * of beside: a place the line runs through; of distance: the place measured from
     */
    at?: Setting<[number, number]> | undefined;
    /**
     * of beside: measures in the region's whole length across the line, not in its shorter side (default false)
     */
    whole?: Setting<boolean> | undefined;
    /**
     * of distance: measures from the circle of this radius round the place
     */
    radius?: Setting<number> | undefined;
    /**
     * what a shape is laid over, or what arithmetic works on, a list of two or more
     */
    of?: Relief | Relief[] | undefined;
    /**
     * of bump, dome and teeth: how wide the shape is
     */
    reach?: Setting<number> | undefined;
    /**
     * of teeth: from one tooth to the next
     */
    spacing?: Setting<number> | undefined;
    /**
     * of teeth: every other tooth is below 0
     */
    alternate?: Setting<boolean> | undefined;
    /**
     * of wave: how long each wave is
     */
    length?: Setting<number> | undefined;
    /**
     * of ramp: where it is 0, and past it
     */
    from?: Setting<number> | undefined;
    /**
     * of ramp: where it is 1, and past it
     */
    to?: Setting<number> | undefined;
    /**
     * of darkness, as are the options below: see DarknessReliefOptions. The image's name in the item's `content`; in a definition, the name of a setting whose default is `null`
     */
    image?: string | undefined;
    blur?: Setting<number> | undefined;
    levels?: Setting<number | [number, number]> | undefined;
    contrast?: Setting<number> | undefined;
    invert?: Setting<boolean> | undefined;
    steepest?: Setting<number> | undefined;
    optional?: Setting<boolean> | undefined;
};
/**
 * The options of darkness(), each one for the whole region, applied in this order.
 */
export type DarknessReliefOptions = {
    /**
     * how far each point is mixed with those round it, a length from 0 to .25 (default 0)
     */
    blur?: Setting<number> | undefined;
    /**
     * the share of what shows that counts as white and as black, 0 or more and less than .5: with .05, the lightest twentieth is 0 and the darkest 1. Or `[white, black]`, the darknesses that become 0 and 1 (default .05)
     */
    levels?: Setting<number | [number, number]> | undefined;
    /**
     * darkens what is over a half and lightens what is under it; 0 leaves both (default 1)
     */
    contrast?: Setting<number> | undefined;
    /**
     * 1 where the image is white and 0 where it is black (default false)
     */
    invert?: Setting<boolean> | undefined;
    /**
     * how fast it may climb: `13` is no faster than white to black over a thirteenth of the region's shorter side (default: as fast as the image does)
     */
    steepest?: Setting<number> | undefined;
    /**
     * an item without the image is drawn without the perturbation, where otherwise draw refuses it (default false)
     */
    optional?: Setting<boolean> | undefined;
};
/**
 * The lattice `each` makes its moves in: a repeat's lattice options, each of which can be a setting but `lattice`.
 */
export type EachOptions = {
    /**
     * the lattice (default 'square')
     */
    lattice?: "square" | "rect" | "brick" | "hex" | undefined;
    /**
     * cells across the region's shorter side (default 2)
     */
    across?: Setting<number> | undefined;
    /**
     * a cell's width in units, in place of `across`
     */
    cell?: Setting<number> | undefined;
    /**
     * a cell's height over its width, in rect and brick (default 1)
     */
    aspect?: Setting<number> | undefined;
    /**
     * how far each row is shifted, in cells, in square and rect (default 0)
     */
    offset?: Setting<number> | undefined;
    /**
     * rows added beyond the region above and below (default 0)
     */
    bleed?: Setting<number> | undefined;
};
/**
 * A move of a perturbation: slides every point of the drawing, or cuts it into pieces and moves each of them. `move` is its kind, and the other options go with the kind.
 * Made by push(), swell(), twist(), flow(), hole(), wrap(), thicken(), slip(), spin(), reflect(), use() and each().
 */
export type MoveNode = {
    move: "push" | "swell" | "twist" | "flow" | "hole" | "wrap" | "thicken" | "slip" | "spin" | "reflect" | "use" | "each";
    /**
     * how far, at each point: a length for push and swell, degrees for twist, and for flow the relief whose level lines are followed; for hole one number from 0 to 1, how much of what lies under the outline is pushed out; for thicken how much of the way each piece goes, from 0, as drawn, to 1; for slip a length and for spin degrees, one number for each strip or ring, which `cycle` and `step` in it count. At 0 the move does nothing. A reflect has none
     */
    by?: Relief | undefined;
    /**
     * of push: the direction, in degrees; of slip: that of the strips; of reflect: that of the first mirror
     */
    along?: Setting<number> | undefined;
    /**
     * of swell, twist and wrap: the centre (default for wrap [.5, .5]); of hole: where the middle of the shape stands; of slip: a point where two strips meet; of spin: the middle of the rings; of reflect: where the mirrors cross
     */
    at?: Setting<[number, number]> | undefined;
    /**
     * of slip and spin: how wide a strip or a ring is, above 0. One under 8 units on the page isn't cut
     */
    spacing?: Setting<number> | undefined;
    /**
     * of reflect: how many mirrors there are, evenly spread, a whole number from 1 to 24
     */
    mirrors?: Setting<number> | undefined;
    /**
     * of reflect: degrees the drawing is first turned round `at`, clockwise (default 0)
     */
    turn?: Setting<number> | undefined;
    /**
     * of flow: how many steps it is made in, from 1 to 64 (default 8)
     */
    steps?: Setting<number> | undefined;
    /**
     * of hole: the setting that names the shape whose outline is cut out
     */
    shape?: string | undefined;
    /**
     * of hole: the shape's size, as a fraction of the region's shorter side
     */
    size?: Setting<number> | undefined;
    /**
     * of hole: degrees the shape is turned, clockwise (default 0)
     */
    rotate?: Setting<number> | undefined;
    /**
     * of hole: how far past the outline the drawing moves, from 0.05 to 2
     */
    reach?: Setting<number> | undefined;
    /**
     * of hole: the setting that gives the pattern node drawn in it, or `false` for nothing (default false)
     */
    holds?: string | false | undefined;
    /**
     * of wrap: how long the strip is, in the region's shorter sides, above 0 and at most 64 (default 4)
     */
    round?: Setting<number> | undefined;
    /**
     * of wrap: the radius of the circle the strip's bottom edge lies on, of the shorter side, .001 or more (default .05)
     */
    inner?: Setting<number> | undefined;
    /**
     * of wrap: where the strip's ends meet, in degrees clockwise from the right (default 0)
     */
    from?: Setting<number> | undefined;
    /**
     * of thicken: how dark each piece is to be, from 0 to 1, read at its middle
     */
    to?: Relief | undefined;
    /**
     * of thicken: the share of the paper inked where `to` is 0, from 0 to 1
     */
    lightest?: Setting<number> | undefined;
    /**
     * of thicken: the share inked where `to` is 1, no less than `lightest`
     */
    darkest?: Setting<number> | undefined;
    /**
     * of use: the perturbation whose moves are made
     */
    name?: string | undefined;
    /**
     * of use: the settings that differ from its defaults
     */
    settings?: Record<string, any> | undefined;
    /**
     * of each, as are the options below: see EachOptions
     */
    lattice?: EachOptions["lattice"];
    across?: Setting<number> | undefined;
    cell?: Setting<number> | undefined;
    aspect?: Setting<number> | undefined;
    offset?: Setting<number> | undefined;
    bleed?: Setting<number> | undefined;
    /**
     * the moves made at every cell
     */
    moves?: MoveNode[] | undefined;
};
/**
 * A perturbation: its settings and its moves, as the library's are written in PERTURBATIONS and a look's own in
 * `perturbations`. In `moves`, a string is the name of a setting.
 */
export type Perturbation = {
    /**
     * each setting's name and default; `null` for one that must be given, as an image's name always is. One that a hole's `shape` takes is a shape's name, and one that its `holds` takes is `false`
     */
    settings?: Record<string, string | number | boolean | [number, number] | null> | undefined;
    /**
     * one move or more, made in the order written
     */
    moves: MoveNode[];
};
/**
 * The settings of a perturbation that differ from its defaults, by name: each a number, a place `[x, y]`, `true` or
 * `false`, or a value that gives one; an image's name, written plainly; for the `shape` of a hole, a shape's name or a value
 * whose names are written in the look; and for what it `holds`, a pattern node, a table that gives one, or `false`. A
 * `strength` may also be a relief, a number that differs from point to point, but for a hole's. A place is a fraction of the
 * region's width and height, a length a fraction of its shorter side, and an angle in degrees, clockwise.
 */
export type PerturbationSettings = Record<string, Value<number | boolean | string | [number, number]> | [Value<number>, Value<number>] | ReliefNode | PatternNode>;
/**
 * A pattern node that bends what its child draws by a perturbation, one of the library or of the look, clipped to the cell.
 * Nested, the inner is made first. Its strength at 0 draws the child as it is without the node; a wrap has none. It takes no `key`: give it to
 * the child. Made by perturb().
 */
export type PerturbNode = {
    type: "perturb";
    /**
     * the perturbation's name: one of the library, below, or of the look's `perturbations`
     */
    name: string;
    /**
     * the settings that differ from its defaults
     */
    settings?: PerturbationSettings | undefined;
    /**
     * what is bent
     */
    child: RegionChild;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
};
/**
 * Options every layout node takes.
 */
export type LayoutOptions = {
    /**
     * reports the node's box from draw under this name
     */
    anchor?: string | undefined;
    /**
     * false leaves the node out
     */
    when?: Value<boolean> | undefined;
    /**
     * from 0 to 1: fades the node, drawn whole, as one piece; `anchor` takes none
     */
    opacity?: Value<number> | undefined;
};
/**
 * one of a split's parts
 */
export type SplitPart = [Value<number> | "*" | "auto", LayoutNode] | [Value<number> | "*" | "auto", LayoutNode, {
    min?: Value<number>;
}];
/**
 * A layout node that cuts the region along x or y into parts. Made by split().
 */
export type SplitNode = {
    type: "split";
    /**
     * the direction the parts run in
     */
    axis: "x" | "y";
    /**
     * the parts, in order, each child a layout node, lookup, byVariant, byChoice or byContrast
     */
    parts: SplitPart[];
    /**
     * the width in px of a line on each cut
     */
    rule?: Value<number | boolean> | undefined;
    /**
     * the lines' colour slot
     */
    ruleColour?: ColourSlot | undefined;
    ruleColor?: ColourSlot | undefined;
    anchor?: string | undefined;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
};
/**
 * A layout node that fills the region with the design's pattern for a pattern slot, or with a pattern named in its place. Made by fill().
 */
export type FillNode = {
    type: "fill";
    /**
     * the pattern slot; a fill has a `slot` or a `pattern`
     */
    slot?: string | undefined;
    /**
     * in place of `slot`: the name of a pattern, which no design records: one of the look's or a built-in one, an open one with its motif, such as `"tiles(triangle)"`; or a value whose names are written in the look, but not a param
     */
    pattern?: Value<string> | undefined;
    /**
     * with `pattern`: the name its random values are drawn under (default: the pattern's name)
     */
    key?: string | undefined;
    /**
     * `[columns, rows]`, whole numbers from 1 to 64: a grid over the region, its lines evenly spaced. A `subdivide` that divides the region cuts along it; other patterns draw as they do without one
     */
    grid?: [Value<number>, Value<number>] | Value<[number, number]> | undefined;
    /**
     * applies the strip rules in a long thin region
     */
    strip?: boolean | undefined;
    /**
     * `'inks'`: the inks, every colour slot but `base`, multiply where they overlap; `'all'`: they also multiply with everything under the node
     */
    overprint?: Value<false | "inks" | "all" | null> | undefined;
    anchor?: string | undefined;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
};
/**
 * A layout node that fills the region with a colour slot. Made by solid().
 */
export type SolidNode = {
    type: "solid";
    /**
     * the colour slot
     */
    colour?: Value<ColourSlot> | undefined;
    color?: Value<ColourSlot> | undefined;
    anchor?: string | undefined;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
};
/**
 * A layout node that draws its children over the same region, in order. Made by over().
 */
export type OverNode = {
    type: "over";
    /**
     * drawn in order over the region
     */
    children: Array<LayoutNode | ValueNode>;
    anchor?: string | undefined;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
};
/**
 * A layout node that draws its children over the same region, in order, as an `over` does, with the pattern of every fill in
 * all but the last parting round the cutouts the last one holds. None of it is drawn inside their outlines, and the nearer it
 * is, the farther it is pushed out. A cutout that isn't drawn parts nothing. Made by around().
 */
export type AroundNode = {
    type: "around";
    /**
     * from 0 to 1: how much of what lies under a cutout is pushed out, counted from its outline inwards; the rest isn't drawn. At 0 the node draws as an `over`
     */
    strength?: Value<number> | undefined;
    /**
     * from 0.05 to 2, a fraction of the region's shorter side: how far past a cutout's outline anything moves, and never less than a tenth of the cutout's longer side
     */
    reach?: Value<number> | undefined;
    /**
     * two or more, drawn in order over the region; the last holds a cutout, itself or in a `box`, `over`, `split` or table
     */
    children: Array<LayoutNode | ValueNode>;
    anchor?: string | undefined;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
};
/**
 * A layout node that draws a stripe along one side of the region. Made by edge().
 */
export type EdgeNode = {
    type: "edge";
    /**
     * the side
     */
    side?: Value<"left" | "right" | "top" | "bottom"> | undefined;
    /**
     * a fraction of the region's width, or of its height for top and bottom
     */
    thickness?: Value<number> | undefined;
    /**
     * the colour slot
     */
    colour?: Value<ColourSlot> | undefined;
    color?: Value<ColourSlot> | undefined;
    anchor?: string | undefined;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
};
/**
 * A layout node: a region outlined by a shape. Made by cutout().
 */
export type CutoutNode = {
    type: "cutout";
    /**
     * the outline's shape, by name; a value's names must be written in the look, so `param` can't give it
     */
    shape?: Value<string> | undefined;
    /**
     * the window slot whose shape the design gives, when there is no `shape`
     */
    windowSlot?: string | undefined;
    /**
     * the name of the item's image it shows; only a cutout shows images
     */
    content?: string | undefined;
    /**
     * how the image sits in the outline: `'cover'` fills it, in place of the child; `'contain'` shows the whole image, or its `show`, in the largest rectangle inside it, over the child or `colour`
     */
    fit?: "cover" | "contain" | undefined;
    /**
     * the outline's centre, as fractions of the region; refused with `size: 'auto'`
     */
    at?: [Value<number>, Value<number>] | Value<[number, number]> | undefined;
    /**
     * the outline's diameter, a fraction of the region's shorter side; or `[w, h]`, fractions of the region's width and height, for a shape that doesn't keep its proportions; or `'auto'`, sized by the text the cutout holds, with the text's `pad` round its lines
     */
    size?: [Value<number>, Value<number>] | "auto" | Value<number | [number, number]> | undefined;
    /**
     * degrees clockwise about the outline's centre; turns everything in the cutout
     */
    rotate?: Value<number> | undefined;
    /**
     * `'x'` swaps left and right, `'y'` top and bottom, before the turn; mirrors everything in the cutout
     */
    mirror?: Value<false | "x" | "y" | null> | undefined;
    /**
     * the edge's colour slot
     */
    stroke?: Value<ColourSlot> | undefined;
    /**
     * the edge's width, in px
     */
    strokeWidth?: Value<number> | undefined;
    /**
     * fills the outline when there is no child, and no image or a contained one; `null` is the default
     */
    colour?: Value<ColourSlot> | undefined;
    color?: Value<ColourSlot> | undefined;
    /**
     * recolours the image through two or more colour slots, from shadows to highlights: `['ink', 'base', 'paper']`. `{ darkFirst: ['a', 'b'] }` gives its slots darkest first; the first or the last entry may be a list, of which the first slot with a contrast of at least 3 with the other end is used, else the one with the most; `false` or `null` leaves the image in its own colours
     */
    duotone?: Value<false | (string | string[] | {
        darkFirst: string[];
    })[] | null> | undefined;
    /**
     * shown in the outline when no image covers it
     */
    child?: ValueNode | LayoutNode | undefined;
    /**
     * `'inks'`: the inks, every colour slot but `base`, multiply where they overlap; `'all'`: they also multiply with everything under the node. A cutout showing its image prints as one piece, with `'all'` only; one that overprints holds no text, which takes its own, and no other cutout with `content`
     */
    overprint?: Value<false | "inks" | "all" | null> | undefined;
    anchor?: string | undefined;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
};
/**
 * A pattern a layout places directly, in place of a slot: no design records it.
 */
export type PlacedPattern = {
    /**
     * the pattern's name: one of the look's or a built-in one, an open one with its motif, such as `"tiles(triangle)"`; or a value whose names are written in the look, but not a param
     */
    pattern: Value<string>;
    /**
     * the name its random values are drawn under (default: the pattern's name)
     */
    key?: string | undefined;
};
/**
 * A layout node that draws a run of panels along the longer side, filled in turn with pattern slots, or patterns named in their place. Made by panels().
 */
export type PanelsNode = {
    type: "panels";
    /**
     * what fills the panels, in turn: a pattern slot, or `{ pattern, key }` to name a pattern in place of one, as `fill` does
     */
    slots: Array<string | PlacedPattern>;
    /**
     * the number of panels by length: each key a length in px, each value the number of panels from that length, such as `{ "0": 2, "600": 3 }`
     */
    count?: Record<number, number> | undefined;
    /**
     * how far each cut may move, a fraction of the length
     */
    jitter?: Value<number> | undefined;
    /**
     * the width in px of a line between panels
     */
    rule?: Value<number | boolean> | undefined;
    /**
     * the lines' colour slot
     */
    ruleColour?: ColourSlot | undefined;
    ruleColor?: ColourSlot | undefined;
    /**
     * `'inks'`: the inks, every colour slot but `base`, multiply where they overlap; `'all'`: they also multiply with everything under the node
     */
    overprint?: Value<false | "inks" | "all" | null> | undefined;
    anchor?: string | undefined;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
};
/**
 * A layout node that draws strips round all four sides of the region, filled with a pattern slot, or a pattern named in its place. Made by border().
 */
export type BorderNode = {
    type: "border";
    /**
     * in px
     */
    thickness?: Value<number> | undefined;
    /**
     * the pattern slot; a border has a `slot` or a `pattern`
     */
    slot?: string | undefined;
    /**
     * in place of `slot`: the name of a pattern, which no design records, as in `fill`
     */
    pattern?: Value<string> | undefined;
    /**
     * with `pattern`: the name its random values are drawn under, the corner's too (default: the pattern's name)
     */
    key?: string | undefined;
    /**
     * how the strips meet (default: `'corner'` when the node has a `corner`, else `'mitre'`)
     */
    join?: Value<"butt" | "mitre" | "miter" | "corner"> | undefined;
    /**
     * the corner squares, with `join: 'corner'`
     */
    corner?: PatternNode | ColourSlot | undefined;
    /**
     * `'inks'`: the inks, every colour slot but `base`, multiply where they overlap; `'all'`: they also multiply with everything under the node
     */
    overprint?: Value<false | "inks" | "all" | null> | undefined;
    anchor?: string | undefined;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
};
/**
 * A layout node: an empty region that only reports its box, under its `anchor`. Made by anchor().
 */
export type AnchorNode = {
    type: "anchor";
    anchor?: string | undefined;
    when?: Value<boolean> | undefined;
};
/**
 * A layout node that sets a field of the item's `text`. Made by text().
 */
export type TextNode = {
    type: "text";
    /**
     * the key in the item's `text`, which holds at most 2000 characters
     */
    field: string;
    /**
     * a missing or empty field draws nothing
     */
    optional?: boolean | undefined;
    /**
     * a name in the look's `fonts` (default: the first)
     */
    font?: Value<string> | undefined;
    /**
     * the cap height, a fraction of the region's height less padding
     */
    size?: Value<number> | undefined;
    /**
     * the colour slot; `cycleBy('line', 'a', 'b')` gives the lines `a` and `b` in turn, and `cycleBy('copy', …)` the copies of a text with `fit: 'fill'`
     */
    colour?: Value<ColourSlot> | undefined;
    color?: Value<ColourSlot> | undefined;
    /**
     * the colour slot the text sits on
     */
    on?: Value<ColourSlot> | undefined;
    /**
     * the alternative to `colour` on `on`
     */
    light?: Value<ColourSlot> | undefined;
    /**
     * how the lines are aligned across the region
     */
    align?: Value<"left" | "right" | "centre" | "center"> | undefined;
    /**
     * where the lines sit up and down the region
     */
    valign?: Value<"top" | "bottom" | "middle"> | undefined;
    /**
     * `'upper'` sets capitals
     */
    case?: Value<"none" | "upper"> | undefined;
    /**
     * extra space between letters, a fraction of the font size
     */
    tracking?: Value<number> | undefined;
    /**
     * line spacing, a multiple of the font size
     */
    leading?: Value<number> | undefined;
    /**
     * the most lines; text wraps at spaces, and newlines count as spaces
     */
    lines?: Value<number> | undefined;
    /**
     * `'shrink'` makes text that doesn't fit smaller; `'none'` leaves out the lines beyond `lines`; `'fill'` sets each line as wide as the region, less padding, and stretches the letters until the lines fill its height, whatever `size` and `leading` are
     */
    fit?: Value<"fill" | "none" | "shrink"> | undefined;
    /**
     * how tall for its width a letter is drawn: `1` as the font has it. With `fit: 'fill'`, `[least, most]`, the limits, one number being both (default: `[.85, 1.7]` with `fit: 'fill'`, else `1`)
     */
    stretch?: Value<number | [number, number]> | undefined;
    /**
     * with `fit: 'fill'`, the space between two lines, a fraction of the shorter one's height; above −1, a negative one overlapping them
     */
    gap?: Value<number> | undefined;
    /**
     * with `fit: 'fill'`, `true` says the text as often as it takes to fill the region; a whole number from 1 to 360, at least so often; `false`, once
     */
    repeat?: Value<number | boolean> | undefined;
    /**
     * with `fit: 'fill'`, words that shouldn't have a line to themselves, such as `['a', 'of', 'the']`, whatever their case and punctuation
     */
    slight?: Value<string[]> | undefined;
    /**
     * with `fit: 'fill'`, `true` shares the region's height equally between the lines, each stretched alone
     */
    equal?: Value<boolean> | undefined;
    /**
     * with `fit: 'fill'`, the colour slot of a bar across the whole region behind each line, counted as `colour` is; null for none
     */
    bar?: Value<ColourSlot> | undefined;
    /**
     * inset, a fraction of the region's shorter side, below .5
     */
    pad?: Value<number> | undefined;
    /**
     * turns the text to run along a tall region
     */
    rotate?: Value<0 | 90 | 270> | undefined;
    /**
     * `'inks'`: the inks of the lines and bars, every colour slot but `base`, multiply where they overlap; `'all'`: they also multiply with everything under the text
     */
    overprint?: Value<false | "inks" | "all" | null> | undefined;
    anchor?: string | undefined;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
};
/**
 * A layout node that places its child at a position and size within the region. Made by box().
 */
export type BoxNode = {
    type: "box";
    /**
     * the child's top-left corner, as fractions of the region
     */
    at?: Point | undefined;
    /**
     * the child's width and height, as fractions of the region
     */
    size?: Point | undefined;
    /**
     * drawn in the box at `at` and `size`
     */
    child: LayoutNode | ValueNode;
    anchor?: string | undefined;
    when?: Value<boolean> | undefined;
    opacity?: Value<number> | undefined;
};
/**
 * A layout node that stands round a fill and bends the pattern it is filled with by a perturbation of the library or of the
 * look, over the whole box the pattern is painted in. Nested, the inner is made first. Its strength at 0 draws the fill as it is without
 * the node. It takes no `anchor`, `when` or `opacity`, nor any option of a fill: give them to the fill. Made by perturb().
 */
export type LayoutPerturbNode = {
    type: "perturb";
    /**
     * the perturbation's name, as a pattern's `perturb` takes it
     */
    name: string;
    /**
     * the settings that differ from its defaults
     */
    settings?: PerturbationSettings | undefined;
    /**
     * what is bent
     */
    child: FillNode | LayoutPerturbNode | ValueNode;
};
/**
 * The options of split().
 */
export type SplitOptions = Omit<SplitNode, "type" | "axis" | "parts">;
/**
 * The options of fill().
 */
export type FillOptions = Omit<FillNode, "type" | "slot" | "pattern" | "key">;
/**
 * The options of around().
 */
export type AroundOptions = Omit<AroundNode, "type" | "children">;
/**
 * The options of edge().
 */
export type EdgeOptions = Omit<EdgeNode, "type">;
/**
 * The options of cutout().
 */
export type CutoutOptions = Omit<CutoutNode, "type" | "child">;
/**
 * The options of panels().
 */
export type PanelsOptions = Omit<PanelsNode, "type">;
/**
 * The options of border().
 */
export type BorderOptions = Omit<BorderNode, "type">;
/**
 * The options of text().
 */
export type TextOptions = Omit<TextNode, "type">;
/**
 * The options of box().
 */
export type BoxOptions = Omit<BoxNode, "type" | "child" | "at" | "size"> & Required<Pick<BoxNode, "at" | "size">>;
/**
 * A value node that gives its values in turn by a count. Made by cycle() and cycleBy().
 */
export type CycleNode = {
    value: "cycle";
    /**
     * the counter the values turn by
     */
    by: "column" | "row" | "checker" | "copy" | "depth" | "orientation" | "line";
    /**
     * the values, in turn
     */
    values: any[];
};
/**
 * A value node that gives a seeded random choice per cell. Made by pick().
 */
export type PickNode = {
    value: "pick";
    /**
     * the values chosen from
     */
    values: any[];
};
/**
 * A value node that gives a seeded random number per cell. Made by range().
 */
export type RangeNode = {
    value: "range";
    /**
     * the lower bound, included
     */
    min: number;
    /**
     * the upper bound, not included
     */
    max: number;
};
/**
 * A value node that gives true with a probability, per cell. Made by chance().
 */
export type ChanceNode = {
    value: "chance";
    /**
     * from 0 to 1
     */
    probability: number;
};
/**
 * A value node that gives `from + increment ×` a count. Made by step().
 */
export type StepNode = {
    value: "step";
    /**
     * the first value
     */
    from: number | ValueNode;
    /**
     * added for each count
     */
    increment: number;
    /**
     * the counter `increment` is multiplied by
     */
    by: "column" | "row" | "checker" | "copy" | "depth" | "orientation" | "line";
};
/**
 * A value node decided once for the whole pattern, not per cell. Made by once().
 */
export type OnceNode = {
    value: "once";
    /**
     * the value decided
     */
    of: any;
    /**
     * nodes with the same key share the decision
     */
    key?: string | undefined;
};
/**
 * A value node decided once per lattice cell and key. Made by shared().
 */
export type SharedNode = {
    value: "shared";
    /**
     * the value decided
     */
    of: any;
    /**
     * nodes in the same cell with the same key get the same value
     */
    key: string;
};
/**
 * A value node that gives a number divided by how many copies a built shape's part has. Made by among().
 */
export type AmongNode = {
    value: "among";
    /**
     * the number shared among the copies
     */
    of: number | ValueNode;
};
/**
 * A value node that gives one of the item's params. Made by param().
 */
export type ParamNode = {
    value: "param";
    /**
     * the param's name in the item's `params`
     */
    name: string;
    /**
     * the value when the item doesn't give the param
     */
    otherwise?: any;
};
/**
 * A value node that gives the entry of a table chosen by one of the item's params. Made by lookup().
 */
export type LookupNode = {
    value: "lookup";
    /**
     * the param's name in the item's `params`
     */
    name: string;
    /**
     * the entries: each key a value of the param, as text, each value its entry
     */
    values: Record<string, any>;
    /**
     * the entry when the param is missing or matches no key
     */
    otherwise?: any;
};
/**
 * A value node that gives the entry of a table for the item's variant. Made by byVariant().
 */
export type ByVariantNode = {
    value: "byVariant";
    /**
     * the entries: each key one of the look's variants, each value its entry
     */
    values: Record<string, any>;
    /**
     * the entry of the variants `values` leaves out; without it, `values` has an entry for every variant
     */
    otherwise?: any;
};
/**
 * A value node that gives the entry of a table for the value the design holds for one of the look's `choices`; without
 * `values`, the value itself, as a name. Made by byChoice().
 */
export type ByChoiceNode = {
    value: "byChoice";
    /**
     * the choice's name in the look's `choices`
     */
    name: string;
    /**
     * the entries: each key one of the choice's values, each value its entry (default: each value itself)
     */
    values?: Record<string, any> | undefined;
    /**
     * the entry of the values `values` leaves out; without it, `values` has an entry for every value
     */
    otherwise?: any;
};
/**
 * A value node that gives `then` when two of the design's colours stand far enough apart, else `otherwise`. Made by
 * byContrast().
 */
export type ByContrastNode = {
    value: "byContrast";
    /**
     * a colour slot of the look
     */
    role: ColourSlot;
    /**
     * one other colour slot, and the WCAG contrast ratio from 1 to 21 at which `then` is given, such as `{ "ink": 9 }`
     */
    against: Record<string, number>;
    /**
     * the entry when the contrast between the two colours is at least the ratio
     */
    then: any;
    /**
     * the entry when it is less
     */
    otherwise: any;
};
/**
 * A shape as path commands in a box from -.5 to .5 on each axis, x to the right and y down; the first command is `M`.
 */
export type ShapeCommands = Array<[string, ...number[]]>;
/**
 * A shape built from other shapes, `{ parts: [ … ] }`: each part is placed in the box, and joined to the shape so far or cut
 * from it, in order.
 */
export type BuiltShape = {
    parts: ShapePart[];
};
/**
 * One part of a built shape.
 */
export type ShapePart = {
    /**
     * a shape's name
     */
    shape: Value<string>;
    /**
     * the part's centre, as fractions of the box from its top-left corner
     */
    at?: [Value<number>, Value<number>] | Value<[number, number]> | undefined;
    /**
     * a fraction of the box, or [w, h]
     */
    size?: [Value<number>, Value<number>] | Value<number | [number, number]> | undefined;
    /**
     * degrees about the part's centre
     */
    rotate?: Value<number> | undefined;
    /**
     * flips the part across its centre
     */
    mirror?: Value<false | "x" | "y"> | undefined;
    /**
     * true cuts the part from the area; false joins it
     */
    cut?: Value<boolean> | undefined;
    /**
     * false leaves the part out
     */
    when?: Value<boolean> | undefined;
    /**
     * how many times the part is drawn, from 1 to 360, each copy turned a further 1/copies of a turn about the box's centre
     */
    copies?: Value<number> | undefined;
    /**
     * true draws the random values of the built shape it names for this part alone
     */
    own?: boolean | undefined;
    /**
     * names the part for its random values
     */
    key?: string | undefined;
};
/**
 * A look's own shapes, an object: each key a shape's name, used wherever a shape is named (a `shape` node's `kind`, a cutout's
 * `shape`, `motifs`, `windows`), each value the shape, such as `{ "kite": [['M', 0, -.5], ['L', .35, 0], ['L', 0, .5],
 * ['L', -.35, 0], ['Z']] }`. A shape is either path commands or built from other shapes.
 */
export type UserShapes = Record<string, ShapeCommands | BuiltShape>;
/**
 * One variant of a look: settings of its own, in place of the look's. What it leaves out is the look's, and so is
 * everything else.
 */
export type Variant = {
    /**
     * colour roles, laid over the look's: each replaces the look's role of that name, null takes the role away, and a new name is added after the others
     */
    roles?: Record<string, ColourRole | null> | undefined;
    /**
     * the patterns its designs choose from, a list of names from the look's
     */
    patterns?: string[] | undefined;
    /**
     * the patterns a slot may choose from, laid over the look's slot by slot; a list of the look's loses the patterns the variant leaves out
     */
    slots?: Record<string, string[]> | undefined;
    /**
     * its colours
     */
    palette?: VariantPalette | undefined;
};
/**
 * The colours of a Variant, chosen from the look's palette.
 */
export type VariantPalette = {
    /**
     * the colours its designs use, a list of names from the look's (`colors` is accepted)
     */
    colours?: string[] | undefined;
};
/**
 * The options of a call that takes a design without its item.
 */
export type VariantOption = {
    /**
     * the design's variant, in a look with variants (default: the look's `defaultVariant`); ignored in a look without
     */
    variant?: string | null | undefined;
};
/**
 * A look: the argument to `createGenerator`.
 */
export type GeneratorConfig = {
    /**
     * the colours designs are drawn in; without one, a look is laid out but not drawn
     */
    palette?: Palette | undefined;
    /**
     * the layouts: each key a layout's name, each value a layout node, or an object of alternatives, such as `{ "left": …, "right": … }`, one of which each design records
     */
    layouts: Record<string, LayoutNode | Record<string, LayoutNode>>;
    /**
     * the patterns designs may use: a list of built-in names, such as `["dots", "zigzag"]`, or an object, each key a pattern's name, each value `true` (the built-in pattern), a pattern node or `{ pattern, choice }` (default: every built-in pattern this generator can draw, leaving out open ones when there are no motifs and ones that use colour slots the look lacks)
     */
    patterns?: string[] | Record<string, true | PatternNode | {
        pattern: PatternNode;
        choice: boolean;
    }> | undefined;
    /**
     * shapes that fill open patterns' motif
     */
    motifs?: string[] | undefined;
    /**
     * shapes a cutout may take from the design (default: `motifs`, without bar, arc, band and lens)
     */
    windows?: string[] | undefined;
    /**
     * the fonts `text` nodes set text in: each key a font's name, each value a font from loadFont
     */
    fonts?: Record<string, Font> | undefined;
    /**
     * the patterns a slot may choose from: each key a pattern slot, each value a list of patterns, such as `{ "trim": ["dots", "zigzag"] }`
     */
    slots?: Record<string, string[]> | undefined;
    /**
     * the look's own perturbations, which `perturb` applies as it does the library's: each key a perturbation's name, each value `{ settings, moves }`
     */
    perturbations?: Record<string, Perturbation> | undefined;
    /**
     * the look's own shapes
     */
    userShapes?: UserShapes | undefined;
    /**
     * the colour slots, chosen in the order written: each key a slot's name, each value a hex colour, the same in every design, or how each design's is chosen, such as `{ "from": ["cream", "sand"], "against": { "ink": 5 } }` (default: `base`, `a`, `b`, `c`, `contrast` and `ink`, black, the middle four at least 1.5 against `base`)
     */
    roles?: Record<string, ColourRole> | undefined;
    /**
     * spreads choices evenly over the series
     */
    spread?: boolean | undefined;
    /**
     * the size each layout is drawn at, unless the item or the call gives one: each key a layout's name, each value its `[width, height]`
     */
    sizes?: Record<string, [number, number]> | undefined;
    /**
     * the designs layouts are drawn with on every item: each key a layout's name, each value a design; items' designs don't choose the slots only such layouts reach, or their alternatives. In a look with variants, a value is `{ variant, design }`, or a design for `defaultVariant`
     */
    fixed?: Record<string, Design | FixedInVariant> | undefined;
    /**
     * choices with names, one value of each for every design: each key a choice's name, each value the list of its values, such as `{ "treatment": ["black", "duo"] }`, read with byChoice
     */
    choices?: Record<string, string[]> | undefined;
    /**
     * kinds of item with settings of their own: each key a variant's name, each value the settings it has in place of the look's; an item names its own as `variant`.
     */
    variants?: Record<string, Variant> | undefined;
    /**
     * the variant of an item that names none; without it, such an item is refused
     */
    defaultVariant?: string | undefined;
    /**
     * the major.minor version of moquette the look's designs were approved under, such as "0.6"
     */
    moquette?: string | undefined;
};
/**
 * Options of createGenerator.
 */
export type CreateGeneratorOptions = {
    /**
     * make the generator for a look whose `moquette` names another version, which is otherwise refused (default false)
     */
    upgrading?: boolean | undefined;
};
/**
 * The choices for one item. JSON-serialisable; drawing the same design again gives identical output. A design without
 * colours holds only layout choices (`windows`, `layouts`, `seed` and `choices`): in a look with a palette, its item is a draft with
 * those choices pinned; in a look without a palette, every design is one, and is whole.
 */
export type Design = {
    /**
     * role → colour name, for each of the look's roles whose colour is chosen; an entry for a role the look lacks is kept and not drawn, and a role without one is drawn with a colour chosen from the seed. With `colours` and no `patterns`, a design is a draft that keeps them
     */
    colours?: Record<string, string> | undefined;
    /**
     * in a design stored before 0.5, which has no `colours`: the colour of the role `base`
     */
    base?: string | undefined;
    /**
     * in such a design, the colours of the roles `a`, `b`, `c` … in turn
     */
    accents?: string[] | undefined;
    /**
     * pattern slot → pattern name ("dots", or "tiles(triangle)" for an open pattern)
     */
    patterns?: Record<string, string> | undefined;
    /**
     * window slot (e.g. "window") → shape name, for cutouts shaped by the design
     */
    windows?: Record<string, string> | undefined;
    /**
     * layout name → chosen alternative, for layouts that have alternatives
     */
    layouts?: Record<string, string> | undefined;
    /**
     * the look's named choices → the value of each; a choice left out is drawn as its first value
     */
    choices?: Record<string, string> | null | undefined;
    /**
     * integer seed for all other numbers (layout proportions, pattern details)
     */
    seed: number;
    /**
     * in such a design, the colour of the role `contrast`
     */
    contrast?: string | undefined;
};
/**
 * An image in an item's `content`: a string, a path beside the collection or a URL, or `{ src, show, darkness }`: the image;
 * the part of it every cutout shows as large as fits in its outline (whole, in a cutout with `fit: 'contain'`), and every
 * relief covers its region with; and how dark it is, for the patterns that read it as a relief. `{ src }`, or `show: null`,
 * is the string `src`.
 */
export type ImagePart = {
    /**
     * the image: a path beside the collection or a URL, as a string in `content` is; with a `show`, a
     * path or a `data:` URL, whose size draw reads from its bytes
     */
    src: string;
    /**
     * the part, `[x, y, width, height]`: fractions of the image's
     * width and height from its top-left; `x` and `y` at least 0, `width` and `height` above 0, `x + width` and
     * `y + height` at most 1. `[0, 0, 1, 1]` is the whole image
     */
    show?: [number, number, number, number] | null | undefined;
    /**
     * how dark the image is, as `toDarkness` gives it; draw needs it where a
     * pattern reads the image as a relief, and reads it nowhere else
     */
    darkness?: ImageDarkness | null | undefined;
};
/**
 * How dark an image is, cell by cell. toDarkness makes it from the image, and the `moquette darkness` command in a
 * collection's file.
 */
export type ImageDarkness = {
    /**
     * the width and height in pixels of the image measured; only their proportions are used
     */
    size: [number, number];
    /**
     * cells across the width
     */
    columns: number;
    /**
     * a character a cell, row by row from the top-left, at most 32,768 of them: 0-9, A-Z, a-z, - and _
     * stand for 0, white or transparent, to 63, black
     */
    cells: string;
};
/**
 * The options of `toDarkness`.
 */
export type DarknessOptions = {
    /**
     * cells along the image's shorter side, a whole number from 8 to 128 (default 64); fewer where the image would have more than 32,768 cells
     */
    across?: number | undefined;
    /**
     * resvg's WebAssembly file, as `toPng` takes it
     */
    wasm?: string | URL | Response | ArrayBuffer | Uint8Array<ArrayBufferLike> | undefined;
};
/**
 * One item of a collection: its information and, once composed, its design. Every field but `id` is optional, and `null`
 * counts as absent; any other key is refused.
 */
export type Item = {
    /**
     * the item's identity, unique in the collection, e.g. a post's slug; an item without a stored design
     * is composed from it
     */
    id: string;
    /**
     * the item's variant, one of the look's `variants`; without one, the look's `defaultVariant`; a look without variants doesn't read it
     */
    variant?: string | null | undefined;
    /**
     * field → text, set by the layout's `text` nodes
     */
    text?: Record<string, string> | null | undefined;
    /**
     * image name → a path beside the collection (`images/a.png`, read with draw's `images`) or a URL (with a scheme, or starting with `/`), or `{ src, show, darkness }` with the part to show and the numbers a relief reads; shown in the cutouts whose `content` names it; a path with a `..` segment or a backslash is refused
     */
    content?: Record<string, string | ImagePart> | null | undefined;
    /**
     * values for param() in the layouts
     */
    params?: Record<string, any> | null | undefined;
    /**
     * layout name → [width, height] to draw this item at; in place of the look's `sizes`
     */
    sizes?: Record<string, [number, number]> | null | undefined;
    /**
     * the application's own; kept and not read
     */
    data?: any;
    /**
     * the item's design; an item without one is a draft, given one by compose
     */
    design?: Design | null | undefined;
};
/**
 * A series as data: its items in the series' order. The order is the list's; nothing else stores it. A collection is JSON:
 * parseCollection reads it, formatCollection writes it, and checkCollection checks its shape.
 */
export type Collection = Item[];
/**
 * Options of a generator's compose.
 */
export type ComposeOptions = {
    /**
     * throw, naming every item without a design (in a look with a palette, also every item whose design holds only layout choices), in place of composing (default false)
     */
    strict?: boolean | undefined;
};
/**
 * What a generator's compose returns.
 */
export type ComposeResult = {
    /**
     * a new collection: every item that had no design has one; the others are the items given
     */
    collection: Collection;
    /**
     * the ids of the items given designs, in the series' order
     */
    added: string[];
};
/**
 * A part of a design that a generator's options can keep: `colours` (every role's), one role's colour, such as `colours.base`, `patterns`, `windows`,
 * `layouts`, `seed`, `choices` (every named choice) or one named choice, such as `choices.treatment`. `colors` is accepted for `colours`.
 */
export type DesignPart = "colours" | "colors" | "patterns" | "windows" | "layouts" | "seed" | "choices" | `choices.${string}` | `colours.${string}`;
/**
 * Options of a generator's options.
 */
export type OptionsOptions = {
    /**
     * the most designs to return, a whole number from 1 (default 6)
     */
    count?: number | undefined;
    /**
     * a whole number; another roll gives another set of designs (default 0)
     */
    roll?: number | undefined;
    /**
     * parts that are the same in every design, taken from `current`, else from the item's stored design; a named choice the look doesn't have is refused, and one the item's variant doesn't reach keeps nothing
     */
    keep?: DesignPart[] | undefined;
    /**
     * a design to keep parts from in place of the item's stored design, e.g. one not stored yet; it must pass check
     */
    current?: Design | null | undefined;
    /**
     * for a new item, its place from 0, before the item now at that place (default: the end); refused for an item in the collection
     */
    at?: number | null | undefined;
    /**
     * for a new item in a look with variants, its variant (default: the look's `defaultVariant`); refused for an item in the collection
     */
    variant?: string | null | undefined;
};
/**
 * Options of a generator's choose.
 */
export type ChooseOptions = {
    /**
     * for a new item, its place from 0 (default: the end); refused for an item in the collection
     */
    at?: number | null | undefined;
    /**
     * for a new item in a look with variants, its variant (default: the look's `defaultVariant`), stored on the item when given; refused for an item in the collection
     */
    variant?: string | null | undefined;
};
/**
 * Options of a generator's changes.
 */
export type ChangesOptions = {
    /**
     * layout name → sizes [width, height] at which both generators also draw every item, besides the size each resolves (the item's `sizes[layout]`, else its own look's)
     */
    sizes?: Record<string, [number, number][]> | undefined;
};
/**
 * A layout one of the two generators changes or changesSince compares can't draw, or an item's whole design.
 */
export type ChangeError = {
    /**
     * the layout; left out when the generator can't draw the item's design at all, which stands for every layout
     */
    layout?: string | undefined;
    /**
     * why, beginning with the generator that fails: "the current look" or "the new look" (changes), "the previous version" or "this version" (changesSince); for a layout, at the first size it fails at
     */
    error: string;
};
/**
 * A layout's fixed design in a look with variants.
 */
export type FixedInVariant = {
    /**
     * the variant the layout is drawn in, on every item (default: the look's `defaultVariant`)
     */
    variant?: string | undefined;
    design: Design;
};
/**
 * What changes and changesSince list for the layouts compared once, not per item: those with a fixed design in both looks
 * (changes) or in this generator's look (changesSince).
 */
export type FixedChange = {
    /**
     * the layouts whose drawings differ, including, for changes, those the new generator has no size for
     */
    layouts: string[];
    /**
     * the layouts a generator can't draw, at most one error for each layout and generator
     */
    errors: ChangeError[];
    /**
     * the layouts not compared because the current generator's look, the stored items and the options' `sizes` give them no size
     */
    unsized: string[];
};
/**
 * One item listed by a generator's changes, named by its id: at least one of its lists has an entry.
 */
export type LookChange = {
    /**
     * the item's id
     */
    id: string;
    /**
     * the layouts whose drawings differ, including those the new generator doesn't have or has no size for
     */
    layouts: string[];
    /**
     * the layouts a generator can't draw, at most one error for each layout and generator; or one error without `layout` for each generator that can't draw the item's design at all, and then `layouts` and `unsized` are empty
     */
    errors: ChangeError[];
    /**
     * the layouts not compared because the item, the current generator's look and the options' `sizes` give them no size
     */
    unsized: string[];
    /**
     * the item's problems against the new look, as its `problems` gives them; when the new look
     * can't check the item's design, against its layouts as a whole, as for a draft
     */
    problems: Problem[];
};
/**
 * The result of a generator's changes.
 */
export type LookChanges = {
    /**
     * the layouts both looks give a fixed design; its lists are empty when no item has a stored design
     */
    fixed: FixedChange;
    /**
     * the items listed, in the series' order
     */
    items: LookChange[];
};
/**
 * Options of a generator's changesSince.
 */
export type ChangesSinceOptions = {
    /**
     * layout name → sizes [width, height] at which both generators also draw every item, besides the size this generator resolves (the item's `sizes[layout]`, else the look's)
     */
    sizes?: Record<string, [number, number][]> | undefined;
};
/**
 * One item listed by a generator's changesSince, named by its id: at least one of its lists has an entry.
 */
export type VersionChange = {
    /**
     * the item's id
     */
    id: string;
    /**
     * the layouts whose drawings differ, in the order of this generator's layouts
     */
    layouts: string[];
    /**
     * the layouts a generator can't draw, at most one error for each layout and generator; or one error without `layout` for each generator that can't draw the item's design at all, and then `layouts` and `unsized` are empty
     */
    errors: ChangeError[];
    /**
     * the layouts not compared because the item, this generator's look and the options' `sizes` give them no size
     */
    unsized: string[];
};
/**
 * The result of a generator's changesSince.
 */
export type VersionChanges = {
    /**
     * the layouts this generator's look gives a fixed design; its lists are empty when no item has a stored design
     */
    fixed: FixedChange;
    /**
     * the items listed, in the series' order
     */
    items: VersionChange[];
};
/**
 * The result of a generator's refit.
 */
export type RefitResult = {
    /**
     * a new collection, with every stored design one the generator can draw
     */
    collection: Collection;
    /**
     * the ids of the items given new designs, in the series' order
     */
    renewed: string[];
};
/**
 * Values of one drawing. They apply to that drawing only and aren't stored. `content`, `params` and `text` are plain
 * objects, laid over the item's field by field: a field given here replaces the item's, a field given as `null` is left
 * out of this drawing, and the item's other fields are kept. Only their own properties are read.
 */
export type DrawOptions = {
    /**
     * [width, height] of this drawing (default: the item's `sizes[layout]`, else the look's `sizes[layout]`)
     */
    size?: [number, number] | null | undefined;
    /**
     * id prefix, to keep two copies of a drawing on one page apart
     */
    id?: string | undefined;
    /**
     * image name → a path beside the collection, a URL or `{ src, show, darkness }`, shown in the cutouts whose `content` names it; a value replaces the item's whole, `show` included
     */
    content?: Record<string, string | ImagePart | null> | null | undefined;
    /**
     * values for param() in the layout; a number must be a number, not text such as "0.5"
     */
    params?: Record<string, any> | null | undefined;
    /**
     * field → text, set by the layout's `text` nodes
     */
    text?: Record<string, string | null> | null | undefined;
    /**
     * reads a path beside the collection the drawing shows, once a drawing: its bytes (PNG, JPEG or GIF), written as a `data:` URL; a URL written as the href; or `{ href, size }`, the URL and the image's [width, height] in pixels. For an image with a `show`, or in a cutout with `fit: 'contain'`, its size is read from the bytes' header, or given as `size`; a plain URL throws. Without it, a path throws
     */
    images?: ((path: string) => Uint8Array | string | {
        href: string;
        size: [number, number];
    }) | undefined;
    /**
     * return the drawing without its `<svg>` wrapper
     */
    inner?: boolean | undefined;
    /**
     * set on the `<svg>` element
     */
    preserveAspectRatio?: string | undefined;
    /**
     * subdivide and a ref to a pattern that refers to itself stop at a cell smaller than twice this, in pixels (default 1)
     */
    minCell?: number | undefined;
    /**
     * draw a drawing that misses required fields instead of throwing: missing text as the field's name in its node's style, a missing image as its cutout's outline; a missing required param still throws (default false)
     */
    placeholders?: boolean | undefined;
    /**
     * `false` leaves the text nodes' glyphs and their `<defs>` out of the drawing; the rest of the SVG, ids included, is the same (default true)
     */
    paintText?: boolean | undefined;
};
/**
 * The options of `toPng`.
 */
export type PngOptions = {
    /**
     * PNG width in pixels, a whole number above 0; the height keeps the SVG's aspect ratio (default: the SVG's `width`)
     */
    width?: number | undefined;
    /**
     * resvg's WebAssembly file, `@resvg/resvg-wasm/index_bg.wasm`; required in a browser, read from disk in Node, Bun and Deno; used on the first call only
     */
    wasm?: string | URL | Response | ArrayBuffer | Uint8Array<ArrayBufferLike> | undefined;
    /**
     * the bytes of an `<image>`'s href, for any href but a `data:` URL (default: `http(s)` with `fetch`, file paths and `file:` URLs from disk; in a browser, `fetch` relative to the page)
     */
    images?: ((href: string) => Promise<Uint8Array>) | undefined;
};
export type Box = {
    x: number;
    y: number;
    w: number;
    h: number;
    /**
     * in a cutout with `rotate` or `mirror`, the matrix that puts the box on the page
     */
    transform?: Matrix | undefined;
};
export type DrawResult = {
    /**
     * the SVG (or its contents, with `inner`)
     */
    svg: string;
    /**
     * the boxes of regions the layout named with `anchor`
     */
    anchors: Record<string, Box>;
    /**
     * with `placeholders`, the required fields this drawing reaches that are missing; otherwise `[]`
     */
    problems: Problem[];
};
/**
 * Options of a generator's geometry: as draw's, laid over the item's fields for this geometry only.
 */
export type GeometryOptions = {
    /**
     * [width, height] (default: the item's `sizes[layout]`, else the look's `sizes[layout]`)
     */
    size?: [number, number] | null | undefined;
    /**
     * image name → a path beside the collection, a URL or `{ src, show, darkness }`; a `show` doesn't change what geometry places
     */
    content?: Record<string, string | ImagePart | null> | null | undefined;
    /**
     * values for param() in the layout
     */
    params?: Record<string, any> | null | undefined;
    /**
     * field → text, set by the layout's `text` nodes
     */
    text?: Record<string, string | null> | null | undefined;
};
/**
 * Options of a generator's textColour: colour slots, as a `text` node's options of the same names.
 */
export type TextColourOptions = {
    /**
     * the slot the text sits on
     */
    on: string;
    /**
     * the text's colour (default ink)
     */
    colour?: string | undefined;
    /**
     * `colour`, in American spelling
     */
    color?: string | undefined;
    /**
     * the colour used instead when it contrasts more with `on` (default base)
     */
    light?: string | undefined;
    /**
     * the design's variant, in a look with variants (default: the look's `defaultVariant`)
     */
    variant?: string | null | undefined;
};
/**
 * One line of a text node, as set in its font: the text (after `case`) and its box from cap height to baseline, turned
 * with the node's `rotate`.
 */
export type TextLine = {
    text: string;
    /**
     * [x, y, width, height]
     */
    box: [number, number, number, number];
    /**
     * in a text with `fit: 'fill'`, the line's font size, in px
     */
    fontSize?: number | undefined;
    /**
     * in a text with `fit: 'fill'`, how much taller than at `fontSize` its letters are drawn, upwards from the baseline
     */
    stretch?: number | undefined;
    /**
     * the line's `colour`, a colour slot, when the node's counts lines or copies
     */
    colour?: string | undefined;
    /**
     * in a text with `fit: 'fill'` said more than once, which repeat the line is in: `1` in the second copy, and none in the first
     */
    copy?: number | undefined;
};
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
 */
export type Region = {
    path: Array<string | number>;
    /**
     * the node's type: split, fill, solid, over, edge, cutout, panels, border, anchor, text or box
     */
    type: string;
    /**
     * as the node names it
     */
    slot?: string | undefined;
    /**
     * the pattern a `fill` or `border` places directly, its name resolved. A name given by a value is left out when the node's `when` is false, and for a fill behind an image that covers its cutout when the item's params don't give it
     */
    pattern?: string | undefined;
    /**
     * a `fill`'s grid, `[columns, rows]`, resolved: its lines divide `box` evenly. One given by a value is left out as `pattern` is
     */
    grid?: [number, number] | undefined;
    /**
     * as a `panels` node names them, a pattern placed directly as `{ pattern }`, as above
     */
    slots?: (string | {
        pattern?: string;
    })[] | undefined;
    /**
     * as the node names it
     */
    field?: string | undefined;
    /**
     * as the node names it
     */
    content?: string | undefined;
    /**
     * the shape drawn, by name; left out for a window, and where a value gives it and `when` is false
     */
    shape?: string | undefined;
    /**
     * [x, y, width, height]
     */
    box: [number, number, number, number];
    /**
     * a text node's lines; `[]` when it sets nothing
     */
    lines?: TextLine[] | undefined;
    /**
     * a text node's font, as its name in the look's `fonts`; given when the node sets text
     */
    font?: string | undefined;
    /**
     * a text node's fitted font size, in px; given when the node sets text, except with `fit: 'fill'`, whose lines have their own
     */
    fontSize?: number | undefined;
    /**
     * how much taller than at `fontSize` a text node's letters are drawn, when that isn't 1; a text with `fit: 'fill'` gives it for each line
     */
    stretch?: number | undefined;
    /**
     * a text node's rotation: which edge of each line's box is its baseline
     */
    rotate?: 0 | 90 | 270 | undefined;
    /**
     * a cutout's outline, as SVG path data
     */
    outline?: string | undefined;
    /**
     * in a cutout with `rotate` or `mirror`, the matrix that puts the region on the page
     */
    transform?: Matrix | undefined;
    /**
     * a required text field or image the item doesn't give: the lines are the field's name, as
     * draw's placeholders set it
     */
    missing?: true | undefined;
    /**
     * the node's `when` is false: the box is the one it would have had, and no regions inside it follow
     */
    when?: false | undefined;
};
/**
 * What a generator's geometry returns.
 */
export type Geometry = {
    /**
     * [width, height]
     */
    size: [number, number];
    /**
     * the alternative drawn, or null for a layout without alternatives
     */
    alternative: string | null;
    /**
     * the boxes of regions the layout named with `anchor`, as draw gives them
     */
    anchors: Record<string, Box>;
    /**
     * the required text fields and images the layout reaches that are missing
     */
    problems: Problem[];
    /**
     * every node placed, in the order draw walks them: each node before the nodes inside it
     */
    regions: Region[];
};
/**
 * A problem of an item against a look. `missing`: a required field a layout reaches that the item (and draw's options)
 * don't give. `unmatched`: a param whose value matches no key of a lookup without `otherwise` that a layout reaches.
 * `unread`: a field of the item's text, content or params that no layout reads. The item's variant is a problem of the kind
 * `variant`, with the field `variant`: `missing` when it names none and the look has no `defaultVariant`, `unmatched` when
 * the look doesn't have it, `unread` in a look without variants.
 *
 * `from` and `against`: a colour of the item's design that its role in the look doesn't allow, `from` when the role's `from`
 * doesn't list it, `against` when it has too little contrast with another role's colour. The item draws with it.
 */
export type Problem = {
    /**
     * the item's id
     */
    item: string;
    /**
     * for a missing or unmatched field, the layout that reads it
     */
    layout?: string | undefined;
    /**
     * for a missing or unmatched field of a layout with alternatives, the alternative the
     * design draws
     */
    alternative?: string | undefined;
    kind: "text" | "content" | "params" | "variant" | "colour";
    /**
     * for a colour, its role
     */
    field: string;
    /**
     * for an unmatched param or variant, its value; for a colour, its name
     */
    value?: any;
    /**
     * `darkness`: the item has the image, but not
     * the numbers a relief reads
     */
    problem: "missing" | "darkness" | "unmatched" | "unread" | "from" | "against";
    /**
     * for `against`, the role the colour has too little contrast with
     */
    against?: string | undefined;
    /**
     * for `against`, the least contrast the look gives
     */
    needs?: number | undefined;
    /**
     * for `against`, the contrast the colour has, rounded down to two decimals
     */
    contrast?: number | undefined;
};
/**
 * One field a layout reads. A text field is required unless every text node reading it is optional; an image, when a
 * cutout naming it has no child; a param, unless every read (param() or lookup()) has `otherwise`. What a cutout's child
 * reads is listed as any other read; an item that gives an image that covers the cutout doesn't need it for that child.
 */
export type FieldRead = {
    required: boolean;
    /**
     * for an image a pattern reads as a relief, so that it needs its `darkness`
     */
    darkness?: true | undefined;
    /**
     * for a param that isn't required, its `otherwise`, when every read gives the same constant;
     * never given for a param a lookup with `otherwise` reads
     */
    default?: any;
    /**
     * for a param a lookup reads, the keys of every lookup reading it, each once: whole numbers
     * from 0 written plainly first, ascending, then the rest in the order given
     */
    values?: string[] | undefined;
    /**
     * for a param every read of which is a lookup without `otherwise`: `values` are all the look
     * accepts
     */
    closed?: true | undefined;
};
/**
 * The fields one alternative of a layout reads, by kind, each in the look's order.
 */
export type AlternativeReads = {
    /**
     * text field → read
     */
    text: Record<string, FieldRead>;
    /**
     * image name → read
     */
    content: Record<string, FieldRead>;
    /**
     * param name → read
     */
    params: Record<string, FieldRead>;
};
/**
 * What a layout reads from an item: every field it can reach, in any alternative and in any pattern its slots can choose
 * or it places directly, by kind, in the look's order. A field is required if any alternative requires it. `size` is the
 * look's `sizes[layout]`, or null; `alternatives` gives each alternative's reads, `{}` for a layout without them;
 * `variants`, each variant's, what the layout reads of its items, `{}` in a look without them, the rest covering every
 * variant. A layout with a fixed design reads nothing.
 */
export type LayoutReads = AlternativeReads & {
    size: [number, number] | null;
    alternatives: Record<string, AlternativeReads>;
    variants: Record<string, AlternativeReads>;
};
/**
 * The names a generator accepts in a design.
 */
export type Vocabulary = {
    /**
     * `[]` in a look without a palette
     */
    colours: string[];
    /**
     * every pattern a design can choose, open ones once per shape; `[]` in a look without a palette
     */
    patterns: string[];
    motifs: string[];
    windows: string[];
    layouts: string[];
    fonts: string[];
    /**
     * the pattern slots and window slots items' designs choose: those the layouts use, but for those only layouts with a fixed design reach
     */
    slots: {
        patterns: string[];
        windows: string[];
    };
    /**
     * the look's named choices, each with its values; `{}` in a look without them
     */
    choices: Record<string, string[]>;
    /**
     * the perturbations `perturb` takes: the library's, then the look's own
     */
    perturbations: string[];
    /**
     * the look's variants, `[]` in a look without them; in a look with them, the other lists cover every variant
     */
    variants: string[];
};
/**
 * What createGenerator returns.
 */
export type Generator = {
    /**
     * gives every item without a design one (in a look with a palette, also every item whose design holds only layout choices, with those choices pinned), composed after the items before it; reads each item's `id` and `design` only, and its `variant` in a look with variants, and doesn't change the collection given
     */
    compose: (collection: Collection, options?: ComposeOptions) => ComposeResult;
    /**
     * up to `count` distinct designs for one item, each composed after the items before it; the same arguments give the same designs, and nothing is stored; throws "the look has no palette" in a look without one
     */
    options: (collection: Collection, id: string, options?: OptionsOptions) => Design[];
    /**
     * a new collection with `design` stored on the item; a new id is added at `at`, the end by default; an item whose design lacks `patterns`, such as one that holds only some colours, is a draft, which compose gives the rest; throws if the design doesn't pass check
     */
    choose: (collection: Collection, id: string, design: Design, options?: ChooseOptions) => Collection;
    /**
     * the stored items whose drawings `next`, a generator with a changed look, would change (their geometry, when either look has no palette), as `{ fixed, items }`: for each listed item, the layouts that differ, those either can't draw and those with no size, and its problems; `fixed` lists the same for the layouts both looks give a fixed design, compared once when the collection holds a stored design; changes nothing
     */
    changes: (collection: Collection, next: Generator, options?: ChangesOptions) => LookChanges;
    /**
     * the stored items whose drawings differ between `previous`, a generator from the version of moquette their designs were drawn with (0.2 or later), made from the look as that version drew it, and this generator, made from the same look with the edits this version needs, if any, each drawn as stored in every layout at the size this generator resolves and at each size in `options.sizes` (their geometry, in a look without a palette), as `{ fixed, items }`: for each listed item, the layouts that differ, those either can't draw and those with no size; `fixed` lists the same for the layouts this look gives a fixed design, compared once when the collection holds a stored design; skips drafts and, in a look with a palette, designs of layout choices only; throws for a 0.1 generator; changes nothing
     */
    changesSince: (collection: Collection, previous: Generator, options?: ChangesSinceOptions) => VersionChanges;
    /**
     * applies a look change (throws "the look has no palette" in a look without one): leaves a design of layout choices only as it is, keeps every stored design this generator can draw, storing the choices filled in for slots it lacks, the first value of each named choice it lacks and the colour drawn for each role it lacks, and gives a new design, composed in its place, to each it can't draw, keeping every choice it accepts
     */
    refit: (collection: Collection) => RefitResult;
    /**
     * render an item with its design into a named layout, filling a pattern slot or window slot the design lacks from its seed; throws, naming the item, if it has no design, a design of layout choices only, or no size for the layout; throws, naming the item, the layout and every field, with `error.problems`, if a required field the drawing reaches is missing (with `placeholders`, only a param), or a param matches no entry of a lookup it reaches (with `placeholders` too); throws, naming the item, the image and the path, for a path beside the collection that `images` doesn't read (no `images`, an error, nothing, or bytes that aren't PNG, JPEG or GIF), for an image with a `show` whose size it can't read (a plain URL from `images`, a header it can't read, a JPEG whose EXIF orientation isn't 1, a `data:` URL that isn't PNG, JPEG or GIF), and for a value in `options.content` checkCollection would refuse; in a look with variants, throws, naming the item and listing the variants, if the item names none and the look has no `defaultVariant`, or names one the look doesn't have; throws, naming the key, if options has a key draw doesn't have; throws "the look has no palette" in a look without one
     */
    draw: (item: Item, layout: string, options?: DrawOptions) => DrawResult;
    /**
     * what a layout places for an item, as data, without drawing: each region with its box, text lines and cutout outlines, the anchors and the alternative drawn; equal to draw with `placeholders: true`; reads only the design's layout choices and needs no palette; throws, naming the item, if it has no design or no size for the layout, and if a required param is missing or a param matches no entry of a lookup on a layout node it reaches, and, as draw does, for the item's variant; throws, naming the key, if options has a key geometry doesn't have
     */
    geometry: (item: Item, layout: string, options?: GeometryOptions) => Geometry;
    /**
     * the colour slot → hex map draw paints a design with, one for each of the look's roles; in a look with variants, those of `options.variant`, or `defaultVariant`, and throws if there is neither; throws if the design doesn't pass check or holds only layout choices; throws "the look has no palette" in a look without one
     */
    colours: (design: Design, options?: VariantOption) => Record<string, string>;
    /**
     * what each colour role can have: a role that is a hex colour, that colour; any other, the names of the palette's colours some design can have there; in a look with variants, the roles of `options.variant`, or `defaultVariant`, and throws if there is neither; throws "the look has no palette" in a look without one
     */
    roles: (options?: VariantOption) => Record<string, string | string[]>;
    /**
     * the hex colour a `text` node with the same `on`, `colour` and `light` draws in: `colour` (default ink), or `light` (default base) if that contrasts more with `on`; throws if `on` is missing, if options has another key or both `colour` and `color` or a value isn't a colour slot, if the design doesn't pass check or holds only layout choices; throws "the look has no palette" in a look without one
     */
    textColour: (design: Design, options: TextColourOptions) => string;
    /**
     * the item's missing fields and unmatched params, layout by layout, and the fields no layout reads; an item with a design is checked against what its design reaches, a draft against what its params reach in every alternative of each layout and every pattern its slots allow, and a design of layout choices only, in a look with a palette, against what its params reach in the alternative it names; a cutout's child is reached only when the item doesn't give the cutout's image; throws if the item's design doesn't fit
     */
    problems: (item: Item) => Problem[];
    /**
     * layout name → what it reads from an item
     */
    reads: Record<string, LayoutReads>;
    /**
     * returns the design; throws if it names a colour, pattern, shape or layout the generator doesn't have, if two of its roles have the same colour, or if it holds both `colours` and any of `base`, `accents` and `contrast`. A pattern for a slot items' designs don't choose isn't read. A design may lack a pattern slot or window slot the generator has; draw fills it from the design's seed. A design without colours, and any design in a look without a palette, is checked for its layout choices only. In a look with variants, the design is checked against `options.variant`, or `defaultVariant`: its roles' colours and the patterns of the slots the variant reaches; throws, listing the variants, if there is neither
     */
    check: (design: Design, options?: VariantOption) => Design;
    /**
     * a palette colour's hex value; throws "the look has no palette" in a look without one
     */
    hex: (name: string) => string;
    vocabulary: Vocabulary;
};
/**
 * A font loaded with loadFont. Text is set from its outlines.
 */
export type Font = {
    kind: "moquette-font";
    name: string;
    unitsPerEm: number;
    ascender: number;
    descender: number;
    capHeight: number;
    /**
     * outlines for one line of text, baseline at y = 0
     */
    layout: (text: string, size: number, options?: {
        tracking?: number;
    }) => {
        commands: Array<[string, ...number[]]>;
        advance: number;
    };
    /**
     * the glyphs for one line of text in font units: each glyph's id and x position, and the line's advance
     */
    glyphRun: (text: string, options?: {
        tracking?: number;
    }) => {
        glyphs: Array<{
            id: number;
            x: number;
        }>;
        advance: number;
    };
    /**
     * one glyph's outline in font units, baseline at y = 0, y increasing downwards; empty for a space
     */
    glyphOutline: (id: number) => Array<[string, ...number[]]>;
};
