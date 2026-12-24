import sharp from "sharp"; import { player, close } from "./frames.mjs"; import { designs } from "./designs.mjs";
const d = designs("concerts", 4)[3]; const r = d.draw();
const p = await player(r.svg, { rest: true }), s = await player(r.still);
const a = await sharp(await s.frame(0)).raw().toBuffer(), b = await sharp(await p.frame(0)).raw().toBuffer();
let max = 0, big = 0; for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i] - b[i]); max = Math.max(max, v); if (v > 16) big++; }
console.log({ max, big, of: a.length });
const cut = (x) => x.match(/<g clip-path[^>]*>.{0,400}/g)?.slice(0, 3);
console.log(r.still.length, r.svg.length); console.log(r.still.match(/<use[^>]*>/g)?.length, r.svg.match(/<use[^>]*>/g)?.length);
const i = r.svg.indexOf('class="mq'); console.log(r.svg.slice(i - 200, i + 500)); 
await close(); process.exit(0);
