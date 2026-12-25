// Bends a drawing: the SVG a pattern node wrote is read back, every point of its paths moved, and written again.
//
// Bent are the `d` of every path: fills, the middle lines of strokes, clips and the films of overprinting nodes. A film's
// mask, its plate and its filter cover a box, which becomes the box of what shows.
//
// A fill that a fold lays double is painted whole: the part turned over is written again, over it (underside.js).
//
// What is written draws the same picture in as few characters as it can:
// - cells of a lattice that began alike and bend alike are written once and reused. They are found by where their points land,
//   so no perturbation has to say that it repeats;
// - shapes of one style are written in one path where nothing painted between them is in the way (shared-paths.js);
// - a shape that repeats an outline of its path, or that later ones wholly hide, is left out;
// - what paths beside each other share is said once, on a group (compact.js).
// Where cells written once and one path would both do, the shorter is written.
//
// A wrap (wrap.js) turns and scales what it bends, so with it a stroke's width is scaled by as much, and what can't go round is
// cut at the strip's ends. Alone, it is a turn about its centre from one cell of the strip to the next, and a scaling from one
// row to the next: equal cells, and equal rows of them, are written once and reused with a transform.
//
// Its sums are + − × ÷ and Math.min, max, floor and round, whose results every engine rounds alike, and those of
// moved-path.js.

import {
  allowance,
  asText,
  GIVEN,
  HAIRLINE,
  hiddenShapes,
  isSealed,
  outlineName,
  TAKEN,
} from "./compact.js";
import { apply, mul, pathData, translate } from "./geometry.js";
import { joined, movePath, shortest, writePath } from "./moved-path.js";
import { mayShare, oneWayRound, sharedPaths } from "./shared-paths.js";
import { comesTo, partsOver } from "./underside.js";
import { cutTo, EDGE, stretched } from "./wrap.js";

/** how far a bent path may lie from the true one, how many decimal places are written, and the step an outline is followed in */
const TOLERANCE = 0.15,
  PLACES = 1,
  STEP = 3;
/**
 * a step is this share of the smallest length a move varies over, or less, but never under `LEAST` units: in a region a few
 * units thin that length is a fraction of a unit, and the outline may be thousands of units long. What a move does within
 * less than `LEAST` can be missed
 */
const SHARE = 1 / 4,
  LEAST = 0.5;
/** how far along a curve the ends lie of the short lines it is followed in, to see what a path paints */
const CURVE = [1, 2, 3, 4, 5, 6].map((n) => n / 6);
const onCurve = (a, p, q, b, t) => {
  const s = 1 - t;
  return [0, 1].map(
    (k) =>
      s * s * (s * a[k] + 3 * t * p[k]) + t * t * (3 * s * q[k] + t * b[k]),
  );
};
/** a bent line, by its segments, as short straight ones, each [from, to], closed as a fill is */
const straightLines = (segments) => {
  const points = segments.flatMap(([a, p, q, b], i) => [
    ...(i ? [] : [a]),
    ...(q ? CURVE.map((t) => onCurve(a, p, q, b, t)) : [p]),
  ]);
  return points.map((p, i) => [points.at(i - 1), p]);
};
/** the last decimal place written, as a share of a unit, and what path data begins with */
const UNIT = 10,
  FIRST = /^M-?(?:\d+\.?\d*|\.\d+) ?-?(?:\d+\.?\d*|\.\d+)/;

/** how closely an outline is followed that is moved by what varies over `finest`, for movePath */
export const fitOf = (finest) => ({
  tolerance: TOLERANCE,
  step: Math.max(LEAST, Math.min(STEP, finest * SHARE)),
});
/** where `to` takes a point, held within a view and as far again round it, and `reach` more: what is farther is out of sight */
export const heldIn = (view, to, reach = 0) => {
  const [x0, y0, x1, y1] = grown(
    view,
    Math.max(view[2] - view[0], view[3] - view[1]) + reach,
  );
  return (p) => {
    const q = to(p);
    return [Math.min(Math.max(q[0], x0), x1), Math.min(Math.max(q[1], y0), y1)];
  };
};

/**
 * What a fold lays double of an outline, to paint over it as bendDrawing does over a fill without an outline: bent lines.
 * There are none where it needs none or they can't be made
 * @param {Array<Array<string | number>>} commands  the outline, before it is bent
 * @param {Array<{ segments: number[][][] }>} lines  its lines, bent
 * @param {object | null} mending  bendDrawing's
 * @param {number[]} seen  the box of what shows
 * @param {object} fit  fitOf's
 */
export function paintedOver(commands, lines, mending, seen, fit) {
  if (!mending || !commands.length) return [];
  try {
    return partsOver(
      {
        commands,
        box: boxOf(commands),
        bent: lines.flatMap(({ segments }) => straightLines(segments)),
        seen,
      },
      mending.places(),
      [0, 0],
      true,
      mending.count,
    ).map((d) => movePath(pathCommands(d), heldIn(seen, mending.move), fit));
  } catch (e) {
    // one couldn't be cut out, or no more may be done
    if (e.constructor !== Error) throw e;
    return [];
  }
}

/* ── reading ── */
const NUMBERS = { M: 2, L: 2, H: 1, V: 1, A: 7, C: 6, Q: 4 };
/** SVG path data, as moquette writes it, in absolute or relative steps, as absolute path commands: M, L, A, C, Q and Z */
export function pathCommands(d) {
  const out = [];
  let x = 0,
    y = 0,
    start = [0, 0];
  for (const [, letter, text] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
    const kind = letter.toUpperCase(),
      [ox, oy] = letter === kind ? [0, 0] : [1, 1];
    if (kind === "Z") {
      out.push(["Z"]);
      [x, y] = start;
      continue;
    }
    const n = (text.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number),
      size = NUMBERS[kind];
    for (let i = 0; i + size <= n.length; i += size) {
      const from = [x * ox, y * oy];
      if (kind === "H") x = n[i] + from[0];
      else if (kind === "V") y = n[i] + from[1];
      else {
        const points = n
          .slice(kind === "A" ? i + 5 : i, i + size)
          .map((v, k) => v + from[k % 2]);
        [x, y] = points.slice(-2);
        out.push(
          kind === "A"
            ? ["A", n[i], n[i + 3], n[i + 4], ...points]
            : [kind, ...points],
        );
        if (kind === "M") start = [x, y];
        continue;
      }
      out.push(["L", x, y]);
    }
  }
  return out;
}

/** the box round path commands, [left, top, right, bottom]: exact for lines and arcs, a curve's by its control points */
export function boxOf(commands) {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity],
    x = 0,
    y = 0;
  const add = (px, py) => {
    left = Math.min(left, px);
    top = Math.min(top, py);
    right = Math.max(right, px);
    bottom = Math.max(bottom, py);
  };
  for (const [letter, ...n] of commands) {
    if (letter === "Z") continue;
    if (letter === "A") {
      const [radius, large, sweep, ex, ey] = n,
        [dx, dy] = [ex - x, ey - y],
        half = (dx * dx + dy * dy) / 4;
      if (half > 0) {
        const r = Math.max(radius, Math.sqrt(half)),
          off =
            ((large === sweep ? -1 : 1) *
              Math.sqrt(Math.max(0, r * r - half) / half)) /
            2,
          [cx, cy] = [(x + ex) / 2 - off * dy, (y + ey) / 2 + off * dx];
        // the circle's farthest points each way, where they are on the arc's side of the line between its ends
        for (const [px, py] of [
          [cx - r, cy],
          [cx + r, cy],
          [cx, cy - r],
          [cx, cy + r],
        ]) {
          const across = dx * (py - y) - dy * (px - x);
          if (sweep ? across < 0 : across > 0) add(px, py);
        }
      }
      add(ex, ey);
    } else for (let i = 0; i < n.length; i += 2) add(n[i], n[i + 1]);
    [x, y] = n.slice(-2);
  }
  return [left, top, right, bottom];
}

const TAG = /<(\/?)([a-zA-Z]+)((?:\s+[a-zA-Z:-]+="[^"]*")*)\s*(\/?)>/g,
  ATTRIBUTE = /([a-zA-Z:-]+)="([^"]*)"/g;
/** the elements of a drawing as a tree, `{ tag, attrs, children }`, and those with an id by it */
export function elementsOf(svg) {
  const root = { children: [] },
    stack = [root],
    ids = new Map();
  for (const [, closing, tag, text, alone] of svg.matchAll(TAG)) {
    if (closing) {
      stack.pop();
      continue;
    }
    const attrs = Object.fromEntries(
        [...text.matchAll(ATTRIBUTE)].map((m) => [m[1], m[2]]),
      ),
      element = { tag, attrs, children: [] };
    if (attrs.id !== undefined) ids.set(attrs.id, element);
    stack[stack.length - 1].children.push(element);
    if (!alone) stack.push(element);
  }
  return { root, ids };
}

/** a cell's drawing moved to its place: coordinates are written to a hundredth, and so are their sums */
const hundredth = (n) => Math.round(n * 100) / 100;
export const placed = (commands, [dx, dy]) =>
  dx === 0 && dy === 0
    ? commands
    : commands.map(([letter, ...n]) =>
        letter === "Z"
          ? [letter]
          : letter === "A"
            ? [
                letter,
                ...n.slice(0, 3),
                hundredth(n[3] + dx),
                hundredth(n[4] + dy),
              ]
            : [letter, ...n.map((v, i) => hundredth(v + (i % 2 ? dy : dx)))],
      );

/* ── the drawing as parts ──
   A part is a path, `{ d, at, attrs }`; a cell, `{ of, at, parts }`, `of` what its copies are drawn from; a group, `{ group,
   attrs, clip, parts }`, `clip` the outlines it is clipped to, or null; a row of a lattice that goes round in a wrap, `{ ring,
   parts }`; or a film's `mask`, `rect`, with the `clips` it stands in, or `filter`. `at` is where it is moved to */
