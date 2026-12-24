// is the moving drawing, with its animations off, the still drawing pixel for pixel?
import sharp from "sharp"; import { player, close } from "./frames.mjs"; import { designs, LOOKS } from "./designs.mjs";
let same = 0, n = 0, worst = 0;
for (const look of LOOKS) for (const d of designs(look, +process.argv[2] || 5)) {
  const r = d.draw();
  const p = await player(r.svg, { rest: true }), s = await player(r.still);
  const a = await sharp(await s.frame(0)).raw().toBuffer(), b = await sharp(await p.frame(0)).raw().toBuffer();
  let diff = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
  n++; if (!diff) same++; else { worst = Math.max(worst, diff / a.length); console.log(look, d.layout, d.id, (diff / a.length * 100).toFixed(3) + "% of values differ", r.report.map((x) => x.motion).join(",")); }
  await p.close(); await s.close();
}
console.log({ n, same, worst });
await close(); process.exit(0);
