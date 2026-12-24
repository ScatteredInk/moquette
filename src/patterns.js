// Patterns: trees of plain objects that say how shapes fit together, and paint(), which draws one into a cell.
// A cell is a local box [0,w]×[0,h] with a matrix m to page space, and optionally a symmetry centre c.
// Every pattern is plain data (JSON-safe), so patterns can be written by hand, stored, and passed to a CLI.

import {
  resolve,
  isLookup,
  isTable,
  lookupChosen,
  lookupEntry,
  tableEntries,
} from "./values.js";
import { own } from "./util.js";
import {
  IDENTITY,
  mul,
  translate,
  scale,
  shear,
  rotate,
  scaleOf,
  round,
  polygonPath,
  shapeCommands,
  isRigid,
  pathData,
  lineData,
  outlineBox,
  pastCell,
} from "./geometry.js";
import { mitreTips } from "./outline.js";
import { DEFAULTS } from "./defaults.js";
import * as motion from "./motion-hook.js";

/* ── node constructors ── */
/**
 * fill the cell with a colour slot
 * @param {import('./types.js').Value<import('./types.js').ColourSlot>} colour
 * @returns {import('./types.js').PatternNode}
 */
export function ground(colour) {
  return { type: "ground", colour };
}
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
export function shape(kind, opts = {}, child) {
  return child === undefined
    ? { type: "shape", kind, ...opts }
    : { type: "shape", kind, ...opts, child };
}
/**
 * a band of fixed width along an open path, points relative to the cell's centre in units of its shorter side;
 * `{ colour, width, cap, dash, dashOffset }`, with `dash: [on, off, …]` in the units of `width`
 * @param {Array<[number, number]>} points
 * @param {import('./types.js').LineOptions} [opts]
 * @returns {import('./types.js').PatternNode}
 */
export function line(points, opts = {}) {
  return { type: "line", points, ...opts };
}
/**
 * draw nodes in z-order; each is a pattern node, a layout node or a lookup of them
 * @param {...import('./types.js').RegionChild} children
 * @returns {import('./types.js').PatternNode}
 */
export function layers(...children) {
  return { type: "layers", children };
}
/**
 * lattice × symmetry: `{ lattice, across, cell, aspect, offset, bleed, symmetry }` or `{ group: 'p6m' }`;
 * `cell` fixes the cell's width in page pixels, in place of `across`
 * @param {import('./types.js').RepeatOptions} opts
 * @param {import('./types.js').RegionChild} child
 * @returns {import('./types.js').PatternNode}
 */
export function repeat(opts, child) {
  return { type: "repeat", ...opts, child };
}
/**
 * cells along the longer side: `{ size, of: 'along' }`
 * @param {import('./types.js').RowOptions} opts
 * @param {import('./types.js').RegionChild} child
 * @returns {import('./types.js').PatternNode}
 */
export function row(opts, child) {
  return { type: "repeat", lattice: "row", ...opts, child };
}
/**
 * nested copies, largest first: `{ at, from: number | 'cover', step | ratio, count }`
 * @param {import('./types.js').ConcentricOptions} opts
 * @param {import('./types.js').RegionChild} child
 * @returns {import('./types.js').PatternNode}
 */
export function concentric(opts, child) {
  return { type: "concentric", ...opts, child };
}
/**
 * wedges from a point: `{ at, count, from, colour }`; with a child (a pattern node, a layout node or a lookup of them), each
 * wedge is filled by the child, in a frame turned along its ray, and needs no colour
 * @param {import('./types.js').RaysOptions} opts
 * @param {import('./types.js').RegionChild} [child]
 * @returns {import('./types.js').PatternNode}
 */
export function rays(opts, child) {
  return child === undefined
    ? { type: "rays", ...opts }
    : { type: "rays", ...opts, child };
}
/**
 * rotate the frame, growing it to cover the cell
 * @param {import('./types.js').Value<number>} angle
 * @param {import('./types.js').RegionChild} child
 * @returns {import('./types.js').PatternNode}
 */
export function turn(angle, child) {
  return { type: "turn", angle, child };
}
/**
 * shear the frame along the longer side, growing it to cover the cell
 * @param {import('./types.js').Value<number>} angle
 * @param {import('./types.js').RegionChild} child
 * @returns {import('./types.js').PatternNode}
 */
export function skew(angle, child) {
  return { type: "skew", angle, child };
}
/**
 * split in two across the longer side and recurse: `{ ratio, depth, min, stop, rule, ruleColour, clip }`; what the child
 * draws in a block is clipped to the block, unless `clip` is false
 * @param {import('./types.js').SubdivideOptions} opts
 * @param {import('./types.js').RegionChild} child
 * @returns {import('./types.js').PatternNode}
 */
export function subdivide(opts, child) {
  return { type: "subdivide", ...opts, child };
}
/**
 * draw a named pattern here (recursion when it names itself): `{ depth, else }`; the name can be a value whose results are
 * written in the look (lookup, byVariant, byChoice, byContrast, cycle, cycleBy, pick, once, shared), resolved in each region
 * @param {import('./types.js').Value<string>} name
 * @param {import('./types.js').RefOptions} opts
 * @returns {import('./types.js').PatternNode}
 */
export function ref(name, opts) {
  return { type: "ref", name, ...opts };
}

/** wallpaper groups as lattice + symmetry shorthands */
export const WALLPAPER = {
  p4m: ["square", "d4"],
  p4: ["square", "c4"],
  p6m: ["hex", "d6"],
  p6: ["hex", "c6"],
  p3m1: ["tri", "d3"],
  p3: ["tri", "c3"],
};
export const LATTICES = ["row", "square", "rect", "brick", "hex", "tri"];

const SQRT3 = Math.sqrt(3);
// the tolerance, as a fraction of a cell, within which lattice cells are taken to fit exactly
const EPS = 1e-9;
const MAX_CELLS = 20000;
// the most pattern nodes one drawing may write, across every pattern it paints: deep recursion, nested lattices or huge
// counts stop with a clear error instead of running out of memory. Each part of a built shape counts as a node every
// time the shape is drawn (countParts). Nodes drawn for a lattice cell that is left out (outside the region) or written
// as a <use> of an identical cell are not counted; every node visited counts against MAX_VISITS, which bounds the time a
// drawing takes
const MAX_NODES = 250000,
  MAX_VISITS = 10 * MAX_NODES;
const MAX_SYMMETRY = 360,
  MAX_RAYS = 3600;
