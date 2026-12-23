// How far out of the picture an SVG draws, for toPng: resvg cuts its layers by the size of the picture. Read from the
// tags of an SVG written as `draw` writes it; any other isn't measured.

import { IDENTITY, apply, mul, rotate, scale, translate } from "./geometry.js";

// the elements measured; masks and filters only with a region in the units of what they are on
const ELEMENTS = new Set(
  "svg g defs title desc use path rect circle ellipse line polyline polygon image clipPath mask filter feColorMatrix feComponentTransfer feFuncR feFuncG feFuncB feFuncA linearGradient radialGradient stop".split(
    " ",
  ),
);
const TAG = /<(\/?)([\w:.-]+)((?:[^>"'/]|"[^"]*"|'[^']*'|\/(?!>))*)(\/?)>/g;
const ATTRIBUTE = /\s([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
// the attributes by which resvg draws an element in a layer of its own: clipped, masked, filtered, faded or blended
const LAYER = ["clip-path", "mask", "filter", "opacity", "style"];
// the elements that draw, and hold none
const SHAPES = new Set(
  "use path rect circle ellipse line polyline polygon image".split(" "),
);
const STYLES = ["mix-blend-mode:multiply", "isolation:isolate"];

// 2 × 2 matrices, [a, b, c, d] as in SVG's matrix(a b c d e f)
const SAME = [1, 0, 0, 1];
const times = ([a, b, c, d], [e, f, g, h]) => [
  a * e + c * f,
  b * e + d * f,
  a * g + c * h,
  b * g + d * h,
];
const sizes = (m) => m.map(Math.abs);
const larger = (m, n) => m.map((v, i) => Math.max(v, n[i]));
const inverse = ([a, b, c, d]) => {
  const det = a * d - b * c;
  return [d / det, -b / det, -c / det, a / det];
};

/** the id in url(#id), or undefined */
const idIn = (v) => v?.match(/^url\(#(.*)\)$/)?.[1];

/** a transform attribute as a matrix, as geometry.js writes it; null for one that isn't read or flattens what it is on */
const matrixOf = (transform = "") => {
  let m = IDENTITY;
  const rest = transform.replace(
    /(\w+)\s*\(([^)]*)\)[\s,]*/g,
    (all, name, list) => {
      const n = list
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      const [x, y = 0] = name === "rotate" ? n.slice(1) : n;
      if (name === "translate") m = mul(m, translate(x, y));
      else if (name === "rotate")
        m = [
          translate(x ?? 0, y),
          rotate(n[0]),
          translate(-(x ?? 0), -y),
        ].reduce(mul, m);
      else if (name === "scale") m = mul(m, scale(...n));
      else if (name === "matrix") m = mul(m, n);
      else return all;
      return "";
    },
  );
  return rest.trim() || ![...m, ...inverse(m)].every(Number.isFinite)
    ? null
    : m;
};

/**
 * The layers of an SVG: { holders, others, growth, filtered }; false for an SVG with none, null for one that isn't measured.
 * Only a layer in a layer is cut by where the one round it begins: `holders` are the outermost layers that hold others,
 * and `others` everything else drawn, layers that hold none and shapes in no layer. `growth` is how much larger than the
 * box of all it draws a layer can be: a matrix [a, b, c, d], for a box w wide and h high a × w + c × h and b × w + d × h.
 * A turned group's layer is the box round its own turned box. `filtered` is whether any has a filter
 */
export function layersOf(svg) {
  if (svg.includes("<!")) return null;
  // the elements round the tag read: `m` its transform, `page` that of what it holds on the page, `growth` that of what
  // it holds, `frame` the innermost element round it that is moved or turned, `placed` whether it holds a mask or filter,
  // `filtered` a filter, `layer` and `holds` whether it is and holds a layer, `nested` whether it is or holds one in
  // another, `outer` whether what is in it may be among the outermost
  const open = [
    { page: IDENTITY, growth: SAME, frame: null, holds: false, outer: true },
  ];
  const byId = new Map(),
    later = [], // the ids of each <use> read before its element
    frames = new Map(), // the frame each mask and filter with a region is written in
    named = [], // and the frame of each element that names one
    outermost = []; // the layers with none round them, the shapes drawn in none, and groups of these with an id
  const done = (el, to) => {
    const round = open.at(-1);
    el.to = to;
    el.held = el.growth;
    el.growth = times(times(sizes(el.m), el.growth), sizes(inverse(el.m)));
    round.growth = larger(round.growth, el.growth);
    round.placed ||= el.placed;
    round.filtered ||= el.filtered;
    // what is in a clip path is drawn in no layer
    if (el.name === "clipPath") return;
    el.nested ||= el.layer && el.holds;
    round.nested ||= el.nested;
    round.holds ||= el.layer || el.holds;
  };
  for (const {
    index,
    0: tag,
    1: close,
    2: name,
    3: attrs,
    4: end,
  } of svg.matchAll(TAG)) {
    const to = index + tag.length;
    if (close) {
      if (open.length < 2) return null;
      done(open.pop(), to);
      continue;
    }
    const at = {};
    for (const [, k, dq, sq] of attrs.matchAll(ATTRIBUTE)) at[k] = dq ?? sq;
    const layer = LAYER.some((k) => k in at),
      m = matrixOf(at.transform),
      round = open.at(-1);
    if (
      !m ||
      !ELEMENTS.has(name) ||
      (name === "svg" && (open.length > 1 || layer || at.transform)) ||
      (at.style !== undefined && !STYLES.includes(at.style)) ||
      "transform-origin" in at ||
      "mix-blend-mode" in at ||
      "isolation" in at
    )
      return null;
    const el = {
      name,
      m,
      page: m && mul(round.page, m),
      growth: SAME,
      frame: round.frame,
      placed: false,
      filtered: "filter" in at,
      // an image cut to its box is clipped
      layer: layer || /\bslice\b/.test(at.preserveAspectRatio ?? ""),
      holds: false,
      nested: false,
      outer: false,
      mask: idIn(at.mask),
      from: index,
    };
    if (
      round.outer &&
      (el.layer || SHAPES.has(name) || ("id" in at && name === "g"))
    )
      outermost.push(el);
    // a group with an id is taken whole, as a <use> may show it
    else if (name === "g" || name === "svg" || name === "mask")
      el.outer = round.outer || name === "mask";
    // the layer of a group with a filter is the filter's region, however far out what is in it reaches: that is then
    // measured as if it were in no layer
    if (frames.has(idIn(at.filter))) el.outer = true;
    // what is in a mask is drawn over the layer it masks; the mask of an outermost layer is looked at below
    if (!round.outer && el.mask) el.nested = true;
    if (at.transform !== undefined) el.frame = el;
    if (at.id !== undefined) byId.set(at.id, el);
    if (name === "mask" || name === "filter") {
      if (at[`${name}Units`] === "userSpaceOnUse")
        frames.set(at.id, round.frame);
      // a filter with no region reaches a tenth of what it is on past it, which drawnBox adds
      else if (name === "mask" || "x" in at || "width" in at) return null;
    }
    for (const k of ["mask", "filter"])
      if (k in at) {
        el.placed = true;
        named.push([idIn(at[k]), el.frame]);
      }
    if (name === "use") {
      const id = (at.href ?? at["xlink:href"])?.slice(1),
        used = byId.get(id);
      if (!used) later.push(id);
      // a mask is measured where it is written, not where a <use> takes it
      else if (used.placed) return null;
      else {
        el.growth = used.growth;
        el.holds = used.layer || used.holds;
        el.nested = used.nested;
      }
    }
    if (end) done(el, to);
    else open.push(el);
  }
  if (
    open.length > 1 ||
    // a <use> read before an element with more to it than shapes
    later.some((id) => {
      const el = byId.get(id);
      return el?.layer || el?.holds || el?.growth.some((v, i) => v !== SAME[i]);
    }) ||
    named.some(([id, frame]) => frames.has(id) && frames.get(id) !== frame)
  )
    return null;
  if (!open[0].holds) return false;
  const holds = (el) => el.nested || byId.get(el.mask)?.holds;
  return {
    growth: open[0].growth,
    filtered: open[0].filtered,
    holders: outermost.filter(holds),
    others: outermost.filter((el) => !holds(el)),
  };
}

/** the SVG with `others` only defined, as a <use> may show them, and the rest drawn */
export function without(svg, others) {
  let out = "",
    at = 0;
  for (const { from, to } of others) {
    if (from < at) continue; // in a mask that is in another
    out += `${svg.slice(at, from)}<defs>${svg.slice(from, to)}</defs>`;
    at = to;
  }
  return out + svg.slice(at);
}

/** the box on the page, as resvg measures it, of one layer of the SVG: in its own frame first, then turned as it is */
export function layerBox(parse, svg, { from, to, page, held }) {
  const [, root, all] = svg.match(
      /^(.*?<svg\b(?:[^>"']|"[^"]*"|'[^']*')*>)(.*)<\/svg>/s,
    ),
    layer = svg
      .slice(from, to)
      .replace(/^<[^>]*>/, (tag) => tag.replace(/\stransform="[^"]*"/, "")),
    box = drawnBox(parse, `${root}<defs>${all}</defs>${layer}</svg>`, held);
  if (!box) return null;
  const [x0, y0, x1, y1] = box,
    corners = [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ].map(([x, y]) => apply(page, x, y)),
    [xs, ys] = [0, 1].map((k) => corners.map((c) => c[k]));
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** the box round two */
export const around = (a, b) => [
  Math.min(a[0], b[0]),
  Math.min(a[1], b[1]),
  Math.max(a[2], b[2]),
  Math.max(a[3], b[3]),
];

/** resvg's box round what an SVG draws, or null */
const boxOf = (resvg) => {
  const box = resvg.getBBox();
  if (!box) return null;
  const { x, y, width, height } = box;
  box.free();
  return [x, y, x + width, y + height];
};

/**
 * An SVG as resvg writes it, every curve cubic or quadratic, with shapes as large as resvg takes them for in a layer. It
 * goes by a curve's control points, which its own measure leaves out: those of an arc pass a circle's box by up to 7% of
 * its size, and those of a cubic can pass its box by twice its size, so they are drawn as corners rather than allowed for
 * with a margin. A mitred corner passes a line's half width by the mitre limit, 4 times unless the SVG gives another
 */
const asLayered = (written) =>
  written.replace(/<path\b[^>]*>/g, (path) => {
    const mitre = Number(path.match(/ stroke-miterlimit="([^"]*)"/)?.[1] ?? 4);
    return path
      .replace(/ d="[^"]*"/, (d) => d.replace(/[CQ]/g, "L"))
      .replace(
        / stroke-width="([^"]*)"/,
        (_, width) => ` stroke-width="${width * mitre}"`,
      );
  });

/**
 * How far out what an SVG draws reaches, also what is clipped off or in a mask, and the layers it is in:
 * [left, top, right, bottom], or null for an SVG that draws nothing. `parse` gives resvg's reading of an SVG, `growth` is
 * from layersOf, and `resvg` is the reading of this one, if there is one
 */
export function drawnBox(parse, svg, growth, resvg) {
  // resvg leaves what is in a mask and a filter's region out of its measure, so they are measured as a group and a rect
  const plain =
    !resvg || /<mask\b|userSpaceOnUse/.test(svg)
      ? parse(
          svg
            .replace(/\s(?:mask|filter)="url\([^"]*\)"/g, "")
            .replace(/<(\/?)mask\b/g, "<$1g")
            .replace(/<filter\b([^>]*)>.*?<\/filter>/gs, (_, attrs) =>
              attrs.includes("userSpaceOnUse")
                ? `<rect${attrs.replace(/\sid="[^"]*"/, "")}/>`
                : "",
            ),
        )
      : null;
  let layered = null;
  try {
    const reading = plain ?? resvg;
    const box = boxOf(reading);
    if (!box) return null;
    layered = parse(asLayered(reading.toString()));
    // resvg's own writing leaves out images it hasn't read, so the box is that round both
    const [x, y, right, bottom] = around(box, boxOf(layered) ?? box),
      [w, h] = [right - x, bottom - y];
    const beyond = /<filter\b(?![^>]*userSpaceOnUse)/.test(svg) ? 1.2 : 1,
      [a, b, c, d] = growth,
      halfW = ((a * w + c * h) * beyond) / 2,
      halfH = ((b * w + d * h) * beyond) / 2,
      [cx, cy] = [x + w / 2, y + h / 2];
    return [cx - halfW, cy - halfH, cx + halfW, cy + halfH];
  } finally {
    plain?.free();
    layered?.free();
  }
}
