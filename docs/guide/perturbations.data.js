// Each example's code is shown on the Perturbations page and evaluated here to draw its picture.
import { readFileSync } from "node:fs";
import {
  run,
  svgOf,
  lib,
  highlight,
  fluid,
  ROLES,
} from "../.vitepress/render.js";
import { PERTURBATIONS } from "../../src/perturbations.js";

const { layers, ground, repeat, shape, line, cycle, cycleBy, perturb } = lib;
const { row, turn, push, multiply } = lib;

// The image the examples read, measured as an item's is. A build reads this file more than once in one process, each time
// with a copy of moquette of its own, and resvg is loaded once: so is the image measured
globalThis.moquetteDocsPhoto ??= lib.toDarkness(
  new Uint8Array(
    readFileSync(
      new URL("../public/photos/small/rfVkYXHoGEo.jpg", import.meta.url),
    ),
  ),
);
const PHOTO = await globalThis.moquetteDocsPhoto;

// what the library is drawn on: squares, which show size and direction, with a line across each
const SQUARES = layers(
  ground("b"),
  repeat(
    { lattice: "square", across: 6 },
    layers(
      shape("square", { colour: cycleBy("checker", "base", null) }),
      line(
        [
          [-0.5, 0],
          [0.5, 0],
        ],
        { width: 0.06, colour: "a" },
      ),
    ),
  ),
);

const EXAMPLES = {
  comb: `perturb('comb', { along: 0, strength: .2 },
  layers(
    ground('b'),
    row({ size: .1 }, ground(cycle('base', null, 'a', null))),
  ))`,
  nested: `perturb('stir', { strength: 200 },
  perturb('comb', { along: 0, alternate: true },
    layers(
      ground('b'),
      row({ size: .1 }, ground(cycle('base', null, 'a', null))),
    )))`,
  cells: `layers(
  ground('b'),
  repeat({ lattice: 'square', across: 3 },
    perturb('stir', { strength: 180 },
      shape('square', { size: .9, colour: cycleBy('checker', 'base', 'c') }))),
)`,
  random: `layers(
  ground('b'),
  repeat({ lattice: 'square', across: 3 },
    perturb('wave', { strength: range(0, .12), at: [.5, range(0, 1)] },
      shape('square', { size: .7, colour: pick('base', 'c') }))),
)`,
  table: `const sea = layers(ground('base'),
  repeat({ lattice: 'brick', across: 4, aspect: .5 },
    shape('semi', { colour: cycleBy('row', 'b', 'c') })));
return layers(lookup('weather', {
  storm: perturb('comb', { strength: .2 }, sea),
}, sea));`,
  edges: `perturb('stir', { at: [.1, .1], strength: 220 },
  subdivide({ depth: 4, ratio: range(.3, .7), rule: .02 },
    ground(pick('base', 'b', 'c'))))`,
  fade: `perturb('comb', {
  strength: multiply(.14, ramp(beside(270, [0, 0]), .3, .9)),
}, layers(
  ground('b'),
  repeat({ lattice: 'brick', across: 5, aspect: .5 },
    shape('semi', { colour: cycleBy('row', 'base', 'c') })),
))`,
  dome: `perturb('wave', {
  strength: multiply(.08, dome(distance([.6, .4]), .4)),
  length: .2,
}, layers(
  ground('b'),
  row({ size: .1 }, ground(cycle('base', null))),
))`,
  fold: `perturb('tine', {
  strength: multiply(.4, dome(beside(0, [0, .4]), .25)),
  reach: .15,
}, layers(
  ground('b'),
  repeat({ lattice: 'square', across: 8 },
    shape('square', { size: .7, colour: cycleBy('row', 'base', 'c') })),
))`,
  wrap: `perturb('wrap', { round: 4, from: -90 },
  layers(
    ground('b'),
    repeat({ lattice: 'square', across: 3 },
      shape('arch', { size: .8, colour: cycleBy('row', 'base', 'a') })),
  ))`,
  join: `perturb('wrap', { round: 2 },
  turn(30, row({ size: .2 }, ground(cycle('base', 'b')))))`,
  inside: `perturb('wrap', {},
  perturb('comb', { along: 90, spacing: .5, strength: .15 },
    layers(
      ground('b'),
      repeat({ lattice: 'square', across: 4 },
        shape('square', { colour: cycleBy('checker', 'base', null) })),
    )))`,
  squares: `perturb('stir', {}, layers(
  ground('b'),
  rays({ count: 16, colour: cycle('base', null) }),
))`,
  drop: `perturb('drop', { shape: 'star(5,2)', size: .5, holds: ground('c') },
  layers(
    ground('b'),
    row({ size: .05 }, ground(cycle('base', null))),
  ))`,
  sprinkle: `perturb('sprinkle', {
  across: 3, size: .5,
  holds: layers(
    ground(cycle('a', 'c')),
    shape('circle', { size: .5, colour: 'b' }),
  ),
}, layers(
  ground('b'),
  repeat({ lattice: 'square', across: 12 },
    shape('square', { colour: cycleBy('checker', 'base', null) })),
))`,
  slices: `perturb('slices', { along: 45, spacing: .125 }, layers(
  ground('b'),
  repeat({ lattice: 'square', across: 5 },
    shape('circle', { size: .8, colour: cycleBy('checker', 'base', 'c') })),
))`,
  cutThenBent: `perturb('stir', {},
  perturb('kaleidoscope', { mirrors: 4 }, layers(
    ground('b'),
    repeat({ lattice: 'square', across: 6 },
      shape('square', { colour: cycleBy('checker', 'base', null) })),
  )))`,
  whole: `perturb('stir', {}, layers(
  ground('b'),
  repeat({ lattice: 'square', across: 4 },
    shape('square', { colour: cycleBy('checker', 'base', null) })),
))`,
  overprint: `perturb('stir', {}, layers(
  ground('b'),
  row({ size: .2 }, ground(cycle('a', null))),
  cutout({ shape: 'circle', at: [.5, .5], size: .8,
           colour: 'c', overprint: 'all' }),
))`,
};

