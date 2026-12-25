// Which of a drawing's shapes can be written in one path. A path says its fill and stroke once, so shapes of one style take
// less room together, and the drawing must look as it did with each in a path of its own. That takes three rules:
// `mayShare` says which styles can be together, `sharedPaths` which shapes, and `oneWayRound` how a fill's outline runs.
//
// Only + − × ÷ and Math.min, max and round are used here, whose results JavaScript fixes to the last bit. From
// src/outline.js it takes which edges an area has, and no length or angle.
import { booleanOp, edgesOf, round6 } from "./outline.js";

/** what a path that may share its style can say; anything else, such as an opacity or a clip, keeps it by itself */
const SAID = new Set([
  "fill",
  "stroke",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
]);
const isSolid = (colour) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(colour);

/**
 * Whether paths of a style can be written as one: a fill, alone or with an outline of its own colour, or a line. The parts of
 * one path are filled together and then outlined together, so an outline of another colour would come out on top of fills that
 * hid it. Where parts of a path overlap, a translucent colour would be laid once instead of twice.
 * @param {Record<string, string | number>} attributes  a path's attributes but its data, as SVG names them
 * @returns {boolean}
 */
export function mayShare(attributes) {
  const { fill, stroke } = attributes;
  if (!Object.keys(attributes).every((name) => SAID.has(name))) return false;
  if (fill === "none") return isSolid(stroke);
  return isSolid(fill) && (stroke === undefined || stroke === fill);
}

/** boxes this near each other count as meeting, so that those which only touch do so wherever on the page they are */
const NEAR = 0.001;
/** how many boxes a shape is compared with before it is given a path of its own */
const COMPARED = 1000;

const meet = (p, q) =>
  p[0] < q[2] + NEAR &&
  q[0] < p[2] + NEAR &&
  p[1] < q[3] + NEAR &&
  q[1] < p[3] + NEAR;
const around = (p, q) => [
  Math.min(p[0], q[0]),
  Math.min(p[1], q[1]),
  Math.max(p[2], q[2]),
  Math.max(p[3], q[3]),
];

/**
 * Shapes in the order they are painted, as the paths to write them in. A shape joins the last path of its style before it
 * unless something painted since meets its box, as that would then be painted over it. The result depends on where shapes are from
 * each other, not on where they are on the page.
 *
 * What a caller must pass for each shape:
 * - `style`: what its path's attributes say, equal for equal styles, or null for what has to be by itself: a style `mayShare`
 *   refuses, a group, or a copy of something drawn before. A fill that is folded over itself has to be too, as the part that
 *   is folded runs the other way round and would cut a hole in a fill it overlaps;
 * - `box`: [left, top, right, bottom] of all it paints as it is drawn, with its outline's width and corners.
 *
 * `count` is told the work after each shape, a tenth of the boxes compared; once it returns false the rest get paths of their own.
 * @param {Array<{ style: string | null, box: number[] }>} shapes
 * @param {(work: number) => boolean} [count]
 * @returns {number[][]}  for each path, in the order they are painted, the places of its shapes in `shapes`
 */
export function sharedPaths(shapes, count = () => true) {
  const paths = [];
  let goesOn = true;
  shapes.forEach(({ style, box }, place) => {
    let left = style === null || !goesOn ? 0 : COMPARED;
    let into = null;
    for (let i = paths.length - 1; i >= 0 && left > 0; i--) {
      const path = paths[i];
      if (path.style === style) {
        into = path;
        break;
      }
      left--;
      if (!meet(path.box, box)) continue;
      left -= path.places.length;
      if (path.places.some((k) => meet(shapes[k].box, box))) break;
    }
    if (left < COMPARED && goesOn && style !== null)
      goesOn = count(1 + Math.floor((COMPARED - left) / 10));
    if (into) {
      into.places.push(place);
      into.box = around(into.box, box);
    } else paths.push({ style, box, places: [place] });
  });
  return paths.map((path) => path.places);
}

/** how many of the drawing's units are one of src/outline.js's */
export const UNIT = 60;
/**
 * a shape's commands in the units of src/outline.js, measured from its first point so that they are rounded alike anywhere, or
 * from a point that several shapes are measured from
 */
