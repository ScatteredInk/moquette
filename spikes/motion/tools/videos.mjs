import { readFileSync, statSync, mkdirSync } from "node:fs";
import { mp4 } from "./video.mjs"; import { close } from "./frames.mjs";
import { load, animate } from "../motion/spikes/motion/animate.mjs";
const EX = "../motion/examples/", out = "../page/video/"; mkdirSync(out, { recursive: true });
const picks = (process.argv[2] ? JSON.parse(process.argv[2]) : [["records", 1, "sleeve"], ["records", 2, "disc"], ["books", 1, "cover"], ["books", 2, "cover"], ["concerts", 2, "screen"], ["socials", 1, "story"]]);
for (const [look, i, layout] of picks) {
  const { gen } = load(`${EX}${look}.json`);
  const item = JSON.parse(readFileSync(`../page/looks/${look}.collection.json`, "utf8"))[i];
  const images = (p) => new Uint8Array(readFileSync(`../page/looks/${p}`));
  const r = animate(gen, item, layout, { images });
  const f = `${out}${look}-${layout}-${i}.mp4`, t = Date.now();
  await mp4(r.svg, f);
  console.log(f, (statSync(f).size / 1024).toFixed(0) + " kB", ((Date.now() - t) / 1000).toFixed(1) + " s");
}
await close(); process.exit(0);
