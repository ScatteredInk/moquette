// Builds examples/label.json, press.json and social.json with the constructors and writes them as plain data: node examples/make-configs.mjs
import { writeFileSync } from 'node:fs';
import { split, fill, solid, over, cutout, box, text, border, layers, ground, concentric, shape, repeat, row, rays, turn, ref, anchor, subdivide, cycle, cycleBy, pick, range, chance, once, param } from '../src/index.js';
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
    grooves: layers(ground('vinyl'), concentric({ from: 'cover', step: .018 }, shape('circle', { outline: .004, colour: 'groove' }))),
  },
  layouts: {
    // the pattern beside a label panel: stripes above, the title and artist below, ruled in ink; the panel sits left or right
    sleeve: (() => {
      const type = split('y', [
        ['*', text({ field: 'title', font: 'anton', size: .2, lines: 4, valign: 'bottom', case: 'upper' })],
        [.3, text({ field: 'artist', font: 'anton', size: .3, lines: 2, leading: 1.05, valign: 'bottom', case: 'upper' })],
      ]);
      const panel = split('y', [[.4, fill('secondary')], ['*', over(solid('paper'), box({ at: [.1, .08], size: [.8, .84] }, type))]], { rules: 6 });
      return {
        right: split('x', [[.6, fill('primary')], ['*', panel]], { rules: 6 }),
        left: split('x', [[.4, panel], ['*', fill('primary')]], { rules: 6 }),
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
const rings = (at, step, colour) => concentric({ at, from: 'cover', step }, shape('circle', { outline: step * .38, colour }));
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
  patterns: ['moire', 'lines', 'rays', 'squares', 'ring-lines', 'targets', 'target'],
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
      concentric({ at: [.5, .4], from: 'cover', step: .03 }, shape('square', { outline: .012, colour: 'base' })),
      concentric({ at: [once(range(.3, .7)), once(range(.5, .8))], from: 'cover', step: .034 }, shape('square', { outline: .013, rotate: once(pick(8, 12, 45)), colour: 'a' }))),
    // rings in one ink over fine stripes in the other
    'ring-lines': layers(stripes(once(pick(0, 90, 45)), .016, 'a'), rings([once(range(.25, .75)), once(range(.3, .7))], .03, 'base')),
    // recursive targets in the first ink under a ring system in the second
    targets: layers(ref('target', { depth: 4 }), rings([.5, .4], .028, 'a')),
    target: repeat({ lattice: 'square', across: 2 }, layers(
      ground('paper'),
      concentric({ from: .48, step: .1, count: 5 }, shape('circle', { outline: .04, colour: 'base' })),
      ref('target', { depth: 4, when: chance(.45) }))),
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

// a bouldering magazine: holds bolted to a wall, the title on a route tag, each post drawn in four formats from one look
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
console.log('written');
