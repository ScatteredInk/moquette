// Layouts: how a surface is divided into regions. Each region is filled by a pattern slot (the design's pattern for it) or a colour.
// The library defines no surfaces of its own: spines, banners, cards and borders are all layouts a user writes.
// Any node can carry `anchor: 'name'`, and draw() reports that region's box, e.g. where text can go.

import {
  resolve,
  isLookup,
  isTable,
  isValue,
  lookupChosen,
  tableEntries,
} from "./values.js";
import {
  paint,
  fit,
  countNode,
  countParts,
  isLayoutNode,
  baseName,
  placedIn,
  refNames,
  usesGrid,
  drawnOpacity,
  fade,
  LEFT_OUT,
  piece,
} from "./patterns.js";
import {
  IDENTITY,
  mul,
  translate,
  scale,
  rotate,
  isRigid,
  round,
  pathData,
  shapeCommands,
  extent,
  apply,
  outlineBox,
  polygonPath,
} from "./geometry.js";
import { round6 } from "./outline.js";
import { largestInside } from "./contain.js";
import { fillLines } from "./filling.js";
import { rgb, textSlotOf, tonesOf } from "./colour.js";
import { attr, own } from "./util.js";
import { pushesOf } from "./around.js";
import {
  AROUND_RANGES,
  britishValue,
  countsLines,
  duotoneProblem,
  gridProblem,
  heldNodes,
  overprintProblem,
  textOptionProblem,
  toneSlots,
  STRETCH_PAIR,
  UNMEASURED_FILL,
} from "./validate.js";
import { DEFAULTS } from "./defaults.js";
import { isWrap } from "./perturbations.js";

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
export function split(axis, parts, opts = {}) {
  return { type: "split", axis, parts, ...opts };
}
/**
 * fill the region with the design's pattern for a pattern slot, or with one of the look's patterns, named in place of a slot:
 * `fill({ pattern, key })`. No design records such a pattern; its random values are drawn under `key`, by default its name.
 * `{ grid: [columns, rows] }` lays a grid over the region, which a subdivide that divides the region cuts along;
 * `{ strip: false }` turns off the strip rules for long thin regions
 * @param {string | (import('./types.js').PlacedPattern & import('./types.js').FillOptions)} slot  the slot, or `{ pattern, key }`
 * @param {import('./types.js').FillOptions} [opts]
 * @returns {import('./types.js').LayoutNode}
 */
export function fill(slot, opts = {}) {
  return typeof slot === "object" && slot?.pattern !== undefined
    ? { type: "fill", ...slot, ...opts }
    : { type: "fill", slot, ...opts };
}
/**
 * fill the region with a colour slot
 * @param {import('./types.js').Value<import('./types.js').ColourSlot>} colour
 * @param {import('./types.js').LayoutOptions} [opts]
 * @returns {import('./types.js').LayoutNode}
 */
export function solid(colour, opts = {}) {
  return { type: "solid", colour, ...opts };
}
/**
 * stack layout nodes over the same region
 * @param {...import('./types.js').LayoutNode} children
 * @returns {import('./types.js').LayoutNode}
 */
export function over(...children) {
  return { type: "over", children };
}
/**
 * stack layout nodes over the same region, the patterns in all but the last parting round the cutouts the last one holds:
 * `{ strength, reach }`, `strength` from 0 to 1 how much of what lies under a cutout is pushed out from there, and `reach`,
 * from 0.05 to 2 of the region's shorter side, how far past it anything moves
 * @param {import('./types.js').AroundOptions} opts
 * @param {...import('./types.js').LayoutNode} children
 * @returns {import('./types.js').LayoutNode}
 */
export function around(opts, ...children) {
  return { type: "around", ...opts, children };
}
/**
 * a stripe along one side: `{ side: 'left'|'right'|'top'|'bottom', thickness, colour, when }`; `thickness` is a fraction of the region's width or height
 * @param {import('./types.js').EdgeOptions} opts
 * @returns {import('./types.js').LayoutNode}
 */
export function edge(opts) {
  return { type: "edge", ...opts };
}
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
export function cutout(opts, child) {
  return { type: "cutout", ...opts, child };
}
/**
 * a run of panels along the longer side: `{ slots, count: { minWidth: n, … }, jitter, rule, ruleColour }`; an entry of `slots` is a slot or `{ pattern, key }`; `rule` in px (`true` = 6)
 * @param {import('./types.js').PanelsOptions} opts
 * @returns {import('./types.js').LayoutNode}
 */
export function panels(opts) {
  return { type: "panels", ...opts };
}
/**
 * strips round all four sides: `{ thickness, slot, join: 'mitre'|'butt'|'corner', corner }`, with `pattern` and `key` in place of `slot` for one of the look's patterns, `thickness` in px — a larger border shows more of the same pattern
 * @param {import('./types.js').BorderOptions} opts
 * @returns {import('./types.js').LayoutNode}
 */
export function border(opts) {
  return { type: "border", ...opts };
}
/**
 * an empty region that only reports its box
 * @param {string} name
 * @returns {import('./types.js').LayoutNode}
 */
export function anchor(name) {
  return { type: "anchor", anchor: name };
}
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
export function text(opts) {
  return { type: "text", ...opts };
}
/**
 * A child region placed within this one, as fractions of its box: `{ at: [x, y], size: [w, h] }` (top-left corner and size)
 * @param {import('./types.js').BoxOptions} opts
 * @param {import('./types.js').LayoutNode} child
 * @returns {import('./types.js').LayoutNode}
 */
export function box(opts, child) {
  return { type: "box", ...opts, child };
}

// a line in the plates of a text drawn without its letters, marked so that the plates are worked out with it and written
// without it
const hidden = (line) => `\u0000${line}\u0000`;
const withoutHidden = (body) =>
  body
    .split("\u0000")
    .filter((_, i) => i % 2 === 0)
    .join("");
// the longest text a field may hold: fitting re-lays the text many times, so very long text would be slow
const MAX_TEXT = 2000;
// how tall for its width a filling text's letters may be drawn, at least and at most, unless its node says
const FILL_STRETCH = [0.85, 1.7];
const LAYOUT_NODES = [
  "split",
  "fill",
  "solid",
  "over",
  "around",
  "edge",
  "cutout",
  "panels",
  "border",
  "anchor",
  "text",
  "box",
];

/**
 * every pattern slot a layout fills, and every window slot its cutouts take from the design. With `library` (the
 * patterns by name), also those filled by layout nodes inside a border's corner pattern, in the patterns it draws
 * with ref and in the patterns the layout places directly
 */
export function slotsOf(
  layout,
  out = { patterns: new Set(), windows: new Set() },
  library = null,
  seen = new Set(),
) {
  if (!layout || typeof layout !== "object") return out;
  // a table standing for a child: any of its entries may be drawn
  if (isTable(layout)) {
    for (const e of tableEntries(layout)) slotsOf(e, out, library, seen);
    return out;
  }
  if (
    (layout.type === "fill" || layout.type === "border") &&
    layout.slot !== undefined
  )
    out.patterns.add(layout.slot);
  if (layout.type === "panels")
    for (const r of layout.slots)
      if (typeof r === "string") out.patterns.add(r);
  if (library)
    for (const [v] of placedIn(layout))
      namedSlots(refNames(v).map(baseName), library, out, seen);
  if (layout.type === "cutout") {
    if (layout.child) slotsOf(layout.child, out, library, seen);
    if (!layout.shape)
      out.windows.add(layout.windowSlot || DEFAULTS.cutout.windowSlot);
  }
  if (
    library &&
    layout.type === "border" &&
    layout.corner &&
    typeof layout.corner === "object"
  )
    regionSlots(layout.corner, library, out, seen);
  if (library && layout.type === "perturb")
    for (const [held] of heldNodes(layout, ""))
      regionSlots(held, library, out, seen);
  if ((layout.type === "box" || layout.type === "perturb") && layout.child)
    slotsOf(layout.child, out, library, seen);
  for (const c of layout.children || []) slotsOf(c, out, library, seen);
  for (const p of layout.parts || []) slotsOf(p[1], out, library, seen);
  return out;
}

// the slots taken in the regions of each of the patterns named, once each
function namedSlots(names, library, out, seen) {
  for (const name of names)
    if (!seen.has(name) && Object.hasOwn(library, name)) {
      seen.add(name);
      regionSlots(library[name], library, out, seen);
    }
}

/**
 * every pattern slot and window slot the layout nodes in a pattern's regions take from the design, in the pattern and in
 * every pattern it can draw with ref or place directly (`library`: the patterns by name), but not inside the slots' own
 * patterns
 */
export function regionSlots(
  node,
  library,
  out = { patterns: new Set(), windows: new Set() },
  seen = new Set(),
) {
  if (Array.isArray(node)) {
    for (const k of node) regionSlots(k, library, out, seen);
    return out;
  }
  if (!node || typeof node !== "object") return out;
  if (isTable(node)) {
    for (const e of tableEntries(node)) regionSlots(e, library, out, seen);
    return out;
  }
  if (isLayoutNode(node)) return slotsOf(node, out, library, seen);
  if (node.type === "ref") namedSlots(refNames(node.name), library, out, seen);
  if (node.type === "perturb")
    for (const [held] of heldNodes(node, ""))
      regionSlots(held, library, out, seen);
  for (const k of ["child", "children", "else"])
    if (node[k] !== undefined) regionSlots(node[k], library, out, seen);
  return out;
}

// a config path as a list of keys, written for messages: layouts.sleeve.right.parts[0][1]
const pathText = (keys) =>
  keys
    .map((k, i) => (typeof k === "number" ? `[${k}]` : i ? `.${k}` : k))
    .join("");
// a matrix rounded to 6 decimal places, as geometry gives it and a drawing writes it
const roundMatrix = (m) => m.map(round6);
// a box [x, y, w, h], rounded as anchors are
const roundBox = (b) => b.map(round);
// the most a text or an 'auto' part can need: far beyond any drawing, and small enough that sums and products stay finite
const MOST_NEED = 1e150;

/**
 * Where an image that names a part is drawn: `[x, y, width, height]`, for a cutout whose outline's bounding box is
 * `frame`, an image `size` ([width, height] in pixels) and the part `show` ([x, y, width, height], fractions of the
 * image). The image is scaled to the largest size at which the part fits in the frame, but not below the size at which
 * it covers the frame with a bleed of 1 on each side; the part's centre goes to the frame's centre, moved only as far as
 * the image needs to keep covering.
 * @param {number[]} frame
 * @param {number[]} size
 * @param {number[]} show
 * @returns {number[]}
 */
export const framed = ([fx, fy, fw, fh], [W, H], [px, py, pw, ph]) => {
  const s = Math.max(
    Math.min(fw / (pw * W), fh / (ph * H)),
    (fw + 2) / W,
    (fh + 2) / H,
  );
  const iw = s * W,
    ih = s * H;
  const x = fx + fw / 2 - (px + pw / 2) * iw,
    y = fy + fh / 2 - (py + ph / 2) * ih;
  return [
    Math.min(fx - 1, Math.max(fx + fw + 1 - iw, x)),
    Math.min(fy - 1, Math.max(fy + fh + 1 - ih, y)),
    iw,
    ih,
  ];
};

