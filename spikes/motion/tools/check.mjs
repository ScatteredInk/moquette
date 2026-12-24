// SPIKE. The loop checks, on designs composed here: node check.mjs <per look> [out.json]
import { writeFileSync, mkdirSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import sharp from "sharp";
import { player, close } from "./frames.mjs";
import { designs, LOOKS } from "./designs.mjs";
const run = promisify(execFile);
const per = +process.argv[2] || 10, outFile = process.argv[3] || "check.json";
const FPS = 12, SECONDS = 6, F = FPS * SECONDS, SIZE = 180, GRID = 6;
const tmp = new URL("./tmp/", import.meta.url).pathname; mkdirSync(tmp, { recursive: true });
const grey = (png) => sharp(png).resize(SIZE, SIZE, { fit: "fill" }).greyscale().raw().toBuffer();
const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length / 255; };
const blocks = (g) => { const o = new Float64Array(GRID * GRID), n = SIZE / GRID; for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) o[Math.floor(y / n) * GRID + Math.floor(x / n)] += g[y * SIZE + x]; return o.map((v) => v / (n * n) / 255); };
const norm = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "");
// one line of text, cut from a frame by the box the layout gave it, read by tesseract as a single line, dark on light or light on dark
const readLine = async (png, line, scale, name) => {
  const [x, y, w, h] = line.box, pad = h * 0.25;
  const meta = await sharp(png).metadata();
  const left = Math.max(0, Math.floor((x - pad) * scale)), top = Math.max(0, Math.floor((y - pad) * scale));
  const width = Math.min(meta.width - left, Math.ceil((w + 2 * pad) * scale)), height = Math.min(meta.height - top, Math.ceil((h + 2 * pad) * scale));
  if (width < 4 || height < 4) return false;
  let img = sharp(png).extract({ left, top, width, height });
  img = sharp(await img.png().toBuffer());
  if (line.rotate) img = sharp(await img.rotate(-line.rotate).png().toBuffer());
  const base = await img.resize({ height: 110 }).greyscale().normalise().extend({ top: 20, bottom: 20, left: 20, right: 20, extendWith: "copy" }).png().toBuffer();
  for (const [k, buf] of [[0, base], [1, await sharp(base).negate().png().toBuffer()]]) {
    const f = `${tmp}${name}-${k}.png`;
    await sharp(buf).toFile(f);
    for (const psm of ["7", "8", "13"]) {
      const { stdout } = await run("tesseract", [f, "stdout", "--psm", psm], { timeout: 60000 }).catch(() => ({ stdout: "" }));
      if (norm(stdout) === norm(line.text)) return true;
    }
  }
  return false;
};
const readAll = async (png, lines, scale, name) => (await Promise.all(lines.map((l, i) => readLine(png, l, scale, `${name}-${i}`)))).every(Boolean);