// two layouts of one item, whose design chooses the pattern of the slot `cover`
const LAYOUTS = `const front = (cover) => over(cover,
  cutout({ shape: 'circle', size: .5, stroke: 'b', strokeWidth: 5 },
         fill('inset')));
return {
  plain: front(fill('cover')),
  bent: front(perturb('stir', { radius: .36 }, fill('cover'))),
};`;
/** each of the layouts, drawn for one design */
function bothLayouts() {
  const names = ["base", "a", "b", "c"],
    layouts = run(LAYOUTS);
  const gen = lib.createGenerator({
    palette: {
      colours: Object.fromEntries(names.map((n) => [n, ROLES[n]])),
    },
    roles: Object.fromEntries(names.map((n) => [n, { from: [n] }])),
    patterns: { squares: SQUARES, seigaiha: true },
    layouts,
    sizes: { plain: [160, 160], bent: [160, 160] },
  });
  const [item] = gen.compose([{ id: "layouts" }]).collection;
  item.design.patterns = { cover: "squares", inset: "seigaiha" };
  return Object.fromEntries(
    Object.keys(layouts).map((name) => [
      name,
      fluid(gen.draw(item, name, { id: `layouts-${name}` }).svg),
    ]),
  );
}

// parts of a look: perturbations of its own, and a pattern each is applied in
const OWN = {
  nonpareil: `perturbations: {
  nonpareil: {
    settings: { along: 90, strength: .3 },
    moves: [
      use('comb', {
        along: 'along', strength: 'strength', alternate: true,
      }),
      use('comb', {
        along: subtract('along', 90),
        strength: multiply('strength', .3),
        spacing: .06, reach: .015,
      }),
    ],
  },
},
patterns: {
  marbled: perturb('nonpareil', {}, layers(
    ground('b'),
    turn(90, row({ size: 1 / 16 },
      ground(cycle('base', null, 'a', 'c')))),
  )),
}`,
  sag: `perturbations: {
  sag: {
    settings: { strength: .2, reach: .4 },
    moves: [
      push({
        along: 90,
        by: multiply('strength',
          dome(beside(90, [.5, .5]), 'reach')),
      }),
    ],
  },
},
patterns: {
  hung: perturb('sag', {}, layers(
    ground('b'),
    repeat({ lattice: 'square', across: 6 },
      shape('square', { colour: cycleBy('checker', 'base', null) })),
  )),
}`,
  lenses: `perturbations: {
  lenses: {
    settings: { across: 3, strength: .6 },
    moves: [
      each({ lattice: 'hex', across: 'across' },
        use('fisheye', { strength: 'strength' })),
    ],
  },
},
patterns: {
  bubbles: perturb('lenses', {}, layers(
    ground('b'),
    repeat({ lattice: 'square', across: 12 },
      shape('square', { colour: cycleBy('checker', 'base', null) })),
  )),
}`,
  windows: `perturbations: {
  windows: {
    settings: { form: 'arch', strength: .7, holds: false },
    moves: [
      each({ across: 2 },
        hole({
          at: [.5, .5], shape: 'form', size: .5,
          by: 'strength', reach: .3, holds: 'holds',
        })),
      use('wave', { strength: .03 }),
    ],
  },
},
patterns: {
  house: perturb('windows', { holds: ground('c') }, layers(
    ground('b'),
    row({ size: 1 / 16 }, ground(cycle('base', null))),
  )),
}`,
  halftone: `perturbations: {
  fade: {
    moves: [
      thicken({
        by: 1,
        to: ramp(beside(270, [0, 0]), 0, 1),
        lightest: .1,
        darkest: .9,
      }),
    ],
  },
},
patterns: {
  halftone: perturb('fade', {}, layers(
    ground('b'),
    repeat({ lattice: 'hex', across: 16 },
      shape('circle', { size: .6, colour: 'base' })),
  )),
}`,
  shuffle: `perturbations: {
  shuffle: {
    settings: { step: .08 },
    moves: [
      slip({
        along: 90, at: [.5, .5], spacing: .125,
        by: multiply('step', cycle(1, -1)),
      }),
    ],
  },
},
patterns: {
  weave: perturb('shuffle', {}, layers(
    ground('b'),
    turn(90, row({ size: 1 / 8 }, ground(cycle('base', null)))),
  )),
}`,
  eddies: `perturbations: {
  eddies: {
    settings: { strength: .05 },
    moves: [
      flow({
        by: multiply('strength', subtract(
          dome(distance([.35, .4]), .35),
          dome(distance([.65, .6]), .35),
        )),
      }),
    ],
  },
},
patterns: {
  stream: perturb('eddies', {}, layers(
    ground('b'),
    turn(90, row({ size: 1 / 16 }, ground(cycle('base', null)))),
  )),
}`,
};

