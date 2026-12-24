// Builds examples/records.json, books.json, socials.json and concerts.json with the constructors and writes them as plain data: node examples/make-configs.mjs
import { readFileSync, writeFileSync } from "node:fs";
import {
  split,
  fill,
  solid,
  over,
  cutout,
  box,
  text,
  layers,
  ground,
  concentric,
  shape,
  line,
  repeat,
  row,
  rays,
  turn,
  ref,
  anchor,
  subdivide,
  cycle,
  cycleBy,
  pick,
  range,
  chance,
  once,
  param,
  loadFont,
} from "../src/index.js";
import { compact } from "../cli/json.js";
const out = (name, config) =>
  writeFileSync(
    new URL(`./${name}.json`, import.meta.url),
    `${compact(JSON.parse(JSON.stringify(config)))}\n`,
  );

// the label's own patterns: none from the built-in library, so its sleeves can't be mistaken for another look's
const ring3 = cycle("a", "b", "c");
out("records", {
  palette: {
    colours: {
      burnt: "#c8501e",
      mustard: "#e3a21a",
      chocolate: "#4a2c1d",
      cream: "#f2e6cf",
      avocado: "#7b8a2a",
      teal: "#1f6f6b",
      plum: "#6b2d4a",
      tan: "#c99a6b",
      denim: "#2f5d8a",
      sky: "#9cc3cf",
      pink: "#e59a8c",
      brick: "#a8322a",
      forest: "#2e4a2c",
    },
  },
  roles: {
    // three designs in eight have a base from the second list
    base: {
      from: [
        [
          "chocolate",
          "cream",
          "avocado",
          "plum",
          "tan",
          "sky",
          "pink",
          "forest",
        ],
        ["burnt", "mustard", "teal", "denim", "brick"],
      ],
      rhythm: [0, 1, 0, 0, 1, 0, 1, 0],
    },
    a: { against: { base: 1.5 } },
    b: { against: { base: 1.5 } },
    c: { against: { base: 1.5 } },
    ink: "#2a1a12",
    vinyl: "#161412",
    groove: "#2c2926",
    paper: "#f4ecd8",
  },
  fonts: { anton: "fonts/Anton-Regular.ttf" },
  // stripes only ever fill the block above the type, and nothing else does
  slots: {
    primary: ["rainbow", "fan", "arches", "wave", "petals", "field"],
    secondary: ["grille"],
    grooves: ["grooves"],
  },
  patterns: {
    // rings from a bottom corner or the middle of the bottom edge
    rainbow: layers(
      ground("base"),
      concentric(
        {
          at: [pick(0, 0.5, 1), 1],
          from: "cover",
          step: once(range(0.1, 0.18)),
        },
        shape("circle", { colour: cycle("a", "b", "c", "base") }),
      ),
    ),
    // rays from a bottom corner, in three colours
    fan: layers(
      ground("base"),
      rays({
        at: [pick(0, 1), 1],
        count: pick(28, 36, 44),
        from: range(0, 10),
        colour: ring3,
      }),
    ),
    // rows of arches, each row its own colour
    arches: layers(
      ground("base"),
      repeat(
        { lattice: pick("rect", "brick"), across: pick(2, 3), aspect: 1.1 },
        shape("arch", { colour: cycleBy("row", "a", "b", "c") }),
      ),
    ),
    // semicircles alternately up and down, so the rows interlock as waves
    wave: layers(
      ground("a"),
      repeat(
        { lattice: "rect", across: pick(2, 3), aspect: 0.5 },
        shape("semi", {
          stretch: true,
          rotate: cycleBy("checker", 0, 180),
          colour: cycleBy("row", "b", "c"),
        }),
      ),
    ),
    // large quarter circles turning from cell to cell
    petals: layers(
      ground("base"),
      repeat(
        { lattice: "square", across: pick(2, 3) },
        shape("quarter", {
          rotate: cycleBy("checker", 0, 90, 180, 270),
          colour: cycle("a", "b", "c"),
        }),
      ),
    ),
    // two to four large blocks of colour
    field: subdivide(
      { depth: 2, min: 1, ratio: once(range(0.3, 0.7)), stop: chance(0.25) },
      ground(cycle("a", "b", "c", "base")),
    ),
    // stripes, for the block above the type
    grille: layers(
      ground("b"),
      row({ size: once(pick(0.1, 0.14)) }, ground(cycle(null, "a"))),
    ),
    grooves: layers(
      ground("vinyl"),
      concentric(
        { from: "cover", step: 0.018 },
        shape("circle", { strokeWidth: 0.004, colour: "groove" }),
      ),
    ),
  },
  layouts: {
    // the pattern beside a label panel: stripes above, the title and artist below, ruled in ink; the panel sits left or right
    sleeve: (() => {
      const type = split("y", [
        [
          "*",
          text({
            field: "title",
            font: "anton",
            size: 0.2,
            lines: 4,
            valign: "bottom",
            case: "upper",
          }),
        ],
        [
          0.3,
          text({
            field: "artist",
            font: "anton",
            size: 0.3,
            lines: 2,
            leading: 1.05,
            valign: "bottom",
            case: "upper",
          }),
        ],
      ]);
      const panel = split(
        "y",
        [
          [0.4, fill("secondary")],
          [
            "*",
            over(
              solid("paper"),
              box({ at: [0.1, 0.08], size: [0.8, 0.84] }, type),
            ),
          ],
        ],
        { rule: 6 },
      );
      return {
        right: split(
          "x",
          [
            [0.6, fill("primary")],
            ["*", panel],
          ],
          { rule: 6 },
        ),
        left: split(
          "x",
          [
            [0.4, panel],
            ["*", fill("primary")],
          ],
          { rule: 6 },
        ),
      };
    })(),
    disc: over(
      cutout({ shape: "circle", size: 1, colour: "vinyl" }),
      cutout({ shape: "circle", size: 0.97 }, fill("grooves")),
      cutout({ shape: "circle", size: 0.38 }, fill("primary")),
      cutout({ shape: "circle", size: 0.27, colour: "paper" }),
      // the title and artist stay inside the paper label: each box fits the circle's width at its height
      box(
        { at: [0.4, 0.405], size: [0.2, 0.08] },
        text({
          field: "title",
          font: "anton",
          size: 0.4,
          lines: 2,
          align: "centre",
          valign: "bottom",
          case: "upper",
        }),
      ),
      box(
        { at: [0.41, 0.525], size: [0.18, 0.045] },
        text({
          field: "artist",
          font: "anton",
          size: 0.45,
          lines: 2,
          align: "centre",
          case: "upper",
        }),
      ),
      cutout({ shape: "circle", size: 0.022, colour: "vinyl" }),
    ),
    // a picture disc: the item's photo across the face in duotone, ink to the lightest slot that reads against it, with
    // the paper label over it. A release without a photo shows its primary pattern there
    picture: over(
      cutout({ shape: "circle", size: 1, colour: "vinyl" }),
      cutout(
        {
          shape: "circle",
          size: 0.95,
          content: "photo",
          duotone: ["ink", ["base", "a", "b", "c"]],
        },
        fill("primary"),
      ),
      cutout({ shape: "circle", size: 0.27, colour: "paper" }),
      box(
        { at: [0.4, 0.405], size: [0.2, 0.08] },
        text({
          field: "title",
          font: "anton",
          size: 0.4,
          lines: 2,
          align: "centre",
          valign: "bottom",
          case: "upper",
        }),
      ),
      box(
        { at: [0.41, 0.525], size: [0.18, 0.045] },
        text({
          field: "artist",
          font: "anton",
          size: 0.45,
          lines: 2,
          align: "centre",
          case: "upper",
        }),
      ),
      cutout({ shape: "circle", size: 0.022, colour: "vinyl" }),
    ),
  },
  sizes: { sleeve: [600, 600], disc: [600, 600], picture: [600, 600] },
});