// the only style attributes a drawing has: SVG has no attribute for either
const MULTIPLY = 'style="mix-blend-mode:multiply"',
  ISOLATE = 'style="isolation:isolate"';

/**
 * Draw a layout. env: `{ name (the layout's, for errors), path (the layout's keys in the look), design, seed (the design's),
 * colours, pattern(slot, or { pattern: name }) → pattern node, paintOpts, params, content, text, placeholders, idPrefix,
 * regions, image }`.
 * `image(name, value, contained)` gives `{ href, size }` for a cutout's image: the href it is drawn with (default: the value's
 * src) and, for an image with a `show` or a contained one, its [width, height], which places it.
 * With `regions` (a list), nothing is painted and no colour is read: the walk adds each node's region to the list, for
 * geometry. With `sheets` (a list) as well, it adds each cutout it reaches, for what parts round it.
 * `writtenKeys(keys)`, if given, gives a node's keys in the look as written. Returns `{ body, anchors }`.
 */
export function renderLayout(layout, w, h, env) {
  const size = [w, h];
  const regions = Array.isArray(env.regions) ? env.regions : null;
  // a node's config path in the look as written, in a look made for one variant or one design's choices
  const written = env.writtenKeys ?? ((keys) => keys);
  // the turned cutouts around the node being walked, as one matrix onto the page; null outside them. Boxes are worked out
  // before the turn, and a drawing turns what a cutout holds with a group
  let turned = null;
  // the sheets the fills being drawn part round, in the order they push, as pushesOf takes them
  let parting = [];
  const turnedBy = (turn) => (turn ? mul(turned ?? IDENTITY, turn) : turned);
  // what a region or an anchor reports: with a matrix, how its box lies on the page
  const withTurn = (x, m = turned) =>
    m ? Object.assign(x, { transform: roundMatrix(m) }) : x;
  // a node's region: its path in the look, its type, the names it gives (slot, pattern, slots, field, content, shape) and
  // its box. A pattern's name given by a value is resolved in `ctx`: none for a node whose when is false, which leaves it
  // out, as does a name the item's params don't give, which only a fill behind a cutout's image can have. A shape's name
  // given by a value is added once it is resolved. A fill's grid is resolved as a pattern's name is, and a wrong one
  // refused, unless an image stands in for the fill (`drawn` false)
  const addRegion = (node, keys, box, ctx, drawn = true) => {
    const r = { path: written(keys), type: node.type };
    const pattern = (x, option) => {
      let name = x.pattern;
      if (ctx)
        try {
          name = resolve(name, ctx, option);
        } catch {}
      return typeof name === "string" ? { pattern: name } : {};
    };
    for (const k of ["slot", "field", "content", "shape"])
      if (node[k] !== undefined && !(k === "shape" && isValue(node[k])))
        r[k] = node[k];
    if (node.type === "fill" || node.type === "border")
      Object.assign(r, pattern(node, "pattern"));
    const grid = ctx ? gridOf(node, ctx, keys, drawn) : constantGrid(node);
    if (grid) r.grid = grid;
    if (node.type === "panels")
      r.slots = node.slots.map((s, i) =>
        typeof s === "string" ? s : pattern(s, `slots[${i}]`),
      );
    r.box = roundBox(box);
    withTurn(r);
    regions.push(r);
    return r;
  };
  // the largest rectangle of some proportions in a shape's unit box, found once a drawing for each shape and proportions
  const rectangles = new Map();
  const rectangleIn = (kind, cmds, ratio) => {
    const key = `${kind}|${ratio}`;
    if (!rectangles.has(key))
      rectangles.set(key, largestInside(cmds, ratio, 1));
    return rectangles.get(key);
  };
  // the texts of cutouts sized by them, by the text node's path: each is set before its cutout's outline is known
  const setTexts = new Map();
  let n = 0;
  const id = () => `${env.idPrefix}-${(n++).toString(36)}`;
  const anchors = {};
  let glyphs = new Map(),
    // the colours drawn with: the design's or, in a plate, those of its pieces
    colours = env.colours,
    // the overprinting node being drawn, `{ node, box, kept }`: an `overprint` inside it isn't read. `box` is what its plates
    // cover on the page, [left, top, right, bottom], and `kept` what is bent for more than one of its films
    plating = null,
    // whether a node multiplies with everything under it
    multiplied = false,
    // whether the node being drawn is drawn only to find its inks, so nothing in it needs bending
    finding = false,
    // whether the node being drawn is in one of several pieces that meet in a bend, and in something in that piece that is
    // faded, or multiplies with what is under it
    meets = false,
    faint = false;
  // the context a layout node's values resolve in: in a pattern's region (F), the pattern's, with its counters, the
  // randomness keyed by the region's place
  const ctxFor = (path, F) =>
    F
      ? {
          ...F.pctx,
          key: `${F.pctx.key}|${path}`,
          pkey: `${F.pctx.pkey}|${path}`,
        }
      : {
          seed: String(env.seed),
          key: path,
          pkey: path,
          idx: {},
          params: env.params,
        };
  // a box in a region's frame on the page: in a pattern's region, through the frame's matrix
  const place = (m, F) => (F ? mul(F.m, m) : m);
  const colour = (slot, from = colours) => {
    if (regions) return null;
    const c = own(from, slot);
    if (!c) throw new Error(`"${slot}" is not a colour slot here`);
    return c;
  };
  // a number option resolved from a value node is checked here, as a plain one is when the generator is made
  const number = (x, what, min) => {
    if (
      typeof x !== "number" ||
      !Number.isFinite(x) ||
      (min !== undefined && x < min)
    )
      throw new Error(
        `layout "${env.name}": ${what} must be a number${min === undefined ? "" : ` of ${min} or more`}, not ${JSON.stringify(x)}`,
      );
    return x;
  };
  // a rule's width: true for the default width, false or 0 for none; a value node or param that gives less than 0 gives none
  const ruleWidth = (x, what, dflt) =>
    x === true ? dflt : x === false ? 0 : Math.max(0, number(x, what));
  /** in a bend, the hairline that closes the seams between flat colours that meet; where one isn't opaque it would show */
  const hairline = (c, F) =>
    F?.pctx.inBend && !faint ? ` stroke="${c}" stroke-width=".5"` : "";
  const rect = (x, y, w, h, c, F, line = "") =>
    regions
      ? ""
      : piece(c, () =>
          F
            ? `<path d="${pathData(polygonPath([x, y], [x + w, y], [x + w, y + h], [x, y + h]), F.m)}" fill="${c}"${line}/>`
            : `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" fill="${c}"/>`,
        );
  // the options every pattern is painted with: layout nodes in its regions are drawn by this layout, and a pattern
  // painted inside a pattern's region starts at that region's nesting
  // A pattern painted inside a pattern's region writes every cell in place, so each counts against the drawing's limits
  const paintWith = (F, named) => ({
    ...env.paintOpts,
    colours,
    layout: inRegion,
    where: `layout "${env.name}"`,
    named,
    bend: !finding,
    kept: plating?.kept,
    whole: plating ? inEveryInk : undefined,
    ...(F
      ? { reuse: false, inBend: F.pctx.inBend, bentLater: F.pctx.bentLater }
      : {}),
    ...(F?.pctx.nest ? { nest: F.pctx.nest } : {}),
  });
  /** what `draw` draws, given the colours, of the overprinting node being drawn when none of its inks are left out */
  function inEveryInk(draw) {
    const film = colours;
    colours = plating.colours;
    try {
      return draw(colours);
    } finally {
      colours = film;
    }
  }
  // The pattern that fills a region, and its seed: the design's for a slot, seeded by the design and the slot, or one the
  // layout places directly, seeded by the design and its key, else its name; so either draws the same in every region it
  // fills. `x` is a slot's name, or what holds `slot` or `pattern`: a node or an entry of panels' slots. A name given by a
  // value is resolved in `ctx`, its randomness keyed by `option`
  const filling = (x, ctx, option = "pattern") => {
    const slot = typeof x === "string" ? x : x.slot;
    if (slot !== undefined)
      return {
        pattern: env.pattern(slot),
        seed: `${env.seed}/${slot}`,
        name: own(env.design.patterns, slot),
      };
    const pattern = resolve(x.pattern, ctx, option);
    return {
      pattern: env.pattern({ pattern }),
      seed: `${env.seed}/${x.key ?? pattern}`,
      name: pattern,
    };
  };
  // A fill's grid, [columns, rows], its values resolved in `ctx`; undefined without one. A wrong one, or one the item's
  // params don't give, is refused, naming the fill by its `keys`, or left out for a fill that isn't drawn
  const gridOf = (node, ctx, keys, drawn = true) => {
    if (node.grid === undefined) return undefined;
    try {
      const pair = resolve(node.grid, ctx, "grid"),
        grid = Array.isArray(pair)
          ? pair.map((n, i) => resolve(n, ctx, i ? "rows" : "columns"))
          : pair,
        problem = gridProblem(grid);
      if (problem)
        throw new Error(
          `layout "${env.name}": ${pathText(written(keys))}.grid${problem[0]}: ${problem[1]}`,
        );
      return grid;
    } catch (e) {
      if (drawn) throw e;
      return undefined;
    }
  };
  // a fill's grid when no value gives it
  const constantGrid = ({ grid }) =>
    Array.isArray(grid) && !grid.some(isValue) ? [...grid] : undefined;
  // a fill's pattern as it is drawn in a w×h region: one that cuts along the fill's grid, with the entries its lookups
  // choose, keeps to the whole region
  const fitted = ({ pattern, grid }, w, h) =>
    fit(
      pattern,
      w,
      h,
      !!grid &&
        usesGrid(
          pattern,
          env.paintOpts.patterns,
          env.params,
          env.paintOpts.perturbations,
        ),
    );
  // A fill's pattern as the perturbs round the fill bend it (`bends`, from `seenThrough`), over the whole of the box it is
  // painted in; `strip`: whether the strip rules apply there. Their settings are resolved in `ctx`, the fill's. A wrap is
  // tiled as its pattern would be, with what it rolls: one to each square
  const bentBy = (bends, { pattern, grid }, w, h, ctx, strip) => {
    const fit = (p) => (strip ? fitted({ pattern: p, grid }, w, h) : p),
      inner =
        bends.findLastIndex(({ node }) =>
          isWrap(node.name, env.paintOpts.perturbations),
        ) + 1,
      tile = roundBy(bends.slice(0, inner), pattern, ctx, strip);
    return roundBy(bends.slice(inner), fit(tile), ctx, strip);
  };
  const roundBy = (bends, pattern, ctx, strip) =>
    bends.reduce((child, { node, keys }) => {
      const place = pathText(written(keys)),
        refuse = (message) => {
          throw new Error(`layout "${env.name}": ${place}: ${message}`);
        };
      return { ...node, child, within: { ctx, place, refuse, strip } };
    }, pattern);
  /**
   * A fill's pattern, as it is drawn in a box, parted round the sheets of the `around`s the fill is in: they push last, and
   * a sheet that doesn't reach the box is nothing to it
   */
  const partedBy = (pattern, box, keys, strip) => {
    const pushes = parting.length ? pushesOf(parting, turned, box) : null;
    return pushes
      ? {
          type: "perturb",
          pushes,
          child: pattern,
          within: { place: pathText(written(keys)), strip },
        }
      : pattern;
  };
  // `strip: false` on the node draws the pattern as it is in a long thin region, without the strip rules
  const paintFill = (
    { pattern, seed, name, grid, bends = [], ctx, keys },
    x,
    y,
    w,
    h,
    node = {},
    F = null,
  ) => {
    const strip = (node.strip ?? DEFAULTS.fill.strip) !== false,
      bent = bentBy(bends, { pattern, grid }, w, h, ctx, strip);
    return paint(
      // only a fill parts, not a border's or a run of panels' pattern, nor what a pattern's own regions hold
      keys && !F ? partedBy(bent, [x, y, w, h], keys, strip) : bent,
      { w, h, m: place(translate(x, y), F), grid },
      { ...paintWith(F, name), seed, id: id(), open: F?.open },
    );
  };

  // a lookup standing for a child: the node it chooses by the item's params, and that node's config path, through
  // `values` and its key or through `otherwise`; a lookup it chooses chooses in turn. Throws when it chooses none
  const chosen = (node, keys) => {
    while (isLookup(node)) {
      let e;
      try {
        e = lookupChosen(node, env.params);
      } catch (err) {
        throw new Error(`${pathText(written(keys))}: ${err.message}`);
      }
      keys =
        e.found === "entry"
          ? [...keys, "values", e.key]
          : [...keys, "otherwise"];
      node = e.node;
    }
    return [node, keys];
  };
  // A node in a child's place, through the lookups that choose it and the perturbs round it: the node, its config path, and
  // the perturbs, innermost first, each with its own path. A perturb stands for the fill it holds: it adds nothing to the
  // fill's path, and geometry doesn't report it
  const seenThrough = (node, keys) => {
    const bends = [];
    [node, keys] = chosen(node, keys);
    while (node?.type === "perturb") {
      bends.unshift({ node, keys });
      [node, keys] = chosen(node.child, [...keys, "child"]);
    }
    return [node, keys, bends];
  };

  // a layout node in a pattern's region: drawn in the region's frame, its values resolved with the pattern's counters
  // `open`: how far the region's sides are open, for what is drawn on past them (see edges.js). What a bend draws there is
  // left out when it can't be drawn, so what was being drawn is put back
  function inRegion(node, cell, pctx, open) {
    const before = [glyphs, colours, plating, finding, turned, multiplied];
    const outer = [meets, faint];
    [meets, faint] = [!!pctx.meets, !!pctx.faint];
    try {
      return go(node, 0, 0, cell.w, cell.h, "L", ["(a pattern's region)"], {
        m: cell.m,
        pctx,
        open,
      });
    } catch (e) {
      [glyphs, colours, plating, finding, turned, multiplied] = before;
      throw e;
    } finally {
      [meets, faint] = outer;
    }
  }
  /** a box in the frame F with what lies past the open sides of F's region, which only a node that fills it is given */
  const pastEdges = ([x, y, w, h], F) => {
    const [left, top, right, bottom] = F?.open ?? [0, 0, 0, 0];
    return [x - left, y - top, w + left + right, h + top + bottom];
  };

  // path keys the randomness; keys is the node's config path (a list of keys), for messages and regions. A lookup is
  // transparent to the randomness: the node it chooses keeps the lookup's path. F, inside a pattern's region: the
  // region's frame matrix `m` and the pattern's context `pctx`
  function go(node, x, y, w, h, path, keys, F = null) {
    let bends;
    [node, keys, bends] = seenThrough(node, keys);
    if (!node || !LAYOUT_NODES.includes(node.type))
      throw new Error(
        `"${node?.type}" is not a kind of layout node; use one of ${LAYOUT_NODES.join(", ")}`,
      );
    // inside a pattern, a layout node counts against the drawing's limits as a pattern node does
    if (F) countNode(env.paintOpts.budget);
    const ctx = ctxFor(path, F),
      v = (name, dflt) => resolve(node[name] ?? dflt, ctx, name);
    // a width or size: a constant below 0 is refused when the generator is made; one from a value node or param counts as 0
    const sizeOf = (name, dflt) =>
      Math.max(0, number(v(name, dflt), `${node.type}'s ${name}`));
    const frac = (option, list, i, name) =>
      number(resolve(list[i], ctx, name), `${node.type}'s ${option}[${i}]`);
    // the box a box node places its child in
    const inner = () => {
      const at = node.at || DEFAULTS.box.at,
        size = node.size || DEFAULTS.box.size;
      return [
        x + frac("at", at, 0, "x") * w,
        y + frac("at", at, 1, "y") * h,
        frac("size", size, 0, "w") * w,
        frac("size", size, 1, "h") * h,
      ];
    };
    // a pair of a cutout's options, written as one or given by one value
    const pairOf = (option, list, names) => {
      if (list.length !== 2)
        throw new Error(
          `layout "${env.name}": cutout's ${option} must be two numbers, not ${JSON.stringify(list)}`,
        );
      return names.map((name, i) => frac(option, list, i, name));
    };
    // the centre of a cutout and the width and height of its size box, from its `at` and `size`; `pair`: whether `size`
    // gives them as a pair
    const sized = () => {
      const at = v("at", DEFAULTS.cutout.at),
        size = v("size", DEFAULTS.cutout.size),
        pair = Array.isArray(size);
      if (!Array.isArray(at))
        throw new Error(
          `layout "${env.name}": cutout's at must be a point: [x, y], not ${JSON.stringify(at)}`,
        );
      const d = pair
        ? 0
        : Math.max(0, number(size, "cutout's size")) * Math.min(w, h);
      const [sw, sh] = pair
        ? pairOf("size", size, ["w", "h"]).map(
            (n, i) => Math.max(0, n) * (i ? h : w),
          )
        : [d, d];
      const [ax, ay] = pairOf("at", at, ["x", "y"]);
      return { cx: x + ax * w, cy: y + ay * h, sw, sh, pair };
    };
    // where a cutout is placed: as `sized` gives it, or round its text (`drawn`: whether the cutout's `when` lets it draw),
    // with its size box, and `turn`, the matrix that mirrors and then turns everything in it about its centre, null
    // without a turn
    const placing = (drawn = true) => {
      const placed =
        node.size === "auto"
          ? roundText(node, [x, y, w, h], v, path, keys, drawn)
          : sized();
      const { cx, cy, sw, sh } = placed;
      const angle = number(
          v("rotate", DEFAULTS.cutout.rotate),
          "cutout's rotate",
        ),
        mirror = v("mirror", DEFAULTS.cutout.mirror);
      if (!["x", "y", false, null].includes(mirror))
        throw new Error(
          `layout "${env.name}": cutout's mirror must be "x" or "y", or false or null for none, not ${JSON.stringify(mirror)}`,
        );
      const turn =
        angle % 360 === 0 && !mirror
          ? null
          : mul(
              translate(cx, cy),
              mul(
                rotate(angle),
                mul(
                  scale(mirror === "x" ? -1 : 1, mirror === "y" ? -1 : 1),
                  translate(-cx, -cy),
                ),
              ),
            );
      return {
        ...placed,
        sizeBox: [cx - sw / 2, cy - sh / 2, sw, sh],
        turn,
      };
    };
    const off = node.when !== undefined && !v("when");
    const region =
      regions && !F
        ? addRegion(node, keys, [x, y, w, h], off ? null : ctx)
        : null;
    if (off) {
      // a node that isn't drawn gives its region with the box it would have had, and nothing inside it
      if (region) {
        if (node.type === "box") region.box = roundBox(inner());
        else if (node.type === "cutout") {
          const { sizeBox, turn } = placing(false);
          region.box = roundBox(sizeBox);
          withTurn(region, turnedBy(turn));
        }
        region.when = false;
      }
      return "";
    }
    if (F && (node.anchor !== undefined || node.type === "text"))
      throw new Error(
        `${node.type === "text" ? "text" : "an anchor"} can't be drawn inside a pattern`,
      );
    if (node.anchor)
      anchors[node.anchor] = withTurn({
        x: round(x),
        y: round(y),
        w: round(w),
        h: round(h),
      });
    return laid(node, ctx, [x, y, w, h], F, () =>
      drawNode(node, x, y, w, h, path, keys, F, {
        ctx,
        v,
        sizeOf,
        inner,
        placing,
        region,
        bends,
      }),
    );
  }
  /**
   * What `draw` draws of a node in a region (`box`, in the frame F), overprinted, then faded as one piece, as the node's
   * `overprint` and `opacity` say, resolved in `ctx`. At an opacity of 0 it is drawn and left out, so anchors, regions and
   * errors are as at 1; the glyphs only it uses are left out too
   */
  function laid(node, ctx, box, F, draw) {
    const over = overprinting(node, ctx),
      opacity =
        node.opacity === undefined
          ? 1
          : drawnOpacity(
              number(
                resolve(node.opacity, ctx, "opacity"),
                `${node.type}'s opacity`,
              ),
            );
    const before = glyphs,
      outer = faint;
    if (opacity === 0) glyphs = new Map(before);
    if (meets && (opacity < 1 || over === "all")) faint = true;
    const image = over && showsImage(node),
      body = over && !image ? plates(node, box, F, draw, over) : draw();
    glyphs = before;
    faint = outer;
    if (over !== "all" || !body || opacity === 0) return fade(body, opacity);
    // with everything under the node, a cutout showing its image multiplies as one piece, and plates each by themselves,
    // unless they are faded: what fades them would keep them from what is under it, so it multiplies in their place
    multiplied = true;
    return image || opacity < 1
      ? `<g${opacity < 1 ? ` opacity="${opacity}"` : ""} ${MULTIPLY}>${body}</g>`
      : body;
  }
  /** what a node prints over, `'inks'` or `'all'`, or null for nothing, as in a node that already overprints */
  function overprinting(node, ctx) {
    if (node.overprint === undefined || plating) return null;
    const overprint = resolve(node.overprint, ctx, "overprint"),
      problem = overprintProblem(node.type, overprint);
    if (problem) throw new Error(`layout "${env.name}": ${problem}`);
    return (!regions && overprint) || null;
  }
  /** whether a node is a cutout showing its image */
  const showsImage = (node) =>
    node.type === "cutout" &&
    node.content !== undefined &&
    !!own(env.content, node.content);
  /**
   * An overprinting node, drawn by `draw` once for the base and once for each other colour slot it uses, its ink. The
   * base's pieces are painted; over them each ink is a plate, a rectangle in its colour behind a mask: the node with that
   * ink's pieces white and the base's, which cover it, black. The plates multiply with each other, and a group keeps them
   * from multiplying with what is under the node. With `over` 'all' there is no such group, and the base isn't painted
   */
  function plates(node, [x, y, w, h], F, draw, over) {
    const real = colours,
      used = new Set();
    // the node with the slots in `painted` drawn in the colours it gives, and every other left out
    const drawIn = (painted) => {
      colours = {};
      for (const slot of Object.keys(real))
        Object.defineProperty(colours, slot, {
          enumerable: true,
          get() {
            used.add(slot);
            return painted[slot] ?? LEFT_OUT;
          },
        });
      const out = draw();
      return Object.values(painted).some((c) => out.includes(`"${c}"`))
        ? out
        : "";
    };
    plating = {
      node,
      colours: real,
      box: [Infinity, Infinity, -Infinity, -Infinity],
      kept: new Map(),
    };
    // a cutout's plates cover its outline, reached when it is drawn
    if (node.type !== "cutout") reach(node, [x, y, w, h], F);
    const all = over === "all",
      budget = env.paintOpts.budget,
      before = budget.n;
    // with `all`, drawn only to find the inks. An overprint inside isn't read, so this is never inside another's
    finding = all;
    let base = drawIn({ base: real.base });
    finding = false;
    if (all) {
      base = "";
      budget.n = before;
    }
    const inks = [];
    for (const slot of Object.keys(real)) {
      if (slot === "base" || !used.has(slot)) continue;
      const film = drawIn({ base: "#000000", [slot]: "#ffffff" });
      if (film.includes('"#ffffff"')) inks.push([real[slot], film]);
    }
    // where a base piece can lie on an ink: everything the node draws, in one film
    const whole =
      base && inks.some(([, film]) => coversInk(film))
        ? drawIn(
            Object.fromEntries(Object.keys(real).map((k) => [k, "#ffffff"])),
          )
        : null;
    const [x0, y0, x1, y1] = plating.box,
      at = `x="${round(x0)}" y="${round(y0)}" width="${round(x1 - x0)}" height="${round(y1 - y0)}"`;
    colours = real;
    plating = null;
    let stock = base,
      solid = "";
    if (whole) {
      // an ink is cut away along a base piece's edge, and all through a faded one, by as much as the piece covers, which
      // painted as it is would let what is under the node show between them: wherever a base piece touches, the base is
      // painted as solid as the node is there
      const [touched, mask] = [id(), id()];
      stock = `<filter id="${touched}" filterUnits="userSpaceOnUse" ${at} color-interpolation-filters="sRGB"><feComponentTransfer><feFuncA type="linear" slope="255"/></feComponentTransfer></filter><g mask="url(#${mask})"><g filter="url(#${touched})">${base}</g></g>`;
      // written last: resvg looks for what each <use> of a plate shows from the start of the SVG
      solid = `<mask id="${mask}" maskUnits="userSpaceOnUse" ${at}>${whole}</mask>`;
    }
    const printed = inks.map(([ink, film], i) => {
      const mask = id();
      return `<mask id="${mask}" maskUnits="userSpaceOnUse" ${at}>${film}</mask><rect ${at} fill="${ink}" mask="url(#${mask})"${i || all ? ` ${MULTIPLY}` : ""}/>`;
    });
    const body =
      stock +
      (printed.length > 1 && !all
        ? `<g ${ISOLATE}>${printed.join("")}</g>`
        : printed.join("")) +
      solid;
    return withoutHidden(body);
  }
  /** whether a plate's film has a base piece, black, after a piece of its ink, white, which it may cover; a reused cell may too */
  function coversInk(film) {
    const ink = film.indexOf('"#ffffff"');
    return (
      ink < film.lastIndexOf('"#000000"') ||
      (ink < film.lastIndexOf("<use ") && film.includes('"#000000"'))
    );
  }
  /** make the plates of the overprinting node, if it is this one, cover a box in the frame F and a pixel round it, and `pad` */
  function reach(node, [x, y, w, h], F, pad = 0) {
    if (plating?.node !== node) return;
    const b = plating.box;
    for (const [px, py] of [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ]) {
      const [qx, qy] = F ? apply(F.m, px, py) : [px, py];
      b[0] = Math.min(b[0], qx - pad - 1);
      b[1] = Math.min(b[1], qy - pad - 1);
      b[2] = Math.max(b[2], qx + pad + 1);
      b[3] = Math.max(b[3], qy + pad + 1);
    }
  }
  /** a layout node's drawing, whole; `at`: what go worked out for the node */
  function drawNode(node, x, y, w, h, path, keys, F, at) {
    // of the nodes in an open region, these draw on past its edges; every other keeps to it
    if (F?.open && !["solid", "fill", "over", "cutout"].includes(node.type))
      F = { ...F, open: null };
    const { ctx, v, sizeOf, inner, placing, region, bends } = at;
    switch (node.type) {
      case "anchor":
        return "";
      case "box": {
        const [bx, by, bw, bh] = inner();
        if (region) region.box = roundBox([bx, by, bw, bh]);
        if (node.anchor)
          anchors[node.anchor] = withTurn({
            x: round(bx),
            y: round(by),
            w: round(bw),
            h: round(bh),
          });
        return node.child
          ? go(node.child, bx, by, bw, bh, `${path}/b`, [...keys, "child"], F)
          : "";
      }
      case "text":
        return drawText(node, x, y, w, h, path, keys, at);
      case "solid": {
        const c = colour(v("colour"));
        return rect(...pastEdges([x, y, w, h], F), c, F, hairline(c, F));
      }
      case "fill":
        return regions
          ? ""
          : paintFill(
              {
                ...filling(node, ctx),
                grid: gridOf(node, ctx, keys),
                bends,
                ctx,
                keys,
              },
              x,
              y,
              w,
              h,
              node,
              F,
            );
      case "over":
        return node.children
          .map((k, i) =>
            go(k, x, y, w, h, `${path}+${i}`, [...keys, "children", i], F),
          )
          .join("");
      case "around": {
        const outer = parting,
          last = node.children.length - 1;
        if (!regions)
          parting = [...partedRound(node, v, [w, h], keys), ...outer];
        try {
          return node.children
            .map((k, i) => {
              // the last is drawn as it is, but for the sheets of an `around` this one is in
              if (i === last) parting = outer;
              return go(
                k,
                x,
                y,
                w,
                h,
                `${path}+${i}`,
                [...keys, "children", i],
                F,
              );
            })
            .join("");
        } finally {
          parting = outer;
        }
      }
      case "split": {
        const L = node.axis === "y" ? h : w;
        const sizes = node.parts.map(([size], i) =>
          size === "*" || size === "auto"
            ? null
            : number(
                resolve(size, ctx, `p${i}`),
                `split's parts[${i}] size`,
                0,
              ) * L,
        );
        const stars = sizes.filter((s) => s === null).length,
          rest = (L - sizes.reduce((a, s) => a + (s || 0), 0)) / (stars || 1);
        if (rest < -1e-6)
          throw new Error("split parts add up to more than the whole");
        if (node.parts.some(([size]) => size === "auto")) {
          // a split around this one can leave it a length a hair below 0: `rest` isn't clamped, which would move the parts
          // after it, so it is taken as 0 here
          const room = Math.max(0, L),
            across = node.axis === "y" ? w : h;
          for (const i of sizes.keys())
            if (sizes[i] !== null) sizes[i] = Math.max(0, sizes[i]);
          giveWay(node, sizes, room, across, ctx, path, keys);
        }
        const ruleW = ruleWidth(
            v("rule", DEFAULTS.split.rule),
            "split's rule",
            4,
          ),
          ruleC = ruleW
            ? colour(v("ruleColour", DEFAULTS.split.ruleColour))
            : "";
        let s = "",
          p = 0;
        const cuts = [],
          outer = meets;
        meets = true;
        node.parts.forEach(([, child], i) => {
          const len = sizes[i] ?? rest;
          s +=
            node.axis === "y"
              ? go(
                  child,
                  x,
                  y + p,
                  w,
                  len,
                  `${path}/${i}`,
                  [...keys, "parts", i, 1],
                  F,
                )
              : go(
                  child,
                  x + p,
                  y,
                  len,
                  h,
                  `${path}/${i}`,
                  [...keys, "parts", i, 1],
                  F,
                );
          p += len;
          if (i < node.parts.length - 1) cuts.push(p);
        });
        meets = outer;
        if (ruleW)
          for (const c of cuts)
            s +=
              node.axis === "y"
                ? rect(x, y + c - ruleW / 2, w, ruleW, ruleC, F)
                : rect(x + c - ruleW / 2, y, ruleW, h, ruleC, F);
        return s;
      }
      case "edge": {
        const side = v("side", DEFAULTS.edge.side),
          size =
            sizeOf("thickness", DEFAULTS.edge.thickness) *
            (side === "left" || side === "right" ? w : h),
          c = colour(v("colour", DEFAULTS.edge.colour));
        if (!["left", "right", "top", "bottom"].includes(side))
          throw new Error(`"${side}" is not a side`);
        // an edge with no thickness draws nothing, so it writes no rect
        if (size <= 0) return "";
        if (side === "left") return rect(x, y, size, h, c, F);
        if (side === "right") return rect(x + w - size, y, size, h, c, F);
        if (side === "top") return rect(x, y, w, size, c, F);
        return rect(x, y + h - size, w, size, c, F);
      }
      case "cutout": {
        const { turn, ...placed } = placing();
        // a flat ink that covers an open region covers what lies past its edges too; any other cutout keeps to the region
        const wide =
          F?.open && !turn && inksRegion(node, placed, [x, y, w, h], v)
            ? pastEdges([x, y, w, h], F)
            : null;
        if (F?.open) F = { ...F, open: null };
        // in a pattern's region the turn goes into the frame, which every path is written through; elsewhere, a group turns
        // what the cutout draws
        const G = F && turn ? { ...F, m: mul(F.m, turn) } : F;
        const shape = cutoutShape(node, placed, v, G),
          inside = cutoutInside(node, keys),
          outer = turned;
        turned = turnedBy(turn);
        // what its plates cover, turned; a mitred corner of the edge reaches up to four times half its width past the outline
        if (plating?.node === node && shape.cmds.length)
          reach(
            node,
            shape.frame(),
            G ?? (turn && { m: turn }),
            node.stroke
              ? 2 * sizeOf("strokeWidth", DEFAULTS.cutout.strokeWidth)
              : 0,
          );
        reportCutout(node, shape, inside, path, keys, region);
        // a built shape whose area is empty draws nothing: no child, image, placeholder or stroke
        const drawn =
          region || !shape.cmds.length
            ? ""
            : (wide
                ? rect(...wide, flat(v), F, hairline(flat(v), F))
                : paintCutout(node, shape, inside, v, path, G)) +
              strokeCutout(node, shape.outline, v, sizeOf);
        turned = outer;
        return drawn && turn && !F
          ? `<g transform="matrix(${roundMatrix(turn).join(" ")})">${drawn}</g>`
          : drawn;
      }
      case "panels": {
        const breaks = Object.entries(node.count || DEFAULTS.panels.count)
          .map(([k, c]) => [Number(k), c])
          .sort((a, b) => a[0] - b[0]);
        const along = Math.max(w, h),
          alongX = w >= h,
          count = breaks.filter(([k]) => along >= k).pop()?.[1] ?? breaks[0][1];
        // each cut moves by up to ±jitter/2 of the length; jitter is capped at 1/count, half the space to each neighbouring cut,
        // so cuts never cross and every panel keeps a width above 0
        const ruleW = ruleWidth(
            v("rule", DEFAULTS.panels.rule),
            "panels' rule",
            6,
          ),
          ruleC = ruleW
            ? colour(v("ruleColour", DEFAULTS.panels.ruleColour))
            : "",
          cuts = [0];
        const jitter = Math.min(
          sizeOf("jitter", DEFAULTS.panels.jitter),
          1 / count,
        );
        for (let i = 1; i < count; i++)
          cuts.push(
            i / count +
              resolve(
                { value: "range", min: -0.5, max: 0.5 },
                ctxFor(`${path}#${i}`, F),
                "jitter",
              ) *
                jitter,
          );
        cuts.push(1);
        let s = "";
        for (let i = 0; i < count; i++) {
          const a = cuts[i] * along,
            b = cuts[i + 1] * along,
            k = i % node.slots.length;
          if (!regions) {
            const filled = filling(node.slots[k], ctx, `slots[${k}]`);
            s += alongX
              ? paintFill(filled, x + a, y, b - a, h, {}, F)
              : paintFill(filled, x, y + a, w, b - a, {}, F);
          }
          if (i && ruleW) {
            const rule = alongX
              ? [x + a - ruleW / 2, y, ruleW, h]
              : [x, y + a - ruleW / 2, w, ruleW];
            reach(node, rule, F);
            s += rect(...rule, ruleC, F);
          }
        }
        return s;
      }
      case "border": {
        const t = sizeOf("thickness", DEFAULTS.border.thickness),
          join = britishValue(
            "border",
            "join",
            v("join", node.corner !== undefined ? "corner" : "mitre"),
          );
        if (regions) {
          if (!["mitre", "butt", "corner"].includes(join))
            throw new Error(
              `"${join}" is not a border join; use mitre, butt or corner`,
            );
          return "";
        }
        // strips thicker than the region reach past it
        const past = Math.max(0, t - Math.min(w, h));
        reach(node, [x - past, y - past, w + 2 * past, h + 2 * past], F);
        const filled = filling(node, ctx),
          pattern = fit(filled.pattern, 1000, t);
        // Each strip is drawn in its own coordinates: x along the strip from the corner it leaves (clockwise from the top-right),
        // y = 0 at the outer edge, so a larger border shows more of the same pattern. How the strips meet:
        //   mitre  — full-length strips cut at 45° where they meet, like a picture frame (the default)
        //   butt   — top and bottom run the full width; the sides stop at them
        //   corner — strips run between corner squares (the default when `corner` is given): a colour slot, 'pattern' (one cell of the strip's pattern), or a pattern node
        const full = [
          [w, [-1, 0, 0, 1, x + w, y]],
          [h, [0, 1, -1, 0, x + w, y]],
          [w, [-1, 0, 0, -1, x + w, y + h]],
          [h, [0, 1, 1, 0, x, y]],
        ];
        const between = [
          [w - 2 * t, [-1, 0, 0, 1, x + w - t, y]],
          [h - 2 * t, [0, 1, -1, 0, x + w, y + t]],
          [w - 2 * t, [-1, 0, 0, -1, x + w - t, y + h]],
          [h - 2 * t, [0, 1, 1, 0, x, y + t]],
        ];
        const strips =
          join === "mitre"
            ? full
            : join === "butt"
              ? [full[0], between[1], full[2], between[3]]
              : join === "corner"
                ? between
                : (() => {
                    throw new Error(
                      `"${join}" is not a border join; use mitre, butt or corner`,
                    );
                  })();
        // mitred clips reach half a pixel past the diagonal, so neighbouring strips overlap and no seam shows at the corner;
        // they stop at the strip's ends, so nothing is painted outside the border's box
        const outline = (L) =>
          join === "mitre"
            ? [
                ["M", 0, 0],
                ["L", L, 0],
                ["L", L, 0.5],
                ["L", L - t + 0.5, t],
                ["L", t - 0.5, t],
                ["L", 0, 0.5],
                ["Z"],
              ]
            : [["M", 0, 0], ["L", L, 0], ["L", L, t], ["L", 0, t], ["Z"]];
        let s = strips
          .map(([L, m]) =>
            paint(
              pattern,
              { w: L, h: t, m: place(m, F) },
              {
                ...paintWith(F, filled.name),
                seed: filled.seed,
                id: id(),
                clip: pathData(outline(L), place(m, F)),
              },
            ),
          )
          .join("");
        if (join === "corner") {
          const corner = node.corner ?? DEFAULTS.border.corner;
          for (const [cx, cy] of [
            [x, y],
            [x + w - t, y],
            [x, y + h - t],
            [x + w - t, y + h - t],
          ]) {
            if (typeof corner === "string" && corner !== "pattern")
              s += rect(cx, cy, t, t, colour(corner), F);
            else
              s += paint(
                corner === "pattern" ? filled.pattern : corner,
                { w: t, h: t, m: place(translate(cx, cy), F) },
                {
                  ...paintWith(
                    F,
                    corner === "pattern" ? filled.name : undefined,
                  ),
                  // a corner's own pattern inside a pattern's region counts the refs around it
                  ...(F && corner !== "pattern" && F.pctx.depth
                    ? { depth: F.pctx.depth, refs: F.pctx.refs }
                    : {}),
                  seed: filled.seed,
                  id: id(),
                },
              );
          }
        }
        return s;
      }
    }
  }
  // every cutout of the layout, found the first time an `around` asks, by the walk that paints nothing
  let sheets = null;
  /** what an `around` parts its patterns round: the cutouts its last child holds, each with the node's strength and reach */
  function partedRound(node, v, [w, h], keys) {
    const [strength, reach] = ["strength", "reach"].map((k) => {
      const n = v(k, DEFAULTS.around[k]);
      if (typeof n !== "number" || !Number.isFinite(n))
        throw new Error(
          `layout "${env.name}": ${pathText(written(keys))}: around's ${k} must be a number, not ${JSON.stringify(n)}`,
        );
      const [least, most] = AROUND_RANGES[k];
      return Math.min(most, Math.max(least, n));
    });
    if (strength === 0) return [];
    if (!sheets) {
      sheets = [];
      renderLayout(layout, ...size, { ...env, regions: [], sheets });
    }
    const last = [...keys, "children", node.children.length - 1],
      inside = (s, outer) =>
        s.keys.length >= outer.length && outer.every((k, i) => s.keys[i] === k),
      held = sheets.filter((s) => inside(s, last));
    return held
      .filter((s) => !held.some((o) => o !== s && inside(s, o.keys)))
      .map((sheet) => ({ sheet, strength, reach: reach * Math.min(w, h) }));
  }
  /** the colour of a cutout that holds nothing else */
  const flat = (v) => colour(v("colour", DEFAULTS.cutout.colour));
  /** whether a cutout holds only a colour, and is a square of a region's size at its middle */
  function inksRegion(node, { cx, cy, sw, sh }, [x, y, w, h], v) {
    const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(w, h);
    return (
      node.child === undefined &&
      node.content === undefined &&
      near(sw, w) &&
      near(sh, h) &&
      near(cx, x + w / 2) &&
      near(cy, y + h / 2) &&
      shapeOf(node, v).kind === "square"
    );
  }
  /** The shape a cutout draws: its name `kind`, given by `shape` or the design's for the window slot, and its path commands */
  function shapeOf(node, v) {
    const kind = node.shape
      ? v("shape")
      : own(env.design.windows, node.windowSlot || DEFAULTS.cutout.windowSlot);
    if (!kind)
      throw new Error(
        `the design has no window shape for "${node.windowSlot || DEFAULTS.cutout.windowSlot}"`,
      );
    return { kind, cmds: shapeCommands(kind, env.paintOpts.shapes) };
  }
  /**
   * Where a cutout sized by its text is placed, in the region `room`: its text is set there, as if there were no cutout,
   * and the outline goes round the lines, each text's with its own pad. The rectangle that holds them is the largest of
   * its proportions inside the outline: a shape that keeps its proportions is scaled evenly, and any other stretched from
   * where a square fits. With no lines to go round (none set, or `drawn` false), or no room in the shape for a rectangle,
   * it is `empty`, at the point the lines would have grown from
   */
  function roundText(node, room, v, path, keys, drawn) {
    const kid = [node.child, `${path}/c`, [...keys, "child"]];
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const t of drawn ? textsIn(...kid) : []) {
      const set = setText(t.node, room, t.v, t.keys);
      setTexts.set(t.path, set);
      for (const { box } of set.lines) {
        x0 = Math.min(x0, box[0] - set.pad);
        y0 = Math.min(y0, box[1] - set.pad);
        x1 = Math.max(x1, box[0] + box[2] + set.pad);
        y1 = Math.max(y1, box[1] + box[3] + set.pad);
      }
    }
    const w = x1 - x0,
      h = y1 - y0;
    if (w > 0 && h > 0) {
      const { kind, cmds } = shapeOf(node, v),
        even = isRigid(kind, cmds),
        r = rectangleIn(kind, cmds, even ? w / h : 1);
      if (r) {
        const sw = w / r[2],
          sh = even ? sw : h / r[3];
        return { cx: x0 - r[0] * sw, cy: y0 - r[1] * sh, sw, sh };
      }
    }
    const [cx, cy] = textStart(kid, room);
    return { cx, cy, sw: 0, sh: 0, empty: true };
  }
  /**
   * The text nodes a cutout sized by its text goes round, through `over` and the entries lookups choose, each with its
   * path, its config path and its option reader; without those whose `when` is false, unless `all`
   */
  function textsIn(node, path, keys, all = false) {
    if (isLookup(node)) [node, keys] = chosen(node, keys);
    const ctx = ctxFor(path),
      v = (name, dflt) => resolve(node[name] ?? dflt, ctx, name);
    if (!all && node.when !== undefined && !v("when")) return [];
    if (node.type === "over")
      return node.children.flatMap((c, i) =>
        textsIn(c, `${path}+${i}`, [...keys, "children", i], all),
      );
    return node.type === "text" ? [{ node, path, keys, v }] : [];
  }
  /**
   * The point the lines of a cutout's first text grow from, by its `align` and `valign`; the region's top-left corner when
   * they can't be known, as the options of a node that isn't drawn may read params the item doesn't give
   */
  function textStart(kid, [x, y, w, h]) {
    try {
      const [{ node, v }] = textsIn(...kid, true),
        t = textOptions(node, v),
        { pad, maxW, maxH } = textRoom(t, ...(t.turn ? [h, w] : [w, h]));
      const along = { left: 0, centre: 0.5, right: 1 }[t.align],
        down = { top: 0, middle: 0.5, bottom: 1 }[t.valign];
      return apply(
        textFrame(t, x, y, w, h),
        pad + along * maxW,
        pad + down * maxH,
      );
    } catch {
      return [x, y];
    }
  }
  /**
   * A cutout's shape, placed before any turn: its name `kind`, its `sizeBox` (from `placing`), its path commands `cmds`
   * (none for a built shape whose area is empty, or for a cutout with no text to go round), its `outline` as path data,
   * the `box` a pattern or image fills and `frame()`, the outline's bounding box, which frames any other child and an
   * image's part. `inscribed(w, h)` is the largest rectangle w : h inside the outline, null when none fits
   */
  function cutoutShape(node, { cx, cy, sw, sh, pair, empty, sizeBox }, v, F) {
    const shape = shapeOf(node, v),
      { kind } = shape,
      cmds = empty ? [] : shape.cmds;
    if (pair && isRigid(kind, cmds))
      throw new Error(
        `layout "${env.name}": cutout's size can't be [w, h] for "${kind}", which keeps its proportions; give one number`,
      );
    // a drawing counts the built shape's parts against its limits; geometry, which draws nothing, has no budget
    if (env.paintOpts.budget) countParts(cmds, env.paintOpts.budget);
    const outline = pathData(
      cmds,
      place(mul(translate(cx, cy), scale(sw, sh)), F),
    );
    // the box a pattern or image fills: 1.2 × each side around the centre, grown to cover a shape that reaches beyond it
    const [bx0, by0, bx1, by1] = extent(cmds);
    const box = [
      cx + Math.min(-0.6, bx0 - 0.1) * sw,
      cy + Math.min(-0.6, by0 - 0.1) * sh,
      (Math.max(0.6, bx1 + 0.1) - Math.min(-0.6, bx0 - 0.1)) * sw,
      (Math.max(0.6, by1 + 0.1) - Math.min(-0.6, by0 - 0.1)) * sh,
    ];
    const frame = () => {
      const [x0, y0, x1, y1] = outlineBox(cmds);
      return [cx + x0 * sw, cy + y0 * sh, (x1 - x0) * sw, (y1 - y0) * sh];
    };
    const inscribed = (w, h) => {
      if (!(sw > 0 && sh > 0)) return null;
      // the proportions in the shape's unit box, which the size box stretches
      const r = rectangleIn(kind, cmds, pair ? (w * sh) / (h * sw) : w / h);
      return r && [cx + r[0] * sw, cy + r[1] * sh, r[2] * sw, r[3] * sh];
    };
    return {
      kind,
      sizeBox,
      cmds,
      middle: [cx, cy],
      size: [sw, sh],
      outline,
      box,
      frame,
      inscribed,
    };
  }
  /**
   * What a cutout holds: `content`, the image it names with `content`; `covered`, whether the image is shown in place of
   * the child, as one that isn't contained is; and `kid`, the child or the node a lookup chooses for it, with its config
   * path `kidKeys` and the perturbs round it, `bends`. A covered child isn't drawn, so a lookup that chooses none isn't
   * refused
   */
  function cutoutInside(node, keys) {
    const content =
      node.content !== undefined ? own(env.content, node.content) : null;
    const covered = !!content && node.fit !== "contain";
    if (node.child === undefined) return { content, covered };
    try {
      const [kid, kidKeys, bends] = seenThrough(node.child, [...keys, "child"]);
      return { content, covered, kid, kidKeys, bends };
    } catch (e) {
      if (covered) return { content, covered };
      throw e;
    }
  }
  /**
   * Set a cutout's anchor, its size box, and, for geometry, fill in its region: the size box, its outline, and its
   * child's region: the box the child's pattern (or the image) is painted in, clipped by the outline. A required image
   * that is missing is marked
   */
  function reportCutout(
    node,
    shape,
    { content, covered, kid, kidKeys },
    path,
    keys,
    region,
  ) {
    const [bx, by, bw, bh] = roundBox(shape.sizeBox);
    if (node.anchor)
      anchors[node.anchor] = withTurn({ x: bx, y: by, w: bw, h: bh });
    if (!region) return;
    if (isValue(node.shape)) region.shape = shape.kind;
    region.box = [bx, by, bw, bh];
    withTurn(region);
    region.outline = shape.outline;
    if (node.content !== undefined && !node.child && !content)
      region.missing = true;
    const sheet = env.sheets &&
      shape.cmds.length > 0 && {
        n: env.sheets.length,
        keys,
        cmds: shape.cmds,
        size: shape.size,
        m: mul(turned ?? IDENTITY, translate(...shape.middle)),
      };
    if (sheet) env.sheets.push(sheet);
    // an empty built shape draws nothing, so it gives no regions inside it, as a node whose when is false
    if (!shape.cmds.length || !kid) return;
    // a child the cutout's image stands in for isn't drawn: it gives the box the image fills, and nothing inside
    if (kid.type === "fill" || covered)
      addRegion(kid, kidKeys, shape.box, ctxFor(`${path}/c`), !covered);
    else {
      const [fx, fy, fw, fh] = shape.frame();
      go(kid, fx, fy, fw, fh, `${path}/c`, kidKeys);
    }
  }
  /**
   * A cutout's painted inside, clipped to its outline: the image that covers it, else its child or a coloured shape, with
   * a contained image over it
   */
  function paintCutout(node, shape, inside, v, path, F) {
    const { content, covered } = inside;
    if (covered) return paintImage(node, shape, content, v);
    const behind = paintChild(node, shape, inside, v, path, F);
    return content ? behind + paintContained(node, shape, content, v) : behind;
  }
  /**
   * A cutout's child, clipped to its outline, else a coloured shape; with placeholders, an image that is required (the
   * cutout has no child) and missing is drawn as the cutout's outline
   */
  function paintChild(node, shape, inside, v, path, F) {
    const { content, kid, kidKeys, bends } = inside;
    const { outline, box, frame } = shape;
    // a fill fills the box; its opacity counts, though not its when
    if (kid?.type === "fill") {
      const ctx = ctxFor(`${path}/c`, F);
      const body = laid(kid, ctx, box, F, () => {
        const { pattern, seed, name } = filling(kid, ctx),
          grid = gridOf(kid, ctx, kidKeys);
        const bent = bentBy(
          bends,
          { pattern, grid },
          box[2],
          box[3],
          ctx,
          true,
        );
        return paint(
          F ? bent : partedBy(bent, box, kidKeys, true),
          {
            w: box[2],
            h: box[3],
            m: place(translate(box[0], box[1]), F),
            grid,
          },
          { ...paintWith(F, name), seed, id: id(), clip: outline },
        );
      });
      // what multiplies with everything under it reaches as far out as the outline, not what is under the cutout
      return body && overprinting(kid, ctx) === "all"
        ? `<g ${ISOLATE}>${body}</g>`
        : body;
    }
    if (kid) {
      // any other child is drawn in the outline's bounding box, clipped to the outline
      const cid = id(),
        [fx, fy, fw, fh] = frame();
      const body =
        fw > 0 && fh > 0
          ? go(kid, fx, fy, fw, fh, `${path}/c`, kidKeys, F)
          : "";
      return body
        ? `<clipPath id="${cid}"><path d="${outline}"/></clipPath><g clip-path="url(#${cid})">${body}</g>`
        : "";
    }
    if (node.content !== undefined && !content && env.placeholders) {
      const ink = own(colours, "ink") ?? "#000000";
      return piece(
        ink,
        () =>
          `<path d="${outline}" fill="none" stroke="${ink}" stroke-width="2"/>`,
      );
    }
    const c = flat(v);
    return piece(
      c,
      () => `<path d="${outline}" fill="${c}"${hairline(c, F)}/>`,
    );
  }
  /** A cutout's image `content`, in its duotone if it has one, clipped to the cutout's outline */
  function paintImage(node, shape, content, v) {
    const cid = id(),
      { href, at, part } = placeImage(node, shape, content),
      [ix, iy, iw, ih] = at,
      { filter, use } = duotone(v("duotone"), part);
    return `${filter}<clipPath id="${cid}"><path d="${shape.outline}"/></clipPath><g clip-path="url(#${cid})"><image href="${attr(href)}" x="${round(ix)}" y="${round(iy)}" width="${round(iw)}" height="${round(ih)}" preserveAspectRatio="${part ? "none" : "xMidYMid slice"}"${use}/></g>`;
  }
  /**
   * A cutout's contained image `content`: the whole of it, or the part its `show` names, in the largest rectangle of its
   * proportions inside the outline; nothing when none fits
   */
  function paintContained(node, shape, content, v) {
    const { href, size } = env.image(node.content, content, true),
      show = typeof content === "string" ? null : content.show,
      [px, py, pw, ph] = show ?? [0, 0, 1, 1],
      rect = shape.inscribed(pw * size[0], ph * size[1]);
    if (!rect) return "";
    const [x, y, w, h] = rect,
      iw = w / pw,
      ih = h / ph;
    const { filter, use } = duotone(v("duotone"), show ? rect : null);
    const image = `<image href="${attr(href)}" x="${round(x - px * iw)}" y="${round(y - py * ih)}" width="${round(iw)}" height="${round(ih)}" preserveAspectRatio="none"${use}/>`;
    if (!show) return `${filter}${image}`;
    // the image reaches past the part it shows, which the rectangle clips it to
    const cid = id(),
      clip = pathData(
        polygonPath([x, y], [x + w, y], [x + w, y + h], [x, y + h]),
        IDENTITY,
      );
    return `${filter}<clipPath id="${cid}"><path d="${clip}"/></clipPath><g clip-path="url(#${cid})">${image}</g>`;
  }
  /**
   * Where an image that covers its cutout is drawn: its `href`, `at` ([x, y, width, height]) and `part`, the frame when a part is shown in
   * it, else null. An image covers the box; one that names a part, with its size known, shows the part in the frame
   */
  function placeImage(node, { box, frame }, content) {
    const show = typeof content === "string" ? null : content.show,
      { href, size } = env.image
        ? env.image(node.content, content)
        : { href: typeof content === "string" ? content : content.src };
    const part = show && size ? frame() : null;
    return { href, at: part ? framed(part, size, show) : box, part };
  }
  /**
   * The colours of an image's duotone, from shadows to highlights, each as its red, green and blue from 0 to 1. A run from
   * a param is checked here, as one written in the look is when the generator is made
   */
  function toneStops(run) {
    const unknown = () => {
      const lacks = toneSlots(run).find(([slot]) => !own(env.colours, slot));
      return (
        lacks && [
          lacks[1],
          `${JSON.stringify(lacks[0])} is not a colour slot here`,
        ]
      );
    };
    const problem = duotoneProblem(run) ?? unknown();
    if (problem)
      throw new Error(
        `layout "${env.name}": duotone${problem[0]}: ${problem[1]}`,
      );
    return tonesOf(colour, run).map((hex) =>
      rgb(hex).map((c) => Math.round((c / 255) * 1000) / 1000),
    );
  }
  /**
   * An image's duotone, a run of tones from shadows to highlights: the `filter` element and the attribute that uses it
   * (`use`), both empty without one. The image is made grey, then its greys run through the tones' colours. `part`: the
   * frame of an image that shows a part
   */
  function duotone(run, part) {
    if (run === undefined || run === null || run === false)
      return { filter: "", use: "" };
    const stops = toneStops(run),
      fid = id(),
      table = (i) => `tableValues="${stops.map((c) => c[i]).join(" ")}"`;
    // a framed image reaches far past its frame, and resvg leaves out a filtered image whose region (by default
    // 120% of the image) is that large: the region is the frame with its bleed, all the outline lets show
    const region = part
      ? ` filterUnits="userSpaceOnUse" x="${round(part[0] - 1)}" y="${round(part[1] - 1)}" width="${round(part[2] + 2)}" height="${round(part[3] + 2)}"`
      : "";
    return {
      filter: `<filter id="${fid}"${region} color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="table" ${table(0)}/><feFuncG type="table" ${table(1)}/><feFuncB type="table" ${table(2)}/></feComponentTransfer></filter>`,
      use: ` filter="url(#${fid})"`,
    };
  }
  /** A cutout's stroke along its outline, over what it holds */
  function strokeCutout(node, outline, v, sizeOf) {
    const width = sizeOf("strokeWidth", DEFAULTS.cutout.strokeWidth);
    if (!(node.stroke && width)) return "";
    const c = colour(v("stroke"));
    return piece(
      c,
      () =>
        `<path d="${outline}" fill="none" stroke="${c}" stroke-width="${round(width)}"/>`,
    );
  }
  /**
   * A node's need along `axis`, in px, in a region `across` px across it: the length its text needs, combined through over
   * (the largest), box (divided by its size along the axis) and split (along the axis, each part's need divided by its
   * share, the largest; across it, the largest part's need); a lookup, what the entry it chooses needs. Other nodes, nodes
   * whose `when` is false and parts of size 0 need nothing. Values resolve as the walk that draws resolves them
   */
  function needOf(node, axis, across, path, keys) {
    if (isLookup(node)) [node, keys] = chosen(node, keys);
    if (!node || typeof node !== "object") return 0;
    const ctx = ctxFor(path),
      v = (name, dflt) => resolve(node[name] ?? dflt, ctx, name);
    if (node.when !== undefined && !v("when")) return 0;
    switch (node.type) {
      case "text":
        return textNeed(node, across, v, keys);
      case "over":
      case "around":
        return Math.max(
          0,
          ...node.children.map((c, i) =>
            needOf(c, axis, across, `${path}+${i}`, [...keys, "children", i]),
          ),
        );
      case "box": {
        if (!node.child) return 0;
        const size = node.size || DEFAULTS.box.size,
          frac = (i) =>
            number(resolve(size[i], ctx, i ? "h" : "w"), `box's size[${i}]`);
        const along = frac(axis === "x" ? 0 : 1),
          cross = frac(axis === "x" ? 1 : 0);
        if (along <= 0) return 0;
        return (
          needOf(node.child, axis, across * cross, `${path}/b`, [
            ...keys,
            "child",
          ]) / along
        );
      }
      case "split": {
        const shares = node.parts.map(([size], i) =>
          size === "*" || size === "auto"
            ? null
            : number(
                resolve(size, ctx, `p${i}`),
                `split's parts[${i}] size`,
                0,
              ),
        );
        const open = shares.filter((s) => s === null).length,
          left = (1 - shares.reduce((a, s) => a + (s || 0), 0)) / (open || 1);
        let most = 0;
        node.parts.forEach(([, child], i) => {
          // numbered parts that fill the split can leave a hair by rounding: it is no share, not a tiny one to divide by
          const share = shares[i] ?? (left < 1e-9 ? 0 : left);
          if (share <= 0) return;
          const at = `${path}/${i}`,
            childKeys = [...keys, "parts", i, 1];
          most = Math.max(
            most,
            node.axis === axis
              ? needOf(child, axis, across, at, childKeys) / share
              : needOf(child, axis, across * share, at, childKeys),
          );
        });
        return most;
      }
    }
    return 0;
  }
  /**
   * The lengths of a split's parts when some are 'auto': each 'auto' part asks for its need, and the others give way in
   * order. '*' parts share what the 'auto' parts leave, each down to its min; then numbered parts with a min shrink by one
   * factor, each stopping at its min; parts without a min keep their size. 'auto' parts still short of room share it in
   * proportion to their needs; without '*' parts, they share what is left over equally. Fills `sizes` in place
   */
  function giveWay(node, sizes, L, across, ctx, path, keys) {
    const parts = node.parts;
    const minOf = (i) => {
      const m = parts[i][2]?.min;
      return m === undefined
        ? null
        : Math.max(
            0,
            number(resolve(m, ctx, `m${i}`), `split's parts[${i}] min`),
          ) * L;
    };
    const autos = [],
      stars = [],
      needs = [];
    parts.forEach(([size, child], i) => {
      if (size === "auto") {
        autos.push(i);
        const need = needOf(child, node.axis, across, `${path}/${i}`, [
          ...keys,
          "parts",
          i,
          1,
        ]);
        needs[i] = Math.min(Math.max(0, need), MOST_NEED);
      } else if (size === "*") stars.push(i);
    });
    const N = autos.reduce((a, i) => a + needs[i], 0),
      free = L - sizes.reduce((a, s) => a + (s || 0), 0);
    // shrink parts to `target` in all: each part's size is max(its floor, fn(t)) for the one t found; parts whose floor
    // is above fn(t) are pinned at it
    const shrink = (list, full, floor, fn, inverse, target) => {
      const pinned = new Set();
      let t = 0;
      for (;;) {
        const active = list.filter((i) => !pinned.has(i)),
          held = [...pinned].reduce((a, i) => a + floor(i), 0);
        t = active.length ? inverse(target - held, active) : 0;
        const newly = active.filter((i) => floor(i) > fn(i, t));
        if (!newly.length) break;
        for (const i of newly) pinned.add(i);
      }
      for (const i of list) sizes[i] = Math.max(floor(i), fn(i, t));
      return list.reduce((a, i) => a + full(i) - sizes[i], 0);
    };
    let room = free;
    if (stars.length) {
      // '*' parts at an equal level e, from their share of the room down to their min
      const share = Math.max(0, free) / stars.length;
      for (const i of stars) sizes[i] = share;
      shrink(
        stars,
        () => share,
        (i) => Math.min(share, minOf(i) ?? 0),
        (_, e) => Math.min(share, Math.max(0, e)),
        (room, active) => room / active.length,
        free - N,
      );
      room = free - stars.reduce((a, i) => a + sizes[i], 0);
    }
    if (room < N) {
      // numbered parts with a min, each its size × f, f from 1 down
      const givers = parts
        .map((_, i) => i)
        .filter((i) => sizes[i] !== null && minOf(i) !== null);
      const nominal = givers.map((i) => sizes[i]),
        full = (i) => nominal[givers.indexOf(i)];
      room += shrink(
        givers,
        full,
        (i) => Math.min(full(i), minOf(i)),
        (i, f) => full(i) * Math.min(1, Math.max(0, f)),
        (room, active) => {
          const sum = active.reduce((a, i) => a + full(i), 0);
          return sum > 0 ? room / sum : 0;
        },
        nominal.reduce((a, s) => a + s, 0) - (N - room),
      );
    }
    // rounding can leave `room` a hair below 0, even when no 'auto' part needs any
    for (const i of autos)
      sizes[i] =
        room < N
          ? N > 0
            ? (Math.max(0, room) * needs[i]) / N
            : 0
          : needs[i] + (stars.length ? 0 : (room - N) / autos.length);
  }
  /** A text node's options that place its lines, resolved and checked */
  function textOptions(node, v) {
    // every option is resolved and checked, whether or not there is text to set, so a value node that can give a bad value
    // is refused even for an empty field
    const opt = (name, dflt) => {
      const value = britishValue("text", name, v(name, dflt)),
        problem = textOptionProblem(name, value);
      if (problem) throw new Error(`text "${node.field}": ${problem}`);
      return value;
    };
    const fit = opt("fit", DEFAULTS.text.fit),
      fills = fit === "fill",
      stretch = opt("stretch", fills ? FILL_STRETCH : 1);
    if (Array.isArray(stretch) && !fills)
      throw new Error(`text "${node.field}": ${STRETCH_PAIR}`);
    return {
      fit,
      stretch,
      // read only where they are used
      ...(fills && {
        gap: opt("gap", DEFAULTS.text.gap),
        repeat: opt("repeat", DEFAULTS.text.repeat),
        slight: opt("slight", DEFAULTS.text.slight),
        equal: opt("equal", DEFAULTS.text.equal),
      }),
      textCase: opt("case", DEFAULTS.text.case),
      turn: opt("rotate", DEFAULTS.text.rotate),
      padFraction: opt("pad", DEFAULTS.text.pad),
      most: opt("lines", DEFAULTS.text.lines),
      leading: opt("leading", DEFAULTS.text.leading),
      tracking: opt("tracking", DEFAULTS.text.tracking),
      size: opt("size", DEFAULTS.text.size),
      valign: opt("valign", DEFAULTS.text.valign),
      align: opt("align", DEFAULTS.text.align),
    };
  }
  /**
   * A text node's options, resolved and checked, and its text: `{ ...options, str, missing, font, fontName }`, `str` null
   * when there is nothing to set. Setting the text and measuring its need both start here, so they can't drift apart
   */
  function textOf(node, v, keys) {
    const o = textOptions(node, v);
    let str = own(env.text, node.field),
      missing = false;
    // with placeholders, a required field that is missing is drawn as its name
    if (
      (str == null || str === "") &&
      env.placeholders &&
      !(node.optional ?? DEFAULTS.text.optional)
    ) {
      str = node.field;
      missing = true;
    }
    if (str == null || str === "") return { ...o, str: null, missing };
    str = String(str);
    if (str.length > MAX_TEXT)
      throw new Error(
        `text field "${node.field}" is longer than ${MAX_TEXT} characters`,
      );
    if (o.textCase === "upper") str = str.toUpperCase();
    if (!Object.keys(env.fonts).length)
      throw new Error(
        `${pathText(written(keys))}: a text node needs a font, and this generator has no fonts; give it fonts, loaded with loadFont`,
      );
    const fontName = v("font") ?? Object.keys(env.fonts)[0];
    const font = own(env.fonts, fontName);
    if (!font)
      throw new Error(
        `"${fontName}" is not one of this generator's fonts${Object.keys(env.fonts).length ? `: ${Object.keys(env.fonts).join(", ")}` : " (it has none)"}`,
      );
    return { ...o, str, missing, font, fontName };
  }
  // the inset and the room for a text's lines in a region W along its lines and H across them, and its full cap height
  const textRoom = (t, W, H) => {
    const pad = t.padFraction * Math.min(W, H);
    return { pad, maxW: W - 2 * pad, maxH: H - 2 * pad };
  };
  const fontSize = (t, capPx) => (capPx * t.font.unitsPerEm) / t.font.capHeight;
  /**
   * A text node's need: the length along its lines of its text on one line at its `size`, plus `pad` at each end, in a
   * region `across` long across its lines. The pad is a fraction of the region's shorter side, which may be the length
   * itself, so the need is the length L at which the line, set as setLines sets it in L by `across`, just fits
   */
  function textNeed(node, across, v, keys) {
    const t = textOf(node, v, keys);
    if (t.fit === "fill")
      throw new Error(`text "${node.field}": ${UNMEASURED_FILL}`);
    if (t.str === null) return 0;
    const line = t.str.split(/\s+/).join(" ");
    // the line's length per px of cap height (a line's advance is proportional to its font size)
    const perCap =
      t.font.layout(line, fontSize(t, 1), { tracking: t.tracking }).advance /
      t.stretch;
    const p = t.padFraction,
      // letters tracked closer than their widths can run backwards: the line then has no length
      A = Math.min(Math.max(0, t.size * perCap), MOST_NEED);
    // a length of `across` or more: the pad is p × across
    const full = A * across * (1 - 2 * p) + 2 * p * across;
    // a shorter one: L = A (across − 2pL) + 2pL
    const L = full >= across ? full : (A * across) / (1 + 2 * p * (A - 1));
    // a hair over, so the line isn't wrapped by rounding when set in exactly this length
    return L * (1 + 1e-9);
  }
  /** A text node's options and text, as textOf gives them, with its lines, as setLines gives them: none without text */
  function setText(node, room, v, keys) {
    const t = textOf(node, v, keys);
    return t.str === null
      ? { ...t, lines: [] }
      : { ...t, ...setLines(t, ...room) };
  }
  /**
   * A text's lines, set in the region (x, y) w by h: wrapped, fitted and aligned. `{ pad, frame, lines }`: the pad, in px;
   * the matrix onto the page from the text's own axes, along its lines and down them; and each line, as wrapLines or
   * fillLines gives it, with `at`, its baseline's start in those axes, and its `box` on
   * the page, [x, y, width, height], from cap height to baseline
   */
  function setLines(t, x, y, w, h) {
    const [W, H] = t.turn ? [h, w] : [w, h],
      room = textRoom(t, W, H),
      { pad, maxW } = room;
    const frame = textFrame(t, x, y, w, h);
    const set = t.fit === "fill" ? fillLines(t, room, H) : wrapLines(t, room);
    const lines = set.map((line) => {
      const { width, height, base } = line;
      const dx =
        pad +
        (t.align === "centre"
          ? (maxW - width) / 2
          : t.align === "right"
            ? maxW - width
            : 0);
      return {
        ...line,
        at: [dx, base],
        // from cap height to baseline
        box: boxOn(frame, dx, base - height, dx + width, base),
      };
    });
    return { pad, frame, lines };
  }
  /** the lines of a text that doesn't fill its region, as fillLines gives them */
  function wrapLines(t, { pad, maxW, maxH }) {
    const { str, font, leading, tracking, fit, size, stretch, valign } = t;
    let cap = size * maxH;
    const wrap = (fs) => {
      const out = [];
      for (const word of str.split(/\s+/)) {
        if (!out.length) {
          out.push(word);
          continue;
        }
        const tryLine = `${out[out.length - 1]} ${word}`;
        if (font.layout(tryLine, fs, { tracking }).advance / stretch > maxW)
          out.push(word);
        else out[out.length - 1] = tryLine;
      }
      return out;
    };
    let set;
    for (let tries = 0; tries < 60; tries++) {
      const fs = fontSize(t, cap),
        rows = wrap(fs);
      const widest = Math.max(
        ...rows.map((r) => font.layout(r, fs, { tracking }).advance / stretch),
      );
      const height = cap + (rows.length - 1) * fs * leading;
      set = { fs, rows, cap };
      if (
        fit !== "shrink" ||
        (rows.length <= t.most && widest <= maxW && height <= maxH + 0.01) ||
        cap < 2
      )
        break;
      cap *= 0.94;
    }
    const { fs, rows } = set,
      lineH = fs * leading,
      shown = rows.slice(0, fit === "shrink" ? rows.length : t.most);
    const block = set.cap + (shown.length - 1) * lineH;
    let base =
      pad +
      set.cap +
      (valign === "middle"
        ? (maxH - block) / 2
        : valign === "bottom"
          ? maxH - block
          : 0);
    return shown.map((row) => {
      const run = font.glyphRun(row, { tracking }),
        line = {
          row,
          run,
          width: (run.advance * (fs / font.unitsPerEm)) / stretch,
          height: set.cap,
          base,
          stretch,
          fs: fs / stretch,
        };
      base += lineH;
      return line;
    });
  }
  /** a box in a text's own axes, from its corners, as it lies on the page: [x, y, width, height] */
  const boxOn = (frame, x0, y0, x1, y1) => {
    const [ax, ay] = apply(frame, x0, y0),
      [bx, by] = apply(frame, x1, y1);
    return [
      Math.min(ax, bx),
      Math.min(ay, by),
      Math.max(ax, bx) - Math.min(ax, bx),
      Math.max(ay, by) - Math.min(ay, by),
    ];
  };
  // the matrix onto the page from a text's own axes, along its lines and down them
  const textFrame = ({ turn }, x, y, w, h) =>
    turn === 90
      ? mul(translate(x + w, y), rotate(90))
      : turn === 270
        ? mul(translate(x, y + h), rotate(270))
        : translate(x, y);
  /** draw a text node's field, set in its region, or in that of the cutout it sizes, as outlines; for geometry, fill in the node's region */
  function drawText(node, x, y, w, h, path, keys, { ctx, v, region }) {
    const t = setTexts.get(path) ?? setText(node, [x, y, w, h], v, keys);
    if (region) {
      region.lines = [];
      region.rotate = t.turn;
    }
    if (t.str === null) return "";
    const { frame, lines } = t,
      fills = t.fit === "fill";
    // the slot `colour` or `bar` names for a line, which either may count by; null for none
    const slotOf = (name, i) =>
      resolve(
        node[name] ?? null,
        { ...ctx, idx: { ...ctx.idx, l: i, k: lines[i].copy ?? 0 } },
        name,
      );
    const colourOf = (i) => slotOf("colour", i) ?? DEFAULTS.text.colour;
    if (region) {
      region.font = t.fontName;
      // a filling text's lines each have their own
      if (!fills) {
        region.fontSize = round(lines[0].fs);
        if (t.stretch !== 1) region.stretch = round6(t.stretch);
      }
      const counted = countsLines(node.colour);
      region.lines = lines.map(({ row, box, fs, stretch, copy }, i) => ({
        text: row,
        box: roundBox(box),
        ...(fills && { fontSize: round(fs), stretch: round6(stretch) }),
        ...(counted && { colour: colourOf(i) }),
        ...(copy && { copy }),
      }));
      if (t.missing) region.missing = true;
      return "";
    }
    // each glyph's outline is written once per drawing, in font units, in <defs>; each line is a group placed and scaled by one
    // transform, holding a <use> per glyph at its x in font units
    let out = "";
    // the bars, under all the lines, each across the whole region; neighbours in one slot are one, so no seam shows
    if (fills && node.bar !== undefined) {
      const bars = [];
      lines.forEach(({ band: [from, to] }, i) => {
        const slot = slotOf("bar", i);
        if (bars.at(-1)?.slot === slot) bars.at(-1).to = to;
        else bars.push({ slot, from, to });
      });
      for (const { slot, from, to } of bars)
        if (slot !== null)
          out += rect(
            ...boxOn(frame, 0, from, t.turn ? h : w, to),
            colour(slot),
          );
    }
    for (const [i, { run, at, fs, stretch }] of lines.entries()) {
      const k = fs / t.font.unitsPerEm,
        m = mul(frame, mul(translate(...at), scale(k, k * stretch)));
      const uses = run.glyphs
        .map(({ id: g, x: gx }) => {
          const glyph = glyphOf(t.fontName, t.font, g);
          if (!glyph) return "";
          // accents, descenders and lines that don't fit reach past the region, and the plates cover them
          const [x0, y0, x1, y1] = glyph.box;
          reach(node, [gx + x0, y0, x1 - x0, y1 - y0], { m });
          return `<use href="#${glyph.id}" x="${round(gx)}"/>`;
        })
        .join("");
      const c = textColour(colourOf(i), v),
        line =
          uses &&
          piece(
            c,
            () =>
              `<g transform="matrix(${m.map((n) => +n.toFixed(5)).join(" ")})" fill="${c}">${uses}</g>`,
          );
      // without paintText, each glyph still takes its id, so the rest of the drawing keeps its ids
      if (env.paintText !== false) out += line;
      else if (plating && line) out += hidden(line);
    }
    return out;
  }
  /**
   * A glyph's outline in this drawing's <defs>, `{ id, d, box }`, adding it the first time: its box is [x0, y0, x1, y1], in
   * font units. Null for a glyph with no outline
   */
  function glyphOf(fontName, font, g) {
    const key = `${fontName}\u0000${g}`;
    if (!glyphs.has(key)) {
      const cmds = font.glyphOutline(g);
      glyphs.set(
        key,
        cmds.length
          ? {
              id: id(),
              d: pathData(cmds, [1, 0, 0, 1, 0, 0]),
              box: extent(cmds),
            }
          : null,
      );
    }
    return glyphs.get(key);
  }
  // a text node's colour, for the slot its `colour` names: the rule a generator's textColour uses. A plate compares the
  // design's colours, not those its pieces are drawn in
  const textColour = (dark, v) => {
    const on = v("on");
    return colour(
      textSlotOf(
        (slot) => colour(slot, env.colours),
        on
          ? { on, colour: dark, light: v("light", DEFAULTS.text.light) }
          : { colour: dark },
      ),
    );
  };

  const drawn = go(layout, 0, 0, w, h, "L", env.path || ["layouts", env.name]);
  // a browser would multiply with the page behind the drawing too
  const body = multiplied ? `<g ${ISOLATE}>${drawn}</g>` : drawn;
  // without paintText, the glyphs' outlines are left out with the text
  const defs = [...glyphs.values()]
    .filter((g) => g && env.paintText !== false)
    .map((g) => `<path id="${g.id}" d="${g.d}"/>`)
    .join("");
  return { body: defs ? `<defs>${defs}</defs>${body}` : body, anchors };
}