async function one(d, n) {
  const r = d.draw();
  const res = { look: d.look, id: d.id, layout: d.layout, title: d.title, bytes: r.svg.length, stillBytes: r.still.length, moves: r.report.map((x) => `${x.node}:${x.motion}`) };
  const p = await player(r.svg, { width: 540 }), s = await player(r.still, { width: 540 });
  const stillPng = await s.frame(0); await s.close();
  // with its animations off, is the moving drawing the still one? The largest difference in any value of any pixel, of 255
  const q = await player(r.svg, { width: 540, rest: true });
  const [ra, rb] = await Promise.all([sharp(stillPng).raw().toBuffer(), sharp(await q.frame(0)).raw().toBuffer()]); await q.close();
  let rest = 0; for (let i = 0; i < ra.length; i++) { const v = Math.abs(ra[i] - rb[i]); if (v > rest) rest = v; }
  res.rest = rest;
  const gs = await grey(stillPng);
  const g = [], png = {};
  for (let k = 0; k <= F; k++) { const x = await p.frame(k / F); g.push(await grey(x)); if ([Math.round(F * 0.1), Math.round(F * 0.4), Math.round(F * 0.7)].includes(k)) png[k] = x; }
  await p.close();
  res.stillVsFirst = diff(gs, g[0]);
  res.seam = diff(g[F], g[0]);
  const steps = []; for (let k = 0; k < F; k++) steps.push(diff(g[k], g[k + 1]));
  res.lastStep = steps[F - 1]; res.around = Math.max(steps[F - 2], steps[0]); res.maxStep = Math.max(...steps);
  // flashes: in any block of the picture, pairs of opposite changes in brightness of a tenth or more, within any one second
  const b = g.map(blocks); let worst = 0;
  for (let c = 0; c < GRID * GRID; c++) {
    const turnsAt = []; let ref = b[0][c], dir = 0;
    for (let k = 1; k <= F; k++) { const v = b[k][c]; if (Math.abs(v - ref) >= 0.1) { const d2 = Math.sign(v - ref); if (dir && d2 !== dir) turnsAt.push(k); dir = d2; ref = v; } else if (dir && Math.sign(v - ref) === dir) ref = v; }
    for (let i = 0; i < turnsAt.length; i++) { let m = 1; for (let j = i + 1; j < turnsAt.length && turnsAt[j] - turnsAt[i] < FPS; j++) m++; worst = Math.max(worst, m); }
  }
  res.flashes = worst;
  const lines = d.lines().filter((l) => norm(l.text).length > 1), scale = 540 / p.w;
  res.lines = lines.length;
  res.readStill = lines.length ? await readAll(stillPng, lines, scale, `s${n}`) : null;
  const each = await Promise.all(Object.entries(png).map(([k, x]) => readAll(x, lines, scale, `f${n}-${k}`)));
  res.readFrames = each.filter(Boolean).length; res.readOf = each.length;
  return res;
}

const all = LOOKS.flatMap((l) => designs(l, per));
const results = []; let next = 0, failed = 0;
const t0 = Date.now();
await Promise.all(Array.from({ length: 8 }, async () => {
  while (next < all.length) { const n = next++; try { results[n] = await one(all[n], n); } catch (e) { failed++; results[n] = { look: all[n].look, id: all[n].id, layout: all[n].layout, error: e.message }; } if (n % 50 === 0) console.error(n, ((Date.now() - t0) / 1000).toFixed(0) + "s"); }
}));
await close();
writeFileSync(outFile, JSON.stringify(results));
const ok = results.filter((r) => !r.error);
const pc = (n, d) => `${n}/${d}`;
console.log(JSON.stringify({
  designs: results.length, errors: failed, seconds: Math.round((Date.now() - t0) / 1000),
  seamOk: pc(ok.filter((r) => r.seam < 0.002).length, ok.length),
  stepOk: pc(ok.filter((r) => r.lastStep <= 1.5 * r.around + 0.002).length, ok.length),
  stillIsFirst: pc(ok.filter((r) => r.stillVsFirst < 0.004).length, ok.length),
  worstStillVsFirst: Math.max(...ok.map((r) => r.stillVsFirst)).toFixed(4),
  restSame: pc(ok.filter((r) => r.rest === 0).length, ok.length),
  restWorst: Math.max(...ok.map((r) => r.rest)),
  flashOk: pc(ok.filter((r) => r.flashes <= 3).length, ok.length),
  withTitle: ok.filter((r) => r.lines).length,
  readStill: pc(ok.filter((r) => r.readStill).length, ok.filter((r) => r.lines).length),
  readMovingOfThose: pc(ok.filter((r) => r.readStill && r.readFrames === r.readOf).length, ok.filter((r) => r.readStill).length),
  nothingMoves: pc(ok.filter((r) => !r.moves.some((m) => !m.endsWith(":none"))).length, ok.length),
  medianKB: (ok.map((r) => r.bytes).sort((a, b) => a - b)[ok.length >> 1] / 1024).toFixed(1),
  maxKB: (Math.max(...ok.map((r) => r.bytes)) / 1024).toFixed(1),
}, null, 1));
process.exit(0);
