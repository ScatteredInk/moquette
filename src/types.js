// JSDoc type definitions for the public API. The file has no runtime code; it is the source for the generated
// declarations (npm run types) and the API reference.

/**
 * The colours a generator may use: `colours` (or `colors`), colour name → hex (#rrggbb), and the options of PaletteOptions.
 * Designs store names, not hex values.
 * @typedef {PaletteOptions & ({ colours: Record<string, string> } | { colors: Record<string, string> })} Palette
 */

/**
 * The parts of a Palette besides its colours.
 * @typedef {object} PaletteOptions
 * @property {string[]} [loud]  names of loud colours, limited by ColourRules.rhythm and ColourRules.maxLoudAccents
 * @property {string} [ink]  hex colour for rules and outlines (default #000000)
 * @property {Record<string, string>} [fixed]  name → hex: colours of the look itself (e.g. vinyl black, paper white), usable as
 *   colour slots in patterns and layouts but never chosen as a design's base or accents
 */

/**
 * Rules for assigning palette colours to a design's colour slots.
 * @typedef {object} ColourRules
 * @property {number[]} [rhythm]  1 = a loud base, 0 = a quiet one, cycled through the series in order (default [0,1,0,0,1,0,1,0])
 * @property {number} [maxLoudAccents]  loud accents allowed on a quiet base (default 2; a loud base takes at most one)
 * @property {number} [minContrast]  WCAG contrast an accent should have against the base (default 1.5)
 * @property {boolean} [neighboursShare]  may a design reuse its predecessor's colours as accents? (default false)
 */

/**
 * A value: a constant, or a value node made by cycle(), cycleBy(), pick(), range(), step(), chance(), once(), shared(), param() or lookup().
 * @template T
 * @typedef {T | ValueNode} Value
 */

/**
 * A value node, as plain data: `{ value: 'cycle' | 'pick' | 'range' | 'step' | 'chance' | 'once' | 'shared' | 'param' | 'lookup', … }`.
 * @typedef {{ value: 'cycle' | 'pick' | 'range' | 'step' | 'chance' | 'once' | 'shared' | 'param' | 'lookup', [key: string]: any }} ValueNode
 */

/**
 * A pattern node, as plain data: `{ type: 'ground' | 'shape' | 'line' | 'layers' | 'repeat' | 'concentric' | 'rays' | 'turn' | 'skew' | 'subdivide' | 'ref', … }`, with `child` or `children`.
 * Build them with the constructors (ground(), shape(), repeat() …) or write them as JSON.
 * @typedef {{ type: string, [key: string]: any }} PatternNode
 */

/**
 * A layout node, as plain data: `{ type: 'split' | 'fill' | 'solid' | 'over' | 'edge' | 'cutout' | 'panels' | 'border' | 'anchor' | 'text' | 'box', … }`, with `child`, `children` or `parts`.
 * Any layout node can carry `anchor: 'name'` to have its box reported by draw(). A box's child, a split part's child, a
 * cutout's child and an entry of over can be a lookup() whose entries and `otherwise` are layout nodes.
 * @typedef {{ type: string, anchor?: string, [key: string]: any }} LayoutNode
 */

/**
 * What a pattern's region holds: a pattern node, a layout node, or a lookup() whose entries and `otherwise` are either.
 * Layout nodes in a region draw the design's slots and see the pattern's counters; text, anchors, a cutout's `content` and
 * `'auto'` split parts can't be drawn inside a pattern.
 * @typedef {PatternNode | LayoutNode | ValueNode} RegionChild
 */

/** a colour slot (base, a, b, c …, contrast, ink, or a fixed colour), or null to draw nothing @typedef {string | null} ColourSlot */
/** a point as fractions of the cell or region @typedef {[Value<number>, Value<number>]} Point */

