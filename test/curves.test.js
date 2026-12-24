import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createGenerator,
  cutout,
  over,
  repeat,
  shape,
  solid,
  toPng,
} from "../src/index.js";
import { checkShape, extent, outlineBox } from "../src/geometry.js";
import { paint, region } from "../src/patterns.js";
import { pixel } from "./pixel.js";

// Curves in a path: ['C', x1, y1, x2, y2, x, y] and ['Q', x1, y1, x, y]
const PETAL = [
  ["M", 0.05, 0],
  ["C", 0.05, -0.12, 0.155, -0.17, 0.155, -0.3],
  ["C", 0.155, -0.41, 0.086, -0.5, 0, -0.5],
  ["C", -0.086, -0.5, -0.155, -0.41, -0.155, -0.3],
  ["C", -0.155, -0.17, -0.05, -0.12, -0.05, 0],
  ["Z"],
];
// a hill whose curve is pulled to -0.9 and reaches half as far from its ends
const HILL = [["M", -0.4, 0.3], ["Q", 0, -0.9, 0.4, 0.3], ["Z"]];
// an S on its side: the points that pull it are at ±3, the curve within ±0.9
const WAVE = [["M", -0.5, 0], ["C", -0.5, -3, 0.5, 3, 0.5, 0], ["Z"]];
const shapes = { petal: PETAL, hill: HILL, wave: WAVE };
const palette = {
  colours: {
    vermilion: "#d23c2a",
    ochre: "#d9a227",
    teal: "#1f6f78",
    navy: "#1d2f5a",
    sage: "#9db39a",
  },
  ink: "#141414",
  fixed: { signal: "#ff0000" },
};
const S = 100;
const look = (layout, more = {}) =>
  createGenerator({
    palette,
    accents: 2,
    userShapes: shapes,
    layouts: { l: layout },
    sizes: { l: [S, S] },
    ...more,
  });
const drawn = (layout, more) => {
  const gen = look(layout, more);
  return { gen, item: gen.compose([{ id: "x" }]).collection[0] };
};
const colours = { base: "#111111", a: "#aa0000", b: "#00aa00" };
const painted = (pattern, w = 100, h = 100) =>
  paint(pattern, region(0, 0, w, h), { colours, seed: "s", id: "x", shapes });
const near = (got, want) =>
  got.forEach((n, i) => {
    assert.ok(Math.abs(n - want[i]) < 1e-9, `${got} is not ${want}`);
  });

test("a path's curves are written as given: filled, stroked, clipped and in geometry", () => {
  const petal =
    "M55 50C55 38 65.5 33 65.5 20C65.5 9 58.6 0 50 0C41.4 0 34.5 9 34.5 20C34.5 33 45 38 45 50Z";
  const { gen, item } = drawn(
    over(
      solid("base"),
      cutout({
        shape: "petal",
        colour: "a",
        size: 1,
        stroke: "ink",
        strokeWidth: 2,
      }),
      cutout({ shape: "hill", size: 1 }, solid("b")),
    ),
  );
  const svg = gen.draw(item, "l").svg;
  const paths = [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);
  // the petal filled and stroked, and the clip of the hill's child
  assert.equal(paths.filter((d) => d === petal).length, 2);
  assert.ok(paths.includes("M10 80Q50 -40 90 80Z"), svg);
  const cut = gen.geometry(item, "l").regions.filter((r) => r.outline);
  assert.deepEqual(
    cut.map((r) => r.outline),
    [petal, "M10 80Q50 -40 90 80Z"],
  );
});

test("a shape with curves stretches, in a pattern and in a cutout sized [w, h]", () => {
  assert.match(
    painted(shape("hill", { stretch: true, colour: "a" }), 200, 100),
    /M20 80Q100 -40 180 80Z/,
  );
  const { gen, item } = drawn(
    cutout({ shape: "hill", colour: "a", size: [1, 0.5] }),
  );
  assert.match(gen.draw(item, "l").svg, /M10 65Q50 5 90 65Z/);
  // with an arc as well, a shape keeps its proportions
  const both = [...HILL.slice(0, 2), ["A", 0.4, 0, 1, -0.4, 0.3], ["Z"]];
  assert.throws(
    () =>
      look(cutout({ shape: "both", colour: "a", size: [1, 0.5] }), {
        userShapes: { both },
      }),
    /keeps its proportions/,
  );
});

