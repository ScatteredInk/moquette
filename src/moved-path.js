// Path data for an outline whose every point is moved: a line may become a curve, and an arc no longer one of a circle.
// `movePath` fits lines and cubic curves to the moved outline, and `writePath` writes one as path data.
//
// The fit works from the outline before it is moved. Each line, arc or curve of it is followed in small steps and each
// step's end moved; the longest run one cubic can hold is taken first, then the longest from there. A curve's ends lie
// on the moved outline and leave it in the direction the outline does there, so runs join without a corner where the
// moved outline has none. The points followed are all that is measured: `movePath` says what lies between them.
//
// Only + − × ÷ and Math.sqrt, abs, min, max, floor and round are used, whose results JavaScript fixes to the last bit, so
// every engine writes the same path as long as `move` gives the same numbers.

/** how many times a step can be halved where the moved points lie far apart, or a line between two isn't near enough */
const HALVINGS = 10;
/** how much of the tolerance is allowed at the points followed: the rest is for what lies between them */
const KEPT = 0.85;
/** how far a point may lie off the line through the two before it: the square of how many times what is allowed at a point */
const OFF = 4;
/** how far along a step its direction is taken */
const NUDGE = 1 / 1024;
/** the square of the cosine of the turn, 30°, from which points are taken to pass a corner */
const SHARP = 0.75;
/** how much farther a curve may run ahead of the moved points, or behind them, than it may lie to the side of them, away from
 * tight turns */
const ALONG = 2;

const distance = (a, b) => {
  const x = b[0] - a[0];
  const y = b[1] - a[1];
  return Math.sqrt(x * x + y * y);
};
const between = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];

/** how far a point is from the line between two others, from its nearer end where it is past one */
function fromLine(p, a, b) {
  const x = b[0] - a[0];
  const y = b[1] - a[1];
  const square = x * x + y * y;
  if (square === 0) return distance(p, a);
  const px = p[0] - a[0];
  const py = p[1] - a[1];
  const t = Math.min(1, Math.max(0, (px * x + py * y) / square));
  const dx = px - x * t;
  const dy = py - y * t;
  return Math.sqrt(dx * dx + dy * dy);
}

/* ── the pieces of an outline: the point at each t from 0 to 1, and how long it is, or a little more ── */

const linePiece = (a, b) => ({
  at: (t) => between(a, b, t),
  length: distance(a, b),
});

function curvePiece(points) {
  let length = 0;
  for (let i = 1; i < points.length; i++)
    length += distance(points[i - 1], points[i]);
  const at = (t) => {
    let level = points;
    while (level.length > 1)
      level = level.slice(1).map((p, i) => between(level[i], p, t));
    return level[0];
  };
  return { at, length };
}

/**
 * An arc of a circle from a to b, as SVG draws it: a radius too short to reach is lengthened. It is halved until each
 * part turns through 45° or less, and each part is a quadratic curve with a weight, which is a circle's arc exactly
 */
function arcPiece(a, b, radius, large, sweep) {
  const chord = distance(a, b);
  const r = Math.max(radius, chord / 2);
  /** the middle of the arc between two points, `high` above the line between them */
  const middle = (p, q, high) => {
    const long = distance(p, q);
    const side = (sweep ? high : -high) / long;
    return [
      (p[0] + q[0]) / 2 + (q[1] - p[1]) * side,
      (p[1] + q[1]) / 2 - (q[0] - p[0]) * side,
    ];
  };
  const inside = (long) => Math.sqrt(Math.max(0, r * r - (long * long) / 4));
  let points = [
    a,
    middle(a, b, large ? r + inside(chord) : r - inside(chord)),
    b,
  ];
  // the line across 45° of a circle is 0.7654 of its radius. Each time halves the parts, of which none starts above 180°
  for (let n = 0; n < 4 && distance(points[0], points[1]) > 0.77 * r; n++)
    points = points.flatMap((p, i) => {
      const q = points[i + 1];
      return q ? [p, middle(p, q, r - inside(distance(p, q)))] : [p];
    });
  const parts = points.slice(1).map((q, i) => {
    const p = points[i];
    const long = distance(p, q);
    const weight = inside(long) / r;
    return {
      p,
      q,
      weight,
      // where the arc's directions at its two ends meet
      corner: middle(p, q, (long * long) / (4 * r * weight)),
    };
  });
  const at = (t) => {
    const n = Math.min(parts.length - 1, Math.floor(t * parts.length));
    const { p, q, weight, corner } = parts[n];
    const u = t * parts.length - n;
    const first = (1 - u) * (1 - u);
    const mid = 2 * weight * u * (1 - u);
    const last = u * u;
    const all = first + mid + last;
    return [
      (first * p[0] + mid * corner[0] + last * q[0]) / all,
      (first * p[1] + mid * corner[1] + last * q[1]) / all,
    ];
  };
  // a part is up to 3% longer than the line across it
  return {
    at,
    length: 1.03 * parts.reduce((sum, { p, q }) => sum + distance(p, q), 0),
  };
}