/**
 * Options of the pattern constructors. Options typed `Value<…>` can be value nodes; the others take plain values only.
 * `when` draws the node only when it resolves true. American spellings are accepted: `color` for `colour`, `ruleColor` for `ruleColour`.
 * @typedef {{ when?: Value<boolean>, key?: string }} NodeOptions
 * @typedef {{ colour?: Value<ColourSlot>, color?: Value<ColourSlot> }} ColourOption
 * @typedef {NodeOptions & ColourOption & { at?: Point, size?: Value<number>, stretch?: boolean, rotate?: Value<number>, mirror?: Value<'x' | 'y'>, stroke?: Value<ColourSlot>, strokeWidth?: Value<number> }} ShapeOptions
 * @typedef {NodeOptions & ColourOption & { width?: Value<number>, cap?: 'butt' | 'round' | 'square', dash?: Value<number[] | 0 | false | null>, dashOffset?: Value<number>, at?: Point, size?: Value<number>, rotate?: Value<number>, mirror?: Value<'x' | 'y'> }} LineOptions
 * @typedef {NodeOptions & { lattice?: Value<'row' | 'square' | 'rect' | 'brick' | 'hex' | 'tri'>, across?: Value<number>, cell?: Value<number>, aspect?: Value<number>, offset?: Value<number>, bleed?: number, symmetry?: Value<string>, group?: 'p4m' | 'p4' | 'p6m' | 'p6' | 'p3m1' | 'p3', clip?: boolean }} RepeatOptions
 * @typedef {NodeOptions & { size?: Value<number>, of?: 'along', overlap?: boolean, clip?: boolean }} RowOptions
 * @typedef {NodeOptions & { at?: Point, from: Value<number> | 'cover', step?: Value<number>, ratio?: Value<number>, count?: Value<number> }} ConcentricOptions
 * @typedef {NodeOptions & ColourOption & { at?: Point, count: Value<number>, from?: Value<number> }} RaysOptions
 * @typedef {{ ruleColour?: ColourSlot, ruleColor?: ColourSlot }} RuleColourOption
 * @typedef {NodeOptions & RuleColourOption & { ratio?: Value<number>, depth: number, min?: number, stop?: Value<boolean>, rule?: number }} SubdivideOptions
 * @typedef {NodeOptions & { depth: number, else?: PatternNode }} RefOptions
 * `name`, given to ref(), is a pattern's name or a value that gives one (lookup, cycle, cycleBy, pick, once, shared).
 */

/**
 * Options of the layout constructors. `anchor` reports the node's box from draw(); `when` draws it only when true.
 * American spellings are accepted: `color`, `ruleColor`, and `'miter'` for border's join. A cutout's `content` names the
 * item's image it shows (`content[name]`); without the image it draws its child's pattern, and with no child the image is
 * required. A cutout without `content` shows no image.
 * @typedef {{ anchor?: string, when?: Value<boolean> }} LayoutOptions
 * @typedef {LayoutOptions & RuleColourOption & { rule?: Value<number | boolean> }} SplitOptions
 * @typedef {[Value<number> | '*' | 'auto', LayoutNode] | [Value<number> | '*' | 'auto', LayoutNode, { min?: Value<number> }]} SplitPart
 * @typedef {LayoutOptions & { strip?: boolean }} FillOptions
 * @typedef {LayoutOptions & ColourOption & { side?: Value<'left' | 'right' | 'top' | 'bottom'>, thickness?: Value<number> }} EdgeOptions
 * @typedef {LayoutOptions & ColourOption & { shape?: string, windowSlot?: string, content?: string, at?: Point, size?: Value<number>, stroke?: Value<ColourSlot>, strokeWidth?: Value<number>, duotone?: [ColourSlot | ColourSlot[], ColourSlot | ColourSlot[]] }} CutoutOptions
 * @typedef {LayoutOptions & RuleColourOption & { slots: string[], count?: Record<number, number>, jitter?: Value<number>, rule?: Value<number | boolean> }} PanelsOptions
 * @typedef {LayoutOptions & { thickness?: Value<number>, slot: string, join?: Value<'mitre' | 'miter' | 'butt' | 'corner'>, corner?: ColourSlot | 'pattern' | PatternNode }} BorderOptions
 * @typedef {LayoutOptions & { at: Point, size: Point }} BoxOptions
 */

