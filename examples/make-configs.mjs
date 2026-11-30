// Builds examples/label.json, press.json, packaging.json and social.json with the constructors and writes them as plain data: node examples/make-configs.mjs
import { writeFileSync } from 'node:fs';
import { split, fill, solid, over, cutout, box, text, border, layers, ground, concentric, shape, line, repeat, row, rays, turn, ref, anchor, subdivide, cycle, cycleBy, pick, range, chance, once, param } from '../src/index.js';
import { compact } from '../cli/json.js';
const out = (name, config) => writeFileSync(new URL(`./${name}.json`, import.meta.url), compact(JSON.parse(JSON.stringify(config))) + '\n');

// the label's own patterns: none from the shared catalogue, so its sleeves can't be mistaken for another style's
const ring3 = cycle('a', 'b', 'c');
out('label', {
  palette: {
    colours: { burnt: '#c8501e', mustard: '#e3a21a', chocolate: '#4a2c1d', cream: '#f2e6cf', avocado: '#7b8a2a', teal: '#1f6f6b', plum: '#6b2d4a', tan: '#c99a6b', denim: '#2f5d8a', sky: '#9cc3cf', pink: '#e59a8c', brick: '#a8322a', forest: '#2e4a2c' },
    loud: ['burnt', 'mustard', 'teal', 'denim', 'brick'],
    ink: '#2a1a12',
    fixed: { vinyl: '#161412', groove: '#2c2926', paper: '#f4ecd8' },
  },
  fonts: { anton: 'fonts/Anton-Regular.ttf' },
  patterns: ['rainbow', 'fan', 'arches', 'wave', 'petals', 'field', 'grille', 'grooves'],
  // stripes only ever fill the block above the type, and nothing else does
  roles: { primary: ['rainbow', 'fan', 'arches', 'wave', 'petals', 'field'], secondary: ['grille'], grooves: ['grooves'] },
  recipes: {
    // rings from a bottom corner or the middle of the bottom edge
    rainbow: layers(ground('base'), concentric({ at: [once(pick(0, .5, 1)), 1], from: 'cover', step: once(range(.1, .18)) }, shape('circle', { colour: cycle('a', 'b', 'c', 'base') }))),
    // rays from a bottom corner, in three colours
    fan: layers(ground('base'), rays({ at: [once(pick(0, 1)), 1], count: once(pick(28, 36, 44)), from: once(range(0, 10)), colour: ring3 })),
    // rows of arches, each row its own colour
    arches: layers(ground('base'), repeat({ lattice: once(pick('rect', 'brick')), across: once(pick(2, 3)), aspect: 1.1 }, shape('arch', { colour: cycleBy('j', 'a', 'b', 'c') }))),
    // semicircles alternately up and down, so the rows interlock as waves
    wave: layers(ground('a'), repeat({ lattice: 'rect', across: once(pick(2, 3)), aspect: .5 }, shape('semi', { stretch: true, rotate: cycleBy('i+j', 0, 180), colour: cycleBy('j', 'b', 'c') }))),
    // large quarter circles turning from cell to cell
    petals: layers(ground('base'), repeat({ lattice: 'square', across: once(pick(2, 3)) }, shape('quarter', { rotate: cycleBy('i+j', 0, 90, 180, 270), colour: cycleBy('i', 'a', 'b', 'c') }))),
    // two to four large blocks of colour
    field: subdivide({ depth: 2, min: 1, ratio: once(range(.3, .7)), stop: chance(.25) }, ground(cycle('a', 'b', 'c', 'base'))),
    // stripes, for the block above the type
    grille: layers(ground('b'), row({ size: once(pick(.1, .14)) }, ground(cycle(null, 'a')))),
    grooves: layers(ground('vinyl'), concentric({ from: 'cover', step: .018 }, shape('circle', { strokeWidth: .004, colour: 'groove' }))),
  },
  layouts: {
    // the pattern beside a label panel: stripes above, the title and artist below, ruled in ink; the panel sits left or right
    sleeve: (() => {
      const type = split('y', [
        ['*', text({ field: 'title', font: 'anton', size: .2, lines: 4, valign: 'bottom', case: 'upper' })],
        [.3, text({ field: 'artist', font: 'anton', size: .3, lines: 2, leading: 1.05, valign: 'bottom', case: 'upper' })],
      ]);
      const panel = split('y', [[.4, fill('secondary')], ['*', over(solid('paper'), box({ at: [.1, .08], size: [.8, .84] }, type))]], { rule: 6 });
      return {
        right: split('x', [[.6, fill('primary')], ['*', panel]], { rule: 6 }),
        left: split('x', [[.4, panel], ['*', fill('primary')]], { rule: 6 }),
      };
    })(),
    disc: over(
      cutout({ shape: 'circle', size: 1, colour: 'vinyl' }),
      cutout({ shape: 'circle', size: .97 }, fill('grooves')),
      cutout({ shape: 'circle', size: .38 }, fill('primary')),
      cutout({ shape: 'circle', size: .27, colour: 'paper' }),
      // the title and artist stay inside the paper label: each box fits the circle's width at its height
      box({ at: [.4, .405], size: [.2, .08] }, text({ field: 'title', font: 'anton', size: .4, lines: 2, align: 'centre', valign: 'bottom', case: 'upper' })),
      box({ at: [.41, .525], size: [.18, .045] }, text({ field: 'artist', font: 'anton', size: .45, lines: 2, align: 'centre', case: 'upper' })),
      cutout({ shape: 'circle', size: .022, colour: 'vinyl' }),
    ),
  },
  sizes: { sleeve: [600, 600], disc: [600, 600] },
});