// the press's mark: an ant in side view, one silhouette in shape commands. Every sub-path winds the same way,
// so the overlapping parts join under the nonzero fill rule
const ant = (() => {
  const r = (n) => Math.round(n * 1000) / 1000;
  const circle = (cx, cy, rad) => [
    ["M", r(cx - rad), r(cy)],
    ["A", rad, 0, 1, r(cx + rad), r(cy)],
    ["A", rad, 0, 1, r(cx - rad), r(cy)],
    ["Z"],
  ];
  const stroke = (points, w) =>
    points.slice(1).flatMap(([x1, y1], i) => {
      const [x0, y0] = points[i],
        len = Math.hypot(x1 - x0, y1 - y0),
        nx = ((-(y1 - y0) / len) * w) / 2,
        ny = (((x1 - x0) / len) * w) / 2;
      let q = [
        [x0 + nx, y0 + ny],
        [x1 + nx, y1 + ny],
        [x1 - nx, y1 - ny],
        [x0 - nx, y0 - ny],
      ];
      if (
        q.reduce((sum, [ax, ay], k) => {
          const [bx, by] = q[(k + 1) % 4];
          return sum + ax * by - bx * ay;
        }, 0) < 0
      )
        q = q.reverse();
      return [
        ["M", r(q[0][0]), r(q[0][1])],
        ...q.slice(1).map(([x, y]) => ["L", r(x), r(y)]),
        ["Z"],
      ];
    });
  return [
    ...circle(-0.25, 0.02, 0.18),
    ...circle(-0.04, 0.05, 0.055),
    ...circle(0.09, 0.02, 0.1),
    ...circle(0.28, -0.05, 0.095), // abdomen, waist, thorax, head
    ...stroke(
      [
        [0.05, 0.07],
        [-0.04, 0.19],
        [-0.16, 0.3],
      ],
      0.045,
    ),
    ...stroke(
      [
        [0.09, 0.08],
        [0.08, 0.2],
        [0.04, 0.31],
      ],
      0.045,
    ),
    ...stroke(
      [
        [0.13, 0.07],
        [0.21, 0.19],
        [0.3, 0.3],
      ],
      0.045,
    ),
    ...stroke(
      [
        [0.31, -0.12],
        [0.35, -0.27],
        [0.46, -0.31],
      ],
      0.036,
    ),
    ...stroke(
      [
        [0.26, -0.13],
        [0.27, -0.28],
        [0.36, -0.36],
      ],
      0.036,
    ),
  ];
})();

