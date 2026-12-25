// A drawing in pieces: what a slip, a spin and a reflect cut it into, each piece moved without being bent.
//
// No shape is cut. A piece is a copy of what of the drawing reaches into it, moved, under a mask that is the piece's outline.
// The piece drawn first runs a unit under the next, so the edge seen is the later one's and nothing shows between them. A
// mask and a layer of its own, not a clip path: browsers clip each shape in turn, and a line of what lies under a shape would
// show along a seam that crosses it.
//
// Where moves come after the cut, a piece is written out by bend.js instead: moved, then bent, under its bent outline.
//
// Places are in the frame's units (frameOf in moves.js) unless they are said to be on the page. The sums are + − × ÷ and
// Math.sqrt, abs, min, max, floor, ceil and round, and those of sums.js, which every engine rounds alike.

import {
  bendDrawing,
  boxOf,
  clipPaths,
  elementsOf,
  fitOf,
  heldIn,
  paintedOver,
  pathCommands,
} from "./bend.js";
import { apply, IDENTITY, mul, pathData } from "./geometry.js";
import { movePath, writePath } from "./moved-path.js";
import { cosine, length, sine } from "./sums.js";
import { cutTo } from "./wrap.js";

const RADIAN = Math.PI / 180;
/**
 * How far a piece runs under the one drawn after it, in page units: where it is bent, after the bend. What it shows there is seen
 * where the later one is bare, so it is `FAR` only where that is painted all over (isPainted): a line of what lies under the
 * drawing shows along an edge that is run under by less than a pixel, and a drawing is often shown at a quarter of its size.
 * Nor is it where a wrap is still to roll the pieces, as what they show there would be seen past the strip's ends
 */
const UNDER = 1,
  FAR = 6,
  // before a bend, which may squeeze it
  WIDE = 24;
/** a shape that lies no farther than this inside a piece only touches it, in page units: coordinates are written to a hundredth */
const TOUCHES = 0.05;
/** how far past the ends of a strip an outline goes that is rolled, in page units: farther, it would go round again */
const PAST_END = 0.5;
/** how far past what a piece shows a plain rectangle in it is written, in page units */
const PAST = 2,
  // where a bend is still to squeeze it
  SQUEEZED = 24;
/** the decimal places a bent outline is written to */
const PLACES = 1;
/** in how many parts a circle is written, and how far the handles of a curve that is one of them lie from its ends */
const ARCS = 4,
  CURVES = 8,
  HANDLE = 0.265216489839544;

const NOWHERE = [Infinity, Infinity, -Infinity, -Infinity];
const boxRound = (points) =>
  points.reduce(
    ([x0, y0, x1, y1], [x, y]) => [
      Math.min(x0, x),
      Math.min(y0, y),
      Math.max(x1, x),
      Math.max(y1, y),
    ],
    NOWHERE,
  );
const cornersOf = ([x0, y0, x1, y1]) => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
const boxMoved = (box, m) =>
  boxRound(cornersOf(box).map(([x, y]) => apply(m, x, y)));
const grown = ([x0, y0, x1, y1], by) => [x0 - by, y0 - by, x1 + by, y1 + by];
const around = (a, b) => [
  Math.min(a[0], b[0]),
  Math.min(a[1], b[1]),
  Math.max(a[2], b[2]),
  Math.max(a[3], b[3]),
];
const within = (a, b) => [
  Math.max(a[0], b[0]),
  Math.max(a[1], b[1]),
  Math.min(a[2], b[2]),
  Math.min(a[3], b[3]),
];
const isEmpty = (b) => !(b[0] < b[2] && b[1] < b[3]);
const holds = (a, b) =>
  a[0] <= b[0] && a[1] <= b[1] && a[2] >= b[2] && a[3] >= b[3];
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

/* ── the pieces ──
   A piece is `{ outlines, move, reaches, shown }`: `outlines(under)`, what it shows, all of them at once, each a convex polygon,
   `{ points }`, or a ring, `{ at, from, to }`, where it runs `under` page units under those drawn after it. A point of a
   polygon is `[x, y, seam]`, `seam` whether the side from it to the next runs under another piece; `move`, the matrix it is moved by; `reaches(box, points, least)`, whether anything of the
   drawing in a box on the page, before it is moved, lies in the piece, `points` some it lies between, if they are known, by more
   than `least` page units; and
   `shown`, the box on the page of what of the drawing it shows. */

const direction = (degrees) => [
  cosine(degrees * RADIAN),
  sine(degrees * RADIAN),
];
const turned = ([x, y], degrees) => {
  const [c, s] = direction(degrees);
  return [c, s, -s, c, x - c * x + s * y, y - s * x - c * y];
};
const mirrored = ([x, y], degrees) => {
  const [c, s] = direction(2 * degrees);
  return [c, s, s, -c, x - c * x - s * y, y - s * x + c * y];
};
/** a side of a piece: the points to the right of a line along [c, s], facing along it, by `least` or more, or to its `left` */
const sideOf = (frame, [c, s], [x, y], { by = 0, left = false }) => {
  const [m, n, o, p] = frame.onPage,
    sign = left ? -1 : 1,
    normal = [-s * sign, c * sign];
  return {
    normal,
    least: normal[0] * x + normal[1] * y + by * sign,
    // a page unit across the line, which is less than one along it where the frame is sheared
    unit: length(m * c + o * s, n * c + p * s) / Math.abs(m * p - n * o),
  };
};
const past = ({ normal, least }, [x, y]) =>
  normal[0] * x + normal[1] * y - least;
/** the part of a convex polygon on one side of a line, moved out by `out` */
function keptBy(points, side, out = 0) {
  const kept = [];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length],
      a = past(side, p) + out,
      b = past(side, q) + out;
    // the side from where the outline is cut follows the line, and has what is known of it
    if (a >= 0) kept.push(a === 0 && b < 0 ? [p[0], p[1], side.under] : p);
    if ((a > 0 && b < 0) || (a < 0 && b > 0)) {
      const t = a / (a - b);
      kept.push([
        p[0] + (q[0] - p[0]) * t,
        p[1] + (q[1] - p[1]) * t,
        a > 0 ? side.under : p[2],
      ]);
    }
  });
  return kept;
}
/** the least and the most distance of a convex polygon's points from a place */
function distances(points, [x, y]) {
  let near = Infinity,
    far = 0,
    turns = 0;
  points.forEach(([px, py], i) => {
    const [qx, qy] = points[(i + 1) % points.length],
      [dx, dy] = [qx - px, qy - py],
      long = dx * dx + dy * dy,
      t =
        long === 0
          ? 0
          : Math.min(1, Math.max(0, ((x - px) * dx + (y - py) * dy) / long));
    near = Math.min(near, length(px + dx * t - x, py + dy * t - y));
    far = Math.max(far, length(px - x, py - y));
    turns += dx * (y - py) - dy * (x - px) >= 0 ? 1 : -1;
  });
  return [Math.abs(turns) === points.length ? 0 : near, far];
}

