// The reader of perturbations: the moves of a `perturb` node, or of several nested, as functions of a point.
//
// Its sums are + − × ÷, Math.sqrt, abs, min, max, floor and round, and those of sums.js, which every engine rounds alike.

import { apply } from "./geometry.js";
import {
  ARITHMETIC,
  isRelief,
  knownSettings,
  MOVES,
  PERTURBATIONS,
  rangeProblem,
  RELIEFS,
  TAKES,
} from "./perturbations.js";
import { cosine, length, sine } from "./sums.js";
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

/**
 * The moves of nested perturbations in a cell, innermost first, each a function of a point in the frame's units (frameOf),
 * without those that move nothing: with none left, the drawing is to be written as it is. A move is known to move nothing
 * from the settings alone, when its amount is the number 0, and then none of its other options is worked out.
 *
 * `finest` is the smallest length the moves vary over, in the frame's units, which an outline has to be followed more
 * closely than.
 *
 * Every written move has a place in the list, whether or not it moves anything, and its random values are keyed by the
 * place: so a perturbation round another never changes the other's numbers.
 * @param {Array<{ name: string, settings?: object }>} nodes
 * @param {{ w: number, h: number } | null} frame
 * @param {object} ctx  the context the nodes' values are resolved in, as a pattern node's
 * @param {(message: string) => never} refuse
 */
export function movesOf(nodes, frame, ctx, refuse) {
  const { w, h } = frame ?? { w: 1, h: 1 };
  const moves = [];
  let finest = Infinity,
    before = 0;
  for (const { name, settings = {} } of nodes) {
    const def = PERTURBATIONS[name],
      uses = knownSettings(def),
      first = before;
    // a value, resolved for the node: the same for every point
    const valued = (v, place, path) => {
      const at = `|perturb|${place}`;
      return isValue(v)
        ? resolve(v, { ...ctx, key: ctx.key + at, pkey: ctx.pkey + at }, path)
        : v;
    };
    const numberOf = (n, what, option) => {
      if (!isNumber(n))
        refuse(`${what} must be ${TAKES.number}, not ${JSON.stringify(n)}`);
      const problem = rangeProblem(n, option);
      if (problem) refuse(`${what} ${problem}`);
      return n;
    };
    // a place in the frame's units
    const placed = ([x, y]) => [x * w, y * h];

    const given = {};
    for (const [s, use] of Object.entries(uses)) {
      const what = `${name}'s ${s}`,
        place = first + use.move,
        v = valued(settings[s] ?? def.settings[s], place, s);
      if (use.kind === "flag") {
        if (typeof v !== "boolean")
          refuse(`${what} must be ${TAKES.flag}, not ${JSON.stringify(v)}`);
        given[s] = v;
      } else if (use.kind === "place") {
        if (!Array.isArray(v) || v.length !== 2)
          refuse(`${what} must be ${TAKES.place}, not ${JSON.stringify(v)}`);
        given[s] = placed(
          v.map((n, i) =>
            numberOf(valued(n, place, `${s}[${i}]`), `${what}[${i}]`, {}),
          ),
        );
      } else given[s] = numberOf(v, what, use);
    }

    def.moves.forEach((move, i) => {
      const place = before++,
        at = `${name}'s moves[${i}]`;
      const plain = (v, path) =>
        typeof v === "string" ? given[v] : valued(v, place, path);
      // an amount: a number, or what gives the function of a point, left until the move is known to move something
      const amount = (v, path) => {
        const x = plain(v, path);
        if (!isRelief(x)) return x;
        if (!ARITHMETIC.includes(x.relief))
          return () => AT[x.relief](options(x, RELIEFS[x.relief], `${path}.`));
        const of = x.of.map((y, k) => amount(y, `${path}.of[${k}]`));
        if (
          (x.relief === "multiply" && of.includes(0)) ||
          (x.relief === "divide" && of[0] === 0)
        )
          return 0;
        const sum = SUMS[x.relief];
        if (of.every((n) => typeof n === "number")) return of.reduce(sum);
        return () => {
          const each = of.map(everywhere);
          return (x, y) => {
            let n = each[0](x, y);
            for (let k = 1; k < each.length; k++) n = sum(n, each[k](x, y));
            return n;
          };
        };
      };
      const everywhere = (n) => (typeof n === "number" ? () => n : n());
      const options = (node, table, path) => {
        const out = {};
        for (const [k, option] of Object.entries(table)) {
          const v = node[k];
          if (v === undefined || (k === "by" && path === "")) continue;
          if (option.kind === "varies")
            out[k] = everywhere(amount(v, path + k));
          else if (option.kind === "flag") out[k] = plain(v, path + k);
          else if (option.kind === "place")
            out[k] =
              typeof v === "string"
                ? given[v]
                : placed(
                    v.map((n, j) =>
                      numberOf(
                        amount(n, `${path}${k}[${j}]`),
                        `${at}.${path}${k}[${j}]`,
                        {},
                      ),
                    ),
                  );
          else {
            out[k] = numberOf(amount(v, path + k), `${at}.${path}${k}`, option);
            if (option.above === 0) finest = Math.min(finest, out[k]);
          }
        }
        return out;
      };
      const by = amount(move.by, "by");
      if (by === 0) return;
      const far = everywhere(by);
      moves.push(
        MOVE[move.move](options(move, MOVES[move.move], ""), (x, y) => {
          const n = far(x, y);
          if (!Number.isFinite(n))
            refuse(
              `${at}.by isn't a finite number at the point [${x / w}, ${y / h}] of its region; keep what it divides by away from 0 with largest, as stir does`,
            );
          return n;
        }),
      );
    });
  }
  return { moves, finest };
}

/** a point on the page, moved: through the frame's units and every move in turn */
export const movePoint = (frame, moves) => (p) => {
  let q = apply(frame.fromPage, p[0], p[1]);
  for (const move of moves) q = move(q);
  return apply(frame.onPage, q[0], q[1]);
};
