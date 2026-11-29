import { lib, svgOf } from '../.vitepress/render.js';

const NAMES = [...Object.keys(lib.SHAPES), 'star(5,2)', 'star(8,3)', 'star(12,5)', 'polygon(5)', 'polygon(8)'];

export default {
  load() {
    return NAMES.map((name) => ({ name, svg: svgOf(lib.layers(lib.ground('b'), lib.shape(name, { size: .8, colour: 'base' })), 100, 100) }));
  },
};
