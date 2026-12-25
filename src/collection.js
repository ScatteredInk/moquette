// A collection: a series as data, a list of items in the series' order. The order is the list's; nothing else stores it.
// An item is { id, variant, text, content, params, sizes, data, design }; it has a design once composed.

import { darknessProblem } from "./darkness.js";

// the keys an item may have, in the order formatCollection writes them: the design last
export const ITEM_KEYS = [
  "id",
  "variant",
  "text",
  "content",
  "params",
  "sizes",
  "data",
  "design",
];
const isObject = (x) =>
  x !== null && typeof x === "object" && !Array.isArray(x);
const isId = (x) => typeof x === "string" && x !== "";

/**
 * Internal: the path beside the collection an image's `content` value names, or null for a value written into SVG as given.
 * A value with a scheme (letters, digits, `+`, `-` or `.` before a `:` that comes before any `/`, as in `https:`, `data:`
 * or `C:\\`) or starting with `/` is written as given; `""` is no image. A leading `./` is left off: `./images/a.png` is
 * `images/a.png`, and so is `.//images/a.png`. The path is otherwise used as written, not URL-decoded.
 * @param {string} value
 * @returns {string | null}
 */
export const imagePath = (value) =>
  value === "" || value.startsWith("/") || /^[A-Za-z0-9+.-]+:/.test(value)
    ? null
    : value.replace(/^(\.\/+)+/, "");

/**
 * Internal: why an image's path can't be used (it leaves the collection's folder, with a `..` segment, or holds a backslash),
 * or null if it can.
 * @param {string} path
 */
export const badImagePath = (path) =>
  path.includes("\\")
    ? 'holds a "\\"'
    : path.split("/").includes("..")
      ? 'has a ".." segment'
      : null;

/** Internal: the refusal of an image whose value is a path that can't be used, or null; `who` names the item and the image. */
export const imagePathError = (who, value) => {
  const path = typeof value === "string" ? imagePath(value) : null;
  const why = path === null ? null : badImagePath(path);
  return why
    ? new Error(
        `${who} is the path ${JSON.stringify(value)}, which ${why}; a path beside the collection can't leave the collection's folder`,
      )
    : null;
};

