// The home page: the wordmark, the four use cases, and one record followed from its look to its drawn sleeve and disc.
import { artify } from './.vitepress/render.js';
import { wordmark } from './.vitepress/wordmark.js';
import { records, books, posts, mark as siteMark, concerts, howItWorks } from './.vitepress/cases.js';

export default {
  load() {
    return { mark: wordmark({ id: 'hero' }), ...artify({ records: records(), books: books(), posts: posts(), concerts: concerts(['poster', 'handout', 'ticket']), how: howItWorks() }), siteMark: siteMark() };
  },
};
