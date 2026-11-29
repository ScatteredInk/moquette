// The first generator: the side-projects prototype's tapes, ported to pure functions that return SVG strings.
// It works on a palette you supply. Looks refer to colours by name, so a saved look stays readable.

import { hash, rng, contrast, dist } from '../util.js';
import { FILL, STRIP, MOTIFS } from './motifs.js';
import { SHAPES, shapePath } from './shapes.js';

const pickOf = (R) => (a) => a[Math.floor(R() * a.length)];
// Fisher-Yates; a random comparator in sort() gives different orders in different JavaScript engines
const shuffle = (a, R) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/**
 * @param {{ colours: Record<string,string>, loud?: string[], ink?: string }} palette
 *   colours: name → hex. loud: names that carry a lot of weight and are used sparingly. ink: rules and outlines.
 */
export function createGenerator(palette) {
  const names = Object.keys(palette.colours);
  if (names.length < 6) throw new Error('A palette needs at least six colours');
  const hex = (n) => {
    const v = palette.colours[n];
    if (!v) throw new Error(`"${n}" is not a colour in this palette`);
    return v;
  };
  const ink = palette.ink || '#000000';
  const LOUD = (palette.loud || []).filter((n) => names.includes(n));
  const QUIET = names.filter((n) => !LOUD.includes(n));
  const loud = (n) => LOUD.includes(n);
  const far = (n, from) => Math.min(...from.map((k) => dist(hex(n), hex(k))));

  // the edge stripe runs past every zone, so it takes the colour furthest from all of them
  const edgeFor = (base, acc) => names.filter((c) => c !== base && !acc.includes(c)).sort((x, y) => far(y, [base, ...acc]) - far(x, [base, ...acc]))[0];

  function accentsFor(R, base, avoid) {
    const pool = shuffle(names.filter((c) => c !== base && !avoid.includes(c)), R);
    // at most one loud accent on a loud tape, two on a quiet one
    const acc = [];
    for (const c of pool) {
      if (acc.length === 3) break;
      if (contrast(hex(c), hex(base)) <= 1.5) continue;
      if (loud(c) && acc.some(loud) && loud(base)) continue;
      if (loud(c) && acc.filter(loud).length >= 2) continue;
      acc.push(c);
    }
    for (const c of pool) { if (acc.length === 3) break; if (!acc.includes(c) && contrast(hex(c), hex(base)) > 1.3) acc.push(c); }
    for (const c of pool) { if (acc.length === 3) break; if (!acc.includes(c)) acc.push(c); }
    return acc;
  }

  /* A run of tapes, composed oldest first: no repeated backgrounds, loud and quiet alternate,
     neighbours differ as much as possible and share no colours.
     Each look depends only on the posts before it, so a new post never repaints an old one.
     Anything pinned wins, and a pinned look still counts as a neighbour. */
  function compose(posts) {
    const used = new Set(), out = [];
    const rhythm = [0, 1, 0, 0, 1, 0, 1, 0]; // 1 = loud background, roughly 3 in 8
    posts.forEach(({ seed, pinned = {} }, n) => {
      const R = rng(hash(String(seed)));
      const pick = pickOf(R);
      const prev = out[n - 1];
      let base = pinned.base;
      if (!base) {
        const want = rhythm[n % rhythm.length] && LOUD.length ? LOUD : QUIET;
        let pool = want.filter((c) => !used.has(c));
        if (!pool.length) { used.clear(); pool = want.slice(); }
        if (prev) pool.sort((a, b) => dist(hex(b), hex(prev.base)) - dist(hex(a), hex(prev.base)));
        else pool = shuffle(pool, R);
        base = pool[Math.floor(R() * Math.min(3, pool.length))];
      } else hex(base);
      used.add(base);
      const accents = pinned.accents ? pinned.accents.map((c) => (hex(c), c)) : accentsFor(R, base, prev ? [prev.base, ...prev.accents] : []);
      const motifs = { top: pick(MOTIFS), bottom: pick(MOTIFS), band: pick(MOTIFS), window: pick(MOTIFS), ...pinned.motifs };
      for (const m of Object.values(motifs)) if (!FILL[m]) throw new Error(`"${m}" is not a motif`);
      const variant = pinned.variant ?? Math.floor(R() * 1e6);
      out.push(look({ base, accents, motifs, variant, shape: pinned.shape, edge: pinned.edge }));
    });
    return out;
  }

  // everything about a look that isn't a choice comes from its variant, so a look is fully described by its fields
  function look({ base, accents, motifs, variant, shape, edge }) {
    const R = rng(variant * 7919 + 1);
    const t = .15 + R() * .14, b = .2 + R() * .17, side = R() < .35, sideRight = R() < .5, rules = R() < .5;
    const s = SHAPES[Math.floor(R() * SHAPES.length)];
    return { base, accents, motifs, variant, shape: shape || s, edge: edge || edgeFor(base, accents),
      layout: { t, b, side, sideRight, rules },
      tc: contrast(hex(base), '#ffffff') >= contrast(hex(base), '#000000') ? '#ffffff' : '#000000' };
  }

  /* ── rendering ── */
  // ids are stable for a given look and call, so output is deterministic; pass opts.id to keep two copies on one page apart
  const ider = (kind, L, opts) => { let n = 0; const p = opts.id || kind + L.variant.toString(36); return () => p + '-' + (n++).toString(36); };
  const colours = (L) => ({ base: hex(L.base), acc: L.accents.map(hex) });
  function zone(R, x, y, w, h, motif, L, id) {
    return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id})">${FILL[motif](R, x, y, w, h, colours(L))}</g>`;
  }
  const svg = (w, h, body, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"${extra}>${body}</svg>`;
  const bare = (opts) => opts && opts.inner;

  /** The spine. opts.t / opts.b override how much of the height the end patterns take; opts.inner returns the contents without the <svg>. */
  function spine(L, w, h, opts = {}) {
    const R = rng(L.variant + 7), lay = { ...L.layout, ...opts }, id = ider('s', L, opts);
    const th = h * lay.t, bh = h * lay.b;
    let s = `<rect width="${w}" height="${h}" fill="${hex(L.base)}"/>`;
    s += zone(R, 0, 0, w, th, L.motifs.top, L, id());
    s += zone(R, 0, h - bh, w, bh, L.motifs.bottom, L, id());
    if (lay.rules) s += `<rect y="${th - 2}" width="${w}" height="4" fill="${ink}"/><rect y="${h - bh - 2}" width="${w}" height="4" fill="${ink}"/>`;
    if (lay.side) s += `<rect x="${lay.sideRight ? w - w * .1 : 0}" width="${w * .1}" height="${h}" fill="${hex(L.edge)}"/>`;
    return bare(opts) ? s : svg(w, h, s, ' preserveAspectRatio="none"');
  }

  /** The front of the tape: a band of pattern and a shaped window, which holds a pattern or an image. Also returns where the title can start. */
  function face(L, w, h, image, opts = {}) {
    const R = rng(L.variant + 17), band = h * .3, r = w * .34, cy = band + r * .15, ids = ider('f', L, opts), id = ids();
    const path = shapePath(L.shape, w / 2, cy, r);
    let s = `<rect width="${w}" height="${h}" fill="${hex(L.base)}"/>` + zone(R, 0, 0, w, band, L.motifs.band, L, ids());
    if (L.layout.rules) s += `<rect y="${band - 2}" width="${w}" height="4" fill="${ink}"/>`;
    const fill = image
      ? `<image href="${image}" x="${w / 2 - r * 1.2}" y="${cy - r * 1.2}" width="${r * 2.4}" height="${r * 2.4}" preserveAspectRatio="xMidYMid slice"/>`
      : zone(R, w / 2 - r * 1.2, cy - r * 1.2, r * 2.4, r * 2.4, L.motifs.window, L, ids());
    s += `<clipPath id="${id}"><path d="${path}"/></clipPath><g clip-path="url(#${id})">${fill}</g>`;
    s += `<path d="${path}" fill="none" stroke="${hex(L.edge)}" stroke-width="7"/>`;
    return { svg: bare(opts) ? s : svg(w, h, s), titleTop: cy + r * 1.15 + 14 };
  }

  /** A wide header: the tape's patterns in panels, two to four depending on width. */
  function header(L, w, h, opts = {}) {
    const R = rng(L.variant + 11), m = L.motifs, id = ider('h', L, opts);
    const motifs = [m.band, m.top, m.window, m.bottom];
    const n = w < 600 ? 2 : w < 1000 ? 3 : 4;
    const cuts = [0]; for (let i = 1; i < n; i++) cuts.push(i / n + (R() - .5) * .14); cuts.push(1);
    let s = `<rect width="${w}" height="${h}" fill="${hex(L.base)}"/>`;
    for (let i = 0; i < n; i++) {
      const x0 = cuts[i] * w, x1 = cuts[i + 1] * w;
      s += zone(R, x0, 0, x1 - x0, h, motifs[i], L, id());
      if (i) s += `<rect x="${x0 - 3}" width="6" height="${h}" fill="${ink}"/>`;
    }
    return bare(opts) ? s : svg(w, h, s, ' preserveAspectRatio="xMidYMid slice"');
  }

  /* Frames: every motif has a strip form. Each strip is drawn in its own coordinates (x along the strip, y = 0 the outer edge),
     laid out from the top-right corner, so a growing frame reveals more of the same pattern. */
  function strips(L, T, opts, kind) {
    const id = ider(kind, L, opts)(), { base, acc } = colours(L), [a, b, c] = acc;
    const r0 = L.variant + 41, r = (i) => rng(r0 + i * 977)();
    const strip = (len, tf, k) => `<g transform="${tf}"><clipPath id="${id}${k}"><rect width="${len}" height="${T}"/></clipPath><g clip-path="url(#${id}${k})">${STRIP[L.motifs.top](len, T, { base, a, b, c }, r)}</g></g>`;
    const cap = (x, y) => `<rect x="${x}" y="${y}" width="${T}" height="${T}" fill="${c}"/><circle cx="${x + T / 2}" cy="${y + T / 2}" r="${T * .3}" fill="${a}"/>`;
    return { strip, cap, T };
  }
  function frame(L, w, h, t = 14, opts = {}) {
    const { strip, cap, T } = strips(L, t, opts, 'fr');
    let s = strip(w, `translate(${w} 0) scale(-1 1)`, 't') + strip(h, `translate(${w} 0) rotate(90)`, 'r')
      + strip(w, `translate(${w} ${h}) scale(-1 -1)`, 'b') + strip(h, 'rotate(90) scale(1 -1)', 'l');
    for (const [x, y] of [[0, 0], [w - T, 0], [0, h - T], [w - T, h - T]]) s += cap(x, y);
    return bare(opts) ? s : svg(w, h, s);
  }
  /** The frame's strip on its own, as a divider. */
  function rule(L, w, t = 14, opts = {}) {
    const { strip, T } = strips(L, t, opts, 'r');
    const s = strip(w, 'translate(0 0)', 'x');
    return bare(opts) ? s : svg(w, T, s);
  }

  return { compose, look, spine, face, header, frame, rule, hex,
    vocabulary: { colours: names, motifs: MOTIFS.slice(), shapes: SHAPES.slice() } };
}
