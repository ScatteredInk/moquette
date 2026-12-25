// How far out of the picture an SVG draws, for toPng: resvg cuts its layers by the size of the picture. Read from the
// tags of an SVG written as `draw` writes it; any other isn't measured.

import { IDENTITY, apply, mul, rotate, scale, translate } from "./geometry.js";

// the elements measured; masks and filters only with a region in the units of what they are on
const ELEMENTS = new Set(
  "svg g defs title desc use path rect circle ellipse line polyline polygon image clipPath mask filter feColorMatrix feComponentTransfer feFuncR feFuncG feFuncB feFuncA linearGradient radialGradient stop".split(
    " ",
  ),
);
// none holds a <, even in quotes, so text without an end is given up at the next one
const TAG =
  /<(\/?)([\w:.-]+)((?:\s(?:[^<>"'/]|"[^<"]*"|'[^<']*'|\/(?!>))*)?)(\/?)>/g;
const ATTRIBUTE = /\s([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
// the attributes by which resvg draws an element in a layer of its own: clipped, masked, filtered, faded or blended
const LAYER = ["clip-path", "mask", "filter", "opacity", "style"];
// the elements that draw, and hold none
const SHAPES = new Set(
  "use path rect circle ellipse line polyline polygon image".split(" "),
);
// and those that draw nothing where they stand
const UNDRAWN = new Set(
  "defs title desc clipPath mask filter linearGradient radialGradient".split(
    " ",
  ),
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
/** the inverse of a whole matrix */
const wholeInverse = (m) => {
  const [a, b, c, d] = inverse(m);
  return mul([a, b, c, d, 0, 0], translate(-m[4], -m[5]));
};

// a piece of a cut, as pieces.js writes it: a mask, and in it a group or a <use> that is a layer of its own
const PIECE =
  /(<g mask="url\(#[^"]*\)">(?:<path d="[^"]*" fill="#000"\/>)?<(?:g|use href="[^"]*")) style="isolation:isolate"/g;

/** the mask of a piece whose outline isn't bent: the outline alone */
const OUTLINE =
  /<mask id="([^"]*)" maskUnits="userSpaceOnUse"[^>]*>(<path d="[^"]*") fill="#fff"\/><\/mask>/g;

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
 * The layers of an SVG: { holders, others, growth, filtered, pieces }; false for an SVG with none, null for one that isn't
 * measured. `pieced` is whether it is in pieces (piecesBoxed), and `pieces` are then those that hold no layer in a layer, but for pieces.
 * Only a layer in a layer is cut by where the one round it begins: `holders` are the outermost layers that hold others,
 * and `others` everything else drawn, layers that hold none and shapes in no layer. `growth` is how much larger than the
 * box of all it draws a layer can be: a matrix [a, b, c, d], for a box w wide and h high a × w + c × h and b × w + d × h.
 * A turned group's layer is the box round its own turned box. `filtered` is whether any has a filter
 */
export function layersOf(svg, pieced = false) {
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
    pieces = [], // the pieces of cuts
    uses = [], // the copies of each element with an id, in a drawing in pieces
    frames = new Map(), // the frame each mask and filter with a region is written in
    named = [], // and the frame of each element that names one
    outermost = []; // the layers with none round them, the shapes drawn in none, and groups of these with an id
  /** whether what holds an element holds a layer in a layer, or a mask */
  const isDeep = (el) =>
    el.deep || (!isPiece(el) && ((el.layer && el.holds) || el.mask));
  const isPiece = (el) => pieced && el.name === "g" && el.mask !== undefined;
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
    round.deep ||= isDeep(el);
    round.plain ||= el.plain || (el.layer && !isPiece(el));
    round.pieced ||= el.pieced || isPiece(el);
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
      deep: false,
      plain: false,
      pieced: false,
      outer: false,
      mask: idIn(at.mask),
      from: index,
      inner: to,
      round,
    };
    if (isPiece(el)) pieces.push(el);
    if (pieced && name === "mask") el.region = regionOf(at);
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
      if (at[`${name}Units`] === "userSpaceOnUse") {
        // drawnBox takes the masks of a drawing in pieces to where they are used
        if (!pieced || name === "filter") frames.set(at.id, round.frame);
      }
      // a filter with no region reaches a tenth of what it is on past it, which drawnBox adds
      else if (name === "mask" || "x" in at || "width" in at) return null;
    }
    for (const k of pieced ? ["filter"] : ["mask", "filter"])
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
        if (pieced)
          uses.push({ of: used, el, x: +(at.x ?? 0), y: +(at.y ?? 0) });
        el.growth = used.growth;
        el.holds = used.layer || used.holds;
        el.nested = used.nested;
        el.deep = isDeep(used);
        el.plain = used.plain || (used.layer && !isPiece(used));
        el.pieced = used.pieced || isPiece(used);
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
  if (!open[0].holds && !pieces.length) return false;
  const holds = (el) => el.nested || byId.get(el.mask)?.holds,
    shown = later.length
      ? (_, region) => region
      : shownBy(uses, (el) => byId.get(el.mask)?.region);
  return {
    growth: open[0].growth,
    filtered: open[0].filtered,
    holders: outermost.filter(holds),
    others: outermost.filter((el) => !holds(el)),
    // those with no layer in a layer but one of another piece, each with the region of its mask, as far as it shows
    pieces: pieces.flatMap((el) => {
      const { region } = byId.get(el.mask) ?? {};
      return el.deep || !region ? [] : [{ ...el, region: shown(el, region) }];
    }),
  };
}

/** the region of a mask or a filter as a box, if it gives one */
const regionOf = ({ x, y, width, height }) =>
  height === undefined ? undefined : [+x, +y, +x + +width, +y + +height];
const WHOLE = [-Infinity, -Infinity, Infinity, Infinity],
  NOWHERE = [Infinity, Infinity, -Infinity, -Infinity];
/** the box round a box that is turned; one with no end stays so */
const moved = (m, b) => {
  if (!b.every(Number.isFinite)) return b;
  const corners = [0, 1, 2, 3].map((k) =>
      apply(m, b[k % 2 ? 2 : 0], b[k < 2 ? 1 : 3]),
    ),
    [xs, ys] = [0, 1].map((k) => corners.map((c) => c[k]));
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
const within = (a, b) => [
  Math.max(a[0], b[0]),
  Math.max(a[1], b[1]),
  Math.min(a[2], b[2]),
  Math.min(a[3], b[3]),
];
/**
 * How much of the region of a piece shows, in its own frame: what is drawn only in other pieces, by a <use>, shows no more than
 * they do. `uses` are the copies of elements, and `regionOf` gives a piece's region
 */
function shownBy(uses, regionOf) {
  const known = new Map();
  /** where what an element holds shows on the page it is written on: in the pieces round it, and where it is drawn again */
  const insideOf = (el) => {
    if (!el.round || el.name === "mask") return WHOLE;
    if (known.has(el)) return known.get(el);
    const its = uses.filter(({ of }) => of === el),
      region = regionOf(el);
    let box = its.length
      ? its.reduce(
          (b, { el: use, x, y }) => {
            const to = mul(
              mul(use.page, translate(x, y)),
              wholeInverse(el.round.page),
            );
            return around(b, moved(wholeInverse(to), insideOf(use.round)));
          },
          el.round.name === "defs" ? NOWHERE : insideOf(el.round),
        )
      : insideOf(el.round);
    if (region) box = within(box, moved(el.page, region));
    known.set(el, box);
    return box;
  };
  return (el, region) => {
    const box = moved(wholeInverse(el.page), insideOf(el));
    return within(region, [
      Math.floor(box[0]) - 1,
      Math.floor(box[1]) - 1,
      Math.ceil(box[2]) + 1,
      Math.ceil(box[3]) + 1,
    ]);
  };
}
/**
 * An SVG with cuts as resvg is to draw it: `{ svg, measured, pieced, layered }`; for one without any, itself, and not
 * `pieced`.
 *
 * Browsers need a layer in each piece's mask to draw no line between pieces. resvg doesn't, and would cut that layer by where
 * the mask's begins, so it is taken out. A mask that is one outline is made a clip path, which resvg draws alike in less time.
 * And resvg makes a layer as large as what is in it, though only what is in the piece shows: a piece is given a filter that
 * changes nothing, whose region is then the size of the layer. One that holds a layer in a layer isn't, as the inner could be
 * cut, but a piece in a piece lies in it. One that holds a layer of any other kind is if `layers`, and `layered` says whether
 * any is: resvg stops at a layer far outside the one round it, which is to be tried. `measured` is the SVG to measure, with the
 * region alone in each piece that has the filter and holds no other
 */
export function piecesBoxed(given, layers = true) {
  const once = given.replace(PIECE, "$1"),
    none = { svg: given, measured: given, pieced: false, layered: false };
  if (once === given) return none;
  const pieces = (layersOf(once, true)?.pieces ?? []).filter(
      (el) => layers || !el.plain,
    ),
    outlines = new Map(
      [...once.matchAll(OUTLINE)].map(([, id, path]) => [id, path]),
    );
  // a piece that begins with another holds nothing else, and is no larger
  const begun = new Set(pieces.map(({ from }) => from));
  // what is put in place of the text between two places, in order
  const drawn = [],
    measured = [];
  pieces.forEach(({ from, inner, to, region, mask, pieced }, i) => {
    const [x, y, right, bottom] = region;
    // one that lies wholly outside the piece it is in
    if (!(x < right && y < bottom)) {
      for (const list of [drawn, measured]) list.push([from, to, ""]);
      return;
    }
    const box = ` x="${x}" y="${y}" width="${right - x}" height="${bottom - y}"`,
      id = `${mask}-piece-${i}`,
      path = outlines.get(mask);
    const open = once.slice(from, inner),
      own = open.includes("clip-path=")
        ? open
        : open.replace(
            ` mask="url(#${mask})"`,
            ` clip-path="url(#${id}-clip)"`,
          );
    drawn.push([
      from,
      inner,
      (begun.has(inner)
        ? ""
        : `<filter id="${id}" filterUnits="userSpaceOnUse"${box} color-interpolation-filters="sRGB"><feOffset/></filter>`) +
        (path ? `<clipPath id="${id}-clip">${path}/></clipPath>` : "") +
        (path ? own : open).replace(
          />$/,
          begun.has(inner) ? ">" : ` filter="url(#${id})">`,
        ),
    ]);
    if (!pieced) measured.push([inner, to, `<rect${box}/></g>`]);
  });
  const written = (list) => {
    let out = "",
      at = 0;
    for (const [from, to, text] of list) {
      if (from < at) continue; // in one that is left out
      out += once.slice(at, from) + text;
      at = to;
    }
    return out + once.slice(at);
  };
  return {
    svg: written(drawn),
    measured: written(measured),
    pieced: true,
    layered: pieces.some((el) => el.plain),
  };
}

/**
 * An SVG with each clip that lies in another written as one, a clip path that is itself clipped, so that what they clip is
 * in one layer and not a layer in a layer; itself if there is none. Only the clips' edges are drawn otherwise, by less than a
 * pixel. A clip round something turned is written in its frame, and a copy that holds a clip is written out. A group that
 * holds a mask, or is faded, filtered or blended, keeps its clip, as does one with anything in it that isn't known here
 */
export function clipsJoined(svg) {
  // a comment may hold tags, and a style sheet may clip
  if (svg.includes("<!") || svg.includes("<style")) return svg;
  const root = { kids: [], inner: 0, to: svg.length },
    open = [root],
    byId = new Map();
  /** an element read whole, whose own tells of the one round it */
  const done = (el, to) => {
    const round = open.at(-1);
    el.to = to;
    round.layered ||= el.layered;
    round.masked ||= el.masked;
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
      if (open.length < 2) return svg;
      done(open.pop(), to);
      continue;
    }
    const at = {};
    for (const [, k, dq, sq] of attrs.matchAll(ATTRIBUTE)) at[k] = dq ?? sq;
    const of = name === "use" ? byId.get(at.href?.slice(1)) : undefined,
      el = {
        name,
        at,
        tag,
        of,
        from: index,
        inner: to,
        kids: [],
        layered: LAYER.some((k) => k in at) || !!of?.layered,
        masked: "mask" in at || !!of?.masked,
      };
    if (at.id !== undefined) {
      if (byId.has(at.id)) return svg;
      byId.set(at.id, el);
    }
    open.at(-1).kids.push(el);
    if (end) done(el, to);
    else open.push(el);
  }
  if (open.length > 1) return svg;
  const bare = (tag, name) =>
      tag.replace(new RegExp(`\\s${name}=(?:"[^"]*"|'[^']*')`), ""),
    given = (tag, name, value) =>
      bare(tag, name).replace(/\/?>$/, (end) =>
        value === undefined ? end : ` ${name}="${value}"${end}`,
      ),
    clippedBy = (tag, id) =>
      given(tag, "clip-path", id === undefined ? id : `url(#${id})`);
  let defined = ""; // the clip paths to write before the element that is first clipped by them
  const made = new Map(), // what each clip path made is made of
    ids = new Map(); // and its id, by what it is
  /** the id of a new clip path like `el`, itself clipped by `by`, with `transform` before that of each shape in it */
  const clipLike = (el, name, by, transform) => {
    const what = `${el.at.id} ${by} ${transform}`;
    if (ids.has(what)) return ids.get(what);
    let id = name;
    while (byId.has(id) || made.has(id)) id += "-";
    ids.set(what, id);
    const kids = el.kids.map((kid) =>
        transform === undefined
          ? kid
          : {
              ...kid,
              tag: given(
                kid.tag,
                "transform",
                `${transform} ${kid.at.transform ?? ""}`.trim(),
              ),
            },
      ),
      at = { ...el.at, id, "clip-path": by && `url(#${by})` };
    made.set(id, { ...el, kids, at });
    defined += `${given(clippedBy(el.tag, by), "id", id)}${kids.map(({ tag }) => tag).join("")}</clipPath>`;
    return id;
  };
  const clipOf = (id) => made.get(id) ?? byId.get(id),
    roundOf = (el) => idIn(el.at["clip-path"]);
  /** the id of the clip path `id` clipped by `by` too */
  const joined = (id, by) => {
    const el = clipOf(id),
      round = roundOf(el);
    return clipLike(el, `${id}-in-${by}`, round ? joined(round, by) : by);
  };
  /** the id of the clip path `id` in the frame that `m` takes to its own */
  const framed = (id, m) => {
    const el = clipOf(id),
      round = roundOf(el),
      to = `matrix(${wholeInverse(m).join(" ")})`;
    const own = `${id}-at-${m.join("_")}`;
    return clipLike(el, own, round && framed(round, m), to);
  };
  const draws = (el) => el.name === "g" || SHAPES.has(el.name),
    moves = (el) => el.at.transform !== undefined;
  /** whether a clip path is read: shapes alone, each one tag */
  const isRead = (id) => {
    const el = byId.get(id);
    return (
      el?.name === "clipPath" &&
      !["clipPathUnits", "transform", "style"].some((k) => k in el.at) &&
      el.kids.every((kid) => SHAPES.has(kid.name) && /\/>$/.test(kid.tag)) &&
      (!roundOf(el) || isRead(roundOf(el)))
    );
  };
  /** whether what a group holds can each be clipped instead of it, and any is in a layer */
  const opens = (el) =>
    el.name === "g" &&
    !el.masked &&
    !["filter", "opacity", "style"].some((k) => k in el.at) &&
    el.kids.some((kid) => draws(kid) && kid.layered) &&
    el.kids.every(
      (kid) =>
        UNDRAWN.has(kid.name) ||
        (draws(kid) &&
          !kid.at.style?.includes("clip-path") &&
          (!moves(kid) || matrixOf(kid.at.transform)) &&
          !(kid.name === "use" && ("x" in kid.at || "y" in kid.at)) &&
          (!("clip-path" in kid.at) || isRead(roundOf(kid)))),
    );
  const inside = (el, by) => {
    let out = "",
      at = el.inner;
    for (const kid of el.kids) {
      out += svg.slice(at, kid.from) + write(kid, draws(kid) ? by : undefined);
      at = kid.to;
    }
    return out + svg.slice(at, el.to);
  };
  /** an element, clipped by the clip path `round` of the group it is in, if any; a `copy` has no id */
  const write = (el, round, copy = false) => {
    if (el.name === "clipPath" || !(round || el.layered))
      return svg.slice(el.from, el.to);
    const by =
        round && moves(el) ? framed(round, matrixOf(el.at.transform)) : round,
      own = roundOf(el),
      clip = by && own ? joined(own, by) : (own ?? by);
    // a copy of what holds a clip is written out, to be clipped in it
    if (
      by &&
      !own &&
      el.of?.name === "g" &&
      opens({ ...el.of, kids: [el.of] })
    ) {
      const group = bare(bare(el.tag, "href"), "id")
        .replace(/^<use/, "<g")
        .replace(/\/?>$/, ">");
      return `${group}${write(el.of, by, true)}</g>`;
    }
    const first = defined,
      tag = copy ? bare(el.tag, "id") : el.tag;
    defined = "";
    if (clip && (own === undefined || isRead(own)) && opens(el))
      return first + clippedBy(tag) + inside(el, clip);
    return first + (clip === own ? tag : clippedBy(tag, clip)) + inside(el);
  };
  return inside(root);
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
export function layerBox(parse, svg, { from, to, page, held }, pieced = false) {
  const [, root, all] = svg.match(
      /^(.*?<svg\b(?:[^>"']|"[^"]*"|'[^']*')*>)(.*)<\/svg>/s,
    ),
    layer = svg
      .slice(from, to)
      .replace(/^<[^>]*>/, (tag) => tag.replace(/\stransform="[^"]*"/, "")),
    box = drawnBox(
      parse,
      `${root}<defs>${all}</defs>${layer}</svg>`,
      held,
      undefined,
      pieced,
    );
  if (!box) return null;
  return moved(page, box);
}

/** the SVG of a drawing in pieces with each mask drawn where it is used, and in the frame of what it is on */
const masksPlaced = (svg) =>
  svg
    .replace(
      /<[\w:.-]+((?:[^>"'/]|"[^"]*"|'[^']*'|\/(?!>))*)(\/?)>/g,
      (tag, attrs, end) => {
        const id = attrs.match(/\smask="url\(#([^"]*)\)"/)?.[1];
        if (id === undefined) return tag;
        const mask = `<use href="#${id}"/>`;
        if (!end) return tag + mask;
        const [transform = ""] = attrs.match(/\stransform="[^"]*"/) ?? [];
        return `${tag}<g${transform}>${mask}</g>`;
      },
    )
    .replace(/<mask\b/g, "<defs><mask")
    .replace(/<\/mask>/g, "</mask></defs>");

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
 * from layersOf, `resvg` is the reading of this one, if there is one, and `pieced` whether it is a
 * drawing in pieces
 */
export function drawnBox(parse, svg, growth, resvg, pieced = false) {
  // resvg leaves what is in a mask and a filter's region out of its measure, so they are measured as a group and a rect
  const plain =
    !resvg || /<mask\b|userSpaceOnUse/.test(svg)
      ? parse(
          (pieced ? masksPlaced(svg) : svg)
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