// the types of image draw writes as a data: URL, the types toPng reads, known by their first bytes
const IMAGE_TYPES = [
  ["image/png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  ["image/jpeg", [0xff, 0xd8, 0xff]],
  ["image/gif", [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]],
  ["image/gif", [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]],
];
// bytes as base64, the same in every runtime: btoa on chunks whose length is a multiple of 3, so they join without padding
const base64 = (bytes) => {
  const out = [];
  for (let i = 0; i < bytes.length; i += 32766)
    out.push(
      btoa(String.fromCharCode.apply(null, bytes.subarray(i, i + 32766))),
    );
  return out.join("");
};
/**
 * Internal: an image's bytes as the data: URL draw writes, typed from their first bytes; null for bytes that aren't a
 * PNG, JPEG or GIF. Shared with the CLI, which reads --content paths itself.
 * @param {Uint8Array} bytes
 * @returns {string | null}
 */
export const imageDataUrl = (bytes) => {
  const type = IMAGE_TYPES.find(([, sig]) =>
    sig.every((b, i) => bytes[i] === b),
  );
  return type ? `data:${type[0]};base64,${base64(bytes)}` : null;
};

/**
 * Internal: an image's width and height in pixels, read from the header of a PNG, JPEG or GIF, as `{ size }`; or why it
 * can't be used, as `{ why }`: bytes that aren't one of those types, a header whose size can't be read, or a JPEG whose
 * EXIF orientation isn't 1 (a turned JPEG shows one part in a browser and another in toPng).
 * @param {Uint8Array} bytes
 * @returns {{ size: [number, number] } | { why: string }}
 */
export const imageSize = (bytes) => {
  const type = IMAGE_TYPES.find(([, sig]) =>
    sig.every((b, i) => bytes[i] === b),
  )?.[0];
  if (!type) return { why: "its bytes aren't a PNG, JPEG or GIF" };
  const n = bytes.length,
    u16 = (i, le) =>
      le ? bytes[i] | (bytes[i + 1] << 8) : (bytes[i] << 8) | bytes[i + 1],
    u32 = (i) => u16(i) * 0x10000 + u16(i + 2);
  const unread = { why: "its width and height can't be read from its header" };
  const sized = (w, h) => (w > 0 && h > 0 ? { size: [w, h] } : unread);
  if (type === "image/png")
    // the IHDR chunk comes first: its width and height, big-endian, at bytes 16 and 20
    return n >= 24 && String.fromCharCode(...bytes.subarray(12, 16)) === "IHDR"
      ? sized(u32(16), u32(20))
      : unread;
  if (type === "image/gif")
    // the logical screen's width and height, little-endian, at bytes 6 and 8
    return n >= 10 ? sized(u16(6, true), u16(8, true)) : unread;
  // a JPEG: its segments, walked to the first start of frame (SOFn, but not DHT, JPG or DAC); an Exif APP1 segment before
  // it gives the orientation
  let orientation = 1,
    i = 2;
  while (i + 4 <= n) {
    if (bytes[i] !== 0xff) return unread;
    const m = bytes[i + 1];
    // fill bytes, and markers without a length
    if (m === 0xff) {
      i += 1;
      continue;
    }
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) {
      i += 2;
      continue;
    }
    // the end of the image, or the scan's data, before a frame
    if (m === 0xd9 || m === 0xda) return unread;
    const len = u16(i + 2),
      at = i + 4,
      end = i + 2 + len;
    if (len < 2 || end > n) return unread;
    if (
      m === 0xe1 &&
      end - at >= 14 &&
      String.fromCharCode(...bytes.subarray(at, at + 6)) === "Exif\0\0"
    )
      orientation = exifOrientation(bytes.subarray(at + 6, end)) ?? orientation;
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      if (end - at < 5) return unread;
      if (orientation !== 1)
        return {
          why: `its EXIF orientation is ${orientation}, not 1: store the image upright, without the flag`,
        };
      return sized(u16(at + 3), u16(at + 1));
    }
    i = end;
  }
  return unread;
};
// the orientation (tag 0x0112) in an Exif block's first IFD, or null if it has none or can't be read
const exifOrientation = (t) => {
  const le =
    t[0] === 0x49 && t[1] === 0x49
      ? true
      : t[0] === 0x4d && t[1] === 0x4d
        ? false
        : null;
  if (le === null) return null;
  const u16 = (i) => (le ? t[i] | (t[i + 1] << 8) : (t[i] << 8) | t[i + 1]);
  const u32 = (i) =>
    le ? u16(i) + u16(i + 2) * 0x10000 : u16(i) * 0x10000 + u16(i + 2);
  const ifd = u32(4);
  if (ifd + 2 > t.length) return null;
  const count = u16(ifd);
  for (let k = 0; k < count; k++) {
    const e = ifd + 2 + k * 12;
    if (e + 12 > t.length) return null;
    // a SHORT (3), as the standard writes it, or a LONG (4)
    if (u16(e) === 0x0112) return u16(e + 2) === 4 ? u32(e + 8) : u16(e + 8);
  }
  return null;
};

/** Internal: an image's `content` value's src: a string is its own. */
export const imageSrc = (value) =>
  typeof value === "string" ? value : value.src;

/** Internal: the keys of an image written as an object, in the order formatCollection writes them */
const IMAGE_KEYS = ["src", "show", "darkness"];
/** an image's value with only the keys it needs, a key given as `null` left out; its src string when that is all it holds */
const plainImage = (value) => {
  if (!isObject(value)) return value;
  const kept = IMAGE_KEYS.filter((k) => value[k] != null);
  return kept.length === 1 && kept[0] === "src"
    ? value.src
    : Object.fromEntries(kept.map((k) => [k, value[k]]));
};
/** an image's value with its keys in order, all of them as they are given */
const inOrder = (value) =>
  isObject(value)
    ? Object.fromEntries(
        IMAGE_KEYS.filter((k) => value[k] !== undefined).map((k) => [
          k,
          value[k],
        ]),
      )
    : value;
const eachImage = (content, work) =>
  content == null
    ? content
    : Object.fromEntries(Object.entries(content).map(([k, v]) => [k, work(v)]));

/**
 * Internal: content with each image that names no part and has no darkness (`{ src }`, or `null` for either) reduced to its
 * src string, as everything reads it, ids included.
 */
export const plainContent = (content) => eachImage(content, plainImage);

/** Internal: content without the images' darkness, as what shows an image reads it */
export const shownContent = (content) =>
  eachImage(content, (v) =>
    isObject(v) ? plainImage({ ...v, darkness: null }) : v,
  );

/**
 * Internal: content as changes and changesSince draw it: every image as its src string or, for a version of moquette that
 * reads it (`numbers`), its src and its darkness
 */
export const srcContent = (content, numbers = false) =>
  eachImage(content, (v) =>
    isObject(v)
      ? plainImage({ src: v.src, darkness: numbers ? v.darkness : null })
      : v,
  );

const SHOW_RULE =
  "show is [x, y, width, height], fractions of the image's width and height from its top-left: x and y at least 0, width and height above 0, x + width and y + height at most 1";