/* ── fitting ── */

/**
 * The lines and curves that follow a piece moved by `move`, each [from, to] or [from, handle, handle, to], and the moved
 * points they were fitted to
 */
function followPiece({ at, length }, a, b, move, { tolerance, step }) {
  const near = KEPT * tolerance;
  // the ends are given, not worked out, so that a piece ends exactly where the next begins
  const moved = (t) => move(t === 0 ? a : t === 1 ? b : at(t));
  // the steps' ends: `T` how far along the piece each is, and `Q` the point moved
  let T = [0];
  let Q = [moved(0)];
  // a step is halved while the moved points lie far apart, or its middle isn't near the line across it
  const take = (t, q, depth) => {
    const a = Q[Q.length - 1];
    const m = (T[T.length - 1] + t) / 2;
    const middle = depth === HALVINGS ? null : moved(m);
    if (
      middle &&
      (distance(a, q) > 2 * step || fromLine(middle, a, q) > near)
    ) {
      take(m, middle, depth + 1);
      take(t, q, depth + 1);
      return;
    }
    if (middle) {
      T.push(m);
      Q.push(middle);
    }
    T.push(t);
    Q.push(q);
  };
  const count = Math.max(2, Math.floor(length / step) + 1);
  for (let i = 1; i <= count; i++) take(i / count, moved(i / count), 0);
  // a corner may be hidden within a step, whose neighbours then lie off the line it draws: steps are halved until a sharp
  // turn is found to within what is left of the tolerance, and until no point is far off the line through the two before
  // it, or the two after. Before the first point and after the last, that line is the outline's direction there
  const first = moved(T[1] * NUDGE);
  const end = moved(1 - (1 - T[T.length - 2]) * NUDGE);
  const finest = tolerance - near;
  const corner = finest * finest;
  const off = OFF * near * near;
  let corners = new Set();
  for (let n = 0; ; n++) {
    const halved = [];
    corners = new Set();
    let vx = first[0] - Q[0][0];
    let vy = first[1] - Q[0][1];
    let before = vx * vx + vy * vy;
    for (let k = 0; k < Q.length; k++) {
      const inside = k + 1 < Q.length;
      const wx = inside ? Q[k + 1][0] - Q[k][0] : Q[k][0] - end[0];
      const wy = inside ? Q[k + 1][1] - Q[k][1] : Q[k][1] - end[1];
      const after = wx * wx + wy * wy;
      const along = vx * wx + vy * wy;
      const across = (vx * wy - vy * wx) * (vx * wy - vy * wx);
      const sharp = along <= 0 || along * along < SHARP * before * after;
      if (sharp) corners.add(k);
      // the step from k - 1, or k, is halved. One that folds back may end near where it began, so what counts is how long
      // it is before it is moved, too. Where three points in a row are one, the outline is held there, and nothing is hidden
      const held = before === 0 && after === 0;
      const halve = (own, other, i) =>
        !held &&
        own <= 4 * step * step &&
        ((sharp && (own > corner || (T[i + 1] - T[i]) * length > finest)) ||
          across > off * other);
      if (
        k > 0 &&
        halved[halved.length - 1] !== k &&
        halve(before, after, k - 1)
      )
        halved.push(k);
      if (inside && halve(after, before, k)) halved.push(k + 1);
      vx = wx;
      vy = wy;
      before = after;
    }
    if (!halved.length || n === HALVINGS) break;
    const steps = T;
    const points = Q;
    T = [];
    Q = [];
    let next = 0;
    for (let k = 0; k < steps.length; k++) {
      if (halved[next] === k) {
        const m = (steps[k - 1] + steps[k]) / 2;
        T.push(m);
        Q.push(moved(m));
        next++;
      }
      T.push(steps[k]);
      Q.push(points[k]);
    }
  }
  const last = T.length - 1;
  // `S` the length of the moved line up to each, and `J` how many jumps there are before it: steps whose ends stayed far
  // apart however often they were halved. `C` is how many corners there are up to each, itself included
  const S = [0];
  const J = [0];
  const C = [0];
  for (let k = 1; k <= last; k++) {
    const long = distance(Q[k - 1], Q[k]);
    S.push(S[k - 1] + long);
    J.push(J[k - 1] + (long > 2 * step ? 1 : 0));
    C.push(C[k - 1] + (corners.has(k) ? 1 : 0));
  }

  // the points near which the outline turns back: a curve that ran ahead of them there, or behind, would miss the end of
  // the turn by as much
  const tight = [];
  const reach = 2 * ALONG * near;
  let from = 0;
  let to = 0;
  for (let k = 0; k <= last; k++) {
    while (S[k] - S[from + 1] >= reach) from++;
    while (to < last && S[to] - S[k] < reach) to++;
    const x = (Q[k][0] - Q[from][0]) * (Q[to][0] - Q[k][0]);
    const y = (Q[k][1] - Q[from][1]) * (Q[to][1] - Q[k][1]);
    tight.push(x + y < 0);
  }

  // the direction the moved outline leaves a point in, ahead (1) or back (-1), as a line of length 1
  const directions = new Map();
  const direction = (i, way) => {
    const key = way * (i + 1);
    if (!directions.has(key)) {
      const next = moved(T[i] + (T[i + way] - T[i]) * NUDGE);
      // nowhere, if the move holds the outline still here: no curve is fitted, as its handles would have no length
      const long = distance(Q[i], next) || 1;
      directions.set(key, [
        (next[0] - Q[i][0]) / long,
        (next[1] - Q[i][1]) / long,
      ]);
    }
    return directions.get(key);
  };

  /** the line from one step's end to another's, if the points between are near it */
  const straight = (i, j) => {
    // the middle first: it is where a bend shows most
    if (fromLine(Q[Math.floor((i + j) / 2)], Q[i], Q[j]) > near) return null;
    for (let k = i + 1; k < j; k++)
      if (fromLine(Q[k], Q[i], Q[j]) > near) return null;
    return [Q[i], Q[j]];
  };
  /** the cubic nearest to the points between two steps' ends, by least squares (Schneider's method), if it is near enough */
  const curve = (i, j) => {
    const a = Q[i];
    const b = Q[j];
    const out = direction(i, 1);
    const back = direction(j, -1);
    const long = S[j] - S[i];
    const share = (k) => (S[k] - S[i]) / long;
    const both = out[0] * back[0] + out[1] * back[1];
    let c00 = 0;
    let c01 = 0;
    let c11 = 0;
    let x0 = 0;
    let x1 = 0;
    for (let k = i + 1; k < j; k++) {
      const t = share(k);
      const s = 1 - t;
      const b1 = 3 * s * s * t;
      const b2 = 3 * s * t * t;
      const start = s * s * s + b1;
      const end = b2 + t * t * t;
      const x = Q[k][0] - a[0] * start - b[0] * end;
      const y = Q[k][1] - a[1] * start - b[1] * end;
      c00 += b1 * b1;
      c01 += b1 * b2 * both;
      c11 += b2 * b2;
      x0 += b1 * (out[0] * x + out[1] * y);
      x1 += b2 * (back[0] * x + back[1] * y);
    }
    const det = c00 * c11 - c01 * c01;
    const l = (x0 * c11 - x1 * c01) / det;
    const r = (c00 * x1 - c01 * x0) / det;
    // a handle that points backwards makes a loop; one longer than the run throws the curve far out between two points
    // it passes, where none shows it. NaN is refused too
    if (!(l > 0 && l <= long && r > 0 && r <= long)) return null;
    const p = [a[0] + out[0] * l, a[1] + out[1] * l];
    const q = [b[0] + back[0] * r, b[1] + back[1] * r];
    for (let k = i + 1; k < j; k++) {
      const t = share(k);
      const s = 1 - t;
      // the curve at t is t of the way along a line that touches it there
      const b0 = s * s;
      const b1 = 2 * s * t;
      const b2 = t * t;
      const x0 = b0 * a[0] + b1 * p[0] + b2 * q[0];
      const y0 = b0 * a[1] + b1 * p[1] + b2 * q[1];
      const vx = b0 * p[0] + b1 * q[0] + b2 * b[0] - x0;
      const vy = b0 * p[1] + b1 * q[1] + b2 * b[1] - y0;
      const dx = x0 + vx * t - Q[k][0];
      const dy = y0 + vy * t - Q[k][1];
      const v = Math.sqrt(vx * vx + vy * vy);
      if (
        Math.abs(dx * vy - dy * vx) > near * v ||
        Math.abs(dx * vx + dy * vy) > (tight[k] ? 1 : ALONG) * near * v
      )
        return null;
    }
    return [a, p, q, b];
  };
  // a jump is a line of its own, unless every step is as far as one, as they are when the outline is much enlarged
  const fitted = (i, j) => {
    const jumps = J[j] - J[i];
    if (jumps && jumps < j - i) return null;
    return (
      straight(i, j) ??
      (j - i > 2 && !jumps && C[j - 1] === C[i] ? curve(i, j) : null)
    );
  };

  const segments = [];
  /** the longest run found from one step's start: twice as far each time, then between what fitted and what didn't */
  const longest = (i) => {
    let found = fitted(i, last);
    if (found) return [last, found];
    let good = i;
    let bad = last;
    for (let far = 4; i + far < bad; far *= 2) {
      const next = fitted(i, i + far);
      if (next) [good, found] = [i + far, next];
      else bad = i + far;
    }
    while (bad - good > 1) {
      const m = Math.floor((good + bad) / 2);
      const next = fitted(i, m);
      if (next) [good, found] = [m, next];
      else bad = m;
    }
    return [good, found];
  };
  for (let i = 0; i < last; ) {
    const [end, found] = longest(i);
    segments.push(found);
    i = end;
  }
  return { segments, points: Q };
}