/**
 * Options of the `text` layout node. `anchor` reports the node's box from draw(); `when` draws it only when true.
 * Limits: glyphs are set left to right with the font's kerning and ligatures, without complex shaping or bidirectional
 * layout, so complex scripts and right-to-left text aren't supported. Newlines and other whitespace in the text count as
 * spaces; lines break only where the text wraps. With `fit: 'none'`, lines beyond `lines` are dropped without an error.
 * `light` defaults to `'base'`; `color` is accepted for `colour`, and `'center'` for `'centre'`. The field is required unless
 * `optional` is true (default false); an optional field that is missing, or `""`, draws nothing.
 * @typedef {LayoutOptions & ColourOption & { field: string, optional?: boolean, font?: Value<string>, size?: Value<number>, on?: Value<ColourSlot>, light?: Value<ColourSlot>, align?: Value<'left' | 'centre' | 'center' | 'right'>, valign?: Value<'top' | 'middle' | 'bottom'>, case?: Value<'none' | 'upper'>, tracking?: Value<number>, leading?: Value<number>, lines?: Value<number>, fit?: Value<'shrink' | 'none'>, pad?: Value<number>, rotate?: Value<0 | 90 | 270> }} TextOptions
 */

/**
 * A shape as path commands in the unit box [-.5, .5]²: `['M', x, y]`, `['L', x, y]`, `['A', r, large, sweep, x, y]`, `['Z']`.
 * @typedef {Array<[string, ...number[]]>} ShapeCommands
 */

/**
 * A shape built from other shapes, an entry of a look's `userShapes`: its parts, each placed in the unit box and joined
 * to the area built so far, or cut from it, in order. The result is clipped to the box. Random values in its parts are
 * drawn once per design, from the design's seed and the shape's name, so a design draws the same shape wherever it is used.
 * @typedef {object} BuiltShape
 * @property {ShapePart[]} parts
 */

/**
 * One part of a built shape. Options other than `shape` and `key` can be `pick`, `range`, `chance`, `lookup`, `param` or
 * `once(value, key)`; `shape` can be a name, `pick` or `lookup`.
 * @typedef {object} ShapePart
 * @property {Value<string>} shape  a shape's name: built-in, parametric, or one of the look's own, built or not
 * @property {[Value<number>, Value<number>] | Value<[number, number]>} [at]  the part's centre, as fractions of the box from its top-left corner (default [.5, .5]); each number a value, or the point one value
 * @property {Value<number | [number, number]> | [Value<number>, Value<number>]} [size]  a fraction of the box, or [w, h] (default 1); [w, h] only when no shape the part can name keeps its proportions
 * @property {Value<number>} [rotate]  degrees about the part's centre (default 0)
 * @property {Value<'x' | 'y'>} [mirror]  flip the part across its centre
 * @property {Value<boolean>} [cut]  true cuts the part from the area; false joins it (default false)
 * @property {Value<boolean>} [when]  false leaves the part out
 * @property {string} [key]  names the part for its random values in place of its place in `parts`, so a part inserted before it changes none of them
 */

/**
 * A look: the argument to createGenerator. Without a palette, a look gives geometry only: only layouts, fonts, shapes and
 * sizes are checked; colour slots, `patterns` and `slots` are kept but neither checked nor read; designs hold only layout
 * choices; and options, draw, refit, hex, colours and textColour throw "the look has no palette".
 * @typedef {object} GeneratorConfig
 * @property {Palette} [palette]  the colours designs are drawn in
 * @property {Record<string, LayoutNode | Record<string, LayoutNode>>} layouts  layout name → layout, or → { alternative: layout } for a choice the design records
 * @property {string[] | Record<string, true | PatternNode | { pattern: PatternNode, choice: boolean }>} [patterns]  the patterns designs may use: a list of built-in pattern names, or `{ name: true | pattern | { pattern, choice } }`, where `true` chooses the built-in pattern of that name and a pattern node adds one of your own; `{ pattern, choice: false }` adds one that is drawn only through `ref` and is never chosen for a slot (default: every built-in pattern this generator can draw, leaving out open ones when there are no motifs and ones that use accent slots beyond `accents`). Open patterns such as "tiles" are filled from `motifs`. Every pattern given is a choice for every slot unless `slots` limits it. Names of your own patterns use letters, digits, `_`, `-` and `.`.
 * @property {string[]} [motifs]  shapes that fill open patterns' motif
 * @property {string[]} [windows]  shapes a cutout may take from the design (default: `motifs`, without bar, arc, band and lens)
 * @property {Record<string, Font>} [fonts]  fonts for `text` layout nodes, by name, loaded with loadFont
 * @property {Record<string, string[]>} [slots]  limit a pattern slot to some of the patterns, e.g. `{ trim: ['dots', 'zigzag'] }`
 * @property {Record<string, ShapeCommands | BuiltShape>} [userShapes]  additional shapes, by name (letters, digits, `_`, `-` and `.`): path commands, or a shape built from other shapes
 * @property {number} [accents]  accent colours per design, 0 to 26, in slots a to z (default 3; the palette needs at least accents + 3 colours)
 * @property {ColourRules} [rules]  colour rules
 * @property {boolean} [spread]  give each item the patterns, window shapes and layout alternatives used least by earlier items (default true); false picks at random, avoiding only the previous item's choice
 * @property {Record<string, [number, number]>} [sizes]  layout name → [width, height], the size draw uses for a layout when neither its options nor the item give one; the CLI reads it too
 * @property {Record<string, Design>} [fixed]  layout name → the fixed design that layout is drawn with on every item, in place of the item's design. It is checked as a design and given in full: base, accents, contrast, a pattern for every pattern slot and a shape for every window slot the layout reaches with it, the layout's alternative if it has alternatives, and the seed; without a palette, only window slots, alternative and seed. The layout reads nothing of the item but its size: text, param, lookup, a cutout's content and 'auto' parts are refused in it, in the patterns its fixed design reaches and in the built shapes those name. Slots only such layouts reach, and such a layout's alternative, aren't chosen by items' designs
 * @property {string} [moquette]  the major.minor version of moquette the look's designs were approved under, such as "0.4"; written by the application or designer, never by moquette. createGenerator refuses the look when it names another minor version (from 1.0, another major), unless given `upgrading`
 */

