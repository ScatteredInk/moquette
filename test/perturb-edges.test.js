// What a bent region draws past its edges, for the bend to pull in: that it leaves none bare, that what is drawn inside the
// region is as it was, and what isn't carried on. The drawings are pinned with the others of test/perturb-cases.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as moquette from "../src/index.js";
import { bendDrawing, boxOf, pathCommands } from "../src/bend.js";
import { reachOf } from "../src/edges.js";
import { outlineBox } from "../src/geometry.js";
import { frameOf, movesOf } from "../src/moves.js";
import { paint, region } from "../src/patterns.js";
import {
  bend,
  clippedPieces,
  covering,
  fadedFlat,
  meetsWell,
  meetsWhole,
  NAMES,
  strays,
} from "./perturb-cases.js";
import { pixelRows } from "./pixel.js";

const {
  concentric,
  cutout,
  cycle,
  cycleBy,
  ground,
  layers,
  perturb,
  pick,
  repeat,
  row,
  shape,
  skew,
  step,
  toPng,
  turn,
} = moquette;

const SIZE = [120, 120],
  UNDER = [0x8f, 0xd3, 0xc8]; // what the layout paints under the pattern
const rowsOf = async (svg, width = SIZE[0]) =>
  pixelRows(await toPng(svg, { width }));
/** how many pixels of a drawing show what is under the pattern */
const bare = async (pattern, size = SIZE) => {
  let n = 0;
  for (const r of await rowsOf(bend(moquette, pattern, size), size[0]))
    for (let x = 0; x < size[0]; x++)
      if (UNDER.every((c, k) => Math.abs(r[4 * x + k] - c) < 24)) n++;
  return n;
};
/** how many squares of two by two pixels differ between two drawings */
const differing = async (one, other) => {
  const [a, b] = [await rowsOf(one, 240), await rowsOf(other, 240)];
  const differs = a.map((r, y) =>
    Array.from({ length: 240 }, (_, x) =>
      [0, 1, 2].some((k) => Math.abs(r[4 * x + k] - b[y][4 * x + k]) > 32),
    ),
  );
  let n = 0;
  for (let y = 1; y < 240; y++)
    for (let x = 1; x < 240; x++)
      if (
        differs[y][x] &&
        differs[y - 1][x] &&
        differs[y][x - 1] &&
        differs[y - 1][x - 1]
      )
        n++;
  return n;
};
const single = shape("square", { colour: "a" });

for (const [name, pattern] of Object.entries(covering(moquette)))
  for (const move of NAMES)
    test(`edges: ${name} leaves nothing bare under ${move}`, async () => {
      // a hole that holds nothing is bare
      const { holds } = moquette.PERTURBATIONS[move].settings,
        settings = holds === false ? { holds: ground("c") } : {};
      assert.equal(await bare(perturb(move, settings, pattern)), 0);
    });

// a skew leaves a shape's arcs round and shears the box of what the shape holds, which then lies inside them in places
const cells = repeat({ across: 3 }, ground(cycleBy("checker", "a", "b"))),
  combed = perturb("comb", {}, cells);
for (const [kind, angle] of [
  ["circle", 20],
  ["circle", -35],
  ["quarter", -35],
  ["arch", -35],
])
  test(`edges: a bend in a shape in a skew fills the shape: ${kind}, ${angle}`, async () => {
    const held = (child) => skew(angle, shape(kind, { size: 0.9 }, child)),
      open = await bare(held(cells));
    for (const child of [
      combed,
      layers(ground("c"), combed),
      skew(-angle, combed),
    ])
      assert.ok((await bare(held(child))) - open < 110);
  });