/**
 * The lines and curves that follow an outline after every point of it is moved, one entry for each of its lines (each
 * "M"). A piece is followed from the same end whichever way it is drawn, so two outlines with an edge in common are given
 * the same curves along it (a curve back to its own start is followed as drawn).
 *
 * What a caller must pass:
 * - `commands`: the outline before it is moved, as absolute path commands with finite numbers in the drawing's units, in the
 *   form of a shape's: ["M", x, y], ["L", x, y], ["A", radius, large, sweep, x, y], ["C", …], ["Q", …], ["Z"];
 * - `move`: takes a point, [x, y], and gives the moved point as a new one, always the same for the same point. A caller
 *   checks the numbers it gives are finite first, to say what they came from: the error here can't. A caller that limits
 *   the work counts its calls. It may jump: a line is drawn across the jump;
 * - `tolerance`: how far the curves may lie from the moved outline. 0.15 is less than shows beside a hairline. Only the
 *   points followed are measured, so a slight kink between two of them can lie farther off, by up to about half as much
 *   again (0.21 for 0.15 is the most seen). Rounding in `writePath` adds up to 0.71 of its last place;
 * - `step`: how far apart the points followed along the outline are, before they are moved. What `move` does within a step
 *   and undoes by its end may not be seen, so it should be smaller than the narrowest thing `move` does. 3 does for bends
 *   some 6 units across.
 * @param {Array<Array<string | number>>} commands
 * @param {(point: [number, number]) => [number, number]} move
 * @param {{ tolerance: number, step: number }} options
 * @returns {Array<{ segments: number[][][], points: number[][], closed: boolean }>} for each line its segments, [from, to] or
 *   [from, handle, handle, to], and the moved points in order, which its box and comparisons with other lines are made from
 * @throws {Error} if `move` gives a point that isn't two finite numbers
 */
