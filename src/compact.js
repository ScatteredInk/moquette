// Writes a drawing in as few characters as it can: which of its shapes needn't be drawn, and what its paths say said once.
//
// A drawing is a tree of nodes: a path, `{ d, attrs }`; a rectangle, `{ tag, text, attrs }`, `text` what its tag begins with;
// a group, `{ tag, open, attrs, children }`, `open()` the text before it and `attrs()` its own, whose tag also says what the
// paths in it share, unless it is `plain`, and which may say more that they take, `gives`; and anything else, `{ text }`, a function that gives it.
//
// Its sums are + − × ÷ and Math.min, max and round, whose results every engine rounds alike.

import { booleanOp, edgesOf } from "./outline.js";
import { inUnits } from "./shared-paths.js";

/* ── how much is done to save ── */
/**
 * The most work done to write one drawing small: comparing cells, finding hidden shapes and turning outlines to share a path.
 * It is counted apart from the bending, so that it never makes a drawing pass the limit on that: past it, the rest is written
 * as it stands. It takes up to about a quarter of the time a drawing at that limit does. Of it, at most `HIDING` goes on hidden shapes
 */
export const SAVING = 8000000;
const HIDING = 4000000;
/** what may still be spent on one drawing */
export const allowance = () => ({ left: SAVING, hiding: HIDING });

/* ── shapes that needn't be drawn ── */
/** the outline in its own colour that every shape of moquette's has */
export const HAIRLINE = 0.5;

