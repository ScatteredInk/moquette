// Geometry: affine matrices, shapes in the unit box, and a path writer that rounds every coordinate.
// Rounding to 2 dp keeps floating-point differences between JavaScript engines out of the SVG.

import { own, deepFreeze } from "./util.js";

/** round to 2 dp, never "-0" */
export const round = (n) => {
  const r = Math.round(n * 100) / 100;
  return r === 0 ? 0 : r;
};

/* ── matrices, in SVG order [a b c d e f]: x' = a x + c y + e, y' = b x + d y + f ── */
export const IDENTITY = [1, 0, 0, 1, 0, 0];
export const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
export const translate = (x, y) => [1, 0, 0, 1, x, y];
export const scale = (x, y = x) => [x, 0, 0, y, 0, 0];
export const shear = (t) => [1, 0, t, 1, 0, 0];
// right angles come from a table, so the commonest rotations are exact in every engine
const RIGHT = { 0: [1, 0], 90: [0, 1], 180: [-1, 0], 270: [0, -1] };
export const rotate = (deg) => {
  const d = ((deg % 360) + 360) % 360;
  const [c, s] = RIGHT[d] || [
    Math.cos((d * Math.PI) / 180),
    Math.sin((d * Math.PI) / 180),
  ];
  return [c, s, -s, c, 0, 0];
};
export const apply = (m, x, y) => [
  m[0] * x + m[2] * y + m[4],
  m[1] * x + m[3] * y + m[5],
];
const det = (m) => m[0] * m[3] - m[1] * m[2];
/** how much a matrix scales lengths (exact for similarities) */
export const scaleOf = (m) => Math.sqrt(Math.abs(det(m)));

/* ── shapes: closed paths of lines and circular arcs in the unit box [-.5, .5]² ──
   commands: ['M', x, y], ['L', x, y], ['A', r, large, sweep, x, y], ['Z'] */
export const polygonPath = (...pts) => [
  ["M", ...pts[0]],
  ...pts.slice(1).map((p) => ["L", ...p]),
  ["Z"],
];
const ring = (n, r, a0) =>
  Array.from({ length: n }, (_, i) => [
    r * Math.cos(a0 + (2 * Math.PI * i) / n),
    r * Math.sin(a0 + (2 * Math.PI * i) / n),
  ]);

/**
 * The built-in shapes, by name, as path commands in the unit box. Read-only.
 * @type {Readonly<Record<string, import('./types.js').ShapeCommands>>}
 */
export const SHAPES = deepFreeze({
  square: polygonPath([-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]),
  circle: [
    ["M", -0.5, 0],
    ["A", 0.5, 0, 1, 0.5, 0],
    ["A", 0.5, 0, 1, -0.5, 0],
    ["Z"],
  ],
  triangle: polygonPath([-0.5, 0.5], [0, -0.5], [0.5, 0.5]),
  half: polygonPath([-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5]), // half-square triangle
  quarter: [
    ["M", -0.5, -0.5],
    ["L", 0.5, -0.5],
    ["A", 1, 0, 1, -0.5, 0.5],
    ["Z"],
  ], // quarter circle centred on the top-left corner
  semi: [["M", -0.5, 0.5], ["A", 0.5, 0, 1, 0.5, 0.5], ["Z"]], // semicircle on the bottom edge
  diamond: polygonPath([0, -0.5], [0.5, 0], [0, 0.5], [-0.5, 0]),
  chevron: polygonPath(
    [-0.5, -0.5],
    [0, 0],
    [0.5, -0.5],
    [0.5, 0],
    [0, 0.5],
    [-0.5, 0],
  ),
  bar: polygonPath([-0.5, -0.15], [0.5, -0.15], [0.5, 0.15], [-0.5, 0.15]),
  // a band from corner to corner, its ends cut flush with the cell's edges, so bands in neighbouring cells join without gaps
  band: polygonPath(
    [-0.5, -0.5],
    [-0.2, -0.5],
    [0.5, 0.2],
    [0.5, 0.5],
    [0.2, 0.5],
    [-0.5, -0.2],
  ),
  // Truchet tile: quarter rings in opposite corners, each meeting the cell edges at their midpoints
  arc: [
    ["M", 0.15, -0.5],
    ["A", 0.65, 0, 1, -0.5, 0.15],
    ["L", -0.5, -0.15],
    ["A", 0.35, 0, 0, -0.15, -0.5],
    ["Z"],
    ["M", -0.15, 0.5],
    ["A", 0.65, 0, 1, 0.5, -0.15],
    ["L", 0.5, 0.15],
    ["A", 0.35, 0, 0, 0.15, 0.5],
    ["Z"],
  ],
  hexagon: polygonPath(...ring(6, 0.5, Math.PI / 6)),
  arch: [
    ["M", -0.45, 0.5],
    ["L", -0.45, 0],
    ["A", 0.45, 0, 1, 0.45, 0],
    ["L", 0.45, 0.5],
    ["Z"],
  ],
});

