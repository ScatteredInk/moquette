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

// the page's example of a shape of your own, drawn in its unit box with the box's grid
export const KITE = [
  ["M", 0, -0.5],
  ["L", 0.35, 0],
  ["L", 0, 0.5],
  ["L", -0.35, 0],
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
    };
  },
};