export function movePath(commands, move, options) {
  const checked = (point) => {
    const to = move(point);
    if (!(Number.isFinite(to[0]) && Number.isFinite(to[1])))
      throw new Error(
        `the point ${point.join(", ")} was moved to ${to.join(", ")}, which isn't a point`,
      );
    return to;
  };
  const lines = [];
  let line = null;
  let here = [0, 0];
  let start = here;
  const open = () => {
    line = { segments: [], points: [checked(here)], closed: false };
    lines.push(line);
  };
  const follow = (to, piece) => {
    // after a "Z", what follows without an "M" is a line of its own from the same start
    if (!line || line.closed) open();
    const back = here[0] > to[0] || (here[0] === to[0] && here[1] > to[1]);
    const [a, b] = back ? [to, here] : [here, to];
    const { segments, points } = followPiece(
      piece(a, b, back),
      a,
      b,
      checked,
      options,
    );
    if (back) {
      segments.reverse();
      for (const s of segments) s.reverse();
      points.reverse();
    }
    for (const s of segments) line.segments.push(s);
    for (let i = 1; i < points.length; i++) line.points.push(points[i]);
    here = to;
  };
  for (const [letter, ...n] of commands) {
    if (letter === "Z") {
      if (!line) continue;
      if (here[0] !== start[0] || here[1] !== start[1])
        follow(start, linePiece);
      line.closed = true;
      continue;
    }
    const to = n.slice(-2);
    if (letter === "M") {
      here = to;
      start = to;
      open();
    } else if (letter === "L") follow(to, linePiece);
    else if (letter === "A") {
      // an arc back to where it starts isn't drawn
      if (to[0] === here[0] && to[1] === here[1]) continue;
      follow(to, (a, b, back) =>
        n[0] === 0
          ? linePiece(a, b)
          : arcPiece(a, b, n[0], n[1], back ? 1 - n[2] : n[2]),
      );
    } else {
      const points = [here];
      for (let i = 0; i < n.length; i += 2) points.push([n[i], n[i + 1]]);
      follow(to, (_a, _b, back) =>
        curvePiece(back ? points.reverse() : points),
      );
    }
  }
  return lines;
}