/** the deepest recursion subdivide and ref may ask for */
export const MAX_DEPTH = 64;
// the deepest that subdivide's levels and refs may nest in total, so nested recursion ends with an error, not a stack overflow
const MAX_NEST = 256;
const nestedTo = (n) => {
  if (n > MAX_NEST)
    throw new Error(
      `this drawing would nest subdivide and ref more than ${MAX_NEST} levels deep`,
    );
  return n;
};
const short = (c) => Math.min(c.w, c.h);
/** the box round a line's points, [x0, y0, x1, y1] */
const pointsBox = (points) => {
  const [xs, ys] = [0, 1].map((k) => points.map((p) => p[k]));
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
const centreOf = (c) => c.c || [c.w / 2, c.h / 2];
const sub = (cell, x, y, w, h) => ({ w, h, m: mul(cell.m, translate(x, y)) });
const boxPath = (cell) =>
  pathData(
    polygonPath([0, 0], [cell.w, 0], [cell.w, cell.h], [0, cell.h]),
    cell.m,
  );
const child = (ctx, suffix, idx) => {
  const key = `${ctx.key}/${suffix}${idx.i ?? ""},${idx.j ?? ""},${idx.k ?? ""},${idx.p ?? ""}`;
  return { ...ctx, idx, key, ckey: key, pkey: `${ctx.pkey}/${suffix}` }; // ckey: the cell, for shared()
};
const nested = (ctx, suffix) => ({
  ...ctx,
  key: ctx.key + suffix,
  pkey: ctx.pkey + suffix,
});

// the cells a block of a grid spans, [columns, rows], or null for one cell, which has no line left to cut along
const spanning = (grid) => (grid[0] * grid[1] > 1 ? grid : null);
/**
 * Where subdivide cuts a block that spans `columns` × `rows` cells of a grid: across its longer side (`wide`: its width),
 * unless that side is one cell long, on the line nearest to where `ratio` would cut, the nearer to the block's start of two
 * as near. `at` is the line as a fraction of the side; `a` and `b` are the cells each part spans
 */
const gridCut = (c, [columns, rows], ratio) => {
  // sides as long as each other but for rounding count as equal, so a block is cut alike at every size
  const wide =
    columns > 1 && (rows === 1 || c.w >= c.h * (1 - Number.EPSILON * 64));
  const n = wide ? columns : rows,
    k = Math.min(n - 1, Math.max(1, Math.ceil(ratio * n - 0.5 - EPS)));
  const part = (cells) => spanning(wide ? [cells, rows] : [columns, cells]);
  return { wide, at: k / n, a: part(k), b: part(n - k) };
};

/** a cell enlarged by `px` page pixels on every side */
const grow = (c, px) => {
  const g = px / scaleOf(c.m);
  return {
    ...c,
    w: c.w + 2 * g,
    h: c.h + 2 * g,
    m: mul(c.m, translate(-g, -g)),
  };
};

/** a cell for a rectangle on the page */
export const region = (x, y, w, h) => ({ w, h, m: translate(x, y) });

const CAPS = new Set(["butt", "round", "square"]);
const isNum = (x) => typeof x === "number" && Number.isFinite(x);
/** a resolved number option, or an error naming the node and option */
const checkNumber = (kind, name, x, min) => {
  if (!isNum(x) || (min !== undefined && x < min))
    throw new Error(
      `${kind}'s ${name} must be a number${min === undefined ? "" : ` of ${min} or more`}, not ${JSON.stringify(x)}`,
    );
  return x;
};
/** a node's opacity as drawn, from its resolved value: outside 0 to 1 it counts as 0 or 1; to three decimal places */
export const drawnOpacity = (x) =>
  Math.round(Math.min(1, Math.max(0, x)) * 1000) / 1000;
/** a drawing faded as one piece: nothing at 0, and as it is at 1 */
export const fade = (body, opacity) =>
  !body || opacity === 0
    ? ""
    : opacity === 1
      ? body
      : `<g opacity="${opacity}">${body}</g>`;
/** one coordinate of a node's `at` point, resolved and checked */
const atOf = (node, at, i, ctx) =>
  checkNumber(node.type, `at[${i}]`, resolve(at[i], ctx, i ? "y" : "x"));

/* ── lattices: yield cells covering the region, rows top to bottom, then along each row ── */
function* latticeCells(node, kind, cell, ctx) {
  const v = (name, dflt) => resolve(node[name] ?? dflt, ctx, name);
  if (!(cell.w > 0 && cell.h > 0)) return; // an empty cell holds no cells, so no loop below can run without end
  if (kind === "row") {
    const alongX = cell.w >= cell.h,
      along = alongX ? cell.w : cell.h,
      cross = alongX ? cell.h : cell.w;
    const ov = (node.overlap ?? DEFAULTS.repeat.overlap) ? 0.5 : 0;
    let pos = 0;
    for (let i = 0; pos < along - EPS * along; i++) {
      // a cell that would start within rounding error of the end is not drawn
      if (i >= MAX_CELLS)
        throw new Error(`a row would draw more than ${MAX_CELLS} cells`);
      const size =
        (node.of === "along" ? along : cross) *
        resolve(
          node.size ?? DEFAULTS.repeat.size,
          child(ctx, "g", { i }),
          "size",
        );
      if (!(size > 0)) throw new Error("a row cell must have a size above 0");
      yield {
        cell: alongX
          ? sub(cell, pos, 0, size + ov, cross)
          : sub(cell, 0, pos, cross, size + ov),
        idx: { i },
      };
      pos += size;
    }
    return;
  }
  // Lattices are centred, so opposite edges are cut alike. The outermost lattice runs one cell past every edge of the region
  // (plus `bleed` more rows above and below), so shapes that overhang their cell show from beyond each edge too; the region's
  // clip trims them. A lattice nested in another's cell just fills that cell.
  // in a strip, the outermost lattice puts one cell across the strip's thickness: the largest motif that fits whole
  // `cell` fixes the cell's width in page pixels, so the same pattern has the same scale in regions of any size
  const sh = short(cell);
  const px = node.cell !== undefined ? v("cell") : undefined;
  if (px !== undefined && !(px > 0))
    throw new Error('a lattice needs "cell" above 0');
  const across =
    ctx.strip && !ctx.inLattice
      ? 1
      : px !== undefined
        ? (sh * scaleOf(cell.m)) / px
        : v("across", DEFAULTS.repeat.across);
  const bleed = node.bleed ?? DEFAULTS.repeat.bleed,
    W = cell.w,
    H = cell.h,
    X = ctx.inLattice ? 0 : 1;
  if (!(across > 0)) throw new Error('a lattice needs "across" above 0');
  const guard = (cw, ch) => {
    if ((W / cw + 4) * (H / ch + 4 + 2 * bleed) > MAX_CELLS)
      throw new Error(`a lattice would draw more than ${MAX_CELLS} cells`);
  };
  // half the space a whole number of cells leaves; exactly 0 when the cells fit to within rounding error
  const leftover = (len, pitch) => {
    const r = len - Math.floor(len / pitch + EPS) * pitch;
    return r < EPS * pitch ? 0 : r / 2;
  };
  // loop bounds take the same tolerance, so a cell that would start within rounding error of an edge is not drawn
  const first = (x) => Math.floor(x + EPS);
  if (kind === "square" || kind === "rect" || kind === "brick") {
    const aspect = kind === "square" ? 1 : v("aspect", DEFAULTS.repeat.aspect),
      off =
        kind === "brick"
          ? 0.5
          : checkNumber(
              "repeat",
              "offset",
              v("offset", DEFAULTS.repeat.offset),
            );
    if (!(isNum(aspect) && aspect > 0))
      throw new Error('a lattice needs "aspect" above 0');
    const cw = sh / across,
      ch = cw * aspect;
    guard(cw, ch);
    const ox = leftover(W, cw),
      oy = leftover(H, ch);
    for (
      let j = first(-oy / ch) - X - bleed;
      oy + j * ch < H + (X + bleed - EPS) * ch;
      j++
    ) {
      const o = ((((off * j) % 1) + 1) % 1) * cw;
      for (
        let i = first((-ox - o) / cw) - X;
        ox + o + i * cw < W + (X - EPS) * cw;
        i++
      )
        yield {
          cell: sub(cell, ox + o + i * cw, oy + j * ch, cw, ch),
          idx: { i, j },
        };
    }
  } else if (kind === "hex") {
    // pointy-top hexagons, `across` of them over the shorter side, one centred in the region
    const w = sh / across,
      s = w / SQRT3,
      h = 2 * s;
    guard(w, 1.5 * s);
    for (
      let j = first((-H / 2 - s) / (1.5 * s)) - X - bleed;
      H / 2 + j * 1.5 * s - s < H + (X + bleed - EPS) * 1.5 * s;
      j++
    ) {
      const o = j & 1 ? w / 2 : 0;
      for (
        let i = first((-W / 2 - w) / w) - X;
        W / 2 + o + i * w - w / 2 < W + (X - EPS) * w;
        i++
      ) {
        yield {
          cell: sub(
            cell,
            W / 2 + o + i * w - w / 2,
            H / 2 + j * 1.5 * s - s,
            w,
            h,
          ),
          idx: { i, j },
        };
      }
    }
  } else if (kind === "tri") {
    // equilateral triangles, alternately point up (p = 0) and point down (p = 1), one centred across the region
    const s = sh / across,
      h = (s * SQRT3) / 2,
      x0 = W / 2 - s / 2,
      oy = leftover(H, h);
    guard(s / 2, h);
    for (
      let j = first(-oy / h) - X - bleed;
      oy + j * h < H + (X + bleed - EPS) * h;
      j++
    )
      for (
        let i = first((-x0 - s) / (s / 2)) - 1 - X;
        x0 + (i * s) / 2 < W + (X - EPS) * s;
        i++
      ) {
        const up = (((i + j) % 2) + 2) % 2 === 0,
          x = x0 + (i * s) / 2,
          y = oy + j * h;
        const m = up
          ? mul(cell.m, translate(x, y))
          : mul(cell.m, mul(translate(x, y + h), scale(1, -1)));
        yield {
          cell: { w: s, h, m, c: [s / 2, (h * 2) / 3] },
          idx: { i, j, p: up ? 0 : 1 },
        };
      }
  } else
    throw new Error(
      `"${kind}" is not a lattice; use one of ${LATTICES.join(", ")}`,
    );
}

function parseSymmetry(sym) {
  if (!sym || sym === "none") return { N: 1, mirror: false };
  const m = /^([cd])(\d+)$/.exec(sym);
  if (!m || +m[2] < 1)
    throw new Error(`"${sym}" is not a symmetry; use none, cN or dN`);
  if (+m[2] > MAX_SYMMETRY)
    throw new Error(`symmetry "${sym}" has more than ${MAX_SYMMETRY} copies`);
  return { N: +m[2], mirror: m[1] === "d" };
}

/* ── visibility: the region being painted, in page space, so cells far outside it can be skipped ── */
function bounds(c) {
  const pts = [
    [0, 0],
    [c.w, 0],
    [0, c.h],
    [c.w, c.h],
  ].map(([x, y]) => [
    c.m[0] * x + c.m[2] * y + c.m[4],
    c.m[1] * x + c.m[3] * y + c.m[5],
  ]);
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
/** could a cell's drawing reach the view? Shapes may overhang their cell by up to `reach` cell sizes. */
function near(c, view, reach) {
  if (!view) return true;
  const [x0, y0, x1, y1] = bounds(c),
    pad = reach * Math.max(x1 - x0, y1 - y0);
  return (
    x1 + pad > view[0] &&
    x0 - pad < view[2] &&
    y1 + pad > view[1] &&
    y0 - pad < view[3]
  );
}
/** the part of the view a box covers */
const meet = (view, b) => [
  Math.max(view[0], b[0]),
  Math.max(view[1], b[1]),
  Math.min(view[2], b[2]),
  Math.min(view[3], b[3]),
];
const shift = (view, dx, dy) =>
  view && [view[0] + dx, view[1] + dy, view[2] + dx, view[3] + dy];

/**
 * the extent of drawn SVG, read from its path data: generous for arcs (2r around the end point) and curves (their
 * control points). A stroke reaches half its width; in a block, `mitred`, an outline or a line is allowed the 4 times that
 * of SVG's mitre limit
 */
function drawnBounds(svg, mitred = false) {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  const grow = (x, y, pad) => {
    x0 = Math.min(x0, x - pad);
    y0 = Math.min(y0, y - pad);
    x1 = Math.max(x1, x + pad);
    y1 = Math.max(y1, y + pad);
  };
  // each path's data, and its stroke width (half of which reaches beyond the path), read from the same tag
  for (const m of svg.matchAll(/<path d="([^"]+)"([^>]*)>/g)) {
    const width = Number(/stroke-width="([\d.]+)"/.exec(m[2])?.[1]) || 0,
      pad = width * (mitred && m[2].includes('fill="none"') ? 2 : 0.5);
    for (const c of m[1].matchAll(/([MLACQ])([^MLACQZ]*)/g)) {
      const n = c[2]
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      if (c[1] === "A") grow(n[5], n[6], 2 * n[0] + pad);
      else for (let k = 0; k < n.length; k += 2) grow(n[k], n[k + 1], pad);
    }
  }
  for (const m of svg.matchAll(
    /<use href="#[^"]+" x="(-?[\d.]+)" y="(-?[\d.]+)"/g,
  ))
    grow(+m[1], +m[2], Infinity); // nested reuse: keep
  return [x0, y0, x1, y1];
}
const misses = (b, view) =>
  view &&
  (b[2] < view[0] || b[0] > view[2] || b[3] < view[1] || b[1] > view[3]);

