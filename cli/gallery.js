// A preview page: every item drawn into every layout it has a size for, one row per item, with no labels.

const fitWidth = ([w, h]) =>
  Math.round(Math.max(32, Math.min(560, (180 * w) / h)));

/**
 * rows: { item, layouts }, each item with its design, and the layouts to draw it into; draw takes each size from the
 * item's sizes, else the look's
 * @returns {string} a complete HTML page
 */
export function galleryPage(gen, rows, title = "Designs") {
  const sections = rows
    .map(({ item, layouts }, i) => {
      const cells = layouts
        .map((name, j) => {
          // a layout's name may hold characters an SVG id can't; the layout's index keeps ids apart once they are replaced
          const svg = gen.draw(item, name, {
            id: `r${i}-${j}-${String(name).replace(/[^\w.-]/g, "_")}`,
          }).svg;
          const [, w, h] = / width="(\d+(?:\.\d+)?)" height="(\d+(?:\.\d+)?)"/
            .exec(svg)
            .map(Number);
          return `<figure style="width:${fitWidth([w, h])}px">${svg.replace(/ width="\d+(\.\d+)?" height="\d+(\.\d+)?"/, "")}</figure>`;
        })
        .join("");
      return `<section>${cells}</section>`;
    })
    .join("\n");
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${String(title).replace(/&/g, "&amp;").replace(/</g, "&lt;")}</title>
<style>
:root { --bg: #e4e6ea; --sheet: #d3d6dc; --rule: #111318; color-scheme: light dark; }
@media (prefers-color-scheme: dark) { :root { --bg: #16181d; --sheet: #23262d; --rule: #000000; } }
body { margin: 0; background: var(--bg); }
main { display: grid; gap: 16px; padding: 24px max(16px, env(safe-area-inset-left)); }
section { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; padding: 16px; background: var(--sheet); }
figure { margin: 0; max-width: 100%; }
figure svg { display: block; width: 100%; height: auto; outline: 2px solid var(--rule); }
</style>
<main>
${sections}
</main>
</html>
`;
}