// the most points a star or sides a polygon may have, as for a pattern's symmetry
const MAX_SIDES = 360;
/**
 * The outline of the star polygon {n/k}: tips on a circle of diameter 1, the first pointing up.
 * @param {number} n  points, a whole number from 5 to 360
 * @param {number} k  how many points each edge skips, a whole number from 2 to below n/2
 * @returns {import('./types.js').ShapeCommands}
 * @throws {Error} if {n/k} is not a star polygon, or n is above 360
 */
export function star(n, k) {
  if (
    !(
      Number.isInteger(n) &&
      Number.isInteger(k) &&
      n >= 5 &&
      k >= 2 &&
      k < n / 2
    )
  )
    throw new Error(
      `star(${n},${k}) is not a star polygon: needs whole numbers n ≥ 5 and 2 ≤ k < n/2`,
    );
  if (n > MAX_SIDES)
    throw new Error(`star(${n},${k}) has more than ${MAX_SIDES} points`);
  const R = 0.5,
    r = (R * Math.cos((Math.PI * k) / n)) / Math.cos((Math.PI * (k - 1)) / n);
  return polygonPath(
    ...Array.from({ length: 2 * n }, (_, i) => {
      const a = (Math.PI * i) / n - Math.PI / 2,
        rr = i % 2 ? r : R;
      return [rr * Math.cos(a), rr * Math.sin(a)];
    }),
  );
}
/**
 * A regular n-gon inscribed in the circle of diameter 1, a vertex at the top.
 * @param {number} n  sides, a whole number from 3 to 360
 * @returns {import('./types.js').ShapeCommands}
 * @throws {Error} if n is not a whole number from 3 to 360
 */
export function polygon(n) {
  if (!(Number.isInteger(n) && n >= 3))
    throw new Error(`polygon(${n}) needs a whole number of sides, at least 3`);
  if (n > MAX_SIDES)
    throw new Error(`polygon(${n}) has more than ${MAX_SIDES} sides`);
  return polygonPath(...ring(n, 0.5, -Math.PI / 2));
}

/** check a user shape: a list of M/L/A/Z commands with finite numbers */
export function checkShape(name, cmds) {
  const ok =
    Array.isArray(cmds) &&
    cmds.length > 1 &&
    cmds[0][0] === "M" &&
    cmds.every(
      (c) =>
        Array.isArray(c) &&
        ((c[0] === "Z" && c.length === 1) ||
          ((c[0] === "M" || c[0] === "L") &&
            c.length === 3 &&
            c.slice(1).every(Number.isFinite)) ||
          (c[0] === "A" &&
            c.length === 6 &&
            c.slice(1).every(Number.isFinite) &&
            c[1] > 0 &&
            (c[2] === 0 || c[2] === 1) &&
            (c[3] === 0 || c[3] === 1))),
    );
  if (!ok)
    throw new Error(
      `shape "${name}" must be a list of ['M',x,y], ['L',x,y], ['A',r,large,sweep,x,y] and ['Z'] commands, starting with M`,
    );
  return cmds;
}

/** look a shape up by name: built-in, parametric (star(n,k), polygon(n)) or one of the user's */
export function shapeCommands(kind, user = {}) {
  const m = /^(star|polygon)\((.*)\)$/.exec(kind);
  if (m) {
    const n = m[2].split(",").map((x) => x.trim());
    if (m[1] === "star" && (n.length !== 2 || !n.every((x) => /^\d+$/.test(x))))
      throw new Error(
        `"${kind}" is not a shape: a star is star(n,k), two whole numbers, e.g. star(8,3)`,
      );
    if (m[1] === "polygon" && (n.length !== 1 || !/^\d+$/.test(n[0])))
      throw new Error(
        `"${kind}" is not a shape: a polygon is polygon(n), one whole number, e.g. polygon(6)`,
      );
    return m[1] === "star" ? star(+n[0], +n[1]) : polygon(+n[0]);
  }
  const c = own(SHAPES, kind) || own(user, kind);
  if (!c) throw new Error(`"${kind}" is not a shape`);
  return c;
}
const isCurved = (cmds) => cmds.some((c) => c[0] === "A");
/**
 * shapes that keep their proportions when a pattern stretches them: anything curved or with rotational symmetry; a built
 * shape's outline says for itself (`rigid`), from every shape its parts can name
 */