/* ── drawing ── */
// the colour given to a slot whose pieces a drawing leaves out: a plate of an overprinting node holds one ink's pieces
// and the base's. The pieces are still visited, so every value resolves, and is counted, as in the other plates
export const LEFT_OUT = "none";
/** the element `write` gives, drawn in a colour, or nothing for a colour left out */
export const piece = (colour, write) => (colour === LEFT_OUT ? "" : write());
function colourOf(node, name, ctx) {
  const slot = resolve(node[name], ctx, name);
  if (slot == null || slot === false) return null;
  const hex = own(ctx.colours, slot);
  if (!hex)
    throw new Error(
      `"${slot}" is not a colour slot here; slots are ${Object.keys(ctx.colours).join(", ")}`,
    );
  return hex;
}

// the kinds of layout node, which a pattern's regions may hold: a generator's draw draws them with ctx.layout
const LAYOUT_TYPES = new Set([
  "split",
  "fill",
  "solid",
  "over",
  "edge",
  "cutout",
  "panels",
  "border",
  "anchor",
  "text",
  "box",
]);
/** whether a node is a layout node */
export const isLayoutNode = (node) =>
  !!node && typeof node === "object" && LAYOUT_TYPES.has(node.type);
/** count a node drawn against the limits, throwing when one is passed */
export function countNode(budget) {
  if (++budget.n > MAX_NODES)
    throw new Error(
      `this drawing would write more than ${MAX_NODES} pattern nodes; reduce recursion depth, nesting or counts`,
    );
  budget.all = (budget.all ?? 0) + 1;
  if (budget.all > MAX_VISITS)
    throw new Error(
      `this drawing would visit more than ${MAX_VISITS} pattern nodes; reduce recursion depth, nesting or counts`,
    );
}
/** count a built shape's parts, and those of the built shapes they name, as nodes drawn */
export function countParts(cmds, budget) {
  for (let i = 0; i < (cmds.parts ?? 0); i++) countNode(budget);
}
// The ids inside one painted pattern: `<paint id>-<name>`, where a name is a reused cell's number, that number and `c` for
// its clip, that number, `b` and a number for the clip of a block in it, or `k` and a number for any other clip, all in
// base 36. The same name can come from two of these (cell 20's clip and clip 12 are both `kc`), so every id is made here: a
// name already in the drawing gets a `_`, which no name holds, so it never takes a later one's place. The numbers don't
// depend on it, so a drawing whose names all differ holds them as they are
const makeId = (ids, name) => {
  let id = `${ids.prefix}-${name}`;
  while (ids.made.has(id)) id += "_";
  ids.made.add(id);
  ids.order.push(id);
  return id;
};
/** forget the ids made since there were `count`: the drawing that holds them is left out */
const dropIds = (ids, count) => {
  while (ids.order.length > count) ids.made.delete(ids.order.pop());
};
const freshId = ({ ids }) => makeId(ids, `k${(ids.n++).toString(36)}`);
const clipGroup = (id, d, body) =>
  `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${body}</g>`;
/** a drawing clipped to SVG path data; nothing when there is nothing to clip */
const clipTo = (d, body, ctx) => (body ? clipGroup(freshId(ctx), d, body) : "");

/* ── blocks: what subdivide leaves, clipped (unless its `clip` is false) only where something in one can leave it ──
   `ctx.block` is the block a node is drawn straight in, { cell, clip }, with `clip` set once something drawn there can leave
   it. It is null in a frame or an outline of its own. In one that can leave the block, `view` is cut down to the block
   (`cut`), so lattice cells that can't show in it are left out. */
// how much larger than a block its clip is on each side, in page pixels, and what is taken for rounding
const BLOCK_EDGE = 0.25,
  ROUNDING = 1e-6;
