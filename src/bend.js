// Bends a drawing: the SVG a pattern node wrote is read back, every point of its paths moved, and written again.
//
// Bent are the `d` of every path: fills, the middle lines of strokes, clips and the films of overprinting nodes. Every other
// attribute, the groups and the order they are painted in are kept. A film's mask, its plate and its filter cover a box,
// which becomes the box of what shows.
//
// Its sums are + − × ÷ and Math.min, max and round, whose results every engine rounds alike, and those of moved-path.js.

import { movePath, writePath } from "./moved-path.js";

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

/* ── writing ── */
const attributes = (attrs, without) =>
  Object.entries(attrs)
    .map(([k, v]) => (without.includes(k) ? "" : ` ${k}="${v}"`))
    .join("");
const asWritten = ({ tag, attrs, children }) =>
  `<${tag}${attributes(attrs, [])}>${children.map(asWritten).join("")}</${tag}>`;
const named = (url) => /^url\(#(.+)\)$/.exec(url ?? "")?.[1];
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
const grown = ([left, top, right, bottom], by) => [
  left - by,
  top - by,
  right + by,
  bottom + by,
];

/**
 * @param {string} svg  the drawing, as a pattern node writes it
 * @param {{
 *   move: (point: [number, number]) => [number, number],
 *   finest: number,
 *   box: [number, number, number, number],
 *   clip: string | null,
 *   newId: () => string,
 *   written: (characters: number) => void,
 *   shows?: (box: [number, number, number, number], reach: number) => boolean,
 * }} options  `move` gives where a point on the page goes; `finest`, the smallest length it varies over; `box`, [left, top,
 *   right, bottom], what shows; `clip`, path data to clip the bent drawing to, or null; `newId` makes a clip's id;
 *   `written` is told how many characters of path data each bent line takes;
 *   `shows`, whether anything in a box, with `reach` round it, is moved to where it can be seen: what isn't is left out
 *   before it is bent
 * @returns {string}  SVG, "" when nothing shows
 */
export function bendDrawing(
  svg,
  { move, finest, box, clip, newId, written, shows = () => true },
) {
  const { root, ids } = elementsOf(svg);
  const fit = {
    tolerance: TOLERANCE,
    step: Math.max(LEAST, Math.min(STEP, finest * SHARE)),
  };
  const [left, top] = box.map((n) => Math.floor(n) - 1),
    [right, bottom] = box.slice(2).map((n) => 1 - Math.floor(-n)),
    // what a film's mask, plate and filter cover
    whole = ` x="${left}" y="${top}" width="${right - left}" height="${bottom - top}"`,
    BOX = ["x", "y", "width", "height"];
  // masks left out, as nothing in them shows
  const empty = new Set();

  /** a path's data bent, where `reach` past what shows can still be seen; `bounds` is given the box of its points */
  const bent = (d, at, view, reach, dashed = false, bounds = null) => {
    const commands = placed(pathCommands(d), at),
      seen = grown(view, reach);
    if (!shows(boxOf(commands), reach)) return "";
    // a point moved farther outside what shows than its longer side, and `reach` more, is held at that distance, out of
    // sight, and the outline isn't followed beyond. Dashes are measured along a line, so a dashed one is followed wherever it goes
    const [x0, y0, x1, y1] = grown(
      box,
      Math.max(box[2] - box[0], box[3] - box[1]) + reach,
    );
    const held = dashed
      ? move
      : (p) => {
          const [x, y] = move(p);
          return [Math.min(Math.max(x, x0), x1), Math.min(Math.max(y, y0), y1)];
        };
    let out = "";
    for (const line of movePath(commands, held, fit)) {
      let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const [x, y] of line.points) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
      if (x1 < seen[0] || y1 < seen[1] || x0 > seen[2] || y0 > seen[3])
        continue;
      // dashes are measured along the whole of a line, so it is written whole
      const data = writePath(line, {
        places: PLACES,
        ...(dashed ? {} : { view: seen }),
      });
      written(data.length);
      out += data;
      if (bounds) {
        bounds[0] = Math.min(bounds[0], x0);
        bounds[1] = Math.min(bounds[1], y0);
        bounds[2] = Math.max(bounds[2], x1);
        bounds[3] = Math.max(bounds[3], y1);
      }
    }
    return out;
  };
  /** an element drawn at an offset, where `view` is what shows of it */
  const write = ({ tag, attrs, children }, at, view) => {
    const inside = (from = at, box = view) =>
      children.map((c) => write(c, from, box)).join("");
    switch (tag) {
      case "path": {
        // a sharp corner of a stroke reaches up to four times half its width past the line, SVG's mitre limit; a square end
        // reaches less. The straight lines drawn out of sight can make such corners
        const reach = 2 * Number(attrs["stroke-width"] ?? 0) + 0.5,
          d = bent(attrs.d, at, view, reach, "stroke-dasharray" in attrs);
        return d && `<path d="${d}"${attributes(attrs, ["d"])}/>`;
      }
      // written with the group it clips
      case "clipPath":
        return "";
      case "use": {
        const cell = ids.get(attrs.href.slice(1));
        return write(
          cell,
          [at[0] + Number(attrs.x), at[1] + Number(attrs.y)],
          view,
        );
      }
      case "mask": {
        const film = inside();
        if (film)
          return `<mask${attributes(attrs, BOX)}${whole}>${film}</mask>`;
        empty.add(attrs.id);
        return "";
      }
      case "rect":
        return empty.has(named(attrs.mask))
          ? ""
          : `<rect${whole}${attributes(attrs, BOX)}/>`;
      case "filter":
        return `<filter${attributes(attrs, BOX)}${whole}>${children.map(asWritten).join("")}</filter>`;
    }
    // a lattice's cell, which each copy of it is drawn from
    const moved = /^translate\((\S+) (\S+)\)$/.exec(attrs.transform ?? "");
    if (moved)
      return inside([at[0] + Number(moved[1]), at[1] + Number(moved[2])]);
    const clipped = ids.get(named(attrs["clip-path"]));
    if (!clipped) {
      const body = inside();
      return body && `<g${attributes(attrs, [])}>${body}</g>`;
    }
    const b = [Infinity, Infinity, -Infinity, -Infinity],
      d = bent(clipped.children[0].attrs.d, at, view, 0.5, false, b);
    if (!d) return "";
    const body = inside(at, [
      Math.max(view[0], b[0]),
      Math.max(view[1], b[1]),
      Math.min(view[2], b[2]),
      Math.min(view[3], b[3]),
    ]);
    if (!body) return "";
    const id = newId();
    return `<clipPath id="${id}"><path d="${d}"/></clipPath><g${attributes({ ...attrs, "clip-path": `url(#${id})` }, [])}>${body}</g>`;
  };

  /** the elements that lie in the drawing itself, not in a group that is drawn as one piece: [element, offset] */
  const outermost = (children, at) =>
    children.flatMap((c) => {
      const from = c.tag === "use" ? ids.get(c.attrs.href.slice(1)) : c,
        moved = /^translate\((\S+) (\S+)\)$/.exec(from.attrs.transform ?? "");
      if (!moved) return [[c, at]];
      const [x, y] =
        c === from ? [0, 0] : [Number(c.attrs.x), Number(c.attrs.y)];
      return outermost(from.children, [
        at[0] + x + Number(moved[1]),
        at[1] + y + Number(moved[2]),
      ]);
    });
  const parts = outermost(root.children, [0, 0])
    .map(([element, at]) => ({ element, body: write(element, at, box) }))
    .filter(({ body }) => body);
  if (!parts.length) return "";
  if (!clip) return parts.map(({ body }) => body).join("");
  // An ink that multiplies with what is under it does so only within the group it is in. So the clip isn't a group round
  // everything: it is on each such ink, and on a group round each run of what lies between
  const id = newId(),
    by = `clip-path="url(#${id})"`;
  let out = `<clipPath id="${id}"><path d="${clip}"/></clipPath>`,
    run = "";
  const close = () => {
    if (run) out += `<g ${by}>${run}</g>`;
    run = "";
  };
  for (const { element, body } of parts)
    if (element.attrs.style?.includes("mix-blend-mode")) {
      close();
      out += body.replace(/^<[a-z]+/, (tag) => `${tag} ${by}`);
      // a mask or a filter alone draws nothing, and needs no group
    } else if (!run && ["mask", "filter"].includes(element.tag)) out += body;
    else run += body;
  close();
  return out;
}