/** Internal: what an image may be, for messages */
export const IMAGE_FORM = "{ src, show, darkness }";

/**
 * Internal: the refusal of an image's `content` value, or null: a value that is neither a string nor `{ src, show, darkness }`, a
 * malformed `darkness`, one whose src is `""`, a malformed `show`, a `show` whose src is `""` or isn't a path beside the collection or a `data:` URL, or (with
 * `paths`) a path that leaves the collection's folder. `who` names the item and the image.
 * @param {string} who
 * @param {unknown} value
 * @param {boolean} [paths]  also refuse a path with a `..` segment or a backslash
 * @returns {Error | null}
 */
export const imageValueError = (who, value, paths = true) => {
  if (typeof value === "string")
    return paths ? imagePathError(who, value) : null;
  if (!isObject(value))
    return new Error(`${who} must be a string or ${IMAGE_FORM}`);
  for (const k of Object.keys(value))
    if (!IMAGE_KEYS.includes(k))
      return new Error(
        `${who} has the key ${JSON.stringify(k)}; an image is a string or ${IMAGE_FORM}`,
      );
  if (typeof value.src !== "string")
    return new Error(`${who}: src must be a string`);
  const { src, show, darkness } = value;
  if (darkness != null) {
    const problem = darknessProblem(darkness);
    if (problem) return new Error(`${who} ${problem}`);
    if (src === "")
      return new Error(`${who} has a darkness but no image: its src is ""`);
  }
  if (show != null) {
    const ok =
      Array.isArray(show) &&
      show.length === 4 &&
      show.every((x) => typeof x === "number" && Number.isFinite(x)) &&
      show[0] >= 0 &&
      show[1] >= 0 &&
      show[2] > 0 &&
      show[3] > 0 &&
      show[0] + show[2] <= 1 &&
      show[1] + show[3] <= 1;
    if (!ok)
      return new Error(
        `${who} has show ${JSON.stringify(show) ?? String(show)}; ${SHOW_RULE}`,
      );
    if (src === "")
      return new Error(`${who} has a show but no image: its src is ""`);
    if (imagePath(src) === null && !/^data:/i.test(src))
      return new Error(
        `${who} has a show, so its src must be a path beside the collection or a data: URL, whose size draw can read; got ${JSON.stringify(src)}`,
      );
  }
  return paths ? imagePathError(who, src) : null;
};

/** An item in messages: by its id, or by its place (from 0) when it has no usable id; without a place, "the item". */
export const itemName = (item, n) =>
  isObject(item) && isId(item.id)
    ? `item ${JSON.stringify(item.id)}`
    : n === undefined
      ? "the item"
      : `the item at place ${n}`;

/**
 * Internal: one item's shape, as compose checks it; `n` is its place, for messages (without one, it is "the item"). An
 * optional field given as null counts as absent. With `values`, the values of the fields compose doesn't read (text,
 * content, params, sizes) are checked too, as checkCollection checks them.
 * @param {unknown} item
 * @param {number} [n]
 * @param {boolean} [values]
 */
export function checkItem(item, n, values) {
  if (!isObject(item))
    throw new Error(
      `${n === undefined ? "the item" : `the item at place ${n}`} is ${JSON.stringify(item) ?? String(item)}, not an object; an item is { ${ITEM_KEYS.join(", ")} }`,
    );
  const name = itemName(item, n);
  for (const k of Object.keys(item)) {
    if (ITEM_KEYS.includes(k)) continue;
    if (k === "pinned")
      throw new Error(
        `${name} has "pinned"; an item has a whole design or none: store it as "design", and fix fields with options when choosing one`,
      );
    if (k === "seed")
      throw new Error(`${name} has "seed"; an item is named by "id"`);
    throw new Error(`${name} has "${k}"; an item has ${ITEM_KEYS.join(", ")}`);
  }
  if (item.id == null)
    throw new Error(`${name} has no id; an id is a non-empty string`);
  if (!isId(item.id))
    throw new Error(
      `${name} has id ${JSON.stringify(item.id) ?? String(item.id)}; an id is a non-empty string`,
    );
  if (item.variant != null && typeof item.variant !== "string")
    throw new Error(
      `${name}: variant must be the name of one of the look's variants, a string, not ${JSON.stringify(item.variant)}`,
    );
  if (item.design != null && !isObject(item.design))
    throw new Error(
      `${name}: design must be an object, as compose gives; leave it out for an item without a design`,
    );
  if (!values) return;
  for (const [k, what] of [
    ["text", "field: text"],
    ["content", `image name: path, URL or ${IMAGE_FORM}`],
  ]) {
    if (item[k] == null) continue;
    if (!isObject(item[k]))
      throw new Error(`${name}: ${k} must be an object of ${what}`);
    for (const [field, v] of Object.entries(item[k])) {
      if (k === "content") {
        if (typeof v !== "string" && !isObject(v))
          throw new Error(
            `${name}: content.${field} must be a string or ${IMAGE_FORM}`,
          );
        const e = imageValueError(`${name}: image ${JSON.stringify(field)}`, v);
        if (e) throw e;
      } else if (typeof v !== "string")
        throw new Error(`${name}: ${k}.${field} must be a string`);
    }
  }
  if (item.params != null && !isObject(item.params))
    throw new Error(`${name}: params must be an object of name: value`);
  if (item.sizes != null) {
    if (!isObject(item.sizes))
      throw new Error(
        `${name}: sizes must be an object of layout: [width, height]`,
      );
    for (const [layout, s] of Object.entries(item.sizes))
      if (
        !Array.isArray(s) ||
        s.length !== 2 ||
        !s.every((x) => typeof x === "number" && x > 0 && Number.isFinite(x))
      )
        throw new Error(
          `${name}: sizes.${layout} must be [width, height], numbers above 0`,
        );
  }
}