export function inUnits(commands, [left, top] = commands[0].slice(1)) {
  return commands.map(([letter, ...n]) => {
    const points = letter === "A" ? n.slice(3) : n;
    const moved = points.map((v, i) =>
      round6((v - (i % 2 ? top : left)) / UNIT),
    );
    return letter === "A"
      ? ["A", n[0] / UNIT, n[1], n[2], ...moved]
      : [letter, ...moved];
  });
}

/** whether every line of an outline begins with "M" and is closed with "Z" */
const isClosed = (commands) =>
  commands.at(-1)[0] === "Z" &&
  commands.every(
    ([letter], i) =>
      (letter === "M") === (i === 0 || commands[i - 1][0] === "Z"),
  );

/** closed outlines drawn the other way round, from the same points */
function backwards(commands) {
  const out = [];
  let line = [];
  const flush = () => {
    if (!line.length) return;
    out.push(["M", ...line.at(-1).slice(-2)]);
    for (let i = line.length - 1; i > 0; i--) {
      const [letter, ...n] = line[i];
      const to = line[i - 1].slice(-2);
      if (letter === "A") out.push(["A", n[0], n[1], 1 - n[2], ...to]);
      else if (letter === "L") out.push(["L", ...to]);
      else if (letter === "Q") out.push(["Q", n[0], n[1], ...to]);
      else out.push(["C", n[2], n[3], n[0], n[1], ...to]);
    }
    out.push(["Z"]);
    line = [];
  };
  for (const command of commands) {
    if (command[0] === "M") flush();
    if (command[0] !== "Z") line.push(command);
  }
  flush();
  return out;
}

/** an edge by its ends and the way it bends, which no other edge of an area has */
const nameOf = (a, b, bend) => `${a} ${b} ${bend}`;
const bendOf = ({ arc }) => (arc ? (arc.ccw ? 1 : -1) : 0);

/**
 * A fill's outline running the way round that all of `oneWayRound`'s do: as it is, or the same one backwards. SVG fills what
 * an outline goes round, but where two in one path overlap and run opposite ways they cancel, and a hole opens.
 *
 * What a caller must pass:
 * - `commands`: the outline as a shape's commands in the drawing's units, absolute and before it is moved. A copy's own
 *   transform must already be applied: a mirrored copy runs the other way round, and turned before it is mirrored it would
 *   cancel the others. A move that mirrors the whole page turns every outline alike;
 * - `count`: optional, called with the work of finding what the outline fills, which it may stop by throwing. Reading the
 *   commands isn't counted, so a caller that limits that counts them.
 * @param {Array<Array<string | number>>} commands
 * @param {(steps: number) => void} [count]
 * @returns {Array<Array<string | number>> | null}  null for an outline that doesn't run one way round, because it crosses or
 *   touches itself, or its parts overlap or run different ways, and for one with a line that isn't closed with "Z", as going
 *   backwards would close it and draw its outline there too: the shape keeps a path of its own
 */
export function oneWayRound(commands, count) {
  if (!commands.length) return commands;
  if (!isClosed(commands)) return null;
  const edges = edgesOf(inUnits(commands));
  // what the outline fills has the same edges when it runs one way round, each with the inside on its left
  const filled = areaOf(edges, count);
  if (filled?.length !== edges.length) return null;
  const names = new Set(filled.map((e) => nameOf(e.a, e.b, bendOf(e))));
  if (edges.every((e) => names.has(nameOf(e.a, e.b, bendOf(e)))))
    return commands;
  if (edges.every((e) => names.has(nameOf(e.b, e.a, 0 - bendOf(e)))))
    return backwards(commands);
  return null;
}
/** the edges of what an outline fills, or null where they can't be followed */
function areaOf(edges, count) {
  let stopped;
  const counted = (steps) => {
    try {
      count?.(steps);
    } catch (error) {
      stopped = error;
      throw error;
    }
  };
  try {
    return booleanOp(edges, [], (inside) => inside, counted);
  } catch {
    if (stopped) throw stopped;
    return null;
  }
}
