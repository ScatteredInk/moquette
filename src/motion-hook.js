// SPIKE, not library code. Motion: while MOTION.on is set, the drawer wraps what it draws in groups that carry CSS
// animations. Every animation is a transform (or opacity) that is `none` at 0% and lands, at 100%, on a picture equal to
// the one at 0%, so the still drawing is frame 0 and the loop has no seam. With MOTION.on null nothing here runs.

import { hash, rng } from "./random.js";

export const MOTION = { on: null };

/** start collecting: `{ seed, speed, title }` */
export function begin(opts = {}) {
  MOTION.on = {
    rules: new Map(),
    report: [],
    speed: opts.speed ?? 1,
    title: opts.title ?? "arrive",
    textN: 0,
    moving: 0,
  };
  return MOTION.on;
}
export function end() {
  const M = MOTION.on;
  MOTION.on = null;
  return M;
}

/** a class for a keyframes body (and extra declarations); alike ones share a class */
export function cls(M, keyframes, decl = "") {
  const key = `${decl}|${keyframes}`;
  if (!M.rules.has(key))
    M.rules.set(key, {
      name: `mq${M.rules.size.toString(36)}`,
      keyframes,
      decl,
    });
  return M.rules.get(key).name;
}
const wrap = (M, keyframes, decl, body) => {
  if (!body) return "";
  M.moving++;
  return `<g class="${cls(M, keyframes, decl)}">${body}</g>`;
};
/** forget the classes made since there were `count` */
export function forget(M, count) {
  for (const key of [...M.rules.keys()].slice(count)) M.rules.delete(key);
}

/** the style sheet for what was collected; the loop's length is --mq-d (default 6s) */
export function css(M) {
  let s = "";
  for (const { name, keyframes, decl } of M.rules.values())
    s += `.${name}{animation:${name} var(--mq-d,6s) linear infinite;${decl}}@keyframes ${name}{${keyframes}}`;
  return `${s}@media (prefers-reduced-motion:reduce){[class^=mq]{animation:none}}`;
}