// the press's mark: an ant in side view, one silhouette in shape commands. Every sub-path winds the same way,
// so the overlapping parts join under the nonzero fill rule
const ant = (() => {
  const r = (n) => Math.round(n * 1000) / 1000;
  const circle = (cx, cy, rad) => [['M', r(cx - rad), r(cy)], ['A', rad, 0, 1, r(cx + rad), r(cy)], ['A', rad, 0, 1, r(cx - rad), r(cy)], ['Z']];
  const stroke = (points, w) => points.slice(1).flatMap(([x1, y1], i) => {
    const [x0, y0] = points[i], len = Math.hypot(x1 - x0, y1 - y0), nx = (-(y1 - y0) / len) * w / 2, ny = ((x1 - x0) / len) * w / 2;
    let q = [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]];
    if (q.reduce((sum, [ax, ay], k) => { const [bx, by] = q[(k + 1) % 4]; return sum + ax * by - bx * ay; }, 0) < 0) q = q.reverse();
    return [['M', r(q[0][0]), r(q[0][1])], ...q.slice(1).map(([x, y]) => ['L', r(x), r(y)]), ['Z']];
  });
  return [
    ...circle(-.25, .02, .18), ...circle(-.04, .05, .055), ...circle(.09, .02, .1), ...circle(.28, -.05, .095),   // abdomen, waist, thorax, head
    ...stroke([[.05, .07], [-.04, .19], [-.16, .3]], .045), ...stroke([[.09, .08], [.08, .2], [.04, .31]], .045), ...stroke([[.13, .07], [.21, .19], [.3, .3]], .045),
    ...stroke([[.31, -.12], [.35, -.27], [.46, -.31]], .036), ...stroke([[.26, -.13], [.27, -.28], [.36, -.36]], .036),
  ];
})();

