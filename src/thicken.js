// Thickens a drawing: every piece of it is made fatter or thinner about its own middle, until the ink there covers as much of
// the paper as is asked for. It works on what the pattern node wrote, read back as parts (bend.js), and gives parts again.
//
// A piece is one closed shape with its holes, or one line or arc of a stroke. The ground, a fill that holds the region's four
// corners, is the paper; everything else is ink, whatever its colour.
//
// How much of the region the ink covers as it was drawn, its `share`, is measured from the pieces, so nothing has to say how
// far apart they are: where the ink is to cover `tone` of the paper, a strip or a line is made `tone / share` times as wide.
//
// Its sums are + − × ÷ and Math.sqrt, abs, min, max, floor, ceil and round, which every engine rounds alike.

import { pathCommands, placed } from "./bend.js";
import { movePath } from "./moved-path.js";
import { length } from "./sums.js";

/** the most of the region that pieces, counted one by one, may cover and still be weighed */
const MOST_SHARE = 1.25;
/** no piece is drawn thinner than this, in page units: what follows an outline would flatten a thinner one to nothing */
const THINNEST = 0.4;
/** a stroke's widths are written in steps of this, so that its lengths of one width can share a path */
const WIDTHS = 0.2;
/** the shortest and longest that a line is cut into, in page units: between them, a length for each cell of the image */
const SHORT = 1,
  LONG = 4;
/** an outline is followed at half the length the amount varies over, between these */
const STEP = 3,
  LEAST = 0.5;
/** how much longer than wide a strip is */
const LONGER = 1.5;
/** how far an arc is from the straight lines it is measured by, and how many a curve is */
const FLAT = 0.02,
  CURVE = 8;

/** a point moved by less than this, in page units, is where it was: what taking it to a region's units and back rounds away */
const STILL = 1e-6;

/* ── measuring outlines ── */
/** points along an arc from a to b, b included, near enough together to measure it by */
function arcPoints(a, [, radius, large, sweep, ...b]) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    half = (dx * dx + dy * dy) / 4;
  if (!(half > 0)) return [b];
  const r = Math.max(radius, Math.sqrt(half)),
    off =
      ((large === sweep ? -1 : 1) *
        Math.sqrt(Math.max(0, r * r - half) / half)) /
      2,
    centre = [(a[0] + b[0]) / 2 - off * dy, (a[1] + b[1]) / 2 + off * dx],
    out = [];
  // the middle of the arc between two of its points, on the side that the sweep says
  const middle = (p, q, wide) => {
    let [x, y] = [(p[0] + q[0]) / 2 - centre[0], (p[1] + q[1]) / 2 - centre[1]],
      far = length(x, y);
    if (far < r * 1e-6) {
      // half a circle: a quarter turn from its first end
      [x, y] = sweep
        ? [centre[1] - p[1], p[0] - centre[0]]
        : [p[1] - centre[1], centre[0] - p[0]];
      far = length(x, y);
      wide = false;
    }
    const k = (wide ? -r : r) / far;
    return [centre[0] + x * k, centre[1] + y * k];
  };
  const halve = (p, q, wide, depth) => {
    const m = middle(p, q, wide),
      sag = length(m[0] - (p[0] + q[0]) / 2, m[1] - (p[1] + q[1]) / 2);
    if (depth > 0 && (sag > FLAT || depth > 8)) {
      halve(p, m, false, depth - 1);
      halve(m, q, false, depth - 1);
    } else out.push(q);
  };
  halve(a, b, large === 1, 9);
  return out;
}
/** points along a curve from a, its end included */
const curvePoints = (a, [letter, ...n]) =>
  Array.from({ length: CURVE }, (_, i) => {
    const t = (i + 1) / CURVE,
      s = 1 - t;
    return [0, 1].map((k) =>
      letter === "Q"
        ? s * s * a[k] + 2 * s * t * n[k] + t * t * n[2 + k]
        : s * s * s * a[k] +
          3 * s * s * t * n[k] +
          3 * s * t * t * n[2 + k] +
          t * t * t * n[4 + k],
    );
  });
/** the points a command adds after a point */
const pointsTo = (from, command) =>
  command[0] === "A"
    ? arcPoints(from, command)
    : command[0] === "L"
      ? [command.slice(1)]
      : curvePoints(from, command);
