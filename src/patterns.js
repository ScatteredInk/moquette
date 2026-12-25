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
  apply,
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
import { bendDrawing, drawingParts, elementsOf, pathCommands } from "./bend.js";
import { darknessOver } from "./darkness.js";
import { imagesRead } from "./images-read.js";
import { thickened, weighed } from "./thicken.js";
import { allowance, widthGiven } from "./compact.js";
import { backwardPlaces, foldedSquares, SQUARES } from "./folds.js";
import { drawHoles } from "./holes.js";
import { shortest } from "./moved-path.js";
import {
  frameOf,
  movePoint,
  movesOf,
  moveThrough,
  reachedAfter,
} from "./moves.js";
import { inset, outlineOf } from "./outlines.js";
import {
  discCovers,
  outward,
  passedOn,
  reachesInto,
  reachOf,
  ringsPast,
  wedgePast,
} from "./edges.js";
import { isWrap, perturbationOf } from "./perturbations.js";
import {
  carried,
  cellsRepeat,
  EDGE,
  landsIn,
  nearestMultiple,
  roundRows,
  rowRound,
  rowsRound,
  scaleAt,
  sizeOfStep,
  stepOf,
  stripFor,
} from "./wrap.js";
import { DEFAULTS } from "./defaults.js";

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

/**
 * bend what the child draws by a perturbation of moquette's library, or of the look, given by its name, with the settings
 * that differ from its defaults; nested, the inner is made first. At a strength of 0 the child is drawn as it is without the
 * node. In a layout, the child is a fill, another perturb, or a table of them
 * @param {string} name
 * @param {import('./types.js').PerturbationSettings} settings
 * @param {import('./types.js').RegionChild} child
 * @returns {import('./types.js').PatternNode}
 */
