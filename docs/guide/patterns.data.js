// Each example's code is shown on the Patterns page and evaluated here to draw its picture.
import { run, svgOf, lib, highlight } from "../.vitepress/render.js";

const EXAMPLES = {
  shape: `layers(
  ground('b'),
  shape('circle', { size: .7, colour: 'c' }),
  shape('triangle', { at: [.5, .55], size: .4, colour: 'base' }),
)`,
  checker: `layers(
  ground('b'),
  repeat({ lattice: 'square', across: 4 },
    shape('square', { colour: cycleBy('checker', 'base', null) })),
)`,
  brick: `repeat({ lattice: 'brick', across: 3, aspect: .5 },
  shape('semi', { colour: cycleBy('row', 'a', 'c') }))`,
  random: `layers(
  ground('base'),
  repeat({ lattice: 'square', across: 3 },
    shape('quarter', { rotate: pick(0, 90, 180, 270), colour: pick('a', 'b') })),
)`,
  progression: `layers(
  ground('b'),
  repeat({ lattice: 'square', across: 4 },
    shape('circle', { size: cycleBy('column', .3, .5, .7, .9), colour: cycleBy('row', 'base', 'c') })),
)`,
  hankin: `layers(
  ground('base'),
  repeat({ lattice: 'square', across: 2, symmetry: 'd4' },
    line(hankin(4, 67.5), { width: .07, colour: 'a', cap: 'square' })),
)`,
  asanoha: `layers(
  ground('base'),
  repeat({ lattice: 'tri', across: 3, symmetry: 'c3' },
    line([[0, 0], [0, -.667]], { width: .035, colour: 'b' })),
)`,
  hex: `layers(
  ground('base'),
  repeat({ lattice: 'hex', across: 3 },
    shape('star(12,5)', { colour: 'a' })),
)`,
  concentric: `concentric({ at: [.5, 1], from: 'cover', step: .18 },
  shape('circle', { colour: cycle('a', 'b', 'c', 'base') }))`,
  rays: `layers(
  ground('b'),
  rays({ at: [.5, 1], count: 16, colour: cycle('c', null) }),
)`,
  stripes: `layers(
  ground('b'),
  turn(30, row({ size: .2 }, ground(cycle('base', null, 'c', null)))),
)`,
  skew: `layers(
  ground('b'),
  skew(45, row({ size: .25 }, ground(cycle('a', null)))),
)`,
  subdivide: `subdivide({ depth: 5, min: 2, ratio: range(.3, .7), stop: chance(.4), rule: .03 },
  ground(pick('b', 'b', 'b', 'a', 'c', 'base')))`,
  overrun: `subdivide({ depth: 3, min: 2, stop: chance(.4), rule: .03, clip: false }, layers(
  ground(cycle('b', 'base')),
  turn(30, row({ size: .1 }, ground(cycle('a', null)))),
))`,
  recursion: `const patterns = {
  carpet: layers(ground('b'), repeat({ lattice: 'square', across: 3 }, layers(
    ref('carpet', { depth: 2,
      when: cycleBy('column', true, cycleBy('row', true, false, true), true) }),
    ground(cycleBy('column', null, cycleBy('row', null, 'base', null), null)),
  ))),
};
return { pattern: patterns.carpet, patterns };`,
  once: `layers(
  ground('b'),
  shape('circle', { at: [once(range(.2, .8), 'x'), .3], size: .3, colour: 'c' }),
  shape('square', { at: [once(range(.2, .8), 'x'), .72], size: .3, colour: 'base' }),
)`,
  strip: `repeat({ lattice: 'square', across: 3 },
  shape('circle', { size: .7, colour: cycle('base', 'c') }))`,
};

export default {
  async load() {
    const out = {};
    for (const [name, code] of Object.entries(EXAMPLES)) {
      const value = run(code);
      const pattern = value.pattern || value,
        patterns = value.patterns
          ? { ...lib.PATTERNS, ...value.patterns }
          : undefined;
      out[name] = {
        code: await highlight(code),
        svg: svgOf(pattern, 160, 160, { seed: name, patterns }),
      };
      if (name === "strip")
        out[name].strip = svgOf(pattern, 480, 24, { seed: name });
    }
    return out;
  },
};
