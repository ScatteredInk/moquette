import { defineConfig } from 'vitepress';
import { readFileSync, existsSync } from 'node:fs';

const apiSidebar = existsSync(new URL('../reference/api/typedoc-sidebar.json', import.meta.url))
  ? JSON.parse(readFileSync(new URL('../reference/api/typedoc-sidebar.json', import.meta.url), 'utf8'))
  : [];

export default defineConfig({
  title: 'moquette',
  description: "One design. Endless patterns. For whatever you make.",
  base: process.env.DOCS_BASE || '/moquette/',
  cleanUrls: false,
  lastUpdated: false,
  appearance: false,
  themeConfig: {
    logo: '/logo.svg',
    siteTitle: false,
    nav: [
      { text: 'Guide', link: '/guide/getting-started' },
      { text: 'Reference', link: '/reference/patterns' },
      { text: 'Examples', link: '/examples/records' },
    ],
    sidebar: [
      { text: 'Guide', items: [
        { text: 'Getting started', link: '/guide/getting-started' },
        { text: 'Concepts', link: '/guide/concepts' },
        { text: 'Patterns', link: '/guide/patterns' },
        { text: 'Layouts', link: '/guide/layouts' },
        { text: 'Colour', link: '/guide/colour' },
        { text: 'Designs and determinism', link: '/guide/designs' },
        { text: 'CLI', link: '/guide/cli' },
      ] },
      { text: 'Reference', items: [
        { text: 'Patterns', link: '/reference/patterns' },
        { text: 'Shapes', link: '/reference/shapes' },
        { text: 'API', link: '/reference/api/', collapsed: true, items: apiSidebar },
      ] },
      { text: 'Examples', items: [
        { text: 'Records', link: '/examples/records' },
        { text: 'Books', link: '/examples/books' },
        { text: 'Social cards', link: '/examples/social' },
        { text: 'Concerts', link: '/examples/concerts' },
        { text: 'More examples', link: '/examples/more' },
      ] },
      { text: 'More', items: [
        { text: 'Internals', link: '/internals' },
      ] },
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/ScatteredInk/moquette' }],
    outline: { level: [2, 3] },
    search: { provider: 'local' },
  },
});