/** each of a path's lines: its commands and the points it is measured by */
function linesOf(commands) {
  const lines = [];
  let at;
  for (const c of commands) {
    if (c[0] === "M") lines.push({ commands: [c], points: [c.slice(1)] });
    else {
      const line = lines[lines.length - 1];
      line.commands.push(c);
      if (c[0] !== "Z") for (const p of pointsTo(at, c)) line.points.push(p);
    }
    if (c[0] !== "Z") at = c.slice(-2);
  }
  return lines;
}
/** a polygon's area, above 0 for one that runs clockwise on the page */
const areaOf = (points) => {
  let sum = 0;
  points.forEach(([x, y], i) => {
    const [u, v] = points[(i + 1) % points.length];
    sum += x * v - u * y;
  });
  return sum / 2;
};
const boxOf = (points) => {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) {
    b[0] = Math.min(b[0], x);
    b[1] = Math.min(b[1], y);
    b[2] = Math.max(b[2], x);
    b[3] = Math.max(b[3], y);
  }
  return b;
};
/** whether a polygon holds a point */
const holds = (points, [x, y]) => {
  let inside = false;
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
      inside = !inside;
  });
  return inside;
};
/** how far a point is from a line between two others */
const farFrom = ([x, y], [ax, ay], [bx, by]) => {
  const [dx, dy] = [bx - ax, by - ay],
    long = dx * dx + dy * dy,
    t =
      long > 0
        ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / long))
        : 0;
  return length(x - ax - t * dx, y - ay - t * dy);
};
/** the area of a polygon inside a region, a convex one given by its corners, clockwise */
function areaIn(points, corners) {
  let kept = points;
  corners.forEach(([ax, ay], i) => {
    const [bx, by] = corners[(i + 1) % corners.length],
      side = ([x, y]) => (bx - ax) * (y - ay) - (by - ay) * (x - ax),
      out = [];
    kept.forEach((p, k) => {
      const q = kept[(k + 1) % kept.length],
        [s, t] = [side(p), side(q)];
      if (s >= 0) out.push(p);
      if (s >= 0 !== t >= 0) {
        const u = s / (s - t);
        out.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]);
      }
    });
    kept = out;
  });
  return Math.abs(areaOf(kept));
}

/** how much longer twice a radius can be than half a circle is across, when both are written to a hundredth and then moved */
const ROUNDED = 0.04;
/**
 * Whether an outline is a circle in two halves. It can't be told by how wide it is: with its radius rounded up by a
 * two-hundredth, each half of a circle 7 across bends too little, and the two are a twentieth narrower than long
 */
const isCircle = (commands) => {
  if (commands.map(([letter]) => letter).join("") !== "MAAZ") return false;
  const [[, ...a], [, r, , sweep, ...b], [, s, , way, ...c]] = commands;
  return (
    r === s &&
    sweep === way &&
    length(c[0] - a[0], c[1] - a[1]) < ROUNDED &&
    2 * r - length(b[0] - a[0], b[1] - a[1]) < ROUNDED
  );
};

/* ── pieces ──
   A piece is `{ outlines, points, holes, area, width, middle, linear }`: `outlines`, its lines' commands; `points` and
   `holes`, polygons that measure it; `area`, the share of them that is ink; `width`, how wide it is across; `middle(p)`, the
   point of its middle that one of its own is scaled about; and `linear`, whether it is as much more ink as it is wider. A
   line of a stroke has its ends too, `line`, and an arc of one its command, `arc` */