const blockClip = (cell) => grow(cell, BLOCK_EDGE);
// the nodes that draw within the region they are given; a shape and a line are measured (leavesBlock)
const KEEPS_IN = new Set([
  "ground",
  "layers",
  "subdivide",
  "ref",
  "strip",
  "shape",
  "line",
]);
/** what `write` draws, given its context, where it can leave the block: the block is clipped if that is anything */
function leaving(ctx, write) {
  const { block } = ctx;
  if (!block) return write(ctx);
  const view = meet(ctx.view, bounds(blockClip(block.cell)));
  const out = write({ ...ctx, block: null, view, cut: true });
  if (out) block.clip = true;
  return out;
}
/** whether a box, `pad` page pixels larger on every side, or one of the points (on the page) reaches past a block's clip */
const leavesBlock = (block, box, pad, points = []) =>
  pastCell(block.cell, box, pad, points) > BLOCK_EDGE + ROUNDING;
// In a lattice cell that later cells may copy, a block's clip is numbered in the cell, as `<0>`, which no SVG holds, so
// that alike cells are written alike; writeBlockIds puts the ids in where the cell is written
const clipBlock = (cell, body, ctx) => {
  const d = boxPath(blockClip(cell));
  return ctx.cellBlocks
    ? clipGroup(`<${ctx.cellBlocks.n++}>`, d, body)
    : clipTo(d, body, ctx);
};
const writeBlockIds = (body, ids, name) => {
  const made = new Map();
  return body.replace(/<(\d+)>/g, (_, n) => {
    if (!made.has(n)) made.set(n, makeId(ids, `${name}b${(+n).toString(36)}`));
    return made.get(n);
  });
};