test("edges: a bend in a shape in a skew fills the shape in a wrap", async () => {
  const rolled = (child) =>
      perturb(
        "wrap",
        { round: 3 },
        skew(20, shape("circle", { size: 0.9 }, child)),
      ),
    size = [160, 400];
  const left =
    (await bare(rolled(combed), size)) - (await bare(rolled(cells), size));
  assert.ok(left < 100, `${left} more are bare`);
});
test("edges: a bend in a shape in a steep skew is drawn no farther than what shows", () => {
  const pattern = skew(
      60,
      turn(30, shape("circle", { size: 0.9 }, turn(30, combed))),
    ),
    svg = bend(moquette, pattern, [240, 240]);
  // toPng refuses a drawing that reaches much farther
  for (const [, d] of svg.matchAll(/ d="([^"]+)"/g))
    assert.ok(boxOf(pathCommands(d)).every((n) => Math.abs(n) < 8 * 240));
});
test("edges: a bend in steeply sheared cells keeps within the limit on work", () => {
  // filled whole, each circle would take many times the drawing its box does
  const held = skew(-60, combed),
    circle = turn(75, shape("circle", { size: 0.9 }, held));
  bend(moquette, repeat({ across: 3 }, skew(75, circle)), [240, 240]);
});
test("edges: a ground in a shape in a skew is drawn as it was", () => {
  // it fills its sheared box and no more, as every design saved with one has it
  const svg = bend(
    moquette,
    skew(20, shape("circle", { size: 0.9 }, ground("a"))),
    SIZE,
  );
  assert.ok(
    svg.includes(
      '<path d="M5.75 60A54.25 54.25 0 0 1 114.25 60A54.25 54.25 0 0 1 5.75 60Z"/></clipPath><g clip-path="url(#x-0-k0)"><path d="M-13.65 6L94.35 6L133.65 114L25.65 114Z" fill="#ff9f1c"/></g>',
    ),
  );
});

test("edges: a tilt that brings in what is far away leaves nothing bare", async () => {
  // at 1.5 the top edge comes from one and a half sides above it: six rings of points
  const { ground, lattice, row, rings } = covering(moquette);
  for (const pattern of [ground, lattice, row, rings])
    assert.equal(await bare(perturb("tilt", { strength: 1.5 }, pattern)), 0);
});

test("edges: a default tilt fills a region of any shape", async () => {
  const { lattice } = covering(moquette);
  for (const [w, h] of [
    [200, 200],
    [200, 283],
    [200, 400],
    [100, 400],
    [400, 100],
  ])
    assert.equal(
      await bare(perturb("tilt", {}, lattice), [w, h]),
      0,
      `${w}×${h}`,
    );
});

test("edges: cells past the last ring of points are drawn where that one still shows", async () => {
  // a tilt this strong for where it stands draws from farther up than is measured, and ends at a horizon. The shells there
  // overhang their cells, and without the last row of them some 230 pixels more are bare
  const { seigaiha } = moquette.PATTERNS;
  const tilted = perturb("tilt", { at: [1.1, 1.19], strength: 0.65 }, seigaiha);
  const alone = await bare(tilted);
  assert.ok(alone < 1600, `${alone}`);
  const nested = await bare(perturb("tine", {}, tilted));
  assert.ok(nested < 2350, `${nested}`);
});

test("edges: what comes from well outside a region is drawn, though nothing nearer lands in it", async () => {
  const { dots, shippo } = moquette.PATTERNS;
  // nothing in the region lands in it, nor in the first ring of points round it
  const above = perturb("tilt", { at: [0.38, -0.23], strength: 1.91 }, dots);
  const few = await bare(above, [60, 360]);
  assert.ok(few < 0.35 * 60 * 360, `${few}`);
  // nor in the first two
  const nested = perturb(
    "tilt",
    { at: [1.08, 1.13], strength: -1.861 },
    perturb("tilt", { at: [0.13, 0.09], strength: -0.853 }, shippo),
  );
  const left = await bare(nested, [160, 160]);
  assert.ok(left < 0.2 * 160 * 160, `${left}`);
});

test("edges: larger rings are drawn, and take little work", () => {
  // a point held far outside the region stays where it is, and its outline isn't followed more finely there
  const rings = concentric(
    { from: "cover", step: 0.13 },
    shape("circle", { colour: cycleBy("copy", "a", "b", "c") }),
  );
  const budget = { n: 0 };
  paint(perturb("tilt", { strength: 1.8 }, rings), region(0, 0, 400, 400), {
    colours: { a: "#ff9f1c", b: "#1d2a6b", c: "#8fd3c8" },
    seed: "s",
    id: "r",
    budget,
  });
  assert.ok(budget.work < 2_000_000, `${budget.work}`);
});