/** a shape: a strip, whose middle is a straight line along it, or one scaled about its centre of area */
function shapePiece(outer, holes) {
  const { points, commands } = outer,
    twice = 2 * areaOf(points);
  const [ox, oy] = points[0];
  let [cx, cy] = [0, 0];
  points.forEach(([x, y], i) => {
    const [u, v] = points[(i + 1) % points.length],
      k = (x - ox) * (v - oy) - (u - ox) * (y - oy);
    cx += (x + u - 2 * ox) * k;
    cy += (y + v - 2 * oy) * k;
  });
  [cx, cy] = [ox + cx / (3 * twice), oy + cy / (3 * twice)];
  // the way it runs: along its longest straight side or, with none, the way its points are spread
  let [ux, uy, longest] = [1, 0, 0],
    at = commands[0].slice(1);
  for (const c of commands.slice(1)) {
    const to = c[0] === "Z" ? commands[0].slice(1) : c.slice(-2),
      far = length(to[0] - at[0], to[1] - at[1]);
    if ((c[0] === "L" || c[0] === "Z") && far > longest * (1 + 1e-6))
      [ux, uy, longest] = [(to[0] - at[0]) / far, (to[1] - at[1]) / far, far];
    at = to;
  }
  const box = boxOf(points);
  // a closing line a rounding long is no side
  if (longest < 0.05 * Math.max(box[2] - box[0], box[3] - box[1])) {
    let [xx, xy, yy] = [0, 0, 0];
    for (const [x, y] of points) {
      xx += (x - cx) * (x - cx);
      xy += (x - cx) * (y - cy);
      yy += (y - cy) * (y - cy);
    }
    const apart = length(xx - yy, 2 * xy),
      [a, b] = [xx - yy + apart, 2 * xy],
      far = length(a, b);
    [ux, uy] =
      far > 1e-6 * (xx + yy) ? [a / far, b / far] : yy > xx ? [0, 1] : [1, 0];
  }
  let [from, to, left, right] = [0, 0, 0, 0];
  for (const [x, y] of points) {
    const along = (x - cx) * ux + (y - cy) * uy,
      across = (y - cy) * ux - (x - cx) * uy;
    [from, to] = [Math.min(from, along), Math.max(to, along)];
    [left, right] = [Math.min(left, across), Math.max(right, across)];
  }
  const long = to - from,
    wide = right - left,
    circle = !holes.length && isCircle(commands),
    strip = !circle && long > LONGER * wide,
    outlines = [outer, ...holes].map((line) => line.commands);
  const piece = {
    outlines,
    // all pieces of a path have to run the same way round
    turned: twice < 0,
    points,
    holes: holes.map((line) => line.points),
    area: 1,
    // a circle's is that of a round one of as much ink: a rounding can leave it narrower one way
    width: circle
      ? 2 * Math.sqrt(Math.abs(twice) / 2 / Math.PI)
      : Math.min(wide, long),
    linear: strip,
    middle: () => [cx, cy],
  };
  if (strip) {
    const [first, last] = [from + wide / 2, to - wide / 2];
    piece.middle = ([x, y]) => {
      const along = Math.min(
        last,
        Math.max(first, (x - cx) * ux + (y - cy) * uy),
      );
      return [cx + ux * along, cy + uy * along];
    };
  } else {
    piece.spot = [cx, cy];
    piece.round =
      circle ||
      (!holes.length &&
        commands.every(([letter]) => "MAZ".includes(letter)) &&
        commands.every(
          ([letter, r]) =>
            letter !== "A" || Math.abs(2 * r - wide) < 0.05 * wide,
        ) &&
        Math.abs(long - wide) < 0.05 * wide);
  }
  return piece;
}
/** a straight line of a stroke, with round ends, so that lines that meet stay joined */
function linePiece(a, b, width, area) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]],
    long = dx * dx + dy * dy,
    far = Math.sqrt(long),
    h = width / 2,
    [nx, ny] = [(-dy / far) * h, (dx / far) * h],
    corner = ([x, y], side) => [x + side * nx, y + side * ny],
    [p, q, r, s] = [corner(a, -1), corner(b, -1), corner(b, 1), corner(a, 1)];
  return {
    line: [a, b],
    outlines: [
      [
        ["M", ...p],
        ["L", ...q],
        ["A", h, 0, 1, ...r],
        ["L", ...s],
        ["A", h, 0, 1, ...p],
        ["Z"],
      ],
    ],
    points: [p, q, r, s],
    holes: [],
    area,
    width,
    linear: true,
    middle: ([x, y]) => {
      const t = Math.min(
        1,
        Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / long),
      );
      return [a[0] + dx * t, a[1] + dy * t];
    },
  };
}
/** an arc of a stroke, as a band round its circle */
function arcPiece(a, command, width, area) {
  const between = [a, ...arcPoints(a, command)],
    b = between[between.length - 1],
    [, given, large, sweep] = command,
    m = between[Math.floor(between.length / 2)],
    // the centre, as far from the middle of the arc as from its ends
    [px, py] = [m[0] - a[0], m[1] - a[1]],
    [qx, qy] = [b[0] - a[0], b[1] - a[1]],
    det = 2 * (px * qy - py * qx),
    [pp, qq] = [px * px + py * py, qx * qx + qy * qy];
  if (Math.abs(det) < 1e-6 * qq) return null;
  const c = [
      a[0] + (qy * pp - py * qq) / det,
      a[1] + (px * qq - qx * pp) / det,
    ],
    r = Math.max(given, Math.sqrt(qq) / 2),
    h = Math.min(width / 2, r),
    at = (p, far) => [
      c[0] + ((p[0] - c[0]) * far) / r,
      c[1] + ((p[1] - c[1]) * far) / r,
    ],
    [outer, inner] = [r + h, r - h];
  const back =
    inner > r * 1e-3
      ? [
          ["L", ...at(b, inner)],
          ["A", inner, large, 1 - sweep, ...at(a, inner)],
        ]
      : [["L", ...c]];
  return {
    arc: { a, command },
    outlines: [
      [
        ["M", ...at(a, outer)],
        ["A", outer, large, sweep, ...at(b, outer)],
        ...back,
        ["Z"],
      ],
    ],
    turned: !sweep,
    points: [
      ...between.map((p) => at(p, outer)),
      ...between.map((p) => at(p, inner)).reverse(),
    ],
    holes: [],
    area,
    width,
    linear: true,
    middle: (p) => {
      const far = length(p[0] - c[0], p[1] - c[1]);
      return far > r * 1e-6 ? at([...p], (r * r) / far) : m;
    },
    // the inner side of a band goes no farther in than the centre
    most: (p) => (length(p[0] - c[0], p[1] - c[1]) < r ? r / h : Infinity),
  };
}

