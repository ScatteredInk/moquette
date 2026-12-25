import { defineConfig } from "vitepress";
import { readFileSync, existsSync } from "node:fs";
import { checkHeadings } from "./links.js";
import { writePlain } from "./plain.js";

const apiSidebar = existsSync(
  new URL("../reference/api/typedoc-sidebar.json", import.meta.url),
)
  ? JSON.parse(
      readFileSync(
        new URL("../reference/api/typedoc-sidebar.json", import.meta.url),
        "utf8",
      ),
    )
  : [];

const base = process.env.DOCS_BASE || "/moquette/";

export default defineConfig({
  title: "moquette",
  description: "One look. Endless designs. For whatever you make.",
  base,
  cleanUrls: false,
  lastUpdated: false,
  appearance: false,
  // every page as plain markdown beside its HTML, and llms.txt, the list of them, for agents to read
  async buildEnd(site) {
    checkHeadings(site);
    await writePlain(site);
  },
  head: [
    [
      "link",
      { rel: "icon", type: "image/svg+xml", href: `${base}favicon.svg` },
    ],
    [
      "link",
      {
        rel: "icon",
        type: "image/png",
        sizes: "32x32",
        href: `${base}favicon-32.png`,
      },
    ],
    ["link", { rel: "apple-touch-icon", href: `${base}apple-touch-icon.png` }],
  ],
  themeConfig: {
    logo: "/logo.svg",
    siteTitle: false,
    nav: [
      { text: "Guide", link: "/guide/getting-started" },
      { text: "Reference", link: "/reference/api/" },
      { text: "Examples", link: "/examples/records" },
    ],
    sidebar: [
      {
        text: "Guide",
        items: [
          { text: "Getting started", link: "/guide/getting-started" },
          { text: "Concepts", link: "/guide/concepts" },
          { text: "Drawing", link: "/guide/drawing" },
          { text: "Collections and changes", link: "/guide/collections" },
          { text: "Patterns", link: "/guide/patterns" },
          { text: "Perturbations", link: "/guide/perturbations" },
          { text: "Layouts", link: "/guide/layouts" },
          { text: "Cutouts", link: "/guide/cutouts" },
          { text: "Colour", link: "/guide/colour" },
          { text: "Variants", link: "/guide/variants" },
          { text: "Named choices", link: "/guide/choices" },
          { text: "Designs and determinism", link: "/guide/designs" },
          { text: "CLI", link: "/guide/cli" },
        ],
      },
      {
        text: "Reference",
        items: [
          {
            text: "API",
            link: "/reference/api/",
            collapsed: true,
            items: apiSidebar,
          },
          { text: "Pattern library", link: "/reference/patterns" },
          { text: "Shape library", link: "/reference/shapes" },
          { text: "Looks", link: "/reference/looks" },
        ],
      },
      {
        text: "Examples",
        items: [
          { text: "Records", link: "/examples/records" },
          { text: "Books", link: "/examples/books" },
          { text: "Socials", link: "/examples/socials" },
          { text: "Concerts", link: "/examples/concerts" },
        ],
      },
    ],
    socialLinks: [
      { icon: "github", link: "https://github.com/ScatteredInk/moquette" },
    ],
    outline: { level: [2, 3] },
    search: { provider: "local" },
  },
});
