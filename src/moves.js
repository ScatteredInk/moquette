// The reader of perturbations: the moves of a `perturb` node, or of several nested, as functions of a point.
//
// Its sums are + − × ÷, Math.sqrt, abs, min, max, floor and round, and those of sums.js, which every engine rounds alike.

import { apply } from "./geometry.js";
import {
  ARITHMETIC,
  isRelief,
  knownSettings,
  MOVES,
  perturbationOf,
  rangeProblem,
  RELIEFS,
  TAKES,
} from "./perturbations.js";
import { cosine, length, sine } from "./sums.js";
import { brief } from "./util.js";
import { isValue, resolve } from "./values.js";

const RADIAN = Math.PI / 180;
/** how many teeth either side of the nearest one a comb adds up */
const TEETH = 8;

const isNumber = (x) => typeof x === "number" && Number.isFinite(x);
const SUMS = {
  add: (a, b) => a + b,
  subtract: (a, b) => a - b,
  multiply: (a, b) => a * b,
  divide: (a, b) => a / b,
  largest: (a, b) => Math.max(a, b),
  smallest: (a, b) => Math.min(a, b),
};

// A region's matrix comes from Math's sine, cosine and hypotenuse, whose last bits differ between engines. Rounded to a
// 2³³rd it is the same in all of them: the numbers drawn with don't lie halfway between two of those
const FINE = 8589934592;
const settle = (n) => Math.round(n * FINE) / FINE;

/**
 * A cell as moves see it: `w` and `h` in units of its shorter side, `scale` how many page units that side is, and the two
 * matrices between the page and those units, from the cell's top-left corner. Null for a cell with no area
 */
export function frameOf(cell) {
  const [a, b, c, d, e, f] = cell.m.map(settle),
    [w, h] = [settle(cell.w), settle(cell.h)],
    det = a * d - b * c;
  if (!(w > 0 && h > 0 && det !== 0)) return null;
  const side = Math.min(w, h),
    by = det * side;
  return {
    w: w / side,
    h: h / side,
    scale: side * Math.sqrt(Math.abs(det)),
    onPage: [a * side, b * side, c * side, d * side, e, f],
    fromPage: [
      d / by,
      -b / by,
      -c / by,
      a / by,
      (c * f - d * e) / by,
      (b * e - a * f) / by,
    ],
  };
}

/** a relief's number at each point, from its options, read already: the functions `of` and numbers */
const AT = {
  beside: ({ along, at: [ax, ay] }) => {
    const s = sine(along * RADIAN),
      c = cosine(along * RADIAN);
    return (x, y) => (y - ay) * c - (x - ax) * s;
  },
  distance:
    ({ at: [ax, ay], radius = 0 }) =>
    (x, y) =>
      length(x - ax, y - ay) - radius,
  bump:
    ({ of, reach }) =>
    (x, y) =>
      reach / (Math.abs(of(x, y)) + reach),
  dome:
    ({ of, reach }) =>
    (x, y) => {
      const t = of(x, y) / reach,
        inside = 1 - t * t;
      return inside > 0 ? inside * inside : 0;
    },
  teeth:
    ({ of, spacing, reach, alternate = false }) =>
    (x, y) => {
      const n = of(x, y),
        nearest = Math.round(n / spacing);
      let sum = 0;
      for (let k = nearest - TEETH; k <= nearest + TEETH; k++) {
        const high = reach / (Math.abs(n - k * spacing) + reach);
        sum += alternate && k % 2 !== 0 ? -high * high : high * high;
      }
      return sum;
    },
  wave: ({ of, length: long }) => {
    const turns = (2 * Math.PI) / long;
    return (x, y) => sine(turns * of(x, y));
  },
};

/** a move of a point, [x, y], from its options and `by`, which gives its amount there, always finite */
const MOVE = {
  push: ({ along }, by) => {
    const c = cosine(along * RADIAN),
      s = sine(along * RADIAN);
    return ([x, y]) => {
      const far = by(x, y);
      return [x + c * far, y + s * far];
    };
  },
  swell:
    ({ at: [ax, ay] }, by) =>
    ([x, y]) => {
      const far = by(x, y),
        dx = x - ax,
        dy = y - ay,
        r = length(dx, dy);
      if (r === 0) return [x, y];
      const k = 1 + far / r;
      return [ax + dx * k, ay + dy * k];
    },
  twist:
    ({ at: [ax, ay] }, by) =>
    ([x, y]) => {
      const angle = by(x, y) * RADIAN,
        c = cosine(angle),
        s = sine(angle),
        dx = x - ax,
        dy = y - ay;
      return [ax + dx * c - dy * s, ay + dx * s + dy * c];
    },
};