/**
 * Options of createGenerator.
 * @typedef {object} CreateGeneratorOptions
 * @property {boolean} [upgrading]  make the generator for a look whose `moquette` names another version, which is otherwise refused (default false)
 */

/**
 * The choices for one item. JSON-serialisable; drawing the same design again gives identical output. A design without
 * `base` holds only layout choices (`windows`, `layouts` and `seed`): in a look with a palette, its item is a draft with
 * those choices pinned; in a look without a palette, every design is one, and is whole.
 * @typedef {object} Design
 * @property {string} [base]  the base colour's name
 * @property {string[]} [accents]  accent colour names, in slot order a, b, c …
 * @property {Record<string, string>} [patterns]  pattern slot → pattern name ("dots", or "tiles(triangle)" for an open pattern)
 * @property {Record<string, string>} [windows]  window slot (e.g. "window") → shape name, for cutouts shaped by the design
 * @property {Record<string, string>} [layouts]  layout name → chosen alternative, for layouts that have alternatives
 * @property {number} seed  integer seed for all other numbers (layout proportions, pattern details)
 * @property {string} [contrast]  the contrast colour's name. compose and options store it on every design they make: the palette colour, other than the base and accents, furthest from them, or, with options' keep: ['colours'], the kept design's contrast. A design without it (saved before 0.2), or with null, is drawn with that derived colour
 */

/**
 * An image in an item's `content`: a string, a path beside the collection or a URL, or `{ src, show }`, the image and
 * the part of it every cutout shows as large as fits in its outline. `{ src }`, or `show: null`, is the string `src`.
 * @typedef {object} ImagePart
 * @property {string} src  the image: a path beside the collection or a URL, as a string in `content` is; with a `show`, a
 *   path or a `data:` URL, whose size draw reads from its bytes
 * @property {[number, number, number, number] | null} [show]  the part, `[x, y, width, height]`: fractions of the image's
 *   width and height from its top-left; `x` and `y` at least 0, `width` and `height` above 0, `x + width` and
 *   `y + height` at most 1. `[0, 0, 1, 1]` is the whole image
 */

/**
 * One item of a collection: its information and, once composed, its design. Every field but `id` is optional, and `null`
 * counts as absent; any other key is refused.
 * @typedef {object} Item
 * @property {string} id  the item's identity, unique in the collection, e.g. a post's slug; an item without a stored design
 *   is composed from it
 * @property {Record<string, string> | null} [text]  field → text, set by the layout's `text` nodes
 * @property {Record<string, string | ImagePart> | null} [content]  image name → a path beside the collection (`images/a.png`, read with draw's `images`) or a URL (with a scheme, or starting with `/`), or `{ src, show }` naming the part to show; shown in the cutouts whose `content` names it; a path with a `..` segment or a backslash is refused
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
 * A part of a design that a generator's options can keep: `colours` (base, accents and contrast), `patterns`, `windows`,
 * `layouts` or `seed`. `colors` is accepted for `colours`.
 * @typedef {'colours' | 'colors' | 'patterns' | 'windows' | 'layouts' | 'seed'} DesignPart
 */