/** how much of a dashed line is drawn, and how long its dashes are until they come round again */
function dashesOf({ "stroke-dasharray": given }) {
  if (given === undefined) return null;
  const list = given.split(" ").map(Number),
    all = list.length % 2 ? [...list, ...list] : list,
    period = all.reduce((sum, n) => sum + n, 0);
  return period > 0
    ? {
        period,
        drawn: all.reduce((sum, n, i) => (i % 2 ? sum : sum + n), 0) / period,
      }
    : null;
}
const HAIRLINE = 0.5;
/** a path's pieces, or null for one that is the ground: a fill of one outline that holds the region's corners */
function piecesOf(part, corners) {
  const { fill, stroke, "stroke-width": given = "1" } = part.attrs,
    lines = linesOf(placed(pathCommands(part.d), part.at)),
    width = Number(given),
    sealed = stroke === fill && width === HAIRLINE,
    out = [];
  if (fill !== undefined && fill !== "none") {
    const shapes = lines
      .map((line) => ({ ...line, area: areaOf(line.points) }))
      .filter(({ area }) => Math.abs(area) > 1e-6);
    const ground = ({ points }) =>
      corners.every(
        (p) =>
          holds(points, p) ||
          points.some(
            (a, i) => farFrom(p, a, points[(i + 1) % points.length]) < 0.05,
          ),
      );
    if (shapes.length === 1 && ground(shapes[0])) return null;
    // a line inside another that runs the other way is a hole in it: in the smallest such
    const holes = new Map();
    const outers = shapes.filter((one) => {
      const round = shapes
        .filter(
          (other) =>
            other !== one &&
            Math.sign(other.area) !== Math.sign(one.area) &&
            Math.abs(other.area) > Math.abs(one.area) &&
            holds(other.points, one.points[0]),
        )
        .sort((a, b) => Math.abs(a.area) - Math.abs(b.area))[0];
      if (!round) return true;
      if (!holes.has(round)) holes.set(round, []);
      holes.get(round).push(one);
      return false;
    });
    for (const one of outers)
      out.push({ ...shapePiece(one, holes.get(one) ?? []), ink: fill });
  }
  if (stroke !== undefined && stroke !== "none" && !sealed && width > 0) {
    const dashes = dashesOf(part.attrs),
      area = dashes?.drawn ?? 1;
    const add = (piece) => out.push({ ...piece, ink: stroke, dashes });
    const straight = (a, b) => {
      if (length(b[0] - a[0], b[1] - a[1]) > 1e-3)
        add(linePiece(a, b, width, area));
    };
    for (const { commands } of lines) {
      let at = commands[0].slice(1);
      for (const c of commands.slice(1)) {
        const to = c[0] === "Z" ? commands[0].slice(1) : c.slice(-2);
        if (c[0] === "A") {
          // one too flat to have a centre is a straight line
          const piece =
            length(to[0] - at[0], to[1] - at[1]) > 1e-3 &&
            arcPiece(at, c, width, area);
          if (piece) add(piece);
          else straight(at, to);
        } else if (c[0] === "Q" || c[0] === "C") {
          let from = at;
          for (const p of curvePoints(at, c)) {
            straight(from, p);
            from = p;
          }
        } else straight(at, to);
        at = to;
      }
    }
  }
  return out;
}

