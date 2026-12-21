import { defineConfig } from "vitepress";
import { copyFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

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
  // the source of "What a look can contain", served beside its page as plain text, for agents to read
  buildEnd(site) {
    copyFileSync(
      join(site.srcDir, "reference/look.md"),
      join(site.outDir, "reference/look.md"),
    );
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
          { text: "Layouts", link: "/guide/layouts" },
          { text: "Colour", link: "/guide/colour" },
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
          { text: "What a look can contain", link: "/reference/look" },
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