// two inks per book: every pattern is two constructions, one per ink, whose interference is the picture
const rings = (at, step, colour) => concentric({ at, from: 'cover', step }, shape('circle', { strokeWidth: step * .38, colour }));
const stripes = (angle, size, colour) => turn(angle, row({ size }, ground(cycle(null, colour))));
out('press', {
  accents: 1,
  palette: {
    colours: { blue: '#0a6fbd', federal: '#3d5588', red: '#ef4f5c', teal: '#00838a', green: '#00a05a', orange: '#ff6c2f', purple: '#765ba7', burgundy: '#914e72', black: '#222222' },
    loud: ['red', 'orange', 'green'],
    ink: '#222222',
    fixed: { paper: '#f5f2ea' },
  },
  rules: { minContrast: 1.3 },
  fonts: { gloock: 'fonts/Gloock-Regular.ttf' },
  userShapes: { ant },
  patterns: ['moire', 'lines', 'rays', 'squares', 'ring-lines', 'targets', 'target-cell'],
  roles: { primary: ['moire', 'lines', 'rays', 'squares', 'ring-lines', 'targets'] },
  recipes: {
    // two ring systems from different centres
    moire: layers(rings([.5, .4], .026, 'base'), rings([once(pick(.1, .9)), once(range(.75, 1))], .03, 'a')),
    // two fields of fine stripes a few degrees apart
    lines: layers(stripes(once(range(-30, 30), 'la'), .016, 'base'), turn(once(range(-30, 30), 'la'), stripes(once(pick(-8, -6, -4, 4, 6, 8)), .016, 'a'))),
    // two dense fans of rays from different points
    rays: layers(rays({ at: [once(range(.2, .8)), -.1], count: 140, colour: cycle('base', null) }), rays({ at: [once(pick(-.1, 1.1)), once(range(.6, 1.1))], count: 120, colour: cycle('a', null) })),
    // two sets of concentric squares, the second turned
    squares: layers(
      concentric({ at: [.5, .4], from: 'cover', step: .03 }, shape('square', { strokeWidth: .012, colour: 'base' })),
      concentric({ at: [once(range(.3, .7)), once(range(.5, .8))], from: 'cover', step: .034 }, shape('square', { strokeWidth: .013, rotate: once(pick(8, 12, 45)), colour: 'a' }))),
    // rings in one ink over fine stripes in the other
    'ring-lines': layers(stripes(once(pick(0, 90, 45)), .016, 'a'), rings([once(range(.25, .75)), once(range(.3, .7))], .03, 'base')),
    // recursive targets in the first ink under a ring system in the second
    targets: layers(ref('target-cell', { depth: 4 }), rings([.5, .4], .028, 'a')),
    'target-cell': repeat({ lattice: 'square', across: 2 }, layers(
      ground('paper'),
      concentric({ from: .48, step: .1, count: 5 }, shape('circle', { strokeWidth: .04, colour: 'base' })),
      ref('target-cell', { depth: 4, when: chance(.45) }))),
  },
  layouts: {
    // a paper disc on the pattern; the title centred in the disc at one size on every book, the author on a fixed line below
    cover: over(solid('paper'), fill('primary'),
      cutout({ shape: 'circle', at: [.5, .4], size: .72, colour: 'paper' }),
      box({ at: [.19, 170 / 600], size: [.62, .2] }, text({ field: 'title', font: 'gloock', size: .225, lines: 2, align: 'centre', valign: 'middle', leading: 1.08, colour: 'base' })),
      box({ at: [.24, 314 / 600], size: [.52, 28 / 600] }, text({ field: 'author', font: 'gloock', size: .62, lines: 1, align: 'centre', valign: 'top', colour: 'a' }))),
    // the title from the top, the author towards the foot, the ant at the foot
    spine: over(solid('paper'), split('y', [
      ['*', text({ field: 'title', font: 'gloock', size: .36, lines: 1, rotate: 90, valign: 'middle', pad: .18, colour: 'base' })],
      [.26, text({ field: 'author', font: 'gloock', size: .3, lines: 1, rotate: 90, valign: 'middle', align: 'right', pad: .18, colour: 'a' })],
      [.13, cutout({ shape: 'ant', size: .62, colour: 'base' })],
    ])),
  },
  sizes: { cover: [400, 600], spine: [70, 600] },
});