/** an outline's lines, each a list of its pieces `[kind, from, to]` as text, forwards and backwards */
function outlinesOf(commands) {
  const lines = [];
  let line,
    from = "",
    start = "";
  // to a thousandth: an outline that is another's to within that is the same one
  const at = (x, y) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`;
  const add = (to, there, back = there) => {
    line.forwards.push(`${from}${there}${to}`);
    line.backwards.unshift(`${to}${back}${from}`);
    from = to;
  };
  for (const [letter, ...n] of commands) {
    const to = letter === "Z" ? start : at(...n.slice(-2));
    if (letter === "M") {
      line = { forwards: [], backwards: [], closed: false };
      lines.push(line);
      from = start = to;
    } else if (letter === "Z") {
      if (from !== start) add(start, "L");
      line.closed = true;
    } else if (letter === "L") {
      if (to !== from) add(to, "L");
    } else if (letter === "A")
      add(to, `A${at(n[0], n[1])},${n[2]}:`, `A${at(n[0], n[1])},${1 - n[2]}:`);
    else {
      const points = [];
      for (let i = 0; i < n.length - 2; i += 2) points.push(at(n[i], n[i + 1]));
      add(
        to,
        `${letter}${points.join(":")}:`,
        `${letter}${points.reverse().join(":")}:`,
      );
    }
  }
  return lines;
}
/** an outline's name, which every outline with the same lines has, wherever each begins and whichever way it runs */
export function outlineName(commands) {
  const fromLeast = (pieces) => {
    let least = 0;
    pieces.forEach((p, i) => {
      if (p < pieces[least]) least = i;
    });
    return [...pieces.slice(least), ...pieces.slice(0, least)].join(";");
  };
  return outlinesOf(commands)
    .map(({ forwards, backwards, closed }) => {
      const [a, b] = [forwards, backwards].map((pieces) =>
        closed ? fromLeast(pieces) : pieces.join(";"),
      );
      return `${closed ? "o" : "l"}${[a, b].sort()[0]}`;
    })
    .sort()
    .join("|");
}

/** whether a path is a fill with moquette's hairline: only those can hide a shape, or be hidden */
export const isSealed = (attrs) =>
  attrs.stroke !== undefined &&
  attrs.stroke === attrs.fill &&
  Number(attrs["stroke-width"]) === HAIRLINE &&
  Object.keys(attrs).length === 3;

const meet = (p, q) => p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3];
const boxOf = (edges) => {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  // an arc of an area comes in quarters, so its ends hold it
  for (const { a, b } of edges) {
    box[0] = Math.min(box[0], a[0], b[0]);
    box[1] = Math.min(box[1], a[1], b[1]);
    box[2] = Math.max(box[2], a[0], b[0]);
    box[3] = Math.max(box[3], a[1], b[1]);
  }
  return box;
};

/** whether a point is in what edges go round, by the nonzero rule; an arc of theirs turns through a quarter or less */
function isInside(edges, x, y) {
  let winding = 0;
  for (const { a, b, arc } of edges) {
    const up = a[1] <= y;
    if (up === b[1] <= y) continue;
    let across;
    if (arc) {
      const high = y - arc.cy,
        wide = Math.sqrt(Math.max(0, arc.r * arc.r - high * high));
      across = arc.cx + (a[0] + b[0] < 2 * arc.cx ? -wide : wide);
    } else across = a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
    if (across > x) winding += up ? 1 : -1;
  }
  return winding !== 0;
}
/** how far inside an outline it is looked at, in the units of src/outline.js */
const INSIDE = 2e-4;
/** whether every point looked at just inside a shape's outline lies in a cover: most shapes that show are told by it, for little work */
function mayBeHidden(edges, covers, count) {
  for (const { a, b, arc } of edges) {
    let x = (a[0] + b[0]) / 2,
      y = (a[1] + b[1]) / 2;
    let [ux, uy] = arc ? [x - arc.cx, y - arc.cy] : [b[1] - a[1], a[0] - b[0]];
    const long = Math.sqrt(ux * ux + uy * uy);
    if (long === 0) continue;
    ux /= long;
    uy /= long;
    if (arc) [x, y] = [arc.cx + ux * arc.r, arc.cy + uy * arc.r];
    count(2 * edges.length);
    for (const way of [INSIDE, -INSIDE]) {
      const px = x + ux * way,
        py = y + uy * way;
      if (!isInside(edges, px, py)) continue;
      const covered = covers.some((c) => {
        const [x0, y0, x1, y1] = c.box;
        if (px < x0 || px > x1 || py < y0 || py > y1) return false;
        count(c.edges.length);
        return isInside(c.edges, px, py);
      });
      if (!covered) return false;
    }
  }
  return true;
}

/**
 * Finds the shapes wholly hidden by those painted after them. What is hidden before a drawing is bent is hidden after it, so
 * it is found from the outlines as they were.
 * @param {Array<{ commands: Array<Array<string | number>>, seals: boolean }>} shapes  in the order they are painted; one that
 *   doesn't `seals` neither hides nor is hidden
 * @param {{ left: number, hiding: number }} allowed  what may still be spent, which is taken from; once it is, shapes are kept
 * @returns {boolean[]}  whether each is hidden
 */
export function hiddenShapes(shapes, allowed) {
  const hidden = shapes.map(() => false),
    covers = [],
    from = shapes.find((s) => s.seals)?.commands[0].slice(1);
  const isSpent = () => allowed.left <= 0 || allowed.hiding <= 0;
  const spend = (n) => {
    allowed.left -= n;
    allowed.hiding -= n;
  };
  const count = (n) => {
    spend(n);
    if (isSpent()) throw new Error("no more may be spent");
  };
  for (let i = shapes.length - 1; i >= 0 && !isSpent(); i--) {
    if (!shapes[i].seals) continue;
    const edges = edgesOf(inUnits(shapes[i].commands, from)),
      box = boxOf(edges),
      over = covers.filter((c) => meet(c.box, box));
    spend(edges.length + covers.length);
    try {
      if (over.length && mayBeHidden(edges, over, count)) {
        // each cover's own area, whose edges run one way round, so that together they fill all that any of them does
        for (const c of over)
          c.area ??= booleanOp(c.edges, [], (inside) => inside, count);
        const shows = booleanOp(
          edges,
          over.flatMap((c) => c.area),
          (own, covered) => own && !covered,
          count,
        );
        hidden[i] = !shows.length;
      }
    } catch {
      // an area that can't be followed, or nothing left to spend: the shape is kept
    }
    if (!hidden[i]) covers.push({ box, edges });
  }
  return hidden;
}

/* ── what paths share ── */
/** the widest line a drawing's groups give the paths in them, 0 when none does: what a path that says no width may be */
export function widthGiven(svg) {
  let width = 0;
  for (const [tag] of svg.matchAll(/<g [^<>]*>/g))
    width = Math.max(
      width,
      Number(/ stroke-width="([\d.]+)"/.exec(tag)?.[1]) || 0,
    );
  return width;
}
/** what a path takes from the group it is in, in the order it is written; the rest are its own */
export const TAKEN = [
  "fill",
  "stroke",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-dasharray",
  "stroke-dashoffset",
];
/** the width of a seam in what is written once and drawn at several sizes: each place it is drawn at says it */
export const GIVEN = "given";
/** what SVG takes when a line doesn't say, and which only lines need to say: a group may say these for some of its paths */
const DEFAULT = {
  "stroke-width": "1",
  "stroke-linecap": "butt",
  "stroke-linejoin": "miter",
};
const said = (attrs) =>
  Object.entries(attrs)
    .map(([k, v]) => ` ${k}="${v}"`)
    .join("");
const leavesOf = (nodes) =>
  nodes.flatMap((n) =>
    n.children ? leavesOf(n.children) : n.attrs ? [n] : [],
  );

/**
 * What a group says for the paths in it. A colour, or dashes, only where every one has it, so that where a colour is first and
 * last written in a drawing's text is where it is first and last painted; the rest, what most say
 */
function sharedBy(leaves, given) {
  const out = {};
  for (const name of TAKEN) {
    const usual = DEFAULT[name];
    let own = (usual ? leaves.filter((n) => n.attrs.stroke) : leaves).map(
      (n) => n.attrs[name] ?? usual,
    );
    const first = own[0];
    if (own.includes(GIVEN)) {
      // here, no group may say it for them; from outside, they don't count
      if (given[name] === GIVEN) continue;
      own = own.filter((v) => v !== GIVEN);
    }
    if (!usual) {
      if (
        first !== undefined &&
        own.every((v) => v === first) &&
        first !== given[name]
      )
        out[name] = first;
      continue;
    }
    const times = new Map();
    for (const v of own) times.set(v, (times.get(v) ?? 0) + 1);
    const now = given[name] ?? usual;
    let [most, much] = [now, times.get(now) ?? 0];
    for (const [v, n] of times) if (n > much) [most, much] = [v, n];
    if (most !== now) out[name] = most;
  }
  return out;
}
/** a path's attributes but those it is given by the groups round it */
function leftOf(attrs, given) {
  const out = {};
  for (const name of TAKEN) {
    const usual = DEFAULT[name],
      own = attrs[name] ?? usual;
    if (own === undefined || own === GIVEN || (usual && !attrs.stroke))
      continue;
    if (own !== (given[name] ?? usual)) out[name] = own;
  }
  for (const [k, v] of Object.entries(attrs))
    if (!TAKEN.includes(k)) out[k] = v;
  return out;
}

/** what paths say for themselves in groups that give them the same, by their attributes: `own`, as text, and whether a group could say it */
const saying = new WeakMap();
function ownOf(attrs, given, key) {
  let known = saying.get(attrs);
  if (!known) {
    known = new Map();
    saying.set(attrs, known);
  }
  if (!known.has(key)) {
    const left = leftOf(attrs, given);
    known.set(key, {
      own: said(left),
      shares: Object.keys(left).every((k) => TAKEN.includes(k)),
    });
  }
  return known.get(key);
}

/** the nodes of a tree as text, in groups that give them `given` */
function written(nodes, given) {
  const key = said(given);
  let out = "",
    run = [],
    style = "",
    shares = false;
  const flush = () => {
    const paths = (held) => run.map((d) => `<path d="${d}"${held}/>`).join("");
    if (run.length * style.length > style.length + 7 && shares)
      out += `<g${style}>${paths("")}</g>`;
    else out += paths(style);
    run = [];
  };
  for (const node of nodes) {
    if (node.d !== undefined) {
      const { own, shares: may } = ownOf(node.attrs, given, key);
      if (run.length && own !== style) flush();
      style = own;
      shares = may;
      run.push(node.d);
      continue;
    }
    flush();
    if (node.children) out += group(node, given);
    else if (node.attrs)
      out += `${node.open?.() ?? ""}<${node.tag}${node.clip?.() ?? ""}${node.text}${said(leftOf(node.attrs, given))}/>`;
    else out += node.text();
  }
  flush();
  return out;
}
/** a group as text: its tag says what the paths in it share */
function group({ tag, open, attrs, plain, gives, children }, outside) {
  const before = open?.() ?? "",
    given = { ...outside, ...gives },
    shared = plain ? {} : sharedBy(leavesOf(children), given);
  return `${before}<${tag}${attrs()}${said(shared)}>${written(children, { ...given, ...shared })}</${tag}>`;
}
/**
 * A drawing's nodes as SVG, what the paths in a group share said on it. With `alone`, they aren't in a group whose tag could say
 * it, and are put in one where that is shorter
 */
export function asText(nodes, alone) {
  const plain = written(nodes, {});
  if (!alone) return plain;
  const shared = sharedBy(leavesOf(nodes), {});
  if (!Object.keys(shared).length) return plain;
  const held = `<g${said(shared)}>${written(nodes, shared)}</g>`;
  return held.length < plain.length ? held : plain;
}
