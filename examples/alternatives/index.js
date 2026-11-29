// Two generators that have nothing to do with book covers, to show the library isn't shaped around them.
// Each has its own palette, its own subset of shapes and patterns, and its own layouts.

import { split, fill, solid, over, cutout, panels, border, range, pick } from '../../src/index.js';

/** layouts both generators use; a user would write their own */
export const LAYOUTS = {
  // a picture area with a shaped window in it, and a plain panel below for the title
  poster: split('y', [[.62, over(fill('primary'), cutout({ at: [.5, .5], size: .62, outline: 'ink', width: 8 }, fill('secondary')))], ['*', solid('base', { anchor: 'text' })]], { rules: 6 }),
  'card-front': split('x', [[.36, fill('primary')], ['*', split('y', [['*', solid('base', { anchor: 'text' })], [.22, fill('trim')]], { rules: 3 })]], { rules: 3 }),
  'card-back': panels({ roles: ['secondary', 'primary', 'trim'], count: { 0: 3 }, jitter: .3, rules: 3 }),
  // round: no background outside the circle; a ring of trim round a window of the main pattern
  badge: over(cutout({ shape: 'circle', size: 1 }, fill('trim')), cutout({ shape: 'circle', size: .74, outline: 'ink', width: 6 }, fill('primary'))),
  banner: panels({ roles: ['primary', 'secondary', 'trim'], count: { 0: 3, 900: 4, 1400: 5 }, jitter: .2, rules: 5 }),
  tile: over(fill('secondary'), cutout({ at: [.5, .5], size: .7, outline: 'contrast', width: 10 }, fill('primary'))),
  // at 16–32 px a pattern turns to mush, so the favicon is the look's outline shape in an accent, on the base
  favicon: over(solid('base'), cutout({ size: .82, colour: 'a' })),
  divider: fill('trim'),
  'page-edge': border({ t: 24, role: 'trim' }),
};

export const SIZES = {
  poster: [420, 594], 'card-front': [340, 200], 'card-back': [340, 200], badge: [240, 240], banner: [1500, 300],
  tile: [400, 400], favicon: [32, 32], divider: [800, 18], 'page-edge': [420, 594],
};

export const INDIGO = {
  palette: {
    colours: { indigo: '#22356b', sumi: '#1c1f26', kinari: '#f3ecdc', shu: '#d9452b', kin: '#c99a2e', sora: '#7fa7c9', matcha: '#7a9a4a', sakura: '#e9b2b5' },
    loud: ['shu', 'kin', 'indigo'], ink: '#14161b',
  },
  shapes: ['semi', 'quarter', 'circle', 'diamond'],
  outlines: ['circle', 'hexagon', 'diamond'],
  patterns: ['seigaiha', 'asanoha', 'shippo', 'scales', 'dots', 'quarters', 'tiles', 'nested'],
  layouts: LAYOUTS,
};

export const GEOMETRIC = {
  palette: {
    colours: { cobalt: '#1f3fa6', saffron: '#f2a71b', terracotta: '#c4552f', cream: '#f6efe1', teal: '#13807a', plum: '#5b2a5e', sand: '#d8c3a0', charcoal: '#25262b' },
    loud: ['cobalt', 'saffron', 'terracotta', 'teal'], ink: '#111111',
  },
  shapes: ['triangle', 'chevron', 'star(8,2)', 'band'],
  outlines: ['polygon(8)', 'star(8,2)', 'diamond', 'arch'],
  patterns: ['hankin-8', 'hankin-6', 'star-and-cross', 'rosette-12', 'herringbone', 'zigzag', 'mondrian', 'tiles', 'mirrored'],
  layouts: LAYOUTS,
};
