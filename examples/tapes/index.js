// The side-projects site's tapes, as one generator built with the library, plus an adapter that keeps the calls the site makes today.
// Nothing here is part of the library: it is an example of a user's own layouts, and the copy the site will take at switch-over.

import { createGenerator, split, fill, solid, over, edge, cutout, panels, border, layers, ground, shape, range, pick, chance, once, param } from '../../src/index.js';

const rules = once(chance(.5), 'rules');   // a look has rules on all its surfaces or none

export const LAYOUTS = {
  spine: over(
    split('y', [[param('t', range(.15, .29)), fill('top')], ['*', solid('base')], [param('b', range(.2, .37)), fill('bottom')]], { rules }),
    edge({ when: chance(.35), side: pick('left', 'right'), size: .1, colour: 'contrast' })),
  // the band across the top, and a window just below it that overlaps the band, outlined in the contrast colour
  face: over(
    split('y', [[.3, fill('band')], ['*', solid('base')]], { rules }),
    cutout({ at: [.5, param('windowY', .332)], size: .68, outline: 'contrast', width: 7, anchor: 'window' }, fill('window'))),
  header: panels({ roles: ['band', 'top', 'window', 'bottom'], count: { 0: 2, 600: 3, 1000: 4 }, jitter: .14, rules: 6 }),
  frame: border({ t: param('t', 14), role: 'top', corner: layers(ground('c'), shape('circle', { size: .6, colour: 'a' })) }),
  rule: fill('top'),
};

export const PATTERNS = ['bands', 'disc', 'target', 'zigzag', 'checker', 'sunrise', 'stripes', 'quarters', 'dots', 'split'];
export const OUTLINES = ['circle', 'square', 'diamond', 'hexagon', 'arch'];

/**
 * The site's interface: createTapes(palette) gives compose, spine, face, header, frame, rule, hex and vocabulary,
 * called exactly as the site calls the generator today. Looks are in the new format (see migrate.js).
 */
export function createTapes(palette) {
  const gen = createGenerator({ palette, layouts: LAYOUTS, patterns: PATTERNS, outlines: OUTLINES });
  const draw = (look, name, w, h, opts = {}, params = {}) => gen.draw(look, name, w, h, { id: opts.id, inner: opts.inner, params, ...opts.draw });
  return {
    compose: gen.compose,
    /** opts.t / opts.b override how much of the height the end patterns take */
    spine: (look, w, h, opts = {}) => draw(look, 'spine', w, h, { ...opts, draw: { preserveAspectRatio: 'none' } }, { t: opts.t, b: opts.b }).svg,
    /** the front of the tape; image fills the window. Also returns where the title can start. */
    face(look, w, h, image, opts = {}) {
      const { svg, anchors } = gen.draw(look, 'face', w, h, { id: opts.id, inner: opts.inner, content: image ? { window: image } : {}, params: { windowY: .3 + .051 * w / h } });
      const win = anchors.window;
      return { svg, titleTop: win.y + win.h * 1.075 + 14 };
    },
    header: (look, w, h, opts = {}) => draw(look, 'header', w, h, { ...opts, draw: { preserveAspectRatio: 'xMidYMid slice' } }).svg,
    frame: (look, w, h, t = 14, opts = {}) => draw(look, 'frame', w, h, opts, { t }).svg,
    rule: (look, w, t = 14, opts = {}) => draw(look, 'rule', w, t, opts).svg,
    hex: gen.hex,
    vocabulary: { colours: gen.vocabulary.colours, patterns: gen.vocabulary.patterns, outlines: gen.vocabulary.outlines },
  };
}