/**
 * Options of a generator's options.
 * @typedef {object} OptionsOptions
 * @property {number} [count]  the most designs to return, a whole number from 1 (default 6)
 * @property {number} [roll]  a whole number; another roll gives another set of designs (default 0)
 * @property {DesignPart[]} [keep]  parts that are the same in every design, taken from `current`, else from the item's stored design
 * @property {Design | null} [current]  a design to keep parts from in place of the item's stored design, e.g. one not stored yet; it must pass check
 * @property {number | null} [at]  for a new item, its place from 0, before the item now at that place (default: the end); refused for an item in the collection
 */

/**
 * Options of a generator's choose.
 * @typedef {object} ChooseOptions
 * @property {number | null} [at]  for a new item, its place from 0 (default: the end); refused for an item in the collection
 */

/**
 * Options of a generator's changes.
 * @typedef {object} ChangesOptions
 * @property {Record<string, Array<[number, number]>>} [sizes]  layout name → sizes [width, height] at which both generators also draw every item, besides the size each resolves (the item's `sizes[layout]`, else its own look's)
 */

/**
 * One item listed by a generator's changes, named by its id. An item whose drawings differ, or that has problems, has
 * `layouts`; an item one of the two generators can't draw has `error` in their place. Every item listed has `problems`.
 * @typedef {object} LookChange
 * @property {string} id  the item's id
 * @property {string[]} [layouts]  the layouts whose drawings differ, including those the new generator doesn't have or has no size for
 * @property {string[]} [unsized]  layouts not compared because the current generator has no size for them (not the item's `sizes` or its look's) and the options' `sizes` add none
 * @property {string} [error]  why the item can't be drawn, beginning "the current look" or "the new look"
 * @property {Problem[]} problems  the item's problems against the new look, as its `problems` gives them; when the new look
 *   can't check the item's design, against its layouts as a whole, as for a draft
 */

/**
 * The entry changes and changesSince list first, once, for the layouts with a fixed design in both looks (for changesSince,
 * in this generator's look) whose drawings differ. Such layouts are left out of the items' entries.
 * @typedef {object} FixedChange
 * @property {true} fixed
 * @property {string[]} layouts  the layouts with a fixed design whose drawings differ, including those the new generator has no size for
 * @property {string[]} [unsized]  (changes) layouts not compared because the current generator has no size for them, no stored item gives one and the options' `sizes` add none
 */

/**
 * Options of a generator's changesSince.
 * @typedef {object} ChangesSinceOptions
 * @property {Record<string, Array<[number, number]>>} [sizes]  layout name → sizes [width, height] at which both generators also draw every item, besides the size this generator resolves (the item's `sizes[layout]`, else the look's)
 */

/**
 * One item listed by a generator's changesSince, named by its id: `layouts` for an item whose drawings differ between the
 * two versions, `error` for an item either can't draw.
 * @typedef {object} VersionChange
 * @property {string} id  the item's id
 * @property {string[]} [layouts]  the layouts whose drawings differ, in the order of this generator's layouts
 * @property {string} [error]  why the item can't be drawn, beginning "the previous version" or "this version"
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
 * @property {Record<string, string | ImagePart | null> | null} [content]  image name → a path beside the collection, a URL or `{ src, show }`, shown in the cutouts whose `content` names it; a value replaces the item's whole, `show` included
 * @property {Record<string, any> | null} [params]  values for param() in the layout; a number must be a number, not text such as "0.5"
 * @property {Record<string, string | null> | null} [text]  field → text, set by the layout's `text` nodes
 * @property {(path: string) => Uint8Array | string | { href: string, size: [number, number] }} [images]  reads a path beside the collection the drawing shows, once a drawing: its bytes (PNG, JPEG or GIF), written as a `data:` URL; a URL written as the href; or `{ href, size }`, the URL and the image's [width, height] in pixels. For an image with a `show`, its size is read from the bytes' header, or given as `size`; a plain URL throws. Without it, a path throws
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
 * @property {Record<string, string | ImagePart | null> | null} [content]  image name → a path beside the collection, a URL or `{ src, show }`; a `show` doesn't change what geometry places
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
 */

