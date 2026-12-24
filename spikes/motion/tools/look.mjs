// contact sheet: the still, then 7 frames across the loop; prints frame-0-vs-still and seam differences
import { readFileSync } from "node:fs";
import { player, sheet, diff, grey, close } from "./frames.mjs";
const dir = process.argv[2];
for (const name of process.argv.slice(3)) {
  const svg = readFileSync(`${dir}/${name}.svg`, "utf8"), still = readFileSync(`${dir}/${name}.still.svg`, "utf8");
  const p = await player(svg), s = await player(still);
  const ts = [0, 0.15, 0.3, 0.45, 0.6, 0.8, 0.9, 1];
  const pngs = [await s.frame(0)];
  for (const t of ts) pngs.push(await p.frame(t));
  const g = await Promise.all(pngs.map((x) => grey(x)));
  console.log(name, "still/frame0", diff(g[0], g[1]).toFixed(3), "frame0/last", diff(g[1], g[8]).toFixed(3));
  await sheet(pngs.slice(1), `${dir}/${name}.sheet.png`, 4, 300);
  await p.close(); await s.close();
}
await close();
