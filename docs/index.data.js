// The home page: the wordmark, the four use cases, and one item followed from its saved design to several layouts.
import { lib, fluid, loadExample, artify } from './.vitepress/render.js';
import { wordmark } from './.vitepress/wordmark.js';
import { records, books, posts, mark as siteMark, concerts } from './.vitepress/cases.js';

export default {
  load() {
    const indigo = loadExample('indigo'), gen = lib.createGenerator(indigo);
    const [design] = gen.compose([{ seed: 'how-to-build-a-kite' }]);
    const one = [['poster', 150], ['card-front', 250], ['tile', 150], ['badge', 120], ['favicon', 32]]
      .map(([layout, width]) => { const [w, h] = indigo.sizes[layout]; return { layout, width, svg: fluid(gen.draw(design, layout, w, h, { id: `one-${layout}` }).svg) }; });
    const divider = fluid(gen.draw(design, 'divider', 800, 18, { id: 'one-divider' }).svg);
    const record = ['base', 'accents', 'patterns', 'windows', 'variant'].map((k) => `${k}: ${k === 'accents' ? `[${design[k].join(', ')}]` : typeof design[k] === 'object' ? `{ ${Object.entries(design[k]).map(([a, b]) => `${a}: ${b}`).join(', ')} }` : design[k]}`).join('\n');
    return { mark: wordmark({ id: 'hero' }), ...artify({ records: records(), books: books(), posts: posts(), concerts: concerts(['poster', 'handout', 'ticket']), one, divider }), siteMark: siteMark(), record };
  },
};
