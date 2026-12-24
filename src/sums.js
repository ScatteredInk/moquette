// Sine, cosine, exponential, arctangent and length, written from + − × ÷ and Math.sqrt.
// JavaScript fixes the result of those to the last bit, but leaves Math.sin, Math.cos, Math.exp, Math.atan2 and
// Math.hypot to each engine, whose last bits differ. Code whose branches or output depend on every bit calls these.
// Each shortens its argument to a small range and adds up the function's Taylor series there. Compared with results
// worked out to 60 digits or more, they are within three units in the last place, except where a comment says otherwise.
// NaN, infinities and signed zeros give what Math's functions give.

const PI = Math.PI;
const HALF_PI = PI / 2;
/** what HALF_PI leaves out of π/2 */
const HALF_PI_REST = 6.123233995736766e-17;

// π/2 in three parts. The first two have 33 bits, so a whole number up to 2²⁰ times either is exact.
const QUARTER_1 = 1.5707963267341256;
const QUARTER_2 = 6.077100506303966e-11;
const QUARTER_3 = 2.0222662487959506e-21;
/** the largest angle shortened with the three parts: a little under 2²⁰ quarter turns */
const FAR = 1.6e6;

/** sine for an angle within an eighth of a turn */
const sineNear = (r) => {
  const z = r * r;
  return (
    r +
    r *
      z *
      (-1 / 6 +
        z *
          (1 / 120 +
            z *
              (-1 / 5040 +
                z *
                  (1 / 362880 +
                    z *
                      (-1 / 39916800 +
                        z * (1 / 6227020800 + z * (-1 / 1307674368000)))))))
  );
};

/** cosine for an angle within an eighth of a turn */
const cosineNear = (r) => {
  const z = r * r;
  return (
    1 -
    (z / 2 -
      z *
        z *
        (1 / 24 +
          z *
            (-1 / 720 +
              z *
                (1 / 40320 +
                  z *
                    (-1 / 3628800 +
                      z *
                        (1 / 479001600 +
                          z * (-1 / 87178291200 + z / 20922789888000)))))))
  );
};

/** sine of an angle of 0 or more, moved on by a number of quarter turns */
const wave = (angle, quarters) => {
  let a = angle;
  // whole turns taken off a far angle, with an error of about the angle's own last place; an infinity becomes NaN
  while (Math.abs(a) > FAR) a -= Math.floor(a / (2 * PI)) * (2 * PI);
  const n = Math.floor(a / HALF_PI + 0.5);
  const r = a - n * QUARTER_1 - n * QUARTER_2 - n * QUARTER_3;
  const q = n + quarters;
  const quarter = q - 4 * Math.floor(q / 4);
  const s = quarter === 0 || quarter === 2 ? sineNear(r) : cosineNear(r);
  return quarter < 2 ? s : -s;
};

/**
 * Sine of an angle in radians. The angle's size is worked on and its sign put back, so sine(-a) is -sine(a) to the last
 * bit, and cosine(-a) is cosine(a). Past 1,600,000 radians the error grows with the angle, as the gap between one
 * number and the next does.
 */
export const sine = (angle) => {
  // so small that the sine is the angle; this keeps the sign of zero
  if (Math.abs(angle) < 1e-8) return angle;
  return angle < 0 ? -wave(-angle, 0) : wave(angle, 0);
};

/** Cosine of an angle in radians, as exact as `sine` */
export const cosine = (angle) => wave(Math.abs(angle), 1);

// ln 2 in two parts. The first has 40 bits, so a power of two's exponent times it is exact.
const LN2_1 = 0.6931471805592082;
const LN2_2 = 7.371002565167799e-13;

/** e to the power x. The smallest results, under 2.3e-308, have fewer digits, as all numbers that small do. */
export const exponential = (x) => {
  if (x > 709.79) return Infinity;
  if (x < -745.2) return 0;
  const k = Math.floor(x / Math.LN2 + 0.5);
  const r = x - k * LN2_1 - k * LN2_2;
  const tail =
    1 / 2 +
    r *
      (1 / 6 +
        r *
          (1 / 24 +
            r *
              (1 / 120 +
                r *
                  (1 / 720 +
                    r *
                      (1 / 5040 +
                        r *
                          (1 / 40320 +
                            r *
                              (1 / 362880 +
                                r *
                                  (1 / 3628800 +
                                    r *
                                      (1 / 39916800 +
                                        r *
                                          (1 / 479001600 +
                                            r / 6227020800))))))))));
  // times 2 to the power k, by squaring. One doubling is made first, as 2 to the power 1024 is too large for a number.
  let y = 2 * (1 + (r + r * r * tail));
  let n = Math.abs(k - 1);
  let power = k < 1 ? 0.5 : 2;
  while (n > 0) {
    const half = Math.floor(n / 2);
    if (n > 2 * half) y *= power;
    power *= power;
    n = half;
  }
  return y;
};

/** the arctangents of 0, ¼, ½, ¾ and 1, and what each number leaves out */
const ARCTANGENTS = [
  0, 0.24497866312686414, 0.4636476090008061, 0.6435011087932844,
  0.7853981633974483,
];
const ARCTANGENTS_REST = [
  0, 1.0698755618734451e-17, 2.2698777452961687e-17, 1.5834785051444286e-17,
  3.061616997868383e-17,
];

/**
 * The angle in radians, from −π to π, of the point (x, y) seen from (0, 0). The order is y, x, as in Math.atan2.
 * arctangent(-y, x) is -arctangent(y, x) to the last bit. arctangent(y, -x) is π less arctangent(y, x), rounded: no
 * number is exactly π, so the two can't add up to it exactly.
 */
export const arctangent = (y, x) => {
  const across = Math.abs(x);
  const down = Math.abs(y);
  const large = Math.max(across, down);
  // the slope of the angle to the nearer axis, 0 to 1
  const equal = large === 0 ? 0 : 1;
  const t = across === down ? equal : Math.min(across, down) / large;
  // the difference from the nearest quarter, whose arctangent is known
  const j = Math.floor(4 * t + 0.5);
  const u = (t - j / 4) / (1 + (t * j) / 4);
  const z = u * u;
  const bend =
    u *
    z *
    (-1 / 3 +
      z *
        (1 / 5 +
          z *
            (-1 / 7 +
              z *
                (1 / 9 +
                  z *
                    (-1 / 11 + z * (1 / 13 + z * (-1 / 15 + z * (1 / 17))))))));
  let angle = ARCTANGENTS[j] + (u + (bend + ARCTANGENTS_REST[j]));
  if (down > across) angle = HALF_PI - (angle - HALF_PI_REST);
  // 1 / x tells −0 from 0
  if (x < 0 || 1 / x < 0) angle = PI - (angle - 2 * HALF_PI_REST);
  return y < 0 || 1 / y < 0 ? -angle : angle;
};

/** The length of the line from (0, 0) to (x, y) */
export const length = (x, y) => {
  const square = x * x + y * y;
  if (square > 1e-280 && square < 1e300) return Math.sqrt(square);
  // the squares are too large or too small for a number, or x or y isn't finite
  const large = Math.max(Math.abs(x), Math.abs(y));
  if (Math.abs(x) === Infinity || Math.abs(y) === Infinity) return Infinity;
  if (large === 0) return 0;
  const ratio = Math.min(Math.abs(x), Math.abs(y)) / large;
  return large * Math.sqrt(1 + ratio * ratio);
};
