import sharp from "sharp"; import { player, close } from "./frames.mjs"; import { designs } from "./designs.mjs";
const [look, n] = [process.argv[2], +process.argv[3]];
const d = designs(look, n + 1)[n]; const r = d.draw();
const p = await player(r.svg, { width: 600 }), s = await player(r.still, { width: 600 });
const a = await s.frame(0), b = await p.frame(0);
const A = await sharp(a).removeAlpha().raw().toBuffer({ resolveWithObject: true }), B = await sharp(b).removeAlpha().raw().toBuffer();
const o = Buffer.alloc(A.data.length); let big = 0;
for (let i = 0; i < o.length; i++) { const v = Math.abs(A.data[i] - B[i]); o[i] = Math.min(255, v * 4); if (v > 40) big++; }
await sharp(o, { raw: A.info }).png().toFile("tmp/diff.png"); await sharp(a).toFile("tmp/still.png"); await sharp(b).toFile("tmp/first.png");
console.log(d.layout, "channels differing by more than 40:", big, "of", o.length, r.report);
await close(); process.exit(0);