// two inks per book: every pattern is two constructions, one per ink, whose interference is the picture
// the press's tote bag in the unit box: a body just taller than it is wide, and two thin straps, front and back,
// set a little apart so they read as two handles
const toteBody = [
  ["M", -0.28, -0.12],
  ["L", 0.28, -0.12],
  ["L", 0.28, 0.5],
  ["L", -0.28, 0.5],
  ["Z"],
];
const strap = (cx, legTop, r, w) => [
  ["M", cx - r, -0.12],
  ["L", cx - r, legTop],
  ["A", r, 0, 1, cx + r, legTop],
  ["L", cx + r, -0.12],
  ["L", cx + r - w, -0.12],
  ["L", cx + r - w, legTop],
  ["A", r - w, 0, 0, cx - r + w, legTop],
  ["L", cx - r + w, -0.12],
  ["Z"],
];
const toteHandles = [
  ...strap(-0.035, -0.24, 0.15, 0.022),
  ...strap(0.035, -0.27, 0.15, 0.022),
];

const rings = (at, step, colour) =>
  concentric(
    { at, from: "cover", step },
    shape("circle", { strokeWidth: step * 0.38, colour }),
  );
const stripes = (angle, size, colour) =>
  turn(angle, row({ size }, ground(cycle(null, colour))));
