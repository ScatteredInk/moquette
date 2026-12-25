// Bends a drawing: the SVG a pattern node wrote is read back, every point of its paths moved, and written again.
//
// Bent are the `d` of every path: fills, the middle lines of strokes, clips and the films of overprinting nodes. A film's
// mask, its plate and its filter cover a box, which becomes the box of what shows.
//
// What is written draws the same picture in as few characters as it can:
// - cells of a lattice that began alike and bend alike are written once and reused. They are found by where their points land,
//   so no perturbation has to say that it repeats;
// - shapes of one style are written in one path where nothing painted between them is in the way (shared-paths.js);
// - a shape that repeats an outline of its path, or that later ones wholly hide, is left out;
// - what paths beside each other share is said once, on a group (compact.js).
// Where cells written once and one path would both do, the shorter is written.
//
// Its sums are + − × ÷ and Math.min, max, floor and round, whose results every engine rounds alike, and those of
// moved-path.js.

import {
  allowance,
  asText,
  hiddenShapes,
  isSealed,
  outlineName,
  TAKEN,
} from "./compact.js";
import { joined, movePath, writePath } from "./moved-path.js";
import { mayShare, oneWayRound, sharedPaths } from "./shared-paths.js";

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
    const [x, y] = to(p);
    return [Math.min(Math.max(x, x0), x1), Math.min(Math.max(y, y0), y1)];
  };
};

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
function elementsOf(svg) {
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
const placed = (commands, [dx, dy]) =>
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
   attrs, clip, parts }`, `clip` an outline; or a film's `mask`, `rect` or `filter`. `at` is where it is moved to */
const named = (url) => /^url\(#(.+)\)$/.exec(url ?? "")?.[1];
const translated = (attrs) => {
  const moved = /^translate\((\S+) (\S+)\)$/.exec(attrs.transform ?? "");
  return moved ? [Number(moved[1]), Number(moved[2])] : null;
};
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

function partsOf({ root, ids }) {
  const copies = new Map();
  const uses = (element) => {
    for (const c of element.children) {
      if (c.tag === "use") {
        const of = ids.get(c.attrs.href.slice(1));
        copies.set(of, (copies.get(of) ?? 1) + 1);
      }
      uses(c);
    }
  };
  uses(root);
  /** the outlines something is clipped to: that of the clip path it names, then that of the one that clips that, and so on */
  const clipsOf = (by, at) => {
    const clips = [];
    for (
      let c = ids.get(named(by));
      c;
      c = ids.get(named(c.attrs["clip-path"]))
    )
      clips.push({ d: c.children[0].attrs.d, at, attrs: {} });
    return clips;
  };
  /** the parts of an element at an offset, in groups that give it `style`; `alone` when it isn't in a cell */
  const read = (element, at, style, alone) => {
    const { tag, attrs, children } = element,
      [mine, own] = taken(attrs),
      given = { ...style, ...mine },
      inside = (from = at, outside = alone) =>
        children.flatMap((c) => read(c, from, given, outside));
    switch (tag) {
      case "path": {
        const { d, ...rest } = own;
        // what SVG takes a line's corners to be when it doesn't say
        if (given["stroke-linejoin"] === "miter")
          delete given["stroke-linejoin"];
        return [{ d, at, attrs: { ...given, ...rest } }];
      }
      // read with the group it clips
      case "clipPath":
        return [];
      case "use":
        return read(
          ids.get(attrs.href.slice(1)),
          [at[0] + Number(attrs.x ?? 0), at[1] + Number(attrs.y ?? 0)],
          style,
          alone,
        );
      case "mask":
        return [{ group: tag, attrs: own, clip: null, parts: inside() }];
      case "rect": {
        // an ink bent already has the clip it was bent in
        const { "clip-path": by, ...rest } = own;
        return [{ rect: { ...given, ...rest }, clips: clipsOf(by, at) }];
      }
      case "filter":
        return [{ filter: element }];
    }
    const moved = translated(attrs),
      from = moved ? [at[0] + moved[0], at[1] + moved[1]] : at;
    if (moved || attrs.id !== undefined) {
      const cell = alone && copies.has(element),
        parts = inside(from, alone && !cell);
      return cell && parts.every(canCopy)
        ? [{ of: element, at: from, parts }]
        : parts;
    }
    if (!Object.keys(own).length) return inside();
    const { "clip-path": by, ...rest } = own,
      clips = clipsOf(by, at),
      last = clips.pop() ?? null;
    // one clipped to several is read as a group in a group
    const parts = clips.reduce(
      (parts, clip) => [{ group: "g", attrs: {}, clip, parts }],
      inside(),
    );
    return [{ group: tag, attrs: rest, clip: last, parts }];
  };
  return root.children.flatMap((c) => read(c, [0, 0], {}, true));
}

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
const strokeReach = (attrs) => 2 * Number(attrs["stroke-width"] ?? 0);

/** cells are alike when no point of one lies farther than this from the other's, moved, along or down the page */
const ALIKE = 0.03;
/** the most parts gone through to choose which of a group's cells are written once */
const TRIED = 100000;
/** what writing less takes, as counted: 3 for each character of path data written another way, and 1 for `MEASURED` of text measured */
const WRITTEN = 3,
  MEASURED = 50;

/** clip paths, each clipped to the one before it, so that what is clipped to the last is clipped to all; `ids` give
 *  their ids, and `outer` is an attribute that clips the first */
export const clipPaths = (clips, ids, outer = "") =>
  clips
    .map(
      (d, i) =>
        `<clipPath id="${ids[i]()}"${i ? ` clip-path="url(#${ids[i - 1]()})"` : outer}><path d="${d}"/></clipPath>`,
    )
    .join("");

/**
 * @param {string} svg  the drawing, as a pattern node writes it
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
 *   kept?: Map<string, object>,
 *   leftOut?: Array<"copies" | "sharing" | "repeats" | "hidden">,
 * }} options  `move` gives where a point on the page goes, and `again` the same where a point is only compared with one moved
 *   already, and `early` the same as `move` where one is moved only to be compared; `folding.reached` is set by `move` for a point that comes to where the drawing is folded; `finest`, the smallest
 *   length `move` varies over; `box`, [left, top, right, bottom], what shows; `clip`, path data to clip the bent drawing to,
 *   a list of them, to be clipped to each, or null; `newId` makes an id, about `idLength` long; `written` is told how many characters of path data are written, each
 *   line's once; `allowed` is what may still be spent in all the drawing to write it small, which is taken from; `shows`,
 *   whether anything in a box, with `reach` round it, is moved to where it can be seen: a path or a cell that isn't is left out
 *   before it is bent; `kept` holds what is bent for the other films of the drawing, bent alike; `leftOut`, for tests, names
 *   savings not to make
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
    kept = new Map(),
    leftOut = [],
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
  const masks = new Set();

  /* ── bending ── */
  /** where `to` takes a point, for a path that reaches `reach` past its outline. One moved farther outside what shows than its
   *  longer side, and `reach` more, is held at that distance, out of sight, and the outline isn't followed beyond. Dashes
   *  are measured along a line, so a dashed one is followed wherever it goes */
  const held = (to, reach, dashed) => (dashed ? to : heldIn(box, to, reach));
  const isDashed = ({ attrs }) => "stroke-dasharray" in attrs;
  const seenPast = (part) => strokeReach(part.attrs) + 0.5;
  /** what is kept of a path, from its outline, its place and how far it is followed out of sight */
  const keyOf = (part) =>
    `${part.at} ${seenPast(part)} ${isDashed(part)} ${part.d}`;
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
      const lines = movePath(
        placed(pathCommands(part.d), part.at),
        (p) => {
          const q = to(p);
          points.push(p, q);
          return q;
        },
        fit,
      ).map(({ segments, points, closed }) => {
        const b = [...NOWHERE];
        for (const [x, y] of points) {
          b[0] = Math.min(b[0], x);
          b[1] = Math.min(b[1], y);
          b[2] = Math.max(b[2], x);
          b[3] = Math.max(b[3], y);
        }
        return { segments, closed, box: b };
      });
      kept.set(key, { lines, folded: folding.reached, points });
    }
    return kept.get(key);
  };
  const bentOf = (part, by = move) => {
    part.bent ??= bend(part, by);
    return part.bent;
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
    part.comes ||=
      part.bent !== undefined || shows(boxOf(commandsOf(part)), seenPast(part));
    return part.comes;
  };
  const pathsIn = (parts) =>
    parts.flatMap((p) =>
      p.d !== undefined
        ? [p]
        : [...(p.clip ? [p.clip] : []), ...pathsIn(p.parts)],
    );
  /**
   * How far a path is moved from where the same one, bent already, was, [least across, least down, most across, most down] of
   * its points, or null when they aren't all moved alike
   */
  const shiftOf = (first, part) => {
    const key = `${first.at} to ${keyOf(part)}`;
    if (!kept.has(key)) {
      const to = held(again, seenPast(part), isDashed(part)),
        { points } = bentOf(first, early),
        dx = part.at[0] - first.at[0],
        dy = part.at[1] - first.at[1];
      let by = [...NOWHERE];
      for (let i = 0; by && i < points.length; i += 2) {
        const [x, y] = to([points[i][0] + dx, points[i][1] + dy]),
          u = x - points[i + 1][0],
          v = y - points[i + 1][1];
        by = around(by, [u, v, u, v]);
        if (by[2] - by[0] > 2 * ALIKE || by[3] - by[1] > 2 * ALIKE) by = null;
      }
      kept.set(key, by);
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
    if (!saves("copies")) return;
    try {
      findAlike(cell);
    } catch {
      // a point out of sight that has nowhere to go: it is refused where it is drawn, if it is
    }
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
          let by = NOWHERE;
          const alike = cell.paths.every((path, n) => {
            if (!saves("copies")) return false;
            const shift = shiftOf(other.paths[n], path);
            if (shift) by = around(by, shift);
            return (
              shift && by[2] - by[0] <= 2 * ALIKE && by[3] - by[1] <= 2 * ALIKE
            );
          });
          if (!alike) continue;
          cell.like = other;
          cell.by = [(by[0] + by[2]) / 2, (by[1] + by[3]) / 2];
          cell.paths.forEach((path, n) => {
            const { lines, folded } = bentOf(other.paths[n], early);
            path.bent = {
              folded,
              lines: lines.map((line) => ({
                like: line,
                by: cell.by,
                closed: line.closed,
                box: shifted(line.box, cell.by),
              })),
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
    line.data ??= new Map();
    // the other way round a line may take a few characters more: what counts is what it takes as it is
    if (turned && !whole && !line.told) dataOf(line, view, false);
    const key = `${view} ${turned}`;
    if (!line.data.has(key)) {
      const segments = turned ? backwards(segmentsOf(line)) : segmentsOf(line),
        text = writePath(
          { segments, closed: line.closed },
          { places: PLACES, ...(view ? { view } : {}) },
        );
      // each line's data counts once as it is seen, as it would be written alone; any other is written to save
      if (whole || line.told) spend(WRITTEN * text.length);
      else {
        line.told = true;
        written(text.length);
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
    for (const { text, first, start, end } of list) {
      if (!first) continue;
      const step =
        last &&
        `m${joined([(start[0] - last[0]) / UNIT, (start[1] - last[1]) / UNIT])[0]}`;
      out += (step && step.length < first.length ? step : first) + text;
      last = end;
    }
    return out;
  };
  /** a path's lines that show in a view, as data */
  const shownIn = (part, view) => {
    const seen = grown(view, seenPast(part));
    return bentOf(part).lines.filter(
      (line, i) => (part.wanted?.[i] ?? true) && meets(line.box, seen),
    );
  };

  /* ── shapes ──
     What a group holds is listed in the order it is painted: `{ part, lines, box }`, a path; `{ cell, held, box }`, a cell with
     its own list; and `{ node, box }`, anything else, written. `box` is all it paints */
  const listOf = (parts, view) =>
    parts.flatMap((part) => {
      if (part.of) {
        part.paths ??= pathsIn(part.parts);
        if (!part.paths.some(comes)) return [];
      } else if (part.d !== undefined && !comes(part)) return [];
      if (part.d !== undefined) {
        const lines = shownIn(part, view);
        if (!lines.length) return [];
        const b = lines.reduce((b, line) => around(b, line.box), NOWHERE);
        return [
          {
            part,
            lines,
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
        clipData(clip, shownIn(clip, view), view),
      );
      if (!clips.every(Boolean)) return null;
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
      if (!children.length) return null;
      masks.add(part.attrs.id);
      return {
        box: EVERYWHERE,
        node: {
          tag: "mask",
          attrs: () => attributes(part.attrs, BOX) + whole,
          children,
        },
      };
    }
    if (!part.clip) {
      const children = drawn(part.parts, view);
      return children.length
        ? {
            box: EVERYWHERE,
            node: {
              tag: part.group,
              attrs: () => attributes(part.attrs),
              children,
            },
          }
        : null;
    }
    const outline = shownIn(part.clip, view),
      b = outline.reduce((b, line) => around(b, line.box), NOWHERE),
      // a clip shows no more than its outline holds
      children = outline.length ? drawn(part.parts, within(view, b)) : [];
    if (!children.length) return null;
    const d = clipData(part.clip, outline, view);
    return {
      box: grown(b, TOLERANCE),
      node: clipped(d, part.group, part.attrs, children),
    };
  };
  /** the data of a clip's lines */
  const clipData = (clip, lines, view) =>
    join(lines.map((line) => dataOf(line, seenIn(clip, view), false)));
  const seenIn = (part, view) =>
    // dashes are measured along the whole of a line, so it is written whole; and so is one drawn again elsewhere
    isDashed(part) || view === EVERYWHERE ? null : grown(view, seenPast(part));
  /** nodes in a group clipped to path data, itself clipped to what all of it is, `outer`, if anything. Its id is made as
   *  it is written */
  const clipped = (d, tag, attrs, children) => {
    const id = naming(),
      node = {
        tag,
        outer: () => "",
        open: () => clipPaths([d], [id], node.outer()),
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
  const findHidden = (list) => {
    if (!saves("hidden")) return;
    const shapes = flat(list)
      .filter((one) => one.part)
      .map((one) => ({
        one,
        // a shape that comes to a fold neither hides nor is hidden, nor is the ground
        seals:
          isSealed(one.part.attrs) &&
          !bentOf(one.part).folded &&
          !holds(one.box, box),
      }));
    const key = `hidden ${shapes
      .map(({ one: { part }, seals }) => `${seals} ${part.at} ${part.d}`)
      .join(";")}`;
    if (!spend(shapes.length)) return;
    if (!kept.has(key))
      kept.set(
        key,
        hiddenShapes(
          shapes.map(({ one, seals }) => ({
            commands: commandsOf(one.part),
            seals,
          })),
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
            (!bentOf(part).folded && wayOf(part) !== null));
        return { style: shares ? attributes(part.attrs) : null, box: b };
      }),
      spend,
    );
    return paths.flatMap((places) => {
      const { node, part } = shapes[places[0]];
      if (node) return [node];
      const names = new Set(),
        data = [];
      for (const { part, lines, view } of places.map((k) => shapes[k])) {
        if (places.length > 1 && saves("repeats")) {
          part.name ??= outlineName(commandsOf(part));
          if (names.has(part.name)) continue;
          names.add(part.name);
        }
        const turned = places.length > 1 && wayOf(part) === true;
        for (const line of lines)
          data.push(
            dataOf(line, seenIn(part, view), turned, view === EVERYWHERE),
          );
      }
      const d = join(data);
      return d ? [{ d, attrs: part.attrs }] : [];
    });
  };

  /* ── which cells are written once ── */
  const place = (n) => String(hundredth(n));
  /**
   * The nodes that draw parts in a view. Cells that bend alike are written once and reused, or written out so that their
   * shapes can share paths with others: whichever is shorter
   */
  const drawn = (parts, view) => {
    const list = listOf(parts, view);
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
        cell.paths.forEach((path, n) => {
          const seen = grown(view, seenPast(path));
          path.wanted = path.bent.lines.map((_, k) =>
            users.some((u) => meets(u.cell.paths[n].bent.lines[k].box, seen)),
          );
        });
        const own = listOf(cell.parts, EVERYWHERE);
        for (const path of cell.paths) path.wanted = undefined;
        findHidden(own);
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
  const parts = partsOf(elementsOf(svg));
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