/** the strips, rings or wedges that show in a box: each `{ sides, ring, move, source }`, `source` where it is moved from */
function* cutInto(cut, frame, box) {
  const { kind, at } = cut,
    corners = cornersOf(box);
  if (kind === "slip") {
    const u = direction(cut.along),
      { spacing } = cut,
      side = (k, left) => sideOf(frame, u, at, { by: k * spacing, left }),
      across = corners.map((p) => past(side(0, false), p)),
      last = Math.ceil(Math.max(...across) / spacing) - 1;
    const first = Math.floor(Math.min(...across) / spacing);
    for (let k = first; k <= last; k++) {
      const by = cut.by(k),
        sides = [
          // what the first shows goes on past the region too, whose clip is larger than its box
          { ...side(k, false), under: k === first },
          { ...side(k + 1, true), under: true },
        ];
      yield { sides, move: [1, 0, 0, 1, u[0] * by, u[1] * by], source: sides };
    }
  } else if (kind === "spin") {
    const { spacing } = cut,
      [near, far] = distances(corners, at),
      last = Math.ceil(far / spacing) - 1;
    const first = Math.floor(near / spacing);
    for (let k = first; k <= last; k++)
      yield {
        sides: [],
        ring: { at, from: k * spacing, to: (k + 1) * spacing },
        inwards: k === first,
        move: turned(at, cut.by(k)),
        source: [],
      };
  } else {
    const { along, mirrors, turn = 0 } = cut,
      wedges = 2 * mirrors,
      angle = 180 / mirrors,
      edge = (from, k, left) =>
        sideOf(frame, direction(from + ((k + wedges) % wedges) * angle), at, {
          left,
        }),
      between = (from, k) => [edge(from, k, false), edge(from, k + 1, true)],
      source = between(along - turn, 0);
    for (let k = 0; k < wedges; k++) {
      const [first, second] = between(along, k);
      yield {
        // the last meets the first, which runs under it as well
        sides: [
          { ...first, under: k === 0 },
          { ...second, under: k < wedges - 1 },
        ],
        // a narrow one would run on past the middle, over those across from it: it ends with the one it runs under, but for the
        // first, which lies under them all, where those are painted all over
        lowest: k === 0,
        ends:
          mirrors > 1
            ? [
                ...(k < wedges - 1 ? [edge(along, k + 2, true)] : []),
                ...(k === 0 ? [edge(along, -1, false)] : []),
              ]
            : [],
        move:
          k % 2 === 0
            ? turned(at, k * angle + turn)
            : mul(
                mirrored(at, along + ((k + 1) * angle) / 2),
                turned(at, turn),
              ),
        source,
      };
    }
  }
}

/** the pieces of a cut that show in a box, in the order they are drawn: each runs under those after it */
export function piecesOf(cut, frame, box) {
  const unit = 1 / frame.scale,
    all = (under) => cornersOf(grown(box, (Math.max(under, UNDER) + 2) * unit)),
    pieces = [];
  for (const piece of cutInto(cut, frame, box)) {
    const { sides, ends = [], lowest, ring, inwards, move, source } = piece;
    let shows = sides.reduce((p, side) => keptBy(p, side), cornersOf(box));
    if (shows.length < 3) continue;
    if (ring) {
      const { at, to } = ring;
      shows = cornersOf(
        within(boxRound(shows), grown([at[0], at[1], at[0], at[1]], to)),
      );
    }
    const back = inverse(move),
      needs = boxRound(shows.map(([x, y]) => apply(back, x, y))),
      shown = boxMoved(needs, frame.onPage);
    const toFrame = ([x, y]) => apply(frame.fromPage, x, y);
    const reaches = (b, between = cornersOf(b), least = TOUCHES) => {
      if (isEmpty(within(grown(b, UNDER), shown))) return false;
      const points = between.map(toFrame);
      if (
        !source.every((side) =>
          points.some((p) => past(side, p) > least * side.unit),
        )
      )
        return false;
      if (!ring) return true;
      const [near, far] = distances(cornersOf(b).map(toFrame), ring.at);
      return near < ring.to - least * unit && far > ring.from + least * unit;
    };
    pieces.push({
      outlines: (under) =>
        ring
          ? [
              {
                ...ring,
                from: inwards
                  ? Math.max(0, ring.from - under * unit)
                  : ring.from,
                to: ring.to + under * unit,
              },
            ]
          : [
              {
                points: (under && !(under >= FAR && lowest)
                  ? [...sides, ...ends]
                  : sides
                ).reduce(
                  (p, side) =>
                    keptBy(p, side, side.under ? under * side.unit : 0),
                  all(under),
                ),
              },
            ],
      move,
      needs,
      shown,
      reaches,
    });
  }
  return pieces;
}
/** the box of what the pieces of a drawing show of it, before they are moved */
export const neededBy = (pieces) =>
  pieces.reduce(
    (b, { needs }) => (isEmpty(needs) ? b : around(b, needs)),
    NOWHERE,
  );

const onPage = (frame, move) => mul(frame.onPage, mul(move, frame.fromPage));
const outlineMoved = (outline, m) =>
  outline.points
    ? {
        points: outline.points.map(([x, y, seam]) => [...apply(m, x, y), seam]),
      }
    : { ...outline, at: apply(m, outline.at[0], outline.at[1]) };