out("books", {
  palette: {
    colours: {
      blue: "#0a6fbd",
      federal: "#3d5588",
      red: "#ef4f5c",
      teal: "#00838a",
      green: "#00a05a",
      orange: "#ff6c2f",
      purple: "#765ba7",
      burgundy: "#914e72",
      black: "#222222",
    },
  },
  roles: {
    // three designs in eight have a base from the second list
    base: {
      from: [
        ["blue", "federal", "teal", "purple", "burgundy", "black"],
        ["red", "orange", "green"],
      ],
      rhythm: [0, 1, 0, 0, 1, 0, 1, 0],
    },
    a: { against: { base: 1.3 } },
    ink: "#222222",
    paper: "#f5f2ea",
    canvas: "#e4d9c4",
  },
  fonts: { gloock: "fonts/Gloock-Regular.ttf" },
  userShapes: { ant, "tote-body": toteBody, "tote-handles": toteHandles },
  slots: {
    primary: ["moire", "lines", "rays", "squares", "ring-lines", "targets"],
    print: ["ants"],
  },
  patterns: {
    // two ring systems from different centres
    moire: layers(
      rings([0.5, 0.4], 0.026, "base"),
      rings([pick(0.1, 0.9), range(0.75, 1)], 0.03, "a"),
    ),
    // two fields of fine stripes a few degrees apart
    lines: layers(
      stripes(once(range(-30, 30), "la"), 0.016, "base"),
      turn(
        once(range(-30, 30), "la"),
        stripes(pick(-8, -6, -4, 4, 6, 8), 0.016, "a"),
      ),
    ),
    // two dense fans of rays from different points
    rays: layers(
      rays({
        at: [range(0.2, 0.8), -0.1],
        count: 140,
        colour: cycle("base", null),
      }),
      rays({
        at: [pick(-0.1, 1.1), range(0.6, 1.1)],
        count: 120,
        colour: cycle("a", null),
      }),
    ),
    // two sets of concentric squares, the second turned
    squares: layers(
      concentric(
        { at: [0.5, 0.4], from: "cover", step: 0.03 },
        shape("square", { strokeWidth: 0.012, colour: "base" }),
      ),
      concentric(
        {
          at: [once(range(0.3, 0.7)), once(range(0.5, 0.8))],
          from: "cover",
          step: 0.034,
        },
        shape("square", {
          strokeWidth: 0.013,
          rotate: once(pick(8, 12, 45)),
          colour: "a",
        }),
      ),
    ),
    // rings in one ink over fine stripes in the other
    "ring-lines": layers(
      stripes(pick(0, 90, 45), 0.016, "a"),
      rings([range(0.25, 0.75), range(0.3, 0.7)], 0.03, "base"),
    ),
    // recursive targets in the first ink under a ring system in the second
    targets: layers(
      ref("target-cell", { depth: 4 }),
      rings([0.5, 0.4], 0.028, "a"),
    ),
    // one cell of the targets, drawn only through ref: not a choice for any slot
    "target-cell": {
      choice: false,
      pattern: repeat(
        { lattice: "square", across: 2 },
        layers(
          ground("paper"),
          concentric(
            { from: 0.48, step: 0.1, count: 5 },
            shape("circle", { strokeWidth: 0.04, colour: "base" }),
          ),
          ref("target-cell", { depth: 4, when: chance(0.45) }),
        ),
      ),
    },
    // the mark as a pattern: ants marching in rows, each row the other way, in the book's two inks
    ants: layers(
      ground("canvas"),
      repeat(
        { lattice: "brick", across: 5, aspect: 0.6 },
        shape("ant", {
          size: 0.8,
          mirror: cycleBy("row", null, "x"),
          colour: cycle("base", "a"),
        }),
      ),
    ),
  },
  layouts: {
    // a paper disc on the pattern; the title centred in the disc at one size on every book, the author on a fixed line below
    cover: over(
      solid("paper"),
      fill("primary"),
      cutout({ shape: "circle", at: [0.5, 0.4], size: 0.72, colour: "paper" }),
      box(
        { at: [0.19, 170 / 600], size: [0.62, 0.2] },
        text({
          field: "title",
          font: "gloock",
          size: 0.225,
          lines: 2,
          align: "centre",
          valign: "middle",
          leading: 1.08,
          colour: "base",
        }),
      ),
      box(
        { at: [0.24, 314 / 600], size: [0.52, 28 / 600] },
        text({
          field: "author",
          font: "gloock",
          size: 0.62,
          lines: 1,
          align: "centre",
          valign: "top",
          colour: "a",
        }),
      ),
    ),
    // the title from the top, the author towards the foot, the ant at the foot
    spine: over(
      solid("paper"),
      split("y", [
        [
          "*",
          text({
            field: "title",
            font: "gloock",
            size: 0.36,
            lines: 1,
            rotate: 90,
            valign: "middle",
            pad: 0.18,
            colour: "base",
          }),
        ],
        [
          0.26,
          text({
            field: "author",
            font: "gloock",
            size: 0.3,
            lines: 1,
            rotate: 90,
            valign: "middle",
            align: "right",
            pad: 0.18,
            colour: "a",
          }),
        ],
        [0.13, cutout({ shape: "ant", size: 0.62, colour: "base" })],
      ]),
    ),
    // the press's tote bag: handles in the base ink, the body printed with ants
    tote: over(
      cutout({
        shape: "tote-handles",
        at: [0.5, 0.5],
        size: 0.98,
        colour: "base",
      }),
      cutout({ shape: "tote-body", at: [0.5, 0.5], size: 0.98 }, fill("print")),
    ),
  },
  sizes: { cover: [400, 600], spine: [70, 600], tote: [400, 400] },
});