// what the reliefs are drawn on: lines across, which each relief pushes down
const RELIEFS = [
  "beside(90, [.5, .5])",
  "distance([.5, .5])",
  "bump(distance([.5, .5]), .1)",
  "dome(distance([.5, .5]), .4)",
  "dome(distance([.5, .5], .3), .15)",
  "teeth(beside(90, [.5, .5]), { spacing: .3, reach: .05 })",
  "wave(beside(90, [.5, .5]), .4)",
  "ramp(beside(270, [0, 0]), .3, .9)",
];
const LINES = layers(
  ground("b"),
  turn(90, row({ size: 1 / 24 }, ground(cycle("base", null)))),
);

// patterns fine enough to print an image, and the examples that read one
const FINE = `patterns: {
  stripes: layers(ground('b'),
    skew(45, row({ size: 1 / 96 }, ground(cycle(null, 'base'))))),
  dots: layers(ground('b'),
    repeat({ lattice: 'square', across: 48 },
      shape('circle', { size: .6, colour: 'base' }))),
  lines: layers(ground('b'),
    turn(90, row({ size: 1 / 40 },
      line([[.5, -40], [.5, 41]], { width: .4, colour: 'base' })))),
}`;
const IMAGED = {
  portrait: `patterns: {
  fine: layers(ground('b'),
    skew(45, row({ size: 1 / 96 }, ground(cycle(null, 'base'))))),
  portrait: perturb('engrave', { image: 'photo' }, ref('fine', { depth: 1 })),
}`,
  lift: `perturb('lift', { image: 'photo' }, layers(
  ground('b'),
  turn(90, row({ size: 1 / 40 },
    line([[.5, -40], [.5, 41]], { width: .4, colour: 'base' }))),
))`,
  combed: `perturb('comb', {
  strength: multiply(.2, darkness('photo', { blur: .02 })),
}, layers(
  ground('b'),
  repeat({ lattice: 'square', across: 32 },
    ground(cycleBy('checker', null, 'base'))),
))`,
};

// what the library's engrave and lift are drawn on
const FINEST = layers(
  ground("b"),
  turn(90, row({ size: 1 / 48 }, ground(cycle("base", null)))),
);

