// A preview page: every item drawn into every layout it has a size for, one row per item, with no labels. And the page
// of changes -o: each listed item and layout drawn before beside after, labelled.

const fitWidth = ([w, h]) =>
  Math.round(Math.max(32, Math.min(560, (180 * w) / h)));
// text for an element's content
const html = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
// a drawing in a figure as wide as fitWidth gives, its own width and height dropped so it scales
const figure = (svg, caption = "") => {
  const [, w, h] = / width="(\d+(?:\.\d+)?)" height="(\d+(?:\.\d+)?)"/
    .exec(svg)
    .map(Number);
  return `<figure style="width:${fitWidth([w, h])}px">${svg.replace(/ width="\d+(\.\d+)?" height="\d+(\.\d+)?"/, "")}${caption ? `<figcaption>${html(caption)}</figcaption>` : ""}</figure>`;
};
const STYLE = `:root { --bg: #e4e6ea; --sheet: #d3d6dc; --rule: #111318; color-scheme: light dark; }
@media (prefers-color-scheme: dark) { :root { --bg: #16181d; --sheet: #23262d; --rule: #000000; } }
body { margin: 0; background: var(--bg); }
main { display: grid; gap: 16px; padding: 24px max(16px, env(safe-area-inset-left)); }
section { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; padding: 16px; background: var(--sheet); }
figure { margin: 0; max-width: 100%; }
figure svg { display: block; width: 100%; height: auto; outline: 2px solid var(--rule); }`;
const page = (title, style, body) => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${html(title)}</title>
<style>
${style}
</style>
<main>
${body}
</main>
</html>
`;

/**
 * rows: { item, layouts }, each item with the layouts drawn for it; svgs: the drawings, row by row and layout by layout
 * @returns {string} a complete HTML page
 */
export function galleryPage(rows, svgs, title = "Designs") {
  let n = 0;
  const sections = rows
    .map(
      ({ layouts }) =>
        `<section>${layouts.map(() => figure(svgs[n++])).join("")}</section>`,
    )
    .join("\n");
  return page(title, STYLE, sections);
}

/**
 * rows: { label, svgs: [before, after], captions? }, a side that can't draw null, a row's own captions in place of the
 * page's; captions: the two sides' names
 * @returns {string} a complete HTML page
 */
export function changesPage(rows, captions, title = "Changes") {
  const sections = rows
    .map(
      ({ label, svgs, captions: own = [] }) =>
        `<section><h2>${html(label)}</h2>${svgs.map((svg, i) => (svg ? figure(svg, own[i] ?? captions[i]) : "")).join("")}</section>`,
    )
    .join("\n");
  return page(
    title,
    `${STYLE}
h2 { flex-basis: 100%; margin: 0; font: 600 14px/1.4 ui-monospace, monospace; white-space: pre; }
figcaption { font: 13px/1.4 system-ui, sans-serif; margin-top: 6px; }`,
    sections,
  );
}
