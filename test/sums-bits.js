// Shared by the tests and scripts/browser-snapshot.mjs: a checksum of every bit src/sums.js gives over a spread of
// arguments. It uses nothing but JavaScript itself, so it runs in a browser as it does in Node.
import { arctangent, cosine, exponential, length, sine } from "../src/sums.js";
import { rng } from "../src/random.js";

/** the checksums every engine must give. A change to them is a change to what src/sums.js works out. */
export const CHECKSUMS = {
  sine: "443dac3d",
  cosine: "9415ea92",
  exponential: "4c5ff845",
  arctangent: "42e52344",
  length: "b4981656",
};

// zero, the smallest and largest numbers, those that aren't finite, and numbers either side of a limit in src/sums.js
const EDGES = [
  0,
  5e-324,
  2.3e-308,
  1e-200,
  1e-140,
  9e-9,
  1e-8,
  0.125,
  0.375,
  0.5,
  0.625,
  0.875,
  1,
  2,
  3,
  4,
  1e6,
  1.6e6,
  1600001,
  1e9,
  1e15,
  1e22,
  1e150,
  1e200,
  709.78,
  709.79,
  709.8,
  708.3,
  745.1,
  745.2,
  746,
  1.7976931348623157e308,
  Number.POSITIVE_INFINITY,
].flatMap((v) => [v, -v]);
EDGES.push(Number.NaN);

/** numbers spread evenly from -reach to reach */
const even = (seed, count, reach) => {
  const R = rng(seed);
  return Array.from({ length: count }, () => (2 * R() - 1) * reach);
};
/** numbers of every size, from about 1e-300 to 1e300 */
const sizes = (seed, count) => {
  const R = rng(seed);
  return Array.from({ length: count }, () => {
    let v = 2 * R() - 1;
    const by = R() < 0.5 ? 0.5 : 2;
    for (let n = Math.floor(R() * 1000); n > 0; n--) v *= by;
    return v;
  });
};
/** near each quarter turn, where a sine or cosine is close to zero */
const quarters = Array.from(
  { length: 2000 },
  (_, i) => (i - 1000) * (Math.PI / 2),
);
const angles = [
  ...EDGES,
  ...quarters,
  ...even(1, 20000, 7),
  ...even(2, 10000, 1000),
  ...even(3, 5000, 1e7),
  ...sizes(4, 5000),
];
const powers = [
  ...EDGES,
  ...even(5, 20000, 3),
  ...even(6, 10000, 50),
  ...even(7, 10000, 750),
  ...sizes(8, 5000),
];
const pairs = (xs, ys) => xs.map((x, i) => [x, ys[i]]);
const points = [
  ...EDGES.flatMap((x) => EDGES.map((y) => [x, y])),
  ...pairs(even(9, 20000, 1), even(10, 20000, 1)),
  ...pairs(even(11, 10000, 1000), even(12, 10000, 10)),
  ...pairs(sizes(13, 10000), sizes(14, 10000)),
];

/** what each function is given: lists of its arguments */
export const INPUTS = {
  sine: angles.map((v) => [v]),
  cosine: angles.map((v) => [v]),
  exponential: powers.map((v) => [v]),
  arctangent: points,
  length: points,
};
/** the functions, by name */
export const FUNCTIONS = { sine, cosine, exponential, arctangent, length };

/** the 64 bits of every result, mixed by FNV-1a into eight hexadecimal digits */
export const checksum = (name) => {
  const f = FUNCTIONS[name];
  const view = new DataView(new ArrayBuffer(8));
  let h = 2166136261;
  for (const args of INPUTS[name]) {
    const v = f(...args);
    view.setFloat64(0, v);
    // JavaScript doesn't say which bits a NaN has, so each is counted as the same one
    if (Number.isNaN(v)) view.setBigUint64(0, 0x7ff8000000000000n);
    for (let i = 0; i < 8; i++) h = Math.imul(h ^ view.getUint8(i), 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
};

/** the checksum of each function in src/sums.js, by its name */
export const checksums = () =>
  Object.fromEntries(Object.keys(FUNCTIONS).map((n) => [n, checksum(n)]));