/**
 * Checks a collection as compose reads it: a list of items, each an object with no unknown keys, a unique, non-empty string
 * `id` and, if any, a string as its variant and an object as its design. Internal; checkCollection also checks the other fields' values.
 * @param {unknown} collection
 * @param {boolean} [values]  also check the values of text, content, params and sizes
 * @returns {import('./types.js').Collection}
 */
export function checkItems(collection, values = false) {
  if (!Array.isArray(collection))
    throw new Error(
      `a collection must be a list of items in the series' order; got ${collection === null ? "null" : typeof collection}`,
    );
  const places = new Map();
  // an index loop, not forEach, so that a hole in the list is refused as an item that isn't an object
  for (let n = 0; n < collection.length; n++) {
    const item = collection[n];
    checkItem(item, n, values);
    if (places.has(item.id))
      throw new Error(
        `item ${JSON.stringify(item.id)} appears twice, at places ${places.get(item.id)} and ${n}; each item's id must differ`,
      );
    places.set(item.id, n);
  }
  return collection;
}

/**
 * Checks a collection's shape: a list of items, each `{ id, variant, text, content, params, sizes, data, design }` with a unique,
 * non-empty string `id`. An optional field given as `null` counts as absent. Doesn't check designs against a look (a
 * generator's `check` does). Changes nothing.
 * @param {import('./types.js').Collection} collection
 * @returns {import('./types.js').Collection} the collection
 * @throws {Error} naming the item (by id, or by its place from 0): an item that isn't an object, an unknown key (including
 *   `pinned` and `seed`), a missing, repeated or empty id, a field of the wrong type (`variant`, `text`, `content`, `params`, `sizes`,
 *   `design`), an image named by a path with a `..` segment or a backslash, or an image `{ src, show, darkness }` with
 *   another key, a malformed `show` or `darkness`, a `darkness` whose `src` is `""`, or a `show` whose `src` is `""` or isn't a path beside the collection or a `data:` URL
 */
export function checkCollection(collection) {
  return checkItems(collection, true);
}

/**
 * Reads a collection from JSON text, and checks it as checkCollection does.
 * @param {string} text
 * @returns {import('./types.js').Collection}
 * @throws {Error} if the text isn't JSON, or isn't a collection
 */
export function parseCollection(text) {
  if (typeof text !== "string")
    throw new Error("parseCollection takes JSON text");
  let value;
  try {
    value = JSON.parse(text);
  } catch (e) {
    throw new Error(`the collection isn't valid JSON: ${e.message}`);
  }
  return checkCollection(value);
}

/**
 * Writes a collection as JSON text: one item per line, its keys in the order id, variant, text, content, params, sizes, data, design,
 * so a new or changed design is a one-line change, and an image's in the order src, show, darkness; a field given as `null` is left out. parseCollection reads it back as
 * it was.
 * @param {import('./types.js').Collection} collection
 * @returns {string} the JSON, ending with a newline
 * @throws {Error} if it isn't a collection, as checkCollection
 */
export function formatCollection(collection) {
  checkCollection(collection);
  if (!collection.length) return "[]\n";
  const line = (item) =>
    JSON.stringify(
      Object.fromEntries(
        ITEM_KEYS.filter((k) => item[k] != null).map((k) => [
          k,
          k === "content" ? eachImage(item[k], inOrder) : item[k],
        ]),
      ),
    );
  return `[\n${collection.map((item) => `  ${line(item)}`).join(",\n")}\n]\n`;
}
