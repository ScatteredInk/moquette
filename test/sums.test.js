// src/sums.js gives the same bits in every engine, and what Math's functions give to within their last places.
// scripts/browser-snapshot.mjs checks the same bits in browsers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHECKSUMS, FUNCTIONS, INPUTS, checksums } from "./sums-bits.js";

const MATHS = {
  sine: Math.sin,
  cosine: Math.cos,
  exponential: Math.exp,
  arctangent: Math.atan2,
  length: Math.hypot,
};
/** past this many radians a sine or cosine loses places, as src/sums.js says */
const FAR = 1.6e6;

test("sums give the same bits in every engine", () => {
  assert.deepEqual(checksums(), CHECKSUMS);
});

for (const [name, f] of Object.entries(FUNCTIONS)) {
  const turns = name === "sine" || name === "cosine";

  test(`${name} is as close to Math's as the last places allow`, () => {
    for (const args of INPUTS[name]) {
      if (turns && Math.abs(args[0]) > FAR) continue;
      const got = f(...args);
      const want = MATHS[name](...args);
      // the same number, infinity or NaN; or one a few last places away. Zero counts as −0, as engines differ on the
      // sign of a result too small for a number.
      if (got === want || (Number.isNaN(got) && Number.isNaN(want))) continue;
      const allowed = Math.max(1e-15 * Math.abs(want), Number.MIN_VALUE);
      assert.ok(
        Math.abs(got - want) <= allowed,
        `${name}(${args.join(", ")}) is ${got}, Math's is ${want}`,
      );
    }
  });
}

test("zeros keep their signs", () => {
  const { sine, arctangent, length } = FUNCTIONS;
  assert.ok(Object.is(sine(0), 0));
  assert.ok(Object.is(sine(-0), -0));
  assert.ok(Object.is(length(-0, -0), 0));
  assert.ok(Object.is(arctangent(0, 0), 0));
  assert.ok(Object.is(arctangent(-0, 0), -0));
  assert.ok(Object.is(arctangent(0, 1), 0));
  assert.ok(Object.is(arctangent(-0, 1), -0));
  // a negative angle too small for a number
  assert.ok(Object.is(arctangent(-5e-324, 4), -0));
  assert.equal(arctangent(0, -0), Math.PI);
  assert.equal(arctangent(-0, -0), -Math.PI);
  assert.equal(arctangent(0, -1), Math.PI);
  assert.equal(arctangent(-0, -1), -Math.PI);
});

test("mirrored arguments give mirrored results, to the last bit", () => {
  const { sine, cosine, arctangent, length } = FUNCTIONS;
  // eighths of a turn, where rounding to the nearest quarter could go either way, and the numbers either side
  const eighths = Array.from({ length: 4001 }, (_, i) => (i * Math.PI) / 4);
  const near = eighths.flatMap((a) => [
    a * (1 - 2 ** -52),
    a,
    a * (1 + 2 ** -52),
  ]);
  for (const a of [...near, ...INPUTS.sine.map(([v]) => v)]) {
    assert.ok(Object.is(sine(-a), -sine(a)), `sine of ${a}`);
    assert.ok(Object.is(cosine(-a), cosine(a)), `cosine of ${a}`);
  }
  for (const [y, x] of INPUTS.arctangent) {
    const angle = arctangent(y, x);
    assert.ok(Object.is(arctangent(-y, x), -angle), `arctangent of ${y}, ${x}`);
    const l = length(x, y);
    for (const same of [length(-x, y), length(x, -y), length(y, x)])
      assert.ok(Object.is(same, l), `length of ${x}, ${y}`);
  }
});

test("a far angle's sine and cosine keep to their range", () => {
  for (const [angle] of INPUTS.sine) {
    if (!(Math.abs(angle) > FAR)) continue;
    for (const f of [FUNCTIONS.sine, FUNCTIONS.cosine]) {
      const got = f(angle);
      if (Math.abs(angle) === Infinity) assert.ok(Number.isNaN(got));
      else assert.ok(Math.abs(got) <= 1, `${angle} gives ${got}`);
    }
  }
});

test("a far angle's sine and cosine are off by no more than the angle's last place", () => {
  for (const [angle] of INPUTS.sine) {
    if (!(Math.abs(angle) > FAR && Math.abs(angle) <= 1e15)) continue;
    const allowed = Math.abs(angle) * 2 ** -52;
    for (const [f, maths] of [
      [FUNCTIONS.sine, Math.sin],
      [FUNCTIONS.cosine, Math.cos],
    ])
      assert.ok(Math.abs(f(angle) - maths(angle)) <= allowed, String(angle));
  }
});
