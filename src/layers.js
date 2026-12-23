// How far out of the picture an SVG draws, for toPng: resvg cuts its layers by the size of the picture. Read from the
// tags of an SVG written as `draw` writes it; any other isn't measured.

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

/** a transform attribute as a matrix, its moves left out; null for one that isn't read or flattens what it is on */
const matrixOf = (transform) => {
  let m = SAME;
  const rest = transform.replace(
    /(\w+)\s*\(([^)]*)\)[\s,]*/g,
    (all, name, list) => {
      const n = list
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      if (name === "translate") return "";
      const turn = (n[0] * Math.PI) / 180,
        [cos, sin] = n[0] % 90 ? [Math.cos(turn), Math.sin(turn)] : [1, 0];
      // a quarter turn is left out too: it takes a box to a box, and its inverse takes it back
      if (name === "rotate") m = times(m, [cos, sin, -sin, cos]);
      else if (name === "scale") m = times(m, [n[0], 0, 0, n[1] ?? n[0]]);
      else if (name === "matrix") m = times(m, n);
      else return all;
      return "";
    },
  );
  return rest.trim() || !inverse(m).every(Number.isFinite) ? null : m;
};

/**
 * The layers of an SVG: { nested, growth }, whether one is in another, and how much larger than the box of all it draws
 * one can be: a matrix [a, b, c, d], for a box w wide and h high a × w + c × h and b × w + d × h. A turned group's layer
 * is the box round its own turned box. False for an SVG with no layers, null for one that isn't measured
 */
export function layersOf(svg) {
  if (svg.includes("<!")) return null;
  // the elements round the tag read: `m` its transform, `growth` that of what it holds, `frame` the innermost element
  // round it that is moved or turned, `placed` whether it holds a mask or filter, `layer` and `holds` whether it is and
  // holds a layer
  const open = [{ growth: SAME, frame: null, holds: false }];
  const byId = new Map(),
    later = [], // the ids of each <use> read before its element
    frames = new Map(), // the frame each mask and filter with a region is written in
    named = []; // and the frame of each element that names one
  let nested = false;
  const done = (el) => {
    const round = open.at(-1);
    el.growth = times(times(sizes(el.m), el.growth), sizes(inverse(el.m)));
    round.growth = larger(round.growth, el.growth);
    round.placed ||= el.placed;
    nested ||= el.layer && el.holds;
    round.holds ||= el.layer || el.holds;
  };
  for (const [, close, name, attrs, end] of svg.matchAll(TAG)) {
    if (close) {
      if (open.length < 2) return null;
      done(open.pop());
      continue;
    }
    const at = {};
    for (const [, k, dq, sq] of attrs.matchAll(ATTRIBUTE)) at[k] = dq ?? sq;
    const layer = LAYER.some((k) => k in at),
      m = at.transform === undefined ? SAME : matrixOf(at.transform),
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
      m,
      growth: SAME,
      frame: round.frame,
      placed: false,
      // what is in a mask is drawn over the layer it masks, and an image cut to its box is clipped
      layer:
        layer ||
        name === "mask" ||
        /\bslice\b/.test(at.preserveAspectRatio ?? ""),
      holds: false,
    };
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
        named.push([at[k].match(/^url\(#(.*)\)$/)?.[1], el.frame]);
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
      }
    }
    if (end) done(el);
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
  return open[0].holds && { nested, growth: open[0].growth };
}

/**
 * How far out an SVG's layers reach, also what is clipped off or in a mask: [left, top, right, bottom], or null for an
 * SVG that draws nothing. `resvg` is resvg's reading of it, `parse` gives that of another SVG, and `growth` is from
 * layersOf
 */
export function drawnBox(resvg, parse, svg, growth) {
  // resvg leaves what is in a mask and a filter's region out of its measure, so they are measured as a group and a rect
  const plain = /<mask\b|userSpaceOnUse/.test(svg)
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
  try {
    const box = (plain ?? resvg).getBBox();
    if (!box) return null;
    const { x, y, width: w, height: h } = box;
    box.free();
    const beyond = /<filter\b(?![^>]*userSpaceOnUse)/.test(svg) ? 1.2 : 1,
      [a, b, c, d] = growth,
      halfW = ((a * w + c * h) * beyond) / 2,
      halfH = ((b * w + d * h) * beyond) / 2,
      [cx, cy] = [x + w / 2, y + h / 2];
    return [cx - halfW, cy - halfH, cx + halfW, cy + halfH];
  } finally {
    plain?.free();
  }
}
