import sharp from "sharp"; import { player, close, sheet } from "./frames.mjs"; import { designs } from "./designs.mjs";
const d = designs("records", 153)[152]; const r = d.draw(); console.log(d.lines(), r.report);
const p = await player(r.svg), s = await player(r.still);
await sheet([await s.frame(0), await p.frame(0.1), await p.frame(0.4), await p.frame(0.7)], "tmp/one.png", 4, 400);
// how big are the differences at rest, over 60 concert designs
let worst = 0;
let wi; for (const c of designs("concerts", 60)) { const w0 = worst; const x = c.draw(); const a = await player(x.still), b = await player(x.svg, { rest: true });
  const A = await sharp(await a.frame(0)).raw().toBuffer(), B = await sharp(await b.frame(0)).raw().toBuffer(); for (let i = 0; i < A.length; i++) worst = Math.max(worst, Math.abs(A[i] - B[i])); await a.close(); await b.close(); if (worst > w0) wi = c.id + " " + c.layout + " " + JSON.stringify(x.report); } console.log(wi);
console.log("largest difference at rest, concerts:", worst);
await close(); process.exit(0);