/** a value of a node's settings or of its definition, resolved for the node: the same for every point */
const resolvedFor = (ctx) => (v, place, path) => {
  const at = `|perturb|${place}`;
  return isValue(v)
    ? resolve(v, { ...ctx, key: ctx.key + at, pkey: ctx.pkey + at }, path)
    : v;
};
/** checks a number that is one for the whole region */
const numberFor = (refuse) => (n, what, option) => {
  if (!isNumber(n)) refuse(`${what} must be ${TAKES.number}, not ${brief(n)}`);
  const problem = rangeProblem(n, option);
  if (problem) refuse(`${what} ${problem}`);
  return n;
};
/** a place in the frame's units */
const placed = ({ w, h }, [x, y]) => [x * w, y * h];

/**
 * What a node's settings give its perturbation, each worked out and checked when a move first asks for it, so that one only
 * moves left out would use is never refused: `setting(name)` in the frame's units, and `known(name)`, the number a setting
 * is, or undefined when it isn't one it can be. `first` is the place of the perturbation's first move
 */
function settingsGiven({ name, settings = {} }, def, first, size, ctx, refuse) {
  const uses = knownSettings(def),
    valued = resolvedFor(ctx),
    number = numberFor(refuse),
    given = {};
  const raw = (s) =>
    valued(settings[s] ?? def.settings[s], first + uses[s].move, s);
  const read = (s) => {
    const use = uses[s],
      what = `${name}'s ${s}`,
      v = raw(s);
    if (use.kind === "flag") {
      if (typeof v !== "boolean")
        refuse(`${what} must be ${TAKES.flag}, not ${brief(v)}`);
      return v;
    }
    if (use.kind === "place") {
      if (!Array.isArray(v) || v.length !== 2)
        refuse(`${what} must be ${TAKES.place}, not ${brief(v)}`);
      return placed(
        size,
        v.map((n, i) =>
          number(
            valued(n, first + use.move, `${s}[${i}]`),
            `${what}[${i}]`,
            {},
          ),
        ),
      );
    }
    return number(v, what, use);
  };
  return {
    setting(s) {
      if (!Object.hasOwn(given, s)) given[s] = read(s);
      return given[s];
    },
    known(s) {
      const n = raw(s);
      return isNumber(n) && !rangeProblem(n, uses[s]) ? n : undefined;
    },
  };
}

/**
 * Whether a move can't lay the drawing over itself, from its own options and the lines and circles its amount reads a
 * point's place from: a push, when how far it goes is the same all along the way it goes, and a twist, when it turns each
 * circle round its centre as one
 */
const STAYS = {
  push: ({ along }, where) =>
    where.every((w) => w.along !== undefined && (w.along - along) % 180 === 0),
  swell: () => false,
  twist: ({ at }, where) =>
    where.every(
      (w) => w.along === undefined && w.at[0] === at[0] && w.at[1] === at[1],
    ),
};

/**
 * One move of a definition: `made`, a function of a point in the frame's units; `finest`, the smallest length it varies
 * over; `folds`, whether it can lay the drawing over itself; and `said`, all it was made from, so that two moves saying the
 * same move every point alike. Null for a move that moves nothing: that is known from its amount alone, when it is the
 * number 0, and then nothing else of the move is worked out. `at` names the move in errors, and `place` is its place in the
 * list
 */
