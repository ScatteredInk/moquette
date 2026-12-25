// Small images made byte by byte, so that every engine is given the same ones: a PNG of 8 or 16 bits a channel, a GIF and
// a JPEG in CMYK. Each is written plainly, with nothing compressed.

const big = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const text = (s) => Array.from(s, (c) => c.charCodeAt(0));

const crc = (bytes) => {
  let c = 0xffffffff;
  for (const b of bytes) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
};

/** a PNG of `w` by `h`: `at(x, y)` gives a pixel as [red, green, blue, alpha], each from 0 to 255; `bits` is 8 or 16 */
export function png(w, h, at, bits = 8) {
  const raw = [];
  for (let y = 0; y < h; y++) {
    raw.push(0);
    for (let x = 0; x < w; x++)
      for (const n of at(x, y)) raw.push(...(bits === 16 ? [n, n] : [n]));
  }
  let a = 1,
    b = 0;
  for (const n of raw) {
    a = (a + n) % 65521;
    b = (b + a) % 65521;
  }
  const blocks = [];
  for (let i = 0; i < raw.length; i += 65535) {
    const part = raw.slice(i, i + 65535),
      n = part.length;
    blocks.push(
      i + n >= raw.length ? 1 : 0,
      n & 255,
      n >> 8,
      ~n & 255,
      (~n >> 8) & 255,
    );
    for (const x of part) blocks.push(x);
  }
  const chunk = (type, data) => {
    const body = [...text(type), ...data];
    return [...big(data.length), ...body, ...big(crc(body))];
  };
  return Uint8Array.from([
    ...[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    ...chunk("IHDR", [...big(w), ...big(h), bits, 6, 0, 0, 0]),
    ...chunk("IDAT", [0x78, 0x01, ...blocks, ...big(((b << 16) | a) >>> 0)]),
    ...chunk("IEND", []),
  ]);
}

/** a GIF of `w` by `h` in four greys: `at(x, y)` gives a pixel's, from 0, black, to 3, white */
export function gif(w, h, at) {
  // codes of 3 bits: a pixel, 4 to clear the table before it grows, and 5 to end
  const codes = [4];
  for (let i = 0; i < w * h; i++) {
    if (i && i % 2 === 0) codes.push(4);
    codes.push(at(i % w, Math.floor(i / w)));
  }
  codes.push(5);
  const bits = codes.flatMap((c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1]),
    data = [];
  for (let i = 0; i < bits.length; i += 8)
    data.push(bits.slice(i, i + 8).reduce((n, bit, k) => n + bit * 2 ** k, 0));
  const blocks = [];
  for (let i = 0; i < data.length; i += 255) {
    const part = data.slice(i, i + 255);
    blocks.push(part.length, ...part);
  }
  const size = [w & 255, w >> 8, h & 255, h >> 8];
  return Uint8Array.from([
    ...text("GIF89a"),
    ...size,
    ...[0x91, 0, 0],
    ...[0, 85, 170, 255].flatMap((n) => [n, n, n]),
    ...[0x2c, 0, 0, 0, 0, ...size, 0],
    ...[2, ...blocks, 0],
    0x3b,
  ]);
}

/** a JPEG in CMYK, one flat block of 8 by 8 pixels for each `[c, m, y, k]` given, side by side, from 0 to 255 of each ink */
export function cmyk(blocks) {
  let bits = "";
  const before = [0, 0, 0, 0];
  for (const inks of blocks)
    inks.forEach((ink, i) => {
      // as Adobe writes them, the inks are stored the other way up: 255 is none
      const level = 255 - ink - 128,
        step = level - before[i];
      before[i] = level;
      const size = Math.abs(step).toString(2).length * (step ? 1 : 0);
      bits += size.toString(2).padStart(4, "0");
      if (size)
        bits += (step > 0 ? step : step + 2 ** size - 1)
          .toString(2)
          .padStart(size, "0");
      bits += "0";
    });
  bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, "1");
  const scan = [];
  for (let i = 0; i < bits.length; i += 8) {
    const n = Number.parseInt(bits.slice(i, i + 8), 2);
    scan.push(n, ...(n === 255 ? [0] : []));
  }
  const segment = (marker, data) => [
    ...[0xff, marker],
    ...[(data.length + 2) >> 8, (data.length + 2) & 255],
    ...data,
  ];
  const w = blocks.length * 8;
  return Uint8Array.from([
    ...[0xff, 0xd8],
    ...segment(0xee, [...text("Adobe"), 0, 100, 0, 0, 0, 0, 0]),
    ...segment(0xdb, [0, ...Array(64).fill(8)]),
    ...segment(0xc0, [
      ...[8, 0, 8, w >> 8, w & 255, 4],
      ...[1, 2, 3, 4].flatMap((id) => [id, 0x11, 0]),
    ]),
    // the lengths of the steps, 0 to 9, in codes of 4 bits; then nothing after each, in a code of 1
    ...segment(0xc4, [
      0,
      ...[0, 0, 0, 10, ...Array(12).fill(0)],
      ...Array(10).keys(),
    ]),
    ...segment(0xc4, [0x10, ...[1, ...Array(15).fill(0)], 0]),
    ...segment(0xda, [
      4,
      ...[1, 2, 3, 4].flatMap((id) => [id, 0]),
      ...[0, 63, 0],
    ]),
    ...scan,
    ...[0xff, 0xd9],
  ]);
}