const named = (url) => /^url\(#(.+)\)$/.exec(url ?? "")?.[1];
const translated = (attrs) => {
  const moved = /^translate\((\S+) (\S+)\)$/.exec(attrs.transform ?? "");
  return moved ? [Number(moved[1]), Number(moved[2])] : null;
};
/** the matrix a piece of a cut is turned or mirrored by (pieces.js), or null for any other transform */
const turnedBy = ({ transform = "" }) =>
  transform.startsWith("matrix(")
    ? transform.slice(7, -1).split(" ").map(Number)
    : null;
/* A place in a drawing is an offset, or a matrix in what is turned */
const movedOn = (at, [dx, dy]) =>
  at.length > 2 ? mul(at, translate(dx, dy)) : [at[0] + dx, at[1] + dy];
const turnedOn = (at, m) => mul(at.length > 2 ? at : translate(...at), m);
/** a path's data at a place, and the offset it is still to be moved by */
const outlineAt = (d, at) =>
  at.length > 2 ? { d: pathData(pathCommands(d), at), at: [0, 0] } : { d, at };
/** a tag's attributes in two: what the paths in it take from it, and its own */
function taken(attrs) {
  const style = {},
    own = {};
  for (const [k, v] of Object.entries(attrs))
    (TAKEN.includes(k) ? style : own)[k] = v;
  return [style, own];
}
/** whether a part can be drawn again elsewhere: a film can't, as its box is of the page, nor can an ink that multiplies */
const canCopy = (part) =>
  part.d !== undefined ||
  (part.group === "g" &&
    Object.keys(part.attrs).every((k) => k === "opacity") &&
    part.parts.every(canCopy));

/**
 * What a part draws, as text that is the same for another like it elsewhere: `from` is what its place is counted from. The cells
 * of a lattice whose shapes clip what is in them each write their own clip, so they aren't written as copies
 */
const sameness = (part, [x, y]) => {
  const { d, at, attrs, group, clip, parts, of } = part,
    place = at && `${hundredth(at[0] - x)} ${hundredth(at[1] - y)}`;
  return `${d ?? group ?? !of} ${place} ${JSON.stringify(attrs)} ${clip ? clip.map((c) => sameness(c, [x, y])) : ""}(${parts ? parts.map((p) => sameness(p, [x, y])).join() : ""})`;
};
/** gives the cells of a wrap's rows that draw alike the same `of` */
function matched(parts) {
  const found = new Map();
  const look = (list) => {
    for (const part of list) {
      if (!part.ring) {
        if (part.parts && !part.of) look(part.parts);
        continue;
      }
      for (const cell of part.parts) {
        if (!cell.of) continue;
        const key = sameness(cell, cell.at);
        if (!found.has(key)) found.set(key, cell.of);
        cell.of = found.get(key);
      }
    }
  };
  look(parts);
}
/**
 * The parts of a drawing. In the pieces of a cut a film's mask or its filter can be drawn more than once: `films` holds the
 * ids there are, and one that is among them is given another by `newId`
 */
function partsOf({ root, ids }, at, films, newId) {
  const copies = new Map(),
    // the masks and filters written once for several pieces, which are read where they are named
    shared = new Set();
  const uses = (element) => {
    for (const c of element.children) {
      if (c.tag === "use") {
        const of = ids.get(c.attrs.href.slice(1));
        copies.set(of, (copies.get(of) ?? 1) + 1);
      }
      if (element.tag === "defs" && (c.tag === "mask" || c.tag === "filter"))
        shared.add(c.attrs.id);
      uses(c);
    }
  };
  uses(root);
  /** what something is clipped to, each the outlines of a clip path, which shows what any of them holds: the one it names, then
   *  the one that clips that, and so on */
  const clipsOf = (by, at) => {
    const clips = [];
    for (
      let c = ids.get(named(by));
      c;
      c = ids.get(named(c.attrs["clip-path"]))
    )
      clips.push(
        c.children.map((p) => ({
          ...outlineAt(p.attrs.d, at),
          attrs: {},
          edge: Number(c.attrs.edge ?? OVERLAP),
        })),
      );
    return clips;
  };
  /** what a mask or a filter is called in a copy of what holds it: `names` are those of the copy */
  const nameIn = (names, id) => {
    if (!names.has(id)) names.set(id, films.has(id) ? newId() : id);
    films.add(names.get(id));
    return names.get(id);
  };
  /** attributes with the masks and filters they name by their names in a copy, and those that are read here, as parts */
  const naming = (attrs, at, names) => {
    const read = [];
    for (const k of ["mask", "filter"]) {
      const id = named(attrs[k]);
      if (id === undefined) continue;
      const own = shared.has(id) ? new Map() : names;
      attrs = { ...attrs, [k]: `url(#${nameIn(own, id)})` };
      if (shared.has(id))
        read.push(...partsIn(ids.get(id), at, {}, false, own));
    }
    return [attrs, read];
  };
  /**
   * The parts of an element at a place, in groups that give it `style`; `alone` when it isn't in a cell, and `ringed` when it
   * is one of a wrap's row, whether or not it is written again
   */
  const partsIn = (element, at, style, alone, names, ringed = false) => {
    const { tag, attrs, children } = element,
      [mine, own] = taken(attrs),
      given = { ...style, ...mine },
      inside = (from = at, outside = alone) =>
        children.flatMap((c) => partsIn(c, from, given, outside, names));
    switch (tag) {
      case "defs":
        return [];
      case "path": {
        const { d, id: _, ...rest } = own;
        // what SVG takes a line's corners to be when it doesn't say
        if (given["stroke-linejoin"] === "miter")
          delete given["stroke-linejoin"];
        return [{ ...outlineAt(d, at), attrs: { ...given, ...rest } }];
      }
      // read with the group it clips
      case "clipPath":
        return [];
      case "use": {
        const turned = turnedBy(attrs),
          moved = translated(attrs) ?? [
            Number(attrs.x ?? 0),
            Number(attrs.y ?? 0),
          ],
          parts = partsIn(
            ids.get(attrs.href.slice(1)),
            turned ? turnedOn(at, turned) : movedOn(at, moved),
            style,
            alone && !turned,
            new Map(),
          );
        return attrs.style
          ? [{ group: "g", attrs: { style: attrs.style }, clip: null, parts }]
          : parts;
      }
      case "mask":
        return [
          {
            group: tag,
            attrs: { ...own, id: nameIn(names, own.id) },
            clip: null,
            parts: inside(),
          },
        ];
      case "rect": {
        // an ink bent already has the clip it was bent in
        const { "clip-path": by, ...rest } = own,
          [its, read] = naming(rest, at, names);
        return [
          ...read,
          { rect: { ...given, ...its }, clips: clipsOf(by, at) },
        ];
      }
      case "filter":
        return [
          {
            filter: {
              ...element,
              attrs: { ...attrs, id: nameIn(names, attrs.id) },
            },
          },
        ];
    }
    const turned = turnedBy(attrs);
    if (turned) {
      const parts = inside(turnedOn(at, turned), false);
      return attrs.style
        ? [{ group: tag, attrs: { style: attrs.style }, clip: null, parts }]
        : parts;
    }
    const moved = translated(attrs),
      from = moved ? movedOn(at, moved) : at;
    // a piece of a cut that is only moved along
    if (moved && attrs.style)
      return [
        {
          group: tag,
          attrs: { style: attrs.style },
          clip: null,
          parts: inside(from),
        },
      ];
    if (moved || attrs.id !== undefined) {
      const cell = alone && (ringed || copies.has(element)),
        parts = inside(from, alone && !cell);
      return cell && parts.every(canCopy)
        ? [{ of: element, at: from, parts }]
        : parts;
    }
    if (own.ring !== undefined)
      return [
        {
          ring: true,
          parts: children.flatMap((c) =>
            partsIn(c, at, given, alone, names, true),
          ),
        },
      ];
    if (!Object.keys(own).length) return inside();
    const { "clip-path": by, ...others } = own,
      [rest, read] = naming(others, at, names),
      clips = clipsOf(by, at),
      last = clips.pop() ?? null;
    // one clipped to several is read as a group in a group
    const parts = clips.reduce(
      (parts, clip) => [{ group: "g", attrs: {}, clip, parts }],
      inside(),
    );
    return [...read, { group: tag, attrs: rest, clip: last, parts }];
  };
  const names = new Map();
  return root.children.flatMap((c) => partsIn(c, at, {}, true, names));
}

/** the parts of a drawing, read back from its SVG */
export const drawingParts = (svg) =>
  partsOf(elementsOf(svg), [0, 0], new Set(), () => "");

/* ── writing ── */
const attributes = (attrs, without = []) =>
  Object.entries(attrs)
    .map(([k, v]) => (without.includes(k) ? "" : ` ${k}="${v}"`))
    .join("");
const asWritten = ({ tag, attrs, children }) =>
  `<${tag}${attributes(attrs)}>${children.map(asWritten).join("")}</${tag}>`;
const grown = ([left, top, right, bottom], by) => [
  left - by,
  top - by,
  right + by,
  bottom + by,
];
const EVERYWHERE = [-Infinity, -Infinity, Infinity, Infinity],
  NOWHERE = [Infinity, Infinity, -Infinity, -Infinity];
const around = (p, q) => [
  Math.min(p[0], q[0]),
  Math.min(p[1], q[1]),
  Math.max(p[2], q[2]),
  Math.max(p[3], q[3]),
];
const within = (p, q) => [
  Math.max(p[0], q[0]),
  Math.max(p[1], q[1]),
  Math.min(p[2], q[2]),
  Math.min(p[3], q[3]),
];
const meets = (b, view) =>
  !(b[2] < view[0] || b[3] < view[1] || b[0] > view[2] || b[1] > view[3]);
const holds = (b, view) =>
  b[0] <= view[0] && b[1] <= view[1] && b[2] >= view[2] && b[3] >= view[3];
const shifted = (b, [dx, dy]) => [b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy];
/** how far past its outline a path may paint: SVG's mitre limit lets a sharp corner reach four times half its stroke's width */
const strokeReach = (attrs) =>
  2 *
  (attrs["stroke-width"] === GIVEN
    ? HAIRLINE
    : Number(attrs["stroke-width"] ?? 0));

/** whether a path's stroke is the seam under its fill, which closes the hairline between neighbours, and no line of a design */
const isSeam = (attrs) =>
  attrs.stroke !== undefined && attrs.stroke === attrs.fill;
/** the most of a shape's shorter side that its seam takes */
const SEAM_SHARE = 1 / 12;
/** a shape or a copy a wrap makes smaller than this across isn't written */
const SMALLEST = 0.1;
/** what a clip lies outside what it is of, so that neighbours overlap, unless it says more */
const OVERLAP = 0.25;
/** how far past its clip what it clips is kept in a wrap that is still to be bent, which may squeeze it, in page units */
const SQUEEZED = 8;
/** the same along a strip rolled at a scale: no more than 3 times it, as the scale is next to nothing at the centre */
const squeezedIn = (by) => Math.min(3 * SQUEEZED, SQUEEZED / by);
const tenth = (n) => Math.round(n * 10) / 10;
/** a line's attributes with its stroke scaled: its width to a tenth, or to a hundredth where it is `exact`, and its dashes */
function scaledStroke(attrs, by, exact) {
  if (attrs.stroke === undefined) return attrs;
  const { ...out } = attrs,
    to = exact ? hundredth : tenth;
  out["stroke-width"] = shortest(to(Number(attrs["stroke-width"] ?? 1) * by));
  for (const k of ["stroke-dasharray", "stroke-dashoffset"])
    if (attrs[k] !== undefined)
      out[k] = attrs[k]
        .split(" ")
        .map((n) => shortest(hundredth(n * by)))
        .join(" ");
  return out;
}
/** the attributes of a fill whose shorter side is `side` long on the page, its seam no more than a twelfth of that */
function withSeam(attrs, side) {
  const width = Number(attrs["stroke-width"]),
    most = Math.floor(side * SEAM_SHARE * 10 + 1e-6) / 10;
  if (most >= width) return attrs;
  const { stroke, "stroke-width": _, ...out } = attrs;
  return most > 0 ? { ...out, stroke, "stroke-width": shortest(most) } : out;
}
/** the most path data a cell can hold for which writing it out is tried where it could be reused: a reuse takes about half as much */
const SHORT = 110;
/** the box round a box moved by a matrix */
const boxMoved = ([x0, y0, x1, y1], m) =>
  [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ]
    .map(([x, y]) => apply(m, x, y))
    .reduce((b, [x, y]) => around(b, [x, y, x, y]), NOWHERE);

/** cells are alike when no point of one lies farther than this from the other's, moved, along or down the page */
const ALIKE = 0.03;
/** the most parts gone through to choose which of a group's cells are written once */
const TRIED = 100000;
/** what writing less takes, as counted: 3 for each character of path data written another way, and 1 for `MEASURED` of text measured */
const WRITTEN = 3,
  MEASURED = 50;

/** clip paths, each the data of its path, or of several that show what any of them holds, clipped to the one before it, so that
 *  what is clipped to the last is clipped to all; `ids` give their ids, and `outer` is an attribute that clips the first */
export const clipPaths = (clips, ids, outer = "") =>
  clips
    .map(
      (data, i) =>
        `<clipPath id="${ids[i]()}"${i ? ` clip-path="url(#${ids[i - 1]()})"` : outer}>${[
          data,
        ]
          .flat()
          .map((d) => `<path d="${d}"/>`)
          .join("")}</clipPath>`,
    )
    .join("");

/**
 * @param {string | { root: object, ids: Map<string, object> }} svg  the drawing, as a pattern node writes it, or read by
 *   elementsOf
 * @param {{
 *   move: (point: [number, number]) => [number, number],
 *   again?: (point: [number, number]) => [number, number],
 *   folding?: { reached: boolean },
 *   finest: number,
 *   box: [number, number, number, number],
 *   clip: string | string[] | null,
 *   newId: () => string,
 *   idLength?: number,
 *   written: (characters: number) => void,
 *   early?: (point: [number, number]) => [number, number],
 *   allowed?: { left: number, hiding: number },
 *   shows?: (box: [number, number, number, number], reach: number) => boolean,
 *   mending?: { covers: (box: number[]) => boolean, places: () => import('./underside.js').Places, move: (point: [number, number]) => [number, number], first?: ((point: [number, number]) => [number, number]) | null, last?: (point: [number, number]) => [number, number], count: (work: number) => void } | null,
 *   kept?: Map<string, object>,
 *   leftOut?: Array<"copies" | "sharing" | "repeats" | "hidden">,
 *   roll?: {
 *     long: number,
 *     later?: boolean,
 *     tall: number,
 *     alone: boolean,
 *     unseen: number,
 *     farthest: number,
 *     went: { least: number, most: number, near: number },
 *     first: ((point: [number, number]) => [number, number]) | null,
 *     last: (point: [number, number]) => [number, number],
 *     lower: (point: [number, number]) => [number, number],
 *     scaleAt: (x: number, y: number) => number,
 *     step: (by: [number, number]) => number[],
 *     stepText: (by: [number, number]) => string,
 *     copied: () => void,
 *     region: Array<Array<string | number>>,
 *   },
 *   thicken?: (parts: object[], fit: { tolerance: number, step: number }) => object[],
 *   films?: Set<string>,
 *   at?: number[],
 *   insideOf?: (commands: Array<Array<string | number>>, filled: boolean, reach: number) => Array<Array<string | number>>,
 * }} options  `move` gives where a point on the page goes, and `again` the same where a point is only compared with one moved
 *   already, and `early` the same as `move` where one is moved only to be compared; `folding.reached` is set by `move` for a point that comes to where the drawing is folded; `finest`, the smallest
 *   length `move` varies over; `box`, [left, top, right, bottom], what shows; `clip`, path data to clip the bent drawing to,
 *   a list of them, to be clipped to each, or null; `newId` makes an id, about `idLength` long; `written` is told how many characters of path data are written, each
 *   line's once; `allowed` is what may still be spent in all the drawing to write it small, which is taken from; `shows`,
 *   whether anything in a box, with `reach` round it, is moved to where it can be seen: a path or a cell that isn't is left out
 *   before it is bent; `mending`, where `move` folds the drawing, is what painting fills whole there takes: the `places`
 *   it turns over, whether what was measured for them `covers` a box, and a `move` and a `count`, which throw where no
 *   more may be done; `kept` holds what is bent for the other films of the drawing, bent alike; `leftOut`, for tests, names
 *   savings not to make; `roll` is given when `move` holds a wrap: the drawing is a strip, `long` and `tall`, its bottom edge at
 *   height 0. `alone` says that nothing else bends it, `lower` is `move` with what lies far out of sight brought nearer, `went` how far along
 *   the strip it has taken what it rolls, and how near the bottom edge. Where moves come before the wrap, `first` is those alone, what they leave being cut at the
 *   strip's ends, and `last` the rest of `lower`; `farthest` the height past which a cell is written by itself, to be brought down to `unseen`,
 *   `scaleAt` how much larger a place in the strip is drawn, `step` the matrix on the page that a step in the strip is and
 *   `stepText` the same as an SVG transform, `copied` is told of each copy, and `region` is what a shape that covers
 *   the strip is written as; `thicken` gives the drawing's parts with those that a thicken makes in place of its own, which
 *   are bent already;
 *   `films` holds
 *   the ids of the masks and filters in the other pieces of a cut, bent before.
 *   In a piece of a cut, `insideOf(commands, filled, reach)` gives what of an outline, and `reach` page units round it once it is
 *   bent, can show in the piece
 * @returns {string}  SVG, "" when nothing shows
 */
export function bendDrawing(
  svg,
  {
    move,
    again = move,
    folding = { reached: false },
    finest,
    box,
    clip,
    newId,
    idLength = 8,
    written,
    early = move,
    allowed = allowance(),
    shows = () => true,
    mending = null,
    kept = new Map(),
    leftOut = [],
    roll = null,
    thicken = (parts) => parts,
    films = new Set(),
    at = [0, 0],
    insideOf = null,
  },
) {
  /** takes work done to write less from what is allowed for it: whether any is left */
  const spend = (work) => {
    allowed.left -= work;
    return allowed.left > 0;
  };
  const saves = (what) => allowed.left > 0 && !leftOut.includes(what);
  const fit = fitOf(finest);
  const [left, top] = box.map((n) => Math.floor(n) - 1),
    [right, bottom] = box.slice(2).map((n) => 1 - Math.floor(-n)),
    // what a film's mask, plate and filter cover
    whole = ` x="${left}" y="${top}" width="${right - left}" height="${bottom - top}"`,
    BOX = ["x", "y", "width", "height"];
  /** the ids of the masks something shows in: an ink with any other shows nothing */
  const masks = new Set(),
    // and of those read so far that nothing shows in
    nothing = new Set();

  /* ── bending ── */
  /** where `to` takes a point, for a path that reaches `reach` past its outline. One moved farther outside what shows than its
   *  longer side, and `reach` more, is held at that distance, out of sight, and the outline isn't followed beyond. Dashes
   *  are measured along a line, so a dashed one is followed wherever it goes */
  // a wrap alone sends nothing far off, and what it bends may be seen whole where it is reused
  const held = (to, reach, dashed) =>
    dashed || roll?.alone ? to : heldIn(box, to, reach);
  const isDashed = ({ attrs }) => "stroke-dasharray" in attrs;
  const seenPast = (part) => strokeReach(part.attrs) + 0.5;
  /** what is kept of a path, from its outline, its place and how far it is followed out of sight */
  const keyOf = (part) => `${part.at} ${part.d} ${followed(part)}`;
  /** how far it is followed, and in the strip of a wrap how it is rolled */
  const followed = (part) =>
    `${seenPast(part)} ${isDashed(part)}${roll ? ` ${part.round}` : ""}${roll && part.clips ? ` clip ${part.edge}` : ""}${part.bounds ? ` ${part.bounds}` : ""}${part.far ? " far" : ""}`;
  /**
   * A path bent: its `lines`, each with its `segments` and the box of its points; whether it comes to a fold; and `points`,
   * each point followed beside where it went
   */
  const bend = (part, by) => {
    const key = keyOf(part);
    if (!kept.has(key)) {
      const to = held(by, seenPast(part), isDashed(part)),
        points = [];
      folding.reached = false;
      const went = roll?.first && roll.went,
        isPast = (least, most) => least < -EDGE || most > roll.long + EDGE;
      let moved;
      if (went)
        Object.assign(went, {
          least: Infinity,
          most: -Infinity,
          near: -Infinity,
        });
      // one that begins past an end of the strip most likely stays past it
      if (went && isPast(part.strip[0], part.strip[2]))
        moved = cutAtEnds(part, by);
      else {
        moved = movePath(
          commandsOf(part),
          (p) => {
            const q = to(p);
            points.push(p, q);
            return q;
          },
          fit,
        );
        if (went && isPast(went.least, went.most)) moved = cutAtEnds(part, by);
      }
      const lines = moved.map(({ segments, points, closed }) => {
        const b = [...NOWHERE];
        for (const [x, y] of points) {
          b[0] = Math.min(b[0], x);
          b[1] = Math.min(b[1], y);
          b[2] = Math.max(b[2], x);
          b[3] = Math.max(b[3], y);
        }
        return { segments, closed, box: b };
      });
      // one that `by` doesn't record is taken to show
      const isOut = went && went.near > -Infinity && went.near <= roll.unseen;
      kept.set(key, { lines, folded: folding.reached, points, isOut });
    }
    return kept.get(key);
  };
  /** the lines of a path that comes past an end of the strip: bent by the moves before the wrap, cut there, and rolled */
  const cutAtEnds = (part, by) => {
    const { first: before, last } = by === mending?.move ? mending : roll,
      filled = part.clips || part.flat.fill !== "none",
      past = part.clips || !filled ? OVERLAP / part.by : 0,
      // what lies far out of the strip is held there: the farther out, the larger it would be drawn and the closer it is followed
      strip = [0, roll.unseen, roll.long, 0],
      first = movePath(
        commandsOf(part),
        isDashed(part) ? before : heldIn(strip, before, 2 * roll.long),
        {
          ...fit,
          tolerance: TOLERANCE / Math.max(1, part.by),
        },
      ),
      isAll = (test) =>
        first.every(({ points }) => points.every(([x]) => test(x)));
    if (isAll((x) => x <= -past) || isAll((x) => x >= roll.long + past))
      return [];
    const commands = first.flatMap(({ segments, closed }) => [
      ["M", ...segments[0][0]],
      ...segments.map((s) => [
        s.length === 2 ? "L" : "C",
        ...s.slice(1).flat(),
      ]),
      ...(closed ? [["Z"]] : []),
    ]);
    return movePath(
      cutTo(commands, [-past, -Infinity, roll.long + past, Infinity], filled),
      held(last, seenPast(part), isDashed(part)),
      fit,
    );
  };
  const bentOf = (part, by = move) => {
    if (roll) fitted(part);
    part.bent ??= bend(part, roll && by === move ? rolling : by);
    return part.bent;
  };
  const movedBy = (lines, by) =>
    lines.map((line) => ({
      ...line,
      like: line,
      segments: undefined,
      data: undefined,
      told: undefined,
      by,
      box: shifted(line.box, by),
    }));
  /**
   * Whether a fill holds a fold that its outline doesn't come to. What it holds can be carried out past its outline there, as
   * the middle of a strong fisheye is
   */
  const holdsFold = (part) => {
    if (!mending || part.attrs.fill === "none") return false;
    if (part.holdsFold === undefined)
      try {
        part.holdsFold = comesTo(mending.places(), boxOf(commandsOf(part)));
      } catch (e) {
        // no more may be done
        if (e.constructor !== Error) throw e;
        part.holdsFold = false;
      }
    // asked last, as most come to no fold and needn't be bent where one like them is
    return part.holdsFold && !bentOf(part, early).folded;
  };
  const asData = (commands) => commands.map((c) => c.join(" ")).join("");
  const isFolded = (part) => bentOf(part).folded || holdsFold(part);
  /**
   * The parts of a fill a fold lays double, as paths of their own to paint over the fill's (partsOver): none when it comes to no
   * fold or needs none. Where they can't be made they are left out, and the fold shows what is under it
   */
  const oversOf = (part) => {
    if (part.overs) return part.overs;
    part.overs = [];
    if (!mending || part.attrs.fill === "none") return part.overs;
    const { first, by } = bentOf(part),
      { at, attrs } = part;
    if (!isFolded(part)) return part.overs;
    if (first) {
      part.overs = oversOf(first).map(({ bent }) => ({
        at,
        attrs,
        bent: { lines: movedBy(bent.lines, by) },
      }));
      return part.overs;
    }
    // clips of many cells may be one outline in the strip, wherever each is counted from
    const home = roll ? [0, 0] : at,
      both = attrs.stroke === undefined,
      // a cell may be drawn again where more of it shows
      seen = part.inCell ? null : box,
      key = `over ${both} ${!seen} ${roll ? `${asData(commandsOf(part))} ${followed(part)}` : keyOf(part)}`;
    try {
      if (!kept.has(key)) {
        kept.set(key, []);
        const commands = commandsOf(part);
        kept.set(
          key,
          partsOver(
            {
              commands,
              box: boxOf(commands),
              bent: bentOf(part).lines.flatMap((line) =>
                straightLines(segmentsOf(line)),
              ),
              seen,
            },
            mending.places(),
            home,
            both,
            mending.count,
          ),
        );
      }
      // in a strip, the part it is of is ready to be rolled, and so is it
      const { flat, by, side, strip, round, bounds, far, clips, edge } = part,
        ready = { flat, by, side, strip, round, bounds, far, clips, edge },
        overs = kept
          .get(key)
          .map((d) => ({ ...(roll ? ready : {}), d, at: home, attrs }));
      for (const over of overs)
        for (const line of bentOf(over, mending.move).lines) line.mends = true;
      part.overs = overs;
    } catch (e) {
      // one couldn't be cut out, or no more may be done
      if (e.constructor !== Error) throw e;
    }
    return part.overs;
  };
  const segmentsOf = (line) => {
    line.segments ??= line.like.segments.map((s) =>
      s.map(([x, y]) => [x + line.by[0], y + line.by[1]]),
    );
    return line.segments;
  };

  /* ── cells that bend alike ── */
  /** whether a path can come to where it is seen, bent. A cell is bent whole, as those like it may show what it doesn't */
  const comes = (part) => {
    if (roll) fitted(part);
    part.comes ||=
      part.bent !== undefined ||
      shows(
        boxOf(commandsOf(part)),
        strokeReach(part.flat ?? part.attrs) + 0.5,
      );
    return part.comes;
  };
  const pathsIn = (parts) =>
    parts.flatMap((p) =>
      p.rect || p.filter
        ? []
        : p.d !== undefined
          ? [p]
          : [...(p.clip ?? []), ...pathsIn(p.parts)],
    );
  /**
   * How far a path is moved from where the same one, bent already, was, [least across, least down, most across, most down] of
   * its points, or null when they aren't all moved alike, or one comes to a fold and the other doesn't
   */
  const shiftOf = (first, part) => {
    const key = `${first.at} to ${keyOf(part)}`;
    if (!kept.has(key)) {
      const to = held(again, seenPast(part), isDashed(part)),
        { points, folded } = bentOf(first, early),
        dx = part.at[0] - first.at[0],
        dy = part.at[1] - first.at[1];
      let by = [...NOWHERE];
      folding.reached = false;
      for (let i = 0; by && i < points.length; i += 2) {
        const [x, y] = to([points[i][0] + dx, points[i][1] + dy]),
          u = x - points[i + 1][0],
          v = y - points[i + 1][1];
        by = around(by, [u, v, u, v]);
        if (by[2] - by[0] > 2 * ALIKE || by[3] - by[1] > 2 * ALIKE) by = null;
      }
      kept.set(key, folding.reached === folded ? by : null);
    }
    return kept.get(key);
  };
  // the cells bent so far, by what they are drawn from: those whose points `probes` land alike are looked at closely, found by
  // the first two, which are far apart
  const bentCells = new Map();
  /** whether points are all moved alike from where others are */
  const landAlike = (from, to) => {
    const [dx, dy] = [to[0][0] - from[0][0], to[0][1] - from[0][1]];
    return to.every(
      ([x, y], i) =>
        Math.abs(x - from[i][0] - dx) <= 2 * ALIKE &&
        Math.abs(y - from[i][1] - dy) <= 2 * ALIKE,
    );
  };
  /** bends a cell, or finds one bent before that is the same but for its place: `cell.like` and `cell.by`, itself and [0, 0] */
  const bendCell = (cell) => {
    if (cell.like) return;
    [cell.like, cell.by] = [cell, [0, 0]];
    // no two cells of a strip that something else bends too are alike
    if (roll || !saves("copies")) return;
    try {
      findAlike(cell);
    } catch {
      // a point out of sight that has nowhere to go: it is refused where it is drawn, if it is
    }
  };
  /**
   * Whether all of where a cell folds is known. Past the edges of what is measured it isn't: the part of the cell that is seen
   * is right, but a copy may be seen where this one isn't
   */
  const isMeasured = (cell) => {
    cell.measured ??=
      !mending || cell.paths.every((p) => mending.covers(boxOf(commandsOf(p))));
    return cell.measured;
  };
  const findAlike = (cell) => {
    if (!bentCells.has(cell.of)) {
      const points = cell.paths.flatMap((p) =>
        bentOf(p, early).points.filter((_, i) => i % 2 === 0),
      );
      let far = points[0],
        most = -1;
      for (const p of points) {
        const [dx, dy] = [p[0] - points[0][0], p[1] - points[0][1]];
        if (dx * dx + dy * dy > most) [far, most] = [p, dx * dx + dy * dy];
      }
      bentCells.set(cell.of, {
        probes: [
          points[0],
          far,
          ...[1, 2, 3, 4].map((k) => points[((k * points.length) / 5) | 0]),
        ].map(([x, y]) => [x - cell.at[0], y - cell.at[1]]),
        found: new Map(),
      });
    }
    const { probes, found } = bentCells.get(cell.of);
    cell.probes = probes.map(([x, y]) =>
      again([x + cell.at[0], y + cell.at[1]]),
    );
    const [p, q] = cell.probes,
      // points of alike cells lie within twice ALIKE of where the other's do, so in the same square or the next
      [i, j] = [q[0] - p[0], q[1] - p[1]].map((n) =>
        Math.floor(n / (4 * ALIKE)),
      );
    // counted from the square itself: far off, one more than the number of a square is the same number
    for (const k of [-1, 0, 1])
      for (const l of [-1, 0, 1])
        for (const other of found.get(`${i + k} ${j + l}`) ?? []) {
          if (!spend(1)) return;
          if (!landAlike(other.probes, cell.probes)) continue;
          if (!isMeasured(other)) continue;
          // outlines that land alike don't say that a fold inside them does
          if (other.paths.some(holdsFold) || cell.paths.some(holdsFold))
            continue;
          let by = NOWHERE;
          const alike = cell.paths.every((path, n) => {
            if (!saves("copies")) return false;
            const shifts = [shiftOf(other.paths[n], path)],
              overs = shifts[0] ? oversOf(other.paths[n]) : [];
            // what a fold lays double in one has to land as it does in the other
            for (const over of overs)
              shifts.push(shiftOf(over, { ...over, at: path.at }));
            return shifts.every((shift) => {
              if (shift) by = around(by, shift);
              return (
                shift &&
                by[2] - by[0] <= 2 * ALIKE &&
                by[3] - by[1] <= 2 * ALIKE
              );
            });
          });
          if (!alike) continue;
          cell.like = other;
          cell.by = [(by[0] + by[2]) / 2, (by[1] + by[3]) / 2];
          cell.paths.forEach((path, n) => {
            const { lines, folded } = bentOf(other.paths[n], early);
            path.bent = {
              folded,
              first: other.paths[n],
              by: cell.by,
              lines: movedBy(lines, cell.by),
            };
          });
          return;
        }
    const here = `${i} ${j}`;
    if (!found.has(here)) found.set(here, []);
    found.get(here).push(cell);
  };

  /* ── path data ── */
  const whole10 = ([x, y]) => [Math.round(x * UNIT), Math.round(y * UNIT)];
  const backwards = (segments) =>
    segments.map((s) => s.slice().reverse()).reverse();
  /** a line's data and the points it starts and ends at, in tenths; `turned`, drawn the other way round */
  const dataOf = (line, view, turned, whole = false) => {
    // asked for again with each way of writing the drawing that is tried
    const { last } = line;
    if (last && last.view === view && last.turned === turned) return last.data;
    const data = dataIn(line, view, turned, whole);
    line.last = { view, turned, data };
    return data;
  };
  const dataIn = (line, view, turned, whole) => {
    line.data ??= new Map();
    // the other way round a line may take a few characters more: what counts is what it takes as it is
    if (turned && !whole && !line.told) dataOf(line, view, false);
    const key = `${view} ${turned}`;
    if (!line.data.has(key)) {
      const segments = turned ? backwards(segmentsOf(line)) : segmentsOf(line),
        full = writePath(
          { segments, closed: line.closed },
          { places: PLACES, ...(view ? { view } : {}) },
        );
      let text = full;
      // each line's data counts once as it is seen, as it would be written alone; any other is written to save
      if (whole || line.told) spend(WRITTEN * text.length);
      else {
        line.told = true;
        if (!line.mends) written(text.length);
        else
          try {
            mending.count(WRITTEN * text.length);
          } catch {
            text = "";
          }
      }
      const start = text && whole10(segments[0][0]);
      line.data.set(key, {
        text: text.replace(FIRST, ""),
        first: text.slice(0, FIRST.exec(text)?.[0].length ?? 0),
        start,
        end: text && (line.closed ? start : whole10(segments.at(-1).at(-1))),
      });
    }
    return line.data.get(key);
  };
  /** lines' data one after another, each begun from where the last ended where that is shorter */
  const join = (list) => {
    let out = "",
      last = null;
    for (const one of list) {
      const { text, first, start, end } = one;
      if (!first) continue;
      // the step from where the same line ended before is the same
      if (last && one.after !== last) {
        one.after = last;
        one.step = `m${joined([(start[0] - last[0]) / UNIT, (start[1] - last[1]) / UNIT])[0]}`;
      }
      out += (last && one.step.length < first.length ? one.step : first) + text;
      last = end;
    }
    return out;
  };
  /** a path's lines that show in a view, as data */
  const shownIn = (part, view) => {
    if (roll && isLost(part)) return [];
    const seen = grown(view, seenPast(part));
    return bentOf(part).lines.filter(
      (line, i) =>
        (part.wanted?.[i] ?? true) &&
        meets(line.box, seen) &&
        !(roll && isSmall(line.box)),
    );
  };

  /* ── shapes ──
     What a group holds is listed in the order it is painted: `{ part, lines, overs, box }`, a path, `overs` what is
     painted over it, each `{ over, lines }`; `{ cell, held, box }`, a cell with
     its own list; and `{ node, box }`, anything else, written. `box` is all it paints */
  const listOf = (parts, view) =>
    parts.flatMap((part) => {
      if (part.of) {
        if (!part.paths) {
          part.paths = pathsIn(part.parts);
          for (const path of part.paths) path.inCell = true;
        }
        if (!part.paths.some(comes)) return [];
      } else if (part.d !== undefined && !comes(part)) return [];
      if (part.d !== undefined) {
        const lines = shownIn(part, view),
          overs = oversOf(part).map((over) => ({
            over,
            lines: shownIn(over, view),
          })),
          all = [...lines, ...overs.flatMap((one) => one.lines)];
        if (!all.length) return [];
        const b = all.reduce((b, line) => around(b, line.box), NOWHERE);
        return [
          {
            part,
            lines,
            overs,
            view,
            box: grown(b, strokeReach(part.attrs) + TOLERANCE),
          },
        ];
      }
      if (part.of) {
        bendCell(part);
        const list = listOf(part.parts, view);
        if (!list.length) return [];
        const b = list.reduce((b, one) => around(b, one.box), NOWHERE);
        return [{ cell: part, held: list, box: b }];
      }
      const made = nodeOf(part, view);
      return made ? [made] : [];
    });
  /** whether a mask is the outline of a piece of a cut, or of a cell that holds one (pieces.js) */
  const isOutline = ({ parts }) =>
    parts.every(
      ({ attrs, d }) => d && (attrs.fill === "#fff" || "seam" in attrs),
    );
  /** the masks that are, by their ids, each with the box of what it shows */
  const closed = new Map();
  /** a group, a mask, a rectangle or a filter, as a node with the box it paints, or null when nothing in it shows */
  const nodeOf = (part, view) => {
    if (part.filter)
      return {
        box: EVERYWHERE,
        node: {
          text: () =>
            `<filter${attributes(part.filter.attrs, BOX)}${whole}>${part.filter.children.map(asWritten).join("")}</filter>`,
        },
      };
    if (part.rect) {
      const { mask } = part.rect;
      if (mask && !masks.has(named(mask))) return null;
      const attrs = Object.fromEntries(
        Object.entries(part.rect).filter(([k]) => !BOX.includes(k)),
      );
      const clips = part.clips.map((clip) =>
        clipData(outlinesOf(clip, view), view),
      );
      if (!clips.every((data) => data.some(Boolean))) return null;
      const ids = clips.map(naming),
        node = { tag: "rect", text: whole, attrs };
      if (clips.length) {
        node.outer = () => "";
        node.open = () => clipPaths(clips, ids, node.outer());
        node.clip = () => ` clip-path="url(#${ids.at(-1)()})"`;
      }
      return { box: EVERYWHERE, node };
    }
    if (part.group === "mask") {
      const children = drawn(part.parts, view);
      if (!children.length) {
        nothing.add(part.attrs.id);
        return null;
      }
      masks.add(part.attrs.id);
      const one = {
        box: EVERYWHERE,
        node: {
          tag: "mask",
          attrs: () => attributes(part.attrs, BOX) + whole,
          children,
        },
      };
      if (isOutline(part)) {
        const shown = listOf(part.parts, view);
        closed.set(part.attrs.id, {
          one,
          box: shown.reduce((b, { box }) => around(b, box), NOWHERE),
        });
      }
      return one;
    }
    // a piece whose outline is out of sight
    if (nothing.has(named(part.attrs.mask))) return null;
    if (!part.clip) {
      const mask = closed.get(named(part.attrs.mask)),
        // an outline shows no more than it holds
        children = drawn(part.parts, mask ? within(view, mask.box) : view);
      if (children.length)
        return {
          box: mask?.box ?? EVERYWHERE,
          node: {
            tag: part.group,
            attrs: () => attributes(part.attrs),
            children,
          },
        };
      if (mask) mask.one.hidden = true;
      return null;
    }
    // a clip shows what any path in it holds, so what is painted over a shape stands there beside it
    const outlines = outlinesOf(part.clip, view),
      b = outlines
        .flatMap(({ lines }) => lines)
        .reduce((b, line) => around(b, line.box), NOWHERE),
      // a clip shows no more than its outline holds
      children = outlines.length ? drawn(part.parts, within(view, b)) : [];
    if (!children.length) return null;
    const data = clipData(outlines, view);
    return {
      box: grown(b, TOLERANCE),
      node: clipped(data, part.group, part.attrs, children),
    };
  };
  /** the paths of a clip that show, each with its lines, and what is painted over them */
  const outlinesOf = (clip, view) =>
    clip
      .flatMap((path) => [path, ...oversOf(path)])
      .map((path) => ({ path, lines: shownIn(path, view) }))
      .filter(({ lines }) => lines.length);
  /** the data of each of a clip's paths */
  const clipData = (outlines, view) =>
    outlines
      .map(({ path, lines }) =>
        join(lines.map((line) => dataOf(line, seenIn(path, view), false))),
      )
      .filter((d, i) => d || i === 0);
  const seenIn = (part, view) => {
    // dashes are measured along the whole of a line, so it is written whole; and so is one drawn again elsewhere
    if (isDashed(part) || view === EVERYWHERE) return null;
    if (part.seen?.view !== view || part.seen.attrs !== part.attrs)
      part.seen = {
        view,
        attrs: part.attrs,
        box: grown(view, seenPast(part)),
      };
    return part.seen.box;
  };
  /** nodes in a group clipped to paths, by their data, and itself clipped to what all of it is, `outer`, if anything. Its id is made as
   *  it is written */
  const clipped = (data, tag, attrs, children) => {
    const id = naming(),
      node = {
        tag,
        outer: () => "",
        open: () => clipPaths([data], [id], node.outer()),
        attrs: () => `${attributes(attrs)} clip-path="url(#${id()})"`,
        children,
      };
    return node;
  };
  // whether what is written now is only measured, and needs no ids of its own
  let measuring = false;
  const STAND_IN = "0".repeat(idLength);
  const naming = () => {
    let id;
    return () => {
      if (measuring) return id ?? STAND_IN;
      id ??= newId();
      return id;
    };
  };

  const commandsOf = (part) => {
    part.commands ??= placed(pathCommands(part.d), part.at);
    return part.commands;
  };
  const flat = (list) =>
    list.flatMap((one) => (one.cell ? flat(one.held) : [one]));
  /** marks the shapes of a list that later ones hide. The same shapes, in another cell say, get the same answer */
  const findHidden = (list, { alone = false } = {}) => {
    if (!saves("hidden")) return;
    // of a piece of a cut, what lies outside the piece neither shows nor has to be hidden
    const shownOf = ({ part }) =>
      insideOf && !alone && !isDashed(part) && !isFolded(part)
        ? insideOf(
            commandsOf(part),
            part.attrs.fill !== "none",
            strokeReach(part.attrs),
          )
        : commandsOf(part);
    const shapes = flat(list)
      .filter((one) => one.part)
      .map((one) => ({ one, commands: shownOf(one) }))
      .filter(({ one, commands }) => {
        // what a thicken made has no path data, only its lines
        const outside = !commands.length && one.part.d !== "";
        if (outside) one.hidden = true;
        return !outside;
      })
      .map(({ one, commands }) => ({
        one,
        commands,
        // a shape that comes to a fold neither hides nor is hidden, nor is the ground
        seals:
          isSealed(one.part.flat ?? one.part.attrs) &&
          !isFolded(one.part) &&
          !holds(one.box, box),
      }));
    const key = `hidden ${alone} ${shapes
      .map(({ one: { part }, seals }) => `${seals} ${part.at} ${part.d}`)
      .join(";")}`;
    if (!spend(shapes.length)) return;
    if (!kept.has(key))
      kept.set(
        key,
        hiddenShapes(
          shapes.map(({ commands, seals }) => ({ commands, seals })),
          allowed,
        ),
      );
    kept.get(key).forEach((hidden, i) => {
      shapes[i].one.hidden = hidden;
    });
  };

  /** which way a fill's outline has to be drawn to share a path: as it is (false) or the other way round, or null for neither */
  const wayOf = (part) => {
    if (part.attrs.fill === "none") return false;
    if (part.way === undefined) part.way = wayRound(part);
    return part.way;
  };
  const wayRound = (part) => {
    const key = `round ${part.d}`;
    if (!kept.has(key)) {
      const commands = pathCommands(part.d),
        turns = [];
      try {
        const round = oneWayRound(commands, (work) => {
          if (!spend(work)) throw new Error("no more may be spent");
        });
        if (round) turns.push(round !== commands);
      } catch {
        // nothing left to spend: the shape keeps a path of its own
      }
      kept.set(key, turns[0] ?? null);
    }
    return kept.get(key);
  };
  const styles = new WeakMap();
  const styleOf = (attrs) => {
    if (!styles.has(attrs)) styles.set(attrs, attributes(attrs));
    return styles.get(attrs);
  };
  /** the nodes that draw a list: its paths, shared where they can be, and what else it holds */
  const nodesOf = (list) => {
    const shapes = list.filter((one) => !one.hidden);
    spend(shapes.length);
    const paths = sharedPaths(
      shapes.map(({ part, box: b }) => {
        const shares =
          part &&
          saves("sharing") &&
          mayShare(part.attrs) &&
          (part.attrs.fill === "none" ||
            (!isFolded(part) && wayOf(part) !== null));
        return { style: shares ? styleOf(part.attrs) : null, box: b };
      }),
      spend,
    );
    return paths.flatMap((places) => {
      const first = shapes[places[0]],
        { node, part } = first;
      if (node) return [node];
      // a shape with a path of its own, and nothing painted over it, is written the same each time
      if (places.length === 1 && !first.overs.length) {
        const { lines, view } = first;
        first.d ??= join(
          lines.map((line) =>
            dataOf(line, seenIn(part, view), false, view === EVERYWHERE),
          ),
        );
        return first.d ? [{ d: first.d, attrs: part.attrs }] : [];
      }
      const names = new Set(),
        data = [];
      for (const { part, lines, view } of places.map((k) => shapes[k])) {
        if (saves("repeats")) {
          part.name ??= outlineName(commandsOf(part));
          if (names.has(part.name)) continue;
          names.add(part.name);
        }
        const turned = wayOf(part) === true;
        for (const line of lines)
          data.push(
            dataOf(line, seenIn(part, view), turned, view === EVERYWHERE),
          );
      }
      const { overs, view } = shapes[places[0]],
        laid = overs.map(({ over, lines }) =>
          lines.map((line) =>
            dataOf(line, seenIn(over, view), false, view === EVERYWHERE),
          ),
        );
      // a path has no fade or blend of its own (a group says them), so its parts are faded and multiplied as one
      return [data, ...laid]
        .map(join)
        .filter(Boolean)
        .map((d) => ({ d, attrs: part.attrs }));
    });
  };

  /* ── which cells are written once ── */
  const place = (n) => String(hundredth(n));
  /**
   * The nodes that draw parts in a view. Cells that bend alike are written once and reused, or written out so that their
   * shapes can share paths with others: whichever is shorter
   */
  const drawn = (parts, view) => {
    if (roll?.alone && saves("copies")) return rolled(parts, view);
    const list = listOf(
      parts.flatMap((p) => (p.ring ? p.parts : [p])),
      view,
    );
    if (!list.length) return [];
    findHidden(list);
    const sets = new Map();
    for (const one of list)
      if (one.cell) {
        const { like } = one.cell;
        if (!sets.has(like)) sets.set(like, []);
        sets.get(like).push(one);
      }
    // a cell that later copies are drawn from, whole but for what none of them shows
    const defined = new Map();
    const definition = (like) => {
      if (!defined.has(like)) {
        const users = sets.get(like),
          [{ cell }] = users;
        const wants = (path, same) => {
          const seen = grown(view, seenPast(path));
          path.wanted = path.bent.lines.map((_, k) =>
            users.some((u) => meets(same(u.cell).bent.lines[k].box, seen)),
          );
        };
        cell.paths.forEach((path, n) => {
          wants(path, (c) => c.paths[n]);
          oversOf(path).forEach((over, k) => {
            wants(over, (c) => oversOf(c.paths[n])[k]);
          });
        });
        const own = listOf(cell.parts, EVERYWHERE);
        for (const path of cell.paths) {
          path.wanted = undefined;
          for (const over of oversOf(path)) over.wanted = undefined;
        }
        // its copies show other parts of it
        findHidden(own, { alone: true });
        defined.set(like, { children: nodesOf(own), id: naming(), cell });
      }
      return defined.get(like);
    };
    /** the nodes with the cells of `once` written once */
    const build = (once) => {
      const begun = new Set();
      return nodesOf(
        list.flatMap((one) => {
          if (!one.cell) return [one];
          const { like, by } = one.cell;
          if (!once.has(like)) return flat(one.held);
          const { children, id, cell } = definition(like);
          if (!begun.has(like)) {
            begun.add(like);
            return [
              {
                box: one.box,
                node: { tag: "g", attrs: () => ` id="${id()}"`, children },
              },
            ];
          }
          const [x, y] = by.map((n, k) => place(n - cell.by[k]));
          return [
            {
              box: one.box,
              node: {
                text: () =>
                  `<use href="#${id()}"${x === "0" ? "" : ` x="${x}"`}${y === "0" ? "" : ` y="${y}"`}/>`,
              },
            },
          ];
        }),
      );
    };
    const repeated = [...sets.keys()].filter(
      (like) => sets.get(like).length > 1,
    );
    if (!repeated.length) return build(new Set());
    let tried = 0;
    const measured = (once) => {
      tried += list.length;
      const nodes = build(once);
      measuring = true;
      const size = asText(nodes, true).length;
      measuring = false;
      spend(list.length + Math.floor(size / MEASURED));
      return { once, nodes, size };
    };
    const all = measured(new Set(repeated)),
      none = measured(new Set());
    let best = none.size < all.size ? none : all;
    for (const like of repeated) {
      if (tried > TRIED || !saves("copies")) break;
      const once = new Set(best.once);
      if (!once.delete(like)) once.add(like);
      const other = measured(once);
      if (other.size < best.size) best = other;
    }
    return best.nodes;
  };

  /* ── a wrap ── */
  const isSmall = (b) => Math.max(b[2] - b[0], b[3] - b[1]) < SMALLEST;
  /**
   * Says of each path whether it goes round, as a lattice's cells do: what doesn't is cut at the strip's ends. And what clips
   * it: `bounds` is the box round that. The mask of a piece of a cut clips what it is of too
   */
  const outlined = new Map();
  const boxOfParts = (parts) =>
    parts.map((c) => boxOf(commandsOf(c))).reduce(around, NOWHERE);
  const goesRound = (parts, round, bounds = null) => {
    for (const p of parts) {
      if (p.group === "mask" && isOutline(p)) {
        for (const c of p.parts) c.outline = c.attrs.fill === "#fff";
        outlined.set(`url(#${p.attrs.id})`, boxOfParts(p.parts));
      }
      const clips = [
        ...(p.clip ? [boxOfParts(p.clip)] : []),
        ...(outlined.has(p.attrs?.mask) ? [outlined.get(p.attrs.mask)] : []),
      ];
      if (p.d !== undefined) Object.assign(p, { round, bounds });
      if (p.of) p.bounds = bounds;
      for (const c of p.clip ?? []) Object.assign(c, { round, clips: true });
      if (p.parts)
        goesRound(
          p.parts,
          round || p.ring === true,
          clips.length ? clips.reduce(within, bounds ?? EVERYWHERE) : bounds,
        );
    }
  };
  /** how a path of the strip is moved */
  const rolling = roll && (roll.alone ? move : roll.lower);
  /**
   * Makes a path of the strip ready to be rolled: a line's stroke scaled, and what can't go round, what its clip hides and what is
   * far out of sight cut off
   */
  const fitted = (part) => {
    if (part.flat) return;
    part.flat = part.attrs;
    const b = boxOf(commandsOf(part)),
      by = roll.scaleAt((b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
    part.by = by;
    part.side = Math.min(b[2] - b[0], b[3] - b[1]) * by;
    part.whole = b;
    part.strip = part.bounds ? within(b, part.bounds) : b;
    part.far = part.strip[1] < roll.farthest;
    if (!part.round) {
      const covers = holds(b, [
        EDGE,
        EDGE - roll.tall,
        roll.long - EDGE,
        -EDGE,
      ]);
      if (covers && isBox(part.commands, b) && !part.clips) {
        part.bent = regionLines(roll.region);
        part.overs = [];
        part.holdsFold = false;
        return;
      }
      // with moves before the wrap it is cut once they are made
      part.cut = !roll.first && (b[0] < -EDGE || b[2] > roll.long + EDGE);
    }
    if (!part.clips || by <= 0) {
      cutDown(part, b, by);
      // how far a piece runs under the next is a length on the page
      if ("seam" in part.attrs) return;
      // and so is how far one cut at the strip's end runs over it, where a bend is still to come
      if (roll.later && part.cut && part.outline) {
        part.attrs = {
          ...part.attrs,
          stroke: "#fff",
          "stroke-width": "2",
          seam: "",
        };
        return;
      }
      part.attrs = isSeam(part.attrs)
        ? withSeam(part.attrs, part.side)
        : scaledStroke(part.attrs, by, roll.alone && part.round);
      return;
    }
    // in a piece of a cut, one that comes past the strip's ends is cut there last, so that the cut stays where it is
    const last = part.cut && insideOf;
    if (!last) cutDown(part, b, by);
    // a clip lies as far outside its box once rolled as it does in the strip, but no more than its share of it; one with several
    // outlines has holes in it, which would be moved
    if (part.commands.filter(([letter]) => letter === "M").length === 1) {
      const { edge } = part,
        side = Math.min(b[2] - b[0], b[3] - b[1]) - 2 * edge,
        to = Math.max(OVERLAP, Math.min(edge, side * by * SEAM_SHARE));
      part.commands = stretched(part.commands, b, to / by - edge);
    }
    if (last) cutDown(part, b, by);
  };
  /** how far past its clip a path is kept: as far as its stroke could show, and as the clip is made larger */
  const pastClip = (part) =>
    strokeReach(part.flat) +
    1 +
    Math.max(1 / part.by, roll.later ? squeezedIn(part.by) : 0);
  const cutDown = (part, b, by) => {
    // dashes are counted from where a line begins, so a dashed one is cut only at the strip's ends
    const dashed = isDashed(part);
    let to = EVERYWHERE;
    if (part.cut) {
      const past =
        roll.later && part.bounds
          ? squeezedIn(by)
          : part.clips
            ? OVERLAP / by
            : 0;
      to = [-past, -Infinity, roll.long + past, Infinity];
    }
    if (roll.alone && !dashed && (part.far || !part.round))
      to = within(to, [-Infinity, roll.unseen, Infinity, Infinity]);
    if (part.bounds && !dashed) {
      const clip = grown(part.bounds, pastClip(part));
      if (clip[0] <= clip[2] && clip[1] <= clip[3]) to = within(to, clip);
    }
    if (to[0] <= b[0] && to[1] <= b[1] && to[2] >= b[2] && to[3] >= b[3])
      return;
    if (to[0] > to[2] || to[1] > to[3]) return;
    part.commands = cutTo(commandsOf(part), to, part.attrs.fill !== "none");
  };
  /** whether an outline is the box round it */
  const isBox = (commands, [x0, y0, x1, y1]) =>
    commands.length === 5 &&
    commands.every(
      ([letter, x, y], i) =>
        letter === "MLLLZ"[i] &&
        (letter === "Z" || ((x === x0 || x === x1) && (y === y0 || y === y1))),
    );
  const regionLines = (commands) => ({
    folded: false,
    lines: movePath(commands, (p) => [...p], {
      tolerance: TOLERANCE,
      step: 1e9,
    }).map(({ segments, points, closed }) => ({
      segments,
      closed,
      box: points.reduce((b, [x, y]) => around(b, [x, y, x, y]), NOWHERE),
    })),
    points: [],
  });
  /** whether some of a cell is cut off, at an end of the strip or by a clip round the cell: none is drawn from it */
  const isCut = (cell) =>
    cell.paths.some(
      (p) =>
        p.cut ||
        (cell.bounds && !holds(grown(cell.bounds, pastClip(p)), p.whole)),
    );
  /** whether what a cell holds comes to the strip's bottom edge, and so to the centre, or is cut or brought nearer: no other row's is like it */
  const isAlone = (cell) => {
    if (cell.alone === undefined) {
      cell.paths ??= pathsIn(cell.parts);
      cell.paths.forEach(fitted);
      cell.alone =
        isCut(cell) ||
        cell.paths.some(
          (p) =>
            p.far ||
            p.strip[3] > -2 * EDGE ||
            // one that doesn't go round is cut where the strip goes out of sight (cutDown)
            (!p.round && p.strip[1] < roll.unseen),
        );
    }
    return cell.alone;
  };
  /** whether all of a path is brought nearer: none of it can be seen */
  const isLost = (part) => {
    fitted(part);
    return (
      (part.far || !part.round) &&
      part.strip[3] <= roll.unseen &&
      // the moves before the wrap may bring it in
      (!roll.first || bentOf(part).isOut)
    );
  };
  const showsRolled = (part) => {
    if (part.d !== undefined) return comes(part);
    if (!part.of) return true;
    part.paths ??= pathsIn(part.parts);
    return part.paths.some(comes);
  };
  const stepFrom = (from, to) => [to.at[0] - from.at[0], to.at[1] - from.at[1]];
  /** whether two rows hold the same cells in the same places, from the first of each */
  const isSameRow = (p, q) =>
    p.length === q.length &&
    p.every((cell, i) => {
      const [x, y] = stepFrom(stepOrigin(p, cell), stepOrigin(q, q[i]));
      return (
        cell.of === q[i].of && Math.abs(x) <= ALIKE && Math.abs(y) <= ALIKE
      );
    });
  const stepOrigin = (row, cell) => ({ at: stepFrom(row[0], cell) });
  /** the lines of a path of one cell as those of another like it */
  const linesMoved = ({ lines, folded }, m) => ({
    folded,
    points: [],
    lines: lines.map((line) => {
      const segments = segmentsOf(line).map((s) =>
        s.map(([x, y]) => apply(m, x, y)),
      );
      return {
        segments,
        closed: line.closed,
        box: segments
          .flat()
          .reduce((b, [x, y]) => around(b, [x, y, x, y]), NOWHERE),
      };
    }),
  });
  /**
   * The nodes that draw parts of a strip that only a wrap bends. A cell is drawn from the first like it that is painted, which is
   * the farthest out and so the largest; and so is a row
   */
  const rolled = (parts, view) => {
    const rows = [],
      kinds = [];
    let tried = 0;
    for (const p of parts) {
      const all = p.ring ? p.parts : [p],
        shown = all.filter(showsRolled);
      if (!shown.length) continue;
      const row = { all, shown, kind: null };
      rows.push(row);
      if (!p.ring || all.length < 2 || !all.every((c) => c.of && !isAlone(c)))
        continue;
      row.kind = kinds.find(({ first }) => {
        tried += all.length;
        return first[0].at[1] <= all[0].at[1] && isSameRow(first, all);
      });
      if (!row.kind) {
        row.kind = { first: all, count: 0 };
        kinds.push(row.kind);
      }
      row.kind.count++;
    }
    if (!rows.length) return [];
    spend(tried);
    // what a cell is drawn from, whole
    const wholes = new Map();
    const wholeOf = (cell) => {
      if (!wholes.has(cell)) {
        for (const path of cell.paths) {
          path.comes = true;
          bentOf(path);
        }
        const list = listOf(cell.parts, EVERYWHERE);
        findHidden(list);
        const children = nodesOf(list);
        takesSeams(children);
        wholes.set(cell, {
          id: naming(),
          children,
          side: seamSide(cell.paths),
          box: list.reduce((b, one) => around(b, one.box), NOWHERE),
        });
      }
      return wholes.get(cell);
    };
    /** a copy; `seams` is what its seams were like where it is drawn from, as seamAt takes it */
    const reuse = (id, from, to, box, seen, seams) => {
      const by = stepFrom(from, to),
        m = roll.step(by),
        size = sizeOf(m),
        b = boxMoved(box, m);
      if (isSmall(b) || !meets(b, seen)) return [];
      const node = {
        size,
        seams,
        seam: seamAt(seams, size),
        own: "",
        text: () => {
          if (!measuring) roll.copied();
          return `<use href="#${id()}" transform="${roll.stepText(by)}"${node.own}/>`;
        },
      };
      return [{ box: b, node }];
    };
    /** what is drawn from elsewhere, where it is first drawn */
    const begin = (id, children, box, seams) => ({
      box,
      node: {
        tag: "g",
        attrs: () => ` id="${id()}"`,
        // what is in it may be drawn from elsewhere, where nothing said here would reach it
        plain: seams.ring,
        gives: { "stroke-width": GIVEN },
        children,
        size: 1,
        seams,
        seam: seamAt(seams, 1),
      },
    });
    const rowIds = new Map();
    /** the nodes, with the rows of `whole` written once, and the cells of all but `out` */
    const build = (whole, out) => {
      const begun = new Set(),
        groups = new Map(),
        groupOf = new Map();
      // what is written of each row: all of one that others are drawn from, and nothing of those
      const written = rows.map((row) => {
        const once = whole.has(row.kind),
          first = once && !begun.has(row.kind);
        if (first) begun.add(row.kind);
        return {
          row,
          once,
          first,
          cells: once ? (first ? row.all : []) : row.shown,
        };
      });
      for (const { cells } of written)
        for (const cell of cells) {
          if (!cell.of) continue;
          const key = isAlone(cell) ? cell.at[1] : "";
          if (isCut(cell)) continue;
          if (!groups.has(cell.of)) groups.set(cell.of, new Map());
          const like = groups.get(cell.of);
          let group = like.get(key);
          if (!group || cell.at[1] < group.first.at[1] - ALIKE) {
            group = { first: cell, count: 0 };
            like.set(key, group);
          }
          group.count++;
          groupOf.set(cell, group);
        }
      const nodesFor = (part, seen) => {
        const group = groupOf.get(part);
        if (!group) return flat(listOf([part], seen));
        const { first, count } = group;
        if (count > 1 && !out.has(part.of)) {
          const { id, children, box: b, side } = wholeOf(first);
          if (!children.length) return [];
          const seams = { side, size: 1 };
          return part === first
            ? [begin(id, children, b, seams)]
            : reuse(id, first, part, b, seen, seams);
        }
        if (part !== first) {
          const m = roll.step(stepFrom(first, part));
          part.paths.forEach((path, i) => {
            fitted(path);
            path.bent ??= linesMoved(bentOf(first.paths[i]), m);
          });
        }
        if (seen === EVERYWHERE)
          for (const path of part.paths) path.comes = true;
        return flat(listOf(part.parts, seen));
      };
      const list = [];
      for (const { row, once, first, cells } of written) {
        if (!once) {
          for (const cell of cells) list.push(...nodesFor(cell, view));
          continue;
        }
        if (!rowIds.has(row.kind)) rowIds.set(row.kind, naming());
        const id = rowIds.get(row.kind);
        if (first) {
          const held = cells.flatMap((cell) => nodesFor(cell, EVERYWHERE));
          findHidden(held);
          const box = held.reduce((b, one) => around(b, one.box), NOWHERE),
            children = nodesOf(held),
            seams = ringSeams(cells, children);
          // one width for all of a ring can't be right for cells drawn from others of several sizes
          if (!seams) return null;
          takesSeams(children);
          Object.assign(row.kind, { box, seams });
          list.push(begin(id, children, box, seams));
        } else {
          const { first, box, seams } = row.kind;
          list.push(...reuse(id, first[0], row.all[0], box, view, seams));
        }
      }
      findHidden(list);
      return { nodes: seamed(nodesOf(list)), list, groups };
    };
    const measured = (whole, out) => {
      const built = build(whole, out);
      tried += rows.length;
      if (!built) return { size: Infinity };
      const { nodes, list, groups } = built;
      measuring = true;
      const size = asText(nodes, true).length;
      measuring = false;
      spend(list.length + Math.floor(size / MEASURED));
      tried += list.length;
      return { whole, out, nodes, size, groups };
    };
    let best = measured(new Set(kinds.filter((k) => k.count > 1)), new Set());
    if (!best.nodes) best = measured(new Set(), new Set());
    const short = [];
    for (const [of, like] of best.groups)
      for (const { first, count } of like.values())
        if (
          count > 1 &&
          !short.includes(of) &&
          dataLength(wholeOf(first).children) <= SHORT
        )
          short.push(of);
    const flip = (set, x) => {
      const out = new Set(set);
      if (!out.delete(x)) out.add(x);
      return out;
    };
    const options = [
      ...(short.length > 1 ? [() => [best.whole, new Set(short)]] : []),
      ...short.map((of) => () => [best.whole, flip(best.out, of)]),
      ...kinds
        .filter((k) => k.count > 1)
        .map((k) => () => [flip(best.whole, k), best.out]),
    ];
    for (const option of options) {
      if (tried > TRIED || allowed.left <= 0) break;
      const other = measured(...option());
      if (other.size < best.size) best = other;
    }
    return best.nodes;
  };
  /* A seam keeps its width at every size, so what is drawn at several says none for its own, and each place it is drawn at does:
     the page's width over the copy's scale. A shape too small for a whole seam keeps its share of it at any size */
  const WHOLE = shortest(HAIRLINE);
  const hasWhole = (attrs) => isSeam(attrs) && attrs["stroke-width"] === WHOLE;
  const sizeOf = ([a, b, c, d]) => Math.sqrt(Math.abs(a * d - b * c));
  /** the shorter side of the smallest shape with a whole seam, Infinity when there is none */
  const seamSide = (paths) =>
    paths.reduce(
      (least, p) => (hasWhole(p.attrs) ? Math.min(least, p.side) : least),
      Infinity,
    );
  /** has the shapes with a whole seam in what is written once take its width from where they are drawn */
  const takesSeams = (nodes) => {
    for (const node of nodes) {
      if (node.children) takesSeams(node.children);
      else if (node.d !== undefined && hasWhole(node.attrs))
        node.attrs = { ...node.attrs, "stroke-width": GIVEN };
    }
  };
  /**
   * The width to say for a copy `size` times as large as what it is drawn from, null when it holds no seams: `side` is that of
   * its smallest shape there, and `size` how large what draws it there does so already
   */
  const seamAt = (seams, size) =>
    seams.side === Infinity
      ? null
      : shortest(
          hundredth(
            Math.min(HAIRLINE, seams.side * size * SEAM_SHARE) /
              (size * seams.size),
          ),
        );
  /** the same of a ring, from its cells as they are drawn; null when they are drawn from others of several sizes */
  const ringSeams = (cells, nodes) => {
    let side = Infinity,
      size = null;
    const add = (one, by) => {
      if (one === Infinity) return true;
      side = Math.min(side, one);
      size ??= by;
      return Math.abs(by / size - 1) < 1e-3;
    };
    return nodes.every((node) =>
      node.seams
        ? add(node.seams.side * node.size, node.size)
        : add(seamSide(cells.flatMap((c) => c.paths)), 1),
    )
      ? { side, size: size ?? 1, ring: true }
      : null;
  };
  /** nodes with the width of their seams said: on each copy, or once for those beside each other that say the same */
  const seamed = (nodes) => {
    const out = [];
    for (let i = 0; i < nodes.length; ) {
      const { seam } = nodes[i],
        run = [nodes[i++]];
      if (!seam) {
        out.push(run[0]);
        continue;
      }
      while (nodes[i]?.seam === seam) run.push(nodes[i++]);
      if (run.length === 1 && !run[0].children) {
        run[0].own = ` stroke-width="${seam}"`;
        out.push(run[0]);
      } else
        out.push({
          tag: "g",
          attrs: () => ` stroke-width="${seam}"`,
          plain: true,
          gives: { "stroke-width": seam },
          children: run,
        });
    }
    return out;
  };
  const dataLength = (nodes) =>
    nodes.reduce(
      (n, node) =>
        n +
        (node.d !== undefined
          ? node.d.length
          : node.children
            ? dataLength(node.children) + SHORT
            : SHORT),
      0,
    );

  /* ── the whole ── */
  // An ink that multiplies with what is under it does so only within the group it is in. So the clip isn't a group round
  // everything: it is on each such ink, and on a group round each run of what lies between
  const clips = clip === null ? [] : [clip].flat(),
    ids = clips.map(naming),
    by = () => ` clip-path="url(#${ids.at(-1)()})"`;
  let out = "",
    run = [];
  const close = () => {
    const children = drawn(run, box);
    run = [];
    if (!children.length) return;
    // a mask or a filter alone draws nothing, and needs no group
    if (clips.length && children.some((n) => !n.text && n.tag !== "mask"))
      out += asText([{ tag: "g", attrs: by, children }], false);
    else out += asText(children, true);
  };
  const parts = thicken(
    partsOf(typeof svg === "string" ? elementsOf(svg) : svg, at, films, newId),
    fit,
  );
  if (roll) {
    matched(parts);
    goesRound(parts, false);
  }
  for (const part of parts) {
    const attrs = part.rect ?? part.attrs;
    if (!(attrs?.style?.includes("mix-blend-mode") && part.d === undefined)) {
      run.push(part);
      continue;
    }
    close();
    const made = nodeOf(part, box);
    if (!made) continue;
    const { node } = made,
      own = node.attrs;
    if (clips.length) {
      if (node.outer) node.outer = by;
      else if (typeof own === "function") node.attrs = () => by() + own();
      else node.text = by() + node.text;
    }
    out += asText([node], false);
  }
  close();
  if (!out) return "";
  return clipPaths(clips, ids) + out;
}
