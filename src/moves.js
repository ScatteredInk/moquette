// The reader of perturbations: the moves of a `perturb` node, or of several nested, as functions of a point.
//
// Its sums are + − × ÷, Math.sqrt, abs, min, max, floor and round, and those of sums.js, which every engine rounds alike.

import { apply } from "./geometry.js";
import { gridOf, meetingOf } from "./grid.js";
import { pushFrom } from "./outlines.js";
import {
  ARITHMETIC,
  EACH,
  isRelief,
  isWrap,
  knownSettings,
  lengthOf,
  levelsProblem,
  MOVES,
  nearestIn,
  perturbationOf,
  rangeProblem,
  RELIEFS,
  reliefProblem,
  shareProblem,
  TAKES,
  WRAP,
  whose,
} from "./perturbations.js";
import { cosine, length, sine } from "./sums.js";
import { brief, own } from "./util.js";
import { isValue, resolve } from "./values.js";
import { EDGE, rolling, stripFor } from "./wrap.js";

const RADIAN = Math.PI / 180;
/** how many teeth either side of the nearest one a comb adds up */
const TEETH = 8;
/** how many steps a flow is made in, unless its `steps` says, and how far apart its slopes are read, of the shorter side */
const STEPS = 8,
  SLOPE = 0.00001;
/**
 * A move counts once towards a drawing's work for every so many sums its amount takes, which is more than one of the
 * library's takes, and a hole for every so many edges it is parted round; and what is read of the moves counts too, past the first `FREE`, `READ` for each number or relief: a few
 * perturbations that use each other twice, or an `each` with many cells, are a great many moves
 */
export const EDGES_IN_ONE = 5;
const SUMS_IN_ONE = 20,
  FREE = 1000,
  READ = 20;
/** how many looks for a move that may reach a point take as long as a move, and count as one */
const LOOKS = 16;
/** the most moves that are each tried on a point, without a grid to find them */
const FEW = 2;
/** the moves that cut the drawing into pieces */
const CUTS = ["slip", "spin", "reflect"];
/** pieces under this many page units thick aren't cut */
const THINNEST = 8;
/**
 * A circle a move reaches no farther than is taken a little wider, by this share, so that no rounding puts a point it moves
 * outside; and one beyond `FAR`, in the frame's units, is no bound
 */
const WIDER = 1 + 1e-9,
  FAR = 1e6;

const isNumber = (x) => typeof x === "number" && Number.isFinite(x);
/** arithmetic on two numbers, and on what several functions of a point give, left to right */
const SUMS = {
  add: (a, b) => a + b,
  subtract: (a, b) => a - b,
  multiply: (a, b) => a * b,
  divide: (a, b) => a / b,
  largest: (a, b) => Math.max(a, b),
  smallest: (a, b) => Math.min(a, b),
};
/**
 * What several functions of a point give, joined by a sum; `number` is the first's, when it doesn't vary. Every point is
 * taken through this, so a number times one relief, and two of them added, which are the most common, are written out: a
 * loop over functions is slow
 */
const joined = (relief, [first, ...others], number) => {
  const [second] = others,
    sum = SUMS[relief];
  if (others.length === 1 && relief === "multiply")
    return number === undefined
      ? (x, y) => first(x, y) * second(x, y)
      : (x, y) => number * second(x, y);
  if (others.length === 1 && relief === "add")
    return (x, y) => first(x, y) + second(x, y);
  return (x, y) => {
    let n = first(x, y);
    for (const other of others) n = sum(n, other(x, y));
    return n;
  };
};

/**
 * A sum of waves along straight lines, each [high, right, down, start], as `high` times the sine of right·x + down·y + start:
 * what a product with a number or a sum makes of such sums, or undefined when it isn't one
 */
function joinedWaves(relief, of, number) {
  if (relief === "multiply" && number !== undefined && of.length === 2)
    return of[1].waves?.map(([high, ...rest]) => [number * high, ...rest]);
  return relief === "add" && of.every(({ waves }) => waves)
    ? of.flatMap(({ waves }) => waves)
    : undefined;
}
/** writes the slope of such a sum at a point, across and down, in `to`. A flow reads it at every step, so it is one loop */
function slopeOfWaves(waves) {
  const all = Float64Array.from(waves.flat());
  return (x, y, to) => {
    let across = 0,
      down = 0;
    for (let i = 0; i < all.length; i += 4) {
      const right = all[i + 1],
        below = all[i + 2],
        steep = all[i] * cosine(right * x + below * y + all[i + 3]);
      across += steep * right;
      down += steep * below;
    }
    to[0] = across;
    to[1] = down;
  };
}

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

/**
 * The circle a product of amounts is 0 outside: the smallest of theirs, `{ x, y, r }`, or undefined when none has one. The
 * move isn't made there, so another of them that isn't a finite number outside it, such as one divided by 0, isn't refused
 */
const smallestOf = (amounts) =>
  amounts.reduce(
    (least, { within }) => (within && !(least?.r <= within.r) ? within : least),
    undefined,
  );

/** a region's whole length across a line, from the sine and cosine of the way the line runs: its height, for one along 0 */
const across = ({ w, h }, s, c) => w * Math.abs(s) + h * Math.abs(c);

// Points are in the units of the node's region, and so are places once they are read. A move or a relief written in a cell of
// an `each` measures lengths by the cell's shorter side, `side` in those units; it is 1 in the node's own region.
/**
 * a relief's number at each point, from its options, read already: the functions `of`, places and numbers; and the region it
 * is written in. A distance keeps what it is measured `from`, and a dome of one the circle it is 0 outside, `within`.
 * The number of `beside` is right·x + down·y + start, its `line`, and a wave of it is a sum of one of the `waves` of joinedWaves
 */
