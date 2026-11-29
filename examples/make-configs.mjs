// Builds examples/label.json, press.json and social.json with the constructors and writes them as plain data: node examples/make-configs.mjs
import { writeFileSync } from 'node:fs';
import { split, fill, solid, over, cutout, box, text, border, layers, ground, concentric, shape, repeat, row, rays, subdivide, cycle, cycleBy, pick, range, chance, once } from '../src/index.js';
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

out('press', {
  palette: {
    colours: { oxblood: '#7a2430', forest: '#2f5a3e', ochre: '#c58b2b', slate: '#4b5a6b', rose: '#d99a8f', sand: '#d8c7a1', ink: '#23262e', sage: '#9aae8f' },
    loud: ['oxblood', 'ochre'],
    ink: '#1d1d1f',
    fixed: { paper: '#f6f1e6' },
  },
  fonts: { caslon: 'fonts/LibreCaslonDisplay-Regular.ttf' },
  shapes: ['quarter', 'semi', 'diamond'],
  patterns: ['stripes', 'checker', 'dots', 'scales', 'herringbone', 'asanoha', 'shippo', 'seigaiha', 'tiles', 'truchet'],
  layouts: {
    // the series' constant: an ivory title plate, ruled top and bottom, on each book's own pattern
    cover: over(
      fill('primary'),
      box({ at: [.1, .36], size: [.8, .34] }, over(
        solid('paper'),
        box({ at: [0, .07], size: [1, .02] }, solid('ink')),
        box({ at: [0, .91], size: [1, .02] }, solid('ink')),
        split('y', [[.66, text({ field: 'title', font: 'caslon', size: .34, lines: 2, align: 'centre', valign: 'bottom', pad: .06, colour: 'ink' })],
          ['*', text({ field: 'author', font: 'caslon', size: .3, lines: 1, align: 'centre', valign: 'top', pad: .05, colour: 'ink', case: 'upper', tracking: .08 })]]),
      )),
    ),
    spine: split('y', [
      [.13, fill('primary')],
      ['*', over(solid('paper'), text({ field: 'title', font: 'caslon', size: .46, lines: 1, rotate: 90, valign: 'middle', pad: .12, colour: 'ink' }))],
      [.1, fill('primary')],
    ], { rules: 2 }),
  },
  sizes: { cover: [400, 600], spine: [70, 600] },
});

out('social', {
  palette: {
    colours: { blue: '#2b4cff', pink: '#ff3d8b', lime: '#c6f432', tangerine: '#ff7a1a', violet: '#7a3cff', cyan: '#2fd3f0', night: '#14141f', white: '#ffffff' },
    loud: ['blue', 'pink', 'tangerine', 'violet'],
    ink: '#14141f',
  },
  fonts: { archivo: 'fonts/ArchivoBlack-Regular.ttf' },
  shapes: ['triangle', 'chevron', 'circle', 'diamond'],
  patterns: ['burst', 'zigzag', 'tiles', 'mirrored', 'stripes', 'dots', 'herringbone', 'progression'],
  layouts: {
    card: split('x', [
      [.4, fill('primary')],
      ['*', split('y', [
        ['*', over(solid('base'), text({ field: 'title', font: 'archivo', size: .2, lines: 3, pad: .1, colour: 'a' }))],
        [.16, over(solid('base'), box({ at: [.075, 0], size: [.85, 1] }, text({ field: 'site', font: 'archivo', size: .38, lines: 1, valign: 'middle', colour: 'b', case: 'upper', tracking: .06 })))],
        [.07, fill('trim')],
      ])],
    ], { rules: 6 }),
    avatar: cutout({ shape: 'circle', size: 1 }, fill('primary')),
  },
  sizes: { card: [1200, 630], avatar: [200, 200] },
});
console.log('written');
