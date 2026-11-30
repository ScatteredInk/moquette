// JSDoc type definitions for the public API. The file has no runtime code; it is the source for the generated
// declarations (npm run types) and the API reference.

/**
 * The colours a generator may use.
 * @typedef {object} Palette
 * @property {Record<string, string>} colours  colour name → hex (#rrggbb). Designs store names, not hex values.
 * @property {string[]} [loud]  names of loud colours, limited by ColourRules.rhythm and ColourRules.maxLoudAccents
 * @property {string} [ink]  hex colour for rules and outlines (default #000000)
 * @property {Record<string, string>} [fixed]  role → hex: colours of the style itself (e.g. vinyl black, paper white), usable as
 *   colour roles in patterns and layouts but never chosen as a design's base or accents
 */

/**
 * Rules for assigning palette colours to a design's colour roles.
 * @typedef {object} ColourRules
 * @property {number[]} [rhythm]  1 = a loud base, 0 = a quiet one, cycled through the sequence (default [0,1,0,0,1,0,1,0])
 * @property {number} [maxLoudAccents]  loud accents allowed on a quiet base (default 2; a loud base takes at most one)
 * @property {number} [minContrast]  WCAG contrast an accent should have against the base (default 1.5)
 * @property {boolean} [neighboursShare]  may a design reuse its predecessor's colours as accents? (default false)
 */

/**
 * A value: a constant, or a value node made by cycle(), pick(), range(), step(), chance(), once() or param().
 * @template T
 * @typedef {T | ValueNode} Value
 */

/**
 * A value node, as plain data: `{ value: 'cycle' | 'pick' | 'range' | 'step' | 'chance' | 'once' | 'shared' | 'param', … }`.
 * @typedef {{ $: string, [key: string]: any }} ValueNode
 */

/**
 * A pattern node, as plain data: `{ type: 'ground' | 'shape' | 'line' | 'layers' | 'repeat' | 'concentric' | 'rays' | 'turn' | 'skew' | 'subdivide' | 'ref', … }`, with `child` or `children`.
 * Build them with the constructors (ground(), shape(), repeat() …) or write them as JSON.
 * @typedef {{ n: string, [key: string]: any }} PatternNode
 */

/**
 * A layout node, as plain data: `{ type: 'split' | 'fill' | 'solid' | 'over' | 'edge' | 'cutout' | 'panels' | 'border' | 'anchor' | 'text' | 'box', … }`, with `child`, `children` or `parts`.
 * Any layout node can carry `anchor: 'name'` to have its box reported by draw().
 * @typedef {{ l: string, anchor?: string, [key: string]: any }} LayoutNode
 */

/**
 * A shape as path commands in the unit box [-.5, .5]²: `['M', x, y]`, `['L', x, y]`, `['A', r, large, sweep, x, y]`, `['Z']`.
 * @typedef {Array<[string, ...number[]]>} ShapeCommands
 */

/**
 * The argument to createGenerator.
 * @typedef {object} GeneratorConfig
 * @property {Palette} palette
 * @property {Record<string, LayoutNode | Record<string, LayoutNode>>} layouts  layout name → layout, or → { alternative: layout } for a choice the design records
 * @property {string[]} [patterns]  recipe names to choose from (default: all). Open patterns such as "tiles" are filled from `shapes`.
 * @property {string[]} [shapes]  shapes that fill open patterns' shape slots
 * @property {string[]} [outlines]  shapes a cutout may take from the design (default: `shapes`)
 * @property {Record<string, Font>} [fonts]  fonts for `text` layout nodes, by name, loaded with loadFont
 * @property {Record<string, string[]>} [roles]  limit a role to some of the patterns, e.g. `{ trim: ['dots', 'zigzag'] }`
 * @property {Record<string, PatternNode>} [recipes]  additional recipes, by name
 * @property {Record<string, ShapeCommands>} [userShapes]  additional shapes, by name
 * @property {number} [accents]  accent colours per design (default 3; the palette needs at least accents + 3 colours)
 * @property {ColourRules} [rules]  colour rules
 * @property {boolean} [spread]  give each item the patterns, shapes and layout alternatives used least by earlier items (default true); false picks at random, avoiding only the previous item's choice
 */

/**
 * The choices for one item. JSON-serialisable; drawing the same design again gives identical output.
 * @typedef {object} Design
 * @property {string} base  the base colour's name
 * @property {string[]} accents  accent colour names, in role order a, b, c …
 * @property {Record<string, string>} patterns  pattern role → pattern name ("dots", or "tiles(triangle)" for an open pattern)
 * @property {Record<string, string>} [shapes]  shape role (e.g. "window") → shape name, for cutouts shaped by the design
 * @property {Record<string, string>} [layouts]  layout name → chosen alternative, for layouts that have alternatives
 * @property {number} variant  integer seed for all other numbers (layout proportions, pattern details)
 * @property {string} [contrast]  pin the contrast colour instead of deriving it
 */

/**
 * An item to compose a design for. Pinned fields override generated ones.
 * @typedef {object} Item
 * @property {string | number} seed  stable identifier for the item, e.g. a post slug
 * @property {Partial<Design>} [pinned]  fields to fix; `patterns`, `shapes` and `layouts` may be partial
 */

/**
 * @typedef {object} DrawOptions
 * @property {string} [id]  id prefix, to keep two copies of a drawing on one page apart
 * @property {Record<string, string>} [content]  role → image URL, shown in that role's cutout instead of its pattern
 * @property {Record<string, any>} [params]  values for param() in the layout
 * @property {Record<string, string>} [text]  field → text, set by the layout's `text` nodes
 * @property {boolean} [inner]  return the drawing without its `<svg>` wrapper
 * @property {string} [preserveAspectRatio]  set on the `<svg>` element
 * @property {number} [minCell]  smallest cell, in pixels, that recursion draws into (default 1)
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
 */

/**
 * The names a generator accepts in a design.
 * @typedef {object} Vocabulary
 * @property {string[]} colours
 * @property {string[]} patterns  every pattern a design can choose, open ones once per shape
 * @property {string[]} shapes
 * @property {string[]} outlines
 * @property {string[]} layouts
 * @property {string[]} fonts
 * @property {{ patterns: string[], shapes: string[] }} roles  the roles the layouts use
 */

/**
 * @typedef {object} Generator
 * @property {(items: Item[]) => Design[]} compose  designs for items in order; each design depends only on the items before it
 * @property {(design: Design, layout: string, width: number, height: number, options?: DrawOptions) => DrawResult} draw  render a design into a named layout
 * @property {(design: Design) => Design} check  returns the design; throws if it names a colour, pattern, shape or layout the generator doesn't have
 * @property {(name: string) => string} hex  a palette colour's hex value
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
 */

export {};
