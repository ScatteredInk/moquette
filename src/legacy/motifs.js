// The ten motifs from the prototype. Each has a fill (for a rectangle) and a strip (for frames and rules).
// These are the first generator's whole vocabulary; the composer is meant to express them in a richer grammar.

export const MOTIFS = ['bands', 'circle', 'rings', 'zigzag', 'checker', 'sunset', 'diagonal', 'quarters', 'dots', 'split'];

const rect = (X, Y, W, H, f) => `<rect x="${X}" y="${Y}" width="${W}" height="${H}" fill="${f}"/>`;
const circ = (X, Y, r, f) => `<circle cx="${X}" cy="${Y}" r="${r}" fill="${f}"/>`;
const poly = (pts, f) => `<polygon points="${pts.map((p) => p.join(',')).join(' ')}" fill="${f}"/>`;
const quarter = (cx, cy, dx, dy, r, f) => `<path d="M${cx} ${cy}L${cx + dx * r} ${cy}A${r} ${r} 0 0 ${dx * dy > 0 ? 1 : 0} ${cx} ${cy + dy * r}Z" fill="${f}"/>`;

/** fill(R, x, y, w, h, { base, acc: [a, b, c] }) → SVG */
export const FILL = {
  bands(R, x, y, w, h, { base, acc: [a, b, c] }) {
    const col = (i) => [a, b, c, base][i % 4];
    let s = '', yy = y, k = 0;
    while (yy < y + h) { const bh = h * (.08 + R() * .26); s += rect(x, yy, w, bh + 1, col(k++)); yy += bh; }
    return s;
  },
  circle(R, x, y, w, h, { base, acc: [a, b, c] }) {
    let s = rect(x, y, w, h, R() < .5 ? base : b);
    const r = Math.max(w, h * .4) * (.55 + R() * .45), cx = x + w * R(), cy = y + h * (.3 + R() * .4);
    s += circ(cx, cy, r, a);
    if (R() < .6) s += circ(cx, cy, r * .45, c);
    return s;
  },
  rings(R, x, y, w, h, { base, acc: [a, b, c] }) {
    const col = (i) => [a, b, c, base][i % 4];
    const cx = x + w * (R() < .5 ? .5 : R()), cy = y + h * (.2 + R() * .6);
    let s = '', r = Math.hypot(w, h), k = 0;
    while (r > 2) { s += circ(cx, cy, r, col(k++)); r -= Math.max(w, 30) * (.12 + R() * .12); }
    return s;
  },
  zigzag(R, x, y, w, h, { acc: [a, b, c] }) {
    const n = 2 + Math.floor(R() * 3), tw = w / n, th = tw * (.6 + R() * .7);
    let s = rect(x, y, w, h, b), k = 0;
    for (let yy = y; yy < y + h; yy += th) { const f = k++ % 2 ? a : c; for (let i = 0; i < n; i++) s += poly([[x + i * tw, yy + th], [x + (i + .5) * tw, yy], [x + (i + 1) * tw, yy + th]], f); }
    return s;
  },
  checker(R, x, y, w, h, { base, acc: [a, b] }) {
    const n = 2 + Math.floor(R() * 3), sq = w / n;
    let s = rect(x, y, w, h, base === a ? b : base), r0 = 0;
    for (let yy = y; yy < y + h; yy += sq, r0++) for (let i = 0; i < n; i++) if ((i + r0) % 2) s += rect(x + i * sq, yy, sq, sq, a);
    return s;
  },
  sunset(R, x, y, w, h, { base, acc: [a, b, c] }) {
    const col = (i) => [a, b, c, base][i % 4];
    const cx = x + w / 2, cy = y + h;
    let s = rect(x, y, w, h, c), r = Math.max(w * 1.1, h * 1.05), k = 0;
    while (r > 4) { s += circ(cx, cy, r, col(k++)); r -= Math.max(w, 30) * (.14 + R() * .1); }
    return s;
  },
  diagonal(R, x, y, w, h, { acc: [a, b] }) {
    let s = rect(x, y, w, h, b);
    const sw = Math.max(w, 30) * (.16 + R() * .2), dir = R() < .5 ? 1 : -1;
    for (let i = -h - sw; i < w + h; i += sw * 2) {
      s += poly(dir > 0 ? [[x + i, y + h], [x + i + sw, y + h], [x + i + sw + h, y], [x + i + h, y]] : [[x + i, y], [x + i + sw, y], [x + i + sw + h, y + h], [x + i + h, y + h]], a);
    }
    return s;
  },
  quarters(R, x, y, w, h, { base, acc: [a, b] }) {
    const n = 1 + Math.floor(R() * 3), sq = w / n;
    let s = rect(x, y, w, h, base);
    for (let yy = y; yy < y + h; yy += sq) for (let i = 0; i < n; i++) {
      const k = Math.floor(R() * 4), cx = x + i * sq + (k % 2) * sq, cy = yy + (k > 1 ? sq : 0);
      s += quarter(cx, cy, k % 2 ? -1 : 1, k > 1 ? -1 : 1, sq, R() < .5 ? a : b);
    }
    return s;
  },
  dots(R, x, y, w, h, { acc: [a, b] }) {
    const n = 2 + Math.floor(R() * 2), sq = w / n;
    let s = rect(x, y, w, h, b);
    for (let yy = y; yy < y + h; yy += sq) for (let i = 0; i < n; i++) s += circ(x + (i + .5) * sq, yy + sq / 2, sq * .32, a);
    return s;
  },
  split(R, x, y, w, h, { acc: [a, b, c] }) {
    let s = rect(x, y, w, h, a);
    s += poly(R() < .5 ? [[x, y], [x + w, y], [x, y + h]] : [[x + w, y], [x + w, y + h], [x, y + h]], b);
    s += circ(x + w * (.3 + R() * .4), y + h * (.3 + R() * .4), Math.min(w, h) * .22, c);
    return s;
  },
};