/**
 * A drawing's parts with its pieces found: a run of paths as `{ pieces }`, the ground as the part it is, and a group with what
 * it holds. `found` is told of each piece and each ground
 */
function read(parts, corners, found) {
  const out = [];
  let run = null;
  const visit = (part) => {
    // a cell drawn again is written out: no two of its copies come out alike
    if (part.of || part.ring) return part.parts.forEach(visit);
    if (part.d === undefined) {
      run = null;
      if (
        part.rect ||
        part.filter ||
        part.group === "mask" ||
        part.attrs.style !== undefined
      )
        found.overprints = true;
      else if (part.parts)
        out.push({ ...part, parts: read(part.parts, corners, found) });
      return;
    }
    const pieces = piecesOf(part, corners);
    if (!pieces) {
      run = null;
      found.grounds++;
      out.push(part);
      return;
    }
    if (part.attrs.style !== undefined) found.overprints = true;
    if (!run) {
      run = { pieces: [] };
      out.push(run);
    }
    // a faded path stays one, or it would be laid twice where its pieces overlap
    const { opacity } = part.attrs;
    for (const piece of pieces) {
      if (opacity !== undefined) piece.faded = { part, opacity };
      piece.part = part;
      piece.box = boxOf(piece.points);
      run.pieces.push(piece);
      found.pieces.push(piece);
    }
  };
  parts.forEach(visit);
  return out;
}
const newlyFound = () => ({ pieces: [], grounds: 0, overprints: false });

/**
 * The share of a region that a drawing's pieces cover, each cut to the region and counted by itself, or a refusal of a drawing
 * that can't be weighed. One that may be `plain`, with no pieces to thicken, isn't refused
 */
function shareOf({ pieces, grounds, overprints }, corners, refuse, plain) {
  if (overprints)
    refuse(
      "can't weigh an overprinting node inside its child; overprint the fill round it instead",
    );
  if (plain && !pieces.length) return 1;
  if (!grounds)
    refuse("needs a ground: nothing its child draws covers the region");
  const turned = areaOf(corners) < 0 ? [...corners].reverse() : corners;
  let sum = 0;
  for (const { points, holes, area } of pieces)
    sum +=
      area *
      holes.reduce(
        (left, hole) => left - areaIn(hole, turned),
        areaIn(points, turned),
      );
  const share = sum / areaOf(turned);
  if (!(share > 1e-6)) refuse("needs ink: its child draws only a ground");
  if (share > MOST_SHARE)
    refuse(
      `can't weigh pieces that cover ${Math.round(share * 100) / 100} times the region; the most is ${MOST_SHARE}`,
    );
  return share;
}
/** the share of a region that the pieces of a drawing cover (shareOf), from its parts */
export function weighed(parts, corners, refuse, plain) {
  const found = newlyFound();
  read(parts, corners, found);
  return shareOf(found, corners, refuse, plain);
}

/* ── which pieces share a path ── */
/** whether two pieces overlap as they were drawn, by more than neighbours that only meet do */
function overlap(p, q) {
  const [x0, y0, x1, y1] = p.box,
    size = Math.max(x1 - x0, y1 - y0),
    k = 1 - Math.min(0.5, 0.4 / (size || 1)),
    [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2],
    a = p.points.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]),
    b = q.points;
  if (a.some((n) => holds(b, n)) || b.some((n) => holds(a, n))) return true;
  const side = ([ax, ay], [bx, by], [x, y]) =>
    (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  return a.some((s, i) => {
    const t = a[(i + 1) % a.length];
    return b.some((u, j) => {
      const v = b[(j + 1) % b.length];
      return (
        side(s, t, u) > 0 !== side(s, t, v) > 0 &&
        side(u, v, s) > 0 !== side(u, v, t) > 0
      );
    });
  });
}
/** how many pieces compared count as a point thickened */
const COMPARED = 10;
/** how large a square of the page is that pieces are looked for in */
const SQUARE = 16;
/**
 * Pieces in the order they are painted, gathered by ink: a piece joins the last ones of its ink unless it was painted over
 * one of another ink since. Pieces that only meet have no order, so those of one ink are painted together
 */