function draw(node, cell, ctx) {
  // a lookup standing for a child: the entry it chooses by the item's params
  while (isLookup(node)) node = lookupChosen(node, ctx.params).node;
  if (!node || typeof node !== "object")
    throw new Error("a pattern node must be an object");
  // a layout node in a region is drawn by the layout that painted the pattern; it counts its own nodes
  if (LAYOUT_TYPES.has(node.type)) {
    if (!ctx.layout)
      throw new Error(
        `a layout node ("${node.type}") in a pattern's region is drawn only by a generator's draw`,
      );
    return leaving(ctx, (c) => ctx.layout(node, cell, c));
  }
  countNode(ctx.budget);
  if (node.when !== undefined && !resolve(node.when, ctx, "when")) return "";
  const whole = (c) =>
    KEEPS_IN.has(node.type)
      ? drawNode(node, cell, c)
      : leaving(c, (inner) => drawNode(node, cell, inner));
  if (node.opacity === undefined) return whole(ctx);
  const opacity = drawnOpacity(
    checkNumber(node.type, "opacity", resolve(node.opacity, ctx, "opacity")),
  );
  if (opacity > 0) return fade(whole(ctx), opacity);
  // at 0 the node is still drawn, so it is refused where it would be at 1, but no later cell is a <use> of one inside it,
  // and its block isn't clipped for it
  whole({
    ...ctx,
    reuse: ctx.reuse && { n: 0, seen: new Map() },
    block: ctx.block && { ...ctx.block },
  });
  return "";
}
/** a pattern node, drawn whole */
function drawNode(node, cell, ctx) {
  const v = (name, dflt) => resolve(node[name] ?? dflt, ctx, name);
  // a number option, checked once resolved: a value from a param can be anything
  const num = (name, dflt, min) =>
    checkNumber(node.type, name, v(name, dflt), min);
  switch (node.type) {
    case "ground": {
      const c = colourOf(node, "colour", ctx);
      // inside subdivide, blocks of one colour meet edge to edge: the same hairline as shapes closes the seam
      return c
        ? piece(
            c,
            () =>
              `<path d="${boxPath(cell)}" fill="${c}"${ctx.seams ? ` stroke="${c}" stroke-width=".5"` : ""}/>`,
          )
        : "";
    }
    // a layer's randomness is keyed by its position, or by its own `key` if it has one, so layers can be added without repainting others
    case "layers":
      return node.children
        .map((k, n) =>
          draw(
            k,
            cell,
            nested(ctx, `.${k && k.key !== undefined ? k.key : n}`),
          ),
        )
        .join("");
    case "shape":
    case "line": {
      // a shape with a child is filled by it, and needs no colour
      const filled = node.type === "shape" && node.child !== undefined;
      const c = colourOf(node, "colour", ctx);
      if (!c && !filled) return "";
      const [c0, c1] = centreOf(cell),
        at = node.at;
      const cx = at ? atOf(node, at, 0, ctx) * cell.w : c0,
        cy = at ? atOf(node, at, 1, ctx) * cell.h : c1;
      const size = num("size", DEFAULTS[node.type].size),
        mir = v("mirror"),
        rot = rotate(num("rotate", DEFAULTS[node.type].rotate));
      let sx = size * short(cell),
        sy = sx;
      if (node.stretch ?? DEFAULTS.shape.stretch) {
        sx = size * cell.w;
        sy = size * cell.h;
      }
      // a box in the units of the shape or line as it is drawn, sized, turned and mirrored: a cell
      const sized = ([x0, y0, x1, y1]) => {
        const kx = mir === "x" ? -sx : sx,
          ky = mir === "y" ? -sy : sy,
          xs = [x0 * kx, x1 * kx],
          ys = [y0 * ky, y1 * ky],
          x = Math.min(...xs),
          y = Math.min(...ys);
        return {
          w: Math.max(...xs) - x,
          h: Math.max(...ys) - y,
          m: mul(cell.m, mul(translate(cx, cy), mul(rot, translate(x, y)))),
        };
      };
      // drawn as one that leaves its block, if it is in one and `leaves`
      const measured = (leaves, write) =>
        ctx.block && leaves()
          ? leaving(ctx, write)
          : write({ ...ctx, block: null });
      if (node.type === "line") {
        const m = mul(
          cell.m,
          mul(
            translate(cx, cy),
            mul(rot, scale(mir === "x" ? -sx : sx, mir === "y" ? -sx : sx)),
          ),
        );
        // never thinner than a pixel, so a fine line pattern in a small region still shows
        // dash: [on, off, …] in the same units as width; dashOffset shifts the pattern along the line
        const dash = v("dash", DEFAULTS.line.dash);
        if (
          dash != null &&
          dash !== false &&
          dash !== 0 &&
          !(Array.isArray(dash) && dash.every((d) => isNum(d) && d >= 0))
        )
          throw new Error(
            `line's dash must be a list of numbers of 0 or more, or null, false or 0 for none, not ${JSON.stringify(dash)}`,
          );
        const dashes = dash?.length
          ? ` stroke-dasharray="${dash.map((d) => round(d * scaleOf(m))).join(" ")}"${(node.dashOffset ?? DEFAULTS.line.dashOffset) ? ` stroke-dashoffset="${round(num("dashOffset") * scaleOf(m))}"` : ""}`
          : "";
        const width = Math.max(
          1,
          num("width", DEFAULTS.line.width) * scaleOf(m),
        );
        // twice the width round the points holds the line's caps and joins
        return measured(
          () =>
            leavesBlock(ctx.block, sized(pointsBox(node.points)), 2 * width),
          () =>
            piece(
              c,
              () =>
                `<path d="${lineData(node.points, m)}" fill="none" stroke="${c}" stroke-width="${round(width)}" stroke-linecap="${CAPS.has(node.cap) ? node.cap : DEFAULTS.line.cap}" stroke-linejoin="miter"${dashes}/>`,
            ),
        );
      }
      const kind = v("kind"),
        cmds = shapeCommands(kind, ctx.shapes);
      countParts(cmds, ctx.budget);
      if (!cmds.length) return ""; // a built shape whose area is empty draws nothing
      if (isRigid(kind, cmds)) sx = sy = Math.min(sx, sy); // circles stay round and stars stay regular, even when stretched
      const m = mul(
        cell.m,
        mul(
          translate(cx, cy),
          mul(rot, scale(mir === "x" ? -sx : sx, mir === "y" ? -sy : sy)),
        ),
      );
      const sw =
        node.strokeWidth === undefined ? undefined : num("strokeWidth");
      // Whether it leaves its block: a filled shape and a child's clip reach a quarter pixel past the outline, as the
      // block's clip does past the block; a stroke half its width, and farther at its corners
      const leaves = (stroked, solid) => {
        const box = sized(outlineBox(cmds)),
          half = (sw * short(cell) * scaleOf(cell.m)) / 2;
        return (
          (solid && pastCell(ctx.block.cell, box) > ROUNDING) ||
          (stroked &&
            leavesBlock(ctx.block, box, half, mitreTips(cmds, m, half)))
        );
      };
      if (filled) {
        // the child's frame: the outline's bounding box at its drawn size, turned, mirrored and stretched with the shape
        const [x0, y0, x1, y1] = outlineBox(cmds),
          fw = (x1 - x0) * sx,
          fh = (y1 - y0) * sy;
        if (!(fw > 0 && fh > 0)) return "";
        const frame = {
          w: fw,
          h: fh,
          m: mul(
            cell.m,
            mul(
              translate(cx, cy),
              mul(
                rot,
                mul(
                  scale(mir === "x" ? -1 : 1, mir === "y" ? -1 : 1),
                  translate(x0 * sx, y0 * sy),
                ),
              ),
            ),
          ),
        };
        // the clip: the outline grown by a quarter pixel on each side of its box, so neighbouring shapes meet without a
        // seam; each axis is scaled by its own factor
        const kx = 1 + 0.5 / (fw * scaleOf(cell.m)),
          ky = 1 + 0.5 / (fh * scaleOf(cell.m)),
          mx = (x0 + x1) / 2,
          my = (y0 + y1) / 2;
        const grown = mul(
          m,
          mul(translate(mx, my), mul(scale(kx, ky), translate(-mx, -my))),
        );
        // the edge, over the child, in stroke, else colour
        const ec =
          node.stroke !== undefined ? colourOf(node, "stroke", ctx) : c;
        const edged = sw > 0 && ec;
        return measured(
          () => leaves(edged, true),
          (inner) => {
            const out = clipTo(
              pathData(cmds, grown),
              draw(node.child, frame, nested(inner, "^")),
              ctx,
            );
            return edged
              ? out +
                  piece(
                    ec,
                    () =>
                      `<path d="${pathData(cmds, m)}" fill="none" stroke="${ec}" stroke-width="${round(sw * short(cell) * scaleOf(cell.m))}" stroke-linejoin="miter"/>`,
                  )
              : out;
          },
        );
      }
      if (sw !== undefined && sw <= 0) return ""; // an outline with no width draws nothing
      const sc =
        sw && node.stroke !== undefined ? colourOf(node, "stroke", ctx) : c;
      return measured(
        () => leaves(sw && sc, !sw),
        () =>
          piece(sw ? sc : c, () =>
            sw
              ? `<path d="${pathData(cmds, m)}" fill="none" stroke="${sc}" stroke-width="${round(sw * short(cell) * scaleOf(cell.m))}" stroke-linejoin="miter"/>`
              : // a hairline of the fill colour closes the antialiasing seams where shapes in neighbouring cells meet
                `<path d="${pathData(cmds, m)}" fill="${c}" stroke="${c}" stroke-width=".5"/>`,
          ),
      );
    }
    case "repeat": {
      let lattice =
          resolve(node.lattice, ctx, "lattice") || DEFAULTS.repeat.lattice,
        symmetry = node.symmetry ?? DEFAULTS.repeat.symmetry;
      if (node.group) {
        if (!WALLPAPER[node.group])
          throw new Error(
            `"${node.group}" is not a wallpaper group here; use one of ${Object.keys(WALLPAPER).join(", ")}`,
          );
        [lattice, symmetry] = WALLPAPER[node.group];
      }
      const { N, mirror } = parseSymmetry(resolve(symmetry, ctx, "symmetry"));
      const drawCell = (c, kc, idx) => {
        if (N === 1 && !mirror) return draw(node.child, c, kc);
        const [cx, cy] = centreOf(c);
        let out = "";
        for (let r = 0; r < N; r++)
          for (const flip of mirror ? [1, -1] : [1]) {
            const m = mul(
              c.m,
              mul(
                translate(cx, cy),
                mul(
                  rotate((360 / N) * r),
                  mul(scale(1, flip), translate(-cx, -cy)),
                ),
              ),
            );
            out += draw(
              node.child,
              { ...c, m },
              { ...kc, idx: { ...idx, k: r } },
            ); // copies share the cell's randomness, so a symmetric cell stays symmetric
          }
        return out;
      };
      // The outermost repeat writes each distinct cell once: a cell is drawn at the origin, the first copy of a drawing gets an id,
      // and later identical cells become a <use> offset from it. Inner repeats draw in place.
      const clip = node.clip ?? DEFAULTS.repeat.clip;
      const reuse = ctx.reuse,
        inner = { ...ctx, reuse: null, inLattice: true };
      let s = "";
      const reach = 1 + (node.bleed ?? DEFAULTS.repeat.bleed);
      // SPIKE: the outermost lattice, moving. Every cell is drawn at the origin, as for reuse, and kept with its place
      const M = motion.MOTION.on;
      if (M && !ctx.inLattice && !ctx.still && !ctx.moving) {
        const n0 = ctx.budget.n,
          made0 = ctx.ids.order.length;
        const pass = (still, open = false) => {
          ctx.budget.n = n0;
          dropIds(ctx.ids, made0);
          const mreuse = { n: 0, seen: new Map() };
          const recs = [];
          for (const { cell: c, idx } of latticeCells(
            node,
            lattice,
            cell,
            ctx,
          )) {
            if (!near(c, ctx.view, reach)) continue;
            // `open`: the lattice is one plain cell, so what it holds moves as if the lattice weren't there
            const kc = open
              ? child({ ...ctx, reuse: null }, "g", idx)
              : { ...child(inner, "g", idx), still, moving: true };
            const before = ctx.budget.n,
              made = ctx.ids.order.length,
              said = M.report.length;
            const [e, f] = [round(c.m[4]), round(c.m[5])],
              local = { ...c, m: [c.m[0], c.m[1], c.m[2], c.m[3], 0, 0] };
            const body = drawCell(
              local,
              { ...kc, view: shift(kc.view, -e, -f), cellBlocks: { n: 0 } },
              idx,
            );
            if (
              !body ||
              misses(drawnBounds(body, ctx.cut), shift(ctx.view, -e, -f))
            ) {
              M.report.length = said;
              ctx.budget.n = before;
              dropIds(ctx.ids, made);
              // a cell that draws nothing is still a cell: the lattice repeats only if the cell a repeat away is empty too
              if (!body) recs.push({ i: idx.i, j: idx.j ?? 0, e, f, sig: "" });
              continue;
            }
            const boxed = (out, cid) =>
              clip
                ? `<clipPath id="${cid}"><path d="${boxPath(grow(local, 0.25))}"/></clipPath><g clip-path="url(#${cid})">${out}</g>`
                : out;
            let ref = mreuse.seen.get(body),
              out;
            if (ref) {
              ctx.budget.n = before;
              dropIds(ctx.ids, made);
              out = `<use href="#${ref.id}" x="${round(e - ref.e)}" y="${round(f - ref.f)}"/>`;
            } else {
              const name = (mreuse.n++).toString(36),
                id = makeId(ctx.ids, name);
              ref = { id, e, f };
              mreuse.seen.set(body, ref);
              out = `<g id="${id}" transform="translate(${e} ${f})">${boxed(writeBlockIds(body, ctx.ids, name), clip && makeId(ctx.ids, `${name}c`))}</g>`;
            }
            const [mx, my] = centreOf(c);
            recs.push({
              i: idx.i,
              j: idx.j ?? 0,
              e,
              f,
              sig: motion.sigOf(body),
              ref,
              out,
              size: Math.hypot(c.w, c.h) * scaleOf(c.m),
              centre: [
                c.m[0] * mx + c.m[2] * my + c.m[4],
                c.m[1] * mx + c.m[3] * my + c.m[5],
              ],
              squarish: Math.abs(c.w - c.h) < 0.02 * c.w,
            });
          }
          return recs;
        };
        const env = {
          seed: ctx.seed,
          key: ctx.key,
          view: ctx.view,
          reach,
          kind: lattice,
          N,
        };
        const still = pass(true);
        if (still.length === 1 && N === 1)
          return pass(false, true)
            .map((r) => r.out)
            .join("");
        const rolled = motion.roll(M, still, env);
        if (rolled !== null) return rolled;
        // no roll: what is in the cells moves, if anything in them can; else the cells themselves do
        const mark = M.report.length,
          rules = M.rules.size,
          moving = M.moving;
        const lively = pass(false);
        // more than a couple of hundred things moving at once is too much for a phone, and for the eye
        if (M.moving - moving > 200) {
          M.report.length = mark;
          M.moving = moving;
          motion.forget(M, rules);
        } else if (M.report.length > mark) {
          const kinds = new Set(
            M.report.splice(mark).map((r) => `${r.node}: ${r.motion}`),
          );
          M.report.push({ node: "repeat", motion: "within", kinds: [...kinds] });
          return lively.map((r) => r.out).join("");
        }
        return motion.cells(M, pass(true), env);
      }
      for (const { cell: c, idx } of latticeCells(node, lattice, cell, ctx)) {
        if (!near(c, ctx.view, reach)) continue; // a cell too far outside the region to show; nested lattices and recursion stop there
        const kc = child(inner, "g", idx);
        // the nodes of a drawing that is left out, or written as a <use>, are not counted against MAX_NODES, and its ids
        // are free
        const before = ctx.budget.n,
          made = ctx.ids.order.length,
          uncount = () => {
            ctx.budget.n = before;
            dropIds(ctx.ids, made);
          };
        // clip: true keeps each cell's drawing inside its own box (used when a strip tiles a pattern that doesn't repeat)
        // the clip box is a quarter pixel larger all round, so neighbouring cells overlap and leave no antialiased seam
        const clipped = (out, box, cid) =>
          clip
            ? `<clipPath id="${cid}"><path d="${boxPath(grow(box, 0.25))}"/></clipPath><g clip-path="url(#${cid})">${out}</g>`
            : out;
        const fresh = () => freshId(ctx);
        if (!reuse) {
          const out = drawCell(c, kc, idx);
          if (!ctx.inLattice && misses(drawnBounds(out, ctx.cut), ctx.view)) {
            uncount();
            continue;
          } // drawn, but wholly outside the region
          s += clipped(out, c, clip && fresh());
          continue;
        }
        const [e, f] = [round(c.m[4]), round(c.m[5])],
          local = { ...c, m: [c.m[0], c.m[1], c.m[2], c.m[3], 0, 0] };
        const body = drawCell(
          local,
          { ...kc, view: shift(kc.view, -e, -f), cellBlocks: { n: 0 } },
          idx,
        );
        if (misses(drawnBounds(body, ctx.cut), shift(ctx.view, -e, -f))) {
          uncount();
          continue;
        } // drawn, but wholly outside the region
        if (body.length < 64) {
          uncount();
          s += clipped(drawCell(c, kc, idx), c, clip && fresh());
          continue;
        } // shorter than a <use> would save
        const seen = reuse.seen.get(body);
        if (seen) {
          uncount();
          s += `<use href="#${seen.id}" x="${round(e - seen.e)}" y="${round(f - seen.f)}"/>`;
          continue;
        }
        const name = (reuse.n++).toString(36),
          id = makeId(ctx.ids, name);
        reuse.seen.set(body, { id, e, f });
        s += `<g id="${id}" transform="translate(${e} ${f})">${clipped(writeBlockIds(body, ctx.ids, name), local, clip && makeId(ctx.ids, `${name}c`))}</g>`;
      }
      return s;
    }
    case "concentric": {
      const [c0, c1] = centreOf(cell),
        at = node.at;
      const cx = at ? atOf(node, at, 0, ctx) * cell.w : c0,
        cy = at ? atOf(node, at, 1, ctx) * cell.h : c1;
      if (node.from === undefined)
        throw new Error('concentric needs "from": a radius, or "cover"');
      let r =
        node.from === "cover"
          ? Math.max(
              Math.hypot(cx, cy),
              Math.hypot(cell.w - cx, cy),
              Math.hypot(cx, cell.h - cy),
              Math.hypot(cell.w - cx, cell.h - cy),
            )
          : num("from") * short(cell);
      const count = num("count", DEFAULTS.concentric.count),
        floor = short(cell) * 0.02;
      if (node.ratio === undefined && node.step === undefined)
        throw new Error("concentric needs a step or a ratio");
      let s = "";
      // SPIKE: rings, moving
      const M = motion.MOTION.on;
      if (M && !ctx.still) {
        const list = [];
        let rr = r;
        for (let k = 0; rr > floor && k < count; k++) {
          list.push(rr);
          const kc = child(ctx, "c", { i: k, k });
          const next =
            node.ratio !== undefined
              ? rr * resolve(node.ratio, kc, "ratio")
              : rr - resolve(node.step, kc, "step") * short(cell);
          if (!(next < rr))
            throw new Error("concentric copies must get smaller");
          rr = next;
        }
        const ringAt = (k, radius, c = ctx) =>
          draw(
            node.child,
            sub(cell, cx - radius, cy - radius, 2 * radius, 2 * radius),
            child({ ...c, moving: true, still: true }, "c", { i: k, k }),
          );
        const sigs = new Map();
        const sig = (k) => {
          if (!sigs.has(k)) {
            const before = ctx.budget.n,
              made = ctx.ids.order.length;
            const std = { w: 1000, h: 1000, m: IDENTITY };
            sigs.set(
              k,
              motion.sigOf(
                draw(
                  node.child,
                  std,
                  child(
                    {
                      ...ctx,
                      still: true,
                      block: null,
                      reuse: null,
                      view: bounds(std),
                    },
                    "c",
                    { i: k, k },
                  ),
                ),
              ),
            );
            ctx.budget.n = before;
            dropIds(ctx.ids, made);
          }
          return sigs.get(k);
        };
        return motion.rings(
          M,
          list.map((radius, k) => ({ r: radius, draw: (x) => ringAt(k, x) })),
          {
            sig,
            origin: [
              cell.m[0] * cx + cell.m[2] * cy + cell.m[4],
              cell.m[1] * cx + cell.m[3] * cy + cell.m[5],
            ],
            covers: node.from === "cover",
            extra: (k, radius) => (radius > 0 ? ringAt(k, radius) : ""),
          },
        );
      }
      for (let k = 0; r > floor && k < count; k++) {
        const kc = child(ctx, "c", { i: k, k });
        s += draw(node.child, sub(cell, cx - r, cy - r, 2 * r, 2 * r), kc);
        const next =
          node.ratio !== undefined
            ? r *
              checkNumber(
                "concentric",
                "ratio",
                resolve(node.ratio, kc, "ratio"),
              )
            : r -
              checkNumber(
                "concentric",
                "step",
                resolve(node.step, kc, "step"),
              ) *
                short(cell);
        if (!(next < r)) throw new Error("concentric copies must get smaller");
        r = next;
      }
      return s;
    }
    case "rays": {
      const at = node.at || DEFAULTS.rays.at,
        cx = atOf(node, at, 0, ctx) * cell.w,
        cy = atOf(node, at, 1, ctx) * cell.h;
      const n = v("count"),
        R = Math.hypot(cell.w, cell.h) * 2,
        a0 = num("from", DEFAULTS.rays.from);
      if (!(n >= 1 && n <= MAX_RAYS))
        throw new Error(`rays needs a count from 1 to ${MAX_RAYS}`);
      // SPIKE: a fan, moving
      const M = motion.MOTION.on;
      if (M && !ctx.still && !ctx.fan) {
        const body = drawNode(node, cell, {
          ...ctx,
          fan: node,
          moving: true,
          still: true,
        });
        const before = ctx.budget.n,
          made = ctx.ids.order.length;
        const sigs = [];
        for (let k = 0; k < n; k++) {
          const kc = child(ctx, "y", { i: k, k });
          if (node.child === undefined)
            sigs.push(String(colourOf(node, "colour", kc)));
          else {
            const std = { w: 1000, h: (2000 * Math.tan(Math.PI / n)) || 1, m: IDENTITY };
            sigs.push(
              motion.sigOf(
                draw(node.child, std, {
                  ...kc,
                  still: true,
                  block: null,
                  reuse: null,
                  view: bounds(std),
                }),
              ),
            );
          }
        }
        ctx.budget.n = before;
        dropIds(ctx.ids, made);
        return motion.rays(M, body, {
          sigs,
          origin: [
            cell.m[0] * cx + cell.m[2] * cy + cell.m[4],
            cell.m[1] * cx + cell.m[3] * cy + cell.m[5],
          ],
          seed: ctx.seed,
          key: ctx.key,
        });
      }
      if (node.child !== undefined) {
        // each wedge's frame is turned along its ray: x from the point along the middle of the wedge, as far as the
        // region's farthest corner, y across it, as wide as the wedge is there. A wedge of 180° or more holds nothing
        const theta = 360 / n;
        if (theta >= 180) return "";
        const L = Math.max(
            Math.hypot(cx, cy),
            Math.hypot(cell.w - cx, cy),
            Math.hypot(cx, cell.h - cy),
            Math.hypot(cell.w - cx, cell.h - cy),
          ),
          half = (theta * Math.PI) / 360,
          W = 2 * L * Math.tan(half),
          back = 0.25 / scaleOf(cell.m) / Math.sin(half);
        if (!(L > 0)) return "";
        let s = "";
        for (let k = 0; k < n; k++) {
          const mid = a0 + theta * (k + 0.5),
            a = ((a0 + theta * k) * Math.PI) / 180,
            b = ((a0 + theta * (k + 1)) * Math.PI) / 180,
            u = (mid * Math.PI) / 180;
          const frame = {
            w: L,
            h: W,
            m: mul(
              cell.m,
              mul(translate(cx, cy), mul(rotate(mid), translate(0, -W / 2))),
            ),
          };
          // the clip: the wedge grown by a quarter pixel, its point moved back along the middle so its sides move out
          const px = cx - back * Math.cos(u),
            py = cy - back * Math.sin(u);
          s += clipTo(
            pathData(
              polygonPath(
                [px, py],
                [px + R * Math.cos(a), py + R * Math.sin(a)],
                [px + R * Math.cos(b), py + R * Math.sin(b)],
              ),
              cell.m,
            ),
            draw(node.child, frame, child(ctx, "y", { i: k, k })),
            ctx,
          );
        }
        return s;
      }
      let s = "";
      for (let k = 0; k < n; k++) {
        const c = colourOf(node, "colour", child(ctx, "y", { i: k, k }));
        if (!c) continue;
        const a = ((a0 + (360 / n) * k) * Math.PI) / 180,
          b = ((a0 + (360 / n) * (k + 1)) * Math.PI) / 180;
        s += piece(
          c,
          () =>
            `<path d="${pathData(polygonPath([cx, cy], [cx + R * Math.cos(a), cy + R * Math.sin(a)], [cx + R * Math.cos(b), cy + R * Math.sin(b)]), cell.m)}" fill="${c}"/>`,
        );
      }
      return s;
    }
    case "turn": {
      const D = Math.hypot(cell.w, cell.h);
      const m = mul(
        cell.m,
        mul(
          translate(cell.w / 2, cell.h / 2),
          mul(rotate(num("angle")), translate(-D / 2, -D / 2)),
        ),
      );
      return draw(node.child, { w: D, h: D, m }, nested(ctx, "~"));
    }
    case "skew": {
      const t = Math.tan((num("angle") * Math.PI) / 180);
      const base =
        cell.w >= cell.h
          ? cell
          : { w: cell.h, h: cell.w, m: mul(cell.m, [0, 1, 1, 0, 0, 0]) };
      const m = mul(
        base.m,
        mul(translate(t > 0 ? -base.h * t : 0, 0), shear(t)),
      );
      return draw(
        node.child,
        { w: base.w + base.h * Math.abs(t), h: base.h, m },
        nested(ctx, "/"),
      );
    }
    case "subdivide": {
      if (
        !(
          Number.isInteger(node.depth) &&
          node.depth >= 1 &&
          node.depth <= MAX_DEPTH
        )
      )
        throw new Error(`subdivide needs a depth from 1 to ${MAX_DEPTH}`);
      const clips = node.clip ?? DEFAULTS.subdivide.clip;
      const rule = node.rule || DEFAULTS.subdivide.rule,
        lw = rule ? rule * short(cell) : 0,
        ink = lw
          ? own(ctx.colours, node.ruleColour || DEFAULTS.subdivide.ruleColour)
          : "";
      if (lw && !ink)
        throw new Error(
          `"${node.ruleColour || DEFAULTS.subdivide.ruleColour}" is not a colour slot here`,
        );
      // a block divided further is clipped where something it is divided into reaches past it: a line along a cut, or a
      // block of a `ratio` outside 0 to 1
      const inBlock = (part, body) => {
        const { block } = ctx;
        if (block && body && leavesBlock(block, part, 0)) block.clip = true;
        return body;
      };
      const bar = (c, x, y, w, h) =>
        lw
          ? inBlock(
              sub(c, x, y, w, h),
              piece(
                ink,
                () =>
                  `<path d="${pathData(polygonPath([x, y], [x + w, y], [x + w, y + h], [x, y + h]), c.m)}" fill="${ink}"/>`,
              ),
            )
          : "";
      let leaf = 0;
      // `grid` ([columns, rows]): the cells of the fill's grid the block spans, while it spans more than one. The grid lies
      // over the whole region, and only a subdivide that divides that region gets its cell; every other frame has none
      const go = (c, d, path, grid = null) => {
        const cc = {
          ...ctx,
          key: ctx.key + path,
          idx: { d },
          seams: true,
          nest: nestedTo((ctx.nest || 0) + d),
        };
        const tiny = short(c) * scaleOf(c.m) < ctx.minCell * 2;
        // each block is numbered `i` in drawing order, so `cycle` gives neighbouring blocks different values
        if (
          d >= node.depth ||
          tiny ||
          (d >= (node.min ?? DEFAULTS.subdivide.min) &&
            resolve(node.stop ?? DEFAULTS.subdivide.stop, cc, "stop"))
        ) {
          // with `clip: false`, what the child draws can leave the block this node is in, if any, so that one stays its block
          const block = clips ? { cell: c, clip: false } : ctx.block;
          const out = draw(node.child, c, {
            ...cc,
            idx: { d, i: leaf++ },
            block,
          });
          return inBlock(c, clips && block.clip ? clipBlock(c, out, ctx) : out);
        }
        const r = checkNumber(
          "subdivide",
          "ratio",
          resolve(node.ratio ?? DEFAULTS.subdivide.ratio, cc, "ratio"),
        );
        const { wide, at, a, b } = grid
          ? gridCut(c, grid, r)
          : { wide: c.w >= c.h, at: r };
        return wide
          ? go(sub(c, 0, 0, c.w * at, c.h), d + 1, `${path}a`, a) +
              go(
                sub(c, c.w * at, 0, c.w * (1 - at), c.h),
                d + 1,
                `${path}b`,
                b,
              ) +
              bar(c, c.w * at - lw / 2, 0, lw, c.h)
          : go(sub(c, 0, 0, c.w, c.h * at), d + 1, `${path}a`, a) +
              go(
                sub(c, 0, c.h * at, c.w, c.h * (1 - at)),
                d + 1,
                `${path}b`,
                b,
              ) +
              bar(c, 0, c.h * at - lw / 2, c.w, lw);
      };
      const { grid, ...whole } = cell;
      return go(whole, 0, "|", grid && spanning(grid));
    }
    case "strip":
      return draw(node.child, cell, { ...ctx, strip: true });
    case "ref": {
      // the name can be a value, resolved in each region
      const name = v("name");
      const target = own(ctx.patterns, name);
      if (!target) throw new Error(`${JSON.stringify(name)} is not a pattern`);
      // the depth counter counts every enclosing ref; the level, the refs around this one that drew the same pattern
      const depth = (ctx.depth || 0) + 1;
      const level = (ctx.refs?.get(name) || 0) + 1;
      if (
        !(
          Number.isInteger(node.depth) &&
          node.depth >= 1 &&
          node.depth <= MAX_DEPTH
        )
      )
        throw new Error(`ref("${name}") needs a depth from 1 to ${MAX_DEPTH}`);
      // the size floor applies only to a ref that recurses, one any of whose names can reach a ref that gives it again:
      // other refs draw at any size
      if (
        level > node.depth ||
        (refNames(node.name).some((r) => recurses(ctx.patterns, r)) &&
          short(cell) * scaleOf(cell.m) < ctx.minCell * 2)
      )
        return node.else ? draw(node.else, cell, ctx) : "";
      return draw(target, cell, {
        ...nested(ctx, "@"),
        depth,
        refs: new Map(ctx.refs).set(name, level),
        nest: nestedTo((ctx.nest || 0) + 1),
      });
    }
  }
  throw new Error(`"${node.type}" is not a kind of pattern node`);
}

