// Shared by the tests and scripts/browser-snapshot.mjs: every built-in pattern's shapes, the paths they can share and a
// digest of each, worked out alike in Node and in a browser.
import {
  isOpen,
  PATTERN_SHAPES,
  PATTERNS,
  patternNamed,
} from "../src/catalogue.js";
import { edgesOf } from "../src/outline.js";
import { fit, paint, region } from "../src/patterns.js";
import { mayShare, oneWayRound, sharedPaths } from "../src/shared-paths.js";

const SIZE = 240;
const COLOURS = {
  base: "#22356b",
  a: "#e9a23b",
  b: "#f3ecdc",
  c: "#d9452b",
  contrast: "#7fa7c9",
  ink: "#14161b",
};
export const NAMES = Object.keys(PATTERNS).map((name) =>
  isOpen(name) ? `${name}(triangle)` : name,
);

/** path data in capitals, as moquette writes it, as commands */
function commandsIn(data) {
  const out = [];
  for (const [, letter, rest] of data.matchAll(/([MLACQZ])([^MLACQZ]*)/g)) {
    const n = (rest.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
    out.push(
      letter === "A"
        ? ["A", n[0], n[3], n[4], n[5], n[6]]
        : /** @type {any[]} */ ([letter, ...n]),
    );
  }
  return out;
}
export const dataOf = (commands) =>
  commands
    .map(([letter, ...n]) =>
      letter === "A"
        ? `A${n[0]} ${n[0]} 0 ${n[1]} ${n[2]} ${n[3]} ${n[4]}`
        : letter + n.join(" "),
    )
    .join("");

/** the box a shape is painted in: an edge's ends hold it, as arcs come in quarters, and a corner reaches twice the width */
export function boxOf(commands, width) {
  const xs = [];
  const ys = [];
  for (const { a, b } of edgesOf(commands)) {
    xs.push(a[0], b[0]);
    ys.push(a[1], b[1]);
  }
  return [
    Math.min(...xs) - 2 * width,
    Math.min(...ys) - 2 * width,
    Math.max(...xs) + 2 * width,
    Math.max(...ys) + 2 * width,
  ];
}

/**
 * a pattern as a list of paths in the order they are painted, each with its commands, style and box; null if it
 * holds more than paths
 */
export function shapesOf(name) {
  const svg = paint(
    fit(patternNamed(name), SIZE, SIZE),
    region(0, 0, SIZE, SIZE),
    {
      colours: COLOURS,
      seed: name,
      id: "p",
      patterns: PATTERNS,
      shapes: PATTERN_SHAPES,
      reuse: false,
    },
  );
  const inside =
    /^<clipPath [^>]*><path [^>]*\/><\/clipPath><g clip-path="[^"]*">(.*)<\/g>$/.exec(
      svg,
    );
  if (!inside || /<(?!path)/.test(inside[1])) return null;
  return [...inside[1].matchAll(/<path d="([^"]*)"([^>]*)\/>/g)].map(
    ([, data, style]) => {
      const commands = commandsIn(data);
      const attributes = Object.fromEntries(
        [...style.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]),
      );
      return {
        commands,
        style,
        attributes,
        box: boxOf(commands, Number(attributes["stroke-width"] ?? 0)),
      };
    },
  );
}

/** shapes written in the paths they can share, each with its commands and style */
export function shared(shapes) {
  const ways = shapes.map(({ commands, attributes }) =>
    !mayShare(attributes)
      ? null
      : attributes.fill === "none"
        ? commands
        : oneWayRound(commands),
  );
  return sharedPaths(
    shapes.map(({ style, box }, i) => ({ style: ways[i] ? style : null, box })),
  ).map((places) => ({
    commands: places.flatMap((i) => ways[i] ?? shapes[i].commands),
    style: shapes[places[0]].style,
    places,
  }));
}

export const written = (paths) =>
  paths
    .map(({ commands, style }) => `<path d="${dataOf(commands)}"${style}/>`)
    .join("");

/** the digests of the paths each pattern's shapes are written in */
export const CHECKSUMS = {
  bands: "df39de70",
  disc: "69dbe753",
  target: "7bab47d1",
  zigzag: "0e7c29c2",
  checker: "76152473",
  sunrise: "1ef1466a",
  stripes: "71ecb1bd",
  quarters: "5f3ac36e",
  dots: "89b85ebe",
  split: "1cee8e98",
  burst: "71401ebb",
  truchet: "4d76abb1",
  herringbone: "85cd7ab8",
  scales: "1faed292",
  progression: "0d1f5100",
  "tiles(triangle)": "aebc27da",
  "scatter(triangle)": "1a99d29e",
  "brick(triangle)": "25560e3d",
  "steps(triangle)": "12b9f3c0",
  "mirrored(triangle)": "be8f0b61",
  "nested(triangle)": "b0780b01",
  "ring(triangle)": "8d1272ea",
  "star-and-cross": "bd47bc8f",
  "hankin-8": "c7caaef6",
  "hankin-6": "bddcb6f1",
  "rosette-12": "5e439af0",
  seigaiha: "9bdc1445",
  asanoha: "5a4d627d",
  shippo: "ea5a0e50",
  mondrian: "673aa2bd",
  carpet: "36edd502",
};

/** the paths each pattern's shapes are written in, as one number a pattern (FNV-1a) */
export const checksums = () => {
  const out = {};
  for (const name of NAMES) {
    const shapes = shapesOf(name);
    if (!shapes) continue;
    let h = 2166136261;
    for (const c of written(shared(shapes)))
      h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    out[name] = h.toString(16).padStart(8, "0");
  }
  return out;
};
