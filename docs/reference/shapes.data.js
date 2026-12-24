import { lib, svgOf } from "../.vitepress/render.js";
import { pathData, mul, translate, scale } from "../../src/geometry.js";

// the built-in shapes, lens (which the shippo pattern adds, and any look can use), and some parametric ones
const NAMES = [
  ...Object.keys(lib.SHAPES),
  "lens",
  "star(5,2)",
  "star(8,3)",
  "star(12,5)",
  "polygon(5)",
  "polygon(8)",
];

// the page's examples of a shape of your own, drawn in their unit box with the box's grid
export const KITE = [
  ["M", 0, -0.5],
  ["L", 0.35, 0],
  ["L", 0, 0.5],
  ["L", -0.35, 0],
  ["Z"],
];
const LEAF = [
  ["M", 0, -0.5],
  ["C", 0.45, -0.2, 0.35, 0.25, 0, 0.5],
  ["C", -0.35, 0.25, -0.45, -0.2, 0, -0.5],
  ["Z"],
];
function inBox(cmds) {
  const S = 240,
    m = mul(translate(S / 2, S / 2), scale(S * 0.8)),
    INK = "#3c3a36",
    GRID = "#d9d4c7";
  let g = "";
  for (let k = 1; k < 10; k++) {
    const x = S * 0.1 + k * S * 0.08;
    g += `<path d="M${x} ${S * 0.1}V${S * 0.9}M${S * 0.1} ${x}H${S * 0.9}" stroke="${GRID}" stroke-width=".6"/>`;
  }
  g += `<rect x="${S * 0.1}" y="${S * 0.1}" width="${S * 0.8}" height="${S * 0.8}" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="3 3"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" role="img">${g}<path d="${pathData(cmds, m)}" fill="${INK}"/></svg>`;
}

// the built shapes on the page, drawn by geometry: a cutout of each, and those that vary for several designs
const { range, once, pick, cutout, createGenerator } = lib;
const HEART = [
  ["M", 0, 0.425],
  ["L", -0.4, -0.005],
  ["A", 0.25, 1, 1, 0, -0.294],
  ["A", 0.25, 1, 1, 0.4, -0.005],
  ["Z"],
];
const leaf = () => once(range(0.38, 0.44), "leaf");
// a petal from the box's centre to its top edge, and blooms of 4 to 6 of them
const OUTLINE = [
  [0.05, 0],
  [0.068, -0.08],
  [0.108, -0.16],
  [0.141, -0.23],
  [0.155, -0.3],
  [0.145, -0.37],
  [0.124, -0.42],
  [0.093, -0.46],
  [0.059, -0.485],
  [0.027, -0.497],
  [0, -0.5],
  [-0.027, -0.497],
  [-0.059, -0.485],
  [-0.093, -0.46],
  [-0.124, -0.42],
  [-0.145, -0.37],
  [-0.155, -0.3],
  [-0.141, -0.23],
  [-0.108, -0.16],
  [-0.068, -0.08],
  [-0.05, 0],
];
const bloom = (n) => ({
  parts: Array.from({ length: n }, (_, i) => ({
    shape: "petal",
    size: [5 / n, range(0.75, 1)],
    rotate: range(((i - 0.1) * 360) / n, ((i + 0.1) * 360) / n),
  })),
});
const BUILT = {
  heart: HEART,
  spade: {
    parts: [
      { shape: "heart", at: [0.5, 0.42], size: 0.84, mirror: "y" },
      { shape: "triangle", at: [0.5, 0.82], size: [0.3, 0.36] },
    ],
  },
  club: {
    parts: [
      { shape: "circle", at: [0.5, range(0.26, 0.3)], size: leaf() },
      { shape: "circle", at: [range(0.27, 0.31), 0.55], size: leaf() },
      { shape: "circle", at: [range(0.69, 0.73), 0.55], size: leaf() },
      { shape: "circle", at: [0.5, 0.48], size: 0.3 },
      { shape: "triangle", at: [0.5, 0.72], size: [0.22, 0.56] },
    ],
  },
  "open-heart": {
    parts: [
      { shape: "heart" },
      { shape: "circle", at: [0.5, 0.45], size: 0.2, cut: true },
    ],
  },
  petal: [
    ["M", ...OUTLINE[0]],
    ...OUTLINE.slice(1).map((p) => ["L", ...p]),
    ["Z"],
  ],
  "bloom-4": bloom(4),
  "bloom-5": bloom(5),
  "bloom-6": bloom(6),
  bloom: { parts: [{ shape: pick("bloom-4", "bloom-5", "bloom-6") }] },
};
function built() {
  const S = 120,
    names = ["spade", "open-heart", "club", "bloom"];
  const gen = createGenerator({
    userShapes: BUILT,
    layouts: Object.fromEntries(
      names.map((n) => [n, cutout({ shape: n, size: 0.8 })]),
    ),
    sizes: Object.fromEntries(names.map((n) => [n, [S, S]])),
  });
  const items = gen.compose(
    ["a", "b", "c", "d", "e"].map((id) => ({ id })),
  ).collection;
  const svg = (item, name) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" role="img"><path d="${gen.geometry(item, name).regions[0].outline}" fill="#3c3a36"/></svg>`;
  const designs = (name, n) =>
    items.slice(0, n).map((item, i) => ({
      name: `${name}, design ${i + 1}`,
      svg: svg(item, name),
    }));
  return {
    built: [
      { name: "spade", svg: svg(items[0], "spade") },
      { name: "open-heart", svg: svg(items[0], "open-heart") },
      ...designs("club", 3),
    ],
    blooms: designs("bloom", 5),
  };
}

export default {
  load() {
    return {
      shapes: NAMES.map((name) => ({
        name,
        svg: svgOf(
          lib.layers(
            lib.ground("b"),
            lib.shape(name, { size: 0.8, colour: "base" }),
          ),
          100,
          100,
        ),
      })),
      kite: inBox(KITE),
      leaf: inBox(LEAF),
      ...built(),
    };
  },
};