/**
 * The names a ref's name can give: a name, or the names of a value whose results are written in the look (lookup,
 * byVariant, byChoice, byContrast, cycle, cycleBy, pick, once, shared). With `params`, a lookup outside per-cell values gives only the entry it chooses. `bad` is
 * called with anything else found in their place
 */
export function refNames(v, opts = {}, cell = false) {
  if (typeof v === "string" && v) return [v];
  const each = (list, inner) => list.flatMap((x) => refNames(x, opts, inner));
  if (v && typeof v === "object" && !Array.isArray(v))
    switch (v.value) {
      case "byVariant":
      case "byChoice":
      case "byContrast":
        return each(tableEntries(v), cell);
      case "lookup": {
        if (opts.params != null && !cell) {
          const e = lookupEntry(v, opts.params);
          return e.node === undefined ? [] : refNames(e.node, opts, cell);
        }
        return each(tableEntries(v), cell);
      }
      case "cycle":
      case "pick":
        return each(Array.isArray(v.values) ? v.values : [], true);
      case "once":
        return refNames(v.of, opts, cell);
      case "shared":
        return refNames(v.of, opts, true);
    }
  opts.bad?.(v);
  return [];
}
/**
 * The patterns a layout node places directly, in place of slots: each as [the name, or the value that gives it, its place
 * in the node]
 */