test("a curve is measured by where it runs, not by the points that pull it", () => {
  near(outlineBox(HILL), [-0.4, -0.3, 0.4, 0.3]);
  const reach = Math.sqrt(3) / 2; // of 9t(1 - t)(1 - 2t), at its turns
  near(outlineBox(WAVE), [-0.5, -reach, 0.5, reach]);
  near(extent(WAVE), [-0.5, -reach, 0.5, reach]);
  near(outlineBox(PETAL), [-0.155, -0.5, 0.155, 0]);
  // a curve that is a line, and one that is a point, by its ends; a curve after a Z starts where its outline did
  near(
    outlineBox([
      ["M", 0.1, 0.1],
      ["C", 0.2, 0.2, 0.3, 0.3, 0.4, 0.4],
      ["Z"],
      ["C", 0.1, 0.1, 0.1, 0.1, 0.1, 0.1],
      ["Z"],
    ]),
    [0.1, 0.1, 0.4, 0.4],
  );
  // it frames a child: a layout in a cutout fills the hill's box, from -0.3 to 0.3
  const { gen, item } = drawn(
    cutout({ shape: "hill", size: 1 }, over(solid("a"))),
  );
  const inner = gen
    .geometry(item, "l")
    .regions.find((r) => r.type === "solid" || r.type === "over");
  assert.deepEqual(inner.box, [10, 20, 80, 60]);
});

test("a cell whose curve reaches into the region is kept, though its ends are outside", () => {
  // the first cell is left of the region, and its bulge reaches 0.35 of a cell into it
  const bulge = [
    ["M", 0.45, -0.4],
    ["C", 1.05, -0.4, 1.05, 0.4, 0.45, 0.4],
    ["Z"],
  ];
  const svg = paint(
    repeat({ across: 2, bleed: 1 }, shape("bulge", { colour: "a" })),
    region(0, 0, 100, 100),
    { colours, seed: "s", id: "x", shapes: { bulge }, reuse: false },
  );
  assert.match(svg, /M-2.5 5C27.5 5 27.5 45 -2.5 45Z/);
});

test("toPng fills a curve where it runs", async () => {
  const { gen, item } = drawn(
    over(solid("ink"), cutout({ shape: "hill", colour: "signal", size: 1 })),
  );
  const png = await toPng(gen.draw(item, "l").svg);
  // the hill's top is at 20
  assert.deepEqual([...pixel(png, 50, 22)].slice(0, 3), [255, 0, 0]);
  assert.deepEqual([...pixel(png, 50, 17)].slice(0, 3), [20, 20, 20]);
});

test("a path takes C and Q with finite numbers, and no other curve", () => {
  const refused = (command) =>
    assert.throws(
      () => checkShape("s", [["M", 0, 0], command, ["Z"]]),
      /shape "s" must be a list of .*\['C',x1,y1,x2,y2,x,y\], \['Q',x1,y1,x,y\]/,
      JSON.stringify(command),
    );
  refused(["C", 0, 0, 1, 1]);
  refused(["C", 0, 0, 1, 1, 0, Number.NaN]);
  refused(["Q", 0, 0, 1, 1, 0, 0]);
  refused(["Q", 0, "0", 1, 1]);
  refused(["S", 0, 0, 1, 1]);
  refused(["T", 0, 0]);
  refused(["c", 0, 0, 1, 1, 0, 0]);
  refused(["constructor"]);
  // numbers are constants, not values
  refused(["Q", { value: "range", min: 0, max: 1 }, 0, 1, 1]);
});

test("a built shape doesn't take a shape with curves", () => {
  const { gen, item } = drawn(cutout({ shape: "x", colour: "a" }), {
    userShapes: { ...shapes, x: { parts: [{ shape: "petal" }] } },
  });
  assert.throws(
    () => gen.draw(item, "l"),
    /a shape with a curve \('C' or 'Q'\) can't be a part of a built shape/,
  );
});
