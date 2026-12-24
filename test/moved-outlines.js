// Shared by the tests and scripts/browser-snapshot.mjs: outlines, ways to move them and the paths written, with a digest
// of each. The moves use only + − × ÷ and Math.sqrt, abs, min, max and round, so every engine moves a point alike.
import { movePath, writePath } from "../src/moved-path.js";

/** the digest of the paths each move gives */
export const CHECKSUMS = {
  still: "0d892f1e",
  comb: "cf9e5bb6",
  "fine comb": "5860dafa",
  drop: "04a82f05",
  swell: "82efa5de",
  fold: "43f346ce",
  tear: "8a13bbf0",
};

export const OPTIONS = { tolerance: 0.15, step: 3 };

/** takes each point along x or y by falling amounts from a row of lines `apart` from each other */
const comb =
  (axis, apart, by, sharp) =>
  ([x, y]) => {
    const across = (axis === "y" ? x : y) / apart;
    const near = Math.round(across);
    let sum = 0;
    for (let k = near - 6; k <= near + 6; k++) {
      const g = sharp / (Math.abs(across - k) * apart + sharp);
      sum += by * g * g;
    }
    return axis === "y" ? [x, y + sum] : [x + sum, y];
  };
/** pushes everything out from a centre to make room for a disc: a line through the centre jumps across it */
const drop =
  (cx, cy, r) =>
  ([x, y]) => {
    const dx = x - cx;
    const dy = y - cy;
    const square = dx * dx + dy * dy;
    if (square === 0) return [x + r, y];
    const k = Math.sqrt(1 + (r * r) / square);
    return [cx + dx * k, cy + dy * k];
  };
/** swells the middle of a disc */
const swell =
  (cx, cy, r, strength) =>
  ([x, y]) => {
    const dx = x - cx;
    const dy = y - cy;
    const far = (dx * dx + dy * dy) / (r * r);
    if (far >= 1) return [x, y];
    const k = 1 + strength * (1 - far) * (1 - far);
    return [cx + dx * k, cy + dy * k];
  };

export const MOVES = {
  still: ([x, y]) => [x, y],
  comb: comb("y", 60, 34, 14),
  "fine comb": comb("x", 22, 12, 6),
  drop: drop(86, 100, 58),
  swell: swell(120, 120, 110, 0.8),
  // folds the page back on itself
  fold: ([x, y]) => [120 - Math.abs(x - 120), y + x / 8],
  // two halves slid apart: whatever crosses the middle jumps
  tear: ([x, y]) => [x, x < 118.3 ? y : y + 25],
};

export const OUTLINES = {
  // ends just past a point of the comb
  "past a point": [
    ["M", 170, 150],
    ["C", 160, 60, 125, 60, 119.9, 170],
  ],
  // folds back almost along itself
  hairpin: [
    ["M", 41, 217],
    ["L", 201, 220],
  ],

  square: [
    ["M", 60, 60],
    ["L", 180, 60],
    ["L", 180, 180],
    ["L", 60, 180],
    ["Z"],
  ],
  circle: [
    ["M", 40, 120],
    ["A", 80, 0, 1, 200, 120],
    ["A", 80, 0, 1, 40, 120],
    ["Z"],
  ],
  // most of a circle, a quarter of one the other way round, and a radius too short to reach
  arcs: [
    ["M", 60, 100],
    ["A", 50, 1, 1, 100, 60],
    ["A", 60, 0, 0, 160, 120],
    ["A", 10, 0, 1, 60, 100],
    ["Z"],
  ],
  curves: [
    ["M", 20, 200],
    ["C", 60, 20, 180, 20, 220, 200],
    ["Q", 120, 120, 20, 200],
    ["Z"],
  ],
  "two lines": [
    ["M", 10, 30],
    ["L", 230, 45],
    ["M", 20, 230],
    ["L", 120, 90],
    ["L", 220, 230],
  ],
  // through the centre of the drop
  "through the centre": [
    ["M", 0, 100],
    ["L", 240, 100],
  ],
};

const VIEW = [70, 70, 170, 170];

/** every outline moved each way and written, whole and as it shows in a view */
export const paths = () =>
  Object.fromEntries(
    Object.entries(MOVES).map(([name, move]) => [
      name,
      Object.values(OUTLINES).flatMap((commands) =>
        movePath(commands, move, OPTIONS).flatMap((line) => [
          writePath(line, { places: 1 }),
          writePath(line, { places: 1, view: VIEW }),
        ]),
      ),
    ]),
  );

/** the paths each move gives, as one number a move, worked out alike in Node and in a browser (FNV-1a) */
export const checksums = () =>
  Object.fromEntries(
    Object.entries(paths()).map(([name, written]) => {
      let h = 2166136261;
      for (const c of written.join("\n"))
        h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
      return [name, h.toString(16).padStart(8, "0")];
    }),
  );