// a bouldering magazine: holds bolted to a wall, the title on a route tag, each post drawn in several formats from one design
const social = (() => {
  const pebble = (r) => [
    ["M", -0.5 + r, -0.5],
    ["L", 0.5 - r, -0.5],
    ["A", r, 0, 1, 0.5, -0.5 + r],
    ["L", 0.5, 0.5 - r],
    ["A", r, 0, 1, 0.5 - r, 0.5],
    ["L", -0.5 + r, 0.5],
    ["A", r, 0, 1, -0.5, 0.5 - r],
    ["L", -0.5, -0.5 + r],
    ["A", r, 0, 1, -0.5 + r, -0.5],
    ["Z"],
  ];
  // holds in the unit box: a pill-shaped crimp, a dome sloper, a wedge pinch; and a rounded tile for the photo
  const userShapes = {
    crimp: [
      ["M", -0.36, -0.14],
      ["L", 0.36, -0.14],
      ["A", 0.14, 0, 1, 0.36, 0.14],
      ["L", -0.36, 0.14],
      ["A", 0.14, 0, 1, -0.36, -0.14],
      ["Z"],
    ],
    sloper: [["M", -0.5, 0.22], ["A", 0.62, 0, 1, 0.5, 0.22], ["Z"]],
    pinch: [
      ["M", -0.22, -0.42],
      ["L", 0.22, -0.42],
      ["A", 0.2, 0, 1, 0.3, -0.06],
      ["L", 0.14, 0.36],
      ["A", 0.16, 0, 1, -0.14, 0.36],
      ["L", -0.3, -0.06],
      ["A", 0.2, 0, 1, -0.22, -0.42],
      ["Z"],
    ],
    tile: pebble(0.14),
  };
  // a hold: the shape, turned, with its bolt through the middle
  const hold = (size, opts = {}) => ({
    ...layers(
      shape(pick("crimp", "sloper", "pinch", "sloper", "pinch"), {
        size,
        rotate: pick(0, 30, 90, 150, 210, 270, 330),
        colour: "a",
      }),
      shape("circle", { size: 0.07, colour: "c" }),
    ),
    ...opts,
  });
  const bolts = (across) =>
    repeat(
      { lattice: "square", across },
      shape("circle", { size: 0.1, colour: "c" }),
    );
  // the route tag: a white card with a stripe in the route's colour, the title, and the site's name
  const tag = (titleSize = 0.26, site = 0.1) =>
    over(
      solid("paper"),
      split("y", [
        [0.09, solid("a")],
        [
          "*",
          box(
            { at: [0.08, 0.13], size: [0.84, 0.76] },
            split("y", [
              [
                "*",
                text({
                  field: "title",
                  font: "barlow",
                  size: titleSize,
                  lines: 4,
                  leading: 1.06,
                  colour: "ink",
                }),
              ],
              [0.11, anchor("gap")],
              [
                site,
                text({
                  field: "site",
                  font: "barlow",
                  size: 0.9,
                  lines: 1,
                  valign: "bottom",
                  colour: "ink",
                }),
              ],
            ]),
          ),
        ],
      ]),
    );
  // the photo, when the post has one, in duotone from ink to the first accent that stands off it
  const photo = (at, size) => ({
    ...cutout(
      {
        shape: "tile",
        content: "photo",
        at,
        size,
        duotone: ["ink", ["a", "b", "c"]],
      },
      fill("photo"),
    ),
    when: param("photo", false),
  });
  return {
    userShapes,
    palette: {
      colours: {
        blue: "#2b4cff",
        pink: "#ff3d8b",
        lime: "#c6f432",
        tangerine: "#ff7a1a",
        violet: "#7a3cff",
        cyan: "#2fd3f0",
        night: "#14141f",
        white: "#ffffff",
        yellow: "#ffd23f",
        green: "#16c172",
        stone: "#d9dbe3",
      },
    },
    roles: {
      // three designs in eight have a base from the second list
      base: {
        from: [
          ["lime", "cyan", "night", "white", "yellow", "stone"],
          ["blue", "pink", "tangerine", "violet", "green"],
        ],
        rhythm: [0, 1, 0, 0, 1, 0, 1, 0],
      },
      a: { against: { base: 1.6 } },
      b: { against: { base: 1.6 } },
      c: { against: { base: 1.6 } },
      ink: "#14141f",
      paper: "#ffffff",
    },
    fonts: { barlow: "fonts/Barlow-Black.ttf" },
    slots: {
      primary: ["route", "volumes", "panels", "macro"],
      photo: ["blank"],
      mark: ["badge"],
    },
    patterns: {
      // a wall of bolt holes with one route set on it, every hold in the route's colour
      route: layers(
        ground("base"),
        bolts(pick(7, 9)),
        repeat(
          { lattice: "brick", across: pick(4, 5) },
          hold(range(0.5, 0.8), { when: chance(0.8) }),
        ),
      ),
      // faceted volumes bolted to the wall
      volumes: layers(
        ground("base"),
        repeat(
          { lattice: "tri", across: pick(1, 2) },
          shape("triangle", {
            at: [0.5, 0.5],
            stretch: true,
            colour: pick("base", "a", "b", "base"),
          }),
        ),
        bolts(8),
      ),
      // plywood boards, alternately coloured, under one grid of holes, with a few holds
      panels: layers(
        ground("base"),
        turn(
          0,
          row({ size: once(pick(0.25, 0.34)) }, ground(cycle(null, "b"))),
        ),
        bolts(once(pick(8, 12))),
        repeat(
          { lattice: "brick", across: 3 },
          hold(range(0.4, 0.6), { when: chance(0.35) }),
        ),
      ),
      // big holds close up, all on one route
      macro: layers(
        ground("base"),
        bolts(12),
        repeat(
          { lattice: "hex", across: pick(2, 3) },
          hold(range(0.6, 0.9), { when: chance(0.8) }),
        ),
      ),
      // the photo's slot: a plain ground, shown only when a post has no photo
      blank: ground("a"),
      // the mark: a grid of bolt holes
      badge: layers(
        ground("base"),
        repeat(
          { lattice: "square", across: 5 },
          shape("circle", { size: 0.12, colour: "c" }),
        ),
      ),
    },
    layouts: {
      card: over(
        fill("primary"),
        photo([0.775, 0.5], 0.76),
        box({ at: [0.05, 0.09], size: [0.5, 0.82] }, tag()),
      ),
      square: over(
        fill("primary"),
        photo([0.67, 0.31], 0.5),
        box({ at: [0.07, 0.5], size: [0.64, 0.43] }, tag()),
      ),
      story: over(
        fill("primary"),
        photo([0.5, 0.29], 0.76),
        box({ at: [0.08, 0.58], size: [0.84, 0.32] }, tag(0.26, 0.08)),
      ),
      banner: over(
        fill("primary"),
        photo([0.8, 0.5], 0.8),
        box({ at: [0.03, 0.1], size: [0.42, 0.8] }, tag(0.26, 0.12)),
      ),
      // the mark: the initial, white, on the wall's grid of holes
      mark: over(
        fill("mark"),
        box(
          { at: [0.2, 0.18], size: [0.6, 0.64] },
          text({
            field: "initial",
            font: "barlow",
            size: 1,
            lines: 1,
            align: "centre",
            valign: "middle",
            colour: "paper",
          }),
        ),
      ),
    },
    sizes: {
      card: [1200, 630],
      square: [1080, 1080],
      story: [1080, 1920],
      banner: [1500, 500],
      mark: [200, 200],
    },
  };
})();
out("socials", social);
// a concert hall's season: one design per concert, drawn as a poster, a programme handout, a ticket, a listing tile and a foyer
// screen. Each concert is printed in one ink on one tinted stock; the patterns are constructions from musical notation, on a
// stave unit of 7 px, and every region of pattern is a whole number of staves deep
const concerts = (() => {
  const FONTS = {
    light: { path: "fonts/HankenGrotesk.ttf", variation: { wght: 300 } },
    sans: { path: "fonts/HankenGrotesk.ttf", variation: { wght: 500 } },
    serif: { path: "fonts/Newsreader.ttf", variation: { wght: 400, opsz: 14 } },
    italic: {
      path: "fonts/Newsreader-Italic.ttf",
      variation: { wght: 400, opsz: 14 },
    },
  };
  // font size per px of cap height, for each font: text boxes are sized from their first line's cap height
  const em = Object.fromEntries(
    Object.entries(FONTS).map(([k, f]) => {
      const font = loadFont(readFileSync(new URL(f.path, import.meta.url)), {
        variation: f.variation,
      });
      return [k, font.unitsPerEm / font.capHeight];
    }),
  );
  const LONG = 3200; // a row cell wider than any surface, so its lines run edge to edge
  const U = 7,
    STAFF = 9 * U; // the stave's line spacing; a stave and its space, 9U deep
  const round = (v) => Math.round(v * 1000) / 1000;
  // a line across a row h px deep (y in units of h from its centre), and down a column w px wide; widths in px
  const hl = (h, y, px) =>
    line(
      [
        [-LONG / 2 / h, y],
        [LONG / 2 / h, y],
      ],
      { colour: "base", width: px / h },
    );
  // px is a number or a cycle of numbers: each is scaled from px to units of w
  const vl = (w, x, px) =>
    line(
      [
        [x, -LONG / 2 / w],
        [x, LONG / 2 / w],
      ],
      {
        colour: "base",
        width:
          typeof px === "number"
            ? px / w
            : { ...px, values: px.values.map((v) => round(v / w)) },
      },
    );
  // a stave: five hairlines U apart, centred in a cell STAFF deep, so a region STAFF deep holds exactly one
  const staves = repeat(
    { lattice: "rect", cell: LONG, aspect: STAFF / LONG },
    layers(
      ...[-2, -1, 0, 1, 2].map((k) =>
        line(
          [
            [-LONG / 2 / STAFF, (k * U) / STAFF],
            [LONG / 2 / STAFF, (k * U) / STAFF],
          ],
          { colour: "base", width: 1 / STAFF },
        ),
      ),
    ),
  );
  // a string's n-th standing wave: one sine envelope (sign ±1) over a cell W wide and H deep, in units of H
  const W_MODE = 36 * U,
    H_MODE = 4.5 * U,
    NMODES = 7;
  const mode = (n, sign) =>
    Array.from({ length: 97 }, (_, k) => [
      round(-W_MODE / H_MODE / 2 + ((k / 96) * W_MODE) / H_MODE),
      round(sign * 0.3 * Math.sin((n * Math.PI * k) / 96)),
    ]);
  // a slur over most of a cell 6 wide and 1 deep
  const slur = Array.from({ length: 49 }, (_, k) => [
    round(-2.82 + (k / 48) * 5.64),
    round(0.14 - 0.3 * Math.sin((Math.PI * k) / 48)),
  ]);

  // a box in px of a fw × fh surface, and a text region whose top is the cap top of its first line
  const P = (fw, fh) => (x, y, w, h, child) =>
    box({ at: [x / fw, y / fh], size: [w / fw, h / fh] }, child);
  const T =
    (fw, fh) =>
    (field, x, y, w, cap, opts = {}) => {
      const f = opts.font ?? "sans",
        lines = opts.lines ?? 1,
        leading = opts.leading ?? 1.25;
      const h = cap + (lines - 1) * cap * em[f] * leading + cap * 0.45;
      return box(
        { at: [x / fw, y / fh], size: [w / fw, h / fh] },
        text({
          field,
          colour: "base",
          ...opts,
          font: f,
          size: round(cap / h),
          lines,
          leading,
        }),
      );
    };
  // the photo, in the design's window shape, in duotone from the concert's ink to its stock
  const photo = (at, size) =>
    cutout(
      {
        windowSlot: "window",
        content: "photo",
        at,
        size,
        duotone: ["base", "a"],
      },
      fill("photo"),
    );
  const SIZES = {
    poster: [600, 850],
    handout: [420, 690],
    ticket: [640, 224],
    tile: [480, 480],
    screen: [1280, 720],
  };
  const layouts = {};
  {
    // the poster: hall and series, a band of pattern seven staves deep with the photo in it, the performer, composers and date
    const [W, H] = SIZES.poster,
      t = T(W, H),
      p = P(W, H);
    layouts.poster = over(
      solid("a"),
      p(
        0,
        100,
        W,
        7 * STAFF,
        over(fill("primary"), photo([pick(0.38, 0.5, 0.62), 0.5], 0.86)),
      ),
      t("hall", 40, 40, 300, 11),
      t("series", 300, 40, 260, 11, { align: "right" }),
      t("performer", 40, 612, 520, 46, { font: "light", lines: 2, leading: 1 }),
      t("composers", 40, 760, 520, 15, { font: "italic" }),
      t("date", 40, 796, 520, 12),
    );
  }
  {
    // the handout: the works on one sheet, composer over title, on a fixed rhythm; a band of pattern four staves deep at the foot
    const [W, H] = SIZES.handout,
      t = T(W, H),
      p = P(W, H),
      M = 32,
      CW = W - 2 * M,
      PITCH = 64,
      Y1 = 172;
    // a programme of three works leaves the fourth empty
    const work = (k, y) => {
      const fourth = k === 4 ? { optional: true } : {};
      return [
        t(`w${k}c`, M, y, CW, 9, fourth),
        t(`w${k}t`, M, y + 18, CW, 13, { font: "serif", ...fourth }),
      ];
    };
    layouts.handout = over(
      solid("a"),
      p(0, H - 4 * STAFF, W, 4 * STAFF, fill("primary", { strip: false })),
      t("hall", M, 32, 200, 8.5),
      t("series", W - M - 160, 32, 160, 8.5, { align: "right" }),
      t("dateOnly", M, 50, CW, 8.5),
      // a duo's names over two lines; a single name on the lower one, the upper left empty
      t("name1", M, 86, CW, 22, { font: "light", optional: true }),
      t("name2", M, 114, CW, 22, { font: "light" }),
      ...[1, 2, 3, 4].flatMap((k) => work(k, Y1 + (k - 1) * PITCH)),
    );
  }
  {
    // the ticket: a stave of pattern along the top, the seat, and a stub torn off at the door
    const [W, H] = SIZES.ticket,
      t = T(W, H),
      p = P(W, H),
      STUB = 500;
    layouts.ticket = over(
      solid("a"),
      p(0, 0, STUB, STAFF, fill("primary", { strip: false })),
      p(STUB - 6, 0, 12, H, fill("perf", { strip: false })),
      t("hall", 28, 84, 240, 8.5),
      t("series", 260, 84, 212, 8.5, { align: "right" }),
      t("performer", 28, 106, 444, 21, { font: "light" }),
      t("date", 28, 144, 444, 10.5),
      ...["area", "row", "seat", "price"].flatMap((f, i) => [
        t(`${f}Label`, 28 + i * 96, 174, 90, 8.5, { font: "italic" }),
        t(f, 28 + i * 96, 192, 90, 10.5),
      ]),
      t("dateShort", STUB + 22, 26, 110, 9),
      t("time", STUB + 22, 44, 110, 9),
      t("rowLabel", STUB + 22, 120, 50, 8.5, { font: "italic" }),
      t("row", STUB + 22, 138, 50, 26, { font: "light" }),
      t("seatLabel", STUB + 72, 120, 50, 8.5, { font: "italic" }),
      t("seat", STUB + 72, 138, 50, 26, { font: "light" }),
      t("area", STUB + 22, 192, 110, 9),
    );
  }
  {
    // the listing tile: the date large, the performer and composers; the pattern and photo on the right
    const [W, H] = SIZES.tile,
      t = T(W, H),
      p = P(W, H);
    layouts.tile = over(
      solid("a"),
      p(240, 0, 240, 480, over(fill("primary"), photo([0.5, 0.42], 0.84))),
      t("day", 28, 30, 190, 11),
      t("dayNum", 28, 56, 190, 64, { font: "light" }),
      t("month", 28, 140, 190, 16, { font: "light" }),
      t("performer", 28, 330, 196, 18, {
        font: "light",
        lines: 3,
        leading: 1.08,
      }),
      t("composers", 28, 420, 196, 10, { font: "italic", lines: 3 }),
    );
  }
  {
    // the foyer screen on the night: the performer and the evening's timings, with the pattern and photo on the right half
    const [W, H] = SIZES.screen,
      t = T(W, H),
      p = P(W, H);
    layouts.screen = over(
      solid("a"),
      p(640, 0, 640, 720, over(fill("primary"), photo([0.5, 0.5], 0.76))),
      t("tonight", 64, 64, 400, 15),
      t("hall", 300, 64, 276, 15, { align: "right" }),
      t("duo1", 64, 140, 512, 54, { font: "light" }),
      // a duo's second name; a single name leaves it empty
      t("duo2", 64, 216, 512, 54, { font: "light", optional: true }),
      ...[0, 1, 2, 3].flatMap((i) => [
        t(`at${i}`, 64, 400 + i * 58, 120, 17),
        t(`part${i}`, 196, 400 + i * 58, 380, 17, { font: "serif" }),
      ]),
    );
  }
  return {
    palette: {
      colours: {
        // inks
        oxblood: "#6a2422",
        prussian: "#1f3a5c",
        bottle: "#1f4535",
        umber: "#4d3628",
        aubergine: "#46284a",
        slate: "#2f3d48",
        teal: "#134b52",
        // stocks
        bone: "#ebe3d2",
        mint: "#d5e5da",
        shell: "#f0dcd2",
        straw: "#ece0bb",
        lichen: "#dce2cc",
        heather: "#e3dbe4",
        sky: "#d8e3ea",
      },
    },
    roles: {
      // every base is an ink, and the accent has a contrast of 6 with it: so the accent is always a stock
      base: {
        from: [
          "oxblood",
          "prussian",
          "bottle",
          "umber",
          "aubergine",
          "slate",
          "teal",
        ],
      },
      a: { against: { base: 6 } },
      ink: "#1d1c1a",
      paper: "#faf8f3",
    },
    fonts: FONTS,
    userShapes: {
      tall: [
        ["M", -0.35, -0.5],
        ["L", 0.35, -0.5],
        ["L", 0.35, 0.5],
        ["L", -0.35, 0.5],
        ["Z"],
      ],
    },
    windows: ["circle", "square", "tall"],
    slots: {
      primary: ["stave", "melody", "phrases", "metre", "modes"],
      perf: ["perf"],
      photo: ["plate"],
    },
    patterns: {
      // manuscript paper: staves of five hairlines
      stave: layers(ground("a"), staves),
      // stemless notes on the staves, a broken chord rising and falling, some beats left as rests. The notes sit on a lattice of
      // beats 3U wide and STAFF deep, centred like the staves, so each note falls on a line or a space
      melody: layers(
        ground("a"),
        staves,
        repeat(
          { lattice: "rect", cell: 3 * U, aspect: 3 },
          shape("circle", {
            colour: "base",
            size: 0.38,
            when: chance(0.8),
            at: [
              0.5,
              cycle(
                ...[8, 6, 5, 3, 1, 3, 4, 6].map((q) =>
                  round((2.5 * U + (q * U) / 2) / STAFF),
                ),
              ),
            ],
          }),
        ),
      ),
      // phrase marks: long shallow slurs, the rows offset by half a phrase
      phrases: layers(
        ground("a"),
        repeat(
          { lattice: "brick", cell: 18 * U, aspect: 1 / 6 },
          line(slur, {
            colour: "base",
            width: round(1.1 / (3 * U)),
            when: chance(0.8),
          }),
        ),
      ),
      // bar lines in an additive metre, 3 + 3 + 2: a heavier line on each downbeat
      metre: layers(
        ground("a"),
        repeat(
          { lattice: "rect", cell: U, aspect: LONG / U },
          vl(U, 0, cycle(2.6, 0.8, 0.8, 2.6, 0.8, 0.8, 2.6, 0.8)),
        ),
      ),
      // a string's modes: the first seven standing waves, one per row, with the string at rest through each
      modes: layers(
        ground("a"),
        repeat(
          { lattice: "rect", cell: W_MODE, aspect: H_MODE / W_MODE },
          layers(
            hl(H_MODE, 0, 0.6),
            ...Array.from({ length: NMODES }, (_, i) =>
              [1, -1].map((s) =>
                line(mode(i + 1, s), {
                  colour: "base",
                  width: round(1.1 / H_MODE),
                  when: cycleBy(
                    "row",
                    ...Array.from({ length: NMODES }, (_, k) => k === i),
                  ),
                }),
              ),
            ).flat(),
          ),
        ),
      ),
      // the ticket's perforation
      perf: layers(
        ground("a"),
        line(
          [
            [0, -60],
            [0, 60],
          ],
          { colour: "base", width: 0.1, dash: [0.22, 0.22] },
        ),
      ),
      // the photo's role when a draw has no photo: the concert's ink
      plate: ground("base"),
    },
    layouts,
    sizes: SIZES,
  };
})();
out("concerts", concerts);
console.log("written");