const AT = {
  beside: ({ along, at: [ax, ay], whole = false }, region) => {
    const s = sine(along * RADIAN),
      c = cosine(along * RADIAN),
      unit = whole ? across(region, s, c) : region.side;
    const far = (x, y) => ((y - ay) * c - (x - ax) * s) / unit;
    far.line = [-s / unit, c / unit, (ax * s - ay * c) / unit];
    return far;
  },
  distance: ({ at: [ax, ay], radius = 0 }, { side }) => {
    const far = (x, y) => length(x - ax, y - ay) / side - radius;
    far.from = { x: ax, y: ay, radius, side };
    return far;
  },
  bump:
    ({ of, reach }) =>
    (x, y) =>
      reach / (Math.abs(of(x, y)) + reach),
  dome: ({ of, reach }) => {
    const high = (x, y) => {
      const t = of(x, y) / reach,
        inside = 1 - t * t;
      return inside > 0 ? inside * inside : 0;
    };
    if (of.from) {
      const { x, y, radius, side } = of.from;
      high.within = { x, y, r: (radius + reach) * side };
    }
    return high;
  },
  teeth:
    ({ of, spacing, reach, alternate = false }) =>
    (x, y) => {
      const n = of(x, y),
        nearest = Math.round(n / spacing);
      let sum = 0;
      // counted from the nearest: far off, one more than the number of a tooth is the same number
      for (let i = -TEETH; i <= TEETH; i++) {
        const k = nearest + i;
        const high = reach / (Math.abs(n - k * spacing) + reach);
        sum += alternate && k % 2 !== 0 ? -high * high : high * high;
      }
      return sum;
    },
  wave: ({ of, length: long }) => {
    const turns = (2 * Math.PI) / long;
    const far = (x, y) => sine(turns * of(x, y));
    if (of.line) far.waves = [[1, ...of.line.map((n) => turns * n)]];
    return far;
  },
  ramp:
    ({ of, from, to }) =>
    (x, y) => {
      const t = Math.min(1, Math.max(0, (of(x, y) - from) / (to - from)));
      return t * t * (3 - 2 * t);
    },
};

/**
 * a move of a point, [x, y], from its options and `by`, which gives its amount there, always finite. Where the amount is 0
 * the point is left as it is, not put through sums that could round it
 */
const MOVE = {
  push: ({ along }, by, side) => {
    const c = cosine(along * RADIAN),
      s = sine(along * RADIAN);
    return (p) => {
      const [x, y] = p,
        far = by(x, y) * side;
      return far === 0 ? p : [x + c * far, y + s * far];
    };
  },
  swell:
    ({ at: [ax, ay] }, by, side) =>
    (p) => {
      const [x, y] = p,
        far = by(x, y) * side,
        dx = x - ax,
        dy = y - ay,
        r = length(dx, dy);
      if (far === 0 || r === 0) return p;
      const k = 1 + far / r;
      return [ax + dx * k, ay + dy * k];
    },
  twist:
    ({ at: [ax, ay] }, by) =>
    (p) => {
      const [x, y] = p,
        angle = by(x, y) * RADIAN;
      if (angle === 0) return p;
      const c = cosine(angle),
        s = sine(angle),
        dx = x - ax,
        dy = y - ay;
      return [ax + dx * c - dy * s, ay + dx * s + dy * c];
    },
  // carried at a speed that is the slope of `by`, a quarter turn from the way it rises, for a time of 1, by the midpoint rule.
  // The slope of a sum of waves is worked out; any other is measured between points a little way apart
  flow: ({ steps = STEPS }, by, side) => {
    const apart = SLOPE * side,
      time = side / steps / (2 * SLOPE),
      half = time / 2;
    const measured = ([px, py]) => {
      let x = px,
        y = py;
      for (let n = 0; n < steps; n++) {
        const mx = x + (by(x, y + apart) - by(x, y - apart)) * half,
          my = y + (by(x - apart, y) - by(x + apart, y)) * half;
        x += (by(mx, my + apart) - by(mx, my - apart)) * time;
        y += (by(mx - apart, my) - by(mx + apart, my)) * time;
      }
      return [x, y];
    };
    const { slope } = by;
    if (!slope) return measured;
    const whole = (side * side) / steps,
      middle = whole / 2,
      to = new Float64Array(2);
    return (p) => {
      let [x, y] = p;
      for (let n = 0; n < steps; n++) {
        slope(x, y, to);
        const mx = x + to[1] * middle,
          my = y - to[0] * middle;
        slope(mx, my, to);
        x += to[1] * whole;
        y -= to[0] * whole;
      }
      // an amount too large to be a number is refused where it is read
      return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : measured(p);
    };
  },
};
/**
 * How many moves one counts as, from its options, for one that counts as more: a flow, eight a step, which is how often it
 * reads an amount whose slope is measured
 */
const TIMES = { flow: ({ steps = STEPS }) => 8 * steps };

/**
 * a value of a node's settings or of its definition, resolved for the node: the same for every point. One worked out for a
 * `piece` of a cut has random numbers of its own, and counts by the piece's number
 */
const resolvedFor = (ctx, piece) => (v, place, path) => {
  const at = `|perturb|${place}`;
  if (!isValue(v)) return v;
  const its = { ...ctx, key: ctx.key + at, pkey: ctx.pkey + at };
  if (piece !== undefined) {
    its.key += `/${piece}`;
    its.idx = { piece };
  }
  return resolve(v, its, path);
};
/** checks a number that is one for the whole region */
const numberFor = (refuse) => (n, what, option) => {
  if (!isNumber(n)) refuse(`${what} must be ${TAKES.number}, not ${brief(n)}`);
  const problem = rangeProblem(n, option);
  if (problem) refuse(`${what} ${problem}`);
  return n;
};
/** checks a flag, and a place's form */
const flagFor = (refuse) => (v, what) => {
  if (typeof v !== "boolean")
    refuse(`${what} must be ${TAKES.flag}, not ${brief(v)}`);
  return v;
};
const placeFor = (refuse) => (v, what) => {
  if (!Array.isArray(v) || v.length !== 2)
    refuse(`${what} must be ${TAKES.place}, not ${brief(v)}`);
  return v;
};
/** checks the name of a shape */
const shapeFor = (refuse) => (v, what) => {
  if (typeof v !== "string")
    refuse(`${what} must be ${TAKES.outline}, not ${brief(v)}`);
  return v;
};
/** checks levels, a number or a pair of them */
const levelsFor = (refuse) => (v, what, option) => {
  const pair = Array.isArray(v);
  if (pair ? v.length !== 2 || !v.every(isNumber) : !isNumber(v))
    refuse(`${what} must be ${TAKES.levels}, not ${brief(v)}`);
  const problem = levelsProblem(v, option);
  if (problem) refuse(`${what} ${problem}`);
  return v;
};
/** a place of a region in the frame's units */
const placed = (region, [x, y]) => [
  region.x + x * region.w,
  region.y + y * region.h,
];

