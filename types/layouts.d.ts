/**
 * cut the region along x or y; parts are [size, child] or [size, child, { min }], size a fraction (or value) of the length,
 * '*' for the rest, or 'auto' for the length its text needs along its lines; when 'auto' parts need room, '*' parts give
 * way first, then parts with a `min` (a fraction or value of the length), each down to its min;
 * `{ rule, ruleColour }` draws a line of that width in px (`true` = 4) on each cut, in `ruleColour` (default `ink`)
 * @param {'x' | 'y'} axis
 * @param {Array<import('./types.js').SplitPart>} parts
 * @param {import('./types.js').SplitOptions} [opts]
 * @returns {import('./types.js').LayoutNode}
 */
export function split(axis: "x" | "y", parts: Array<import("./types.js").SplitPart>, opts?: import("./types.js").SplitOptions): import("./types.js").LayoutNode;
/**
 * fill the region with the design's pattern for a pattern slot, or with one of the look's patterns, named in place of a slot:
 * `fill({ pattern, key })`. No design records such a pattern; its random values are drawn under `key`, by default its name.
 * `{ grid: [columns, rows] }` lays a grid over the region, which a subdivide that divides the region cuts along;
 * `{ strip: false }` turns off the strip rules for long thin regions
 * @param {string | (import('./types.js').PlacedPattern & import('./types.js').FillOptions)} slot  the slot, or `{ pattern, key }`
 * @param {import('./types.js').FillOptions} [opts]
 * @returns {import('./types.js').LayoutNode}
 */
export function fill(slot: string | (import("./types.js").PlacedPattern & import("./types.js").FillOptions), opts?: import("./types.js").FillOptions): import("./types.js").LayoutNode;
/**
 * fill the region with a colour slot
 * @param {import('./types.js').Value<import('./types.js').ColourSlot>} colour
 * @param {import('./types.js').LayoutOptions} [opts]
 * @returns {import('./types.js').LayoutNode}
 */
export function solid(colour: import("./types.js").Value<import("./types.js").ColourSlot>, opts?: import("./types.js").LayoutOptions): import("./types.js").LayoutNode;
/**
 * stack layout nodes over the same region
 * @param {...import('./types.js').LayoutNode} children
 * @returns {import('./types.js').LayoutNode}
 */
export function over(...children: import("./types.js").LayoutNode[]): import("./types.js").LayoutNode;
/**
 * stack layout nodes over the same region, the patterns in all but the last parting round the cutouts the last one holds:
 * `{ strength, reach }`, `strength` from 0 to 1 how much of what lies under a cutout is pushed out from there, and `reach`,
 * from 0.05 to 2 of the region's shorter side, how far past it anything moves
 * @param {import('./types.js').AroundOptions} opts
 * @param {...import('./types.js').LayoutNode} children
 * @returns {import('./types.js').LayoutNode}
 */
export function around(opts: import("./types.js").AroundOptions, ...children: import("./types.js").LayoutNode[]): import("./types.js").LayoutNode;
/**
 * a stripe along one side: `{ side: 'left'|'right'|'top'|'bottom', thickness, colour, when }`; `thickness` is a fraction of the region's width or height
 * @param {import('./types.js').EdgeOptions} opts
 * @returns {import('./types.js').LayoutNode}
 */
export function edge(opts: import("./types.js").EdgeOptions): import("./types.js").LayoutNode;
/**
 * a region outlined by a shape: `{ shape | windowSlot, content, fit, at, size, rotate, mirror, stroke, strokeWidth, duotone }`,
 * showing the image the item's `content[content]` names, else its child, else `colour`; the child, any layout node or a
 * lookup of them, is clipped to the outline and framed by its bounding box, except a `fill`, which fills a box 1.2 × size
 * about the centre; `size` is a fraction of the region's shorter side, or `[w, h]`, fractions of its width and height, or
 * `'auto'`: the child's text is set in the region, and the outline goes round its lines with the text's own `pad`;
 * `mirror` and then `rotate` (degrees clockwise, about the centre) turn the outline and everything in it;
 * an image is required when the cutout has no child; what the child reads is required only when it is drawn;
 * with `fit: 'contain'` the whole image lies inside the outline, over the child, else over `colour`;
 * `stroke` (a colour slot) and `strokeWidth` (px) draw its edge;
 * `duotone` (two or more colour slots, from shadows to highlights) recolours the image through their colours;
 * `{ darkFirst: [slots] }` in it gives its slots darkest first, and one end may be a list of slots, of which the first
 * standing off the other end is used
 * @param {import('./types.js').CutoutOptions} opts
 * @param {import('./types.js').LayoutNode} [child]
 * @returns {import('./types.js').LayoutNode}
 */
export function cutout(opts: import("./types.js").CutoutOptions, child?: import("./types.js").LayoutNode): import("./types.js").LayoutNode;
/**
 * a run of panels along the longer side: `{ slots, count: { minWidth: n, … }, jitter, rule, ruleColour }`; an entry of `slots` is a slot or `{ pattern, key }`; `rule` in px (`true` = 6)
 * @param {import('./types.js').PanelsOptions} opts
 * @returns {import('./types.js').LayoutNode}
 */
export function panels(opts: import("./types.js").PanelsOptions): import("./types.js").LayoutNode;
/**
 * strips round all four sides: `{ thickness, slot, join: 'mitre'|'butt'|'corner', corner }`, with `pattern` and `key` in place of `slot` for one of the look's patterns, `thickness` in px — a larger border shows more of the same pattern
 * @param {import('./types.js').BorderOptions} opts
 * @returns {import('./types.js').LayoutNode}
 */
export function border(opts: import("./types.js").BorderOptions): import("./types.js").LayoutNode;
/**
 * an empty region that only reports its box
 * @param {string} name
 * @returns {import('./types.js').LayoutNode}
 */
export function anchor(name: string): import("./types.js").LayoutNode;
/**
 * Text from the drawn item's `text: { [field]: '…' }` (with draw's `options.text` laid over it), set in one of the generator's fonts and drawn as outlines:
 * `{ field, optional, font, size, colour, on, light, align, valign, case, tracking, leading, lines, fit, stretch, gap, repeat, slight, equal, bar, pad, rotate, overprint }`; with `on` (a colour slot), the text takes `colour` or `light`, whichever contrasts more with it.
 * The field is required unless `optional` is true; an optional field that is missing draws nothing.
 * Limits: glyphs are set left to right with the font's kerning and ligatures, without complex shaping or bidirectional
 * layout, so complex scripts and right-to-left text aren't supported. Newlines and other whitespace in the text count as
 * spaces; lines break only where the text wraps. With `fit: 'none'`, lines beyond `lines` are dropped without an error. With
 * `fit: 'fill'`, each line is as wide as the region, and the letters are stretched until the lines fill its height.
 * @param {import('./types.js').TextOptions} opts
 * @returns {import('./types.js').LayoutNode}
 */
export function text(opts: import("./types.js").TextOptions): import("./types.js").LayoutNode;
/**
 * A child region placed within this one, as fractions of its box: `{ at: [x, y], size: [w, h] }` (top-left corner and size)
 * @param {import('./types.js').BoxOptions} opts
 * @param {import('./types.js').LayoutNode} child
 * @returns {import('./types.js').LayoutNode}
 */
export function box(opts: import("./types.js").BoxOptions, child: import("./types.js").LayoutNode): import("./types.js").LayoutNode;