export const isRigid = (kind, cmds) =>
  cmds.rigid ??
  (isCurved(cmds) || /^(star|polygon)\(/.test(kind) || kind === "hexagon");

/** the extent of shape commands' points, in the unit box's coordinates (arcs counted by their end points) */
export const extent = (cmds) => {
  let x0 = 0,
    y0 = 0,
    x1 = 0,
    y1 = 0;
  for (const c of cmds) {
    const pts =
      c[0] === "A"
        ? [[c[4], c[5]]]
        : c[0] === "Z"
          ? []
          : c.slice(1).reduce((a, n, i, all) => {
              if (i % 2 === 0) a.push([n, all[i + 1]]);
              return a;
            }, []);
    for (const [x, y] of pts) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  return [x0, y0, x1, y1];
};

/**
 * The bounding box of shape commands, [x0, y0, x1, y1] in the unit box's coordinates: every point, and the farthest
 * reach of each arc, found as SVG draws it (a radius too small for its end points grows to fit them)
 */
export const outlineBox = (cmds) => {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  const add = (x, y) => {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  };
  let px = 0,
    py = 0,
    sx = 0,
    sy = 0;
  for (const c of cmds) {
    if (c[0] === "Z") {
      px = sx;
      py = sy;
      continue;
    }
    if (c[0] === "A") {
      const [, r0, large, sweep, x, y] = c;
      // the arc's centre and the angles it runs between (SVG's arc from end points, without rotation)
      const hx = (px - x) / 2,
        hy = (py - y) / 2,
        d2 = hx * hx + hy * hy;
      if (d2 > 0) {
        const r = Math.max(r0, Math.sqrt(d2));
        const k =
          (large !== sweep ? 1 : -1) * Math.sqrt(Math.max(0, r * r - d2) / d2);
        const cx = k * hy + (px + x) / 2,
          cy = -k * hx + (py + y) / 2;
        const t0 = Math.atan2(py - cy, px - cx);
        let dt = Math.atan2(y - cy, x - cx) - t0;
        if (sweep && dt < 0) dt += 2 * Math.PI;
        if (!sweep && dt > 0) dt -= 2 * Math.PI;
        // the points where the circle is farthest along an axis, if the arc passes them
        for (let q = -4; q <= 4; q++) {
          const t = (q * Math.PI) / 2,
            u = sweep ? t - t0 : t0 - t,
            span = Math.abs(dt),
            w = ((u % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
          if (w <= span) add(cx + r * Math.cos(t), cy + r * Math.sin(t));
        }
      }
      add(px, py);
      add(x, y);
      px = x;
      py = y;
      continue;
    }
    for (let k = 1; k < c.length; k += 2) add(c[k], c[k + 1]);
    px = c[c.length - 2];
    py = c[c.length - 1];
    if (c[0] === "M") {
      sx = px;
      sy = py;
    }
  }
  return [x0, y0, x1, y1];
};

/** SVG path data for commands under a matrix; arcs need a similarity (uniform scale), which callers guarantee */
export function pathData(cmds, m) {
  const d = det(m),
    s = Math.sqrt(Math.abs(d));
  let out = "";
  for (const c of cmds) {
    if (c[0] === "Z") {
      out += "Z";
      continue;
    }
    if (c[0] === "A") {
      const [x, y] = apply(m, c[4], c[5]),
        r = round(c[1] * s);
      out += `A${r} ${r} 0 ${c[2]} ${d < 0 ? 1 - c[3] : c[3]} ${round(x)} ${round(y)}`;
      continue;
    }
    if (c[0] === "Q" || c[0] === "C") {
      // curves, from font outlines; every point goes through the matrix
      const pts = [];
      for (let k = 1; k < c.length; k += 2) {
        const [x, y] = apply(m, c[k], c[k + 1]);
        pts.push(`${round(x)} ${round(y)}`);
      }
      out += c[0] + pts.join(" ");
      continue;
    }
    const [x, y] = apply(m, c[1], c[2]);
    out += `${c[0]}${round(x)} ${round(y)}`;
  }
  return out;
}
/** an open polyline as path data */
export const lineData = (points, m) =>
  points
    .map((p, i) => {
      const [x, y] = apply(m, p[0], p[1]);
      return `${i ? "L" : "M"}${round(x)} ${round(y)}`;
    })
    .join("");

/**
 * Hankin's construction: from the midpoint of one edge of a regular n-gon (apothem .5, that edge's outward normal along +x),
 * a line at `contact` degrees to the edge, running until it meets its mirror image from the neighbouring edge.
 * Repeated with dn symmetry, this one line draws the whole star.
 * @param {number} n  sides of the polygon
 * @param {number} contact  the angle in degrees between the line and the edge
 * @returns {Array<[number, number]>}  the line's two points, for line()
 * @throws {Error} if the line never meets its mirror image
 */
export function hankin(n, contact) {
  const m0 = [0.5, 0],
    th = (contact * Math.PI) / 180;
  const d = [-Math.sin(th), -Math.cos(th)]; // along the edge (towards -y), turned inward by the contact angle
  const v = [Math.cos(Math.PI / n), -Math.sin(Math.PI / n)]; // from the centre to the vertex between the two edges
  const den = -d[0] * v[1] + d[1] * v[0];
  if (Math.abs(den) < 1e-9)
    throw new Error(
      `hankin(${n}, ${contact}): the line never meets its mirror image`,
    );
  const s = (m0[0] * v[1] - m0[1] * v[0]) / den;
  return [m0, [m0[0] + s * d[0], m0[1] + s * d[1]]].map((p) =>
    p.map((x) => Math.round(x * 1e6) / 1e6),
  );
}