export function perturb(name, settings, child) {
  return { type: "perturb", name, settings, child };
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
// the most work one drawing may do in bending, across every perturbation and film: FOLLOWED for each point an outline is
// followed to, whether or not a curve ends there, one for each move made of the point, and WRITTEN for each character of
// path data written
const MAX_WORK = 40000000,
  FOLLOWED = 10,
  WRITTEN = 3;
// a strip under this many page units thick isn't bent
const THIN = 8;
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

/* ── edges: what is drawn on past the open sides of a region, for a bend to pull in (see edges.js) ──
   `ctx.open` is { cell, by }: how far the sides of a cell are open. It is that cell's alone, so a shape, a block or a
   lattice's cell inside it, being another cell, is closed. */
const openOf = (ctx, cell) =>
  ctx.open && ctx.open.cell === cell ? ctx.open.by : null;
/** the same for a frame laid over the cell, so that it covers what is open */
const openFor = (ctx, cell, frame) => {
  const by = passedOn(cell, openOf(ctx, cell), frame);
  return by && { cell: frame, by };
};
/** the same for a turned or mirrored copy of the cell: closed, unless the copy covers the same box as the cell */
const openForCopy = (ctx, cell, copy) => {
  const beside = passedOn(cell, [0, 0, 0, 0], copy);
  return beside?.every((n) => n < EPS * short(cell))
    ? openFor(ctx, cell, copy)
    : null;
};
/** what a lattice's cell, or a ring, past an open region draws: nothing where only its counters keep it from being drawn */
function drawnBeyond(ctx, write) {
  try {
    return write();
  } catch (e) {
    const { n, all } = ctx.budget;
    if (n > MAX_NODES || all > MAX_VISITS || isOverworked(ctx.budget)) throw e;
    return "";
  }
}
/** a drawing past an open region, kept out of the region, where what is drawn is as it would be unbent */
function keptOut(body, cell, by, ctx) {
  // an ink that multiplies with what is under it would be kept from it by the clip's group
  if (!reachesInto(body, cell) || body.includes("mix-blend-mode")) return body;
  const wide = outward(cell, by),
    hole = grow(cell, -BLOCK_EDGE);
  return clipGroup(
    clipId(ctx),
    boxPath(wide) +
      pathData(
        polygonPath([0, 0], [0, hole.h], [hole.w, hole.h], [hole.w, 0]),
        hole.m,
      ),
    body,
  );
}

/* ── lattices: yield cells covering the region, rows top to bottom, then along each row ──
   `by`: how far the region's sides are open. The cells past them are numbered on from the region's own, and are marked
   `beyond`; a row's cells are open across the row, as the region is. */
/** the numbers of the cells along one way: those from `first` that start before `end`, and `before` and `after` those */
function* numbered(first, startOf, end, pitch, before, after) {
  for (
    let n = first - Math.ceil(before / pitch - EPS);
    startOf(n) < end + after;
    n++
  )
    yield [n, n < first || !(startOf(n) < end)];
}
function* latticeCells(node, kind, cell, ctx, by = null) {
  const v = (name, dflt) => resolve(node[name] ?? dflt, ctx, name);
  if (!(cell.w > 0 && cell.h > 0)) return; // an empty cell holds no cells, so no loop below can run without end
  const [left, top, right, bottom] = by ?? [0, 0, 0, 0];
  if (kind === "row") {
    const alongX = cell.w >= cell.h,
      along = alongX ? cell.w : cell.h,
      cross = alongX ? cell.h : cell.w;
    const ov = (node.overlap ?? DEFAULTS.repeat.overlap) ? 0.5 : 0;
    const sizeOf = (i) =>
      (node.of === "along" ? along : cross) *
      resolve(
        node.size ?? DEFAULTS.repeat.size,
        child(ctx, "g", { i }),
        "size",
      );
    const cellAt = (i, pos, long, beyond) => ({
      cell: alongX
        ? sub(cell, pos, 0, long, cross)
        : sub(cell, 0, pos, cross, long),
      idx: { i },
      beyond,
      by: by && (alongX ? [0, top, 0, bottom] : [left, 0, right, 0]),
    });
    // the sizes past the region, `way` along the row from the cell numbered `i`, until they reach `far`. One that comes to
    // nothing is as the last that didn't
    const sizesPast = (i, way, last, far) => {
      const sizes = [];
      for (let sum = 0; sum < far && sizes.length < MAX_CELLS; i += way) {
        const size = drawnBeyond(ctx, () => sizeOf(i));
        if (size > EPS * along && size < Infinity) last = size;
        sizes.push(last);
        sum += last;
      }
      return sizes;
    };
    if (by) {
      const before = sizesPast(-1, -1, sizeOf(0), alongX ? left : top);
      let start = -before.reduce((a, size) => a + size, 0);
      for (let i = before.length; i > 0; i--) {
        const size = before[i - 1];
        // the one before the region's first doesn't overlap it
        yield cellAt(-i, start, size + (i > 1 ? ov : 0), true);
        start += size;
      }
    }
    let pos = 0,
      i = 0,
      last = 0;
    for (; pos < along - EPS * along; i++) {
      // a cell that would start within rounding error of the end is not drawn
      if (i >= MAX_CELLS)
        throw new Error(`a row would draw more than ${MAX_CELLS} cells`);
      const size = sizeOf(i);
      if (!(size > 0)) throw new Error("a row cell must have a size above 0");
      yield cellAt(i, pos, size + ov, false);
      pos += size;
      last = size;
    }
    if (by)
      for (const size of sizesPast(
        i,
        1,
        last,
        along + (alongX ? right : bottom) - pos,
      )) {
        yield cellAt(i++, pos, size + ov, true);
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
    for (const [j, outside] of numbered(
      first(-oy / ch) - X - bleed,
      (j) => oy + j * ch,
      H + (X + bleed - EPS) * ch,
      ch,
      top,
      bottom,
    )) {
      const o = ((((off * j) % 1) + 1) % 1) * cw;
      for (const [i, beside] of numbered(
        first((-ox - o) / cw) - X,
        (i) => ox + o + i * cw,
        W + (X - EPS) * cw,
        cw,
        left,
        right,
      ))
        yield {
          cell: sub(cell, ox + o + i * cw, oy + j * ch, cw, ch),
          idx: { i, j },
          beyond: outside || beside,
        };
    }
  } else if (kind === "hex") {
    // pointy-top hexagons, `across` of them over the shorter side, one centred in the region
    const w = sh / across,
      s = w / SQRT3,
      h = 2 * s;
    guard(w, 1.5 * s);
    for (const [j, outside] of numbered(
      first((-H / 2 - s) / (1.5 * s)) - X - bleed,
      (j) => H / 2 + j * 1.5 * s - s,
      H + (X + bleed - EPS) * 1.5 * s,
      1.5 * s,
      top,
      bottom,
    )) {
      const o = j & 1 ? w / 2 : 0;
      for (const [i, beside] of numbered(
        first((-W / 2 - w) / w) - X,
        (i) => W / 2 + o + i * w - w / 2,
        W + (X - EPS) * w,
        w,
        left,
        right,
      )) {
        yield {
          cell: sub(
            cell,
            W / 2 + o + i * w - w / 2,
            H / 2 + j * 1.5 * s - s,
            w,
            h,
          ),
          idx: { i, j },
          beyond: outside || beside,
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
    for (const [j, outside] of numbered(
      first(-oy / h) - X - bleed,
      (j) => oy + j * h,
      H + (X + bleed - EPS) * h,
      h,
      top,
      bottom,
    ))
      for (const [i, beside] of numbered(
        first((-x0 - s) / (s / 2)) - 1 - X,
        (i) => x0 + (i * s) / 2,
        W + (X - EPS) * s,
        s / 2,
        left,
        right,
      )) {
        const up = (((i + j) % 2) + 2) % 2 === 0,
          x = x0 + (i * s) / 2,
          y = oy + j * h;
        const m = up
          ? mul(cell.m, translate(x, y))
          : mul(cell.m, mul(translate(x, y + h), scale(1, -1)));
        yield {
          cell: { w: s, h, m, c: [s / 2, (h * 2) / 3] },
          idx: { i, j, p: up ? 0 : 1 },
          beyond: outside || beside,
        };
      }
  } else
    throw new Error(
      `"${kind}" is not a lattice; use one of ${LATTICES.join(", ")}`,
    );
}

/* ── lattices that go round a wrap ──
   `ctx.ring` is { cell, start, long, unit, open }: the strip of a wrap, or a skewed frame over it, whose lattice goes round: `long` is
   once round and `unit` the shorter side of the wrap's region, in the cell's units, and `start` where the first cell stands on
   the bottom edge. It is that cell's alone, as `ctx.open` is, so a lattice in any other frame is as it is elsewhere. */
const ringOf = (ctx, cell) =>
  ctx.ring && ctx.ring.cell === cell ? ctx.ring : null;
/** the rows of a lattice that goes round, as lists of latticeCells' cells, the top row first */
function* cellsRound(node, kind, cell, ctx, by, { start, long, unit, open }) {
  if (!LATTICES.includes(kind))
    throw new Error(
      `"${kind}" is not a lattice; use one of ${LATTICES.join(", ")}`,
    );
  const v = (name, dflt) => resolve(node[name] ?? dflt, ctx, name);
  const of = cellsRepeat(
    kind === "row" ? { child: node.child, size: node.size } : node.child,
    (name) => refNames(name).map((n) => [n, own(ctx.patterns, n)]),
    (name) => perturbationOf(name, ctx.perturbations),
  );
  const tooMany = () => {
    throw new Error(
      `a lattice in a wrap would draw more than ${MAX_CELLS} cells; lower round or across, or raise inner`,
    );
  };
  const turn = long * cell.m[0],
    // where nothing goes past its ends, a row's cells stand once round, whatever of them lies past one end
    turns = open ? (ctx.view[2] - ctx.view[0]) / turn : 1,
    carry = (row, reach) =>
      open
        ? [
            ...carried(row, turn, [ctx.view[0], ctx.view[2]], (c) => {
              const [x0, y0, x1, y1] = bounds(c),
                pad = reach * Math.max(x1 - x0, y1 - y0);
              return [x0 - pad, x1 + pad];
            }),
          ]
        : row;
  if (kind === "row") {
    const sizes = rowRound(
      long,
      of,
      (i) => {
        const size =
          (node.of === "along" ? long : unit) *
          resolve(
            node.size ?? DEFAULTS.repeat.size,
            child(ctx, "g", { i }),
            "size",
          );
        if (!(size > 0)) throw new Error("a row cell must have a size above 0");
        return size;
      },
      MAX_CELLS,
    );
    if (!sizes) tooMany();
    const ov = (node.overlap ?? DEFAULTS.repeat.overlap) ? 0.5 : 0;
    let x = start;
    const row = sizes.map((size, i) => {
      const at = x;
      x += size;
      return {
        cell: sub(cell, at, 0, size + ov, cell.h),
        idx: { i },
        beyond: false,
        by: by && [0, by[1], 0, by[3]],
      };
    });
    if (sizes.length * turns > MAX_CELLS) tooMany();
    yield carry(row, node.bleed ?? 0);
    return;
  }
  const px = node.cell !== undefined ? v("cell") : undefined;
  if (px !== undefined && !(px > 0))
    throw new Error('a lattice needs "cell" above 0');
  const across =
    px !== undefined
      ? (unit * scaleOf(cell.m)) / px
      : v("across", DEFAULTS.repeat.across);
  if (!(across > 0)) throw new Error('a lattice needs "across" above 0');
  const aspect =
      kind === "rect" || kind === "brick"
        ? v("aspect", DEFAULTS.repeat.aspect)
        : 1,
    offset =
      kind === "brick"
        ? 0.5
        : kind === "rect"
          ? checkNumber("repeat", "offset", v("offset", DEFAULTS.repeat.offset))
          : 0;
  if (!(isNum(aspect) && aspect > 0))
    throw new Error('a lattice needs "aspect" above 0');
  const count = nearestMultiple((long * across) / unit, of),
    rows = {
      frame: cell,
      foot: cell.h,
      start,
      count,
      w: long / count,
      aspect,
      offset,
      below: by?.[3] ?? 0,
      // what shows of the strip, in the frame's units: the strip isn't turned or scaled on the page
      top: ctx.view[1] - cell.m[5],
      under: ctx.view[3] - cell.m[5],
      reach: 1 + (node.bleed ?? DEFAULTS.repeat.bleed),
    };
  if (
    count * turns * rowsRound(kind, rows) * (kind === "tri" ? 2 : 1) >
    MAX_CELLS
  )
    tooMany();
  for (const row of roundRows(kind, rows))
    yield carry(row, node.bleed ?? DEFAULTS.repeat.bleed);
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
/** the same in a bend: could a cell's drawing be moved to where it shows? */
function showsBent(c, { inBend }, reach) {
  const [x0, y0, x1, y1] = bounds(c),
    pad = reach * Math.max(x1 - x0, y1 - y0);
  return inBend.shows([x0 - pad, y0 - pad, x1 + pad, y1 + pad], pad);
}
const cornersOf = ([x0, y0, x1, y1]) => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
const inverse = ([a, b, c, d, e, f]) => {
  const det = a * d - b * c;
  return [
    d / det,
    -b / det,
    -c / det,
    a / det,
    (c * f - d * e) / det,
    (b * e - a * f) / det,
  ];
};
/** the part of the view a box covers */
const meet = (view, b) => [
  Math.max(view[0], b[0]),
  Math.max(view[1], b[1]),
  Math.min(view[2], b[2]),
  Math.min(view[3], b[3]),
];
const shift = (view, dx, dy) =>
  view && [view[0] + dx, view[1] + dy, view[2] + dx, view[3] + dy];

/** whether a drawing holds copies that are turned or scaled, a wrap's */
const hasTurned = (svg) => {
  for (let at = svg.indexOf("<use "); at >= 0; at = svg.indexOf("<use ", at)) {
    const end = svg.indexOf(">", at);
    if (end < 0) return false;
    if (svg.slice(at, end).includes(" transform=")) return true;
    at = end;
  }
  return false;
};
/**
 * the extent of drawn SVG, read from its path data: generous for arcs (2r around the end point) and curves (their
 * control points). A stroke reaches half its width; in a block, `mitred`, an outline or a line is allowed the 4 times that
 * of SVG's mitre limit
 */
function drawnBounds(svg, mitred = false) {
  // copies that are turned or scaled are a wrap's; of others, any may lie anywhere
  if (hasTurned(svg)) return boundsWithCopies(svg, mitred);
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
  // a bent drawing says the widths its paths share on a group
  const given = widthGiven(svg);
  // each path's data, and its stroke width (half of which reaches beyond the path), read from the same tag
  for (const m of svg.matchAll(/<path d="([^"]+)"([^>]*)>/g)) {
    const width = Number(/stroke-width="([\d.]+)"/.exec(m[2])?.[1]) || given,
      pad =
        width * (mitred && (given || m[2].includes('fill="none"')) ? 2 : 0.5);
    for (const [letter, ...n] of pathCommands(m[1]))
      if (letter === "A") grow(n[3], n[4], 2 * n[0] + pad);
      else for (let k = 0; k < n.length; k += 2) grow(n[k], n[k + 1], pad);
  }
  if (svg.includes("<use ")) grow(0, 0, Infinity); // nested reuse: keep
  return [x0, y0, x1, y1];
}
const NOTHING = [Infinity, Infinity, -Infinity, -Infinity];
const both = (p, q) => [
  Math.min(p[0], q[0]),
  Math.min(p[1], q[1]),
  Math.max(p[2], q[2]),
  Math.max(p[3], q[3]),
];
/** a box moved as an element's `transform`, `x` and `y` say: those moquette writes on a group and on a copy */
function boxPlaced(box, attrs) {
  if (!(box[0] <= box[2])) return NOTHING;
  let m = IDENTITY;
  for (const [, kind, text] of (attrs.transform ?? "").matchAll(
    /(\w+)\(([^)]*)\)/g,
  )) {
    const n = text.split(" ").map(Number);
    m = mul(
      m,
      kind === "matrix"
        ? n
        : kind === "rotate"
          ? mul(
              translate(n[1] ?? 0, n[2] ?? 0),
              mul(rotate(n[0]), translate(-(n[1] ?? 0), -(n[2] ?? 0))),
            )
          : kind === "scale"
            ? scale(n[0], n[1] ?? n[0])
            : translate(n[0], n[1] ?? 0),
    );
  }
  m = mul(m, translate(Number(attrs.x ?? 0), Number(attrs.y ?? 0)));
  return bounds({
    w: box[2] - box[0],
    h: box[3] - box[1],
    m: mul(m, translate(box[0], box[1])),
  });
}
/** drawnBounds of a drawing with copies in it: each is as large as what it is drawn from, moved */
function boundsWithCopies(svg, mitred) {
  const { root, ids } = elementsOf(svg),
    given = widthGiven(svg),
    found = new Map();
  const of = (element) => {
    if (!element) return [-Infinity, -Infinity, Infinity, Infinity];
    if (!found.has(element)) {
      const { tag, attrs = {}, children } = element;
      let box = NOTHING;
      if (tag === "path") {
        const { d, ...rest } = attrs;
        box = drawnBounds(
          `<path d="${d}"${Object.entries({
            ...(given ? { "stroke-width": given } : {}),
            ...rest,
          })
            .map(([k, x]) => ` ${k}="${x}"`)
            .join("")}/>`,
          mitred,
        );
      } else if (tag === "use") box = of(ids.get(attrs.href.slice(1)));
      else if (tag !== "clipPath")
        for (const c of children) box = both(box, of(c));
      found.set(element, boxPlaced(box, attrs));
    }
    return found.get(element);
  };
  return of(root);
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

// the kinds of pattern node that draw, other than a perturb and those `fit` makes: a pattern may be any of these
const PATTERN_TYPES = new Set([
  "ground",
  "shape",
  "line",
  "layers",
  "repeat",
  "concentric",
  "rays",
  "turn",
  "skew",
  "subdivide",
  "ref",
  "perturb",
]);
// the kinds of layout node, which a pattern's regions may hold: a generator's draw draws them with ctx.layout
const LAYOUT_TYPES = new Set([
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
const clipGroup = (id, d, body, said = "") =>
  `<clipPath id="${id}"${said}><path d="${d}"/></clipPath><g clip-path="url(#${id})">${body}</g>`;
/** a drawing clipped to SVG path data; nothing when there is nothing to clip */
const clipTo = (d, body, ctx, said) =>
  body ? clipGroup(freshId(ctx), d, body, said) : "";

/* ── blocks: what subdivide leaves, clipped (unless its `clip` is false) only where something in one can leave it ──
   `ctx.block` is the block a node is drawn straight in, { cell, clip }, with `clip` set once something drawn there can leave
   it. It is null in a frame or an outline of its own. In one that can leave the block, `view` is cut down to the block
   (`cut`), so lattice cells that can't show in it are left out. */
// how much larger than a block its clip is on each side, in page pixels, and what is taken for rounding
const BLOCK_EDGE = 0.25,
  ROUNDING = 1e-6;
// the clip of a block, of a bent drawing's region and of a lattice cell: larger than its box, so that neighbours overlap and
// no seam shows between them
const blockClip = (cell) => grow(cell, BLOCK_EDGE);
/**
 * How far the clip of a lattice cell, of a wedge or of a shape holding a child reaches past it on each side, in page units, so
 * that neighbours overlap and no seam shows between them. A bend can squeeze an overlap, so it is wider in one: up to a unit,
 * and a twelfth of the piece's shorter side, `side`. Not where `out`, the piece's drawing, or what holds it is faded, or
 * overprints, where an overlap prints twice and shows as a line; nor in a wrap that nothing else bends, which squeezes nothing
 */
const clipEdge = (side, out, ctx) =>
  ctx.inBend &&
  !ctx.rolled?.alone &&
  !ctx.kept &&
  !ctx.faint &&
  !/opacity|mix-blend-mode/.test(out)
    ? Math.max(BLOCK_EDGE, Math.min(1, side / 12))
    : BLOCK_EDGE;
/** in the strip of a wrap, what a clip says of its edge: rolled, it reaches no farther on the page, whatever its cell's size there */
const edgeSaid = (edge, ctx) =>
  ctx.rolled && edge > BLOCK_EDGE ? ` edge="${edge}"` : "";
/** whether an outline has straight sides and no hollow, as those that meet along their sides have */
const isConvex = (cmds) => {
  const points = cmds.flatMap(([letter, x, y]) =>
    letter === "Z" ? [] : [[x, y]],
  );
  const turns = points.map(([x, y], i) => {
    const [x1, y1] = points[(i + 1) % points.length],
      [x2, y2] = points[(i + 2) % points.length];
    return (x1 - x) * (y2 - y1) - (y1 - y) * (x2 - x1);
  });
  return (
    cmds.every(([letter], i) => (i ? "LZ" : "M").includes(letter)) &&
    (turns.every((t) => t > -ROUNDING) || turns.every((t) => t < ROUNDING))
  );
};
// the nodes that draw within the region they are given; a shape and a line are measured (leavesBlock)
const KEEPS_IN = new Set([
  "ground",
  "layers",
  "subdivide",
  "ref",
  "strip",
  "faded",
  "shape",
  "line",
]);
const FLAT =
  /^<path d="([MLZ\d. -]+)" fill="([^"]*)" stroke="\2" stroke-width="\.5"\/>$/;
/**
 * Whether a drawing is one flat colour with straight sides that stays in a block, its hairline apart, which reaches as far as
 * the block's clip: clipped too, it would be softened twice along that edge, and what is under it would show
 */
const fillsBlock = ({ cell }, out) => {
  const [, d] = FLAT.exec(out) ?? [];
  if (!d) return false;
  const points = pathCommands(d).flatMap(([, ...at]) =>
    at.length ? [at] : [],
  );
  // coordinates are written to a hundredth
  return pastCell(cell, cell, 0, points) <= 0.01;
};
/**
 * What `write` draws, given its context, where it can leave the block: the block is clipped if that is anything, but for a
 * flat colour in a bend that stays in it
 */
function leaving(ctx, write) {
  const { block } = ctx;
  if (!block) return write(ctx);
  const view = meet(ctx.view, bounds(blockClip(block.cell)));
  const out = write({ ...ctx, block: null, view, cut: true });
  if (out && !(ctx.inBend && fillsBlock(block, out))) block.clip = true;
  return out;
}
/** whether a box, `pad` page pixels larger on every side, or one of the points (on the page) reaches past a block's clip */
const leavesBlock = (block, box, pad, points = []) =>
  pastCell(block.cell, box, pad, points) > BLOCK_EDGE + ROUNDING;
// In a lattice cell that later cells may copy, the clip of a block, or of a bent drawing, is numbered in the cell, as `<0>`,
// which no SVG holds, so that alike cells are written alike; writeBlockIds puts the ids in where the cell is written
const clipId = (ctx) =>
  ctx.cellBlocks ? `<${ctx.cellBlocks.n++}>` : freshId(ctx);
const clipBlock = (cell, body, ctx) =>
  body && clipGroup(clipId(ctx), boxPath(blockClip(cell)), body);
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
    return leaving(ctx, (c) => ctx.layout(node, cell, c, openOf(c, cell)));
  }
  if (node.type === "perturb") return drawPerturb(node, cell, ctx);
  countNode(ctx.budget);
  if (node.when !== undefined && !resolve(node.when, ctx, "when")) return "";
  return faded(node, ctx, (c) =>
    KEEPS_IN.has(node.type)
      ? drawNode(node, cell, c)
      : leaving(c, (inner) => drawNode(node, cell, inner)),
  );
}
/** what `write` draws of a node, given its context, faded as one piece as its `opacity` says */
function faded(node, ctx, write) {
  if (node.opacity === undefined) return write(ctx);
  const opacity = drawnOpacity(
    checkNumber(node.type, "opacity", resolve(node.opacity, ctx, "opacity")),
  );
  if (opacity > 0)
    return fade(
      write(opacity < 1 && ctx.meets ? { ...ctx, faint: true } : ctx),
      opacity,
    );
  // at 0 the node is still drawn, so it is refused where it would be at 1, but no later cell is a <use> of one inside it,
  // and its block isn't clipped for it
  write({
    ...ctx,
    reuse: ctx.reuse && { n: 0, seen: new Map() },
    block: ctx.block && { ...ctx.block },
  });
  return "";
}

/* ── perturbations ── */
/** a layer's own key: a perturb has none, and is seen through to its child's */
const keyOf = (node) =>
  node?.type === "perturb" ? keyOf(node.child) : node?.key;
/** where a perturb stands, for errors: `layout "cover": patterns.marbled`, or its place in the layout, `round` a fill */
const placeOf = ({ where, named, round }) =>
  [where, round ?? (named === undefined ? "a pattern" : `patterns.${named}`)]
    .filter(Boolean)
    .join(": ");
/** stops a drawing, naming where the node stands */
const refusing = (ctx) => (message) => {
  throw new Error(`${placeOf(ctx)}: ${message}`);
};

/**
 * A perturb with every one nested in it with no node between them, innermost first, and what the innermost holds; null when
 * the `when` of one is false. A table that chooses the child, and what fits a pattern to a strip, don't come between two:
 * `strip` is whether one was met. `ctx` is what their values are resolved in
 */
export function gatherPerturbs(node, ctx) {
  const nodes = [];
  let child = node,
    strip = ctx.strip;
  for (;;) {
    if (isLookup(child)) child = lookupChosen(child, ctx.params).node;
    else if (child?.type === "strip") {
      strip = true;
      child = child.child;
    } else if (child?.type === "perturb") {
      if (child.when !== undefined && !resolve(child.when, ctx, "when"))
        return null;
      nodes.unshift(child);
      child = child.child;
    } else return { nodes, child, strip };
  }
}
/**
 * Perturbations nested in each other are drawn as one: their moves are gathered into one list, the innermost's first, and
 * each point is moved once through it. Moving nothing, the child is drawn in the node's place, before anything is counted or
 * clipped. Neither the node nor the list adds to the child's key.
 *
 * A layout draws the perturbs round a fill as nodes round the fill's pattern, each with what it is `within`: the context its
 * values are resolved in, its place in the look, how it refuses, and whether the strip rules apply to the fill
 */
function drawPerturb(node, cell, ctx) {
  const gathered = gatherPerturbs(node, ctx);
  if (!gathered) return "";
  const { nodes, child, strip } = gathered,
    frame = frameOf(cell),
    // the outermost, when it stands round a fill
    round = nodes[nodes.length - 1].within,
    refuse = refusing({ ...ctx, round: undefined }),
    alone = Boolean(strip && !ctx.inLattice),
    thin =
      (round?.strip || alone) &&
      isThin(cell, frame) &&
      // the rings of a wrap grow with the region, thin or not
      !nodes.some((one) => isWrap(one.name, ctx.perturbations)),
    // `past` is how far the region's sides are open, in units of its shorter one, and `tall` how tall a wrap's strip is
    read = (past, tall) =>
      movesOf(thin ? [] : nodes, frame, ctx, refuse, {
        cells: cellsIn,
        outline: outlinesFor(ctx),
        strip: alone,
        past,
        tall,
        count: (work) => countWork(ctx, work),
        darkness: (options, region) =>
          darknessFor(options, region, ctx, refuse),
        lacks: (node) => lacksImage(node, ctx),
      }),
    bend = read(openOf(ctx, cell)?.map((n) => n / short(cell)) ?? null),
    // the pass of an overprinting node that only finds its inks needs nothing bent, but draws what a wrap would
    bends =
      (bend.moves.length > 0 || bend.thicken !== null) &&
      (ctx.bend !== false || bend.wrap !== null);
  if (bends) for (const _ of nodes) countNode(ctx.budget);
  let write = (c) => {
    const inner = strip === c.strip ? c : { ...c, strip };
    return bends
      ? leaving({ ...inner, round: round?.place }, (own) =>
          (bend.wrap ? wrapped : bent)(child, cell, own, frame, bend, read),
        )
      : draw(child, cell, inner) +
          // the pass that only finds inks finds those of what holes hold as well
          (frame ? bend.holes : [])
            .map((hole) => heldBy(hole, cell, inner, false)?.svg ?? "")
            .join("");
  };
  for (const one of nodes) {
    const within = write;
    write = (c) => faded(one, c, within);
  }
  return write(ctx);
}
/**
 * an image's darkness over a region, as a relief's `options` ask for it: worked out once a drawing for each. `images` are the
 * item's, by name, `{ darkness, show }`
 */
function darknessFor({ image, optional: _, ...options }, region, ctx, refuse) {
  const given = own(ctx.images, image);
  if (!given)
    refuse(`there is no darkness of an image ${JSON.stringify(image)} here`);
  ctx.budget.images ??= new Map();
  const key = JSON.stringify([image, options, region]),
    { images } = ctx.budget;
  if (!images.has(key))
    images.set(
      key,
      darknessOver(given.darkness, given.show, region, options, (work) =>
        countWork(ctx, work),
      ),
    );
  return images.get(key);
}
/** whether a perturb reads an image the item doesn't give, and so moves nothing */
const lacksImage = (node, { images, perturbations, params }) =>
  images !== undefined &&
  imagesRead(node, perturbations, params).some(
    ({ image }) => !own(images, image),
  );
/**
 * Whether a region is a strip too thin for a bend to show, which is drawn unbent: a strip holds a cell for every thickness of
 * its length, each bent by itself, so a thin one would take the most work for the least to see
 */
const isThin = ({ w, h }, frame) =>
  frame && Math.max(w, h) / Math.min(w, h) > 5 && frame.scale < THIN;
/**
 * what `child` draws in a cell, bent, and clipped to the cell unless what is drawn there is clipped to it already. `read`
 * reads the moves again for a region open so far
 */
function bent(child, cell, ctx, frame, bend, read) {
  if (!frame) return ""; // a region with no area
  const by = openOf(ctx, cell),
    region = outward(cell, by),
    whole = cell === ctx.painted,
    shown = blockClip(region),
    box = whole ? ctx.view : bounds(shown);
  // a cell that only touches what shows shows nothing: its clip's quarter pixel lies under the cell beside it
  if (!near(region, ctx.view, 0)) return "";
  ctx.budget.allowed ??= allowance();
  const { allowed } = ctx.budget,
    count = (work) => countWork(ctx, work),
    spend = (work) => {
      allowed.left -= work;
    },
    { moves, finest, folds, said, past, shows, holes, thicken } = reaching(
      bend,
      read,
      frame,
      cell,
      by,
      ctx,
    ),
    clipping = whole || cell === ctx.clipped ? null : boxPath(shown),
    how = `${said} ${thicken?.said ?? ""} ${frame.w} ${frame.h} ${frame.onPage} ${box}`,
    drawing = (inks) => drawnPast(child, cell, inks, past, { shows }),
    svg = drawing(ctx),
    // a hole out of sight is one more push
    reachesHole = holes.length ? reachedAfter(moves) : null,
    reached = ({ box, move }) => reachesHole(box, move),
    thickening = (drawn, region, from) =>
      thickeningOf(
        drawn,
        region,
        ctx,
        frame,
        { moves, thicken, from },
        { view: box, how },
      ),
    open = holes.map((hole) => {
      // a thicken after a hole is made in what it holds, as in the child
      const thickens = thicken !== null && thicken.after > hole.move,
        holding = (inks) => heldBy(hole, cell, inks, thickens || reached(hole)),
        held = holding(ctx);
      return {
        ...hole,
        held,
        thicken:
          held && thickens
            ? thickening((inks) => holding(inks).svg, held.frame, hole.move + 1)
            : null,
      };
    }),
    thickened = thicken && thickening(drawing, cell, 0),
    all = open.reduce((s, { held }) => s + (held ? ` ${held.svg}` : ""), svg);
  return bentAlike(ctx, `${how} ${past} ${clipping} ${all}`, (newId) => {
    const folding = { reached: false },
      over = foldBox(cell, past),
      folded = foldsOf(
        moves,
        folds,
        said,
        moves.map(() => over),
        ctx,
        spend,
      );
    const mark =
      folded &&
      ((i, p) => {
        if (folded[i]?.(p)) folding.reached = true;
      });
    const written = (characters) => count(WRITTEN * characters);
    /** how what the moves after a place in their list bend is bent */
    const bending = (place) => ({
      ...bendsAfter(frame, moves, place, ctx, spend, mark),
      folding,
      finest: finest * frame.scale,
      box,
      clip: clipping,
      newId,
      idLength: ctx.ids.prefix.length + 3,
      written,
      allowed,
      shows,
      mending:
        folded && place < moves.length
          ? mendingOf(frame, moves, said, foldBox(cell, past), mark, ctx, place)
          : null,
      leftOut: ctx.leftOut,
      kept: keptFor(ctx, place < 0 ? how : `${how} after ${place}`),
    });
    const whole = {
      ...bending(-1),
      ...(thickened ? { thicken: thickened } : {}),
    };
    if (!open.length) return bendDrawing(svg, whole);
    return drawHoles(svg, open, {
      ...regionOf(cell, shown),
      clip: clipping,
      box,
      reached,
      whole,
      bending,
      move: bendingMove(frame, moves, ctx, { before: mark }),
      finest: finest * frame.scale,
      newId,
      written,
      kept: keptFor(ctx, `${how} holes`),
    });
  });
}
/** the outlines holes are cut along, by the shape's name and the matrix it is placed under, each read once in a drawing */
const outlinesFor =
  ({ shapes, budget }) =>
  (kind, matrix) => {
    budget.outlines ??= new Map();
    const { outlines } = budget,
      key = `${kind} ${matrix}`;
    if (!outlines.has(key))
      outlines.set(key, outlineOf(shapeCommands(kind, shapes), matrix));
    return outlines.get(key);
  };
/**
 * What a hole holds, drawn as a shape's child is, in the box of the outline, turned with it: `svg`, with ids of its own, and
 * `d`, the outline it is to be clipped to, as path data, and the `frame` of that box; null when it holds nothing. `bends` is whether moves after the hole
 * bend it
 */
function heldBy({ holds, ...hole }, cell, ctx, bends) {
  let node = holds;
  while (isLookup(node)) node = lookupChosen(node, ctx.params).node;
  if (!node) return null;
  const cmds = shapeCommands(hole.kind, ctx.shapes),
    [x0, y0, x1, y1] = outlineBox(cmds),
    side = short(cell),
    s = hole.size * side,
    [x, y] = hole.place,
    placed = mul(
      cell.m,
      mul(translate(x * side, y * side), rotate(hole.rotate)),
    ),
    frame = {
      w: (x1 - x0) * s,
      h: (y1 - y0) * s,
      m: mul(placed, translate(x0 * s, y0 * s)),
    };
  const key = `${ctx.key}${hole.key}`;
  const written = (bends) =>
    draw(node, frame, {
      ...ctx,
      key: `${key}^`,
      pkey: `${ctx.pkey}${hole.pkey}^`,
      ...(hole.idx ? { idx: hole.idx, ckey: key } : {}),
      block: null,
      open: null,
      clipped: null,
      view: bounds(blockClip(frame)),
      cut: true,
      ...(bends ? { inBend: {}, faint: false } : {}),
      reuse: ctx.reuse && { n: 0, seen: new Map() },
      cellBlocks: null,
      ids: { prefix: "c", n: 0, made: new Set(), order: [] },
    });
  let svg = written(bends);
  // one that holds an ink that multiplies is read back to be clipped, which a wrap's copies, turned and scaled, can't be
  if (svg.includes("mix-blend-mode") && hasTurned(svg)) svg = written(true);
  // the child is cut inside the outline, so the two overlap
  const { outline, at } = hole;
  return { svg, frame, d: pathData(inset(outline, 0), translate(...at)) };
}
/**
 * What thickens the parts of a drawing (thicken.js) as a bend's `thicken` says, among those of its other moves that are made
 * `from` a place in their list on. `drawn(ctx)` draws it, in a region, `cell`: the child, or what a hole holds. An
 * overprinting node's films each hold some of the pieces: how much of the region they all cover is measured once, drawn in
 * every colour
 */
function thickeningOf(drawn, cell, ctx, frame, bend, { view, how }) {
  const { moves, thicken, from } = bend,
    { by, to, lightest, darkest, finest, after, name, work } = thicken,
    { kept, whole, where, named, round } = ctx,
    corners = [
      [0, 0],
      [cell.w, 0],
      [cell.w, cell.h],
      [0, cell.h],
    ].map(([x, y]) => apply(cell.m, x, y)),
    refuse = (why) => {
      const place =
        round ?? (named === undefined ? "a pattern" : `patterns.${named}`);
      throw new Error(`${where ? `${where}: ` : ""}${name} at ${place} ${why}`);
    },
    amount = (far) => (p) => far(...apply(frame.fromPage, p[0], p[1])),
    moving = (some) =>
      some.length ? bendingMove(frame, some, ctx, { each: 0 }) : null;
  const measured = () => {
    // two that are thickened alike in one place draw different children
    const key = `share ${ctx.pkey} ${from} ${how}`;
    if (!kept.has(key)) {
      const before = ctx.budget.n,
        svg = whole((colours) => drawn({ ...ctx, colours }));
      ctx.budget.n = before;
      kept.set(key, weighed(drawingParts(svg), corners, refuse, from > 0));
    }
    return kept.get(key);
  };
  return (parts, { tolerance, step }) =>
    thickened(parts, {
      corners,
      view,
      by: amount(by),
      to: amount(to),
      lightest,
      darkest,
      varies: finest * frame.scale,
      step: moves.length ? step : Infinity,
      before: moving(moves.slice(from, after)),
      after: moving(moves.slice(after)),
      share: kept && whole ? measured() : null,
      plain: from > 0,
      scaled: ctx.scaled === true,
      refuse,
      count: (points) => countWork(ctx, FOLLOWED * work * points),
      tolerance,
    });
}
/**
 * A bend with how far the region is open to it, as reachOf gives. Where an `each` is among its moves, the bend is read again
 * for a region open so far: the moves gain those of the lattice's cells out there
 */
function reaching(bend, read, frame, cell, by, ctx) {
  const reach = ({ moves }) => {
    let work = 0;
    const move = moveThrough(moves, {
      count: (n) => {
        work += n;
      },
    });
    const tried = (p) => {
      // past the limit nothing more is tried, and the drawing stops when it is counted
      const { work: before = 0, mended } = ctx.budget;
      if (isOverworked({ work: before + work, mended })) return [NaN, NaN];
      return move(p);
    };
    return reachOf(frame, [tried], cell, by, () => {
      countWork(ctx, work);
      work = 0;
    });
  };
  const own = reach(bend);
  if (!bend.lattices) return { ...bend, ...own };
  const wider = read(own.past.map((n) => n / short(cell)));
  return wider.moves.length > bend.moves.length
    ? { ...wider, ...reach(wider) }
    : { ...bend, ...own };
}
/**
 * What `child` draws in the strip of a wrap, rolled round a place in the cell (see wrap.js). The strip lies on a page of its own, in
 * page units, its bottom edge at height 0, and its shorter side is the cell's: so a region with room for more rings holds the
 * same strip, longer upward
 */
function wrapped(child, cell, ctx, frame, bend, read) {
  if (!frame) return ""; // a region with no area
  const by = openOf(ctx, cell),
    region = outward(cell, by),
    whole = cell === ctx.painted,
    shown = blockClip(region),
    box = whole ? ctx.view : bounds(shown);
  if (!near(region, ctx.view, 0)) return "";
  ctx.budget.allowed ??= allowance();
  const { allowed } = ctx.budget,
    count = (work) => countWork(ctx, work),
    spend = (work) => {
      allowed.left -= work;
    },
    unit = frame.scale,
    side = short(cell),
    { wrap } = bend;
  // the moves after the wrap, with what they bring into the region
  const outer = (whole) => ({
      whole,
      lattices: whole.lattices,
      moves: whole.moves.slice(whole.wrap.place + 1),
    }),
    beyond =
      bend.moves.length > wrap.place + 1 &&
      reaching(outer(bend), (past) => outer(read(past)), frame, cell, by, ctx),
    reached = (beyond ? beyond.past : (by ?? [0, 0, 0, 0])).map(
      (n) => n / side,
    ),
    past = reached.map((n) => n + 1 / unit),
    seen = [-past[0], -past[1], frame.w + past[2], frame.h + past[3]],
    // a turned region's own corners may lie outside the picture. A cell is drawn the same wherever it is
    corners =
      beyond || ctx.inLattice || !ctx.view.every(Number.isFinite)
        ? []
        : cornersOf(ctx.view).map((p) => apply(frame.fromPage, ...p)),
    // a region that covers the picture is clipped by it
    covers =
      corners.length > 0 &&
      corners.every(
        ([x, y]) =>
          x >= -1 / unit &&
          y >= -1 / unit &&
          x <= frame.w + 1 / unit &&
          y <= frame.h + 1 / unit,
      ),
    clipping = whole || covers || cell === ctx.clipped ? null : boxPath(shown),
    { tall, below, unseen, farthest } = stripFor(wrap, seen, corners),
    long = wrap.round * unit,
    strip = {
      w: long,
      h: tall * unit,
      m: translate(0, -tall * unit),
    };
  // the cells an `each` before it has are laid as high as the strip
  const {
      moves,
      finest,
      folds,
      said,
      wrap: rolls,
      holes,
    } = bend.rows ? read(reached, tall) : beyond ? beyond.whole : bend,
    { place } = rolls,
    before = moves.slice(0, place),
    alone = moves.length === 1;
  /** whether anything in a box of the strip is rolled to where it can be seen */
  const lands = (b) =>
    landsIn(
      wrap,
      b.map((n) => n / unit),
      seen,
    );
  // what the moves before it bring into the strip from past its sides
  let open = null,
    shows = lands;
  if (before.length) {
    const down = ([x, y]) => [x, y - tall],
      up = ([x, y]) => [x, y + tall],
      flat = {
        w: wrap.round,
        h: tall,
        scale: unit,
        onPage: [unit, 0, 0, unit, 0, -tall * unit],
        fromPage: [1 / unit, 0, 0, 1 / unit, 0, tall],
        side: unit,
      };
    const reach = reaching(
      { moves: [down, ...before, up] },
      null,
      flat,
      strip,
      null,
      ctx,
    );
    open = reach.past;
    shows = reach.shows;
  }
  const inks = ctx.bend === false,
    [left, above, right] = open ?? [0, 0, 0],
    svg = draw(
      repeats(child, ctx.patterns) || !PATTERN_TYPES.has(child?.type)
        ? child
        : inSquares(child, (tile) =>
            repeat({ lattice: "square", across: 1, clip: true }, tile),
          ),
      strip,
      {
        ...ctx,
        strip: false,
        inLattice: false,
        clipped: null,
        cut: false,
        rolled: { alone: alone && !ctx.inBend },
        scaled: true,
        ring: { cell: strip, start: 0, long, unit, open: open !== null },
        open: open && { cell: strip, by: open },
        inBend: {
          shows: (b, pad) =>
            shows([b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad], 0),
        },
        ...(ctx.inBend ? {} : { meets: false, faint: false }),
        view: [
          -left,
          strip.m[5] - above,
          long + right,
          open ? open[3] : -below * unit,
        ],
        reuse: { n: 0, seen: new Map() },
        cellBlocks: null,
        ids: { prefix: "c", n: 0, made: new Set(), order: [] },
      },
    );
  // what the holes hold: those opened before it are in the strip, those after it in the region
  const reaches = holes.length ? reachedAfter(moves) : null,
    reachedLater = ({ box, move }) => reaches(box, move),
    onStrip = { w: unit, h: unit, m: IDENTITY },
    opened = holes.map((hole) => ({
      ...hole,
      held:
        hole.move < place
          ? heldBy(
              hole,
              onStrip,
              { ...ctx, strip: false, inLattice: false, rolled: null },
              true,
            )
          : heldBy(hole, cell, ctx, reachedLater(hole)),
    })),
    all = opened.reduce((s, { held }) => s + (held ? ` ${held.svg}` : ""), svg);
  if (inks) return all;
  const early = opened.filter((hole) => hole.move < place),
    later = opened.filter((hole) => hole.move > place);
  const how = `${said} ${frame.w} ${frame.h} ${frame.onPage} ${box}`;
  return bentAlike(
    ctx,
    `${how} ${past} ${unseen} ${clipping} ${all}`,
    (newId) => {
      const folding = { reached: false },
        // the strip, and what lies past its sides
        inside = [
          -left / unit,
          -tall - above / unit,
          wrap.round + right / unit,
          (open?.[3] ?? 0) / unit,
        ],
        ways = moves.map((_, i) => (i < place ? inside : seen)),
        folded = foldsOf(moves, folds, said, ways, ctx, spend);
      const mark =
          folded &&
          ((i, p) => {
            if (folded[i]?.(p)) folding.reached = true;
          }),
        // how far along the strip what is rolled has come, `least` and `most`, and how `near` its bottom edge
        went = { least: Infinity, most: -Infinity, near: -Infinity },
        // what lies out of sight is brought nearer as it is rolled
        nearer = (moves, place) =>
          moves.map((move, i) =>
            i === place
              ? ([x, y]) => {
                  went.least = Math.min(went.least, x * unit);
                  went.most = Math.max(went.most, x * unit);
                  went.near = Math.max(went.near, y * unit);
                  return move([x, Math.max(y, unseen)]);
                }
              : move,
          );
      // with holes in the strip, it is drawn there first, bent and cut, and only rolled here
      const from = early.length ? place : 0,
        rest = moves.slice(from),
        first = moves.slice(from, place),
        inStrip = moveThrough(first),
        told = mark && ((i, p) => mark(i + from, p));
      // drawn about the centre of the page's copies, a turn and a scaling say no place; but an ink that multiplies with what is
      // under it is kept from it by a group that is moved, in some browsers
      const copies = alone && !ctx.inBend && svg.includes('<g ring="">'),
        centred = copies && !svg.includes("mix-blend-mode"),
        [px, py] = centred
          ? apply(frame.onPage, ...wrap.at).map(round)
          : [0, 0],
        placed = (b) => [b[0] - px, b[1] - py, b[2] - px, b[3] - py],
        pathOf = (c) => boxPath({ ...c, m: mul(translate(-px, -py), c.m) }),
        onPage = {
          fromPage: [1 / unit, 0, 0, 1 / unit, 0, 0],
          onPage: mul(translate(-px, -py), frame.onPage),
        },
        inPlace = {
          fromPage: onPage.fromPage,
          onPage: [unit, 0, 0, unit, 0, 0],
        },
        [a, b, c, d] = frame.onPage,
        size = a * a + b * b,
        // whether the region is only turned, mirrored or scaled on the page, so that a turn in it is one there
        even =
          centred &&
          Math.abs(a * c + b * d) < 1e-9 * size &&
          Math.abs(c * c + d * d - size) < 1e-9 * size,
        way = a * d - b * c < 0 ? -1 : 1;
      const step = ([dx, dy]) =>
        mul(
          onPage.onPage,
          mul(stepOf(wrap, [dx / unit, dy / unit]), inverse(onPage.onPage)),
        );
      const stepText = (by) => {
        const [dx, dy] = by;
        if (!even)
          return `matrix(${step(by)
            .map((n, i) =>
              shortest(i < 4 ? Math.round(n * 1e5) / 1e5 : round(n)),
            )
            .join(" ")})`;
        const turned = turnOf((way * 360 * dx) / long),
          scaled = Math.round(1e5 * sizeOfStep(wrap, dy / unit)) / 1e5;
        return (
          (turned ? `rotate(${shortest(turned)})` : "") +
            (scaled === 1 ? "" : `scale(${shortest(scaled)})`) || "scale(1)"
        );
      };
      const written = (characters) => count(WRITTEN * characters);
      const drawn = early.length
        ? holedStrip(svg, early, {
            frame: inPlace,
            moves: before,
            long,
            tall: tall * unit,
            shows,
            mark,
            folding,
            finest: finest * unit,
            mending: (after) =>
              folded?.slice(0, place).some(Boolean)
                ? mendingOf(
                    inPlace,
                    before,
                    [...said, "strip"],
                    inside,
                    mark,
                    ctx,
                    after,
                  )
                : null,
            newId,
            written,
            allowed,
            spend,
            how,
            ctx,
          })
        : svg;
      const rolling = {
        move: bendingMove(onPage, rest, ctx, { before: told }),
        early: bendingMove(onPage, rest, ctx, { count: spend, before: told }),
        again: bendingMove(onPage, rest, ctx, { count: spend, each: 0 }),
        folding,
        finest: finest * unit,
        box: placed(box),
        clip: clipping && pathOf(shown),
        newId,
        idLength: ctx.ids.prefix.length + 3,
        written,
        allowed,
        shows: early.length ? lands : shows,
        // copies that are turned can't be read back by a bend round this one, and no two cells another move bends are alike
        leftOut: [
          ...(ctx.leftOut ?? []),
          ...(alone && !ctx.inBend ? [] : ["copies"]),
        ],
        mending: folded?.slice(from).some(Boolean)
          ? mendingInStrip(rest, place - from, {
              frame: onPage,
              inPlace,
              nearer,
              said: [...said, "rolled", from, unseen],
              box: inside,
              long: wrap.round,
              before: told,
              ctx,
            })
          : null,
        kept: keptFor(ctx, how),
        roll: {
          long,
          tall: tall * unit,
          alone,
          unseen: unseen * unit,
          farthest: farthest * unit,
          lower: bendingMove(onPage, nearer(rest, place - from), ctx, {
            before: told,
          }),
          went,
          // the moves before the wrap leave what they bend in the strip, to be cut at its ends before it is rolled
          first: first.length
            ? bendingMove(inPlace, first, ctx, { before: mark })
            : null,
          last: bendingMove(onPage, nearer(moves, place).slice(place), ctx, {
            before: mark && ((i, p) => mark(i + place, p)),
          }),
          scaleAt: (x, y) => {
            const p = inStrip([x / unit, y / unit]);
            return p[1] >= -EDGE / unit
              ? scaleAt(wrap, 0)
              : scaleAt(wrap, p[1]);
          },
          step,
          stepText,
          copied: () => count(moves.length),
          region: pathCommands(pathOf(whole ? region : shown)),
        },
      };
      if (later.length)
        return drawHoles(drawn, later, {
          ...regionOf(cell, shown),
          clip: clipping,
          box,
          reached: reachedLater,
          // those after it are of the region: nothing but the drawing itself is rolled
          bending: (after) =>
            after < 0
              ? rolling
              : {
                  ...rolling,
                  ...bendsAfter(frame, moves, after, ctx, spend, mark),
                  shows: () => true,
                  mending:
                    folded && after < moves.length
                      ? mendingOf(frame, moves, said, seen, mark, ctx, after)
                      : null,
                  leftOut: ctx.leftOut,
                  kept: keptFor(ctx, `${how} after ${after}`),
                  roll: null,
                },
          move: bendingMove(frame, moves, ctx, { before: mark }),
          finest: finest * unit,
          newId,
          written,
          kept: keptFor(ctx, `${how} holes`),
        });
      const out = bendDrawing(drawn, rolling);
      return out && (px || py)
        ? `<g transform="translate(${px} ${py})">${out}</g>`
        : out;
    },
  );
}
/** how what the moves after a place in their list bend is bent, for bendDrawing */
const bendsAfter = (frame, moves, place, ctx, spend, before) => {
  const after = (to) => (place < 0 ? to : (p) => to(p, place));
  return {
    move: after(bendingMove(frame, moves, ctx, { before })),
    early: after(bendingMove(frame, moves, ctx, { count: spend, before })),
    again: after(
      bendingMove(frame, moves, ctx, { count: spend, each: 0, before }),
    ),
  };
};
/** a region for drawHoles: `shown` is the box it is clipped to */
const regionOf = ({ m: [a, b, c, d] }, shown) => ({
  region: {
    d: boxPath(shown),
    clockwise: a * d > b * c,
    upright: (b === 0 && c === 0) || (a === 0 && d === 0),
    box: bounds(shown),
  },
});
/** how far past a strip what is drawn in it is kept, in page units, to be cut at its ends once it is rolled */
const PAST_STRIP = 2;
/**
 * What is drawn in the strip of a wrap, bent by the `moves` before it, with the holes they open cut out of it and what those
 * hold drawn in them, as a drawing of the strip
 */
function holedStrip(
  svg,
  holes,
  {
    frame,
    moves,
    long,
    tall,
    shows,
    mark,
    folding,
    finest,
    mending,
    newId,
    written,
    allowed,
    spend,
    how,
    ctx,
  },
) {
  const shown = {
      w: long + 2 * PAST_STRIP,
      h: tall + 2 * PAST_STRIP,
      m: translate(-PAST_STRIP, -tall - PAST_STRIP),
    },
    box = bounds(shown),
    reaches = reachedAfter(moves);
  return drawHoles(svg, holes, {
    ...regionOf(shown, shown),
    clip: null,
    box,
    reached: ({ box, move }) => reaches(box, move),
    bending: (place) => ({
      ...bendsAfter(frame, moves, place, ctx, spend, mark),
      folding,
      finest,
      box,
      clip: null,
      newId,
      idLength: ctx.ids.prefix.length + 3,
      written,
      allowed,
      shows,
      mending: mending(place),
      leftOut: ctx.leftOut,
      kept: keptFor(ctx, `${how} strip ${place}`),
    }),
    move: bendingMove(frame, moves, ctx, { before: mark }),
    finest,
    newId,
    written,
    kept: keptFor(ctx, `${how} strip holes`),
  });
}
/** degrees to a thousandth, or to a hundredth when they are nearly that: cells are placed to a hundredth of a unit */
function turnOf(n) {
  const near = Math.round(n * 100) / 100;
  return Math.abs(n - near) < 0.0025 ? near : Math.round(n * 1000) / 1000;
}
/**
 * What `write` gives for a drawing in a lattice's cell, or what it gave for the same one in another, with ids of its own: so
 * alike cells are written alike, and once, however much of what may be spent on writing them small is left
 */
function bentAlike(ctx, key, write) {
  const newId = () => clipId(ctx);
  if (!ctx.inLattice) return write(newId);
  ctx.budget.bent ??= new Map();
  const { bent } = ctx.budget;
  if (!bent.has(key)) {
    const ids = [],
      svg = write(() => {
        ids.push(newId());
        return ids.at(-1);
      });
    bent.set(key, { svg, ids });
    return svg;
  }
  const { svg, ids } = bent.get(key),
    own = new Map(ids.map((id) => [id, newId()]));
  return svg.replace(
    /( id="|url\(#|href="#)([^")]+)/g,
    (_, before, id) => before + (own.get(id) ?? id),
  );
}
/** what is kept of the paths bent for a node that overprints, whose films are each bent alike, by how and where they are bent */
function keptFor({ kept }, how) {
  if (!kept) return undefined;
  if (!kept.has(how)) kept.set(how, new Map());
  return kept.get(how);
}
/** a cell and what lies past its sides, in units of its shorter one */
const foldBox = (cell, [left, top, right, bottom]) =>
  [-left, -top, cell.w + right, cell.h + bottom].map((n) => n / short(cell));
/**
 * Where each move lays the drawing over itself, in its own of `boxes`, in the frame's units, or null when none does. Each is measured by
 * itself, once for all the cells of a drawing it moves alike
 */
function foldsOf(moves, folds, said, boxes, { budget }, spend) {
  if (!folds.includes(true)) return null;
  budget.folds ??= new Map();
  const found = [];
  for (const [i, move] of moves.entries()) {
    if (!folds[i]) {
      found.push(null);
      continue;
    }
    const key = `${said[i]} ${boxes[i]}`;
    if (!budget.folds.has(key)) {
      // where no more may be done to write the drawing small, it is done to paint it whole
      const count =
        budget.allowed.left > 0 ? spend : (work) => countMending(budget, work);
      try {
        budget.folds.set(key, foldedSquares(move, boxes[i], count));
      } catch (e) {
        if (e.constructor !== Error) throw e;
        return null;
      }
    }
    found.push(budget.folds.get(key));
  }
  return found.some(Boolean) ? found : null;
}
/**
 * What painting the folded fills of a bend whole takes (bendDrawing's `mending`): the places all its moves together turn over,
 * on the page, found when a fill first comes to a fold, and a move and a count of its own. `before` is bendingMove's, and `after` the place in the list of the last move that isn't made, or -1
 */
function mendingOf(frame, moves, said, box, before, ctx, after) {
  const { budget } = ctx,
    count = (work) => countMending(budget, work),
    key = `places ${said.join("|")} ${box} ${after}`,
    bend = bendingMove(frame, moves, ctx, { count, before }),
    through = moveThrough(moves, { count });
  let places;
  return {
    count,
    move: (p) => bend(p, after),
    covers: ([x0, y0, x1, y1]) =>
      [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ].every(([x, y]) => {
        const [u, v] = apply(frame.fromPage, x, y);
        return u >= box[0] && v >= box[1] && u <= box[2] && v <= box[3];
      }),
    places() {
      if (!budget.folds.has(key))
        budget.folds.set(
          key,
          backwardPlaces((p) => through(p, after), box),
        );
      const { lines, at, to, isTurned } = budget.folds.get(key),
        onPage = ([x, y]) => apply(frame.onPage, x, y);
      places ??= {
        lines: lines.map((line) => line.map(onPage)),
        at: (i, j) => onPage(at(i, j)),
        to: (i, j) => onPage(to(i, j)),
        isTurned,
        squaresIn([x0, y0, x1, y1]) {
          const corners = [
              [x0, y0],
              [x1, y0],
              [x1, y1],
              [x0, y1],
            ].map(([x, y]) => apply(frame.fromPage, x, y)),
            square = (axis) => (p) =>
              ((p[axis] - box[axis]) / (box[axis + 2] - box[axis])) * SQUARES,
            [across, down] = [0, 1].map((axis) => corners.map(square(axis)));
          return [
            Math.max(0, Math.floor(Math.min(...across))),
            Math.max(0, Math.floor(Math.min(...down))),
            Math.min(SQUARES, Math.floor(Math.max(...across)) + 1),
            Math.min(SQUARES, Math.floor(Math.max(...down)) + 1),
          ];
        },
      };
      return places;
    },
  };
}
/** the most of a strip, past each of its ends, that is looked at for folds in what goes round: half the region's shorter side */
const PAST_ENDS = 0.5;
/**
 * mendingOf for the strip of a wrap, the move at `place` in `moves`: `box` is the strip with what moves before the wrap bring into
 * it, and `long` how long it is, in the frame's units. `nearer` gives moves that bring what is out of sight nearer, and `inPlace`
 * the frame that leaves a strip where it is
 */
function mendingInStrip(
  moves,
  place,
  { frame, inPlace, nearer, said, box, long, before, ctx },
) {
  const [left, top, right, bottom] = box,
    ends = Math.min(PAST_ENDS, long / 2),
    mending = mendingOf(
      frame,
      nearer(moves, place),
      said,
      place > 0 ? box : [left - ends, top, right + ends, bottom],
      before,
      ctx,
      -1,
    ),
    { count } = mending,
    to = (frame, moves, before) =>
      bendingMove(frame, moves, ctx, { count, before });
  return {
    ...mending,
    move: to(frame, nearer(moves, place), before),
    // the same in two steps, for what is cut at the strip's ends between them
    first: place > 0 ? to(inPlace, moves.slice(0, place), before) : null,
    last: to(
      frame,
      nearer(moves, place).slice(place),
      before && ((i, p) => before(i + place, p)),
    ),
  };
}
/**
 * What `child` draws in a cell and past its edges, still to be bent: `past` is how far the bend reaches out from each side.
 * Its ids are its own, as every clip is given a new one, and so are its cells, which are bent one by one
 */
function drawnPast(child, cell, ctx, past, inBend) {
  return draw(child, cell, {
    ...ctx,
    open: { cell, by: past },
    // in a wrap's strip, what goes round goes on past both ends: the bend may bring it in, and cuts it there
    ring: ctx.ring && { ...ctx.ring, open: true },
    inBend,
    rolled: null,
    // `meets`: in one of several pieces that meet, as a lattice's cells do; `faint`: in something there that is
    // faded or multiplies
    ...(ctx.inBend ? {} : { meets: false, faint: false }),
    view: bounds(outward(cell, past)),
    reuse: ctx.reuse && { n: 0, seen: new Map() },
    cellBlocks: null,
    ids: { prefix: "c", n: 0, made: new Set(), order: [] },
  });
}
/**
 * where the moves take a point on the page. `count` is told the work of each call, towards the drawing's own if it isn't given:
 * `each`, and what the moves
 * take. `before` is told of each move, as moveThrough's is
 */
export function bendingMove(
  frame,
  moves,
  ctx,
  {
    count = (work) => countWork(ctx, work),
    each = FOLLOWED,
    before = null,
  } = {},
) {
  const move = movePoint(frame, moves, {
      count: (work) => count(each + work),
      before,
    }),
    refuse = refusing(ctx);
  return (p, after) => {
    const to = move(p, after);
    if (!(Number.isFinite(to[0]) && Number.isFinite(to[1])))
      refuse(
        "perturb moves a point beyond the largest number there is; give it a smaller strength",
      );
    return to;
  };
}
/**
 * Whether bending has passed the limit on work. What painting folded fills whole took is in it, but no drawing is refused for
 * that: it is done only while there is room
 */
const isOverworked = ({ work = 0, mended = 0 }) => work - mended > MAX_WORK;
/** adds to the work one drawing has done to paint folded fills whole, or throws when that would pass the limit */
function countMending(budget, work) {
  if ((budget.work ?? 0) + work > MAX_WORK)
    throw new Error("no more may be done");
  budget.work = (budget.work ?? 0) + work;
  budget.mended = (budget.mended ?? 0) + work;
}
/** adds to the work one drawing has done, and stops it past the limit: `ctx` holds its budget and place */
export function countWork({ budget, where, named, round }, work) {
  budget.work = (budget.work ?? 0) + work;
  if (isOverworked(budget)) {
    const at = [round, named === undefined ? undefined : `patterns.${named}`]
      .filter(Boolean)
      .join(", round ");
    throw new Error(
      `${where ? `${where}: ` : ""}bending passes the limit on work for one drawing (40,000,000)${at && `, at ${at}`}; lower across or depth, or bend less of the drawing`,
    );
  }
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
      // inside subdivide, and in a bend, pieces of one colour meet edge to edge: the same hairline as shapes closes the seam.
      // In a bend, two that are each faded would print darker where their hairlines overlap
      return c
        ? piece(
            c,
            () =>
              `<path d="${boxPath(outward(cell, openOf(ctx, cell)))}" fill="${c}"${(ctx.inBend ? !ctx.faint : ctx.seams) ? ` stroke="${c}" stroke-width=".5"` : ""}/>`,
          )
        : "";
    }
    // a layer's randomness is keyed by its position, or by its own `key` if it has one, so layers can be added without repainting others
    case "layers":
      return node.children
        .map((k, n) => {
          const key = keyOf(k);
          return draw(k, cell, nested(ctx, `.${key === undefined ? n : key}`));
        })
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
        // the edge, over the child, in stroke, else colour
        const ec =
          node.stroke !== undefined ? colourOf(node, "stroke", ctx) : c;
        const edged = sw > 0 && ec;
        // the clip: the outline grown on each side of its box (clipEdge), so neighbouring shapes meet without a seam; each
        // axis is scaled by its own factor
        const clipOf = (out) => {
          if (!out) return [];
          const zoom = scaleOf(cell.m),
            // its own outline would lie inside a wider edge, and a round shape, whose child fills no more than its box, would
            // be flattened there
            edge =
              edged || !isConvex(cmds)
                ? BLOCK_EDGE
                : clipEdge(Math.min(fw, fh) * zoom, out, ctx),
            kx = 1 + (2 * edge) / (fw * zoom),
            ky = 1 + (2 * edge) / (fh * zoom),
            mx = (x0 + x1) / 2,
            my = (y0 + y1) / 2;
          return [
            pathData(
              cmds,
              mul(
                m,
                mul(translate(mx, my), mul(scale(kx, ky), translate(-mx, -my))),
              ),
            ),
            edgeSaid(edge, ctx),
          ];
        };
        return measured(
          () => leaves(edged, true),
          (inner) => {
            const held = draw(node.child, frame, nested(inner, "^")),
              [d, said] = clipOf(held),
              out = clipTo(d, held, ctx, said);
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
      const drawOne = (c, kc, idx) => {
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
            const copy = { ...c, m };
            // copies share the cell's randomness, so a symmetric cell stays symmetric
            out += draw(node.child, copy, {
              ...kc,
              idx: { ...idx, k: r },
              open: openForCopy(kc, c, copy),
            });
          }
        return out;
      };
      // The outermost repeat writes each distinct cell once: a cell is drawn at the origin, the first copy of a drawing gets an id,
      // and later identical cells become a <use> offset from it. Inner repeats draw in place.
      const clip = node.clip ?? DEFAULTS.repeat.clip;
      const reuse = ctx.reuse,
        inner = { ...ctx, reuse: null, inLattice: true, meets: true };
      const reach = 1 + (node.bleed ?? DEFAULTS.repeat.bleed),
        past = openOf(ctx, cell),
        rolls = ringOf(ctx, cell);
      // what goes round may lie past the ends of the strip
      const view = rolls
        ? [-Infinity, ctx.view[1], Infinity, ctx.view[3]]
        : ctx.view;
      const drawRow = (cells) => {
        let s = "";
        for (const { cell: c, idx, beyond, by } of cells) {
          // `at`: where the cell is moved to be drawn
          const drawCell = (c, kc, idx, at = IDENTITY) => {
            const open = { ...kc, open: by && { cell: c, by } };
            if (!beyond) return drawOne(c, open, idx);
            const out = drawnBeyond(ctx, () => drawOne(c, open, idx));
            return keptOut(out, { ...cell, m: mul(at, cell.m) }, past, kc);
          };
          if (!near(c, view, reach)) continue; // a cell too far outside the region to show; nested lattices and recursion stop there
          if (ctx.inBend?.shows && !showsBent(outward(c, by), ctx, reach))
            continue;
          const kc = child(inner, "g", idx);
          if (clip) kc.clipped = c;
          // the nodes of a drawing that is left out, or written as a <use>, are not counted against MAX_NODES, and its ids
          // are free
          const before = ctx.budget.n,
            made = ctx.ids.order.length,
            uncount = () => {
              ctx.budget.n = before;
              dropIds(ctx.ids, made);
            };
          // clip: true keeps each cell's drawing inside its own box (used when a strip tiles a pattern that doesn't repeat)
          // the clip box is a little larger all round (clipEdge), so neighbouring cells overlap and leave no antialiased seam
          const clipped = (out, box, cid) => {
            if (!clip) return out;
            const edge = clipEdge(short(box) * scaleOf(box.m), out, ctx);
            return clipGroup(
              cid,
              boxPath(grow(outward(box, by), edge)),
              out,
              edgeSaid(edge, ctx),
            );
          };
          const fresh = () => freshId(ctx);
          if (!reuse) {
            const out = drawCell(c, kc, idx);
            if (!ctx.inLattice && misses(drawnBounds(out, ctx.cut), view)) {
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
            {
              ...kc,
              view: shift(view, -e, -f),
              cellBlocks: { n: 0 },
              // the cell is drawn at the origin, and reachOf measures where things lie on the page
              inBend: ctx.inBend && {},
              clipped: clip ? local : kc.clipped,
            },
            idx,
            translate(-e, -f),
          );
          const seen = reuse.seen.get(body),
            drawn = seen?.drawn ?? drawnBounds(body, ctx.cut);
          if (misses(drawn, shift(view, -e, -f))) {
            uncount();
            continue;
          } // drawn, but wholly outside the region
          if (body.length < 64) {
            uncount();
            s += clipped(drawCell(c, kc, idx), c, clip && fresh());
            continue;
          } // shorter than a <use> would save
          if (seen) {
            uncount();
            s += `<use href="#${seen.id}" x="${round(e - seen.e)}" y="${round(f - seen.f)}"/>`;
            continue;
          }
          const name = (reuse.n++).toString(36),
            id = makeId(ctx.ids, name);
          reuse.seen.set(body, { id, e, f, drawn });
          s += `<g id="${id}" transform="translate(${e} ${f})">${clipped(writeBlockIds(body, ctx.ids, name), local, clip && makeId(ctx.ids, `${name}c`))}</g>`;
        }
        return s;
      };
      if (!rolls) return drawRow(latticeCells(node, lattice, cell, ctx, past));
      let rows = "";
      for (const cells of cellsRound(node, lattice, cell, ctx, past, rolls)) {
        const row = drawRow(cells);
        if (row) rows += `<g ring="">${row}</g>`;
      }
      return rows;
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
      const ring = (r, kc) =>
        draw(node.child, sub(cell, cx - r, cy - r, 2 * r, 2 * r), kc);
      let s = "",
        rings = "";
      const past = node.from === "cover" && count > 0 && openOf(ctx, cell);
      if (past) {
        const larger = (size, k) => {
          const kc = child(ctx, "c", { i: k, k });
          return drawnBeyond(ctx, () =>
            node.ratio !== undefined
              ? size / resolve(node.ratio, kc, "ratio")
              : size + resolve(node.step, kc, "step") * short(cell),
          );
        };
        const about = { cell, by: past, cx, cy, most: MAX_CELLS };
        // the largest lies under the rest
        for (const [k, size] of ringsPast(about, larger))
          rings =
            drawnBeyond(ctx, () => ring(size, child(ctx, "c", { i: k, k }))) +
            rings;
      }
      for (let k = 0; r > floor && k < count; k++) {
        const kc = child(ctx, "c", { i: k, k });
        const drawn = ring(r, kc);
        // the rings past the region lie under the first of its own
        if (k === 0 && rings)
          s += discCovers(drawn, cell)
            ? rings
            : keptOut(rings, cell, past, ctx);
        s += drawn;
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
        past = openOf(ctx, cell),
        all = outward(cell, past),
        R = Math.hypot(all.w, all.h) * 2,
        a0 = num("from", DEFAULTS.rays.from);
      if (!(n >= 1 && n <= MAX_RAYS))
        throw new Error(`rays needs a count from 1 to ${MAX_RAYS}`);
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
          zoom = scaleOf(cell.m),
          back = BLOCK_EDGE / zoom / Math.sin(half);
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
          const out = draw(node.child, frame, {
            ...child(ctx, "y", { i: k, k }),
            open: { cell: frame, by: wedgePast(cell, past, frame) },
          });
          // the clip: the wedge grown by a quarter pixel, its point moved back along the middle so its sides move out. One
          // whose clip reaches farther (clipEdge) does so by a twelfth of its width there: from `near`, where that is a
          // quarter pixel, to `far`
          const edge = clipEdge(Math.min(L, W) * zoom, out, ctx),
            [near, far] = [BLOCK_EDGE, edge].map(
              (e) => (6 * e) / zoom / Math.tan(half),
            );
          const px = cx - back * Math.cos(u),
            py = cy - back * Math.sin(u);
          /** a point beside a side of the wedge, `r` along it and `e` page pixels out from it, the `way` -1 or 1 */
          const beside = (t, way, r, e) => [
            cx + r * Math.cos(t) - (way * e * Math.sin(t)) / zoom,
            cy + r * Math.sin(t) + (way * e * Math.cos(t)) / zoom,
          ];
          const side = (t, way) =>
            edge > BLOCK_EDGE
              ? [
                  beside(t, way, near, BLOCK_EDGE),
                  beside(t, way, far, edge),
                  beside(t, way, Math.max(R, far), edge),
                ]
              : [[px + R * Math.cos(t), py + R * Math.sin(t)]];
          s += clipTo(
            pathData(
              polygonPath([px, py], ...side(a, -1), ...side(b, 1).reverse()),
              cell.m,
            ),
            out,
            ctx,
            edgeSaid(edge, ctx),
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
      const frame = { w: D, h: D, m };
      return draw(node.child, frame, {
        ...nested(ctx, "~"),
        open: openFor(ctx, cell, frame),
      });
    }
    case "skew": {
      const t = Math.tan((num("angle") * Math.PI) / 180);
      const rolls = ringOf(ctx, cell);
      // the strip of a wrap is sheared the way it goes round, however tall it is
      const base =
        rolls || cell.w >= cell.h
          ? cell
          : { w: cell.h, h: cell.w, m: mul(cell.m, [0, 1, 1, 0, 0, 0]) };
      const m = mul(
        base.m,
        mul(translate(t > 0 ? -base.h * t : 0, 0), shear(t)),
      );
      const frame = { w: base.w + base.h * Math.abs(t), h: base.h, m };
      return draw(node.child, frame, {
        ...nested(ctx, "/"),
        open: openFor(ctx, cell, frame),
        ring: rolls && {
          ...rolls,
          cell: frame,
          start: t < 0 ? base.h * -t : 0,
        },
      });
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
      // the open sides of a part of a block: the block's, all but the one the cut closes
      const shut = (by, side) => by?.map((n, i) => (i === side ? 0 : n));
      let leaf = 0;
      // `grid` ([columns, rows]): the cells of the fill's grid the block spans, while it spans more than one. The grid lies
      // over the whole region, and only a subdivide that divides that region gets its cell; every other frame has none
      const go = (c, by, d, path, grid = null) => {
        const cc = {
          ...ctx,
          key: ctx.key + path,
          idx: { d },
          seams: true,
          meets: true,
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
          const wide = outward(c, by),
            block = clips ? { cell: wide, clip: false } : ctx.block;
          const out = draw(node.child, c, {
            ...cc,
            idx: { d, i: leaf++ },
            block,
            clipped: clips ? c : ctx.clipped,
            open: by && { cell: c, by },
          });
          return inBlock(
            wide,
            clips && block.clip ? clipBlock(wide, out, ctx) : out,
          );
        }
        const r = checkNumber(
          "subdivide",
          "ratio",
          resolve(node.ratio ?? DEFAULTS.subdivide.ratio, cc, "ratio"),
        );
        const { wide, at, a, b } = grid
          ? gridCut(c, grid, r)
          : { wide: c.w >= c.h, at: r };
        const [left, top, right, bottom] = by ?? [0, 0, 0, 0];
        return wide
          ? go(sub(c, 0, 0, c.w * at, c.h), shut(by, 2), d + 1, `${path}a`, a) +
              go(
                sub(c, c.w * at, 0, c.w * (1 - at), c.h),
                shut(by, 0),
                d + 1,
                `${path}b`,
                b,
              ) +
              bar(c, c.w * at - lw / 2, -top, lw, c.h + top + bottom)
          : go(sub(c, 0, 0, c.w, c.h * at), shut(by, 3), d + 1, `${path}a`, a) +
              go(
                sub(c, 0, c.h * at, c.w, c.h * (1 - at)),
                shut(by, 1),
                d + 1,
                `${path}b`,
                b,
              ) +
              bar(c, -left, c.h * at - lw / 2, c.w + left + right, lw);
      };
      const { grid, ...whole } = cell;
      return go(whole, openOf(ctx, cell), 0, "|", grid && spanning(grid));
    }
    case "strip":
      return draw(node.child, cell, { ...ctx, strip: true });
    // `fit`'s: a drawing faded by a perturb round one that is faded itself
    case "faded":
      return draw(node.child, cell, ctx);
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
        named: name,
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
 * the one they choose from a lookup. `mine` are the look's own perturbations
 */
export function usesGrid(
  node,
  library,
  params = null,
  mine = {},
  seen = new Set(),
) {
  const uses = (x) => usesGrid(x, library, params, mine, seen);
  if (isTable(node))
    return params === null || !isLookup(node)
      ? tableEntries(node).some(uses)
      : uses(lookupEntry(node, params).node);
  if (node?.type === "subdivide") return true;
  if (node?.type === "layers") return node.children.some(uses);
  // a wrap's child is drawn in a strip, which the grid isn't laid over
  if (node?.type === "perturb")
    return !isWrap(node.name, mine) && uses(node.child);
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

/**
 * The cells an `each` makes its moves in: those a repeat with the same options lays over the region, in its order, each
 * `{ x, y, w, h, idx, beyond }` in the units the region is given in, `scale` page units each. `strip` is whether the region is a
 * strip, or null for a cell of another lattice, which is filled and not passed; `past`,
 * how far the region's sides are open, adds cells, which are `beyond`. `round` is given for the strip of a wrap, `{ tall,
 * moves }`: how high it is, and what is made in each cell. Its cells go round, as a lattice's do
 */
export function* cellsIn(
  { cell, ...lattice },
  region,
  { strip, scale, past = null, round, perturbations },
) {
  const opts =
      cell === undefined ? lattice : { ...lattice, cell: cell / scale },
    ctx = { params: {}, seed: "", key: "", pkey: "", idx: {}, strip };
  if (round) {
    yield* cellsRolled(opts, region.w, { ...ctx, perturbations }, round);
    return;
  }
  for (const { cell: c, idx, beyond } of latticeCells(
    opts,
    opts.lattice || DEFAULTS.repeat.lattice,
    { w: region.w, h: region.h, m: IDENTITY },
    { ...ctx, inLattice: strip === null },
    past,
  ))
    yield {
      x: region.x + c.m[4],
      y: region.y + c.m[5],
      w: c.w,
      h: c.h,
      idx,
      beyond,
    };
}

/**
 * The cells of an `each` in a strip `long`. Those at one end are there again past the other, with the same numbers, so that
 * what they move there meets; and there are rows above, but none under the inner circle
 */
function* cellsRolled(opts, long, ctx, { tall, moves }) {
  const lattice = opts.lattice || DEFAULTS.repeat.lattice,
    rows = cellsRound(
      {
        ...opts,
        child: moves,
        bleed: Math.max(opts.bleed ?? 0, BESIDE_JOIN - 1),
      },
      lattice,
      { w: long, h: tall, m: translate(0, -tall) },
      { ...ctx, view: [-Infinity, -tall, Infinity, 0] },
      null,
      { start: 0, long, unit: 1 },
    );
  for (const row of rows)
    for (let n = -BESIDE_JOIN; n < row.length + BESIDE_JOIN; n++) {
      const turns = Math.floor(n / row.length),
        { cell, idx } = row[n - turns * row.length];
      yield {
        x: cell.m[4] + turns * long,
        y: cell.m[5],
        w: cell.w,
        h: cell.h,
        idx,
        beyond: false,
      };
    }
}
/** how many cells of an `each` there are past the ends of a strip, and above it: a dome of the library's reaches one and a half */
const BESIDE_JOIN = 3;

/** does a pattern repeat along its region by itself? If not, a long strip tiles it in square cells. */
export function flows(node) {
  if (!node || typeof node !== "object") return false;
  if (["repeat", "skew", "turn", "subdivide", "ref"].includes(node.type))
    return true;
  if (node.type === "layers") return node.children.some(flows);
  if (node.type === "perturb") return flows(node.child);
  return false;
}
/** whether a pattern in a wrap repeats by itself, once its refs are followed: if not, the strip tiles it in square cells */
function repeats(node, library, seen = new Set()) {
  if (isTable(node))
    return tableEntries(node).some((x) => repeats(x, library, seen));
  if (node?.type === "ref")
    return refNames(node.name).some((name) => {
      if (seen.has(name)) return true;
      return repeats(own(library, name), library, new Set(seen).add(name));
    });
  if (node?.type === "layers")
    return node.children.some((x) => repeats(x, library, seen));
  if (node?.type === "perturb") return repeats(node.child, library, seen);
  return flows(node);
}
/** a pattern drawn once to a tile, `tiled` giving the lattice of them */
function inSquares(pattern, lattice) {
  // the tiles overlap, so they are faded as one: by the pattern's opacity, and by that of each perturb round it
  const fades = [];
  const whole = (node) => {
    const { opacity, ...tile } = node;
    if (opacity !== undefined) fades.unshift(opacity);
    return tile.type === "perturb" && PATTERN_TYPES.has(tile.child?.type)
      ? { ...tile, child: whole(tile.child) }
      : tile;
  };
  const tiled = lattice(whole(pattern));
  if (fades.length) tiled.opacity = fades[0];
  return fades
    .slice(1)
    .reduce((child, opacity) => ({ type: "faded", child, opacity }), tiled);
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
    return inSquares(pattern, (tile) => row({ size: 1, clip: true }, tile)); // each tile clipped to its square
  }
  return aspect > 5 ? { type: "strip", child: pattern } : pattern;
};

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
    where: opts.where,
    named: opts.named,
    bend: opts.bend,
    inBend: opts.inBend,
    kept: opts.kept,
    leftOut: opts.leftOut,
    perturbations: opts.perturbations,
    images: opts.images,
    whole: opts.whole,
  };
  if (opts.nest) ctx.nest = opts.nest;
  if (opts.depth) ctx.depth = opts.depth;
  if (opts.refs) ctx.refs = opts.refs;
  // the whole region, which is clipped here
  const painted = { m: IDENTITY, ...cell };
  if (opts.open) ctx.open = { cell: painted, by: opts.open };
  const shown = outward(painted, opts.open);
  ctx.view = bounds(shown);
  ctx.painted = painted;
  const body = draw(pattern, painted, ctx);
  return `<clipPath id="${id}"><path d="${clip || boxPath(shown)}"/></clipPath><g clip-path="url(#${id})">${body}</g>`;
}