/** the common part of two convex polygons */
function common(a, b) {
  const [[x0, y0], [x1, y1], [x2, y2]] = b,
    way = (x1 - x0) * (y2 - y1) - (y1 - y0) * (x2 - x1) > 0 ? 1 : -1;
  return b.reduce((points, p, i) => {
    if (points.length < 3) return [];
    const q = b[(i + 1) % b.length],
      normal = [(p[1] - q[1]) * way, (q[0] - p[0]) * way];
    return keptBy(points, {
      normal,
      least: normal[0] * p[0] + normal[1] * p[1],
      under: p[2],
    });
  }, a);
}
/** the pieces that cuts made one after another leave, `cuts` the pieces of each: a piece of a piece is one piece, its outlines a list */
export function joinedPieces(cuts, frame) {
  const [made, ...later] = cuts.map((pieces) =>
    pieces.map((p) => ({
      ...p,
      outlines: p.outlines(0),
      far: p.outlines(WIDE),
    })),
  );
  return later.reduce(
    (before, after) =>
      after.flatMap((second) =>
        before.flatMap((first) => {
          const whole = onPage(frame, first.move),
            both = (ones, others) => {
              const outlines = others.slice();
              for (const outline of ones) {
                const its = outlineMoved(outline, second.move),
                  other = its.points ? outlines.findIndex((o) => o.points) : -1;
                if (other >= 0)
                  outlines[other] = {
                    points: common(its.points, outlines[other].points),
                  };
                else outlines.push(its);
              }
              return outlines;
            },
            outlines = both(first.outlines, second.outlines);
          if (outlines.some(({ points }) => points && points.length < 3))
            return [];
          return [
            {
              outlines,
              far: both(first.far, second.far),
              move: mul(second.move, first.move),
              needs: within(
                first.needs,
                boxMoved(second.needs, inverse(first.move)),
              ),
              reaches: (b, _, least) =>
                first.reaches(b, undefined, least) &&
                second.reaches(boxMoved(b, whole), undefined, least),
            },
          ];
        }),
      ),
    made,
  );
}

/** a piece's outline on the page, as path commands: a ring's inner circle runs the other way round */
function outlineOnPage(outline, frame) {
  const [a, b, c, d] = frame.onPage,
    place = (x, y) => apply(frame.onPage, x, y);
  if (outline.points)
    return [
      ...outline.points.map(([x, y], i) => [i ? "L" : "M", ...place(x, y)]),
      ["Z"],
    ];
  const { at, from, to } = outline,
    round = Math.abs(a * c + b * d) < 1e-6 * Math.abs(a * d - b * c),
    parts = round ? ARCS : CURVES,
    circle = (r, way) => {
      const angle = (i) => direction((way * 360 * i) / parts),
        point = ([c, s]) => place(at[0] + r * c, at[1] + r * s),
        out = [["M", ...point(angle(0))]];
      for (let i = 1; i <= parts; i++) {
        const [p, q] = [angle(i - 1), angle(i % parts)],
          h = HANDLE * way;
        out.push(
          round
            ? [
                "A",
                r * frame.scale,
                0,
                way * (a * d - b * c) > 0 ? 1 : 0,
                ...point(q),
              ]
            : [
                "C",
                ...point([p[0] - h * p[1], p[1] + h * p[0]]),
                ...point([q[0] + h * q[1], q[1] - h * q[0]]),
                ...point(q),
              ],
        );
      }
      return [...out, ["Z"]];
    };
  return [...circle(to, 1), ...(from > 0 ? circle(from, -1) : [])];
}

/** the sides of a piece's outline that run under a piece drawn after it, on the page, as path commands */
function seamsOf(outline, frame) {
  const { points } = outline;
  if (!points) {
    const circles = outlineOnPage(outline, frame),
      inner = circles.findIndex(([letter], i) => i && letter === "M");
    return inner < 0 ? circles : circles.slice(0, inner);
  }
  const page = ([x, y]) => apply(frame.onPage, x, y);
  return points.flatMap((p, i) =>
    p[2]
      ? [
          // sides that meet are one line, so that their corner is filled
          ...(i && points[i - 1][2] ? [] : [["M", ...page(p)]]),
          ["L", ...page(points[(i + 1) % points.length])],
        ]
      : [],
  );
}

/**
 * A piece's outline on the page once it is bent: `lines`, as movePath gives them, `flat`, the path commands they were bent
 * from, and `seams`, those of its sides that run under a piece drawn after it. `follow` bends path commands, and `long` is the length of a strip that is rolled:
 * with a `later` bend, its sides at the strip's ends run under the piece they meet there too
 */
function outlineBent(outline, frame, follow, long, later) {
  let { points } = outline;
  const rolled = long !== undefined;
  if (!points) {
    const circles = outlineOnPage(outline, frame);
    if (!rolled) {
      const lines = follow(circles);
      return { lines, flat: circles, seams: lines.slice(0, 1) };
    }
    const ends = [-PAST_END, -Infinity, long + PAST_END, Infinity],
      inner = circles.findIndex(([letter], i) => i && letter === "M"),
      outer = inner < 0 ? circles : circles.slice(0, inner),
      flat = cutTo(circles, ends, true);
    return {
      lines: follow(flat),
      flat,
      seams: follow(cutTo(outer, ends, false)),
    };
  }
  if (rolled) {
    const past = PAST_END / frame.scale;
    points = keptBy(points, {
      normal: [1, 0],
      least: -past,
      under: later,
    });
    points = keptBy(points, {
      normal: [-1, 0],
      least: -past - long / frame.scale,
      under: later,
    });
    if (points.length < 3) return { lines: [], flat: [], seams: [] };
  }
  const page = ([x, y]) => apply(frame.onPage, x, y),
    side = (p, q) =>
      follow([
        ["M", ...page(p)],
        ["L", ...page(q)],
      ])[0],
    joined = (sides, closed) => ({
      segments: sides.flatMap(({ segments }) => segments),
      points: sides.flatMap(({ points }) => points),
      closed,
    });
  const sides = points.map((p, i) => side(p, points[(i + 1) % points.length])),
    seams = [];
  points.forEach((p, i) => {
    if (!p[2]) return;
    // sides that meet are one line, so that their corner is filled
    if (i && points[i - 1][2]) seams.at(-1).push(sides[i]);
    else seams.push([sides[i]]);
  });
  return {
    lines: [joined(sides, true)],
    flat: [...points.map((p, i) => [i ? "L" : "M", ...page(p)]), ["Z"]],
    seams: seams.map((run) => joined(run, false)),
  };
}

/* ── a drawing in pieces ── */
const SEAM = ' seam=""';
/** a drawing no bend is still to come round, without the marks its seams have for one */
export const unmarked = (svg) => svg.replaceAll(SEAM, "");
/** whether a drawing holds pieces that a bend is still to come round */
export const isMarked = (svg) => svg.includes(SEAM);
/** whether nothing in a drawing prints twice where neighbours overlap */
const printsOnce = (svg) => !/opacity|mix-blend-mode/.test(svg);
/**
 * Whether what clips a drawing should close it with a line, as pieces are, for a bend still to come: a cut is in it, or
 * `always`, and nothing prints twice
 */
export const closesWithLine = (svg, always = false) =>
  (always || isMarked(svg)) && printsOnce(svg);