// a bouldering magazine: holds bolted to a wall, the title on a route tag, each post drawn in several formats from one design
const social = (() => {
  const pebble = (r) => [['M', -.5 + r, -.5], ['L', .5 - r, -.5], ['A', r, 0, 1, .5, -.5 + r], ['L', .5, .5 - r], ['A', r, 0, 1, .5 - r, .5],
    ['L', -.5 + r, .5], ['A', r, 0, 1, -.5, .5 - r], ['L', -.5, -.5 + r], ['A', r, 0, 1, -.5 + r, -.5], ['Z']];
  // holds in the unit box: a pill-shaped crimp, a dome sloper, a wedge pinch; and a rounded tile for the photo
  const userShapes = {
    crimp: [['M', -.36, -.14], ['L', .36, -.14], ['A', .14, 0, 1, .36, .14], ['L', -.36, .14], ['A', .14, 0, 1, -.36, -.14], ['Z']],
    sloper: [['M', -.5, .22], ['A', .62, 0, 1, .5, .22], ['Z']],
    pinch: [['M', -.22, -.42], ['L', .22, -.42], ['A', .2, 0, 1, .3, -.06], ['L', .14, .36], ['A', .16, 0, 1, -.14, .36], ['L', -.3, -.06], ['A', .2, 0, 1, -.22, -.42], ['Z']],
    tile: pebble(.14),
  };
  // a hold: the shape, turned, with its bolt through the middle
  const hold = (size, opts = {}) => ({ ...layers(
    shape(pick('crimp', 'sloper', 'pinch', 'sloper', 'pinch'), { size, rotate: pick(0, 30, 90, 150, 210, 270, 330), colour: 'a' }),
    shape('circle', { size: .07, colour: 'c' })), ...opts });
  const bolts = (across) => repeat({ lattice: 'square', across }, shape('circle', { size: .1, colour: 'c' }));
  // the route tag: a white card with a stripe in the route's colour, the title, and the site's name
  const tag = (titleSize = .26, site = .1) => over(solid('paper'), split('y', [
    [.09, solid('a')],
    ['*', box({ at: [.08, .13], size: [.84, .76] }, split('y', [
      ['*', text({ field: 'title', font: 'barlow', size: titleSize, lines: 4, leading: 1.06, colour: 'ink' })],
      [.11, anchor('gap')],
      [site, text({ field: 'site', font: 'barlow', size: .9, lines: 1, valign: 'bottom', colour: 'ink' })],
    ]))],
  ]));
  // the photo, when the post has one, in duotone from ink to the first accent that stands off it
  const photo = (at, size) => ({ ...cutout({ shape: 'tile', at, size, duotone: ['ink', ['a', 'b', 'c']] }, fill('photo')), when: param('photo', false) });
  return {
    userShapes,
    palette: {
      colours: { blue: '#2b4cff', pink: '#ff3d8b', lime: '#c6f432', tangerine: '#ff7a1a', violet: '#7a3cff', cyan: '#2fd3f0', night: '#14141f', white: '#ffffff', yellow: '#ffd23f', green: '#16c172', stone: '#d9dbe3' },
      loud: ['blue', 'pink', 'tangerine', 'violet', 'green'],
      ink: '#14141f',
      fixed: { paper: '#ffffff' },
    },
    rules: { minContrast: 1.6 },
    fonts: { barlow: 'fonts/Barlow-Black.ttf' },
    patterns: ['route', 'volumes', 'panels', 'macro', 'blank', 'badge'],
    roles: { primary: ['route', 'volumes', 'panels', 'macro'], photo: ['blank'], mark: ['badge'] },
    recipes: {
      // a wall of bolt holes with one route set on it, every hold in the route's colour
      route: layers(ground('base'), bolts(once(pick(7, 9))), repeat({ lattice: 'brick', across: once(pick(4, 5)) }, hold(range(.5, .8), { when: chance(.8) }))),
      // faceted volumes bolted to the wall
      volumes: layers(ground('base'), repeat({ lattice: 'tri', across: once(pick(1, 2)) }, shape('triangle', { at: [.5, .5], stretch: true, colour: pick('base', 'a', 'b', 'base') })), bolts(8)),
      // plywood boards, alternately coloured, under one grid of holes, with a few holds
      panels: layers(ground('base'), turn(0, row({ size: once(pick(.25, .34)) }, ground(cycle(null, 'b')))), bolts(once(pick(8, 12))),
        repeat({ lattice: 'brick', across: 3 }, hold(range(.4, .6), { when: chance(.35) }))),
      // big holds close up, all on one route
      macro: layers(ground('base'), bolts(12), repeat({ lattice: 'hex', across: once(pick(2, 3)) }, hold(range(.6, .9), { when: chance(.8) }))),
      // the photo's role: a plain ground, shown only when a post has no photo
      blank: ground('a'),
      // the mark: a grid of bolt holes
      badge: layers(ground('base'), repeat({ lattice: 'square', across: 5 }, shape('circle', { size: .12, colour: 'c' }))),
    },
    layouts: {
      card: over(fill('primary'), photo([.775, .5], .76), box({ at: [.05, .09], size: [.5, .82] }, tag())),
      square: over(fill('primary'), photo([.67, .31], .5), box({ at: [.07, .5], size: [.64, .43] }, tag())),
      story: over(fill('primary'), photo([.5, .29], .76), box({ at: [.08, .58], size: [.84, .32] }, tag(.26, .08))),
      banner: over(fill('primary'), photo([.8, .5], .8), box({ at: [.03, .1], size: [.42, .8] }, tag(.26, .12))),
      // the mark: the initial, white, on the wall's grid of holes
      mark: over(fill('mark'), box({ at: [.2, .18], size: [.6, .64] }, text({ field: 'initial', font: 'barlow', size: 1, lines: 1, align: 'centre', valign: 'middle', colour: 'paper' }))),
    },
    sizes: { card: [1200, 630], square: [1080, 1080], story: [1080, 1920], banner: [1500, 500], mark: [200, 200] },
  };
})();
out('social', social);
// tea cartons for a blender: one design per tea, drawn into every face and flap of a reverse tuck end carton.
// Every pattern sits on a lattice with a 12 px cell. Every face edge is a multiple of four cells and every pattern repeats
// every two or four cells, so a pattern runs on unbroken across the folds.
const packaging = (() => {
  const W = 240, H = 384, D = 144, TUCK = 48, DUST = 48, GLUE = 48, CELL = 12;
  const BAND = [192, 336];   // the paper band round the four walls, in px from the top
  // the mark: a sun on a horizon, with its reflection
  const mark = [
    ['M', -.4, .06], ['A', .4, 0, 1, .4, .06], ['Z'],
    ['M', -.5, .17], ['L', .5, .17], ['L', .5, .23], ['L', -.5, .23], ['Z'],
    ['M', -.28, .33], ['L', .28, .33], ['L', .28, .39], ['L', -.28, .39], ['Z'],
  ];
  const leaf = [['M', 0, -.5], ['A', .8, 0, 1, 0, .5], ['A', .8, 0, 1, 0, -.5], ['Z']];
  // lattices: square cells; columns one cell wide and 64 tall; rows one cell deep and 64 wide (for lines the length of a face)
  const grid = (kid) => layers(ground('base'), repeat({ lattice: 'square', cell: CELL }, kid));
  const cols = (...kids) => repeat({ lattice: 'rect', cell: CELL, aspect: 64 }, layers(...kids));
  const rows = (...kids) => repeat({ lattice: 'rect', cell: 64 * CELL, aspect: 1 / 64 }, layers(...kids));
  const v = (x, width, opts = {}) => line([[x, -32], [x, 32]], { colour: 'a', width, ...opts });
  const h = (y, width, opts = {}) => line([[-32, y], [32, y]], { colour: 'a', width, ...opts });
  const ln = (points, width, opts = {}) => line(points, { colour: 'a', width, ...opts });
  const every = (by, n) => cycleBy(by, true, ...Array(n - 1).fill(false));
  const stitch = { dash: [.44, .56], dashOffset: .72 };   // dashes centred on each cell's edge
  // a text region in px of a fw × fh face; the region's top is the cap top of the first line
  const T = (fw, fh) => (field, x, y, w, cap, opts = {}) => {
    const lines = opts.lines ?? 1, lead = opts.leading ?? 1.25, ht = cap * (1 + (lines - 1) * lead * 1.42) + 1;
    return box({ at: [x / fw, y / fh], size: [w / fw, ht / fh] }, text({ field, font: 'albert', size: cap / ht, leading: lead, colour: 'ink', ...opts, lines }));
  };
  const at = (fw, fh) => (x, y, w, ht, kid) => box({ at: [x / fw, y / fh], size: [w / fw, ht / fh] }, kid);
  const band = (fw, fh, ...kids) => over(at(fw, fh)(0, BAND[0], fw, BAND[1] - BAND[0], solid('paper')), ...kids);
  const f = T(W, H), fa = at(W, H), s = T(D, H), l = T(W, D), la = at(W, D);
  const flap = fill('primary', { strip: false });
  return {
    accents: 1,
    palette: {
      colours: { stone: '#cdc8bd', sage: '#a8b79d', slate: '#7f92a7', rose: '#dbb6aa', oat: '#e3d6bb', pine: '#34503f', navy: '#29374d', rust: '#ad5739' },
      ink: '#1f2321',
      fixed: { paper: '#f7f4ee', kraft: '#c2a47c' },
    },
    rules: { minContrast: 1.4 },
    fonts: { albert: 'fonts/AlbertSans.ttf' },
    userShapes: { mark, leaf },
    patterns: ['graph', 'stitch', 'weave', 'screen', 'leaves', 'pinstripe', 'pane', 'hatch'],
    recipes: {
      // graph paper: a hairline every cell, a heavier line every fourth
      graph: layers(ground('base'), rows(h(-.5, cycleBy('j', .13, .05, .05, .05))), cols(v(-.5, cycleBy('i', .13, .05, .05, .05)))),
      // running stitch, as in sashiko: dashed lines along every cell edge
      stitch: layers(ground('base'), rows(h(-.5, .1, stitch)), cols(v(-.5, .1, stitch))),
      // basket weave: three short strokes per cell, across in one cell and down in the next. Each stroke is a dash of a line the
      // length of the face: dashes .72 of a cell long, two cells apart, offset by a cell from row to row and column to column
      weave: layers(ground('base'),
        rows(...[-.26, 0, .26].map((y) => h(y, .08, { dash: [.72, 1.28], dashOffset: cycleBy('j', 1.86, .86) }))),
        cols(...[-.26, 0, .26].map((x) => v(x, .08, { dash: [.72, 1.28], dashOffset: cycleBy('i', .86, 1.86) })))),
      // a dot screen, large and small dots alternating
      screen: grid(shape('circle', { size: cycleBy('i+j', .36, .14), colour: 'a' })),
      // leaves on the diagonals, turned one way and the other row by row
      leaves: grid(shape('leaf', { size: .78, rotate: cycleBy('j', 40, -40), colour: 'a', when: cycleBy('i+j', true, false) })),
      // a pair of pinstripes every second cell
      pinstripe: layers(ground('base'), cols(v(-.5, .06, { when: every('i', 2) }), v(-.34, .06, { when: every('i', 2) }))),
      // windowpane check: double hairlines every fourth cell, both ways
      pane: layers(ground('base'), rows(h(-.5, .06, { when: every('j', 4) }), h(-.3, .06, { when: every('j', 4) })),
        cols(v(-.5, .06, { when: every('i', 4) }), v(-.3, .06, { when: every('i', 4) }))),
      // fine hatching at 45°
      hatch: grid(ln([[-.56, .56], [.56, -.56]], .06)),
    },
    layouts: {
      // the front: the mark, brand and weight, then the tea's name, kind, origin and notes on the band
      front: over(fill('primary'), band(W, H,
        fa(20, 207, 14, 14, cutout({ shape: 'mark', size: 1, colour: 'ink' })),
        f('brand', 40, 211, 100, 6.5, { tracking: .06 }),
        f('weight', 140, 211, 80, 6.5, { align: 'right' }),
        f('name', 20, 240, 200, 17, { lines: 2, leading: 1.08 }),
        f('kind', 20, 294, 200, 6.5), f('origin', 20, 306, 200, 6.5), f('notes', 20, 318, 200, 6.5))),
      // the back: the mark and a short statement
      back: over(fill('primary'), band(W, H,
        fa(110, 208, 20, 20, cutout({ shape: 'mark', size: 1, colour: 'ink' })),
        f('about', 40, 270, 160, 5.5, { lines: 2, leading: 1.5, align: 'centre' }),
        f('brand', 40, 318, 160, 5.5, { align: 'centre', tracking: .06 }))),
      // the right wall: the name and how to brew it
      sideR: over(fill('primary'), band(D, H,
        s('name', 16, 208, 112, 9, { lines: 2, leading: 1.1 }), s('kind', 16, 240, 112, 5.5),
        s('dose', 16, 294, 112, 5.5), s('temp', 16, 306, 112, 5.5), s('time', 16, 318, 112, 5.5))),
      // the left wall: ingredients and maker
      sideL: over(fill('primary'), band(D, H,
        s('ingredients', 16, 208, 112, 5.5, { lines: 3, leading: 1.5 }), s('maker', 16, 318, 112, 5.5))),
      // the lid: the mark on a paper roundel
      lid: over(fill('primary'), cutout({ shape: 'circle', size: 64 / D, colour: 'paper' }), cutout({ shape: 'mark', size: 28 / D, colour: 'ink' })),
      // the base: batch and date on a paper panel
      base: over(fill('primary'), la(60, 48, 120, 48, solid('paper')),
        l('batch', 66, 62, 108, 5.5, { align: 'centre' }), l('best', 66, 76, 108, 5.5, { align: 'centre' })),
      // the flaps: the pattern alone. Their die-cut outlines are drawn by the page
      tuck: flap, dust: flap, glue: flap,
    },
    sizes: { front: [W, H], back: [W, H], sideL: [D, H], sideR: [D, H], lid: [W, D], base: [W, D], tuck: [W, TUCK], dust: [D, DUST], glue: [GLUE, H] },
  };
})();
out('packaging', packaging);
console.log('written');
