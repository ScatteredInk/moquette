// The home page: the wordmark, the four use cases, and one item followed from its saved look to several layouts.
import { lib, fluid, loadExample } from './.vitepress/render.js';
import { wordmark } from './.vitepress/wordmark.js';
import { records, books, packs, posts, mark as siteMark } from './.vitepress/cases.js';

export default {
  load() {
    const indigo = loadExample('indigo'), gen = lib.createGenerator(indigo);
    const [look] = gen.compose([{ seed: 'how-to-build-a-kite' }]);
    const one = [['poster', 150], ['card-front', 250], ['tile', 150], ['badge', 120], ['favicon', 32]]
      .map(([layout, width]) => { const [w, h] = indigo.sizes[layout]; return { layout, width, svg: fluid(gen.draw(look, layout, w, h, { id: `one-${layout}` }).svg) }; });
    const divider = fluid(gen.draw(look, 'divider', 800, 18, { id: 'one-divider' }).svg);
    const record = ['base', 'accents', 'patterns', 'shapes', 'variant'].map((k) => `${k}: ${k === 'accents' ? `[${look[k].join(', ')}]` : typeof look[k] === 'object' ? `{ ${Object.entries(look[k]).map(([a, b]) => `${a}: ${b}`).join(', ')} }` : look[k]}`).join('\n');
    return { mark: wordmark({ id: 'hero' }), records: records(), books: books(), packs: packs(), posts: posts(), siteMark: siteMark(), one, divider, record };
  },
};