/** a drawing in a mask that shows it in an outline, path data, and `UNDER` past it, however a bend squeezes it */
export const closedGroup = (id, d, body) =>
  `<mask id="${id}" maskUnits="userSpaceOnUse"${attributes(covering(boxOf(pathCommands(d))))}><path d="${d}" fill="#fff" stroke="#fff" stroke-width="${2 * UNDER}"${SEAM}/></mask><g mask="url(#${id})">${body}</g>`;
const MULTIPLY = "mix-blend-mode:multiply",
  ISOLATE = ' style="isolation:isolate"';
const named = (url) => /^url\(#(.+)\)$/.exec(url ?? "")?.[1];
const attributes = (attrs) =>
  Object.entries(attrs)
    .map(([k, v]) => ` ${k}="${v}"`)
    .join("");
const multiplies = ({ attrs }) => attrs.style?.includes(MULTIPLY);
/** the box a mask or a plate covers, in whole units, a unit larger than what it is round */
const covering = (box) => {
  const [x, y] = [Math.floor(box[0]) - 1, Math.floor(box[1]) - 1];
  return {
    x,
    y,
    width: Math.ceil(box[2]) + 1 - x,
    height: Math.ceil(box[3]) + 1 - y,
  };
};
/**
 * a mask that shows what is in an outline, and as far as `UNDER` past its `seams`; with a `later` bend, they have an attribute
 * by which bend.js knows them, as a wrap scales any other line, or the outline has it where there are none
 */
const maskOf = (id, data, box, seams = "", later = false) =>
  `<mask id="${id}" maskUnits="userSpaceOnUse"${attributes(covering(box))}>${[
    data,
  ]
    .flat()
    .map((d) => `<path d="${d}" fill="#fff"${later && !seams ? SEAM : ""}/>`)
    .join(
      "",
    )}${seams && `<path d="${seams}" fill="none" stroke="#fff" stroke-width="${2 * UNDER}"${later ? SEAM : ""}/>`}</mask>`;

/**
 * A drawing with each run of what it paints drawn by `write`, given the elements, and clipped to path data, `clips`, if there
 * is any, and whether they are a film. An ink that multiplies with what is under it does so only within the group it is in, so it stays whole and in no
 * piece: its film is in pieces. `closes` says that a clip closes what it is of with a line
 */
function drawnBy(root, box, clips, newId, write, closes = false) {
  const ids = clips.map(newId),
    clip = clips.length ? ` clip-path="url(#${ids.at(-1)})"` : "";
  const all = (elements, held, clip) => {
    const films = new Set(
      elements.filter(multiplies).map((el) => named(el.attrs.mask)),
    );
    let out = "",
      run = [];
    const close = () => {
      const body = run.length ? write(held.reduce(clipped, run)) : "";
      run = [];
      if (body) out += clip ? `<g${clip}>${body}</g>` : body;
    };
    for (const el of elements) {
      const { "clip-path": own, ...attrs } = el.attrs,
        inside = own ? [...held, own] : held;
      if (el.tag === "mask" && films.has(attrs.id)) {
        close();
        const user = elements.find((e) => named(e.attrs.mask) === attrs.id),
          by = user.attrs["clip-path"],
          film = write(
            (by ? [...held, by] : held).reduce(clipped, el.children),
            true,
          );
        out += `<mask${attributes({ ...attrs, ...covering(box) })}>${film}</mask>`;
      } else if (!multiplies(el)) run.push(el);
      else {
        close();
        out +=
          el.tag === "rect"
            ? `<rect${clip}${attributes({ ...attrs, ...covering(box) })}/>`
            : `<${el.tag}${clip}${attributes(attrs)}>${all(el.children, inside, "")}</${el.tag}>`;
      }
    }
    close();
    return out;
  };
  if (closes && clips.length === 1) {
    const out = all(root.children, [], "");
    return out && closedGroup(ids[0], clips[0], out);
  }
  const out = all(root.children, [], clip);
  return (
    out &&
    clipPaths(
      clips,
      ids.map((id) => () => id),
    ) + out
  );
}
/**
 * black under a piece of a film, in the piece's box: a film is ink where it is white, so what an earlier piece holds under this
 * one would print past the edge between them
 */
const blackIn = (box) => {
  const { x, y, width, height } = covering(box);
  return `<path d="M${x} ${y}L${x + width} ${y}L${x + width} ${y + height}L${x} ${y + height}Z" fill="#000"/>`;
};
/** elements in a group clipped as an attribute says */
const clipped = (elements, by) => [
  { tag: "g", attrs: { "clip-path": by }, children: elements },
];

const asWritten = ({ tag, attrs, children }) =>
  children.length
    ? `<${tag}${attributes(attrs)}>${children.map(asWritten).join("")}</${tag}>`
    : `<${tag}${attributes(attrs)}/>`;

/** how far outside a piece a shape is cut to see what of it can show there, in page units: the first that is far enough once bent */
const MARGINS = [3, 6, 12, 24, 48],
  /** how far off that is, from where the piece's mask ends */
  FAR_OFF = UNDER + 0.75,
  /** how far apart the points are that are tried along a line, in page units */
  APART = 2;
/** path commands turned or mirrored, and moved, by a matrix that keeps their size */
const placed = (commands, m) =>
  commands.map(([letter, ...n]) => {
    if (letter === "Z") return [letter];
    const [kept, at] =
        letter === "A" ? [n.slice(0, 3), n.slice(3)] : [[], n.slice()],
      out = [letter, ...kept];
    if (letter === "A" && m[0] * m[3] - m[1] * m[2] < 0) out[3] = 1 - out[3];
    for (let i = 0; i < at.length; i += 2)
      out.push(...apply(m, at[i], at[i + 1]));
    return out;
  });
/** a line on the page through a point, along [u, v], with the piece on its right when facing along it */
const edgeAt = ([x, y], [u, v]) => {
  const m = [-v, u, u, v, v * x - u * y, -u * x - v * y];
  return { m, back: inverse(m), seam: new Map(), far: new Map() };
};
/**
 * A function that gives what of a path can show in a piece, as path commands, none when nothing can: what lies outside the
 * piece's straight sides is cut off. A bend can bring what lies past a side nearer to it, so it is cut as far out as leaves
 * `FAR_OFF` page units between, bent, and left whole where that is nowhere. `whole` takes the piece's outlines to the page the path is
 * on, and `to` bends a point there
 */
function insideOf({ outlines }, whole, to) {
  const edges = [];
  for (const { points } of outlines) {
    // a ring isn't convex
    if (!points) continue;
    const corners = points.map(([x, y]) => apply(whole, x, y)),
      turns = corners.reduce((sum, [x, y], i) => {
        const [p, q] = corners[(i + 1) % corners.length];
        return sum + x * q - y * p;
      }, 0);
    corners.forEach((p, i) => {
      const q = corners[(i + 1) % corners.length],
        long = length(q[0] - p[0], q[1] - p[1]),
        way = turns > 0 ? 1 : -1;
      if (long > 0)
        edges.push(
          edgeAt(p, [
            (way * (q[0] - p[0])) / long,
            (way * (q[1] - p[1])) / long,
          ]),
        );
    });
  }
  const seamAt = ({ seam, back }, i) => {
    if (!seam.has(i)) seam.set(i, to(apply(back, 0, i * APART)));
    return seam.get(i);
  };
  /** how near what lies `by` outside a line at one of its points comes to the line, once both are bent */
  const nearTo = (edge, i, by) => {
    const key = `${i} ${by}`;
    if (!edge.far.has(key)) {
      const p = to(apply(edge.back, -by, i * APART)),
        n = Math.ceil((2 * by) / APART) + 1;
      let least = Infinity;
      for (let k = i - n; k < i + n; k++)
        least = Math.min(
          least,
          distances([seamAt(edge, k), seamAt(edge, k + 1)], p)[0],
        );
      edge.far.set(key, least);
    }
    return edge.far.get(key);
  };
  return (commands, filled, reach) => {
    let out = commands;
    for (const edge of edges) {
      const level = placed(out, edge.m),
        [least, top, , bottom] = boxOf(level);
      if (least >= -MARGINS[0]) continue;
      const first = Math.floor(top / APART) - 1,
        last = Math.ceil(bottom / APART) + 1;
      const by = MARGINS.find((by) => {
        if (least >= -by) return true;
        for (let i = first; i <= last; i++)
          if (!(nearTo(edge, i, by) >= FAR_OFF + reach)) return false;
        return true;
      });
      if (by === undefined || least >= -by) continue;
      out = placed(
        cutTo(level, [-by, -Infinity, Infinity, Infinity], filled),
        edge.back,
      );
      if (!out.length) return out;
    }
    return out;
  };
}

/**
 * What mends the folds of a bend (bendDrawing's `mending`), for a piece that is moved before it is bent: `whole` moves it, and
 * `back` takes what is said of where it has come to back to where it came from
 */
const mendingIn = (mending, whole, back) => ({
  ...mending,
  move: (p) => mending.move(apply(whole, ...p)),
  covers: (box) => mending.covers(boxMoved(box, whole)),
  places() {
    const { lines, at, squaresIn, ...places } = mending.places(),
      from = (p) => apply(back, ...p);
    return {
      ...places,
      lines: lines.map((line) => line.map(from)),
      at: (i, j) => from(at(i, j)),
      squaresIn: (box) => squaresIn(boxMoved(box, whole)),
    };
  },
});

/**
 * A drawing in pieces, each moved and then bent, by bend.js
 * @param {string} svg
 * @param {object[]} pieces  piecesOf's, or joinedPieces'
 * @param {object} frame
 * @param {object} bending  bendDrawing's options for the moves after the cut; `kept(k)` gives what is kept for piece k, `from` is
 *   the box of the drawing, if a wrap is among the moves, and `later` whether what is made is still to be bent; `thicken`
 *   is thickeningOf's; `strip` says that a wrap is still to roll what is made; and `lead`, where moves were made before the cut
 *   that are made here, those and how far they reach, `past`
 */
export function bentPieces(
  svg,
  pieces,
  frame,
  { clip, kept, from, later, strip = false, lead, thicken, ...bending },
) {
  const { move, early, again, box, shows, newId, finest, written } = bending,
    { mending = null } = bending,
    { roll } = bending,
    // a wrap and a thicken read what they are given where the piece has come to
    ahead = roll || (thicken && !lead),
    { root, ids } = elementsOf(svg),
    fit = fitOf(finest),
    // without a ground, what only touches a seam is what is seen where the edges of two pieces are smoothed
    least = hasGround(root, from ?? box) ? TOUCHES : -TOUCHES,
    films = new Set();
  const madeBy = (far) =>
    pieces.flatMap((piece, k) => {
      const whole = onPage(frame, piece.move),
        back = inverse(whole),
        moved = (to, first) => (p) => {
          const [x, y] = first ? first(p) : p;
          return to(apply(whole, x, y));
        };
      let seen = box;
      const outlines = (far ? piece.far : piece.outlines).map((outline) => {
        const { lines, flat, seams } = outlineBent(
            outline,
            frame,
            (commands) => movePath(commands, heldIn(box, move), fit),
            roll?.long,
            later,
          ),
          its = grown(boxRound(lines.flatMap(({ points }) => points)), UNDER);
        seen = within(seen, its);
        return {
          lines,
          seams,
          // what a fold lays double of it shows too
          overs: paintedOver(flat, lines, mending, box, fit),
          box: its,
        };
      });
      return isEmpty(seen)
        ? []
        : [
            {
              seen,
              masks: outlines.map(({ box: its, ...outline }) => {
                const [seams, ...d] = [
                  outline.seams,
                  outline.lines,
                  ...outline.overs,
                ].map((lines) =>
                  lines
                    .map((line) =>
                      writePath(line, {
                        places: PLACES,
                        view: grown(box, PAST),
                      }),
                    )
                    .join(""),
                );
                return { box: within(its, box), d, seams };
              }),
              how: {
                // a wrap cuts what it rolls at the strip's ends, so it is told where things are once they are moved
                ...(ahead
                  ? { at: whole }
                  : {
                      move: moved(move, lead?.move),
                      early: moved(early, lead?.early),
                      again: moved(again, lead?.again),
                      mending: lead
                        ? lead.mending(piece)
                        : mending && mendingIn(mending, whole, back),
                    }),
                ...(thicken
                  ? {
                      thicken: (parts, fit) =>
                        thicken(parts, fit, {
                          view: seen,
                          ...(lead
                            ? { lead: moved((p) => p, lead.again) }
                            : { at: whole }),
                        }),
                    }
                  : {}),
                shows: (b, reach) => {
                  const own = reach > OUTLINE ? grown(b, reach) : b;
                  // the moves before the cut may bring it in from as far as this
                  if (lead)
                    return piece.reaches(
                      grown(own, lead.past),
                      undefined,
                      least,
                    );
                  return ahead
                    ? piece.reaches(boxMoved(own, back), undefined, least) &&
                        shows(b, reach)
                    : piece.reaches(own, undefined, least) &&
                        shows(boxMoved(b, whole), reach);
                },
                insideOf: lead
                  ? null
                  : insideOf(
                      piece,
                      mul(ahead ? IDENTITY : back, frame.onPage),
                      ahead ? move : moved(move),
                    ),
                kept: kept(k),
              },
            },
          ];
    });
  const made = {},
    needed = cornersOf(boxMoved(neededBy(pieces), frame.onPage));
  return drawnBy(
    root,
    box,
    clip === null ? [] : [clip].flat(),
    newId,
    (elements, film) => {
      const run = { root: { children: elements }, ids };
      let out = "";
      const far = !strip && (film || isPainted(elements, needed));
      made[far] ??= madeBy(far);
      for (const { seen, masks, how } of made[far]) {
        const body = bendDrawing(run, {
          ...bending,
          ...how,
          box: seen,
          clip: null,
          films,
        });
        if (!body && !film) continue;
        const names = masks.map(newId);
        for (const { d, seams } of masks)
          written(d.join("").length + seams.length);
        out += `${masks.map(({ d, box, seams }, i) => maskOf(names[i], d, box, seams, later)).join("")}${names.map((id) => `<g mask="url(#${id})">`).join("")}${film ? blackIn(seen) : ""}<g${ISOLATE}>${body}</g>${"</g>".repeat(names.length)}`;
      }
      return out;
    },
    later && printsOnce(svg),
  );
}

/* ── copies ── */
const STRAIGHT = /^[MLHVZmlhvz\d. -]+$/,
  RECTANGLE = /^M[^A-Za-z]*(?:L[^A-Za-z]*){3}Z$/;
/** whether a drawing begins with a ground as large as a box */
function hasGround({ children: [first] }, box) {
  const { d, fill, opacity } = first?.attrs ?? {};
  if (!fill || opacity !== undefined || !RECTANGLE.test(d ?? "")) return false;
  const points = pathCommands(d)
      .slice(0, 4)
      .map(([, x, y]) => [x, y]),
    own = boxRound(points);
  return (
    points.every(
      ([x, y]) =>
        (x === own[0] || x === own[2]) && (y === own[1] || y === own[3]),
    ) && holds(own, box)
  );
}
/**
 * Whether any of what a drawing paints lies under all of a convex polygon, whole: a plain shape with straight sides in a
 * colour that isn't faded, such as a ground, bent or not. What is clipped, masked or blended isn't taken for one
 */
function isPainted(elements, points) {
  return elements.some(({ tag, attrs, children }) => {
    if (["opacity", "clip-path", "mask", "style"].some((k) => k in attrs))
      return false;
    if (tag === "g") {
      const back = inverse(matrixOf(attrs.transform));
      return isPainted(
        children,
        points.map(([x, y]) => apply(back, x, y)),
      );
    }
    if (tag !== "path" || !attrs.fill || attrs.fill === "none") return false;
    if (!STRAIGHT.test(attrs.d)) return false;
    const commands = pathCommands(attrs.d),
      corners = commands.slice(0, -1).map(([, x, y]) => [x, y]);
    if (
      corners.length < 3 ||
      commands.findIndex(([l]) => l === "Z") !== corners.length
    )
      return false;
    let ways = 0;
    // every point on the same side of every side
    for (const [i, [x, y]] of corners.entries()) {
      const [u, v] = corners[(i + 1) % corners.length];
      for (const [px, py] of [...points, ...corners]) {
        const side = (u - x) * (py - y) - (v - y) * (px - x);
        if (Math.abs(side) > 1e-6 * length(u - x, v - y))
          ways |= side > 0 ? 1 : 2;
      }
    }
    return ways === 1 || ways === 2;
  });
}
/** the box of a line from one place to another that ends square with them, or undefined for any other */
function strokeBox([[, x0, y0], end, ...more], attrs, wide) {
  if (more.length || end?.[0] !== "L" || attrs["stroke-linecap"] !== "butt")
    return undefined;
  const [, x1, y1] = end,
    long = length(x1 - x0, y1 - y0);
  if (long === 0) return undefined;
  const [across, down] = [y1 - y0, x1 - x0].map(
    (n) => (Math.abs(n) / long) * (wide / 2),
  );
  return [
    Math.min(x0, x1) - across,
    Math.min(y0, y1) - down,
    Math.max(x0, x1) + across,
    Math.max(y0, y1) + down,
  ];
}
/** half a unit is the outline in its own colour that closes a shape's seams, and no part of the shape */
const HAIRLINE = 0.5;
/** the most bend.js counts such an outline to reach past the shape */
const OUTLINE = 1.5;
const hundredth = (n) => Math.round(n * 100) / 100;
const hasIdentity = (m) => m.every((n, i) => n === IDENTITY[i]);
/** a matrix as a transform, without one that moves nothing */
const transformOf = (m) => {
  const out = m.map((n, i) => {
    const by = i < 4 ? 1e6 : 1e3;
    return Math.round(n * by) / by + 0;
  });
  return hasIdentity(out)
    ? {}
    : {
        transform: hasIdentity([...out.slice(0, 4), 0, 0])
          ? `translate(${out[4]} ${out[5]})`
          : `matrix(${out.join(" ")})`,
      };
};
/** the matrix of a transform, as one is written here and in patterns.js */
export const matrixOf = (transform = "") => {
  let m = IDENTITY;
  for (const [, name, text] of transform.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const [x, y = x, ...more] = text.split(" ").map(Number);
    m = mul(
      m,
      name === "rotate"
        ? turned([0, 0], x)
        : name === "scale"
          ? [x, 0, 0, y, 0, 0]
          : more.length
            ? [x, y, ...more]
            : [1, 0, 0, 1, x, y],
    );
  }
  return m;
};

/**
 * What a cut shows of what it is made of, on the page, as convex polygons: where the pieces of an earlier one show, or null
 * where it isn't told so closely
 */
export function areasOf(pieces, frame) {
  return pieces.map(({ outlines, move, shown }) => {
    const [{ points }] = outlines(UNDER);
    return points
      ? points.map(([x, y]) => apply(mul(frame.onPage, inverse(move)), x, y))
      : cornersOf(grown(shown, UNDER));
  });
}
/** the box, on the page, of the part of an outline that lies in any of some convex polygons */
function boxInside(outline, frame, areas) {
  const [a, b, c, d] = frame.onPage,
    { at, from, to } = outline;
  if (!at)
    return areas.reduce(
      (box, area) =>
        around(
          box,
          boxRound(common(outlineMoved(outline, frame.onPage).points, area)),
        ),
      NOWHERE,
    );
  if (Math.abs(a * c + b * d) > 1e-6 * Math.abs(a * d - b * c)) return null;
  const [x, y] = apply(frame.onPage, at[0], at[1]),
    [inner, outer] = [from * frame.scale, to * frame.scale];
  // the farthest points are corners in the ring, where its circles cross a side, and the outer circle's own
  const found = [];
  for (const area of areas) {
    const ways = area.map(([px, py], i) => {
      const [qx, qy] = area[(i + 1) % area.length],
        [u, v] = [qx - px, qy - py],
        [s, t] = [px - x, py - y],
        long = u * u + v * v,
        half = s * u + t * v;
      if (length(s, t) >= inner && length(s, t) <= outer) found.push([px, py]);
      for (const r of [inner, outer]) {
        const root = half * half - long * (s * s + t * t - r * r);
        if (root < 0 || long === 0) continue;
        for (const k of [
          (-half - Math.sqrt(root)) / long,
          (-half + Math.sqrt(root)) / long,
        ])
          if (k >= 0 && k <= 1) found.push([px + k * u, py + k * v]);
      }
      return ([ex, ey]) => u * (ey - py) - v * (ex - px) >= 0;
    });
    for (const p of [
      [x - outer, y],
      [x + outer, y],
      [x, y - outer],
      [x, y + outer],
    ])
      if (new Set(ways.map((way) => way(p))).size === 1) found.push(p);
  }
  return boxRound(found);
}

/**
 * A drawing in pieces, each a group of what reaches into it, moved. A cell of a lattice, and a path that is in more than one
 * piece, is written once and reused; a reflect's wedges all show one group
 * @param {string} svg
 * @param {string} kind  the move that cut it
 * @param {object[]} pieces  piecesOf's
 * @param {object} frame
 * @param {{ box: number[], areas?: number[][][] | null, clip: string | null, later?: boolean, strip?: boolean, newId: () => string, written: (characters: number) => void }} opts  `box`,
 *   what shows, on the page, and `areas` what of it a cut after this one does (areasOf); `strip` is bentPieces'; `written` is
 *   told how many characters of path data are written
 */
export function copiedPieces(
  svg,
  kind,
  all,
  frame,
  { box, areas = null, clip, later, strip = false, newId, written },
) {
  const maskFor = (piece, far) => {
      const under = far ? FAR : UNDER,
        [outline] = piece.outlines(under),
        commands = outlineOnPage(outline, frame),
        inside = areas && boxInside(outline, frame, areas),
        its = [boxOf(commands), ...(inside ? [grown(inside, PAST)] : [])];
      // a bend would squeeze what is added to an outline, but not the width of a line
      const [own] = later ? piece.outlines(far ? FAR : 0) : [];
      return {
        d: pathData(own ? outlineOnPage(own, frame) : commands, IDENTITY),
        seams: own && pathData(seamsOf(own, frame), IDENTITY),
        box: its.reduce(within, box),
      };
    },
    pieces = all.filter(
      (piece) => !(areas && isEmpty(maskFor(piece, false).box)),
    ),
    shown = pieces.reduce((b, piece) => around(b, piece.shown), NOWHERE);
  const { root, ids } = elementsOf(svg),
    boxes = new Map(),
    // the elements reused inside another that is reused
    inside = new Set();
  for (const el of ids.values())
    for (const [, id] of asWritten(el).matchAll(/href="#([^"]+)"/g))
      inside.add(ids.get(id));

  /** the box of what an element paints, where it stands; `width` is the stroke's it is given */
  const boxOfElement = (el, width) => {
    const key = boxes.get(el);
    if (key?.width === width) return key.box;
    const { tag, attrs, children } = el,
      wide = Number(attrs["stroke-width"] ?? width);
    let b = NOWHERE;
    if (tag === "path") {
      const commands = pathCommands(attrs.d);
      // SVG's mitre limit lets a sharp corner reach four times half a line's width
      b =
        wide > HAIRLINE
          ? (strokeBox(commands, attrs, wide) ??
            grown(boxOf(commands), 2 * wide))
          : boxOf(commands);
    } else if (tag === "rect") {
      const [x, y, w, h] = [attrs.x, attrs.y, attrs.width, attrs.height].map(
        Number,
      );
      b = [x, y, x + w, y + h];
    } else if (tag === "use")
      b = boxMoved(boxOfElement(ids.get(attrs.href.slice(1)), wide), [
        1,
        0,
        0,
        1,
        Number(attrs.x ?? 0),
        Number(attrs.y ?? 0),
      ]);
    else if (tag === "g" || tag === "clipPath" || tag === "mask") {
      b = children.reduce((b, c) => around(b, boxOfElement(c, wide)), NOWHERE);
      for (const by of ["clip-path", "mask"]) {
        const its = ids.get(named(attrs[by]));
        if (its) b = within(b, boxOfElement(its, 0));
      }
    }
    if (!(b[0] <= b[2] && b[1] <= b[3])) b = NOWHERE;
    else if (attrs.transform) b = boxMoved(b, matrixOf(attrs.transform));
    boxes.set(el, { width, box: b });
    return b;
  };

  // what is drawn again, by how often: a cell's element, or a path's
  const again = new Map();
  const drawsAgain = (el, attrs) => {
    again.set(el, (again.get(el) ?? 0) + 1);
    return { again: el, attrs };
  };
  /**
   * What of an element reaches into a piece, as a node, or null: `{ tag, attrs, children }`, or `{ again, attrs }`, an element to
   * be drawn again. `m` takes where the element is written to the page, before the piece is moved
   */
  const reaching = (el, piece, m, width) => {
    const { tag, attrs, children } = el;
    if (!["path", "use", "g", "rect"].includes(tag)) return null;
    const b = boxOfElement(el, width);
    if (b === NOWHERE) return null;
    // a shape with straight sides lies between its corners, which says more than its box
    const corners =
      tag === "path" &&
      STRAIGHT.test(attrs.d) &&
      !(Number(attrs["stroke-width"] ?? width) > HAIRLINE)
        ? pathCommands(attrs.d).flatMap(([, ...at]) =>
            at.length ? [apply(m, at[0], at[1])] : [],
          )
        : undefined;
    if (!piece.reaches(boxMoved(b, m), corners)) return null;
    if (tag === "use") {
      const { href, ...rest } = attrs;
      return drawsAgain(ids.get(href.slice(1)), rest);
    }
    if (tag === "g") {
      if (attrs.id !== undefined) return drawsAgain(el, {});
      const at = mul(m, matrixOf(attrs.transform)),
        wide = Number(attrs["stroke-width"] ?? width),
        held = children.flatMap((c) => reaching(c, piece, at, wide) ?? []);
      return held.length ? { tag, attrs, children: held } : null;
    }
    // a plain rectangle, such as a ground, reaches no farther than what the piece shows: its layer is as large as what it holds
    if (tag === "rect" || RECTANGLE.test(attrs.d)) {
      const four =
          tag === "rect"
            ? cornersOf(b)
            : pathCommands(attrs.d)
                .slice(0, 4)
                .map(([, x, y]) => [x, y]),
        own = boxRound(four),
        upright = four.every(
          ([x, y]) =>
            (x === own[0] || x === own[2]) && (y === own[1] || y === own[3]),
        ),
        seen = grown(
          boxMoved(piece.shown, inverse(m)),
          later ? SQUEEZED : piece.wide ? FAR + 1 : PAST,
        );
      if (upright && !holds(seen, own)) {
        const [x0, y0, x1, y1] = within(seen, own).map(hundredth);
        if (!(x0 < x1 && y0 < y1)) return null;
        return {
          tag,
          attrs:
            tag === "rect"
              ? { ...attrs, x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
              : {
                  ...attrs,
                  d: `M${x0} ${y0}L${x1} ${y0}L${x1} ${y1}L${x0} ${y1}Z`,
                },
          children,
        };
      }
    }
    return tag === "path" ? drawsAgain(el, {}) : { tag, attrs, children };
  };
  const inPiece = (elements, piece) =>
    elements.flatMap((el) => reaching(el, piece, IDENTITY, 0) ?? []);

  // each run of what is painted, to be written once it is known what is drawn again
  const nodes = [];
  const drawn = drawnBy(
    root,
    box,
    clip === null ? [] : [clip],
    newId,
    (elements, film) => {
      const place = nodes.length,
        wide = !strip && (film || isPainted(elements, cornersOf(shown)));
      if (kind === "reflect") {
        const seen = pieces.reduce((b, { shown }) => around(b, shown), NOWHERE);
        const held = inPiece(elements, {
          wide,
          shown: seen,
          reaches: (b) => pieces.some((piece) => piece.reaches(b)),
        });
        if (!held.length) return "";
        nodes.push({ film, wide, held });
      } else {
        const held = pieces.map((piece) =>
          inPiece(elements, { ...piece, wide }),
        );
        if (!held.some((h) => h.length)) return "";
        nodes.push({ film, wide, pieces: held });
      }
      return `\u0000${place}\u0000`;
    },
    later && printsOnce(svg),
  );
  if (!drawn) return "";

  /* what is written once, before what it is drawn again in */
  let defined = "";
  const done = new Set(),
    names = new Map();
  /** an element as it is written in a definition: what it holds that is written already is drawn again */
  const definition = (el, id) => {
    const { tag, attrs, children } = el;
    if (attrs.id !== undefined) {
      if (done.has(el)) return tag === "g" ? `<use href="#${attrs.id}"/>` : "";
      done.add(el);
    }
    if (tag === "path") written(attrs.d.length);
    const its = attributes(id === undefined ? attrs : { id, ...attrs });
    return children.length
      ? `<${tag}${its}>${children.map((c) => definition(c)).join("")}</${tag}>`
      : `<${tag}${its}/>`;
  };
  /** writes what a text names that isn't written yet */
  const define = (text) => {
    for (const [, id] of text.matchAll(/(?:url\(#|href="#)([^")]+)/g)) {
      const el = ids.get(id);
      if (!el || done.has(el)) continue;
      // what it names comes first
      done.add(el);
      const inner = el.children.map(asWritten).join("");
      define(inner + attributes(el.attrs));
      done.delete(el);
      defined += definition(el);
    }
  };
  /** whether drawing a path again takes less than writing it each time */
  const isLong = (el, times) => {
    const long = asWritten(el).length;
    return long * (times - 1) > 20 * times + 10;
  };
  const textOf = (node) => {
    if (node.again) {
      const { again: el, attrs } = node,
        times = again.get(el);
      if (el.tag === "path" && el.attrs.id === undefined) {
        if (times < 2 || !isLong(el, times)) {
          written(el.attrs.d.length);
          return asWritten(el);
        }
        if (!names.has(el)) {
          names.set(el, newId());
          defined += definition(el, names.get(el));
        }
        return `<use href="#${names.get(el)}"${attributes(attrs)}/>`;
      }
      const placed = attrs.x || attrs.y || attrs.transform || attrs.style;
      if (times < 2 && !placed && !inside.has(el) && !done.has(el)) {
        const { id: _, ...own } = el.attrs,
          text = definition({ ...el, attrs: own });
        define(text);
        return text;
      }
      define(`href="#${el.attrs.id}"`);
      return `<use href="#${el.attrs.id}"${attributes(attrs)}/>`;
    }
    const { tag, attrs, children } = node,
      its = attributes(attrs);
    define(its);
    if (tag === "path") written(attrs.d.length);
    return children.length
      ? `<${tag}${its}>${children.map(textOf).join("")}</${tag}>`
      : `<${tag}${its}/>`;
  };
  const inMask = (k, { film, wide }, body) => {
    const { d, seams = "", box: its } = maskFor(pieces[k], wide),
      id = newId();
    written(d.length + seams.length);
    return `${maskOf(id, d, its, seams, later)}<g mask="url(#${id})">${film ? blackIn(its) : ""}${body}</g>`;
  };
  const moves = pieces.map(({ move }) =>
    attributes(transformOf(onPage(frame, move))),
  );
  const texts = nodes.map((node) => {
    const { film, held, pieces: each } = node;
    if (each)
      return each
        .map((h, k) =>
          h.length || film
            ? inMask(
                k,
                node,
                `<g${ISOLATE}${moves[k]}>${h.map(textOf).join("")}</g>`,
              )
            : "",
        )
        .join("");
    const id = newId(),
      body = held.map(textOf).join("");
    defined += `<g id="${id}">${body}</g>`;
    return pieces
      .map((_, k) =>
        inMask(k, node, `<use href="#${id}"${ISOLATE}${moves[k]}/>`),
      )
      .join("");
  });
  // biome-ignore lint/suspicious/noControlCharactersInRegex: no SVG holds one, so it marks where a run stands
  const out = drawn.replace(/\u0000(\d+)\u0000/g, (_, n) => texts[n]);
  // the masks of inks that stay whole are written with them
  for (const [, id] of drawn.matchAll(/ id="([^"]+)"/g))
    if (ids.has(id)) done.add(ids.get(id));
  define(drawn);
  return (defined && `<defs>${defined}</defs>`) + out;
}
