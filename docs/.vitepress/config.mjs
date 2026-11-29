import { defineConfig } from 'vitepress';
import { readFileSync, existsSync } from 'node:fs';

const apiSidebar = existsSync(new URL('../reference/api/typedoc-sidebar.json', import.meta.url))
  ? JSON.parse(readFileSync(new URL('../reference/api/typedoc-sidebar.json', import.meta.url), 'utf8'))
  : [];

export default defineConfig({
  title: 'moquette',
  description: 'Endless patterns. One consistent look. For whatever you need to make.',
  base: process.env.DOCS_BASE || '/cover-composer/',
  cleanUrls: false,
  lastUpdated: false,
  appearance: false,
  themeConfig: {
    logo: '/logo.svg',
    siteTitle: false,
    nav: [
      { text: 'Guide', link: '/guide/getting-started' },
      { text: 'Reference', link: '/reference/recipes' },
      { text: 'Examples', link: '/examples/records' },
    ],
    sidebar: [
      { text: 'Guide', items: [
        { text: 'Getting started', link: '/guide/getting-started' },
        { text: 'Concepts', link: '/guide/concepts' },
        { text: 'Patterns', link: '/guide/patterns' },
        { text: 'Layouts', link: '/guide/layouts' },
        { text: 'Colour', link: '/guide/colour' },
        { text: 'Looks and determinism', link: '/guide/looks' },
        { text: 'CLI', link: '/guide/cli' },
      ] },
      { text: 'Reference', items: [
        { text: 'Recipes', link: '/reference/recipes' },
        { text: 'Shapes', link: '/reference/shapes' },
        { text: 'API', link: '/reference/api/', collapsed: true, items: apiSidebar },
      ] },
      { text: 'Examples', items: [
        { text: 'Records', link: '/examples/records' },
        { text: 'Books', link: '/examples/books' },
        { text: 'Social cards', link: '/examples/social' },
        { text: 'More examples', link: '/examples/more' },
      ] },
      { text: 'More', items: [
        { text: 'Design notes', link: '/design' },
      ] },
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/ScatteredInk/cover-composer' }],
    outline: { level: [2, 3] },
    search: { provider: 'local' },
  },
});
