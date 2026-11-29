import { readFileSync } from 'node:fs';
import { lib, fluid } from './.vitepress/render.js';

export default {
  load() {
    const config = JSON.parse(readFileSync(new URL('../examples/indigo.json', import.meta.url), 'utf8'));
    const gen = lib.createGenerator(config);
    const looks = gen.compose([{ seed: 'home-1' }, { seed: 'home-2' }]);
    const show = [['poster', 140], ['card-front', 230], ['badge', 120], ['tile', 140], ['favicon', 32]];
    return looks.map((look, i) => ({
      look: JSON.stringify(look),
      art: show.map(([name, width]) => { const [w, h] = config.sizes[name]; return { name, width, svg: fluid(gen.draw(look, name, w, h, { id: `h${i}${name}` }).svg) }; }),
      divider: fluid(gen.draw(look, 'divider', 800, 18, { id: `h${i}div` }).svg),
    }));
  },
};
