// Shared by tests that read a drawing's pixels: those of a PNG that toPng wrote (8-bit RGBA), each as [r, g, b, a].
import { inflateSync } from "node:zlib";

/**
 * the first `rows` rows of a PNG of 8-bit RGBA, unfiltered as PNG's five filters allow
 * @param {Uint8Array} png
 * @param {number} [rows]  all of them by default
 * @returns {Uint8Array[]}
 */
export function pixelRows(png, rows = Infinity) {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  if (png[24] !== 8 || png[25] !== 6) throw new Error("not an 8-bit RGBA PNG");
  const w = view.getUint32(16),
    data = [];
  for (let at = 8; at < png.length; ) {
    const len = view.getUint32(at),
      type = String.fromCharCode(...png.subarray(at + 4, at + 8));
    if (type === "IDAT") data.push(png.subarray(at + 8, at + 8 + len));
    at += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(data)),
    row = w * 4;
  const all = [];
  let up = new Uint8Array(row);
  for (let j = 0; j < Math.min(rows, view.getUint32(20)); j++) {
    const filter = raw[j * (row + 1)],
      src = raw.subarray(j * (row + 1) + 1, (j + 1) * (row + 1));
    const out = new Uint8Array(row);
    for (let i = 0; i < row; i++) {
      const a = i >= 4 ? out[i - 4] : 0,
        b = up[i],
        c = i >= 4 ? up[i - 4] : 0,
        p = a + b - c,
        pa = Math.abs(p - a),
        pb = Math.abs(p - b),
        pc = Math.abs(p - c);
      const predicted = [
        0,
        a,
        b,
        (a + b) >> 1,
        pa <= pb && pa <= pc ? a : pb <= pc ? b : c,
      ][filter];
      out[i] = (src[i] + predicted) & 255;
    }
    all.push(out);
    up = out;
  }
  return all;
}
/**
 * the pixel at (x, y) of a PNG of 8-bit RGBA
 * @param {Uint8Array} png
 * @param {number} x
 * @param {number} y
 * @returns {number[]}
 */
export const pixel = (png, x, y) => [
  ...pixelRows(png, y + 1)[y].subarray(x * 4, x * 4 + 4),
];