/** a pattern as a look draws it, with the look's own perturbations: one that holds a layout node is drawn only so */
function drawn(pattern, perturbations = {}, patterns = {}) {
  const names = ["base", "a", "b", "c"];
  const gen = lib.createGenerator({
    palette: {
      colours: Object.fromEntries(names.map((n) => [n, ROLES[n]])),
    },
    roles: Object.fromEntries(names.map((n) => [n, { from: [n] }])),
    patterns: { ...patterns, bent: pattern },
    perturbations,
    layouts: { square: lib.fill({ pattern: "bent" }) },
    sizes: { square: [160, 160] },
  });
  const [item] = gen.compose([
    { id: "bent", content: { photo: { src: "photo.jpg", darkness: PHOTO } } },
  ]).collection;
  return fluid(gen.draw(item, "square", { id: "bent" }).svg);
}

export default {
  async load() {
    const examples = {
      layouts: { code: await highlight(LAYOUTS), ...bothLayouts() },
    };
    for (const [name, code] of Object.entries(EXAMPLES)) {
      const pattern = run(code);
      examples[name] = {
        code: await highlight(code),
        svg:
          name === "overprint"
            ? drawn(pattern)
            : svgOf(pattern, 160, 160, {
                seed: name,
                params: { weather: "storm" },
              }),
      };
      if (name === "table")
        examples[name].other = svgOf(pattern, 160, 160, {
          seed: name,
          params: { weather: "calm" },
        });
      if (name === "squares" || name === "whole")
        examples[name].strip = svgOf(pattern, 480, 80, { seed: name });
    }
    for (const [name, code] of Object.entries(OWN)) {
      const { perturbations, patterns } = run(`{ ${code} }`);
      examples[name] = {
        code: await highlight(code),
        svg: drawn(Object.values(patterns)[0], perturbations),
      };
    }
    for (const [name, code] of Object.entries(IMAGED)) {
      const look = run(name === "portrait" ? `{ ${code} }` : code);
      examples[name] = {
        code: await highlight(code),
        svg: drawn(look.patterns?.portrait ?? look, {}, look.patterns),
      };
    }
    return {
      fine: {
        code: await highlight(FINE),
        drawn: Object.entries(run(`{ ${FINE} }`).patterns).map(
          ([name, pattern]) => ({
            name,
            svg: drawn(perturb("engrave", { image: "photo" }, pattern)),
          }),
        ),
      },
      reliefs: RELIEFS.map((code) => {
        const by = multiply(0.08, run(code));
        return {
          code,
          svg: drawn(perturb("pushed", {}, LINES), {
            pushed: { moves: [push({ along: 90, by })] },
          }),
        };
      }),
      library: Object.keys(PERTURBATIONS).map((name) => ({
        name,
        svg: ["engrave", "lift"].includes(name)
          ? drawn(perturb(name, { image: "photo" }, FINEST))
          : svgOf(perturb(name, {}, SQUARES), 160, 160),
      })),
      holes: [1, 0.5, 0.1].map((strength) => ({
        strength,
        svg: svgOf(perturb("drop", { strength }, SQUARES), 160, 160),
      })),
      cutOrders: ["engrave", "wrap"].flatMap((name) => {
        const [child, settings] =
            name === "wrap" ? [SQUARES, {}] : [FINEST, { image: "photo" }],
          slices = (x) => perturb("slices", { along: 20 }, x),
          other = (x) => perturb(name, settings, x);
        return [
          [`slices round ${name}`, slices(other(child))],
          [`slices in ${name}`, other(slices(child))],
        ].map(([way, pattern]) => ({ name: way, svg: drawn(pattern) }));
      }),
      turns: [
        ["bookmatch", {}],
        ["bookmatch", { turn: 0 }],
        ["kaleidoscope", {}],
        ["kaleidoscope", { turn: 0 }],
      ].map(([name, settings]) => ({
        name: settings.turn === 0 ? `${name}, turn: 0` : name,
        svg: svgOf(perturb(name, settings, SQUARES), 160, 160),
      })),
      strengths: [0, 0.05, 0.1, 0.2].map((strength) => ({
        strength,
        svg: svgOf(perturb("comb", { strength }, SQUARES), 160, 160),
      })),
      rounds: [2, 4, 8, 16].map((round) => ({
        round,
        svg: svgOf(perturb("wrap", { round }, SQUARES), 160, 160),
      })),
      examples,
    };
  },
};
