// SPIKE. MP4 from a moving SVG: frames from headless Chromium, piped to ffmpeg as JPEGs.
import { spawn } from "node:child_process";
import { player } from "./frames.mjs";
export async function mp4(svg, file, { width = 1080, fps = 30, seconds = 6, loops = 1 } = {}) {
  const p = await player(svg, { width, seconds, jpeg: true });
  const ff = spawn("ffmpeg", ["-loglevel", "error", "-y", "-f", "image2pipe", "-framerate", String(fps), "-i", "-", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", file]);
  const done = new Promise((res, rej) => ff.on("close", (c) => (c ? rej(new Error(`ffmpeg ${c}`)) : res())));
  const n = fps * seconds;
  for (let l = 0; l < loops; l++)
    for (let k = 0; k < n; k++) if (!ff.stdin.write(await p.frame(k / n))) await new Promise((r) => ff.stdin.once("drain", r));
  ff.stdin.end(); await done; await p.close();
}
