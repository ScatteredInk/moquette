// VitePress refuses a link to a page that doesn't exist, but not one to a heading its page doesn't have.
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Throws, for VitePress's buildEnd, when a link on a built page names a heading, or another id, its page doesn't have */
export function checkHeadings({ outDir, pages, site: { base } }) {
  const built = new Map(
    pages.map((page) => {
      const name = page.replace(/\.md$/, ".html"),
        html = readFileSync(join(outDir, name), "utf8");
      return [
        `${base}${name}`,
        {
          ids: new Set(
            [...html.matchAll(/ id="([^"]*)"/g)].map(([, id]) => id),
          ),
          links: [...html.matchAll(/<a [^>]*?href="([^"]*#[^"]+)"/g)].map(
            ([, href]) => href,
          ),
        },
      ];
    }),
  );
  const dead = new Set();
  for (const [from, { links }] of built)
    for (const href of links) {
      const { hash, origin, pathname } = new URL(href, `file://${from}`),
        to = built.get(decodeURI(pathname).replace(/\/$/, "/index.html"));
      // a link to another site has an origin
      if (origin === "null" && !to?.ids.has(decodeURIComponent(hash.slice(1))))
        dead.add(`${from} links to ${href}`);
    }
  if (dead.size)
    throw new Error(`no such heading:\n${[...dead].sort().join("\n")}`);
}