/** a drawing with its ids replaced by their order, so two drawings alike but for ids compare equal */
export function sigOf(body) {
  const ids = new Map();
  return body.replace(
    /(id="|url\(#|href="#)([^")]+)/g,
    (_, pre, id) => `${pre}${ids.get(id) ?? ids.set(id, ids.size).get(id)}`,
  );
}

const unit = (seed, key, name) =>
  rng(hash(`${seed}|${key}|motion:${name}`))();
const n2 = (x) => +x.toFixed(2);
const pct = (x) => `${+(x * 100).toFixed(2)}%`;

/* ── a pulse that passes through `B` buckets in turn and leaves each as it found it ── */
const pulse = (b, B, peak, from = 0.06, span = 0.56, len = 0.32) => {
  const t0 = from + (B > 1 ? (span * b) / (B - 1) : 0);
  return `0%,${pct(t0)}{transform:none}${pct(t0 + len / 2)}{transform:${peak}}${pct(t0 + len)},to{transform:none}`;
};

/** the two shortest steps (in cells) that carry every cell onto one like it, with how far each moves on the page */
function periods(recs) {
  const at = new Map(recs.map((r) => [`${r.i},${r.j}`, r]));
  const found = [];
  for (let dj = 0; dj <= 12; dj++)
    for (let di = dj ? -12 : 1; di <= 12; di++) {
      // along a row or a column a repeat can be 12 cells long; at a slant, 6
      if (di && dj && Math.max(Math.abs(di), dj) > 6) continue;
      let d = null,
        pairs = 0,
        ok = true;
      for (const r of recs) {
        const o = at.get(`${r.i + di},${r.j + dj}`);
        if (!o) continue;
        if (o.sig !== r.sig) {
          ok = false;
          break;
        }
        const dx = o.e - r.e,
          dy = o.f - r.f;
        if (!d) d = [dx, dy];
        else if (Math.abs(dx - d[0]) > 0.05 || Math.abs(dy - d[1]) > 0.05) {
          ok = false;
          break;
        }
        pairs++;
      }
      if (ok && d && pairs >= Math.max(2, recs.length / 4))
        found.push({ di, dj, d, len: Math.hypot(...d) });
    }
  found.sort((p, q) => p.len - q.len);
  const first = found[0];
  if (!first) return [];
  // the next shortest that isn't along the first
  const second = found.find(
    (p) => Math.abs(p.di * first.dj - p.dj * first.di) > 0,
  );
  return second ? [first, second] : [first];
}

/**
 * The outermost lattice, rolling. recs: the cells drawn, in order, `{ i, j, e, f, sig, ref: { id, e, f }, out, size }`.
 * If the cells repeat along the lattice it rolls by whole repeats, and what comes in is a copy of what is there. Null if
 * they don't.
 */
export function roll(M, recs, { seed, key, view, reach }) {
  if (recs.length < 2) return null;
  const ps = periods(recs);
  const drawn = recs.filter((r) => r.out);
  if (!ps.length) return null;
  const [vx0, vy0, vx1, vy1] = view,
    short = Math.min(vx1 - vx0, vy1 - vy0),
    long = Math.max(vx1 - vx0, vy1 - vy0);
  const target = 0.45 * short * M.speed;
  const ways = ps.map((p) => p.d);
  if (ps.length === 2) {
    ways.push([ps[0].d[0] + ps[1].d[0], ps[0].d[1] + ps[1].d[1]]);
    ways.push([ps[0].d[0] - ps[1].d[0], ps[0].d[1] - ps[1].d[1]]);
  }
  const fit = ways.filter((d) => Math.hypot(...d) <= 0.75 * long);
  if (!fit.length) return null;
  const way = fit[Math.floor(unit(seed, key, "way") * fit.length)];
  const sign = unit(seed, key, "sign") < 0.5 ? -1 : 1;
  const len = Math.hypot(...way),
    n = Math.max(1, Math.round(target / len));
  const V = [sign * n * way[0], sign * n * way[1]];
  // the cells the roll brings in: copies of drawn cells, a whole number of repeats away, that pass through the view
  const all = drawn.map((r) => ({ ...r }));
  const have = new Set(recs.map((r) => `${r.i},${r.j}`));
  const span = ps.map((p) => Math.ceil(Math.hypot(...V) / p.len) + 1);
  const passes = (x, y, pad) => {
    for (let s = 0; s <= 16; s++) {
      const X = x + (V[0] * s) / 16,
        Y = y + (V[1] * s) / 16;
      if (X > vx0 - pad && X < vx1 + pad && Y > vy0 - pad && Y < vy1 + pad)
        return true;
    }
    return false;
  };
  const [p, q] = ps,
    B = q ? span[1] : 0;
  for (const r of drawn)
    for (let a = -span[0]; a <= span[0]; a++)
      for (let b = -B; b <= B; b++) {
        if (!a && !b) continue;
        const i = r.i + a * p.di + (q ? b * q.di : 0),
          j = r.j + a * p.dj + (q ? b * q.dj : 0),
          k = `${i},${j}`;
        if (have.has(k)) continue;
        const e = r.e + a * p.d[0] + (q ? b * q.d[0] : 0),
          f = r.f + a * p.d[1] + (q ? b * q.d[1] : 0);
        if (!passes(e, f, r.size * reach)) continue;
        have.add(k);
        all.push({
          i,
          j,
          out: `<use href="#${r.ref.id}" x="${n2(e - r.ref.e)}" y="${n2(f - r.ref.f)}"/>`,
        });
      }
  all.sort((a, b) => a.j - b.j || a.i - b.i); // the order a lattice draws in, so overlapping cells stack as they do in the still
  M.report.push({
    node: "repeat",
    motion: "roll",
    by: V.map(n2),
    cells: drawn.length,
    copies: all.length - drawn.length,
  });
  return wrap(
    M,
    `to{transform:translate(${n2(V[0])}px,${n2(V[1])}px)}`,
    "",
    all.map((r) => r.out).join(""),
  );
}

/* turns in waves: each cell turns `step` degrees `W` times a loop, a wave crossing the lattice each time */
const turns = (b, B, W, step) => {
  let s = "0%{transform:none;animation-timing-function:step-end}";
  for (let w = 0; w < W; w++) {
    const t0 = (w + 0.08 + (B > 1 ? (0.42 * b) / (B - 1) : 0)) / W,
      t1 = t0 + 0.45 / W;
    s += `${pct(t0)}{transform:rotate(${w * step}deg);animation-timing-function:cubic-bezier(.6,0,.3,1)}${pct(t1)}{transform:rotate(${(w + 1) * step}deg);animation-timing-function:step-end}`;
  }
  return `${s}to{transform:rotate(${W * step}deg)}`;
};

/**
 * A lattice whose cells don't repeat: the cells move where they are. One cell with a symmetry turns by it. Square and
 * hexagonal cells turn in waves, by quarter or half turns (thirds for hexagons), which every drawing survives; other
 * cells dip as a pulse crosses them.
 */
export function cells(M, every, { seed, key, kind, N }) {
  const recs = every.filter((r) => r.out);
  const plain = () => recs.map((r) => r.out).join("");
  if (!recs.length) return "";
  const at = (r) => `transform-origin:${n2(r.centre[0])}px ${n2(r.centre[1])}px`;
  if (recs.length === 1) {
    if (N < 3) return plain();
    const sign = unit(seed, key, "sign") < 0.5 ? -1 : 1;
    const one = 360 / N,
      q = Math.max(1, Math.round((45 * M.speed) / one));
    M.report.push({ node: "repeat", motion: "turn", by: n2(sign * one * q) });
    return wrap(M, `to{transform:rotate(${n2(sign * one * q)}deg)}`, at(recs[0]), recs[0].out);
  }
  if (recs.length > 1500) {
    M.report.push({ node: "repeat", motion: "none", cells: recs.length });
    return plain();
  }
  const a = Math.floor(unit(seed, key, "dir") * 8) * (Math.PI / 4),
    ux = Math.cos(a),
    uy = Math.sin(a);
  const proj = recs.map((r) => r.centre[0] * ux + r.centre[1] * uy),
    lo = Math.min(...proj),
    hi = Math.max(...proj);
  const B = 12;
  const bucket = (k) =>
    hi > lo ? Math.round(((proj[k] - lo) / (hi - lo)) * (B - 1)) : 0;
  const turning =
    recs.every((r) => r.squarish) &&
    ["square", "rect", "brick", "hex"].includes(kind);
  if (turning) {
    const sign = unit(seed, key, "sign") < 0.5 ? -1 : 1;
    const [W, step] =
      kind === "hex"
        ? [3, 120]
        : unit(seed, key, "turns") < 0.5
          ? [4, 90]
          : [2, 180];
    M.report.push({ node: "repeat", motion: "turns", by: step, times: W, cells: recs.length });
    return recs
      .map(
        (r, k) =>
          `<g class="${cls(M, turns(bucket(k), B, W, sign * step))}" style="${at(r)}">${r.out}</g>`,
      )
      .join("");
  }
  // other cells meet edge to edge, and a cell that shrank would show what is under it, or nothing: they stay
  M.report.push({ node: "repeat", motion: "none", cells: recs.length });
  return plain();
}

/**
 * Rings. rings: `{ r, draw(radius) }` from the outside in; `sig(k)` the child's drawing for copy k at a standard size.
 * If the copies repeat, each grows into the place of the one a repeat outside it, and new ones are born at the centre;
 * else a pulse runs outward.
 */
export function rings(M, rings, { sig, origin, covers, extra }) {
  const K = rings.length;
  const origin_ = `transform-origin:${n2(origin[0])}px ${n2(origin[1])}px`;
  if (K < 2) return rings.map((r) => r.draw(r.r)).join("");
  let L = 0;
  search: for (let l = 1; l <= 6 && l < K; l++) {
    for (let k = 0; k + l < K + 3 * l; k++)
      if (sig(k) !== sig(k + l)) continue search;
    L = l;
    break;
  }
  if (L) {
    let n = Math.min(
      3,
      Math.max(
        1,
        Math.round((0.3 * M.speed * rings[0].r) / (rings[0].r - rings[L].r)),
      ),
    );
    while (n > 1 && n * L >= K) n--;
    const N = n * L;
    // where copy k is at the end: the place of the copy N outside it; beyond the outermost, as far again
    const rad = (k) =>
      k >= 0 ? rings[k].r : (rings[k + N].r * rings[0].r) / rings[N].r;
    let s = "";
    rings.forEach((ring, k) => {
      const S = rad(k - N) / ring.r;
      const leaves = k < N && !covers;
      s += wrap(
        M,
        leaves
          ? `55%{opacity:1}to{transform:scale(${+S.toFixed(4)});opacity:0}`
          : `to{transform:scale(${+S.toFixed(4)})}`,
        origin_,
        ring.draw(ring.r),
      );
    });
    // the rings born at the centre: each grows from nothing into the place of a ring of the still
    for (let k = K; k < K + N; k++)
      s += wrap(
        M,
        "to{transform:scale(1)}",
        `${origin_};transform:scale(0)`, // nothing without the animation, so the still and reduced motion don't show it

        extra(k, rad(k - N)),
      );
    M.report.push({ node: "concentric", motion: "grow", rings: K, by: N });
    return s;
  }
  const B = Math.min(K, 10);
  M.report.push({ node: "concentric", motion: "pulse", rings: K });
  return rings
    .map((ring, k) =>
      wrap(
        M,
        pulse(Math.round(((K - 1 - k) / (K - 1)) * (B - 1)), B, "scale(1.07)"),
        `${origin_};animation-timing-function:ease-in-out`,
        ring.draw(ring.r),
      ),
    )
    .join("");
}

/** Rays about a point: sigs, one per ray. If they repeat round the circle, the fan turns by whole repeats; else it sways. */
export function rays(M, body, { sigs, origin, seed, key }) {
  const n = sigs.length;
  if (!body || n < 2) return body;
  const origin_ = `transform-origin:${n2(origin[0])}px ${n2(origin[1])}px`;
  const sign = unit(seed, key, "sign") < 0.5 ? -1 : 1;
  let L = 0;
  for (let l = 1; l < n && !L; l++)
    if (n % l === 0 && sigs.every((s, k) => s === sigs[(k + l) % n])) L = l;
  if (L) {
    const one = (360 * L) / n,
      q = Math.max(1, Math.round((40 * M.speed) / one));
    M.report.push({ node: "rays", motion: "turn", by: n2(sign * one * q) });
    return wrap(M, `to{transform:rotate(${n2(sign * one * q)}deg)}`, origin_, body);
  }
  M.report.push({ node: "rays", motion: "sway" });
  return wrap(
    M,
    `50%{transform:rotate(${n2((sign * 120) / n)}deg)}`,
    `${origin_};animation-timing-function:ease-in-out`,
    body,
  );
}

/**
 * A line of text: it is there at the start, leaves late in the loop and arrives again before the end, each line a little
 * after the one before. `down`: the page vector to slide along, about half the type's size.
 */
export function textLine(M, line, down) {
  if (!line || M.title !== "arrive") return line;
  const k = Math.min(M.textN++, 7),
    out = 0.74 + 0.012 * k,
    back = 0.86 + 0.012 * k;
  const [dx, dy] = down.map(n2);
  return wrap(
    M,
    `0%,${pct(out)}{transform:none;opacity:1;animation-timing-function:ease-in}${pct(out + 0.05)}{transform:translate(${-dx}px,${-dy}px);opacity:0;animation-timing-function:step-end}${pct(back)}{transform:translate(${dx}px,${dy}px);opacity:0;animation-timing-function:ease-out}${pct(back + 0.07)},to{transform:none;opacity:1}`,
    "",
    line,
  );
}
