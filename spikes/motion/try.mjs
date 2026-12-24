import { readFileSync, writeFileSync } from "node:fs";
import { load, animate } from "./animate.mjs";
const out = new URL("./out/", import.meta.url).pathname;
let html = `<style>body{background:#222;color:#ccc;font:12px sans-serif;display:flex;flex-wrap:wrap;gap:12px}figure{margin:0;width:300px}img{width:300px;display:block}</style>`;
for (const name of process.argv.slice(2)) {
  const { gen, config, images } = load(`examples/${name}.json`);
  const items = JSON.parse(readFileSync(`examples/${name}.collection.json`, "utf8"));
  for (const item of items)
    for (const layout of Object.keys(config.layouts)) {
      let r;
      try { r = animate(gen, item, layout, { images }); } catch (e) { console.log(name, item.id, layout, "ERR", e.message); continue; }
      const f = `${name}-${item.id}-${layout}`;
      writeFileSync(`${out}${f}.svg`, r.svg);
      writeFileSync(`${out}${f}.still.svg`, r.still);
      console.log(f, (r.svg.length / 1024).toFixed(1) + "kB", "still", (r.still.length / 1024).toFixed(1) + "kB", JSON.stringify(r.report));
      html += `<figure><img src="${f}.svg"><figcaption>${f}</figcaption></figure>`;
    }
}
writeFileSync(`${out}index.html`, html);