test("edges: cells past the region are numbered on from its own", () => {
  const colours = { a: "#aa0000", b: "#00bb00", c: "#0000cc" };
  // the colour of each square of a lattice 3 across, by its column and row; `open` is how many cells each side is
  // open. A lattice draws one cell past its region bent or not
  const cellsOf = (colour, open) => {
    const pattern = repeat({ across: 3, bleed: 0 }, ground(colour));
    const options = {
      colours,
      reuse: false,
      seed: "s",
      id: "r",
      budget: { n: 0 },
    };
    if (open)
      Object.assign(options, { inBend: {}, open: Array(4).fill(30 * open) });
    const svg = paint(pattern, region(0, 0, 90, 90), options);
    const cells = new Map();
    for (const [, d, fill] of svg.matchAll(
      /<path d="([^"]+)" fill="([^"]+)"/g,
    )) {
      const [x0, y0, x1, y1] = boxOf(pathCommands(d));
      const at = [x0 + x1, y0 + y1].map((n) => Math.floor(n / 60));
      cells.set(at.join(), fill);
    }
    return cells;
  };
  const { a, b, c } = colours;
  // a cycle goes on backwards before the first cell, and forwards after the last
  const cycled = cellsOf(cycle("a", "b", "c"), 1);
  const rows = cellsOf(cycleBy("row", "a", "b", "c"), 1);
  assert.equal(cycled.size, 49);
  assert.deepEqual(
    [-2, -1, 0, 1, 2, 3, 4].map((i) => cycled.get(`${i},0`)),
    [b, c, a, b, c, a, b],
  );
  assert.deepEqual(
    [-2, -1, 0, 1, 2, 3, 4].map((j) => rows.get(`0,${j}`)),
    [b, c, a, b, c, a, b],
  );
  // a value drawn by chance belongs to the cell's number: the same however far the region is open, or if it isn't
  const chance = pick("a", "b", "c");
  const [shut, one, two] = [0, 1, 2].map((open) => cellsOf(chance, open));
  assert.deepEqual([shut.size, one.size, two.size], [25, 49, 81]);
  for (const [at, fill] of shut) assert.equal(one.get(at), fill, at);
  for (const [at, fill] of one) assert.equal(two.get(at), fill, at);
  const past = [...one].filter(([at]) => !shut.has(at)).map(([, fill]) => fill);
  assert.ok(new Set(past).size > 1);
});

test("edges: the cells of a row past the region are numbered on from its own", () => {
  const colours = { a: "#aa0000", b: "#00bb00", c: "#0000cc" };
  // the colour of each cell of a row of three, by its number; `open` is how many cells the row's two ends are open
  const cellsOf = (colour, open) => {
    const options = {
      colours,
      reuse: false,
      seed: "s",
      id: "r",
      budget: { n: 0 },
    };
    if (open)
      Object.assign(options, {
        inBend: {},
        open: [30 * open, 0, 30 * open, 0],
      });
    const pattern = row({ size: 1 / 3 }, ground(colour));
    const svg = paint(pattern, region(0, 0, 90, 90), options);
    const cells = new Map();
    for (const [, d, fill] of svg.matchAll(
      /<path d="([^"]+)" fill="([^"]+)"/g,
    )) {
      const [x0, , x1] = boxOf(pathCommands(d));
      cells.set(Math.floor((x0 + x1) / 60), fill);
    }
    return cells;
  };
  const { a, b, c } = colours;
  const cycled = cellsOf(cycle("a", "b", "c"), 2);
  assert.deepEqual(
    [-2, -1, 0, 1, 2, 3, 4].map((i) => cycled.get(i)),
    [b, c, a, b, c, a, b],
  );
  // a value drawn by chance is the same however far the region is open, or if it isn't
  const chance = pick("a", "b", "c");
  const [shut, some, more] = [0, 2, 5].map((open) => cellsOf(chance, open));
  assert.equal(shut.size, 3);
  assert.ok(some.size >= 7 && more.size >= 13);
  for (const [i, fill] of shut) assert.equal(some.get(i), fill, `${i}`);
  for (const [i, fill] of some) assert.equal(more.get(i), fill, `${i}`);
});

