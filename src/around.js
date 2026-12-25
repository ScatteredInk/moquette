// What `around` does to the patterns it holds: they part round the cutouts its last child draws, its sheets. A sheet is
// `{ n, cmds, size, m }`: its number in the drawing, its shape's path commands, the width and height that shape is drawn at,
// and the matrix that places it, with its middle at 0, 0, on the page.
//
// Each sheet is read upright, in its own frame, and points are taken there and back, so a turned one parts a pattern as an
// upright one does. Its sums are those of sums.js and + − × ÷, Math.min, max, abs, ceil and round, which every engine rounds
// alike, but for the sheet's own matrix, whose last bits are rounded away.

import { apply, mul } from "./geometry.js";
import { EDGES_IN_ONE } from "./moves.js";
import { outlineOf, pushFrom } from "./outlines.js";
import { length } from "./sums.js";

/** how much wider than a push reaches its box is, for what rounding does */
const WIDER = 1 + 1e-9;

const FINE = 8589934592;
const settled = (m) => m.map((n) => Math.round(n * FINE) / FINE);
/** the other way through a matrix that turns, mirrors and moves, but doesn't scale */
const back = ([a, b, c, d, e, f]) => [
  a,
  c,
  b,
  d,
  -(a * e + b * f),
  -(c * e + d * f),
];
const boxRound = (points, [across, down]) => {
  const [xs, ys] = [0, 1].map((k) => points.map((p) => p[k]));
  return [
    Math.min(...xs) - across,
    Math.min(...ys) - down,
    Math.max(...xs) + across,
    Math.max(...ys) + down,
  ];
};

/** what is worked out of a sheet, once for a drawing */
const once = (sheet, key, make) => {
  sheet.known ??= new Map();
  if (!sheet.known.has(key)) sheet.known.set(key, make());
  return sheet.known.get(key);
};

/**
 * The pushes that part a fill round some sheets, or null when none of them reaches it: a function of the fill's frame
 * (frameOf in moves.js), giving moves as movesOf lists them.
 * @param {Array<{ sheet: object, strength: number, reach: number }>} parting  the sheets, in the order they push, `reach` in
 *   page units
 * @param {number[] | null} turned  the matrix onto the page of the turned cutouts the fill is in
 * @param {number[]} box  the box the fill is painted in, [x, y, width, height], before those turn it
 */
export function pushesOf(parting, turned, [x, y, w, h]) {
  const pushes = parting.flatMap(({ sheet, strength, reach }) => {
    const { n, cmds, size } = sheet,
      outline = once(sheet, "outline", () =>
        outlineOf(cmds, [size[0], 0, 0, size[1], 0, 0]),
      );
    if (!outline) return [];
    const push = once(sheet, `push ${strength} ${reach}`, () =>
        pushFrom(outline, { strength, reach }),
      ),
      m = settled(turned ? mul(back(turned), sheet.m) : sheet.m),
      ends = push.ends.map(([u, v]) => apply(m, u, v)),
      far = push.radius * WIDER,
      [left, top, right, bottom] = boxRound(ends, [far, far]);
    if (left >= x + w || right <= x || top >= y + h || bottom <= y) return [];
    return [{ n, m, ends, far, push, outline, sheet, strength, reach }];
  });
  if (!pushes.length) return null;
  return (frame) => pushes.map((one) => inFrame(one, frame));
}

/** one push as a move of points in a frame's units, with the sheet's outline as a hole that holds nothing */
function inFrame(
  { n, m, ends, far, push, outline, sheet, strength, reach },
  { onPage, fromPage, scale },
) {
  const inverse = back(m);
  const made = (point) => {
    const page = apply(onPage, point[0], point[1]),
      from = apply(inverse, page[0], page[1]),
      to = push.move(from);
    if (to === from) return point;
    const moved = apply(m, to[0], to[1]);
    return apply(fromPage, moved[0], moved[1]);
  };
  made.work = Math.ceil(outline.edges.length / EDGES_IN_ONE);
  const [a, b, c, d] = fromPage,
    inUnits = (points, more) =>
      boxRound(
        points.map(([u, v]) => apply(fromPage, u, v)),
        [length(a, c) * more, length(b, d) * more],
      );
  made.within = { box: inUnits(ends, far) };
  // cut where the fill is drawn
  const cut = once(sheet, `cut ${m}`, () =>
    outlineOf(sheet.cmds, mul(m, [sheet.size[0], 0, 0, sheet.size[1], 0, 0])),
  );
  const [left, top, right, bottom] = cut.box;
  return {
    made,
    finest: Math.min(push.reach, outline.least) / scale,
    folds: false,
    said: `around ${n} ${m} ${strength} ${reach}`,
    hole: {
      at: [0, 0],
      outline: cut,
      box: inUnits(
        [
          [left, top],
          [right, top],
          [right, bottom],
          [left, bottom],
        ],
        0,
      ),
      holds: false,
      // the sheet is drawn where the layout has it, whatever the sheets after it push
      stays: true,
    },
  };
}
