// A preview page: every design drawn into every layout, one row per design, with no labels.

const fitWidth = ([w, h]) =>
  Math.round(Math.max(32, Math.min(560, (180 * w) / h)));

/** @returns {string} a complete HTML page */
/** options: each design's draw options (text, content, params), in order */
export function galleryPage(
  gen,
  designs,
  sizes,
  title = "Designs",
  options = [],
) {
  const rows = designs
    .map((design, i) => {
      const cells = Object.entries(sizes)
        .map(([name, [w, h]], j) => {
          // a layout's name may hold characters an SVG id can't; the layout's index keeps ids apart once they are replaced
          const svg = gen
            .draw({ id: "gallery", design }, name, {
              ...options[i],
              size: [w, h],
              id: `r${i}-${j}-${String(name).replace(/[^\w.-]/g, "_")}`,
            })
            .svg.replace(/ width="\d+(\.\d+)?" height="\d+(\.\d+)?"/, "");
          return `<figure style="width:${fitWidth([w, h])}px">${svg}</figure>`;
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
${rows}
</main>
</html>
`;
}
