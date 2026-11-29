// Builds examples/label.json, press.json and social.json with the constructors and writes them as plain data: node examples/make-configs.mjs
import { writeFileSync } from 'node:fs';
import { split, fill, solid, over, cutout, box, text, border, layers, ground, concentric, shape } from '../src/index.js';
import { compact } from '../cli/json.js';
const out = (name, config) => writeFileSync(new URL(`./${name}.json`, import.meta.url), compact(JSON.parse(JSON.stringify(config))) + '\n');

out('label', {
  palette: {
    colours: { burnt: '#c8501e', mustard: '#e3a21a', chocolate: '#4a2c1d', cream: '#f2e6cf', avocado: '#7b8a2a', teal: '#1f6f6b', plum: '#6b2d4a', tan: '#c99a6b' },
    loud: ['burnt', 'mustard', 'teal'],
    ink: '#2a1a12',
    fixed: { vinyl: '#161412', groove: '#2c2926', paper: '#f4ecd8' },
  },
  fonts: { groove: 'fonts/Shrikhand-Regular.ttf' },
  patterns: ['sunrise', 'target', 'burst', 'scales', 'stripes', 'truchet', 'grooves'],
  roles: { grooves: ['grooves'], primary: ['sunrise', 'target', 'burst', 'scales', 'stripes', 'truchet'] },
  recipes: {
    grooves: layers(ground('vinyl'), concentric({ from: 'cover', step: .018 }, shape('circle', { outline: .004, colour: 'groove' }))),
  },
  layouts: {
    sleeve: over(
      fill('primary'),
      box({ at: [.5, .05], size: [.45, .3] }, over(
        solid('paper'),
        split('y', [[.68, text({ field: 'title', font: 'groove', size: .42, lines: 2, align: 'right', valign: 'bottom', pad: .09, colour: 'ink' })],
          ['*', text({ field: 'artist', font: 'groove', size: .3, lines: 1, align: 'right', valign: 'top', pad: .09, colour: 'ink' })]]),
      )),
    ),
    disc: over(
      cutout({ shape: 'circle', size: 1, colour: 'vinyl' }),
      cutout({ shape: 'circle', size: .97 }, fill('grooves')),
      cutout({ shape: 'circle', size: .38 }, fill('primary')),
      cutout({ shape: 'circle', size: .27, colour: 'paper' }),
      box({ at: [.385, .385], size: [.23, .095] }, text({ field: 'title', font: 'groove', size: .42, lines: 2, align: 'centre', valign: 'bottom', colour: 'ink' })),
      box({ at: [.405, .535], size: [.19, .05] }, text({ field: 'artist', font: 'groove', size: .5, lines: 1, align: 'centre', colour: 'ink' })),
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