// Settings, as the moves that read them see them, are `{ setting, known, varying }`: `setting(name)`, what a setting is, in
// the frame's units; `known(name)`, the number it is, or undefined when it isn't one it can be; and `varying(name)`, the
// relief it is, `{ far, noted }`, a function of a point and what its reader noted, or undefined when it isn't one. Each is worked out and checked when a move
// first asks for it, so that one only moves left out would use is never refused.
//
// `here` is where moves and reliefs are written: `region`, a box in the frame's units, [x, y, w, h] and its shorter `side`;
// `ctx`, what values are resolved in; and what the drawing gives, `refuse`, `count`, `strip` and `scale` (movesOf). The
// region of a move before a wrap is the strip: a place in it is a share of once round and a distance out from the inner
// circle, in shorter sides, so that a larger region moves nothing.

/** what a node gives its perturbation. `first` is the place of the perturbation's first move */
function settingsGiven({ name, settings = {} }, def, first, here) {
  const { region, ctx, refuse } = here,
    uses = knownSettings(def),
    valued = resolvedFor(ctx),
    number = numberFor(refuse),
    shape = shapeFor(refuse),
    given = Object.create(null),
    reliefs = Object.create(null);
  const written = (s) => own(settings, s) ?? def.settings[s];
  const raw = (s) => valued(written(s), first + uses[s].move, s);
  // a relief given as a setting is read as those of moves are, its values keyed as the setting's
  const reader = (s) =>
    readerOf({
      place: first + uses[s].move,
      named: (path) => `${whose(name)} ${path}`,
      here,
    });
  const read = (s) => {
    const use = uses[s],
      what = `${whose(name)} ${s}`;
    // what a hole holds is a node, or a table standing for one: it is chosen where it is drawn; and an image's name is
    // written plainly
    if (use.kind === "node" || use.kind === "image") return written(s);
    const v = raw(s);
    if (use.kind === "outline") return shape(v, what);
    if (use.kind === "levels")
      return levelsFor(refuse)(
        Array.isArray(v)
          ? v.map((n, i) => valued(n, first + use.move, `${s}[${i}]`))
          : v,
        what,
        use,
      );
    if (use.kind === "flag") return flagFor(refuse)(v, what);
    if (use.kind === "place") {
      return placed(
        region,
        placeFor(refuse)(v, what).map((n, i) =>
          number(
            valued(n, first + use.move, `${s}[${i}]`),
            `${what}[${i}]`,
            {},
          ),
        ),
      );
    }
    return nearestIn(number(v, what, use), use);
  };
  return {
    setting(s) {
      given[s] ??= read(s);
      return given[s];
    },
    known(s) {
      const v = written(s),
        n = isRelief(v) ? reader(s).constant(v, s) : raw(s);
      return isNumber(n) && !rangeProblem(n, uses[s])
        ? nearestIn(n, uses[s])
        : undefined;
    },
    varying(s) {
      const v = written(s);
      if (!isRelief(v)) return undefined;
      if (!reliefs[s]) {
        const { amount, noted } = reader(s);
        reliefs[s] = { far: amount(v, s), noted };
      }
      return reliefs[s];
    },
  };
}

/**
 * What a `use` gives the perturbation it names: `given` are the settings of the one it is written in, `at` the `use` in
 * errors, and `first` the place of the first move used. What isn't given is the default, as if written here
 */
function settingsUsed({ settings = {} }, at, def, first, given, here) {
  const uses = knownSettings(def),
    kept = { setting: new Map(), known: new Map(), varying: new Map() };
  const once = (what, work) => (s) => {
    // a default is a shape's name or false here, and never a setting's name
    if (["outline", "node"].includes(uses[s].kind) && !own(settings, s))
      return own(settings, s) ?? def.settings[s];
    if (!kept[what].has(s)) {
      const reader = readerOf({
        place: first + uses[s].move,
        named: (path) => `${at}.settings.${path}`,
        given,
        here,
      });
      kept[what].set(s, work(reader, own(settings, s) ?? def.settings[s], s));
    }
    return kept[what].get(s);
  };
  return {
    setting: once("setting", ({ one }, v, s) => one(v, uses[s], s)),
    known: once("known", ({ constant }, v, s) => {
      const n = constant(v, s);
      return n === undefined || rangeProblem(n, uses[s]) ? undefined : n;
    }),
    varying: once("varying", ({ amount, noted }, v, s) =>
      uses[s].kind === "varies" ? { far: amount(v, s), noted } : undefined,
    ),
  };
}

/**
 * A reader of what the options of moves and reliefs hold, their values resolved `here`: `amount`, a function of a point in
 * the frame's units; `constant`, the one number an amount is; `one`, an option that is one thing for the whole region; and
 * `options`, those of a move or a relief. What its amounts take is noted: `finest`, the smallest length they vary over, in the
 * frame's units; `sums`, how many sums; `divisors`, what they divide by; `where`, the lines and circles they read a point's place
 * from; and `said`, everything read, in order, so that readers that said the same give the same numbers. `place` is the move's place in the list, `named` how a path is named in errors,
 * and `given` the settings a string names, which a relief given where a perturbation is applied has none of. `piece` is
 * the number of the piece of a cut that it is read for, if it is for one
 */