export function placedIn(node) {
  const named = (x, at) =>
    x?.pattern === undefined ? [] : [[x.pattern, `${at}pattern`]];
  if (node.type === "fill" || node.type === "border") return named(node, "");
  if (node.type === "panels" && Array.isArray(node.slots))
    return node.slots.flatMap((s, i) => named(s, `slots[${i}].`));
  return [];
}
/**
 * Whether a pattern can cut along a fill's grid: a subdivide that divides the whole region, as the pattern itself, in its
 * layers, through a ref (`library`: the patterns by name) or chosen by a table among them: any entry, or with `params`
 * the one they choose from a lookup
 */
export function usesGrid(node, library, params = null, seen = new Set()) {
  const uses = (x) => usesGrid(x, library, params, seen);
  if (isTable(node))
    return params === null || !isLookup(node)
      ? tableEntries(node).some(uses)
      : uses(lookupEntry(node, params).node);
  if (node?.type === "subdivide") return true;
  if (node?.type === "layers") return node.children.some(uses);
  if (node?.type !== "ref") return false;
  return (
    uses(node.else) ||
    refNames(node.name, { params }).some((name) => {
      if (seen.has(name)) return false;
      seen.add(name);
      return uses(own(library, name));
    })
  );
}
/** the pattern a design's name for it names: "tiles(triangle)" is the open pattern "tiles" with a motif */
export const baseName = (name) => name.split("(")[0];
// the names of the patterns a node refers to
function refsIn(node, out = new Set()) {
  if (Array.isArray(node))
    node.forEach((k) => {
      refsIn(k, out);
    });
  else if (node && typeof node === "object") {
    if (node.type === "ref") for (const r of refNames(node.name)) out.add(r);
    Object.values(node).forEach((k) => {
      refsIn(k, out);
    });
  }
  return out;
}
// whether the named pattern can reach a ref to itself, remembered per set of patterns
const RECURSES = new WeakMap();
function recurses(patterns, name) {
  let known = RECURSES.get(patterns);
  if (!known) {
    known = new Map();
    RECURSES.set(patterns, known);
  }
  if (!known.has(name)) {
    const seen = new Set(),
      todo = [name];
    let found = false;
    while (todo.length && !found)
      for (const r of refsIn(own(patterns, todo.pop()))) {
        if (r === name) {
          found = true;
          break;
        }
        if (!seen.has(r)) {
          seen.add(r);
          todo.push(r);
        }
      }
    known.set(name, found);
  }
  return known.get(name);
}

