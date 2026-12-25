// Each example's code is shown on the Perturbations page and evaluated here to draw its picture.
import {
  run,
  svgOf,
  lib,
  highlight,
  fluid,
  ROLES,
} from "../.vitepress/render.js";
import { PERTURBATIONS } from "../../src/perturbations.js";

const { layers, ground, repeat, shape, line, cycleBy, perturb } = lib;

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
  squares: `perturb('stir', {}, layers(
  ground('b'),
  rays({ count: 16, colour: cycle('base', null) }),
))`,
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

/** a pattern that holds a layout node, which only a generator draws */
function drawn(pattern) {
  const names = ["base", "a", "b", "c"];
  const gen = lib.createGenerator({
    palette: {
      colours: Object.fromEntries(names.map((n) => [n, ROLES[n]])),
    },
    roles: Object.fromEntries(names.map((n) => [n, { from: [n] }])),
    patterns: { bent: pattern },
    layouts: { square: lib.fill({ pattern: "bent" }) },
    sizes: { square: [160, 160] },
  });
  const [item] = gen.compose([{ id: "bent" }]).collection;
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
    return {
      library: Object.keys(PERTURBATIONS).map((name) => ({
        name,
        svg: svgOf(perturb(name, {}, SQUARES), 160, 160),
      })),
      strengths: [0, 0.05, 0.1, 0.2].map((strength) => ({
        strength,
        svg: svgOf(perturb("comb", { strength }, SQUARES), 160, 160),
      })),
      examples,
    };
  },
};