/** strip(L, T, { base, a, b, c }, r) → SVG; r(i) gives the i-th unit a stable random number */
export const STRIP = {
  bands(L, T, P, r) { const col = (i) => [P.a, P.b, P.c, P.base][i % 4]; let s = '', x = 0, i = 0; while (x < L) { const n = T * (1 + Math.floor(r(i) * 4)); s += rect(x, 0, n + .5, T, col(i)); x += n; i++; } return s; },
  circle(L, T, P) { let s = rect(0, 0, L, T, P.base); for (let i = 0, x = T * .7; x < L + T; i++, x += T * 1.4) s += circ(x, T / 2, T * .4, i % 2 ? P.b : P.a); return s; },
  rings(L, T, P) { let s = rect(0, 0, L, T, P.base); for (let x = T * .7; x < L + T; x += T * 1.3) s += circ(x, T / 2, T * .45, P.a) + circ(x, T / 2, T * .22, P.b); return s; },
  zigzag(L, T, P) { let s = rect(0, 0, L, T, P.b); for (let x = 0; x < L + T; x += T) s += poly([[x, T], [x + T / 2, 0], [x + T, T]], P.a); return s; },
  checker(L, T, P) { const h = T / 2; let s = ''; for (let i = 0, x = 0; x < L; i++, x += h) s += rect(x, 0, h + .3, h, i % 2 ? P.a : P.base) + rect(x, h, h + .3, h, i % 2 ? P.base : P.a); return s; },
  sunset(L, T, P) { let s = rect(0, 0, L, T, P.c); for (let i = 0, x = T / 2; x < L + T; i++, x += T) s += circ(x, 0, T * .5, i % 2 ? P.b : P.a) + circ(x, 0, T * .25, P.base); return s; },
  diagonal(L, T, P) { let s = rect(0, 0, L, T, P.b); for (let x = -T; x < L + T; x += T * .9) s += poly([[x, T], [x + T * .45, T], [x + T * 1.45, 0], [x + T, 0]], P.a); return s; },
  quarters(L, T, P) {
    let s = rect(0, 0, L, T, P.base);
    for (let i = 0, x = 0; x < L; i++, x += T) {
      const k = i % 4, cx = x + (k === 1 || k === 2 ? T : 0), cy = k > 1 ? T : 0;
      s += quarter(cx, cy, cx > x ? -1 : 1, cy > 0 ? -1 : 1, T, i % 2 ? P.a : P.b);
    }
    return s;
  },
  dots(L, T, P) { let s = rect(0, 0, L, T, P.b); for (let i = 0, x = T / 4; x < L + T; i++, x += T / 2) s += circ(x, i % 2 ? T * .72 : T * .28, T * .16, P.a); return s; },
  split(L, T, P) { let s = ''; for (let i = 0, x = 0; x < L; i++, x += T) s += rect(x, 0, T + .3, T, P.a) + poly(i % 2 ? [[x, 0], [x + T, 0], [x, T]] : [[x + T, 0], [x + T, T], [x, T]], P.b); return s; },
};