function readMove(move, at, place, { setting, known }, size, ctx, refuse) {
  const valued = resolvedFor(ctx),
    number = numberFor(refuse);
  let finest = Infinity;
  const where = [],
    said = [move.move];
  const plain = (v, path) =>
    typeof v === "string" ? setting(v) : valued(v, place, path);
  /** the one number an amount is, worked out without refusing anything, or undefined when it varies or can't be worked out */
  const constant = (v, path) => {
    if (typeof v === "string") return known(v);
    if (!isRelief(v)) {
      const n = valued(v, place, path);
      return isNumber(n) ? n : undefined;
    }
    if (!ARITHMETIC.includes(v.relief)) return undefined;
    const of = v.of.map((y, k) => constant(y, `${path}.of[${k}]`));
    if (
      (v.relief === "multiply" && of.includes(0)) ||
      (v.relief === "divide" && of[0] === 0)
    )
      return 0;
    return of.includes(undefined) ? undefined : of.reduce(SUMS[v.relief]);
  };
  /** an amount as a function of a point */
  const amount = (v, path) => {
    const one = constant(v, path);
    if (one !== undefined) {
      said.push(one);
      return () => one;
    }
    const x = plain(v, path);
    if (!isRelief(x)) {
      said.push(x);
      return () => x;
    }
    said.push(x.relief);
    if (!ARITHMETIC.includes(x.relief)) {
      const of = options(x, RELIEFS[x.relief], `${path}.`);
      if (x.relief === "beside" || x.relief === "distance") where.push(of);
      return AT[x.relief](of);
    }
    said.push(x.of.length);
    const of = x.of.map((y, k) => amount(y, `${path}.of[${k}]`)),
      sum = SUMS[x.relief];
    return (px, py) => {
      let n = of[0](px, py);
      for (let k = 1; k < of.length; k++) n = sum(n, of[k](px, py));
      return n;
    };
  };
  /** one number for the whole region: a setting, a value or arithmetic on them */
  const single = (v, path) => {
    const n = constant(v, path);
    if (n !== undefined) return n;
    if (!isRelief(v)) return plain(v, path);
    // a setting among them can't be used, and is refused by name
    v.of.forEach((y, k) => {
      single(y, `${path}.of[${k}]`);
    });
    return v;
  };
  const options = (node, table, path) => {
    const out = {};
    for (const [k, option] of Object.entries(table)) {
      const v = node[k];
      if (v === undefined || (k === "by" && path === "")) continue;
      said.push(k);
      if (option.kind === "varies") out[k] = amount(v, path + k);
      else if (option.kind === "flag") out[k] = plain(v, path + k);
      else if (option.kind === "place")
        out[k] =
          typeof v === "string"
            ? setting(v)
            : placed(
                size,
                v.map((n, j) =>
                  number(
                    single(n, `${path}${k}[${j}]`),
                    `${at}.${path}${k}[${j}]`,
                    {},
                  ),
                ),
              );
      else {
        out[k] = number(single(v, path + k), `${at}.${path}${k}`, option);
        if (option.above === 0) finest = Math.min(finest, out[k]);
      }
      if (option.kind !== "varies") said.push(out[k]);
    }
    return out;
  };

  if (constant(move.by, "by") === 0) return null;
  const far = amount(move.by, "by");
  const by = (x, y) => {
    const n = far(x, y);
    if (!Number.isFinite(n))
      refuse(
        `${at}.by isn't a finite number at the point [${x / size.w}, ${y / size.h}] of its region; keep what it divides by away from 0 with largest, as stir does`,
      );
    return n;
  };
  const own = options(move, MOVES[move.move], "");
  return {
    made: MOVE[move.move](own, by),
    finest,
    folds: !STAYS[move.move](own, where),
    said: said.join(" "),
  };
}

/**
 * The moves of nested perturbations in a cell, innermost first, each a function of a point in the frame's units (frameOf),
 * without those that move nothing: with none left, the drawing is to be written as it is.
 *
 * `finest` is the smallest length the moves vary over, in the frame's units, which an outline has to be followed more
 * closely than. `folds` says of each move whether it can lay the drawing over itself, which is then to be measured
 * (src/folds.js), and `said` what each was made from: moves that say the same, in frames of the same `w` and `h`, are the same.
 *
 * Every written move has a place in the list, whether or not it moves anything, and its random values are keyed by the
 * place: so a perturbation round another never changes the other's numbers.
 * @param {Array<{ name: string, settings?: object, within?: { ctx: object, refuse: (message: string) => never } }>} nodes
 *   `within`: a node a layout holds has a context and a place of its own
 * @param {{ w: number, h: number } | null} frame
 * @param {object} ctx  the context the nodes' values are resolved in, as a pattern node's
 * @param {(message: string) => never} refuse
 */
export function movesOf(nodes, frame, ctx, refuse) {
  const size = frame ?? { w: 1, h: 1 };
  const moves = [],
    folds = [],
    said = [];
  let finest = Infinity,
    first = 0;
  for (const node of nodes) {
    const def = perturbationOf(node.name),
      from = node.within ?? { ctx, refuse },
      given = settingsGiven(node, def, first, size, from.ctx, from.refuse);
    def.moves.forEach((move, i) => {
      const at = `${node.name}'s moves[${i}]`,
        place = first + i,
        read = readMove(move, at, place, given, size, from.ctx, from.refuse);
      if (!read) return;
      moves.push(read.made);
      folds.push(read.folds);
      said.push(read.said);
      finest = Math.min(finest, read.finest);
    });
    first += def.moves.length;
  }
  return { moves, finest, folds, said };
}

/**
 * a point on the page, moved: through the frame's units and every move in turn. `before`, when given, is told each move's
 * place and the point it is about to move
 */
export const movePoint = (frame, moves, before) => (p) => {
  let q = apply(frame.fromPage, p[0], p[1]);
  for (let i = 0; i < moves.length; i++) {
    if (before) before(i, q);
    q = moves[i](q);
  }
  return apply(frame.onPage, q[0], q[1]);
};