/* ── writing ── */

/** a number as short as path data allows: no 0 before the point */
export const shortest = (n) => String(n).replace(/^(-?)0\./, "$1.");

/** numbers one after another, with a space only where the next would run into the last: their text, and the last's */
export function joined(numbers, before = "") {
  let out = "";
  let last = before;
  for (const n of numbers) {
    const text = shortest(n);
    const apart =
      text[0] === "-" || (text[0] === "." && last.includes(".")) || last === "";
    out += apart ? text : ` ${text}`;
    last = text;
  }
  return [out, last];
}

/** the sides of a box, [left, top, right, bottom], that all of some points are past, as bits */
const pastSides = (points, [left, top, right, bottom]) =>
  (points.every(([x]) => x < left) ? 1 : 0) +
  (points.every(([, y]) => y < top) ? 2 : 0) +
  (points.every(([x]) => x > right) ? 4 : 0) +
  (points.every(([, y]) => y > bottom) ? 8 : 0);

/**
 * Segments with every run that is wholly past one side of a box drawn as one straight line. That line is past the side too,
 * so what a fill or a line shows in the box is the same
 */
function straightOutside(segments, box) {
  const out = [];
  let past = 0;
  for (const s of segments) {
    const sides = pastSides(s, box);
    const [from, to] = [s[0], s.at(-1)];
    const shared = sides & past;
    if (shared) out[out.length - 1] = [out.at(-1)[0], to];
    else out.push(sides ? [from, to] : s);
    past = shared || sides;
  }
  return out;
}

/**
 * One of `movePath`'s lines as path data, in relative commands. Each step is taken between points already rounded, so
 * rounding never adds up along the path, and a closed line ends where it starts.
 *
 * What a caller must pass:
 * - `places`: how many decimal places are written. 1 goes with a tolerance of 0.15;
 * - `view`: optional, the box that shows, [left, top, right, bottom], grown by as far as a stroke can reach past its line: with
 *   mitre joins, which the straight lines drawn here may add, that is the mitre limit times half the stroke's width, and
 *   at least √2 times half its width with square caps. What is wholly past one side of it is drawn straight, or left out
 *   if that is all of the line. A dashed line has no `view`, as its dashes are measured along all of it. Nor has a line
 *   reused through `<use>`, as each use shows another part of it.
 * @param {{ segments: number[][][], closed: boolean }} line
 * @param {{ places: number, view?: [number, number, number, number] }} options
 * @returns {string}  path data, or "" for a line that shows nothing
 */
export function writePath({ segments, closed }, { places, view }) {
  if (!segments.length) return "";
  if (view && pastSides(segments.flat(), view)) return "";
  let unit = 1;
  for (let i = 0; i < places; i++) unit *= 10;
  // whole numbers of the last decimal place, so that steps between them are exact
  const whole = ([x, y]) => [Math.round(x * unit), Math.round(y * unit)];
  const start = whole(segments[0][0]);
  let [x, y] = start;
  const [first] = joined([x / unit, y / unit]);
  let out = "";
  let letter = "";
  let last = "";
  const put = (next, steps) => {
    const again = next === letter;
    const [text, end] = joined(
      steps.map((n) => n / unit),
      again ? last : "",
    );
    out += again ? text : next + text;
    letter = next;
    last = end;
  };
  const drawn = view ? straightOutside(segments, view) : segments;
  drawn.forEach((s, i) => {
    const [u, v] = whole(s.at(-1));
    const steps = s
      .slice(1)
      .flatMap((p) => whole(p).map((n, k) => n - (k ? y : x)));
    const still = steps.every((n) => n === 0);
    // "z" draws the last straight line of a closed outline
    const closes =
      closed && i === drawn.length - 1 && u === start[0] && v === start[1];
    if (still || (s.length === 2 && closes)) return;
    if (s.length === 4) put("c", steps);
    else if (v === y) put("h", [u - x]);
    else if (u === x) put("v", [v - y]);
    else put("l", steps);
    [x, y] = [u, v];
  });
  // a line with no length still draws its caps; an outline with no size draws nothing
  if (!out) return closed ? "" : `M${first}h0`;
  return `M${first}${out}${closed ? "z" : ""}`;
}