test("edges: a flat colour in a bend has the hairline of a ground, unless it is faded or multiplies", () => {
  const { over, solid } = moquette;
  const flat = (options) =>
    cutout({
      shape: "square",
      at: [0.5, 0.5],
      size: [1, 1],
      colour: "a",
      ...options,
    });
  const lattice = (node) => repeat({ across: 3 }, node);
  const drawn = (pattern) => bend(moquette, pattern, SIZE);
  const bent = (node) => drawn(perturb("comb", {}, lattice(node)));
  const hairline = 'stroke-width=".5"';
  for (const node of [solid("a"), flat()]) {
    assert.equal(bent(node), bent(ground("a")));
    assert.ok(!drawn(lattice(node)).includes(hairline));
  }
  assert.ok(bent(flat({ overprint: "inks" })).includes(hairline));
  for (const node of [
    flat({ opacity: 0.5 }),
    flat({ overprint: "all" }),
    { ...over(solid("a"), solid("b")), opacity: 0.5 },
    { ...layers(solid("a")), opacity: 0.5 },
    { ...ground("a"), opacity: 0.5 },
    { ...layers(ground("a")), opacity: 0.5 },
  ])
    assert.ok(!bent(node).includes(hairline), JSON.stringify(node));
  // where one fade, or one node that multiplies, holds all that meet, they meet as opaque ones do
  const faded = (node) => ({ ...node, opacity: 0.5 });
  for (const node of [solid("a"), flat(), ground("a")]) {
    for (const held of [
      lattice(node),
      row({ size: 0.3 }, node),
      moquette.subdivide({ depth: 2 }, node),
      layers(lattice(node)),
    ])
      assert.ok(
        drawn(perturb("comb", {}, faded(held))).includes(hairline),
        JSON.stringify(held),
      );
    assert.ok(
      drawn(faded(perturb("comb", {}, lattice(node)))).includes(hairline),
    );
  }
  assert.ok(!bent(faded(lattice(ground("a")))).includes(hairline));
  const parts = (node) =>
    moquette.split("x", [
      ["*", node],
      ["*", node],
    ]);
  assert.ok(
    !drawn(perturb("comb", {}, parts(faded(solid("a"))))).includes(hairline),
  );
  assert.ok(
    drawn(perturb("comb", {}, faded(parts(solid("a"))))).includes(hairline),
  );
  // a fill is clipped to its box, so its grounds don't reach the next cell's
  const fill = moquette.fill({ pattern: "checker", opacity: 0.5 });
  assert.ok(bent(fill).includes(hairline));
});

const strayed = async (svg) =>
  strays(
    (await rowsOf(svg, 480)).flatMap((r) => [...r]),
    480,
  );
for (const drawing of fadedFlat(moquette))
  test(`edges: flat colours that meet in a bend show no darker lines faded one by one, and none faded together: ${drawing.name}`, async () => {
    const drawn = await strayed(drawing.svg);
    const faulty = await strayed(drawing.faulty);
    assert.ok(
      meetsWell(drawing, drawn, faulty),
      JSON.stringify({ drawn, faulty }),
    );
  });

for (const { name, svg, faulty } of clippedPieces(moquette))
  test(`edges: ${name}, of one colour, meet in a bend without a line`, async () => {
    const [drawn, lined] = await Promise.all(
      [svg, faulty].map(async (s) =>
        strays(
          (await rowsOf(s, 480)).flatMap((r) => [...r]),
          480,
          1,
        ),
      ),
    );
    assert.ok(meetsWhole(drawn, lined), JSON.stringify({ drawn, lined }));
  });