/** the cells a lattice lays over a w×h region, as page-space boxes with their index (for tests and tools) */
export function cellsOf(opts, w, h) {
  const ctx = { params: {}, seed: "", key: "", pkey: "", idx: {} };
  return [
    ...latticeCells(
      opts,
      opts.lattice || DEFAULTS.repeat.lattice,
      { w, h, m: IDENTITY },
      ctx,
    ),
  ];
}

/** does a pattern repeat along its region by itself? If not, a long strip tiles it in square cells. */
export function flows(node) {
  if (!node || typeof node !== "object") return false;
  if (["repeat", "skew", "turn", "subdivide", "ref"].includes(node.type))
    return true;
  if (node.type === "layers") return node.children.some(flows);
  return false;
}
/**
 * The pattern as it should be drawn in a w×h region. In a region more than 3:1, a pattern that doesn't repeat by itself is tiled
 * in square cells. In a strip (more than 5:1), one that does is drawn with one lattice cell across the strip's thickness.
 * `gridded`: the pattern cuts along a grid over the region, so it is drawn over the whole region, never tiled.
 */
export const fit = (pattern, w, h, gridded = false) => {
  const aspect = Math.max(w, h) / Math.min(w, h);
  if (!gridded && !flows(pattern)) {
    if (!(aspect > 3)) return pattern;
    const { opacity, ...tile } = pattern;
    const tiled = row({ size: 1, clip: true }, tile); // each tile clipped to its square
    return opacity === undefined ? tiled : { ...tiled, opacity }; // the tiles overlap, so they are faded as one
  }
  return aspect > 5 ? { type: "strip", child: pattern } : pattern;
};

/**
 * Draw a pattern into a cell, clipped to it (or to `clip`, SVG path data in page space). The cell's `grid`, [columns, rows],
 * is a fill's grid over it.
 * opts: `{ colours: colour slot → hex, seed, id, params, patterns, shapes, minCell, clip, budget, layout, nest, depth }`; `layout(node,
 * cell, ctx)` draws a layout node in a region, `nest` is the nesting of subdivide and ref the drawing starts at, and
 * `depth` the refs around it
 */
export function paint(pattern, cell, opts) {
  const {
    colours,
    seed,
    id,
    params = {},
    patterns = {},
    shapes = {},
    minCell = 1,
    clip,
  } = opts;
  if (!id) throw new Error("paint needs an id for its clip path");
  if (!(cell.w > 0 && cell.h > 0)) return ""; // a region with no area draws nothing
  const ctx = {
    colours,
    params,
    patterns,
    shapes,
    minCell,
    seed: String(seed),
    key: "",
    pkey: "",
    idx: {},
    depth: 0,
    budget: opts.budget || { n: 0 },
    reuse: opts.reuse === false ? null : { n: 0, seen: new Map() },
    ids: { prefix: id, n: 0, made: new Set(), order: [] },
    // the layout node drawn in a region, given by a generator's draw; and the nesting a slot's pattern starts at
    layout: opts.layout,
  };
  if (opts.nest) ctx.nest = opts.nest;
  if (opts.depth) ctx.depth = opts.depth;
  if (opts.refs) ctx.refs = opts.refs;
  ctx.view = bounds({ m: IDENTITY, ...cell });
  const body = draw(pattern, { m: IDENTITY, ...cell }, ctx);
  return `<clipPath id="${id}"><path d="${clip || boxPath({ m: IDENTITY, ...cell })}"/></clipPath><g clip-path="url(#${id})">${body}</g>`;
}