function readerOf({ place, named, given, here, piece }) {
  const { region, ctx, refuse, count } = here,
    { side } = region,
    valued = resolvedFor(ctx, piece),
    number = numberFor(refuse),
    noted = { finest: Infinity, sums: 0, divisors: [], where: [], said: [] };
  const note = ({
    finest = Infinity,
    sums = 0,
    divisors = [],
    where = [],
    said = [],
  }) => {
    noted.finest = Math.min(noted.finest, finest);
    noted.sums += sums;
    // one by one: a call takes only so many
    for (const one of divisors) noted.divisors.push(one);
    for (const one of where) noted.where.push(one);
    for (const one of said) noted.said.push(one);
  };
  const plain = (v, path) =>
    typeof v === "string" ? given.setting(v) : valued(v, place, path);
  /**
   * the one number an amount is, worked out without refusing anything, or undefined when it varies or can't be worked out, or,
   * with `everyPiece`, when it can differ from piece to piece
   */
  const constant = (v, path, everyPiece = false) => {
    count();
    if (typeof v === "string") return given.known(v);
    if (!isRelief(v)) {
      if (everyPiece && isValue(v)) return undefined;
      const n = valued(v, place, path);
      return isNumber(n) ? n : undefined;
    }
    if (!ARITHMETIC.includes(v.relief)) return undefined;
    const of = v.of.map((y, k) => constant(y, `${path}.of[${k}]`, everyPiece));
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
    // one that isn't finite is refused where it is read, as one that varies is
    if (one !== undefined && Number.isFinite(one)) {
      note({ said: [one] });
      return () => one;
    }
    const varying = typeof v === "string" ? given.varying(v) : undefined;
    if (varying) {
      // all it holds is read again, though it is worked out once: a few that each double one can make a great deal
      count(varying.noted.said.length);
      note(varying.noted);
      return varying.far;
    }
    if (!isRelief(v)) {
      const n = number(plain(v, path), named(path), {});
      note({ said: [n] });
      return () => n;
    }
    if (!ARITHMETIC.includes(v.relief)) {
      note({
        sums: v.relief === "teeth" ? 2 * TEETH + 1 : 1,
        said: [v.relief],
      });
      const of = options(v, RELIEFS[v.relief], `${path}.`),
        problem = reliefProblem({ ...of, relief: v.relief });
      if (problem) refuse(`${named(path)}: ${problem}`);
      if (v.relief === "ramp")
        note({ finest: Math.abs(of.to - of.from) * side });
      if (v.relief === "beside" || v.relief === "distance")
        note({ where: [of] });
      if (v.relief === "darkness") {
        // up a wrap's strip is outward, and an image stands the way it does on a page
        const { y, h } = region,
          { at, cell } = here.darkness(of, {
            ...region,
            y: Math.min(y, y + h),
            h: Math.abs(h),
          });
        // it says nothing of which way it rises, so what it moves may fold
        note({ finest: cell, where: [{ at: [NaN, NaN] }] });
        return at;
      }
      // cells alike in all else that is said may still differ in shape
      if (of.whole) note({ said: [region.w, region.h] });
      return AT[v.relief](of, region);
    }
    note({ sums: v.of.length - 1, said: [v.relief, v.of.length] });
    const of = v.of.map((y, k) => amount(y, `${path}.of[${k}]`)),
      first = constant(v.of[0], `${path}.of[0]`),
      far = joined(v.relief, of, first);
    far.waves = joinedWaves(v.relief, of, first);
    if (v.relief === "divide") note({ divisors: of.slice(1) });
    if (v.relief === "multiply") far.within = smallestOf(of);
    return far;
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
  const one = (v, option, path) => {
    count();
    if (option.kind === "word") return v;
    if (option.kind === "image") return given ? given.setting(v) : v;
    if (option.kind === "levels") {
      if (typeof v === "string") return given.setting(v);
      const it = plain(v, path);
      return levelsFor(refuse)(
        Array.isArray(it) ? it.map((n, j) => single(n, `${path}[${j}]`)) : it,
        named(path),
        option,
      );
    }
    if (option.kind === "flag")
      return flagFor(refuse)(plain(v, path), named(path));
    if (option.kind === "outline") return given.setting(v);
    if (option.kind === "node") return v === false ? v : given.setting(v);
    if (option.kind === "place")
      return typeof v === "string"
        ? given.setting(v)
        : placed(
            region,
            placeFor(refuse)(plain(v, path), named(path)).map((n, j) =>
              number(single(n, `${path}[${j}]`), named(`${path}[${j}]`), {}),
            ),
          );
    const n = nearestIn(number(single(v, path), named(path), option), option);
    if (option.above === 0) note({ finest: n * side });
    return n;
  };
  const options = (node, table, path) => {
    const out = {};
    for (const [k, option] of Object.entries(table)) {
      if (node[k] === undefined) continue;
      if (option.kind === "varies") out[k] = amount(node[k], path + k);
      else {
        out[k] = one(node[k], option, path + k);
        note({ said: [k, out[k]] });
      }
    }
    return out;
  };
  return { amount, constant, one, options, noted };
}

/**
 * Whether a move can't lay the drawing over itself, from its own options and the lines and circles its amount reads a
 * point's place from: a push, when how far it goes is the same all along the way it goes, and a twist, when it turns each
 * circle round its centre as one. A flow keeps every area as it is
 */
const STAYS = {
  push: ({ along }, where) =>
    where.every((w) => w.along !== undefined && (w.along - along) % 180 === 0),
  swell: () => false,
  twist: ({ at }, where) =>
    where.every(
      (w) => w.along === undefined && w.at[0] === at[0] && w.at[1] === at[1],
    ),
  flow: () => true,
};

/** a wrap's strip on a page of its own, `scale` units to one of its own, its bottom edge at height 0 */
const ON_STRIP = (scale) => ({
  onPage: [scale, 0, 0, scale, 0, 0],
  fromPage: [1 / scale, 0, 0, 1 / scale, 0, 0],
});
/** the strip of a wrap as a region: up it is outward */
const stripOf = ({ round }) => ({ x: 0, y: 0, w: round, h: -1, side: 1 });

/**
 * A wrap: `wrap`, its options in the frame's units, and the rest as readMove gives. It keeps angles, so it lays nothing over
 * itself, and it never moves nothing
 */
function readWrap(move, at, place, given, here) {
  const { options, noted } = readerOf({
      place,
      named: (path) => `${at}.${path}`,
      given,
      here,
    }),
    wrap = options(
      Object.fromEntries(
        Object.entries(WRAP).map(([k, dflt]) => [k, move[k] ?? dflt]),
      ),
      MOVES.wrap,
      "",
    );
  return {
    wrap,
    made: rolling(wrap, EDGE / here.scale),
    finest: Infinity,
    folds: false,
    said: ["wrap", ...noted.said].join(" "),
  };
}

/**
 * A hole, from its options: a move like any other, with the outline it is cut along as `hole`, or null for one under a unit
 * across, or of a shape whose area is empty.
 *
 * `hole` is where it is and what it holds: `at`, its middle on the page, and the `outline` about it; `box`, the outline's box
 * in the frame's units; the shape's name, `kind`, with its `size` in the frame's units and `rotate`; and, when it holds
 * something, the node, `holds`, with the `key` its random values have after the node's own, and the counters of the cell it
 * is in, `idx`
 */
function readHole(options, at, place, here) {
  const { region, ctx, refuse, onPage, fromPage } = here,
    {
      at: [x, y],
      shape,
      size,
      rotate = 0,
      by: strength,
      reach = 0.4,
      holds = false,
    } = options,
    side = size * region.side,
    [c, s] = [cosine(rotate * RADIAN), sine(rotate * RADIAN)],
    [m, n, o, p] = onPage;
  let outline;
  try {
    outline = here.outline(shape, [
      side * (m * c + o * s),
      side * (n * c + p * s),
      side * (o * c - m * s),
      side * (p * c - n * s),
      0,
      0,
    ]);
  } catch (e) {
    refuse(`${at}.shape: ${e.message}`);
  }
  if (!outline) return null;
  const middle = apply(onPage, x, y),
    unit = here.scale * region.side,
    push = pushFrom(outline, { strength, reach: reach * unit }),
    /** the box in the frame's units round places on the page, about the middle, and `far` round each */
    boxRound = (points, far) => {
      const [a, b, c, d] = fromPage,
        [across, down] = [length(a, c) * far, length(b, d) * far],
        placed = points.map(([u, v]) =>
          apply(fromPage, middle[0] + u, middle[1] + v),
        ),
        [xs, ys] = [0, 1].map((k) => placed.map((q) => q[k]));
      return [
        Math.min(...xs) - across,
        Math.min(...ys) - down,
        Math.max(...xs) + across,
        Math.max(...ys) + down,
      ];
    };
  const made = (point) => {
    const [px, py] = apply(onPage, point[0], point[1]),
      from = [px - middle[0], py - middle[1]],
      to = push.move(from);
    return to === from
      ? point
      : apply(fromPage, to[0] + middle[0], to[1] + middle[1]);
  };
  made.work = Math.max(1, Math.ceil(outline.edges.length / EDGES_IN_ONE));
  const within = boxRound(push.ends, push.radius * WIDER);
  if (within.every((n) => Math.abs(n) < FAR)) made.within = { box: within };
  const [left, top, right, bottom] = outline.box;
  return {
    made,
    finest: Math.min(push.reach, outline.least) / here.scale,
    folds: false,
    said: [
      "hole",
      region.side,
      x,
      y,
      shape,
      size,
      rotate,
      strength,
      reach,
    ].join(" "),
    hole: {
      at: middle,
      outline,
      box: boxRound(
        [
          [left, top],
          [right, top],
          [right, bottom],
          [left, bottom],
        ],
        0,
      ),
      place: [x, y],
      kind: shape,
      size: side,
      rotate,
      holds,
      key: `${ctx.key.slice(here.key.length)}|perturb|${place}`,
      pkey: `${ctx.pkey.slice(here.pkey.length)}|perturb|${place}`,
      idx: ctx.key === here.key ? undefined : ctx.idx,
    },
  };
}

/**
 * A thicken: `by` and `to`, functions of a point in the frame's units kept from 0 to 1, and the shares of the paper it is
 * made between, with what readMove gives of a move. Null for one that leaves the pattern as it is
 */
function readThicken(move, at, place, given, here) {
  const { region, refuse } = here,
    named = (path) => `${at}.${path}`,
    { constant, options, noted } = readerOf({ place, named, given, here });
  if (constant(move.by, "by") === 0) return null;
  const its = options(move, MOVES.thicken, ""),
    problem = shareProblem({ ...its, move: "thicken" });
  if (problem) refuse(`${at}: ${problem}`);
  const kept = (far, option) => (x, y) => {
    const n = far(x, y);
    if (!Number.isFinite(n))
      refuse(
        `${named(option)} isn't a finite number at the point [${(x - region.x) / region.w}, ${(y - region.y) / region.h}] of its region`,
      );
    return Math.min(1, Math.max(0, n));
  };
  return {
    thicken: {
      by: kept(its.by, "by"),
      to: kept(its.to, "to"),
      lightest: its.lightest,
      darkest: its.darkest,
      work: Math.max(1, Math.ceil(noted.sums / SUMS_IN_ONE)),
      refuse,
    },
    finest: noted.finest,
    said: ["thicken", region.side, ...noted.said].join(" "),
  };
}

/**
 * A move that cuts the drawing into pieces, as `cut`, or null for one that moves nothing: its amount is the number 0, or its
 * pieces would be too thin to see. `kind` is the move, `said` all it was made from but its amounts, places and lengths are in
 * the frame's units, and `by(k)` is the amount of piece k, a length or degrees
 */
function readCut(move, at, place, given, here) {
  const { side } = here.region,
    read = {
      place,
      named: (path) => `${at}.${path}`,
      given,
      here,
    },
    { constant, options, noted } = readerOf(read),
    { by: amount, ...table } = MOVES[move.move];
  if (amount && constant(move.by, "by", true) === 0) return null;
  const its = options(move, table, "");
  if (amount) {
    its.spacing *= side;
    if (its.spacing * here.scale < THINNEST - 1e-6) return null;
  }
  const found = new Map();
  return {
    cut: {
      kind: move.move,
      ...its,
      by: (k) => {
        if (!found.has(k)) {
          const n = readerOf({ ...read, piece: k }).one(move.by, amount, "by");
          found.set(k, move.move === "slip" ? n * side : n);
        }
        return found.get(k);
      },
      said: [move.move, side, ...noted.said].join(" "),
    },
  };
}

/**
 * One move of a definition: `made`, a function of a point in the frame's units; `finest`, the smallest length it varies
 * over; `folds`, whether it can lay the drawing over itself; and `said`, all it was made from, so that two moves saying the
 * same move every point alike. Null for a move that moves nothing: that is known from its amount alone, when it is the
 * number 0, or for a flow any one number, and then nothing else of the move is worked out. `at` names the move in errors, and
 * `place` is its place in the list
 */
function readMove(move, at, place, given, here) {
  if (CUTS.includes(move.move)) return readCut(move, at, place, given, here);
  const { region, refuse } = here,
    named = (path) => `${at}.${path}`,
    { amount, constant, options, noted } = readerOf({
      place,
      named,
      given,
      here,
    }),
    still = constant(move.by, "by");
  if (move.move === "hole")
    return still !== undefined && nearestIn(still, MOVES.hole.by) === 0
      ? null
      : readHole(options(move, MOVES.hole, ""), at, place, here);
  if (still === 0 || (move.move === "flow" && still !== undefined)) return null;
  const far = amount(move.by, "by"),
    { sums, divisors } = noted;
  const by = (x, y) => {
    const n = far(x, y);
    if (!Number.isFinite(n))
      refuse(
        `${at}.by isn't a finite number at the point [${(x - region.x) / region.w}, ${(y - region.y) / region.h}] of its region; ${divisors.some((of) => of(x, y) === 0) ? "keep what it divides by away from 0 with largest, as stir does" : "the numbers it is worked out from are too large"}`,
      );
    return n;
  };
  if (far.waves) by.slope = slopeOfWaves(far.waves);
  const { by: _, ...table } = MOVES[move.move],
    its = options(move, table, ""),
    made = MOVE[move.move](its, by, region.side);
  // what a point moved by it counts towards the drawing's work, and the circle it moves nothing outside, if there is one: a
  // flow's slopes are read a little way off
  made.work =
    Math.max(1, Math.ceil(sums / SUMS_IN_ONE)) * (TIMES[move.move]?.(its) ?? 1);
  if (far.within) {
    const { x, y, r } = far.within,
      reach = (r + (move.move === "flow" ? SLOPE * region.side : 0)) * WIDER;
    if (Math.max(Math.abs(x), Math.abs(y), reach) < FAR)
      made.within = { x, y, r: reach };
  }
  return {
    made,
    finest: noted.finest,
    folds: !STAYS[move.move](its, noted.where),
    // lengths are in shares of the shorter side, and places in the frame's units
    said: [move.move, region.side, ...noted.said].join(" "),
  };
}

/**
 * Reads a list of moves written `here`, and gives each that moves something to `add`, those a `use` names in its place, and
 * those of an `each` once for every cell; a cell past an open region that can't be worked out is left out. `at` names the
 * list in errors, and `first` is the place of its first move.
 *
 * Where there is a wrap, `here.part` says which moves are read, by where they stand to it: "before", "wrap" or "after";
 * `here.met` is told when it is passed
 */
function readMoves(list, at, first, given, here, add) {
  const { region, ctx, refuse, count, strip, scale, past } = here;
  let place = first;
  const { part, met } = here;
  list.forEach((move, i) => {
    const named = `${at}[${i}]`;
    if (move.move === "wrap") {
      if (part === "wrap") add(readWrap(move, named, place, given, here));
      met.wrap = true;
      place += 1;
      return;
    }
    if (
      part &&
      move.move !== "use" &&
      part !== (met.wrap ? "after" : "before")
    ) {
      place += 1;
      return;
    }
    if (move.move === "use") {
      count();
      const def = perturbationOf(move.name, ctx.perturbations),
        its = settingsUsed(move, named, def, place, given, here);
      readMoves(def.moves, `${whose(move.name)} moves`, place, its, here, add);
      place += lengthOf(def);
      return;
    }
    if (move.move === "each") {
      const { options } = readerOf({
        place,
        named: (path) => `${named}.${path}`,
        given,
        here,
      });
      const at = `|perturb|${place}`;
      let cells;
      try {
        cells = [
          ...here.cells(options(move, EACH, ""), region, {
            strip,
            scale,
            past,
            ...(part === "before"
              ? {
                  round: { tall: here.tall, moves: move.moves },
                  perturbations: ctx.perturbations,
                }
              : {}),
          }),
        ];
      } catch (e) {
        refuse(`${named}: ${e.message}`);
      }
      here.lattices(part);
      for (const { idx, beyond, ...box } of cells) {
        const its = [];
        try {
          readMoves(
            move.moves,
            `${named}.moves`,
            0,
            given,
            {
              ...here,
              region: { ...box, side: Math.min(box.w, box.h) },
              // a cell in a cell is no part of a strip, and none lies past the cell it is in
              strip: null,
              past: null,
              part: undefined,
              // its random values are its own, but for one decided once, which is the same in every cell
              ctx: {
                ...ctx,
                idx,
                key: `${ctx.key}${at}/${idx.i},${idx.j}`,
                pkey: `${ctx.pkey}${at}`,
              },
            },
            (one) => its.push(one),
          );
        } catch (e) {
          if (!beyond || here.stopped()) throw e;
          continue;
        }
        its.forEach(add);
      }
    } else {
      const reading = move.move === "thicken" ? readThicken : readMove,
        read = reading(move, named, place, given, here);
      if (read) add(read);
    }
    place += 1;
  });
}

/**
 * The moves of nested perturbations in a cell, innermost first, each a function of a point in the frame's units (frameOf),
 * without those that move nothing: with none left, the drawing is to be written as it is.
 *
 * `finest` is the smallest length the moves vary over, in the frame's units, which an outline has to be followed more
 * closely than. `lattices` is whether an `each` is among them, or among those after a wrap, which has more cells the farther
 * the region is open. `folds` says of each move whether it can lay the drawing over itself, which is then to be measured
 * (src/folds.js), and `said` what each was made from: moves that say the same, in frames of the same `w` and `h`, are the same.
 * `cuts` are those that cut the drawing into pieces (readCut), each with `after`, how many of `moves` come before it.
 *
 * Every written move has a place in the list, whether or not it moves anything, and its random values are keyed by the
 * place: so a perturbation round another never changes the other's numbers. A `use` has the places of the moves it names, so
 * that it is the same as the perturbation nested there; an `each` has one, and its moves places of their own in each cell.
 *
 * With a wrap among them, `wrap` is its options in the frame's units and `place`, where it is in `moves`. The moves before it
 * work in the strip, in its units (see wrap.js), and those after it in the region. `rows` is whether an `each` is among those
 * before, whose cells are laid as high as the strip is `tall`.
 * @param {Array<{ name: string, settings?: object, within?: { ctx: object, refuse: (message: string) => never }, pushes?: (frame: object) => object[] }>} nodes
 *   `within`: a node a layout holds has a context and a place of its own. One with `pushes`, a function of the frame, gives
 *   its moves itself (around.js)
 * @param {{ w: number, h: number, scale?: number } | null} frame
 * @param {object} ctx  the context the nodes' values are resolved in, as a pattern node's; its `perturbations` are the look's
 *   own
 * @param {(message: string) => never} refuse
 * @param {object} [drawing]
 * @param {(lattice: object, region: object, opts: { strip: boolean | null, scale: number, past: number[] | null }) => Iterable<object>} [drawing.cells]
 *   the cells of an `each`'s lattice in a region, each `{ x, y, w, h, idx, beyond }`, `beyond` for one that is there only
 *   because the region is open; `strip` is whether the region is a strip, or
 *   null for a region that is itself a cell, and `scale` how many page units one of the frame's is
 * @param {(shape: string, matrix: number[]) => object | null} [drawing.outline]  a shape of the drawing, by its name, as
 *   outlineOf reads it (outlines.js)
 * @param {boolean} [drawing.strip]  whether the region is a strip
 * @param {number[] | null} [drawing.past]  how far the region's sides are open, [left, top, right, bottom], in the frame's units
 * @param {number} [drawing.tall]  how tall the strip of a wrap is, if that is known: else as tall as the region asks for
 * @param {(work: number) => void} [drawing.count]  is told of work done in reading the moves
 * @param {(options: object, region: object) => { at: (x: number, y: number) => number, cell: number }} [drawing.darkness]  an
 *   image's darkness over a region, from a relief's options
 * @param {(node: object) => boolean} [drawing.lacks]  whether a node reads an image that isn't there, so that its moves are
 *   left out
 * @returns  the moves that slide a point and, when a thicken is among them, `thicken`, what it is made from and `after`, how
 *   many of the moves come before it
 */
export function movesOf(
  nodes,
  frame,
  ctx,
  refuse,
  {
    cells,
    outline,
    strip = false,
    past = null,
    tall,
    count = () => {},
    darkness = noDarkness,
    lacks = () => false,
  } = {},
) {
  const {
    w,
    h,
    scale = 1,
    onPage = [1, 0, 0, 1, 0, 0],
    fromPage = [1, 0, 0, 1, 0, 0],
  } = frame ?? { w: 1, h: 1 };
  let read = 0,
    lattices = false,
    rows = false,
    stopped = false;
  const here = {
    region: { x: 0, y: 0, w, h, side: 1 },
    scale,
    onPage,
    fromPage,
    ctx,
    key: ctx.key,
    pkey: ctx.pkey,
    refuse,
    cells,
    outline,
    strip,
    past,
    darkness,
    count: (n = 1) => {
      read += n;
      const over = Math.min(n, read - FREE);
      if (over <= 0) return;
      stopped = true;
      count(READ * over);
      stopped = false;
    },
    // whether reading was stopped by what it counts, and not by what was read
    stopped: () => stopped,
    lattices: (part) => {
      if (part === "before") rows = true;
      else lattices = true;
    },
  };
  /** the moves of every node, written `here` */
  const readAll = (here) => {
    const found = [];
    let first = 0;
    for (const node of nodes) {
      if (node.pushes) {
        // they are made in the region: after a wrap, never in its strip
        if (frame && (!here.part || here.part === "after"))
          found.push(...node.pushes(frame));
        continue;
      }
      const def = perturbationOf(node.name, ctx.perturbations),
        { within } = node,
        from = within
          ? {
              ...here,
              ctx: { ...within.ctx, perturbations: ctx.perturbations },
              key: within.ctx.key,
              pkey: within.ctx.pkey,
              refuse: within.refuse,
            }
          : here,
        given = settingsGiven(node, def, first, from);
      if (!lacks(node))
        readMoves(
          def.moves,
          `${whose(node.name)} moves`,
          first,
          given,
          from,
          (one) =>
            // a second thicken is refused at the perturb that makes it
            found.push(
              one.thicken
                ? { ...one, name: node.name, refuse: from.refuse }
                : one,
            ),
        );
      first += lengthOf(def);
    }
    return found;
  };
  let all,
    wrap = null;
  if (nodes.some((node) => isWrap(node.name, ctx.perturbations))) {
    // the wrap is read first, as the moves before it need its strip
    const partly = (part, more) =>
        readAll({ ...here, ...more, part, met: { wrap: false } }),
      [rolled] = partly("wrap"),
      [left, top, right, bottom] = past ?? [0, 0, 0, 0],
      before = partly("before", {
        region: stripOf(rolled.wrap),
        ...ON_STRIP(scale),
        tall:
          tall ??
          stripFor(rolled.wrap, [-left, -top, w + right, h + bottom], []).tall,
      });
    wrap = {
      ...rolled.wrap,
      place: before.filter((one) => !one.cut).length,
    };
    all = [
      ...before.map(({ cut, said, ...one }) =>
        cut
          ? { cut: { ...cut, said: `strip ${cut.said}` } }
          : { ...one, said: `strip ${said}` },
      ),
      rolled,
      ...partly("after"),
    ];
  } else all = readAll(here);
  const [thick, second] = all.filter((one) => one.thicken);
  if (second)
    second.refuse(
      `${whose(second.name)} moves: perturbs one straight inside another hold one thicken, and this is a second`,
    );
  // a cut is none of the moves that bend, and neither is a thicken: each stands after so many of them
  const cuts = [];
  let thicken = null,
    before = 0;
  all = all.filter((one) => {
    if (one === thick) {
      const { finest, said, name } = one;
      thicken = { ...one.thicken, finest, said, name, after: before };
    } else if (one.cut)
      cuts.push({ ...one.cut, after: before, thickened: thicken !== null });
    else before++;
    return one !== thick && !one.cut;
  });
  return {
    moves: all.map((one) => one.made),
    folds: all.map((one) => one.folds),
    said: all.map((one) => one.said),
    finest: all.reduce((least, one) => Math.min(least, one.finest), Infinity),
    lattices,
    // the holes, in order, and which of the moves opens each
    holes: all.flatMap(({ hole }, move) => (hole ? [{ ...hole, move }] : [])),
    cuts,
    rows,
    wrap,
    thicken,
  };
}
/** the box round what a move reaches, [x0, y0, x1, y1], or null for one that reaches everywhere */
const boxWithin = ({ within }) =>
  within
    ? (within.box ?? [
        within.x - within.r,
        within.y - within.r,
        within.x + within.r,
        within.y + within.r,
      ])
    : null;
/** whether a move that doesn't reach everywhere may reach a point: `within` is the circle or the box it moves nothing outside */
const reaches = ({ box, x, y, r }, p) => {
  const px = p[0],
    py = p[1];
  if (box) return px >= box[0] && px <= box[2] && py >= box[1] && py <= box[3];
  const dx = px - x,
    dy = py - y;
  return dx * dx + dy * dy <= r * r;
};
/**
 * Whether a move of a list after one of its places reaches into a box, both in the frame's units: a function of the box and
 * that place
 */
export function reachedAfter(moves) {
  const boxes = moves.map(boxWithin),
    everywhere = boxes.lastIndexOf(null),
    places = boxes.flatMap((box, i) => (box ? [i] : [])),
    meeting = meetingOf(places.map((i) => boxes[i]));
  return (box, after) =>
    everywhere > after || meeting(box).some((n) => places[n] > after);
}
/** what a relief reads where there are no images, as in a check of a definition */
const noDarkness = ({ image }) => {
  throw new Error(`there is no image ${JSON.stringify(image)} to read`);
};
/**
 * Moves that each reach no farther than a circle or a box, one after another, as a function of a point that makes only those
 * that may reach it when their turn comes, and tells `made` what each counts. A grid of the boxes finds them. `before` is
 * moveThrough's, and `first` the place of the first of them
 */
function nearby(moves, first, made, before) {
  // so few are tried in turn: looking for them counts nothing
  if (moves.length <= FEW)
    return (p, after) => {
      let q = p;
      for (let n = Math.max(0, after - first + 1); n < moves.length; n++) {
        const move = moves[n];
        if (!reaches(move.within, q)) continue;
        if (before) before(first + n, q);
        made(move.work);
        q = move(q);
      }
      return q;
    };
  const near = gridOf(moves.map(boxWithin));
  return (p, after) => {
    let q = p;
    near.start(q[0], q[1], after - first);
    for (let n = near.next(); n >= 0; n = near.next()) {
      const move = moves[n];
      if (!reaches(move.within, q)) continue;
      if (before) before(first + n, q);
      made(move.work);
      const to = move(q);
      if (to === q) continue;
      q = to;
      near.move(q[0], q[1]);
    }
    made(Math.floor(near.looked() / LOOKS));
    return q;
  };
}

/**
 * Every move in turn, as one function of a point in the frame's units and, where only those after a place in the list are
 * to be made, of the place. `count` is told what that counts towards the drawing's
 * work: the work of each move made and, where there are moves that don't reach everywhere, 1 for finding which do and 1 more
 * for every `LOOKS` looks that took. `before`, when given, is told the place of each move that is made and the point it is
 * about to move
 */
export function moveThrough(moves, { count = () => {}, before = null } = {}) {
  let work = 0;
  const made = (n) => {
    work += n;
  };
  // each run of moves that reach no farther than a circle or a box is made as one
  const steps = [];
  let run = [];
  const end = (i) => {
    const first = i - run.length;
    if (run.length)
      steps.push({ last: i - 1, step: nearby(run, first, made, before) });
    run = [];
  };
  moves.forEach((move, i) => {
    if (move.within) run.push(move);
    else {
      end(i);
      const { work: takes = 1 } = move;
      steps.push({
        last: i,
        step: (q) => {
          made(takes);
          if (before) before(i, q);
          return move(q);
        },
      });
    }
  });
  end(moves.length);
  const finding = moves.some((move) => move.within) ? 1 : 0;
  return (p, after = -1) => {
    work = finding;
    let q = p;
    try {
      for (const { last, step } of steps) if (last > after) q = step(q, after);
    } finally {
      count(work);
    }
    return q;
  };
}

/** a point on the page, moved: through the frame's units and every move in turn. `told` is what moveThrough tells */
export function movePoint(frame, moves, told) {
  const through = moveThrough(moves, told);
  return (p, after) => {
    const q = through(apply(frame.fromPage, p[0], p[1]), after);
    return apply(frame.onPage, q[0], q[1]);
  };
}
