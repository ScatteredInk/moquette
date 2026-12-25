/**
 * fill the cell with a colour slot
 * @param {import('./types.js').Value<import('./types.js').ColourSlot>} colour
 * @returns {import('./types.js').PatternNode}
 */
export function ground(colour: import("./types.js").Value<import("./types.js").ColourSlot>): import("./types.js").PatternNode;
/**
 * one shape: `{ colour, at:[x,y], size, stretch, rotate, mirror:'x'|'y', stroke, strokeWidth }` — any of them can be a value;
 * with `strokeWidth` (a fraction of the cell's shorter side) the shape is drawn as an outline in `stroke` (default: `colour`);
 * a `strokeWidth` of 0 or less draws nothing. With a child (a pattern node, a layout node or a lookup of them), the shape is
 * filled by the child, framed by the outline's bounding box and clipped to the outline, and `strokeWidth` draws its edge
 * over the child, in `stroke`, else `colour`
 * @param {import('./types.js').Value<string>} kind
 * @param {import('./types.js').ShapeOptions} [opts]
 * @param {import('./types.js').RegionChild} [child]
 * @returns {import('./types.js').PatternNode}
 */
export function shape(kind: import("./types.js").Value<string>, opts?: import("./types.js").ShapeOptions, child?: import("./types.js").RegionChild): import("./types.js").PatternNode;
/**
 * a band of fixed width along an open path, points relative to the cell's centre in units of its shorter side;
 * `{ colour, width, cap, dash, dashOffset }`, with `dash: [on, off, …]` in the units of `width`
 * @param {Array<[number, number]>} points
 * @param {import('./types.js').LineOptions} [opts]
 * @returns {import('./types.js').PatternNode}
 */
export function line(points: Array<[number, number]>, opts?: import("./types.js").LineOptions): import("./types.js").PatternNode;
/**
 * draw nodes in z-order; each is a pattern node, a layout node or a lookup of them
 * @param {...import('./types.js').RegionChild} children
 * @returns {import('./types.js').PatternNode}
 */
export function layers(...children: import("./types.js").RegionChild[]): import("./types.js").PatternNode;
/**
 * lattice × symmetry: `{ lattice, across, cell, aspect, offset, bleed, symmetry }` or `{ group: 'p6m' }`;
 * `cell` fixes the cell's width in page pixels, in place of `across`
 * @param {import('./types.js').RepeatOptions} opts
 * @param {import('./types.js').RegionChild} child
 * @returns {import('./types.js').PatternNode}
 */
export function repeat(opts: import("./types.js").RepeatOptions, child: import("./types.js").RegionChild): import("./types.js").PatternNode;
/**
 * cells along the longer side: `{ size, of: 'along' }`
 * @param {import('./types.js').RowOptions} opts
 * @param {import('./types.js').RegionChild} child
 * @returns {import('./types.js').PatternNode}
 */
export function row(opts: import("./types.js").RowOptions, child: import("./types.js").RegionChild): import("./types.js").PatternNode;
/**
 * nested copies, largest first: `{ at, from: number | 'cover', step | ratio, count }`
 * @param {import('./types.js').ConcentricOptions} opts
 * @param {import('./types.js').RegionChild} child
 * @returns {import('./types.js').PatternNode}
 */
export function concentric(opts: import("./types.js").ConcentricOptions, child: import("./types.js").RegionChild): import("./types.js").PatternNode;
/**
 * wedges from a point: `{ at, count, from, colour }`; with a child (a pattern node, a layout node or a lookup of them), each
 * wedge is filled by the child, in a frame turned along its ray, and needs no colour
 * @param {import('./types.js').RaysOptions} opts
 * @param {import('./types.js').RegionChild} [child]
 * @returns {import('./types.js').PatternNode}
 */
export function rays(opts: import("./types.js").RaysOptions, child?: import("./types.js").RegionChild): import("./types.js").PatternNode;
/**
 * rotate the frame, growing it to cover the cell
 * @param {import('./types.js').Value<number>} angle
 * @param {import('./types.js').RegionChild} child
 * @returns {import('./types.js').PatternNode}
 */