/**
 * One line of a text node, as set in its font: the text (after `case`) and its box from cap height to baseline, turned
 * with the node's `rotate`.
 * @typedef {object} TextLine
 * @property {string} text
 * @property {[number, number, number, number]} box  [x, y, width, height]
 */

/**
 * One node a layout places. `path` is the list of keys that locate the node in the look, e.g.
 * `["layouts", "sleeve", "right", "parts", 0, 1]`; it is not a stable id. `box` is the region the node is drawn in; for a
 * `box` node, the box it places its child in; for a cutout, its size square, as its anchor. A cutout's child is a region of
 * its own (its path ends in `"child"`), clipped by the cutout's outline: a `fill` with the box its pattern or image is
 * painted in, any other node with the outline's bounding box. Nothing inside a pattern has a region.
 * A node a lookup chooses has a path through the lookup's `values` and its key, or through `otherwise`, e.g.
 * `[…, "child", "values", "12"]`; the lookup has no region of its own.
 * Numbers are rounded to 2 decimal places.
 * @typedef {object} Region
 * @property {Array<string | number>} path
 * @property {string} type  the node's type: split, fill, solid, over, edge, cutout, panels, border, anchor, text or box
 * @property {string} [slot]  as the node names it
 * @property {string[]} [slots]  as the node names them
 * @property {string} [field]  as the node names it
 * @property {string} [content]  as the node names it
 * @property {string} [shape]  as the node names it
 * @property {[number, number, number, number]} box  [x, y, width, height]
 * @property {TextLine[]} [lines]  a text node's lines; `[]` when it sets nothing
 * @property {string} [font]  a text node's font, as its name in the look's `fonts`; given when the node sets text
 * @property {number} [fontSize]  a text node's fitted font size, in px; given when the node sets text
 * @property {0 | 90 | 270} [rotate]  a text node's rotation: which edge of each line's box is its baseline
 * @property {string} [outline]  a cutout's outline, as SVG path data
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
 * `unread`: a field of the item's text, content or params that no layout reads.
 * @typedef {object} Problem
 * @property {string} item  the item's id
 * @property {string} [layout]  for a missing or unmatched field, the layout that reads it
 * @property {string} [alternative]  for a missing or unmatched field of a layout with alternatives, the alternative the
 *   design draws
 * @property {'text' | 'content' | 'params'} kind
 * @property {string} field
 * @property {any} [value]  for an unmatched param, its value
 * @property {'missing' | 'unmatched' | 'unread'} problem
 */

/**
 * One field a layout reads. A text field is required unless every text node reading it is optional; an image, when a
 * cutout naming it has no child; a param, unless every read (param() or lookup()) has `otherwise`.
 * @typedef {object} FieldRead
 * @property {boolean} required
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
 * What a layout reads from an item: every field it can reach, in any alternative and in any pattern its slots can choose,
 * by kind, in the look's order. A field is required if any alternative requires it. `size` is the look's `sizes[layout]`,
 * or null; `alternatives` gives each alternative's reads, `{}` for a layout without them. A layout with a fixed design reads
 * nothing.
 * @typedef {AlternativeReads & { size: [number, number] | null, alternatives: Record<string, AlternativeReads> }} LayoutReads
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
 */