function gathered(pieces, count) {
  const groups = [],
    last = new Map(),
    squares = new Map(),
    // an ink by itself has nothing to be painted over or under
    mixed =
      new Set(pieces.map((p) => p.ink)).size > 1 || pieces.some((p) => p.faded);
  const squaresOf = ([x0, y0, x1, y1]) => {
    const out = [];
    for (let i = Math.floor(x0 / SQUARE); i <= Math.floor(x1 / SQUARE); i++)
      for (let j = Math.floor(y0 / SQUARE); j <= Math.floor(y1 / SQUARE); j++)
        out.push(i * 1048576 + j);
    return out;
  };
  for (const piece of pieces) {
    const key = piece.faded?.part ?? piece.ink;
    let place = last.get(key);
    if (place !== undefined && mixed) {
      const near = new Set(
        squaresOf(piece.box).flatMap((s) => squares.get(s) ?? []),
      );
      count(near.size / COMPARED);
      for (const other of near)
        if (
          other.group > place &&
          other.box[0] < piece.box[2] &&
          other.box[2] > piece.box[0] &&
          other.box[1] < piece.box[3] &&
          other.box[3] > piece.box[1] &&
          overlap(piece, other)
        ) {
          place = undefined;
          break;
        }
    }
    if (place === undefined) {
      place = groups.length;
      groups.push([]);
      last.set(key, place);
    }
    piece.group = place;
    groups[place].push(piece);
    if (mixed)
      for (const s of squaresOf(piece.box)) {
        if (!squares.has(s)) squares.set(s, []);
        squares.get(s).push(piece);
      }
  }
  return groups;
}

/* ── writing ── */
const lineBetween = (a, b) => ({
  segments: [[a, b]],
  points: [a, b],
  closed: false,
  box: boxOf([a, b]),
});
/**
 * Straight strokes of one width as the fewest lines: one that begins or ends where another does, as written, carries it on.
 * With round caps and joins they draw the same, however they are run
 */
function carriedOn(lines) {
  const ends = new Map(),
    out = [];
  const key = ([x, y]) => `${Math.round(x * 10)} ${Math.round(y * 10)}`;
  for (const { points } of lines) {
    const [a, b] = points,
      line = ends.get(key(a)) ?? ends.get(key(b)),
      to = line && ends.get(key(a)) === line ? b : a;
    if (!line) {
      const begun = { points: [a, b] };
      out.push(begun);
      ends.set(key(b), begun);
      continue;
    }
    ends.delete(key(line.points.at(-1)));
    line.points.push(to);
    ends.set(key(to), line);
  }
  return out.map(({ points }) => ({
    segments: points.slice(1).map((p, i) => [points[i], p]),
    points,
    closed: false,
    box: boxOf(points),
  }));
}
const backwards = (segments) =>
  segments.map((s) => s.slice().reverse()).reverse();
const reaches = ([x0, y0, x1, y1], view, by) =>
  x1 > view[0] - by &&
  x0 < view[2] + by &&
  y1 > view[1] - by &&
  y0 < view[3] + by;

/**
 * A drawing's parts with each piece thickened.
 * @param {object[]} parts  as bend.js reads them
 * @param {{
 *   corners: number[][],
 *   view: number[],
 *   by: (point: number[]) => number,
 *   to: (point: number[]) => number,
 *   lightest: number,
 *   darkest: number,
 *   varies: number,
 *   step: number,
 *   before: ((point: number[]) => number[]) | null,
 *   after: ((point: number[]) => number[]) | null,
 *   share: number | null,
 *   plain: boolean,
 *   scaled?: boolean,
 *   refuse: (message: string) => never,
 *   count: (points: number) => void,
 *   tolerance: number,
 * }} options  points are the page's: `corners`, the region's, in turn; `view`, the box that shows; `by` and `to`, the move's
 *   amounts at a piece's middle, once the moves before it are made; `varies`, the smallest length they vary over; `step`,
 *   how closely the other moves have to be followed; `before` and `after`, those moves, each null when there are none;
 *   `share`, that of the region the ink covers, when it has been measured; `plain`, whether a drawing with no pieces is left
 *   as it is, instead of being refused; `scaled`, whether a wrap is to scale what is drawn, each part of it about one place, so
 *   that a stroke holds no more than one piece; and `count`, told of the points thickened
 */