export function turn(angle: import("./types.js").Value<number>, child: import("./types.js").RegionChild): import("./types.js").PatternNode;
/**
 * shear the frame along the longer side, growing it to cover the cell
 * @param {import('./types.js').Value<number>} angle
 * @param {import('./types.js').RegionChild} child
 * @returns {import('./types.js').PatternNode}
 */
export function skew(angle: import("./types.js").Value<number>, child: import("./types.js").RegionChild): import("./types.js").PatternNode;
/**
 * split in two across the longer side and recurse: `{ ratio, depth, min, stop, rule, ruleColour, clip }`; what the child
 * draws in a block is clipped to the block, unless `clip` is false
 * @param {import('./types.js').SubdivideOptions} opts
 * @param {import('./types.js').RegionChild} child
 * @returns {import('./types.js').PatternNode}
 */
export function subdivide(opts: import("./types.js").SubdivideOptions, child: import("./types.js").RegionChild): import("./types.js").PatternNode;
/**
 * draw a named pattern here (recursion when it names itself): `{ depth, else }`; the name can be a value whose results are
 * written in the look (lookup, byVariant, byChoice, byContrast, cycle, cycleBy, pick, once, shared), resolved in each region
 * @param {import('./types.js').Value<string>} name
 * @param {import('./types.js').RefOptions} opts
 * @returns {import('./types.js').PatternNode}
 */
export function ref(name: import("./types.js").Value<string>, opts: import("./types.js").RefOptions): import("./types.js").PatternNode;
/**
 * bend what the child draws by a perturbation of moquette's library, or of the look, given by its name, with the settings
 * that differ from its defaults; nested, the inner is made first. At a strength of 0 the child is drawn as it is without the
 * node. In a layout, the child is a fill, another perturb, or a table of them
 * @param {string} name
 * @param {import('./types.js').PerturbationSettings} settings
 * @param {import('./types.js').RegionChild} child
 * @returns {import('./types.js').PatternNode}
 */
export function perturb(name: string, settings: import("./types.js").PerturbationSettings, child: import("./types.js").RegionChild): import("./types.js").PatternNode;
/**
 * Draw a pattern into a cell, clipped to it (or to `clip`, SVG path data in page space). The cell's `grid`, [columns, rows],
 * is a fill's grid over it.
 * opts: `{ colours: colour slot → hex, seed, id, params, patterns, perturbations, shapes, minCell, clip, budget, layout, nest,
 * depth, where, named, bend, inBend, open, kept, whole, images, scaled, leftOut }`; `perturbations` are the look's own, and
 * `images` the item's images with the numbers a relief reads, by name, `{ darkness, show }`; `layout(node, cell, ctx,
 * open)` draws a layout node in a region, `nest` is the nesting of subdivide and ref the drawing starts at, and `depth` the
 * refs around it; `where` and `named` are the place of the drawing and the pattern's name, for errors; `bend` false draws
 * what a perturb holds unbent; `inBend` is given when a perturb round the drawing bends it (see drawnPast), `scaled` when a wrap round it scales it, and `open` how
 * far its cell's sides are open then, [left, top, right, bottom] (see edges.js); `kept`, a Map, holds what is bent between
 * the films of a node that overprints, and `whole(draw)` calls `draw` with the colours of all of them; `leftOut`, for tests, is bendDrawing's
 */
export function paint(pattern: any, cell: any, opts: any): string;
export namespace WALLPAPER {
    let p4m: string[];
    let p4: string[];
    let p6m: string[];
    let p6: string[];
    let p3m1: string[];
    let p3: string[];
}
export const LATTICES: string[];
export function region(x: any, y: any, w: any, h: any): {
    w: any;
    h: any;
    m: any[];
};
export function fit(pattern: any, w: any, h: any, gridded?: boolean): any;