/**
 * @typedef {object} Generator
 * @property {(collection: Collection, options?: ComposeOptions) => ComposeResult} compose  gives every item without a design one (in a look with a palette, also every item whose design holds only layout choices, with those choices pinned), composed after the items before it; reads each item's `id` and `design` only, and doesn't change the collection given
 * @property {(collection: Collection, id: string, options?: OptionsOptions) => Design[]} options  up to `count` distinct designs for one item, each composed after the items before it; the same arguments give the same designs, and nothing is stored; throws "the look has no palette" in a look without one
 * @property {(collection: Collection, id: string, design: Design, options?: ChooseOptions) => Collection} choose  a new collection with `design` stored on the item; a new id is added at `at`, the end by default; throws if the design doesn't pass check
 * @property {(collection: Collection, next: Generator, options?: ChangesOptions) => Array<FixedChange | LookChange>} changes  the stored items whose drawings `next`, a generator with a changed look, would change (their geometry, when either look has no palette), with the layouts affected, and the items either can't draw; a layout both looks give a fixed design is compared once and listed first, in one `{ fixed: true, layouts }` entry, when the collection holds a stored design; changes nothing
 * @property {(collection: Collection, previous: Generator, options?: ChangesSinceOptions) => Array<FixedChange | VersionChange>} changesSince  the layouts with a fixed design that differ, in one entry first, and the stored items whose drawings differ between `previous`, a generator from the version of moquette their designs were drawn with (0.2 or later), and this generator, each drawn as stored in every layout at the size this generator resolves and at each size in `options.sizes` (their geometry, in a look without a palette), with the layouts that differ, and the items either can't draw; skips drafts and, in a look with a palette, designs of layout choices only; throws for a 0.1 generator, and for an item and layout with no size; changes nothing
 * @property {(collection: Collection) => RefitResult} refit  applies a look change (throws "the look has no palette" in a look without one): leaves a design of layout choices only as it is, keeps every stored design this generator can draw, storing the choices filled in for slots it lacks and, if it has no contrast, the one this generator derives, and gives a new design, composed in its place, to each it can't draw, keeping every choice it accepts
 * @property {(item: Item, layout: string, options?: DrawOptions) => DrawResult} draw  render an item with its design into a named layout, filling a pattern slot or window slot the design lacks from its seed; throws, naming the item, if it has no design, a design of layout choices only, or no size for the layout; throws, naming the item, the layout and every field, with `error.problems`, if a required field the drawing reaches is missing (with `placeholders`, only a param), or a param matches no entry of a lookup it reaches (with `placeholders` too); throws, naming the item, the image and the path, for a path beside the collection that `images` doesn't read (no `images`, an error, nothing, or bytes that aren't PNG, JPEG or GIF), for an image with a `show` whose size it can't read (a plain URL from `images`, a header it can't read, a JPEG whose EXIF orientation isn't 1, a `data:` URL that isn't PNG, JPEG or GIF), and for a value in `options.content` checkCollection would refuse; throws, naming the key, if options has a key draw doesn't have; throws "the look has no palette" in a look without one
 * @property {(item: Item, layout: string, options?: GeometryOptions) => Geometry} geometry  what a layout places for an item, as data, without drawing: each region with its box, text lines and cutout outlines, the anchors and the alternative drawn; equal to draw with `placeholders: true`; reads only the design's layout choices and needs no palette; throws, naming the item, if it has no design or no size for the layout, and if a required param is missing or a param matches no entry of a lookup on a layout node it reaches; throws, naming the key, if options has a key geometry doesn't have
 * @property {(design: Design) => Record<string, string>} colours  the colour slot → hex map draw paints a design with: base, the accent slots, contrast (the derived one, for a design without one), ink and every fixed colour; throws if the design doesn't pass check or holds only layout choices; throws "the look has no palette" in a look without one
 * @property {(design: Design, options: TextColourOptions) => string} textColour  the hex colour a `text` node with the same `on`, `colour` and `light` draws in: `colour` (default ink), or `light` (default base) if that contrasts more with `on`; throws if `on` is missing, if options has another key or both `colour` and `color` or a value isn't a colour slot, if the design doesn't pass check or holds only layout choices; throws "the look has no palette" in a look without one
 * @property {(item: Item) => Problem[]} problems  the item's missing fields and unmatched params, layout by layout, and the fields no layout reads; an item with a design is checked against what its design reaches, a draft against what its params reach in every alternative of each layout and every pattern its slots allow, and a design of layout choices only, in a look with a palette, against what its params reach in the alternative it names; throws if the item's design doesn't fit
 * @property {Record<string, LayoutReads>} reads  layout name → what it reads from an item
 * @property {(design: Design) => Design} check  returns the design; throws if it names a colour, pattern, shape or layout the generator doesn't have, if its base is also one of its accents, or if its contrast is its base or one of its accents. A design may lack a pattern slot or window slot the generator has; draw fills it from the design's seed. A design without `base`, and any design in a look without a palette, is checked for its layout choices only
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