export function thickened(parts, options) {
  const {
    corners,
    view,
    by,
    to,
    lightest,
    darkest,
    varies,
    before,
    after,
    scaled: apart = false,
    refuse,
    count,
    tolerance,
  } = options;
  const found = newlyFound(),
    tree = read(parts, corners, found),
    share = options.share ?? shareOf(found, corners, refuse, options.plain),
    alone = !before && !after,
    fitTo = (step) => ({
      tolerance,
      step: Math.max(LEAST, Math.min(STEP, varies / 2, step)),
    }),
    fit = fitTo(options.step),
    cut = Math.max(SHORT, Math.min(LONG, varies));

  /** how many times as large a piece is drawn where its middle stands at a point */
  const times = ({ linear, width }, at) => {
    count(1);
    const wanted = (lightest + (darkest - lightest) * to(at)) / share,
      k = 1 + by(at) * ((linear ? wanted : Math.sqrt(wanted)) - 1);
    return Math.max(k, THINNEST / width);
  };
  /** where a point of a piece goes, with the moves before and after */
  const scaled = (piece, first = (p) => p, last = (p) => p) => {
    const fixed = piece.spot && first(piece.spot),
      always = fixed && times(piece, fixed);
    return (p) => {
      count(1);
      const middle = fixed ?? first(piece.middle(p)),
        k = Math.min(
          always ?? times(piece, middle),
          piece.most?.(p) ?? Infinity,
        ),
        q = first(p);
      return last([
        middle[0] + (q[0] - middle[0]) * k,
        middle[1] + (q[1] - middle[1]) * k,
      ]);
    };
  };
  const outlined = (piece, to, fit) =>
    piece.outlines.flatMap((commands) =>
      movePath(commands, to, fit).map(({ segments, closed, points }) => ({
        segments: piece.turned ? backwards(segments) : segments,
        points,
        closed,
        box: boxOf(points),
      })),
    );
  /** a piece with the other moves made: `lines`, its outlines, and `still`, whether they all leave it where it is */
  const placed = (piece) => {
    let still = true;
    const told = (move) =>
      move
        ? (p) => {
            const q = move(p);
            still &&=
              Math.abs(q[0] - p[0]) < STILL && Math.abs(q[1] - p[1]) < STILL;
            return q;
          }
        : undefined;
    const lines = outlined(
      piece,
      scaled(piece, told(before), told(after)),
      fit,
    );
    return { still, lines };
  };
  const steps = (width) =>
    Math.max(Math.round(THINNEST / WIDTHS), Math.round(width / WIDTHS));
  /**
   * a stroke's line cut into lengths of one width each, given to `put(width, from, to)`; a dashed one between its dashes.
   * `still`, whether the other moves leave it where it is
   */
  const lengths = (piece, still, put) => {
    const [a, b] = piece.line,
      [dx, dy] = [b[0] - a[0], b[1] - a[1]],
      far = length(dx, dy),
      { period } = piece.dashes ?? {},
      each = period ? period * Math.ceil(cut / period) : cut,
      n = period
        ? Math.max(1, Math.ceil(far / each - 1e-6))
        : Math.max(1, Math.round(far / each)),
      share = period ? each / far : 1 / n,
      point = (i) => {
        const t = Math.min(1, i * share);
        return [a[0] + dx * t, a[1] + dy * t];
      };
    // no width: nothing of the line has been in sight yet, and that much isn't drawn
    let [from, width] = [0, 0];
    for (let i = 0; i < n; i++) {
      const [p, q] = [point(i), point(i + 1)],
        middle = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2],
        // what is out of sight isn't measured
        shows = reaches(boxOf([p, q]), view, 2 * piece.width + LONG),
        w =
          shows || !still
            ? steps(
                times(piece, still ? middle : (before?.(middle) ?? middle)) *
                  piece.width,
              )
            : width;
      if (i > 0 && (w !== width || apart)) {
        if (width) put(width, point(from), p);
        from = i;
      }
      width = w;
    }
    if (width) put(width, point(from), b);
  };
  /** the parts that draw pieces of one ink: a fill, and a stroke for each width */
  let made = 0;
  const partOf = (attrs, lines) => ({
    d: "",
    at: [0, 0],
    attrs,
    // two of them are never the same outline
    name: `thick ${made++}`,
    bent: { lines, folded: false, points: [] },
  });
  const written = (group) => {
    const fills = [],
      strokes = new Map(),
      [{ ink, faded }] = group;
    const stroke = (piece, width, line) => {
      const { part, dashes } = piece,
        attrs = dashes
          ? {
              "stroke-dasharray": part.attrs["stroke-dasharray"],
              ...(part.attrs["stroke-dashoffset"] === undefined
                ? {}
                : { "stroke-dashoffset": part.attrs["stroke-dashoffset"] }),
              "stroke-linecap": part.attrs["stroke-linecap"] ?? "butt",
            }
          : { "stroke-linecap": "round" },
        key = `${String(width).padStart(6)} ${Object.values(attrs)}${apart ? ` ${strokes.size}` : ""}`;
      if (!strokes.has(key))
        strokes.set(key, {
          attrs: {
            fill: "none",
            stroke: ink,
            "stroke-width": String(Math.round(width * WIDTHS * 10) / 10),
            ...attrs,
          },
          lines: [],
        });
      strokes.get(key).lines.push(line);
    };
    for (const piece of group) {
      if (piece.dashes) {
        // dashes are measured along the line, so its width is all that changes
        const through = (p) => {
          count(1);
          const q = before ? before(p) : p;
          return after ? after(q) : q;
        };
        const centre = (commands) =>
          movePath(commands, through, fit).map((line) => ({
            ...line,
            box: boxOf(line.points),
          }))[0];
        if (piece.line)
          lengths(piece, alone, (width, a, b) =>
            stroke(
              piece,
              width,
              alone
                ? lineBetween(a, b)
                : centre([
                    ["M", ...a],
                    ["L", ...b],
                  ]),
            ),
          );
        else {
          const { a, command } = piece.arc,
            middle = piece.points[Math.floor(piece.points.length / 4)],
            m = piece.middle(middle);
          stroke(
            piece,
            steps(times(piece, before?.(m) ?? m) * piece.width),
            centre([["M", ...a], command]),
          );
        }
        continue;
      }
      const { still, lines } = alone ? { still: true } : placed(piece),
        // as strokes, where they can be
        plainly = still && !faded && !apart,
        cuts = [];
      if (plainly && piece.line)
        lengths(piece, true, (...cut) => cuts.push(cut));
      // beside lines that are moved, one of several widths would show its steps, and take more room than its outline
      if (plainly && piece.line && (alone || cuts.length <= 1))
        for (const [width, a, b] of cuts)
          stroke(piece, width, lineBetween(a, b));
      else if (plainly && piece.round)
        stroke(
          piece,
          steps(times(piece, piece.spot) * piece.width),
          lineBetween(piece.spot, piece.spot),
        );
      else
        for (const line of still
          ? outlined(piece, scaled(piece), fitTo(Infinity))
          : lines)
          fills.push(line);
    }
    const opacity = faded ? { opacity: faded.opacity } : {};
    return [
      ...(fills.length ? [partOf({ fill: ink, ...opacity }, fills)] : []),
      ...[...strokes.entries()]
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([, { attrs, lines }]) => {
          // a dash is measured along its own line
          if (attrs["stroke-dasharray"])
            return partOf({ ...attrs, ...opacity }, lines);
          const run = carriedOn(lines),
            joins = run.some(({ segments }) => segments.length > 1)
              ? { "stroke-linejoin": "round" }
              : {};
          return partOf({ ...attrs, ...joins, ...opacity }, run);
        }),
    ];
  };
  const write = (list) =>
    list.flatMap((one) =>
      one.pieces
        ? gathered(one.pieces, count).flatMap(written)
        : one.parts
          ? [{ ...one, parts: write(one.parts) }]
          : [one],
    );
  return write(tree);
}