test("edges: how far clipped pieces overlap", () => {
  // how much wider than itself a piece is clipped, in a bend that hardly moves anything
  const wider = (pieces, size, node, bent = true) => {
    const drawn = bent ? perturb("wave", { strength: 1e-4 }, pieces) : pieces;
    const svg = bend(moquette, drawn, [160, 160], node);
    const widths = [
      ...svg.matchAll(/<clipPath id="[^"]*"><path d="([^"]*)"/g),
    ].map(([, d]) => {
      const [left, , right] = boxOf(pathCommands(d));
      return right - left;
    });
    // the widest but the region's own: a piece past the region's edge is written only in part
    return Math.max(...widths.filter((w) => w < 160)) - size;
  };
  const near = (found, expected) =>
    assert.ok(Math.abs(found - expected) < 0.15, `${found}, not ${expected}`);
  const disc = shape("circle", { size: 1.2, colour: "a" });
  const cells = (across, child = disc) => repeat({ across, clip: true }, child);
  // a unit on each side, a twelfth of a small cell, and never less than a quarter
  near(wider(cells(5), 32), 2);
  near(wider(cells(20), 8), 8 / 6);
  near(wider(cells(80), 2), 0.5);
  near(wider(repeat({ across: 5 }, shape("square", {}, ground("a"))), 32), 2);
  // a shape's own outline is drawn along its edge, and a round shape has no sides that meet: a quarter
  const holding = (outline, more) =>
    repeat({ across: 5 }, shape(outline, more, ground("a")));
  near(wider(holding("square", { stroke: "b", strokeWidth: 0.02 }), 32), 0.5);
  near(wider(holding("circle", {}), 32), 0.5);
  // where an overlap would print twice, and outside a bend, a quarter
  near(wider(cells(5, { ...disc, opacity: 0.5 }), 32), 0.5);
  near(wider(cells(5), 32, { overprint: "inks" }), 0.5);
  near(wider(cells(5), 32, { overprint: "all" }), 0.5);
  near(wider(cells(5), 32, {}, false), 0.5);
  // faded all together, they overlap as they do whole
  near(wider({ ...cells(5), opacity: 0.5 }, 32), 2);
});

for (const size of [
  [40, 200],
  [200, 40],
])
  for (const name of ["row", "blocks", "turn"])
    test(`edges: ${name} fills a region of ${size.join(" × ")} too`, async () => {
      const pattern = covering(moquette)[name];
      for (const move of ["comb", "stir", "wave"])
        assert.equal(await bare(perturb(move, {}, pattern), size), 0, move);
    });

test("edges: what is drawn inside the region is as it was, random values and counters included", async () => {
  const wide = (size) =>
    shape("circle", { size, colour: cycle("a", "b", "c") });
  const patterns = {
    ...covering(moquette),
    // drawn over their neighbours, so those past the edge would show inside it
    "a row of wide shapes": layers(
      ground("base"),
      row({ size: 0.25 }, wide(1.7)),
    ),
    "a lattice of wide shapes": layers(
      ground("base"),
      repeat({ across: 4 }, wide(3.2)),
    ),
    // larger ones would show between the points
    "rings of stars": layers(
      ground("base"),
      concentric(
        { from: "cover", ratio: 0.7 },
        shape("star(6,2)", { colour: cycleBy("copy", "a", "b", "c") }),
      ),
    ),
  };
  // a row's grounds of random widths meet between pixels, where the hairline a ground has in a bend shows
  delete patterns.row;
  for (const [name, pattern] of Object.entries(patterns)) {
    const flat = bend(moquette, pattern, SIZE);
    // moves so little that nothing drawn is elsewhere
    const bent = perturb("stir", { strength: 1e-7 }, pattern);
    const n = await differing(flat, bend(moquette, bent, SIZE));
    assert.ok(n <= 4, `${name}: ${n}`);
  }
});

test("edges: a single shape, rings from a radius and any other cutout end where they did", async () => {
  const square = (options) =>
    layers(
      cutout(
        {
          shape: "square",
          at: [0.5, 0.5],
          size: [1, 1],
          colour: "a",
          ...options,
        },
        options.child,
      ),
    );
  for (const pattern of [
    single,
    concentric({ from: 0.5, step: 0.2 }, shape("square", { colour: "a" })),
    square({ size: [1, 0.98] }),
    square({ rotate: 90 }),
    square({ child: moquette.solid("a") }),
    layers(moquette.split("x", [["*", moquette.solid("a")]])),
  ])
    assert.ok((await bare(perturb("tilt", {}, pattern))) > 100);
  assert.equal(await bare(perturb("tilt", {}, square({}))), 0);
  // what a block or a cell holds isn't repeated past it
  assert.ok((await bare(perturb("tilt", {}, row({ size: 1 }, single)))) > 100);
});

test("edges: a cell past the region that its counters keep from being drawn is left out", () => {
  // the cell numbered -1 would be a lattice 0 across
  const pattern = row(
    { size: 0.34 },
    repeat({ across: step(1, 1) }, shape("circle", { colour: "a" })),
  );
  const svg = bend(moquette, perturb("stir", {}, pattern), SIZE);
  assert.ok(svg.includes("<path"));
  // in the region it is refused as ever
  assert.throws(
    () =>
      bend(
        moquette,
        perturb(
          "stir",
          {},
          row({ size: 0.34 }, repeat({ across: step(0, 1) }, ground("a"))),
        ),
        SIZE,
      ),
    /"across" above 0/,
  );
  // a limit passed there still stops the drawing: the last node visited is in a cell past the region
  const cells = perturb("stir", {}, repeat({ across: 3 }, ground("a")));
  const visited = (all) => {
    const budget = { n: 0, all };
    paint(cells, region(0, 0, ...SIZE), {
      colours: { a: "#ff9f1c" },
      seed: "s",
      id: "r",
      budget,
    });
    return budget.all;
  };
  const most = 2_500_000 - visited(0);
  assert.equal(visited(most), 2_500_000);
  assert.throws(() => visited(most + 1), /visit more than 2500000/);
});

const frame = frameOf({ w: 100, h: 100, m: [1, 0, 0, 1, 0, 0] }),
  cell = { w: 100, h: 100, m: [1, 0, 0, 1, 0, 0] };
const reach = (moves, by = null) => {
  let tried = 0;
  const r = reachOf(frame, moves, cell, by, (n) => {
    tried += n;
  });
  return { ...r, tried };
};

test("edges: how far is measured on each side, in at most eight rings", () => {
  // drawn down by a fifth: what lies a fifth above comes in, and a step and a unit are added all round
  const down = reach([([x, y]) => [x, y + 0.2]]);
  const [left, top, right, bottom] = down.past;
  for (const n of [left, right, bottom]) assert.ok(n > 1 && n < 4, `${n}`);
  assert.ok(top > 20 && top < 25, `${top}`);
  assert.ok(down.tried > 0);
  // on top of what is open already
  const more = reach([([x, y]) => [x, y + 0.2]], [0, 30, 0, 0]);
  assert.ok(more.past[1] > 50 && more.past[1] < 55, `${more.past[1]}`);
  // everything lands in the region, however far
  for (const n of reach([() => [0.5, 0.5]]).past)
    assert.ok(n > 200 && n < 205, `${n}`);
  // a comb drawn down opens the top
  const { moves } = movesOf(
    [{ name: "comb" }],
    frame,
    { key: "", pkey: "", idx: {}, params: {}, seed: "" },
    assert.fail,
  );
  const comb = reach(moves).past;
  assert.ok(comb[1] > 10 && comb[0] < 4 && comb[3] < 4, `${comb}`);
});

test("edges: what can't show isn't bent", () => {
  const { shows } = reach([([x, y]) => [x, y + 0.2]]);
  assert.ok(shows([10, -15, 20, -5], 0.5));
  assert.ok(!shows([10, -60, 20, -40], 0.5));
  // it lies in the region, and is moved out
  assert.ok(!reach([([x, y]) => [x, y + 0.4]]).shows([10, 90, 20, 99], 0.5));
  assert.ok(shows([10, 90, 20, 99], 12));
  // past the last ring, where that one still lands in the region: here above it, and nowhere else
  const tilted = reach([([x, y]) => [x, y < 0 ? y / -10 : y + 9]]);
  assert.ok(tilted.shows([40, -260, 60, -240], 0.5));
  assert.ok(!tilted.shows([40, 340, 60, 360], 0.5));
  // where no point lands in the region at all, nothing is taken for out of sight
  assert.ok(reach([() => [40, 40]]).shows([10, 10, 20, 20], 0.5));
  let followed = 0;
  const svg = bendDrawing(
    '<path d="M10-60H20V-40H10Z" fill="#000"/><path d="M10 10H20V30H10Z" fill="#fff"/>',
    {
      move: ([x, y]) => {
        followed++;
        return [x, y + 20];
      },
      finest: Number.POSITIVE_INFINITY,
      box: [0, 0, 100, 100],
      clip: null,
      newId: () => "",
      written: () => {},
      shows: (box, by) => {
        const before = followed;
        const seen = shows(box, by);
        assert.equal(followed, before);
        return seen;
      },
    },
  );
  assert.ok(!svg.includes("#000") && svg.includes("#fff"));
});

test("the box round path commands is that of the points on them", () => {
  for (const [r, large, sweep] of [
    [10, 0, 0],
    [10, 0, 1],
    [14, 1, 0],
    [14, 1, 1],
    [3, 0, 1], // too small to join its ends, so it is grown
  ]) {
    const arc = [
      ["M", 0, 0],
      ["A", r, large, sweep, 12, 9],
      ["L", -3, 4],
      ["Z"],
    ];
    boxOf(arc).forEach((n, i) => {
      assert.ok(Math.abs(n - outlineBox(arc)[i]) < 1e-9);
    });
  }
});
